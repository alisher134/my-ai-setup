---
description: Review current changes in a fresh context with the read-only reviewer
agent: reviewer
subagent: true
---

Review this scope: $ARGUMENTS

If the scope above is empty, review the current uncommitted and staged changes. Follow the `code-review` skill, verify findings against the code, and report them by severity with file:line references. Do not modify files.

Focus lanes: if the scope names a focus — `a11y`, `security`, `performance`, `architecture`/`fsd`, or `tests` — load the matching skill (`a11y-audit`, `frontend-security`, `perf-audit`, `fsd-architecture`, `testing-strategy`) in addition to `code-review`, concentrate on that lane, and state which lanes you covered. Still report any Blocker or Major issue you notice outside the focus lane.
