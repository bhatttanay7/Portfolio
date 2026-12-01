import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { databaseEnabled, pool, withTransaction } from "./database.js";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(directory, "reviews.json");
let pendingWrite = Promise.resolve();

async function readReviewsFromDatabase(client = pool) {
  const result = await client.query(
    `SELECT id, user_id, name, review_text, created_at
     FROM portfolio_reviews
     ORDER BY created_at DESC, id DESC`
  );
  return result.rows.map((row) => ({
    id: row.id,
    userId: row.user_id,
    name: row.name,
    text: row.review_text,
    createdAt: row.created_at
  }));
}

async function writeReviewsToDatabase(client, reviews) {
  await client.query("DELETE FROM portfolio_reviews");
  for (const review of reviews) {
    await client.query(
      `INSERT INTO portfolio_reviews (id, user_id, name, review_text, created_at)
       VALUES ($1, $2, $3, $4, $5)`,
      [review.id, review.userId, review.name, review.text, review.createdAt]
    );
  }
}

export async function readReviews() {
  if (databaseEnabled) return readReviewsFromDatabase();
  try {
    const reviews = JSON.parse(await readFile(file, "utf8"));
    if (!Array.isArray(reviews)) throw new Error("Review data must be an array.");
    return reviews;
  } catch (error) {
    if (error.code === "ENOENT") return [];
    throw error;
  }
}

export async function updateReviews(update) {
  if (databaseEnabled) {
    return withTransaction(async (client) => {
      await client.query("SELECT pg_advisory_xact_lock(hashtext('portfolio_reviews_write'))");
      const reviews = await readReviewsFromDatabase(client);
      const { result, reviews: nextReviews } = update(reviews);
      await writeReviewsToDatabase(client, nextReviews);
      return result;
    });
  }
  const operation = pendingWrite.then(async () => {
    const reviews = await readReviews();
    const { result, reviews: nextReviews } = await update(reviews);
    await mkdir(directory, { recursive: true });
    const temporary = `${file}.tmp`;
    await writeFile(temporary, `${JSON.stringify(nextReviews, null, 2)}\n`, "utf8");
    await rename(temporary, file);
    return result;
  });
  pendingWrite = operation.catch(() => {});
  return operation;
}
