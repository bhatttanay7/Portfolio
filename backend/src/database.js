import pg from "pg";

const { Pool } = pg;
const pool = process.env.DATABASE_URL
  ? new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: process.env.NODE_ENV === "production" || process.env.PGSSL === "true"
        ? { rejectUnauthorized: false }
        : undefined,
      max: 5
    })
  : null;

export const databaseEnabled = Boolean(pool);
export { pool };

export async function initializeDatabase() {
  if (!pool) return;
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portfolio_site (
      id SMALLINT PRIMARY KEY CHECK (id = 1),
      content_json JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portfolio_users (
      id TEXT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'member',
      created_at TEXT NOT NULL,
      activated_at TEXT,
      activation_token_hash TEXT,
      activation_expires_at BIGINT,
      reset_token_hash TEXT,
      reset_expires_at BIGINT,
      liked_project_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      liked_article_ids JSONB NOT NULL DEFAULT '[]'::jsonb
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portfolio_admins (
      id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(254) NOT NULL UNIQUE CHECK (email = LOWER(email)),
      password_hash VARCHAR(255) NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP::text,
      activated_at TEXT,
      activation_token_hash TEXT,
      activation_expires_at BIGINT,
      reset_token_hash TEXT,
      reset_expires_at BIGINT,
      liked_project_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
      liked_article_ids JSONB NOT NULL DEFAULT '[]'::jsonb
    )
  `);
  await withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('portfolio_admins_migration'))");
    await client.query("LOCK TABLE portfolio_users, portfolio_admins IN SHARE ROW EXCLUSIVE MODE");
    const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    await client.query(
      `INSERT INTO portfolio_admins (
         id, name, email, password_hash, created_at, activated_at,
         activation_token_hash, activation_expires_at, reset_token_hash,
         reset_expires_at, liked_project_ids, liked_article_ids
       )
       SELECT DISTINCT ON (LOWER(email))
         id, name, LOWER(email), password_hash, created_at, activated_at,
         activation_token_hash, activation_expires_at, reset_token_hash,
         reset_expires_at, liked_project_ids, liked_article_ids
       FROM portfolio_users
       WHERE LOWER(COALESCE(role, '')) IN ('admin', 'administrator')
          OR ($1 <> '' AND LOWER(email) = $1)
       ORDER BY LOWER(email), (LOWER(COALESCE(role, '')) = 'admin') DESC, created_at, id
       ON CONFLICT (email) DO NOTHING`,
      [adminEmail]
    );
    await client.query(
      `DELETE FROM portfolio_users
       WHERE LOWER(COALESCE(role, '')) IN ('admin', 'administrator')
          OR ($1 <> '' AND LOWER(email) = $1)`,
      [adminEmail]
    );
  });
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portfolio_reviews (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      name VARCHAR(100) NOT NULL,
      review_text VARCHAR(1500) NOT NULL,
      created_at TEXT NOT NULL
    )
  `);
  await pool.query(`
    CREATE INDEX IF NOT EXISTS portfolio_reviews_created_at_index
    ON portfolio_reviews (created_at)
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS portfolio_app_imports (
      migration_key TEXT PRIMARY KEY,
      source_sha256 CHAR(64) NOT NULL,
      imported_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

export async function withTransaction(operation) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await operation(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("Database transaction rollback failed.", rollbackError);
    }
    throw error;
  } finally {
    client.release();
  }
}

export async function closeDatabase() {
  if (pool) await pool.end();
}
