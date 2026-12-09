import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

const hardware = "hardware/huawei-matebook-d16-hvy-wxx9";
const recipe = "packages/libfprint-goodixtls-5120";
const english = "goodix-27c6-5120.md";
const spanish = "goodix-27c6-5120.es.md";
const acpEnglish = "amd-acp-renoir.md";
const acpSpanish = "amd-acp-renoir.es.md";
const spec = "specs/OFN-002-goodix-27c6-5120-phase1a/spec.md";
const docs: [string, string[]][] = [
  ["README.md", [`${hardware}/README.md`, `${recipe}/README.md`, `${spec}#english`]],
  ["README.es.md", [`${hardware}/README.es.md`, `${recipe}/README.md#español`, `${spec}#español`]],
  [join(hardware, "README.md"), [english, acpEnglish]],
  [join(hardware, "README.es.md"), [spanish, acpSpanish]],
  [join(hardware, english), [spanish, `../../${recipe}/README.md#english`]],
  [join(hardware, spanish), [english, `../../${recipe}/README.md#español`]],
  [join(hardware, acpEnglish), [acpSpanish]],
  [join(hardware, acpSpanish), [acpEnglish]],
  [join(recipe, "README.md"), [`../../${hardware}/${english}`, `../../${hardware}/${spanish}`]],
  [spec, ["#english", "#español"]],
];

function read(path: string): string {
  const content = readFileSync(path, "utf8");
  assert(content.trim(), `Empty file ${path}`);
  return content;
}

function headingAnchors(path: string): string[] {
  return Array.from(read(path).matchAll(/^#{1,6}\s+(.+?)\s*$/gm), ([, heading]) =>
    heading.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-"));
}

for (const [path, required] of docs) {
  const links = Array.from(read(path).matchAll(/\]\(([^)\s]+)\)/g), ([, link]) => link);
  for (const link of required) {
    assert(links.includes(link), `Missing link in ${path} to ${link}`);
  }
  for (const link of links) {
    if (/^[a-z][a-z0-9+.-]*:/i.test(link)) continue;
    const [relative, fragment] = link.split("#");
    const target = relative ? join(dirname(path), decodeURIComponent(relative)) : path;
    assert(statSync(target).isFile(), `Expected a file for ${link} in ${path}`);
    if (fragment) {
      assert(headingAnchors(target).includes(decodeURIComponent(fragment)),
        `Missing heading for ${link} in ${path}`);
    }
  }
}

const srcinfo = read(join(recipe, ".SRCINFO"));
const pkgbuild = read(join(recipe, "PKGBUILD"));
const values = (field: string): string[] =>
  Array.from(srcinfo.matchAll(new RegExp(`^\\s*${field} = (\\S+)$`, "gm")), ([, value]) => value);
const [gitSource, ...patches] = values("source");
const [vcsChecksum, ...checksums] = values("sha256sums");

assert.match(gitSource, /^libfprint::git\+https:\/\/github\.com\/buxel\/libfprint\.git#commit=[a-f0-9]{40}$/);
assert(pkgbuild.includes(`"${gitSource}"`), "The recipe and metadata must use the same source pin");
assert.equal(vcsChecksum, "SKIP");
assert.equal(patches.length, 10);
assert.equal(checksums.length, patches.length);

for (const [index, patch] of patches.entries()) {
  assert.match(patch, /^\d{4}-[a-z0-9-]+\.patch$/);
  const number = String(index + 1).padStart(4, "0");
  assert(patch.startsWith(`${number}-`), `Expected patch ${number}, found ${patch}`);
  assert(pkgbuild.includes(`"${patch}"`), `Missing patch ${patch} in PKGBUILD`);
  const digest = createHash("sha256").update(readFileSync(join(recipe, patch))).digest("hex");
  assert.equal(digest, checksums[index], `SHA-256 mismatch for ${patch}`);
  assert(pkgbuild.includes(`'${digest}'`), `Missing SHA-256 for ${patch} in PKGBUILD`);
}

console.log("Phase 1A documents, Markdown links and ten patch checksums verified.");
