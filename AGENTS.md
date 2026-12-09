# Repository instructions for agents

- Read `PREFLIGHT.md`, `spec.manifest.json` and the relevant spec before editing. Treat the manifest's immutable paths as read-only once baselined. Work in a topic branch and review the Git diff before proposing changes.
- Run `./manage.sh verify` before submitting changes. Keep concrete local paths, private or shared IP addresses, internal infrastructure names, private repository links and secrets out of all public files, examples and reports. Keep scratch files outside the worktree. Supply local-only exclusion terms through `HYGIENE_DENY_TERMS` or `--deny-terms-file` with a file outside the repository.
- Never edit files under `/usr/share/omarchy/` or `/usr/lib/omarchy-splash/`. Document reversible changes through user configuration or a package workflow.
- Use GitOps with Git and the GitHub CLI first. Use the browser when the CLI cannot perform a required operation.
- Maintain English and Spanish parity in guides, including prerequisites, steps, warnings, verification and rollback. Label pending tests explicitly.
- Treat a hardware result from one machine as evidence for that unit only. Record the exact model and relevant software versions, state that it was tested on one machine, and avoid generalizing compatibility.
