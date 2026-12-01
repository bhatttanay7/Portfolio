import "dotenv/config";
import crypto from "node:crypto";
import { existsSync } from "node:fs";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { readUsers, updateUsers } from "./authStore.js";
import { sendAccountEmail } from "./mailer.js";
import { readReviews, updateReviews } from "./reviewStore.js";
import { readSite, saveSite } from "./store.js";
import cors from "cors";
import { databaseEnabled, initializeDatabase, pool } from "./database.js";

const frontendOrigin = (process.env.FRONTEND_ORIGIN || "https://tanay-port-folio.netlify.app").replace(/\/+$/, "");
const app = express();
app.use(cors({
    origin: frontendOrigin,
    credentials: true
}));
app.use(express.json());
const port = Number(process.env.PORT || 4000);
const sessions = new Map();
const rateLimits = new Map();
const sessionCookie = "portfolio_session";
const regularSessionMs = 8 * 60 * 60 * 1000;
const rememberedSessionMs = 30 * 24 * 60 * 60 * 1000;
const activationLifetimeMs = 24 * 60 * 60 * 1000;
const resetLifetimeMs = 60 * 60 * 1000;
const frontendDist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../frontend/dist");
const scrypt = promisify(crypto.scrypt);
const dummyPasswordHash = `scrypt$static-salt$${"0".repeat(128)}`;

