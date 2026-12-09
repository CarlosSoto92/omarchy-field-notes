#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

usage() {
  cat <<'EOF'
Usage: ./manage.sh verify | status | diff | rollback [--hard-check]

verify     Run the checks in spec.manifest.json and check for scratch files.
status     Show the branch, tracked changes and untracked paths.
diff       Show staged and unstaged diffs for tracked files.
rollback   Restore the baseline into the index and worktree after confirmation.
           --hard-check allows unattended restore from a clean worktree.
EOF
}

verify() {
  node --input-type=module <<'NODE'
import { execFileSync, spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";

const gitOutput = (...args) => execFileSync("git", args, {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
});
const gitStatus = (...args) => spawnSync("git", args, { stdio: "ignore" }).status;

try {
  const { baseline_tag, components, immutable_paths } =
    JSON.parse(readFileSync("spec.manifest.json", "utf8"));
  if (typeof baseline_tag !== "string" ||
      gitStatus("check-ref-format", "refs/tags/" + baseline_tag) !== 0 ||
      !Array.isArray(immutable_paths) || !immutable_paths.length ||
      !Array.isArray(components) || !components.length) {
    throw new Error("Invalid baseline tag, immutable paths or components in spec.manifest.json.");
  }

  const baseline = "refs/tags/" + baseline_tag;
  const hasBaseline = gitStatus("show-ref", "--verify", "--quiet", baseline) === 0;
  const reference = hasBaseline ? baseline : "HEAD";
  const { components: baselineComponents, ...baselineSettings } =
    JSON.parse(gitOutput("show", reference + ":spec.manifest.json"));
  // Preserve the baseline contract while allowing phases to append checks.
  for (const content of [readFileSync("spec.manifest.json", "utf8"),
                         gitOutput("show", ":spec.manifest.json")]) {
    const { components: checks, ...settings } = JSON.parse(content);
    if (!isDeepStrictEqual(baselineSettings, settings) || !Array.isArray(checks) ||
        !isDeepStrictEqual(baselineComponents, checks.slice(0, baselineComponents.length))) {
      throw new Error("The manifest must retain its baseline settings and checks.");
    }
  }
  for (const path of immutable_paths) {
    if (typeof path !== "string" || !path ||
        path.split("/").some((part) => !part || part === "." || part === "..") ||
        !lstatSync(path, { throwIfNoEntry: false })?.isFile()) {
      throw new Error("Each immutable path must be a regular repository file.");
    }
    if (path === "spec.manifest.json") continue;
    if (!hasBaseline && gitStatus("cat-file", "-e", reference + ":" + path) !== 0) continue;
    if (gitStatus("diff", "--quiet", reference, "--", path) !== 0 ||
        gitStatus("diff", "--cached", "--quiet", reference, "--", path) !== 0) {
      throw new Error("An immutable path differs from " + reference + ".");
    }
  }

  const entries = [
    gitOutput("ls-files", "-z", "--cached", "--others", "--exclude-standard"),
    gitOutput("ls-files", "-z", "--others", "--ignored", "--exclude-standard", "--directory"),
  ].join("").split("\0");
  const scratch = /(?:^|\/)(?:mission_exec\.md|\.?scratch(?:[._-][^/]*)?|logs?)(?:\/|$)|\.(?:log|tmp|swp|bak)\/?$/i;
  if (entries.some((path) => scratch.test(path))) {
    throw new Error("Move scratch files out of the worktree before verifying.");
  }

  for (const component of components) {
    if (typeof component?.name !== "string" || !component.name ||
        typeof component.validate_command !== "string" || !component.validate_command.trim()) {
      throw new Error("Each component must have a name and a validate_command.");
    }
    console.log("Verifying " + component.name);
    if (spawnSync("bash", ["-c", component.validate_command], { stdio: "inherit" }).status !== 0) {
      throw new Error("Component check failed: " + component.name);
    }
  }
  console.log("Verification passed.");
} catch (error) {
  console.error("Verification failed: " + error.message);
  process.exitCode = 1;
}
NODE
}

check_untracked_collisions() {
  node --input-type=module - "$1" <<'NODE'
import { execFileSync } from "node:child_process";

const gitPaths = (...args) => execFileSync("git", args, {
  encoding: "utf8",
  maxBuffer: 64 * 1024 * 1024,
}).split("\0").filter(Boolean);

const untracked = new Set(gitPaths("ls-files", "--others", "-z").map((path) => path.replace(/\/$/, "")));
const baseline = new Set(gitPaths("ls-tree", "-r", "-z", "--name-only", process.argv[2]));

function collides(path, otherPaths) {
  while (path) {
    if (otherPaths.has(path)) return true;
    const slash = path.lastIndexOf("/");
    if (slash < 0) return false;
    path = path.slice(0, slash);
  }
  return false;
}

if ([...untracked].some((path) => collides(path, baseline)) ||
    [...baseline].some((path) => collides(path, untracked))) {
  console.error("Rollback refused: an untracked or ignored path conflicts with the baseline.");
  process.exitCode = 1;
}
NODE
}

rollback() {
  local tag baseline answer pending
  tag="$(node -p 'const tag = JSON.parse(require("node:fs").readFileSync("spec.manifest.json", "utf8")).baseline_tag; if (typeof tag !== "string" || !tag) throw Error("Invalid baseline tag"); tag')"
  git check-ref-format "refs/tags/$tag"
  if ! baseline="$(git rev-parse --verify --quiet "refs/tags/$tag^{commit}")"; then
    echo "Rollback refused: local baseline tag $tag is unavailable." >&2
    return 1
  fi

  if [[ "${1:-}" == --hard-check ]]; then
    pending="$(git status --porcelain=v1 --untracked-files=normal)"
    if [[ -n "$pending" ]]; then
      echo "Rollback refused: --hard-check requires a clean index and worktree." >&2
      return 1
    fi
  else
    printf 'Restore tracked files and staged changes to %s? Type yes to continue: ' "$tag" >&2
    if ! IFS= read -r answer || [[ "$answer" != yes ]]; then
      echo "Rollback canceled."
      return 0
    fi
  fi

  check_untracked_collisions "$baseline"
  git restore --source="$baseline" --staged --worktree -- .
  echo "Restored tracked files and the index from $tag."
}

case "${1:-help}" in
  verify|status|diff|help|-h|--help)
    if (( $# > 1 )); then usage >&2; exit 2; fi
    case "${1:-help}" in
      verify) verify ;;
      status) git status --short --branch --untracked-files=all ;;
      diff) git --no-pager diff --cached; git --no-pager diff ;;
      *) usage ;;
    esac
    ;;
  rollback)
    shift
    if (( $# > 1 )) || [[ $# == 1 && "$1" != --hard-check ]]; then
      usage >&2
      exit 2
    fi
    rollback "$@"
    ;;
  *) usage >&2; exit 2 ;;
esac
