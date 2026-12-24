---
description: Verify current changes against the original request in a real browser and fresh context
agent: verifier
subagent: true
---

Verify this scope: $ARGUMENTS

If the scope above is empty, verify the current uncommitted and staged changes against the original request if it is provided in context; otherwise infer the requirements from the changes and say so. If `.opencode/docs/verification.md` exists, use its Launch/Doctor/Drive/Evidence/Cleanup recipe and relevant feature-map flows first. Follow the `ui-verification` skill for user-visible work, run the relevant checks from `AGENTS.md`, and report a PASS/FAIL/PARTIAL verdict with evidence per criterion. Do not modify files.
