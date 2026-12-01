import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(directory, "users.json");
let pendingWrite = Promise.resolve();

export async function readUsers() {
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
