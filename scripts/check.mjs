// Checks every plugin folder the way Plyfold's loader does for the parts that can go wrong in a pull request:
// the manifest parses, its id matches the folder, it uses a schema Plyfold reads (1 to 6) and https URLs, and its files
// stay small. registry.json, the list Plyfold reads, must name plugins of this repository and their own releases.
// Plyfold still checks everything again when a package is installed.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../plugins/", import.meta.url).pathname;
const ID = /^[a-z0-9][a-z0-9-]{0,63}$/;
let failed = false;
const fail = (id, msg) => {
  console.error(`${id}: ${msg}`);
  failed = true;
};

function files(dir) {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? files(p) : [p];
  });
}

for (const id of readdirSync(root)) {
  const dir = join(root, id);
  if (!statSync(dir).isDirectory()) continue;
  let m;
  try {
    m = JSON.parse(readFileSync(join(dir, "plugin.json"), "utf8"));
  } catch (e) {
    fail(id, `plugin.json: ${e.message}`);
    continue;
  }
  if (!Number.isInteger(m.schema) || m.schema < 1 || m.schema > 6) fail(id, "schema must be 1 to 6");
  if (m.id !== id || !ID.test(id)) fail(id, "id must match the folder (lowercase letters, digits and dashes)");
  if (typeof m.name !== "string" || !m.name.trim()) fail(id, "name is missing");
  if (typeof m.description !== "string" || !m.description.trim()) fail(id, "description is missing (Plyfold's list shows it)");
  if (typeof m.version !== "string" || !/^\d+\.\d+\.\d+/.test(m.version)) fail(id, "version must be x.y.z");
  for (const url of JSON.stringify(m).match(/"[a-z]+:\/\/[^"]*"/g) ?? []) {
    if (!url.startsWith('"https://')) fail(id, `only https URLs: ${url}`);
  }
  const all = files(dir);
  const bytes = all.reduce((n, f) => n + statSync(f).size, 0);
  if (all.length > 200) fail(id, "more than 200 files");
  if (bytes > 4 * 1024 * 1024) fail(id, "more than 4 MB");
  if (!failed) console.log(`${id} ${m.version}: ok`);
}
const registry = JSON.parse(readFileSync(new URL("../registry.json", import.meta.url), "utf8"));
if (registry.format !== 1 || !Array.isArray(registry.plugins)) fail("registry.json", "format must be 1, with a list of plugins");
const seen = new Set();
for (const p of registry.plugins ?? []) {
  const where = `registry.json ${p.id}`;
  if (seen.has(p.id)) fail(where, "listed twice");
  seen.add(p.id);
  if (!ID.test(p.id) || !existsSync(join(root, p.id, "plugin.json"))) fail(where, "no such plugin in plugins/");
  const url = `https://github.com/Tettu0530/plyfold-plugins/releases/download/${p.id}-v${p.version}/${p.id}-${p.version}.plyfold-plugin`;
  if (p.package?.url !== url) fail(where, `the package must be ${url}`);
  if (!/^[0-9a-f]{64}$/.test(p.package?.sha256 ?? "")) fail(where, "sha256 must be 64 hex digits");
  const file = new URL(`../thumbnails/${p.id}.svg`, import.meta.url);
  const svg = existsSync(file) ? readFileSync(file, "utf8").trim() : undefined;
  if (svg !== p.thumbnail) fail(where, "the thumbnail differs from thumbnails/: run node scripts/registry.mjs thumbnails");
  if (svg && (!svg.startsWith("<svg") || svg.length > 32 * 1024)) fail(where, "a thumbnail is an SVG of at most 32 KB");
  if (!p.name || !p.description || !Number.isInteger(p.schema)) fail(where, "name, description and schema are needed");
}
if (!failed) console.log(`registry.json: ${seen.size} plugins`);
process.exit(failed ? 1 : 0);
