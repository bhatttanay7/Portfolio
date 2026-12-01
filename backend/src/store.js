import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defaultSite } from "./defaultSite.js";
import { databaseEnabled, pool } from "./database.js";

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
    let saved;
    if (databaseEnabled) {
      const result = await pool.query("SELECT content_json FROM portfolio_site WHERE id = 1");
      saved = result.rows[0]?.content_json;
      if (!saved) {
        await saveSite(defaultSite);
        saved = defaultSite;
      }
    } else {
      saved = JSON.parse(await readFile(file, "utf8"));
    }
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
  if (databaseEnabled) {
    await pool.query(
      `INSERT INTO portfolio_site (id, content_json)
       VALUES (1, $1::jsonb)
       ON CONFLICT (id)
       DO UPDATE SET content_json = EXCLUDED.content_json, updated_at = CURRENT_TIMESTAMP`,
      [JSON.stringify({ ...site, schemaVersion: defaultSite.schemaVersion })]
    );
    return;
  }
  await mkdir(directory, { recursive: true });
  const temporary = `${file}.tmp`;
  await writeFile(temporary, `${JSON.stringify({ ...site, schemaVersion: defaultSite.schemaVersion }, null, 2)}\n`, "utf8");
  await rename(temporary, file);
}
