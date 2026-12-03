import fs from "node:fs/promises";
import path from "node:path";

const storePath = process.env.DATA_FILE || path.join(process.cwd(), "data.json");

export async function readStore(defaultStore) {
  try {
    const raw = await fs.readFile(storePath, "utf8");
    return JSON.parse(raw);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeStore(defaultStore);
    return defaultStore;
  }
}

export async function writeStore(store) {
  await fs.mkdir(path.dirname(storePath), { recursive: true });
  await fs.writeFile(storePath, JSON.stringify(store, null, 2), "utf8");
}
