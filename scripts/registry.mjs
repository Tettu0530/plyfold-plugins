// registry.json is the list Plyfold reads: for each plugin its newest released package and that file's sha256.
//   node scripts/registry.mjs entry <id> <package file>   print the entry for a package about to be released
//   node scripts/registry.mjs add <entry file>            put that entry into registry.json
//   node scripts/registry.mjs thumbnails                  copy thumbnails/<id>.svg into registry.json
// The release workflow runs the first two. To take a plugin off the list, remove its entry (and its folder) in a pull request.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const REPO = "https://github.com/Tettu0530/plyfold-plugins";
const FILE = new URL("../registry.json", import.meta.url);
const [command, ...args] = process.argv.slice(2);

function entry(id, file) {
  const m = JSON.parse(readFileSync(new URL(`../plugins/${id}/plugin.json`, import.meta.url), "utf8"));
  const bytes = readFileSync(file);
  return {
    id,
    name: m.name,
    version: m.version,
    description: m.description,
    schema: m.schema,
    package: {
      url: `${REPO}/releases/download/${id}-v${m.version}/${id}-${m.version}.plyfold-plugin`,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      size: bytes.length,
    },
  };
}

/** The picture on a plugin's card. Kept outside the plugin's folder, so it can change without a release */
function thumbnail(id) {
  const file = new URL(`../thumbnails/${id}.svg`, import.meta.url);
  return existsSync(file) ? readFileSync(file, "utf8").trim() : undefined;
}

function write(change) {
  const index = JSON.parse(readFileSync(FILE, "utf8"));
  index.plugins = change(index.plugins)
    .sort((a, b) => (a.id < b.id ? -1 : 1))
    .map((p) => ({ ...p, thumbnail: thumbnail(p.id) }));
  writeFileSync(FILE, `${JSON.stringify(index, null, 2)}\n`);
}

if (command === "entry" && args.length === 2) console.log(JSON.stringify(entry(...args), null, 2));
else if (command === "add" && args.length === 1) {
  const next = JSON.parse(readFileSync(args[0], "utf8"));
  write((plugins) => [...plugins.filter((p) => p.id !== next.id), next]);
} else if (command === "thumbnails" && args.length === 0) write((plugins) => plugins);
else {
  console.error("usage: registry.mjs entry <id> <package file> | add <entry file> | thumbnails");
  process.exit(2);
}
