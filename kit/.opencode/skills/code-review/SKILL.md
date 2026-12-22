---
name: Code Review
description: Review frontend changes for correctness, regressions, React pitfalls, UI states, accessibility, performance, type safety, security and missing tests. Use for pre-PR self-review or reviewing someone else's diff.
---

# Code Review

## 1. Get the scope

- Identify the diff to review: current uncommitted or staged changes, a branch versus base, or explicit files from the request.
- Read `AGENTS.md`, the relevant docs, and enough surrounding code to judge behavior — not only the changed lines.
- If the diff is large, map the changes first and review by feature slice.

## 2. Review dimensions

Use `.opencode/docs/checklists/frontend-review.md` as the detailed checklist. Core dimensions:

1. Correctness and behavior versus stated intent.
2. Edge cases and UI states: loading, empty, error, disabled, success, permissions, mobile/responsive, slow network.
3. React semantics: hook rules, effect dependencies and cleanup, derived state, keys, stale closures, race conditions, unnecessary client boundaries, memoization with real impact.
4. Type safety and contracts: `any` or unsafe casts, API type mismatches, ignored nullables, unsafe assumptions.
5. Accessibility: semantics, names, keyboard path, focus management, contrast, motion.
6. Performance: bundle-affecting imports, request waterfalls, images and fonts, layout shift, needless re-renders with concrete impact.
7. Security: XSS sinks, secrets in client bundles, unsafe URLs, UI-only authorization.
8. Tests: behavior and edge cases covered; tests are meaningful and not tied to implementation details.
9. Readability and boundaries: clear names, single responsibility per module, UI separate from business logic and data access, flat control flow, no magic values or unnecessary effects/abstractions. Use the `readability-first` skill as the reference.
10. Architecture when the project uses FSD: layer direction, slice isolation, public APIs and segment responsibilities per the `fsd-architecture` skill (mandatory together with readability-first).

## 3. Verify before reporting

- For each suspected issue, check the actual code path, types and usage to confirm it is real.
- Drop style preferences and speculative problems with no realistic trigger.
- Do not report an issue you cannot explain with a concrete scenario.

## 4. Report

- Order findings by severity: **Blocker**, **Major**, **Minor**, **Nit**.
- Format each finding: `[Severity] path:line — problem. Why it matters / how it triggers. Suggested direction.`
- Keep suggested fixes directional; do not rewrite the author's code in the review.
- If everything is clean, say "No findings" and list residual risks or what you could not verify.

## 5. Responding to review findings

When you receive findings from a human or the `reviewer` subagent, follow [Handling review feedback](references/review-feedback.md):

- Verify each finding against the code and requirements before changing anything; do not blindly agree or implement.
- Fix confirmed Blocker/Major issues with a failing regression test first, then the smallest fix.
- Push back with evidence on incorrect findings or product trade-offs; ask the user when the decision is theirs.
- After fixes, re-run the relevant checks and re-request verification review when the workflow requires it; report fixed vs deferred items briefly.
