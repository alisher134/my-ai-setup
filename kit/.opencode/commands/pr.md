---
description: Run checks, self-review the diff and draft a pull request description
---

Prepare the current changes for a pull request.

1. Read `AGENTS.md` and run every relevant check it lists (typecheck, lint, tests, build, e2e when configured). Report exact commands and results. Never claim a check passed if it was not run.
2. Review the full diff (`git diff` against the base branch, plus untracked files) for bugs, missing states, tests, accessibility and performance issues. Fix confirmed problems or list them clearly.
3. Draft a PR title and description with: what changed and why, how it was verified (commands, screenshots if relevant), risks/limitations, and manual steps for the reviewer.
4. Do not commit, push or create the PR unless I ask.
