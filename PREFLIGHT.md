# Preflight

omarchy-field-notes is a public English and Spanish hub for Omarchy hardware, AUR packaging, guides and upstream proposals. Use Bash, Git and Node.js 26. Run these commands from the repository.

| Command | What it does |
| --- | --- |
| `./manage.sh verify` | Runs the manifest's checks and rejects scratch artifacts. |
| `./manage.sh status` | Shows the branch, staged and unstaged changes, and untracked paths. |
| `./manage.sh diff` | Shows staged and unstaged diffs. Use `status` to list untracked paths. |
| `./manage.sh rollback` | Asks for confirmation before restoring the Git index and tracked files from the baseline. |

## Safe rollback

1. Read `status` and `diff`. Save any changes you want to keep before confirming. The restore replaces staged and unstaged tracked changes, including staged additions absent from the baseline.
2. Run `./manage.sh rollback` and type `yes` to restore. The command requires the local baseline tag declared in the manifest and refuses to overwrite conflicting untracked files, including ignored files. It leaves the branch and HEAD in place.
3. For unattended restoration, `./manage.sh rollback --hard-check` applies the same restore only when the index and worktree have no pending Git-visible changes. It also checks for collisions with ignored files.
4. Review `status` and `diff` again, then run `verify`. Follow the relevant hardware or package guide to reverse changes made to the operating system.

The baseline tag can be created after review, with a clean Git status and passing verification.
