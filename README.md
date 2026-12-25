# Plyfold plugins

Official plugins for [Plyfold](https://github.com/Tettu0530/plyfold), released apart from the app.

| Plugin | What it adds |
|---|---|
| [openkodo](plugins/openkodo) | [OpenKodo](https://openkodo.dev) as a provider for Claude Code and Codex profiles: base URLs, the model list and the 5-hour, 7-day and plan usage windows |
| [claude-context](plugins/claude-context) | What fills a Claude Code session's context window (system prompt, tools, MCP, skills, the conversation, free space), read from its `/context` command and shown under the context meter. Needs Plyfold 0.27 |
| [test-reports](plugins/test-reports) | Counts and failures (test name, file and line, reason) from pytest, Vitest, Jest, `go test` and ESLint, shown beside each check in Compare |

## Install

In Plyfold, open the Plugins screen (the puzzle icon at the left edge of the window) and add one from "Official
plugins". Versions of Plyfold without that list can install a file: download a `.plyfold-plugin` from [Releases](https://github.com/Tettu0530/plyfold-plugins/releases) and open it with
Plyfold 0.21 or later (double-click it, drop it on the window, or use Settings → Plugins → Install from file). Plyfold
shows what the plugin adds, and for a provider which hosts it sends requests to, before installing it.

To use the OpenKodo plugin, create a Claude Code or Codex profile, choose "Custom provider", pick OpenKodo and paste
an `ok_live_…` key from the OpenKodo console. The icon is a generic one; this repository is not affiliated with
OpenKodo.

### Test reports

Set your checks in Settings → Repositories, then run them in Compare. The plugin reads:

- the tools themselves: `pytest`, `npx vitest run`, `npx jest`, `go test ./...`, `npx eslint .` and the like
- scripts that run them: `npm test`, `pnpm test`, `yarn test`, `make test`, `npm run lint` and the like

Good to know:

- The command has to start with one of these. From Plyfold 0.30.1 it may come after `cd <folder> &&`, as in `cd web && npm test`.
- A test file that fails to load counts as one failure.
- `go test` counts packages, because its output does not say how many tests passed.
- ESLint counts errors, not warnings, and shows nothing when there are none.
- Plyfold keeps the last 32 K characters of the output. When the numbers cannot be read from them for sure, none are shown.

## Write a plugin

A plugin is a folder with a `plugin.json` and the files it names. Most parts are declarations; scripts (such as a
context reader's transform) run in Plyfold's sandbox with no files, keys or network. The format is described in
Plyfold's [plugin guide](https://github.com/Tettu0530/plyfold/blob/main/docs/plugin-guide.md).

1. Add a folder under `plugins/` named after the plugin id.
2. `node scripts/check.mjs` checks the manifests, `tests/*.test.mjs` run the scripts on sample input, and
   `scripts/pack.sh <id>` builds `dist/<id>-<version>.plyfold-plugin`.
3. Optionally draw `thumbnails/<id>.svg` for its card in Plyfold: 2:1, on a dark background, 32 KB at most, with no
   links to other files. `node scripts/registry.mjs thumbnails` copies it into the list once the plugin is released.
4. Try the package in Plyfold, then open a pull request.

Releases are made by pushing a tag `<id>-v<version>` that matches the plugin's `version`. The release workflow then
writes the package's address and SHA-256 to [registry.json](registry.json), the list Plyfold reads. Plyfold installs a
package only when it matches that SHA-256. To take a plugin off the list, remove its entry in a pull request.

## License

MIT
