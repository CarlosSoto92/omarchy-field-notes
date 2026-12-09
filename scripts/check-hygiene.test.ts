import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { test, type TestContext } from "node:test";
import { fileURLToPath } from "node:url";

const scanner = fileURLToPath(new URL("./check-hygiene.ts", import.meta.url));
const ip = (...octets: number[]) => octets.join(".");
const linuxHome = (user: string) => ["", "home", user, "demo"].join("/");
const windowsHome = (user: string) => ["C:", "Users", user, "demo"].join("\\");
const driveLink = "https://" + ["drive", "google", "com"].join(".") + "/file/demo";
const loopbackLink = "http://" + ip(127, 0, 0, 1) + ":8080/demo";
const localhostLink = "http://" + "local" + "host/demo";
const example = " <!-- hygiene:allow-example -->";

function fixture(testContext: TestContext) {
  const temp = mkdtempSync(join(tmpdir(), "ofn-hygiene-"));
  testContext.after(() => rmSync(temp, { recursive: true, force: true }));
  const root = join(temp, "repo");
  mkdirSync(root);

  const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "pipe" });
  git("init", "--quiet");
  const write = (path: string, contents: string) => writeFileSync(join(root, path), contents);
  const run = (args: string[] = [], envTerms = "") => {
    const result = spawnSync(process.execPath, [scanner, "--root", root, ...args], {
      cwd: temp,
      encoding: "utf8",
      env: { ...process.env, HYGIENE_DENY_TERMS: envTerms },
    });
    assert.ifError(result.error);
    assert.equal(result.signal, null);
    return result;
  };
  return { git, root, run, temp, write };
}

test("detects concrete local home paths in Linux and Windows", (t) => {
  const { write, run } = fixture(t);
  write("bad.md", [
    linuxHome("demo-account"),
    windowsHome("Demo Account"),
    JSON.stringify(windowsHome("demo-account")),
  ].join("\n"));
  const { status, stdout } = run(["--json"]);
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).findings, [1, 2, 3].map((line) => ({
    path: "bad.md",
    line,
    rule: "local-home-path",
  })));
  assert.doesNotMatch(stdout, /demo account|demo-account/i);
});

test("accepts generic placeholders for both home path styles", (t) => {
  const { write, run } = fixture(t);
  const placeholders = ["<user>", "<usuario>", "$USER", "$" + "{USER}", "USER"];
  write("examples.md", placeholders.flatMap((user) => [linuxHome(user), windowsHome(user)]).join("\n"));
  const { status, stdout } = run();
  assert.equal(status, 0);
  assert.match(stdout, /0 finding/);
});

test("matches all private and shared IPv4 ranges, including boundaries", (t) => {
  const { write, run } = fixture(t);
  const addresses = [
    ip(10, 0, 0, 1), ip(172, 16, 0, 1), ip(172, 31, 255, 1),
    ip(192, 168, 0, 1), ip(100, 64, 0, 1), ip(100, 127, 255, 1),
  ];
  write("addresses.md", addresses.map((address) => "Connection to " + address + ".").join("\r\n"));
  const { status, stdout } = run(["--json"]);
  assert.equal(status, 1);
  const { findings } = JSON.parse(stdout);
  assert.deepEqual(findings.map(({ line, rule }) => [line, rule]),
    addresses.map((_, index) => [index + 1, "private-ip"]));
  for (const address of addresses) assert.equal(stdout.includes(address), false);
});

test("accepts public IPv4, invalid octets and longer numeric dotted strings", (t) => {
  const { write, run } = fixture(t);
  write("addresses.md", [
    ip(9, 0, 0, 1), ip(110, 0, 0, 1), ip(172, 15, 0, 1), ip(172, 32, 0, 1),
    ip(192, 169, 0, 1), ip(100, 63, 0, 1), ip(100, 128, 0, 1),
    ip(10, 0, 260, 1), ip(1, 10, 0, 0, 1), ip(10, 0, 0, 1, 2),
  ].join("\n"));
  assert.equal(run().status, 0);
});

test("reports each secret family without echoing the source", (t) => {
  const { write, run } = fixture(t);
  const suffix = "fixture" + "Only";
  const secrets = [
    "ghp" + "_" + suffix,
    "github_pat" + "_" + suffix,
    "AK" + "IA" + "A".repeat(16),
    ["-----BEGIN", "OPENSSH", "PRIVATE", "KEY-----"].join(" "),
    "op:" + "//" + suffix + "/item",
    ..."bpas".split("").map((type) => "xox" + type + "-" + suffix),
  ];
  write("secrets.md", secrets.join("\n"));
  const { status, stdout, stderr } = run(["--json"]);
  assert.equal(status, 1);
  assert.equal(stderr, "");
  assert.deepEqual(JSON.parse(stdout).findings.map(({ line, rule }) => [line, rule]),
    secrets.map((_, index) => [index + 1, "secret"]));
  for (const secret of secrets) assert.equal(stdout.includes(secret), false);
});

