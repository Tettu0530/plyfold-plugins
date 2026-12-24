// Reads the output of a test or lint command into counts and failures. The tool is told from its output, not from the
// command, so that `npm test` works whatever it runs. When the output cannot be read for sure, it throws: Plyfold then
// shows the check without counts, which is better than wrong ones.

// Plyfold hands over the last 32 K characters of the output, so longer output has lost its start
const KEPT = 32 * 1024;

function transform(input) {
  const cut = input.output.length >= KEPT;
  const text = input.output.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, "").replace(/\r\n?/g, "\n");
  for (const read of [vitest, jest, pytest, goTest, eslint]) {
    const report = read(text, cut);
    if (report) return report;
  }
  throw new Error("no output of a known tool");
}

/** Adds up the summaries of a tool that ran more than once. With the start cut off, some may be missing */
function total(summaries, cut) {
  if (cut && summaries.length > 1) throw new Error("the output is too long to count every run");
  const sum = { passed: 0, failed: 0, skipped: 0 };
  for (const s of summaries) for (const key in sum) sum[key] += s[key];
  return sum;
}

/** "2 failed | 3 passed" or "2 failed, 3 passed" as { failed: 2, passed: 3 } */
function counts(text) {
  const out = {};
  for (const m of text.matchAll(/(\d+) ([a-z]+)/g)) out[m[2]] = Number(m[1]);
  return (word) => out[word] || 0;
}

/** The first place in `block` that `pattern` (path, line) finds, in the test's own file when it is there */
function place(block, pattern, file) {
  const all = [...block.matchAll(pattern)].map((m) => ({ file: m[1], line: Number(m[2]) }));
  return all.find((p) => p.file === file) || all.find((p) => !p.file.includes("node_modules")) || { file };
}

/** The same failure printed twice (Jest repeats them in a long run) is listed once */
function unique(failures) {
  const seen = new Set();
  return failures.filter((f) => {
    const key = `${f.file} ${f.name}`;
    return !seen.has(key) && seen.add(key);
  });
}

function vitest(text, cut) {
  const runs = [...text.matchAll(/^ +Test Files +(.*)\n +Tests +(.*)(?:\n +Type Errors +.*)?(?:\n +Errors +(\d+) error)?/gm)];
  if (runs.length === 0) return null;
  const failures = [];
  let brokenFiles = 0;
  // Each block runs from its FAIL lines to the ruled line after it; tests with the same error share one block
  for (const m of text.matchAll(/((?:^ FAIL  .*\n)+)([\s\S]*?)(?=^ FAIL  |^⎯{5}|$(?![\s\S]))/gm)) {
    for (const row of m[1].trimEnd().split("\n")) {
      const title = row.replace(/^ FAIL  (?:\|[^|]+\| )?/, "").trim();
      const suite = title.match(/^(.+?) \[ .+ \]$/);
      const at = title.indexOf(" > ");
      const file = suite ? suite[1] : at < 0 ? title : title.slice(0, at);
      if (suite) brokenFiles++;
      failures.push({ name: suite || at < 0 ? file : title.slice(at + 3), message: m[2].split("\n")[0], ...place(m[2], /^ ❯ (?:.* )?(\S+?):(\d+):\d+$/gm, file) });
    }
  }
  const sum = total(
    runs.map((r) => {
      const n = counts(r[2]);
      return { passed: n("passed"), failed: n("failed") + Number(r[3] || 0), skipped: n("skipped") + n("todo") };
    }),
    cut,
  );
  // A file that did not load has no tests to count, but it is a failure
  sum.failed += brokenFiles;
  if (sum.failed === 0) sum.failed = runs.reduce((n, r) => n + counts(r[1])("failed"), 0);
  return { ...sum, failures: unique(failures) };
}

function jest(text, cut) {
  const runs = [...text.matchAll(/^Test Suites: +(.*)\nTests: +(.*)$/gm)];
  if (runs.length === 0) return null;
  const failures = [];
  const broken = new Set();
  for (const part of text.split(/^(?=(?:FAIL|PASS) )/m)) {
    const file = (part.match(/^FAIL (?:\S+ )??(\S+\.\w+)(?: \([\d.]+ m?s\))?$/m) || [])[1];
    if (!file) continue;
    for (const m of part.matchAll(/^  ● (.+)\n([\s\S]*?)(?=^  ● |^Test Suites:|$(?![\s\S]))/gm)) {
      if (m[1] === "Console") continue;
      const suite = m[1] === "Test suite failed to run";
      if (suite) broken.add(file);
      const lines = m[2].split("\n").map((l) => l.trim()).filter(Boolean);
      const message = [lines[0], ...lines.filter((l) => /^(Expected|Received)\b.*: /.test(l))].join("\n");
      failures.push({ name: suite ? file : m[1], message, ...place(m[2], /^ +at (?:.*\()?([^()\s]+?):(\d+):\d+\)?$/gm, file) });
    }
  }
  const sum = total(
    runs.map((r) => {
      const n = counts(r[2]);
      return { passed: n("passed"), failed: n("failed"), skipped: n("skipped") + n("todo") };
    }),
    cut,
  );
  sum.failed += broken.size;
  if (sum.failed === 0) sum.failed = runs.reduce((n, r) => n + counts(r[1])("failed"), 0);
  return { ...sum, failures: unique(failures) };
}

