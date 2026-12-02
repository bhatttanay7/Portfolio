import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { databaseEnabled, pool, withTransaction } from "./database.js";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(directory, "users.json");
let pendingWrite = Promise.resolve();
const accountColumns = `id, name, email, password_hash, created_at, activated_at,
                        activation_token_hash, activation_expires_at, reset_token_hash,
                        reset_expires_at, liked_project_ids, liked_article_ids`;

function userFromRow(row) {
  const user = {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.password_hash,
    role: row.role,
    createdAt: row.created_at,
    likedProjectIds: row.liked_project_ids,
    likedArticleIds: row.liked_article_ids
  };
  for (const [target, source] of [
    ["activatedAt", "activated_at"],
    ["activationTokenHash", "activation_token_hash"],
    ["activationExpiresAt", "activation_expires_at"],
    ["resetTokenHash", "reset_token_hash"],
    ["resetExpiresAt", "reset_expires_at"]
  ]) {
    if (row[source] !== null) user[target] = source.endsWith("_expires_at") ? Number(row[source]) : row[source];
  }
  return user;
}

async function readUsersFromDatabase(client = pool) {
  const result = await client.query(
    `SELECT role, ${accountColumns}
     FROM portfolio_users
     ORDER BY created_at, id`
  );
  return result.rows.map(userFromRow);
}

function adminFromRow(row) {
  return userFromRow({ ...row, role: "admin" });
}

async function readAdminFromDatabase(where, value) {
  const result = await pool.query(
    `SELECT ${accountColumns}
     FROM portfolio_admins
     WHERE ${where}
     LIMIT 1`,
    [value]
  );
  return result.rows[0] ? adminFromRow(result.rows[0]) : null;
}

async function writeUsersToDatabase(client, users) {
  await client.query("DELETE FROM portfolio_users");
  for (const user of users) {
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
        user.role || "member",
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

export async function readUsers() {
  if (databaseEnabled) return readUsersFromDatabase();
  try {
    const data = JSON.parse(await readFile(file, "utf8"));
    if (!Array.isArray(data)) throw new Error("User data must be an array.");
    return data;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

function localAdminMatches(user, emailOrId, field) {
  const matches = field === "id"
    ? user.id === emailOrId
    : user.email?.trim().toLowerCase() === emailOrId;
  const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return matches && (user.role === "admin" || (field === "email" && emailOrId === configuredAdminEmail));
}

export async function readAdminByEmail(email) {
  const normalizedEmail = email.trim().toLowerCase();
  if (databaseEnabled) return readAdminFromDatabase("LOWER(email) = $1", normalizedEmail);
  return (await readUsers()).find((user) => localAdminMatches(user, normalizedEmail, "email")) || null;
}

export async function readAdminById(id) {
  if (databaseEnabled) return readAdminFromDatabase("id = $1", id);
  return (await readUsers()).find((user) => localAdminMatches(user, id, "id")) || null;
}

export async function updateAdminLikes(id, update) {
  if (!databaseEnabled) return null;
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtext('portfolio_admins_write'))");
    const result = await client.query(
      `SELECT ${accountColumns}
       FROM portfolio_admins
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );
    if (!result.rows[0]) return null;
    const { user, result: updatedResult } = update(adminFromRow(result.rows[0]));
    await client.query(
      `UPDATE portfolio_admins
       SET liked_project_ids = $2::jsonb, liked_article_ids = $3::jsonb
       WHERE id = $1`,
      [id, JSON.stringify(user.likedProjectIds || []), JSON.stringify(user.likedArticleIds || [])]
    );
    return updatedResult;
  });
}

export async function updateUsers(update) {
  if (databaseEnabled) {
    return withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('portfolio_users_write'))");
      const users = await readUsersFromDatabase(client);
      const { result, users: nextUsers } = update(users);
      await writeUsersToDatabase(client, nextUsers);
      return result;
    });
  }
  const operation = pendingWrite.then(async () => {
    const users = await readUsers();
    const { result, users: nextUsers } = await update(users);
    await mkdir(directory, { recursive: true });
    const temporary = `${file}.tmp`;
    await writeFile(temporary, `${JSON.stringify(nextUsers, null, 2)}\n`, "utf8");
    await rename(temporary, file);
    return result;
  });
  pendingWrite = operation.catch(() => {});
  return operation;
}
