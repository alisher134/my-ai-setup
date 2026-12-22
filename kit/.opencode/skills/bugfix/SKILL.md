---
name: Bugfix
description: Diagnose and fix a frontend bug from a reproducible symptom — reproduce, find the root cause, add a failing regression test, apply the smallest fix and verify. Use for any bug report or unexpected behavior.
---

# Bugfix

## 1. Reproduce

- Restate expected versus actual behavior and the exact steps.
- Reproduce with a test, story, dev server or the existing test runner. If you cannot reproduce, collect what is missing (environment, data, browser, screenshot, console or network output) and stop — do not guess-fix.

## 2. Find the root cause

- Trace data and control flow around the symptom: props, state, hooks, effects, queries, API responses, routing, cache.
- Check recent changes when the bug is a regression (`git log`, `git diff`).
- For UI bugs, check console and network output or the DOM with a browser tool if available.
- Write down the cause and the evidence. Fix causes, not symptoms.

Common React suspects: stale closures and wrong effect dependencies; effects without cleanup; derived state stored and out of sync; wrong or missing `key`; conditional hooks; state mutation; async races and missing loading guards; server/client boundary mistakes; hydration mismatches; form state not reset when inputs change; cache invalidation; timezone or locale assumptions.

## 3. Regression test first

- Add a failing test at the lowest level that reproduces the bug (unit, component or e2e).
- Run it and confirm it fails for the reason you expect.

## 4. Fix

- Make the smallest change that fixes the root cause.
- Check sibling code paths for the same mistake; fix them only if they share the bug's cause.
- Do not change unrelated behavior, rewrite the module, or weaken assertions, lint or types to get green.

## 5. Verify

- Confirm the regression test now passes; run the project's relevant checks from `AGENTS.md` (typecheck, lint, tests, build when relevant).
- For non-trivial fixes, run the `reviewer` subagent in a fresh context (or `/review`) after checks pass and resolve every Blocker/Major finding.
- If the bug was visual or interactive, verify in a browser tool or describe the exact manual verification.

## 6. Report

State: symptom, root cause with file:line, the fix, the failing-then-passing test, checks run, review outcome and any follow-up risks.
