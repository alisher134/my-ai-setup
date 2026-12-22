---
description: Reproduce and fix a bug with a regression test
---

Fix this bug: $ARGUMENTS

Follow the `bugfix` skill:

1. Reproduce the problem or identify exactly what information is missing before changing code.
2. Find and explain the root cause with evidence from the code (`file:line` + mechanism). Follow the `bugfix` skill and its systematic-debugging reference.
3. Add a failing regression test first.
4. Make the smallest fix that addresses the cause.
5. Run the relevant checks from `AGENTS.md`.
6. After three failed fix attempts, stop, report what you learned and ask before any structural change.

If you cannot reproduce or root-cause the bug from the available information, stop and report what you need instead of guessing or refactoring broadly.