test("requires example annotations on the same line and applies them only to links", (t) => {
  const { write, run } = fixture(t);
  write("links.md", [
    driveLink,
    loopbackLink,
    localhostLink,
    example,
    driveLink + example,
    loopbackLink + example,
    localhostLink + example + " " + ip(10, 0, 0, 1),
    localhostLink.replace("/demo", ".example/demo"),
  ].join("\n"));
  const { status, stdout } = run(["--json"]);
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).findings.map(({ line, rule }) => [line, rule]), [
    [1, "restricted-link"], [2, "restricted-link"], [3, "restricted-link"], [7, "private-ip"],
  ]);
});

test("uses both deny-term sources case-insensitively and redacts matching filenames", (t) => {
  const { write, run, temp } = fixture(t);
  const fileTerm = ["fixture", "from", "file"].join(".");
  const envTerm = ["fixture", "from", "environment"].join("-");
  const list = join(temp, "deny.txt");
  writeFileSync(list, "\r\n " + fileTerm + " \r\n");
  write("notes.md", fileTerm.toUpperCase() + "\n" + envTerm.toUpperCase());
  write(envTerm + ".md", "clean text");
  assert.equal(run().status, 0);

  const { status, stdout } = run(["--json", "--deny-terms-file", list], "unused, " + envTerm + ",");
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).findings, [
    { path: "[redacted path]", line: null, rule: "deny-term" },
    { path: "notes.md", line: 1, rule: "deny-term" },
    { path: "notes.md", line: 2, rule: "deny-term" },
  ]);
  for (const term of [fileTerm, envTerm]) assert.equal(stdout.toLowerCase().includes(term), false);
});

test("includes tracked files, even if ignored, and excludes ignored untracked files and Git metadata", (t) => {
  const { git, write, run } = fixture(t);
  write(".gitignore", "*.local\n");
  write("tracked.local", linuxHome("demo-account"));
  git("add", "--force", "tracked.local");
  write("ignored.local", linuxHome("demo-account"));
  write(".git/fixture", linuxHome("demo-account"));
  write("new file.md", linuxHome("demo-account"));
  const { status, stdout } = run(["--json"]);
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).findings.map(({ path }) => path).sort(), ["new file.md", "tracked.local"]);
});

test("detects sensitive staged content after the worktree file has been cleaned", (t) => {
  const { git, write, run } = fixture(t);
  write("notes.md", linuxHome("demo-account"));
  git("add", "notes.md");
  write("notes.md", "clean content");
  const { status, stdout } = run(["--json"]);
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).findings, [
    { path: "notes.md", line: 1, rule: "local-home-path", source: "index" },
  ]);
});

test("scans a symlink target as text without opening the external file", (t) => {
  const { root, temp, run } = fixture(t);
  const outside = join(temp, "external.txt");
  writeFileSync(outside, linuxHome("demo-account"));
  symlinkSync("../external.txt", join(root, "link.md"));
  assert.equal(run().status, 0);
  symlinkSync(linuxHome("demo-account"), join(root, "local-link.md"));
  const { status, stdout } = run(["--json"]);
  assert.equal(status, 1);
  assert.deepEqual(JSON.parse(stdout).findings, [
    { path: "local-link.md", line: 1, rule: "local-home-path" },
  ]);
});

test("does not read through a symlink that replaced a tracked directory", (t) => {
  const { git, root, temp, write, run } = fixture(t);
  mkdirSync(join(root, "notes"));
  write("notes/test.md", "clean content");
  git("add", "notes/test.md");
  rmSync(join(root, "notes"), { recursive: true });
  const outside = join(temp, "external");
  mkdirSync(outside);
  writeFileSync(join(outside, "test.md"), linuxHome("demo-account"));
  symlinkSync("../external", join(root, "notes"));
  assert.equal(run().status, 0);
});

test("shows help and returns a separate error for invalid arguments", (t) => {
  const { run } = fixture(t);
  assert.equal(run(["--help"]).status, 0);
  const { status, stdout, stderr } = run(["--deny-terms-file"]);
  assert.equal(status, 2);
  assert.equal(stdout, "");
  assert.match(stderr, /missing its value/);
});
