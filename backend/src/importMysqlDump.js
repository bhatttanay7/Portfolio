import "dotenv/config";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultSite } from "./defaultSite.js";
import { closeDatabase, databaseEnabled, initializeDatabase, pool } from "./database.js";
import { extractMysqlData, mergePortfolioData, parseMysqlDump } from "./mysqlDump.js";

const backendDirectory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const dryRun = args.includes("--dry-run");
const dumpPath = args.find((argument) => !argument.startsWith("--"));

function stableJson(value) {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${stableJson(value[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

async function readJsonOr(filePath, fallback) {
  try {
    return JSON.parse(await readFile(filePath, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error;
  }
}

async function importDump() {
  if (!dumpPath) {
    throw new Error("Usage: npm run db:import:mysql -- <mysql-export.sql> [--dry-run]");
  }
  const source = await readFile(path.resolve(dumpPath), "utf8");
  const sourceHash = createHash("sha256").update(source).digest("hex");
  const mysqlData = extractMysqlData(parseMysqlDump(source));
  const localData = {
    site: await readJsonOr(path.join(backendDirectory, "data", "site.json"), defaultSite),
    users: await readJsonOr(path.join(backendDirectory, "data", "users.json"), []),
    reviews: await readJsonOr(path.join(backendDirectory, "data", "reviews.json"), [])
  };
  const merged = mergePortfolioData(mysqlData, localData);
  const counts = {
    mysqlUsers: mysqlData.users.length,
    localUsers: localData.users.length,
    mergedUsers: merged.users.length,
    mergedReviews: merged.reviews.length,
    mergedProjects: merged.site.projects.length,
    mergedPosts: merged.site.posts.length,
    mergedServices: merged.site.services.length
  };

  if (dryRun) {
    console.log("Dry run complete; no PostgreSQL connection or writes were made.");
    console.log(JSON.stringify(counts, null, 2));
    return;
  }
  if (!databaseEnabled) {
    throw new Error("DATABASE_URL is not set. Configure it for the Render PostgreSQL database before importing.");
  }

  await initializeDatabase();
  const migrationKey = `mysql-export-sha256:${sourceHash}`;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('portfolio-mysql-import'))");
    await client.query("LOCK TABLE portfolio_site, portfolio_users, portfolio_admins, portfolio_reviews IN ACCESS EXCLUSIVE MODE");
    const alreadyImported = await client.query(
      "SELECT migration_key FROM portfolio_app_imports WHERE migration_key = $1",
      [migrationKey]
    );
    if (alreadyImported.rows.length) {
      await client.query("COMMIT");
      console.log("This exact MySQL export has already been imported.");
      return;
    }

    const currentSite = await client.query("SELECT content_json FROM portfolio_site WHERE id = 1");
    if (currentSite.rows[0]
      && stableJson(currentSite.rows[0].content_json) !== stableJson(defaultSite)
      && stableJson(currentSite.rows[0].content_json) !== stableJson(merged.site)) {
      throw new Error('PostgreSQL already contains non-default "site" data. Back it up and resolve it before importing; no rows were changed.');
    }
    const currentUsers = await client.query("SELECT COUNT(*)::int AS count FROM portfolio_users");
    const currentAdmins = await client.query("SELECT COUNT(*)::int AS count FROM portfolio_admins");
    const currentReviews = await client.query("SELECT COUNT(*)::int AS count FROM portfolio_reviews");
    if (currentUsers.rows[0].count > 0 || currentAdmins.rows[0].count > 0 || currentReviews.rows[0].count > 0) {
      throw new Error("PostgreSQL already contains accounts or reviews. Back it up and resolve it before importing; no rows were changed.");
    }

    await client.query(
      `INSERT INTO portfolio_site (id, content_json)
       VALUES (1, $1::jsonb)
       ON CONFLICT (id)
       DO UPDATE SET content_json = EXCLUDED.content_json, updated_at = CURRENT_TIMESTAMP`,
      [JSON.stringify(merged.site)]
    );
    for (const user of merged.users) {
      const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
      const isAdmin = ["admin", "administrator"].includes(user.role.toLowerCase()) || user.email === adminEmail;
      if (isAdmin) {
        await client.query(
          `INSERT INTO portfolio_admins (
             id, name, email, password_hash, created_at, activated_at,
             activation_token_hash, activation_expires_at, reset_token_hash,
             reset_expires_at, liked_project_ids, liked_article_ids
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12::jsonb)`,
          [
            user.id,
            user.name,
            user.email.toLowerCase(),
            user.passwordHash,
            user.createdAt,
            user.activatedAt || null,
            user.activationTokenHash || null,
            user.activationExpiresAt ?? null,
            user.resetTokenHash || null,
            user.resetExpiresAt ?? null,
            JSON.stringify(user.likedProjectIds || []),
            JSON.stringify(user.likedArticleIds || [])
          ]
        );
      } else {
        await client.query(
          `INSERT INTO portfolio_users (
             id, name, email, password_hash, role, created_at, activated_at,
             activation_token_hash, activation_expires_at, reset_token_hash,
             reset_expires_at, liked_project_ids, liked_article_ids
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13::jsonb)`,
          [
            user.id,
            user.name,
            user.email,
            user.passwordHash,
            user.role,
            user.createdAt,
            user.activatedAt || null,
            user.activationTokenHash || null,
            user.activationExpiresAt ?? null,
            user.resetTokenHash || null,
            user.resetExpiresAt ?? null,
            JSON.stringify(user.likedProjectIds || []),
            JSON.stringify(user.likedArticleIds || [])
          ]
        );
      }
    }
    for (const review of merged.reviews) {
      await client.query(
        `INSERT INTO portfolio_reviews (id, user_id, name, review_text, created_at)
         VALUES ($1, $2, $3, $4, $5)`,
        [review.id, review.userId, review.name, review.text, review.createdAt]
      );
    }
    await client.query(
      `INSERT INTO portfolio_app_imports (migration_key, source_sha256)
       VALUES ($1, $2)`,
      [migrationKey, sourceHash]
    );
    await client.query("COMMIT");
    console.log("MySQL data and local JSON data were merged into PostgreSQL.");
    console.log(JSON.stringify(counts, null, 2));
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Database import rollback failed.", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

try {
  await importDump();
} catch (error) {
  console.error("MySQL import failed:", error);
  process.exitCode = 1;
} finally {
  await closeDatabase();
}
