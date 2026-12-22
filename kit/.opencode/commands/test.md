---
description: Write or improve tests for a feature, bug or file
---

Write or improve tests for: $ARGUMENTS

If no target is given, cover the current uncommitted changes. Follow the `testing-strategy` skill:

1. Identify the behavior and edge cases (loading, empty, error, success, disabled, permissions) and choose the lowest test level that proves them.
2. Reuse the project's existing test setup, factories and providers.
3. Write behavior-focused tests (roles, labels, text; MSW for network; userEvent for interactions).
4. Run the new tests, then the project's test, typecheck and lint commands from `AGENTS.md`.

Report what was covered and what could not be verified. Do not weaken existing assertions or mock the code under test.
