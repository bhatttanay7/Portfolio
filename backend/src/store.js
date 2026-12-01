import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultSite } from "./defaultSite.js";

const directory = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data");
const file = path.join(directory, "site.json");

function mergeDefaults(defaults, saved) {
  if (Array.isArray(defaults)) return Array.isArray(saved) ? saved : defaults;
  if (defaults && typeof defaults === "object") {
    const savedObject = saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    return Object.fromEntries(
      [...new Set([...Object.keys(defaults), ...Object.keys(savedObject)])]
        .map((key) => [key, key in savedObject ? mergeDefaults(defaults[key], savedObject[key]) : defaults[key]])
    );
  }
  return saved === undefined ? defaults : saved;
}

export async function readSite() {
  try {
    const saved = JSON.parse(await readFile(file, "utf8"));
    if (saved.schemaVersion !== defaultSite.schemaVersion) {
      const migrated = {
        ...mergeDefaults(defaultSite, saved),
        ...defaultSite,
        schemaVersion: defaultSite.schemaVersion,
        layout: {
          ...defaultSite.layout,
          ...saved.layout,
          navbarCta: defaultSite.layout.navbarCta,
          navbarCtaHref: defaultSite.layout.navbarCtaHref,
          sections: { ...defaultSite.layout.sections, ...saved.layout?.sections }
        },
        theme: defaultSite.theme
      };
      await saveSite(migrated);
      return migrated;
    }
    return mergeDefaults(defaultSite, saved);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await saveSite(defaultSite);
    return defaultSite;
  }
}

export async function saveSite(site) {
  await mkdir(directory, { recursive: true });
  const temporary = `${file}.tmp`;
  await writeFile(temporary, `${JSON.stringify({ ...site, schemaVersion: defaultSite.schemaVersion }, null, 2)}\n`, "utf8");
  await rename(temporary, file);
}
