// registry.json is the list Plyfold reads: for each plugin its newest released package and that file's sha256.
//   node scripts/registry.mjs entry <id> <package file>   print the entry for a package about to be released
//   node scripts/registry.mjs add <entry file>            put that entry into registry.json
// The release workflow runs both. To take a plugin off the list, remove its entry (and its folder) in a pull request.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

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

function add(next) {
  const index = JSON.parse(readFileSync(FILE, "utf8"));
  index.plugins = [...index.plugins.filter((p) => p.id !== next.id), next].sort((a, b) => (a.id < b.id ? -1 : 1));
  writeFileSync(FILE, `${JSON.stringify(index, null, 2)}\n`);
}

if (command === "entry" && args.length === 2) console.log(JSON.stringify(entry(...args), null, 2));
else if (command === "add" && args.length === 1) add(JSON.parse(readFileSync(args[0], "utf8")));
else {
  console.error("usage: registry.mjs entry <id> <package file> | add <entry file>");
  process.exit(2);
}