function pytest(text, cut) {
  const word = "(?:failed|passed|skipped|deselected|xfailed|xpassed|warnings?|errors?|rerun)";
  const runs = [...text.matchAll(new RegExp(`^=* ?(\\d+ ${word}(?:, \\d+ ${word})*) in [\\d.]+s\\b.*$`, "gm"))];
  if (runs.length === 0) return null;
  const sum = total(
    runs.map((r) => {
      const n = counts(r[1]);
      return { passed: n("passed") + n("xpassed"), failed: n("failed") + n("error") + n("errors"), skipped: n("skipped") + n("xfailed") };
    }),
    cut,
  );
  if (sum.passed + sum.failed + sum.skipped === 0) throw new Error("no tests ran");
  // The traceback of each failure, under a heading with its name
  const blocks = new Map();
  for (const m of text.matchAll(/^_{3,} (.+?) _{3,}\n([\s\S]*?)(?=^_{3,} .+ _{3,}$|^={3,} |$(?![\s\S]))/gm)) {
    blocks.set(m[1].replace(/^ERROR (?:at (?:setup|teardown) of|collecting) /, ""), m[2]);
  }
  const failures = [];
  for (const m of text.matchAll(/^(?:FAILED|ERROR) (\S+?\.py)(?:::(.+?))?(?: - (.*))?$/gm)) {
    const [, file, test, short] = m;
    const block = blocks.get(test ? test.replace(/::/g, ".") : file) || "";
    const why = block.match(/^E +(.+)$/m);
    failures.push({ name: test || file, message: why ? why[1] : short, ...place(block, /^(\S+?\.py):(\d+): /gm, file) });
  }
  return { ...sum, failures: unique(failures) };
}

/** Counts packages: plain `go test` does not say how many tests passed */
function goTest(text, cut) {
  const packages = [...text.matchAll(/^(ok|FAIL)[ \t]+(\S+)[ \t]+(\(cached\)|[\d.]+s|\[.+\]).*$/gm)];
  if (packages.length === 0) return null;
  if (cut) throw new Error("the output is too long to count every package");
  const failures = [];
  let from = 0;
  for (const m of packages) {
    const block = text.slice(from, m.index);
    from = m.index + m[0].length;
    if (m[1] === "ok") continue;
    const found = [...block.matchAll(/^( *)--- FAIL: (.+) \([\d.]+s\)$/gm)];
    // A test with failed subtests says nothing itself: its subtests are listed instead
    const tests = found.filter((t) => !found.some((o) => o[2].startsWith(`${t[2]}/`)));
    for (const t of tests) {
      const rest = block.slice(t.index + t[0].length + 1);
      // The reason is printed under the test, or where the test ran with -v
      const ran = block.indexOf(`=== RUN   ${t[2]}\n`);
      const reason = /^ +(\S+\.go):(\d+): (.*)/;
      const why = rest.match(reason) || (ran < 0 ? null : block.slice(block.indexOf("\n", ran) + 1).match(reason));
      const panic = rest.match(/^(panic: .*?)(?: \[recovered.*)?\n/);
      failures.push({ name: t[2], message: why ? why[3] : panic ? panic[1] : undefined, file: why ? why[1] : undefined, line: why ? Number(why[2]) : undefined });
    }
    if (tests.length === 0) {
      const build = block.match(/^(\S+\.go):(\d+):\d+: (.*)$/m);
      failures.push({ name: m[2], message: build ? build[3] : m[3], file: build ? build[1] : undefined, line: build ? Number(build[2]) : undefined });
    }
  }
  const failed = packages.filter((m) => m[1] === "FAIL").length;
  return { passed: packages.length - failed, failed, failures };
}

/** Counts errors. ESLint does not say how many files were fine, and warnings do not fail a check */
function eslint(text, cut) {
  const runs = [...text.matchAll(/^✖ \d+ problems? \((\d+) errors?, \d+ warnings?\)$/gm)];
  if (runs.length === 0) return null;
  const sum = total(runs.map((r) => ({ passed: 0, failed: Number(r[1]), skipped: 0 })), cut);
  if (sum.failed === 0) throw new Error("warnings only");
  const failures = [];
  let file;
  for (const row of text.split("\n")) {
    if (/^(?:\/|[A-Za-z]:\\)/.test(row)) file = row;
    const m = row.match(/^ +(\d+):\d+ +error +(.+?)(?:  +(\S+))?$/);
    if (m) failures.push({ name: m[3] || "error", message: m[2], file, line: Number(m[1]) });
  }
  // Paths are absolute: keep them from the folder all the files share
  const dirs = failures.filter((f) => f.file).map((f) => f.file.split(/[\\/]/).slice(0, -1));
  let shared = 0;
  while (dirs.length && dirs.every((d) => d[shared] !== undefined && d[shared] === dirs[0][shared])) shared++;
  for (const f of failures) if (f.file) f.file = f.file.split(/[\\/]/).slice(Math.max(shared - 1, 1)).join("/");
  return { ...sum, failures };
}
