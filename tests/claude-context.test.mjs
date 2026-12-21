// Runs the claude-context transform on Claude Code's real /context answer (claude-agent-acp 0.117, the tool list cut
// short) and checks the rows Plyfold gets.
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../plugins/claude-context/context.js", import.meta.url), "utf8");
const transform = new Function(`${source}\nreturn transform;`)();

const output = `## Context Usage

**Model:** claude-opus-5-5  
**Tokens:** 45k / 400k (11%)

### Estimated usage by category

| Category | Tokens | Percentage |
|----------|--------|------------|
| System prompt | 2.7k | 0.7% |
| System tools | 8.8k | 2.2% |
| MCP tools | 724 | 0.2% |
| MCP server instructions | 5.4k | 1.4% |
| MCP tools (deferred) | 542.5k | 135.6% |
| System tools (deferred) | 20.6k | 5.2% |
| Skills | 10k | 2.5% |
| Messages | 17.4k | 4.3% |
| Free space | 322k | 80.5% |
| Autocompact buffer | 33k | 8.3% |

### MCP Tools

| Tool | Server | Tokens |
|------|--------|--------|
| mcp__docs__read | docs | 311 |
`;

const out = transform({ command: "/context", output });
assert.deepEqual(
  out.rows.map((r) => [r.id, r.kind, r.tokens]),
  [
    ["system_prompt", "used", 2700],
    ["system_tools", "used", 8800],
    ["mcp_tools", "used", 724],
    ["mcp_instructions", "used", 5400],
    ["skills", "used", 10000],
    ["messages", "used", 17400],
    ["free_space", "free", 322000],
    ["autocompact_buffer", "buffer", 33000],
  ],
);
assert.equal(out.used, 45000);
assert.equal(out.size, 400000);
assert.deepEqual(transform({ command: "/context", output: "no table" }).rows, []);
console.log("claude-context: ok");
