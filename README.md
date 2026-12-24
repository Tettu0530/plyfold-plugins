# Plyfold plugins

Official plugins for [Plyfold](https://github.com/Tettu0530/plyfold), released apart from the app.

| Plugin | What it adds |
|---|---|
| [openkodo](plugins/openkodo) | [OpenKodo](https://openkodo.dev) as a provider for Claude Code and Codex profiles: base URLs, the model list and the 5-hour, 7-day and plan usage windows |
| [claude-context](plugins/claude-context) | What fills a Claude Code session's context window (system prompt, tools, MCP, skills, the conversation, free space), read from its `/context` command and shown under the context meter. Needs Plyfold 0.27 |

## Install

In Plyfold, open the Plugins screen (the puzzle icon at the left edge of the window) and add one from "Official
plugins". Versions of Plyfold without that list can install a file: download a `.plyfold-plugin` from [Releases](https://github.com/Tettu0530/plyfold-plugins/releases) and open it with
Plyfold 0.21 or later (double-click it, drop it on the window, or use Settings → Plugins → Install from file). Plyfold
shows what the plugin adds, and for a provider which hosts it sends requests to, before installing it.

To use the OpenKodo plugin, create a Claude Code or Codex profile, choose "Custom provider", pick OpenKodo and paste
an `ok_live_…` key from the OpenKodo console. The icon is a generic one; this repository is not affiliated with
OpenKodo.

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
