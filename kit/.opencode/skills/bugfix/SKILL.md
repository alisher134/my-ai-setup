---
name: Bugfix
description: Diagnose and fix a frontend bug from a reproducible symptom — reproduce, find the root cause, add a failing regression test, apply the smallest fix and verify. Use for any bug report or unexpected behavior.
---

# Bugfix

Use the full workflow in [Systematic debugging](references/systematic-debugging.md) for any non-trivial bug. The steps below are the short version; the reference covers phases, React-specific leads, defense-in-depth and the stop rule.

## 1. Reproduce

- Restate expected versus actual behavior and the exact steps.
- Reproduce with a test, story, dev server or the existing test runner. If you cannot reproduce, collect what is missing (environment, data, browser, screenshot, console or network output) and stop — do not guess-fix.
- Minimize the reproduction and capture concrete evidence (stack trace, state, network, DOM).

## 2. Find the root cause

- Trace data and control flow around the symptom: props, state, hooks, effects, queries, API responses, routing, cache.
- Compare working versus broken cases and check recent changes when the bug is a regression (`git log`, `git diff`).
- Test one hypothesis at a time; instrument boundaries when needed; for UI bugs check console/network/DOM with a browser tool if available.
- Write down the cause as `file:line` + mechanism with evidence. Fix causes, not symptoms — no root cause, no fix.

Common React suspects: stale closures and wrong effect dependencies; effects without cleanup; derived state stored and out of sync; wrong or missing `key`; conditional hooks; state mutation; async races and missing loading guards; server/client boundary mistakes; hydration mismatches; form state not reset when inputs change; cache invalidation; timezone or locale assumptions.

## 3. Regression test first

- Add a failing test at the lowest level that reproduces the bug (unit, component or e2e).
- Run it and confirm it fails for the reason you expect.

## 4. Fix

- Make the smallest change that fixes the root cause.
- Check sibling code paths for the same mistake; fix them only if they share the bug's cause.
- Do not change unrelated behavior, rewrite the module, or weaken assertions, lint or types to get green.

## 5. Stop rule: after three failed fixes

If three attempts to fix the bug have not resolved it, stop editing code. Re-examine assumptions, improve reproduction/instrumentation, question the architecture or contract, and report findings plus the decision needed to the user. Do not attempt a fourth speculative fix.

## 6. Verify

- Confirm the regression test now passes; run the project's relevant checks from `AGENTS.md` (typecheck, lint, tests, build when relevant).
- Apply the closing gate from `AGENTS.md`. A user-visible symptom, any storage/network/async state or auth/security change, or a fix touching more than 2 files is **Tier 2**: run the `reviewer` subagent in a fresh context (or `/review`) after checks pass, resolve confirmed Blocker/Major findings, then run the `verifier` subagent (or `/verify`) with the original bug report and reproduction steps; fix failures, re-run checks and report the verdict. Only docs/copy/test-only or tiny non-behavioral fixes may use Tier 1.
- If the bug is visual or interactive, load and follow the `ui-verification` skill and confirm the fix in a real browser with desktop/mobile, keyboard/focus and console/network evidence.
- Use `/finish` to run the closing gate and report its outcome.

## 7. Report

State: symptom, root cause with file:line, the fix, the failing-then-passing test, checks run, browser verification evidence for UI bugs, review outcome, verifier verdict and any follow-up risks.
