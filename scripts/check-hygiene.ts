import { execFileSync } from "node:child_process";
import { lstatSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";

type Options = {
  root?: string;
  denyTermsFile?: string;
  json: boolean;
  help: boolean;
};

type Finding = { path: string; line: number | null; rule: string; source?: "index" };

class HygieneError extends Error {}

const usage = [
  "Usage: node scripts/check-hygiene.ts [--root <dir>] [--json] [--deny-terms-file <file>]",
  "       node scripts/check-hygiene.ts --help",
  "",
  "Scans the current Git worktree and any differing staged file contents.",
  "Additional case-insensitive literals can be supplied in HYGIENE_DENY_TERMS",
  "(comma-separated) or in a UTF-8 file (one term per line).",
  "A hygiene:allow-example annotation on the same line exempts example links only.",
  "Exit codes: 0 clean, 1 findings, 2 unable to scan.",
].join("\n");

function parseArgs(args: string[]): Options {
  const options: Options = { json: false, help: false };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    switch (arg) {
      case "--help":
        options.help = true;
        break;
      case "--json":
        options.json = true;
        break;
      case "--root":
      case "--deny-terms-file": {
        const value = args[++index];
        if (!value || value.startsWith("--")) {
          throw new HygieneError("An option is missing its value. See --help.");
        }
        options[arg === "--root" ? "root" : "denyTermsFile"] = value;
        break;
      }
      default:
        throw new HygieneError("Unknown option. See --help.");
    }
  }
  return options;
}

function git(cwd: string, args: string[]): string {
  try {
    return execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      stdio: ["ignore", "pipe", "pipe"],
    });
  } catch {
    throw new HygieneError("Unable to read the Git worktree.");
  }
}

function findRoot(option?: string): string {
  const directory = resolve(option ?? process.cwd());
  const root = git(directory, ["rev-parse", "--show-toplevel"]).replace(/\r?\n$/, "");
  if (option && realpathSync(directory) !== realpathSync(root)) {
    throw new HygieneError("--root must point to the root of a Git worktree.");
  }
  return realpathSync(root);
}

function readDenyTerms(file?: string): string[] {
  const terms = (process.env.HYGIENE_DENY_TERMS ?? "").split(",");
  if (file) {
    try {
      terms.push(...readFileSync(file, "utf8").split(/\r?\n/));
    } catch {
      throw new HygieneError("Unable to read the deny-terms file.");
    }
  }
  return [...new Set(terms.map((term) => term.trim().toLowerCase()).filter(Boolean))];
}

