---
description: Turn a feature request or task into a concrete implementation spec
agent: plan
---

Create an implementation spec for: $ARGUMENTS

Do not modify files. First read `AGENTS.md`, the relevant `.opencode/docs/` files, and the code around the task. Then output a concise spec with:

1. Goal and user value (one or two sentences).
2. Scope: in scope and explicitly out of scope.
3. Acceptance criteria: testable statements for the main flow and edge cases.
4. UI states: loading, empty, error, disabled/submitting, success, and any permission or responsive states that apply.
5. Data and contracts: API types, props, validation, error shapes. Note unknowns instead of inventing them.
6. Implementation plan: files and modules to change, existing utilities/components to reuse, step order.
7. Test plan: unit, component and e2e tests plus manual verification.
8. Risks and open questions that need my answer before implementation.

Keep it short enough to review. End by asking for approval or answers to the open questions.
