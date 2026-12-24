// Runs the test-reports transform on the recorded output of each tool (tests/fixtures/test-reports: Vitest 5.1, Jest 30.5,
// pytest 9.2, Go 1.27 and ESLint 10.17 on small sample projects; only the folder names were changed).
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

const source = readFileSync(new URL("../plugins/test-reports/report.js", import.meta.url), "utf8");
const transform = new Function(`${source}\nreturn transform;`)();
const output = (name) => readFileSync(new URL(`fixtures/test-reports/${name}.txt`, import.meta.url), "utf8");
const read = (name) => transform({ output: output(name) });
const totals = (r) => [r.passed, r.failed, r.skipped ?? 0];
const where = (r) => r.failures.map((f) => [f.name, f.file, f.line]);

const vitest = read("vitest-fail");
assert.deepEqual(totals(vitest), [3, 3, 2]);
assert.deepEqual(where(vitest), [
  ["vt/broken.test.ts", "vt/broken.test.ts", 1],
  ["math > rounds > down", "vt/math.test.ts", 5],
  ["joins", "vt/text.test.ts", 2],
]);
assert.equal(vitest.failures[1].message, "AssertionError: expected 3 to be 2 // Object.is equality");
assert.deepEqual(read("npm-test"), vitest);
assert.deepEqual(totals(read("vitest-pass")), [1, 0, 0]);
assert.deepEqual(read("vitest-color"), read("vitest-verbose"));
// Projects, and two tests that share one error
assert.deepEqual(where(read("vitest-projects")), [
  ["same 1 > one", "proj/a.test.ts", 2],
  ["same 2 > one", "proj/a.test.ts", 2],
  ["math > rounds > down", "vt/math.test.ts", 5],
]);
// An error outside the tests fails the run
assert.deepEqual(totals(read("vitest-late")), [1, 1, 0]);

const jest = read("jest-fail");
assert.deepEqual(totals(jest), [2, 3, 2]);
assert.deepEqual(where(jest), [
  ["throws", "jt/throw.spec.js", 1],
  ["jt/broken.spec.js", "jt/broken.spec.js", 1],
  ["math › rounds down", "jt/math.spec.js", 4],
]);
assert.match(jest.failures[2].message, /Expected: 2\nReceived: 3$/);
assert.deepEqual(totals(read("jest-pass")), [1, 1, 0]);
assert.deepEqual(totals(read("jest-verbose")), [1, 1, 2]);

const pytest = read("pytest-fail");
assert.deepEqual(totals(pytest), [3, 4, 2]);
assert.deepEqual(where(pytest), [
  ["test_rounds", "tests/test_math.py", 4],
  ["test_even[1]", "tests/test_math.py", 10],
  ["TestBox::test_open", "tests/test_math.py", 15],
  ["test_db", "tests/test_math.py", 12],
]);
assert.equal(pytest.failures[2].message, "ValueError: box - is shut");
assert.deepEqual(read("pytest-q"), pytest);
assert.deepEqual(totals(read("pytest-pass")), [1, 0, 0]);
assert.deepEqual(totals(read("pytest-q-pass")), [1, 0, 0]);
assert.deepEqual(where(read("pytest-collect")), [["bad/test_broken.py", "bad/test_broken.py", 1]]);
assert.throws(() => read("pytest-none"), /no tests ran/);

const go = read("go-fail");
assert.deepEqual(totals(go), [1, 3, 0]);
assert.deepEqual(where(go), [
  ["example.com/lab/broken", "broken/b_test.go", 3],
  ["TestRounds", "calc_test.go", 4],
  ["TestTable/odd_one", "calc_test.go", 8],
  ["TestPanics", undefined, undefined],
]);
assert.equal(go.failures[3].message, "panic: assignment to entry in nil map");
assert.deepEqual(totals(read("go-pass")), [1, 0, 0]);
assert.deepEqual(where(read("go-v")), where(go).slice(1, 3));
assert.equal(read("go-v").failures[1].message, "odd");

const eslint = read("eslint-fail");
assert.deepEqual(totals(eslint), [0, 3, 0]);
assert.deepEqual(where(eslint), [
  ["no-undef", "src/bad.js", 2],
  ["no-debugger", "src/bad.js", 3],
  ["error", "src/syntax.js", 1],
]);
assert.deepEqual(read("npm-lint"), eslint);
assert.throws(() => read("eslint-warn"), /warnings only/);
assert.throws(() => read("eslint-pass"), /no output of a known tool/);

// Two runs in one command add up, but not when the start of the output was cut off
const twice = output("vitest-pass") + output("vitest-fail");
assert.deepEqual(totals(transform({ output: twice })), [4, 3, 2]);
assert.throws(() => transform({ output: "x".repeat(32 * 1024) + twice }), /too long/);
assert.deepEqual(totals(transform({ output: "x".repeat(32 * 1024) + "\n" + output("jest-fail") })), [2, 3, 2]);
assert.throws(() => transform({ output: "x".repeat(32 * 1024) + "\n" + output("go-fail") }), /too long/);
assert.deepEqual(transform({ output: output("vitest-fail").replace(/\n/g, "\r\n") }), vitest);
console.log("test-reports: ok");
