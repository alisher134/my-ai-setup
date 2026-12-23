---
name: Frontend Feature
description: Plan and implement a user-facing frontend feature end-to-end in React and TypeScript — spec with acceptance criteria and UI states, plan, vertical slices, tests, verification and reporting. Use when adding or changing user-visible behavior.
---

# Frontend Feature

Use for any new user-visible feature or meaningful change to existing behavior.

## 1. Understand before writing code

- Read `AGENTS.md`, `.opencode/docs/patterns.md` when present, and only the relevant files in `.opencode/docs/`.
- Find existing components, hooks, utilities, API clients and tests that already solve part of the problem. Reuse before creating.
- Identify unknowns. If a product or design decision is ambiguous and would change the implementation, ask instead of inventing it.

## 2. Write a short spec

For anything bigger than a trivial fix, produce (in chat or via `/spec`):

- Goal in one or two sentences.
- In scope / out of scope.
- Acceptance criteria as testable statements.
- UI states: loading, empty, error, success, disabled/submitting, permission and responsive variants that apply.
- Data contracts: request/response shapes, validation, error cases, nullable fields.
- Test plan and verification steps.

For multi-file or ambiguous work, wait for approval of the spec/plan before editing.

## 3. Plan the change

- List files to create/modify and the order of work.
- Prefer small vertical slices that keep the app working after each step.
- Match existing patterns from `.opencode/docs/patterns.md` and the surrounding code; do not introduce a new state library, fetch layer, styling system or dependency without approval.
- Use the smallest structure that satisfies the task: no speculative layers, shared primitives, extra docs or large stylesheets.

## 4. Implement

- Types and contracts first, then data/state, then UI, then integration.
- Follow the `readability-first` skill: expressive names, small focused functions, guard clauses, and UI kept separate from business logic and data access.
- If the project uses Feature-Sliced Design, apply the `fsd-architecture` skill when choosing where files live and which imports are allowed.
- For state/data, forms, types or security-sensitive work, use the matching kit skill (`state-and-data`, `forms-validation`, `type-safety`, `frontend-security`, `error-handling-observability`).
- Keep business logic out of presentational components; keep components focused.
- Handle every state from the spec in the UI, not just the happy path.
- No `any`, no silent `catch`, no mock data left in production paths, no commented-out code.

## 5. Test

- Follow the `testing-strategy` skill for test level, style and tooling.
- Test user-visible behavior and edge cases, not implementation details.
- Cover loading, empty, error and success where the project's test setup allows it.
- Add an e2e test only for critical flows and only if the project already uses e2e tests.

## 6. Verify

- Run the checks listed in `AGENTS.md` that are relevant to the change (typecheck, lint, test, build, e2e).
- For user-visible changes, load and follow the `ui-verification` skill: verify the flow in a real browser, check desktop/mobile layouts, keyboard and focus, relevant states, persistence, console/network errors and axe, and keep concrete evidence.
- Fix failures before reporting. If something cannot be verified, say so explicitly.

## 7. Independent review

- Follow the closing gate in `AGENTS.md`; user-visible work is always **Tier 2** (default). Launch the `reviewer` subagent in a fresh context (or run `/review`) after local checks pass.
- Verify each finding against the code and requirements before changing it: fix confirmed Blocker/Major issues with tests, push back with evidence on incorrect findings (see the `code-review` skill's review-feedback guidance), and ask the user when a product decision is needed.
- Re-run the relevant checks after fixes and summarize the review outcome plus any deferred Minor findings in the final report.

## 8. Independent acceptance verification

- For Tier 2 changes, after reviewer fixes and local checks pass, run the `verifier` subagent in a fresh context (or `/verify`) with the original request, acceptance criteria and scope.
- Fix confirmed failures and any criterion marked `FAIL`, re-run the affected checks, and re-verify. Do not stop with a failing verdict.
- Include the final `PASS`/`FAIL`/`PARTIAL` verdict, evidence and any `UNVERIFIED` items in the report. Use `/finish` to run the full closing gate.

## 9. Report

Summarize: what changed, files touched, checks run with results, UI verification evidence (screenshots or browser observations), the independent review outcome, the verifier verdict, and remaining risks/follow-ups. Never say "done" without the verification evidence above.

## Avoid

- Rewriting surrounding code or renaming things outside the task.
- Inventing API endpoints, fields or design decisions.
- Leaving TODOs or placeholders in a delivered feature.
- Claiming a UI is done without real browser/runtime evidence.
- Adding speculative layers/slices, shared primitives, documents or a new styling system for a small feature.
- Mixing a behavior change with a large behavior-preserving refactor; use the `refactoring` skill for structural moves.
