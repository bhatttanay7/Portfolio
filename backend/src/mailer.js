import nodemailer from "nodemailer";
import { readSite } from "./store.js";

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);
}

export async function sendAccountEmail({ to, subject, title, message, action, url }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM, PUBLIC_URL } = process.env;
  if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASSWORD || !MAIL_FROM || !PUBLIC_URL) {
    throw new Error("Email delivery is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, MAIL_FROM, and PUBLIC_URL.");
  }

  let baseUrl;
  try {
    baseUrl = new URL(PUBLIC_URL);
  } catch {
    throw new Error("PUBLIC_URL must be a valid absolute URL.");
  }
  if (!["http:", "https:"].includes(baseUrl.protocol) || (process.env.NODE_ENV === "production" && baseUrl.protocol !== "https:")) {
    throw new Error("PUBLIC_URL must use HTTPS in production.");
  }

  const site = await readSite();
  const accent = /^#[\da-f]{6}$/i.test(site.theme.accent) ? site.theme.accent : "#3658c8";
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message);
  const safeAction = escapeHtml(action);
  const safeName = escapeHtml(site.profile.name);
  const safeUrl = escapeHtml(url);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT),
    secure: process.env.SMTP_SECURE === "true",
    auth: { user: SMTP_USER, pass: SMTP_PASSWORD }
  });

  await transporter.sendMail({
    from: MAIL_FROM,
    to,
    subject,
    text: `${title}\n\n${message}\n\n${action}: ${url}\n\n${site.profile.name}`,
    html: `<!doctype html><html><body style="margin:0;padding:32px 12px;background:#f4f6fb;font-family:Arial,sans-serif;color:#17233c"><table role="presentation" style="max-width:560px;width:100%;margin:auto;background:#fff;border:1px solid #e6eaf2;border-radius:20px"><tr><td style="padding:34px"><p style="margin:0 0 24px;color:${accent};font-weight:bold;font-size:16px">${safeName}<span style="color:#909bb0"> / portfolio</span></p><h1 style="margin:0 0 14px;font-size:26px;line-height:1.25;color:#17233c">${safeTitle}</h1><p style="margin:0 0 26px;color:#59677f;font-size:15px;line-height:1.7">${safeMessage}</p><a href="${safeUrl}" style="display:inline-block;padding:13px 20px;border-radius:10px;background:${accent};color:#fff;text-decoration:none;font-size:14px;font-weight:bold">${safeAction}</a><p style="margin:28px 0 0;color:#8a94a7;font-size:12px;line-height:1.6">If you did not request this email, you can safely ignore it. This link is time-limited and can only be used once.</p></td></tr></table></body></html>`
  });
}
