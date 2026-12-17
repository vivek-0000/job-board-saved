// Saved job ids, kept in a JSON file so they survive reloads and restarts.
import { readFile, rename, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const DEFAULT_PATH = fileURLToPath(new URL("../saved.json", import.meta.url));

export function createSavedStore(path = DEFAULT_PATH) {
  let queue = Promise.resolve();

  async function list() {
    try {
      return JSON.parse(await readFile(path, "utf8"));
    } catch (err) {
      if (err.code === "ENOENT") return []; // nothing saved yet
      throw err;
    }
  }

  // Changes run one at a time, so two quick requests cannot overwrite each other.
  function change(update) {
    const result = queue.then(async () => {
      const ids = await list();
      const next = update(ids);
      if (!next) return false;
      // Write a temporary file first, so a crash cannot leave half a file.
      await writeFile(`${path}.tmp`, JSON.stringify(next));
      await rename(`${path}.tmp`, path);
      return true;
    });
    queue = result.catch(() => {});
    return result;
  }

  return {
    list,
    /** Resolves to false if the job was already saved. */
    save: (id) => change((ids) => (ids.includes(id) ? null : [...ids, id])),
    /** Resolves to false if the job was not saved. */
    remove: (id) => change((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : null)),
  };
}