const homePaths = /\/home\/([^/\s"']+)\/|[a-z]:(?:\\{1,2}|\/)users(?:\\{1,2}|\/)([^\\/\t"']+)(?:\\{1,2}|\/)/gi;
const placeholders = new Set(["<user>", "<usuario>", "$USER", "$" + "{USER}", "USER"]);
const ipv4 = /(?<!\d|\d\.)(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})(?!\d|\.\d)/g;
const secrets = [
  /(?:ghp_|github_pat_)[a-z0-9_]+/i,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/,
  /op:\/\//i,
  /xox[bpas]-[a-z0-9-]+/i,
];
const exampleLinks = [
  /(?<![\w.-])drive\.google\.com(?![\w-]|\.[\w-])/i,
  /https?:\/\/(?:127\.0\.0\.1|localhost)(?![\w-]|\.[\w-])/i,
];
const exampleAnnotation = /(?:^|\s)hygiene:allow-example\b/;

function hasPrivateAddress(line: string): boolean {
  for (const [, ...parts] of line.matchAll(ipv4)) {
    const octets = parts.map(Number);
    const [first, second] = octets;
    if (octets.some((octet) => octet > 255)) continue;
    if (first === 10 ||
        (first === 172 && second >= 16 && second <= 31) ||
        (first === 192 && second === 168) ||
        (first === 100 && second >= 64 && second <= 127)) {
      return true;
    }
  }
  return false;
}

function rulesFor(line: string, denyTerms: string[], allowExamples: boolean): string[] {
  const rules: string[] = [];
  for (const [, unixUser, windowsUser] of line.matchAll(homePaths)) {
    if (!placeholders.has(unixUser ?? windowsUser)) {
      rules.push("local-home-path");
      break;
    }
  }
  if (hasPrivateAddress(line)) rules.push("private-ip");
  if (secrets.some((secret) => secret.test(line))) rules.push("secret");
  if ((!allowExamples || !exampleAnnotation.test(line)) &&
      exampleLinks.some((link) => link.test(line))) {
    rules.push("restricted-link");
  }
  const lowerLine = line.toLowerCase();
  if (denyTerms.some((term) => lowerLine.includes(term))) rules.push("deny-term");
  return rules;
}

function readCandidate(root: string, path: string): string | undefined {
  const absolute = join(root, path);
  try {
    // A removed tracked directory may have been replaced with an untracked symlink.
    const parent = dirname(absolute);
    if (realpathSync(parent) !== parent) return undefined;
    const stats = lstatSync(absolute);
    if (stats.isSymbolicLink()) return readlinkSync(absolute);
    if (stats.isFile()) return readFileSync(absolute, "utf8");
    // Git links to submodules are directory entries, not files in this worktree.
    return undefined;
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT" || code === "ENOTDIR") return undefined;
    throw new HygieneError("Unable to read a listed worktree file.");
  }
}

function stagedBlobs(root: string): Map<string, string> {
  const entries = git(root, [
    "diff", "--cached", "--raw", "-z", "--no-renames", "--no-abbrev", "--diff-filter=ACMT",
  ]).split("\0");
  const blobs = new Map<string, string>();
  for (let index = 0; index + 1 < entries.length; index += 2) {
    const [, mode, , object] = entries[index].split(" ");
    if (mode !== "160000") blobs.set(entries[index + 1], object);
  }
  return blobs;
}

function scan(root: string, denyTerms: string[]): { filesScanned: number; findings: Finding[] } {
  const files = git(root, ["ls-files", "-z", "--cached", "--others", "--exclude-standard"])
    .split("\0")
    .filter(Boolean);
  const staged = stagedBlobs(root);
  const findings: Finding[] = [];
  let filesScanned = 0;
  for (const path of new Set(files)) {
    if (path.split("/").includes(".git")) continue;
    const worktree = readCandidate(root, path);
    const blob = staged.get(path);
    const index = blob ? git(root, ["cat-file", "blob", blob]) : undefined;
    if (worktree === undefined && index === undefined) continue;
    filesScanned++;

    const pathRules = rulesFor(path, denyTerms, false);
    const displayPath = pathRules.length ? "[redacted path]" : path;
    for (const rule of pathRules) findings.push({ path: displayPath, line: null, rule });

    for (const [content, fromIndex] of [[worktree, false], [index, true]] as const) {
      if (content === undefined || (fromIndex && content === worktree)) continue;
      for (const [lineIndex, line] of content.split(/\r\n|\n|\r/).entries()) {
        for (const rule of rulesFor(line, denyTerms, true)) {
          const finding: Finding = { path: displayPath, line: lineIndex + 1, rule };
          if (fromIndex) finding.source = "index";
          findings.push(finding);
        }
      }
    }
  }
  return { filesScanned, findings };
}

try {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    console.log(usage);
  } else {
    const report = scan(findRoot(options.root), readDenyTerms(options.denyTermsFile));
    if (options.json) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      for (const { path, line, rule, source } of report.findings) {
        const location = line === null ? "" : ":" + line;
        const scope = source === "index" ? " (staged)" : "";
        console.log(JSON.stringify(path) + location + scope + " [" + rule + "]");
      }
      console.log("Hygiene: " + report.findings.length + " finding(s) in " + report.filesScanned + " file(s).");
    }
    process.exitCode = report.findings.length ? 1 : 0;
  }
} catch (error) {
  console.error("Hygiene: " + (error instanceof HygieneError ? error.message : "Unable to scan the worktree."));
  process.exitCode = 2;
}
