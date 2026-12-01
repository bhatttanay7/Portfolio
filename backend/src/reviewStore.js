import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(directory, "reviews.json");
let pendingWrite = Promise.resolve();

export async function readReviews() {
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