const emailSchema = z.email().max(254).transform((email) => email.trim().toLowerCase());
const passwordSchema = z.string().min(12).max(128);
const safeHrefSchema = z.string().max(240).refine((href) => /^(?:\/(?!\/)|#|https?:\/\/|mailto:|tel:)/i.test(href), "Use a site path, section link, or http(s)/mailto/tel URL.");
const navItemSchema = z.object({ label: z.string().max(80), href: safeHrefSchema });
const recordSchema = z.record(z.string(), z.unknown());
const websiteSchema = z.object({
  id: z.string().min(1).max(200),
  label: z.string().min(1).max(120),
  url: z.string().max(2048).url().refine((value) => /^https?:\/\//i.test(value), "Use an http or https URL.")
});
const sectionIdSchema = z.enum(["services", "work", "blog", "about", "reviews", "contact"]);
const siteSchema = z.object({
  profile: recordSchema,
  theme: z.object({ accent: z.string().regex(/^#[0-9a-fA-F]{6}$/), accentHover: z.string().regex(/^#[0-9a-fA-F]{6}$/), defaultMode: z.enum(["light", "dark", "system"]) }),
  layout: z.object({
    sidebarLinks: z.array(navItemSchema).max(30).optional(),
    footerLinks: z.array(navItemSchema).max(30).optional(),
    sectionOrder: z.array(sectionIdSchema).max(6).refine((sections) => new Set(sections).size === sections.length, "Homepage sections must not be repeated.").optional(),
    homepageProjectIds: z.array(z.string().min(1).max(200)).max(3).optional(),
    homepagePostIds: z.array(z.string().min(1).max(200)).max(3).optional()
  }).catchall(z.unknown()),
  navigation: z.array(navItemSchema).max(20),
  copy: recordSchema,
  services: z.array(recordSchema).max(100),
  projects: z.array(recordSchema).max(200),
  websites: z.array(websiteSchema).max(100).default([]),
  testimonials: z.array(recordSchema).max(100),
  posts: z.array(recordSchema).max(200),
  contact: z.object({
    title: z.string().max(160),
    description: z.string().max(2000),
    socialLinks: z.array(navItemSchema).max(50)
  })
}).superRefine((site, context) => {
  const websiteIds = new Set();
  for (const [index, website] of site.websites.entries()) {
    if (websiteIds.has(website.id)) {
      context.addIssue({ code: "custom", path: ["websites", index, "id"], message: "Website IDs must be unique." });
    }
    websiteIds.add(website.id);
  }
  for (const [collectionName, collection] of [["projects", site.projects], ["posts", site.posts]]) {
    for (const [index, item] of collection.entries()) {
      if (item.websiteId === undefined || item.websiteId === "") continue;
      if (typeof item.websiteId !== "string" || !websiteIds.has(item.websiteId)) {
        context.addIssue({ code: "custom", path: [collectionName, index, "websiteId"], message: "Choose an existing website link." });
      }
    }
  }
  for (const [key, collection] of [
    ["homepageProjectIds", site.projects],
    ["homepagePostIds", site.posts]
  ]) {
    const ids = site.layout[key];
    if (ids === undefined) continue;
    const expectedCount = Math.min(3, collection.length);
    if (ids.length !== expectedCount) {
      context.addIssue({ code: "custom", path: ["layout", key], message: `Choose exactly ${expectedCount} homepage items.` });
    }
    if (new Set(ids).size !== ids.length) {
      context.addIssue({ code: "custom", path: ["layout", key], message: "Homepage selections must not contain duplicates." });
    }
    for (const id of ids) {
      if (!collection.some((item) => item.id === id)) {
        context.addIssue({ code: "custom", path: ["layout", key], message: `Selected homepage item "${id}" does not exist.` });
      }
    }
  }
});

app.get("/api/health", async (_req, res, next) => {
  try {
    if (databaseEnabled) await pool.query("SELECT 1");
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "1mb" }));

function isSameOrigin(req) {
  const origin = req.get("origin");
  if (!origin) return true;
  try {
    const parsedOrigin = new URL(origin);
    if (parsedOrigin.host === req.get("host")) return true;
    if (parsedOrigin.origin === frontendOrigin) return true;
    return process.env.NODE_ENV !== "production"
      && parsedOrigin.protocol === "http:"
      && ["localhost", "127.0.0.1"].includes(parsedOrigin.hostname);
  } catch {
    return false;
  }
}

function requireSameOrigin(req, res, next) {
  if (!isSameOrigin(req)) return res.status(403).json({ error: "Cross-origin request rejected." });
  next();
}

function readCookie(req, name) {
  const cookies = req.get("cookie") || "";
  const item = cookies.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${name}=`));
  if (!item) return "";
  try {
    return decodeURIComponent(item.slice(name.length + 1));
  } catch {
    return "";
  }
}

function rateLimit({ windowMs, limit }) {
  return (req, res, next) => {
    const key = `${req.ip || req.socket.remoteAddress}:${req.path}`;
    const now = Date.now();
    const current = rateLimits.get(key);
    const entry = !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current;
    entry.count += 1;
    rateLimits.set(key, entry);
    if (rateLimits.size > 10000) {
      for (const [entryKey, value] of rateLimits) {
        if (value.resetAt <= now) rateLimits.delete(entryKey);
      }
    }
    if (entry.count > limit) {
      res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: "Too many attempts. Please wait a while and try again." });
    }
    next();
  };
}

function digestToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function createToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, hash: digestToken(token) };
}

function safeUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: isAdminEmail(user.email) ? "admin" : user.role };
}

function likedIds(user, key) {
  const ids = user[key];
  if (ids === undefined) return [];
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== "string")) {
    throw new Error(`Stored account field "${key}" is invalid.`);
  }
  return [...new Set(ids)];
}

function isAdminEmail(email) {
  return Boolean(process.env.ADMIN_EMAIL) && email === process.env.ADMIN_EMAIL.trim().toLowerCase();
}

function setSessionCookie(res, token, rememberMe) {
const options = {
    httpOnly: true,
    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/"
};
  if (rememberMe) options.maxAge = rememberedSessionMs;
  res.cookie(sessionCookie, token, options);
}

async function findSessionUser(req) {
  const token = readCookie(req, sessionCookie);
  const session = sessions.get(token);
  if (!token || !session) return null;
  if (session.expiresAt <= Date.now()) {
    sessions.delete(token);
    return null;
  }
  const user = (await readUsers()).find((item) => item.id === session.userId);
  if (!user || !user.activatedAt) {
    sessions.delete(token);
    return null;
  }
  return { token, user };
}

async function requireAuth(req, res, next) {
  try {
    const auth = await findSessionUser(req);
    if (!auth) return res.status(401).json({ error: "Sign in with an activated account to continue." });
    req.auth = auth;
    next();
  } catch (error) {
    next(error);
  }
}

async function requireAdmin(req, res, next) {
  try {
    const auth = await findSessionUser(req);
    if (!auth) return res.status(401).json({ error: "Sign in with an activated account to continue." });
    if (!isAdminEmail(auth.user.email) && auth.user.role !== "admin") {
      return res.status(403).json({ error: "This account does not have administrator access." });
    }
    if (!isSameOrigin(req)) return res.status(403).json({ error: "Cross-origin request rejected." });
    req.auth = auth;
    next();
  } catch (error) {
    next(error);
  }
}

function publicSite(site) {
  return {
    ...site,
    projects: site.projects.map(({ caseStudy, ...project }) => project),
    posts: site.posts.map(({ content, ...post }) => post)
  };
}

app.get("/api/site", async (_req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    res.json(publicSite(await readSite()));
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/register", requireSameOrigin, rateLimit({ windowMs: 15 * 60 * 1000, limit: 6 }), async (req, res, next) => {
  const input = z.object({
    name: z.string().trim().min(1).max(100),
    email: emailSchema,
    password: passwordSchema
  }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Enter a name, valid email address, and password with at least 12 characters." });

  try {
    const { name, email, password } = input.data;
    const { token, hash } = createToken();
    const passwordHash = await hashPassword(password);
    const result = await updateUsers((users) => {
      const existing = users.find((user) => user.email === email);
      if (existing?.activatedAt) return { users, result: "already-registered" };
      if (existing) {
        existing.name = name;
        existing.passwordHash = passwordHash;
        existing.activationTokenHash = hash;
        existing.activationExpiresAt = Date.now() + activationLifetimeMs;
        return { users, result: "pending" };
      }
      users.push({
        id: crypto.randomUUID(),
        name,
        email,
        passwordHash,
        role: "member",
        createdAt: new Date().toISOString(),
        activationTokenHash: hash,
        activationExpiresAt: Date.now() + activationLifetimeMs
      });
      return { users, result: "created" };
    });

    if (result === "already-registered") {
      return res.status(409).json({ error: "An account with this email already exists. Please sign in or reset your password." });
    }
    const activationUrl = new URL("/activate", process.env.PUBLIC_URL || "http://localhost:5173");
    activationUrl.searchParams.set("token", token);
    try {
      await sendAccountEmail({
        to: email,
        subject: "Activate your Tanay portfolio account",
        title: "Verify your email",
        message: `Hi ${name}, activate your account to read full project case studies and articles.`,
        action: "Activate account",
        url: activationUrl.toString()
      });
    } catch (error) {
      console.error("Activation email delivery failed:", error.message);
      return res.status(503).json({ error: "Your account is saved but the activation email could not be sent. Check the email configuration and try registering again to resend it." });
    }
    res.status(201).json({ message: "Account created. Check your email and activate your account before signing in." });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/activate", requireSameOrigin, rateLimit({ windowMs: 15 * 60 * 1000, limit: 12 }), async (req, res, next) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  if (!token || token.length > 200) return res.status(400).json({ error: "The activation link is invalid or expired." });
  try {
    const hash = digestToken(token);
    const user = await updateUsers((users) => {
      const match = users.find((item) => item.activationTokenHash === hash && item.activationExpiresAt > Date.now());
      if (!match) return { users, result: null };
      match.activatedAt = new Date().toISOString();
      delete match.activationTokenHash;
      delete match.activationExpiresAt;
      return { users, result: match };
    });
    if (!user) return res.status(400).json({ error: "The activation link is invalid or expired. Register again to receive a new one." });
    res.json({ message: "Your email is verified. You can now sign in." });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/resend-activation", requireSameOrigin, rateLimit({ windowMs: 15 * 60 * 1000, limit: 5 }), async (req, res, next) => {
  const parsed = z.object({ email: emailSchema }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email address." });
  try {
    const { email } = parsed.data;
    const { token, hash } = createToken();
    const pending = await updateUsers((users) => {
      const user = users.find((item) => item.email === email && !item.activatedAt);
      if (!user) return { users, result: null };
      user.activationTokenHash = hash;
      user.activationExpiresAt = Date.now() + activationLifetimeMs;
      return { users, result: user };
    });
    if (!pending) return res.json({ message: "If this email has a pending account, a new activation link will be sent." });
    const activationUrl = new URL("/activate", process.env.PUBLIC_URL || "http://localhost:5173");
    activationUrl.searchParams.set("token", token);
    await sendAccountEmail({
      to: email,
      subject: "Your account activation link",
      title: "Verify your email",
      message: `Hi ${pending.name}, use this link to activate your account.`,
      action: "Activate account",
      url: activationUrl.toString()
    });
    res.json({ message: "A new activation link has been sent." });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/login", requireSameOrigin, rateLimit({ windowMs: 15 * 60 * 1000, limit: 10 }), async (req, res, next) => {
  const input = z.object({ email: emailSchema, password: z.string().min(1).max(128), rememberMe: z.boolean().optional() }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Enter a valid email address and password." });
  try {
    const users = await readUsers();
    const user = users.find((item) => item.email === input.data.email);
    const passwordValid = await verifyPassword(input.data.password, user?.passwordHash);
    if (!user || !passwordValid) return res.status(401).json({ error: "Email or password is incorrect." });
    if (!user.activatedAt) return res.status(403).json({ error: "Activate your account from the email we sent before signing in.", code: "ACCOUNT_NOT_ACTIVATED" });

    const rememberMe = input.data.rememberMe === true;
    const token = crypto.randomBytes(32).toString("base64url");
    const duration = rememberMe ? rememberedSessionMs : regularSessionMs;
    sessions.set(token, { userId: user.id, expiresAt: Date.now() + duration });
    setSessionCookie(res, token, rememberMe);
    res.json({ user: safeUser(user) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/auth/session", async (req, res, next) => {
  try {
    const auth = await findSessionUser(req);
    if (!auth) return res.json({ user: null });
    res.json({ user: safeUser(auth.user) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/me", requireAuth, (req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    res.json({
      user: { ...safeUser(req.auth.user), createdAt: req.auth.user.createdAt },
      likedProjectIds: likedIds(req.auth.user, "likedProjectIds"),
      likedArticleIds: likedIds(req.auth.user, "likedArticleIds")
    });
  } catch (error) {
    next(error);
  }
});

app.put("/api/me/likes", requireSameOrigin, requireAuth, rateLimit({ windowMs: 15 * 60 * 1000, limit: 120 }), async (req, res, next) => {
  const input = z.object({
    kind: z.enum(["project", "article"]),
    id: z.string().min(1).max(200),
    liked: z.boolean()
  }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Choose a valid project or article and like state." });

  try {
    const site = await readSite();
    const collection = input.data.kind === "project" ? site.projects : site.posts;
    if (!collection.some((item) => item.id === input.data.id)) {
      return res.status(404).json({ error: "That project or article no longer exists." });
    }

    const saved = await updateUsers((users) => {
      const user = users.find((item) => item.id === req.auth.user.id);
      if (!user) return { users, result: null };
      const likedProjectIds = new Set(likedIds(user, "likedProjectIds"));
      const likedArticleIds = new Set(likedIds(user, "likedArticleIds"));
      const likedIdsForKind = input.data.kind === "project" ? likedProjectIds : likedArticleIds;
      if (input.data.liked) likedIdsForKind.add(input.data.id);
      else likedIdsForKind.delete(input.data.id);
      user.likedProjectIds = [...likedProjectIds];
      user.likedArticleIds = [...likedArticleIds];
      return {
        users,
        result: {
          likedProjectIds: user.likedProjectIds,
          likedArticleIds: user.likedArticleIds
        }
      };
    });
    if (!saved) return res.status(401).json({ error: "Sign in with an activated account to continue." });
    const ids = input.data.kind === "project" ? saved.likedProjectIds : saved.likedArticleIds;
    res.json({ ...saved, kind: input.data.kind, id: input.data.id, liked: ids.includes(input.data.id) });
  } catch (error) {
    next(error);
  }
});

app.get("/api/reviews", async (req, res, next) => {
  try {
    const [reviews, auth] = await Promise.all([readReviews(), findSessionUser(req)]);
    const isAdmin = auth && (isAdminEmail(auth.user.email) || auth.user.role === "admin");
    res.set("Cache-Control", "no-store");
    res.json(reviews.map(({ userId, ...review }) => ({
      ...review,
      canDelete: Boolean(auth && (isAdmin || userId === auth.user.id))
    })));
  } catch (error) {
    next(error);
  }
});

app.post("/api/reviews", requireSameOrigin, requireAuth, rateLimit({ windowMs: 15 * 60 * 1000, limit: 5 }), async (req, res, next) => {
  const input = z.object({
    text: z.string().trim().min(5).max(1500)
  }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Write a review between 5 and 1,500 characters." });

  try {
    const review = {
      id: crypto.randomUUID(),
      userId: req.auth.user.id,
      name: req.auth.user.name,
      text: input.data.text,
      createdAt: new Date().toISOString()
    };
    await updateReviews((reviews) => ({ reviews: [review, ...reviews], result: undefined }));
    const publicReview = {
      id: review.id,
      name: review.name,
      text: review.text,
      createdAt: review.createdAt
    };
    res.status(201).json({ ...publicReview, canDelete: true });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/reviews/:id", requireSameOrigin, requireAuth, async (req, res, next) => {
  try {
    const isAdmin = isAdminEmail(req.auth.user.email) || req.auth.user.role === "admin";
    const deleted = await updateReviews((reviews) => {
      const review = reviews.find((item) => item.id === req.params.id);
      if (!review) return { reviews, result: "not-found" };
      if (!isAdmin && review.userId !== req.auth.user.id) return { reviews, result: "forbidden" };
      return { reviews: reviews.filter((item) => item.id !== req.params.id), result: "deleted" };
    });
    if (deleted === "not-found") return res.status(404).json({ error: "Review not found." });
    if (deleted === "forbidden") return res.status(403).json({ error: "Only the author or an administrator can delete this review." });
    res.json({ ok: true });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/logout", requireSameOrigin, requireAuth, (req, res) => {
  sessions.delete(req.auth.token);
  res.clearCookie(sessionCookie, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/" });
  res.json({ ok: true });
});

app.post("/api/auth/forgot-password", requireSameOrigin, rateLimit({ windowMs: 15 * 60 * 1000, limit: 5 }), async (req, res, next) => {
  const parsed = z.object({ email: emailSchema }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Enter a valid email address." });
  try {
    const { email } = parsed.data;
    const { token, hash } = createToken();
    const user = await updateUsers((users) => {
      const match = users.find((item) => item.email === email && item.activatedAt);
      if (!match) return { users, result: null };
      match.resetTokenHash = hash;
      match.resetExpiresAt = Date.now() + resetLifetimeMs;
      return { users, result: match };
    });
    if (user) {
      const resetUrl = new URL("/reset-password", process.env.PUBLIC_URL || "http://localhost:5173");
      resetUrl.searchParams.set("token", token);
      try {
        await sendAccountEmail({
          to: email,
          subject: "Reset your Tanay portfolio password",
          title: "Choose a new password",
          message: `Hi ${user.name}, we received a request to reset your password. This link expires in one hour.`,
          action: "Reset password",
          url: resetUrl.toString()
        });
      } catch (error) {
        console.error("Password reset email delivery failed:", error.message);
      }
    }
    res.json({ message: "If an activated account uses that email, password reset instructions will be sent." });
  } catch (error) {
    next(error);
  }
});

app.post("/api/auth/reset-password", requireSameOrigin, rateLimit({ windowMs: 15 * 60 * 1000, limit: 8 }), async (req, res, next) => {
  const input = z.object({ token: z.string().min(1).max(200), password: passwordSchema }).safeParse(req.body);
  if (!input.success) return res.status(400).json({ error: "Provide a valid reset link and a password with at least 12 characters." });
  try {
    const hash = digestToken(input.data.token);
    const user = await updateUsers((users) => {
      const match = users.find((item) => item.resetTokenHash === hash && item.resetExpiresAt > Date.now() && item.activatedAt);
      if (!match) return { users, result: null };
      return { users, result: match };
    });
    if (!user) return res.status(400).json({ error: "The reset link is invalid or expired. Request a new one." });
    const passwordHash = await hashPassword(input.data.password);
    await updateUsers((users) => {
      const match = users.find((item) => item.id === user.id);
      if (!match || match.resetTokenHash !== hash || match.resetExpiresAt <= Date.now()) {
        return { users, result: false };
      }
      match.passwordHash = passwordHash;
      delete match.resetTokenHash;
      delete match.resetExpiresAt;
      return { users, result: true };
    }).then((updated) => {
      if (!updated) throw new Error("The reset link is invalid or expired. Request a new one.");
    });
    for (const [sessionToken, session] of sessions) {
      if (session.userId === user.id) sessions.delete(sessionToken);
    }
    res.json({ message: "Password updated. Sign in with your new password." });
  } catch (error) {
    if (error.message.startsWith("The reset link")) return res.status(400).json({ error: error.message });
    next(error);
  }
});

app.get("/api/members/details", requireAuth, async (_req, res, next) => {
  try {
    const site = await readSite();
    res.set("Cache-Control", "no-store");
    res.json({
      projects: site.projects.map(({ caseStudy, ...project }) => ({ ...project, caseStudy })),
      posts: site.posts.map(({ content, ...post }) => ({ ...post, content }))
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/site", requireAdmin, async (_req, res, next) => {
  try {
    res.set("Cache-Control", "no-store");
    res.json(await readSite());
  } catch (error) {
    next(error);
  }
});

app.get("/api/admin/session", requireAdmin, (req, res) => res.json({ authenticated: true, user: safeUser(req.auth.user) }));

app.post("/api/admin/logout", requireSameOrigin, requireAuth, (req, res) => {
  sessions.delete(req.auth.token);
  res.clearCookie(sessionCookie, { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/" });
  res.json({ ok: true });
});

app.put("/api/admin/site", requireAdmin, async (req, res, next) => {
  const parsed = siteSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "The site settings are invalid.", details: parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`) });
  }
  try {
    await saveSite(parsed.data);
    res.json({ ...parsed.data, schemaVersion: 2 });
  } catch (error) {
    next(error);
  }
});

app.use("/api", (_req, res) => res.status(404).json({ error: "API endpoint not found." }));
if (existsSync(frontendDist)) {
  app.use(express.static(frontendDist));
  app.get("*", (_req, res, next) => {
    res.sendFile(path.join(frontendDist, "index.html"), (error) => {
      if (error) next(error);
    });
  });
}
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: "The server could not complete the request." });
});

const PORT = process.env.PORT || 5000;

await initializeDatabase();
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});

async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, hash) {
  const [algorithm, salt, expectedHex] = (hash || dummyPasswordHash).split("$");
  if (algorithm !== "scrypt" || !salt || !expectedHex) return false;
  const actual = await scrypt(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected) && Boolean(hash);
}
