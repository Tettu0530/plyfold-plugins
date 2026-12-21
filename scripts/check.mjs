// Checks every plugin folder the way Plyfold's loader does for the parts that can go wrong in a pull request:
// the manifest parses, its id matches the folder, it uses a schema Plyfold reads (1 to 6) and https URLs, and its files
// stay small.
// Plyfold still checks everything again when a package is installed.
import { readdirSync, readFileSync, statSync } from "node:fs";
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
process.exit(failed ? 1 : 0);
