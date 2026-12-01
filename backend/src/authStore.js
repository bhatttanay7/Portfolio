import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { databaseEnabled, pool, withTransaction } from "./database.js";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(directory, "users.json");
let pendingWrite = Promise.resolve();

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
    `SELECT id, name, email, password_hash, role, created_at, activated_at,
            activation_token_hash, activation_expires_at, reset_token_hash,
            reset_expires_at, liked_project_ids, liked_article_ids
     FROM portfolio_users
     ORDER BY created_at, id`
  );
  return result.rows.map(userFromRow);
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
