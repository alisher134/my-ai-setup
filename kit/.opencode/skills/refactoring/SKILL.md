---
name: Refactoring
description: Refactor or migrate existing frontend code without changing behavior — establish a baseline and characterization tests, move in small verified steps, preserve public contracts, separate behavior changes, and finish with reviewer and verifier evidence. Use for legacy cleanup, renames, code moves, FSD migration, extracting modules and dependency/API swaps.
---

# Refactoring

A refactor changes structure without changing observable behavior. The goal is a codebase that is easier to read and change while every existing contract, UI flow and edge case keeps working. Use with `readability-first` (and `fsd-architecture` for FSD projects); the full rules for structuring code live there, this workflow explains how to execute a safe refactor from baseline to verified result.

## When this skill applies

- moving, renaming, splitting or extracting components, hooks, services, helpers, types or files;
- cleaning up a God component/module or mixed responsibilities;
- migrating to Feature-Sliced Design, a new state/query layer, a validation schema or a UI primitive;
- replacing a dependency or API adapter behind an existing boundary;
- deleting dead code or reducing duplication without changing behavior.

If the task also changes behavior, split it into a behavior-preserving refactor and a separate feature/bug change (with its own spec and tests). Do not mix both in one large diff.

## 1. Define scope and invariants

- Read `AGENTS.md`, `.opencode/docs/architecture.md`, `conventions.md`, `patterns.md`, `testing.md` and the code in scope.
- Write down in one or two sentences what must stay exactly the same: public exports, props, routes, URL shape, DOM semantics, copy, error messages, storage format, network calls, side effects, keyboard behavior.
- List what is allowed to change: file locations, names, internal structure, module boundaries.
- Find every caller and test of the code you will move (`rg`, import search); note public vs internal surfaces.
- Record unrelated issues you notice as follow-ups. Do not fix them inside the refactor.
- If the change would alter a public contract, the user-visible behavior or the architecture beyond the task, stop and align with the user first.

## 2. Establish a baseline

- Run the checks from `AGENTS.md` before editing (typecheck, lint, tests, build and e2e when relevant). Record existing failures so you do not misattribute them later.
- Note current coverage for the touched area and any user-visible flows that need browser verification.
- For UI work, capture a quick baseline: relevant routes, desktop/mobile states and keyboard flow. The `ui-verification` skill defines what to check.
- Inspect git status and branch; do not mix unrelated local changes into the refactor.

## 3. Add characterization tests first

When existing tests do not pin the behavior you are about to move, add characterization tests before moving code. Follow [Characterization tests](references/characterization-tests.md).

- Test through the highest-value seam that is cheap to run: pure rules directly, components via roles/labels, pages/hooks through user flows, network boundaries with MSW, critical flows with e2e.
- Capture current behavior, including odd edge cases that users depend on, rather than the behavior you wish existed.
- Do not assert implementation details (class names, internal hook state, call order) unless a real contract requires it.
- Run the new tests against the **unchanged** code and watch them pass. A characterization test that fails before the refactor is describing a different behavior.
- If a real bug is uncovered, write it down separately; fix it in a separate change with a regression test unless the task explicitly includes it.

## 4. Choose seams and step order

- Prefer the smallest sequence of steps where the project compiles and checks stay green after every step.
- Extract pure logic first; it becomes cheap to test and moves without UI risk.
- Move data access into services/adapters next, keeping call sites behind the existing interface.
- Introduce hooks/state owners, then split presentation components, then simplify control flow and remove leftovers.
- For FSD moves: move one module or slice at a time, update imports through public APIs, and run `steiger` after each move (see `fsd-architecture`).
- Keep each step reviewable on its own. If a plan needs more than a handful of steps, checkpoint with a short list and verify progress; do not perform a big-bang rewrite.

## 5. Execute one step at a time

For each step:

1. Make one structural change: extract, rename, move, inline or introduce an adapter.
2. Keep public APIs and behavior unchanged; update imports/callers immediately.
3. Run the relevant checks (typecheck, lint, tests; build/steiger when the step touches them); keep characterization tests unchanged and green.
4. Read the diff for accidental scope creep; revert or split anything unrelated.
5. Proceed only when the step is green.

Useful techniques:

- **Extract then replace:** create the new pure module/service/hook alongside the old path, test the new module with the existing behavior, switch callers, then delete the old code.
- **Adapter/facade for dependency swaps:** introduce an interface at the existing boundary, migrate callers, then swap the implementation.
- **Strangler migration for legacy modules:** route one screen or slice at a time through the new structure while the old path stays working; remove the old path only after every caller is migrated.
- **Move with history:** use file moves/renames for pure moves instead of rewriting files, then apply content changes separately.
- **Delete only after proof:** search imports/exports before removing dead code; do not delete tests, comments or fallbacks whose purpose you have not understood.

## 6. Verify and review

- Re-run all relevant checks and compare with the baseline; report exact commands and results.
- For user-visible changes, load `ui-verification` and verify the same flows and states in a real browser (desktop/mobile, keyboard/focus, console/network, axe).
- Confirm characterization tests are still unchanged and passing; if a test needed an update, stop and confirm whether the contract intentionally changed.
- Apply the closing gate from `AGENTS.md` (refactors are Tier 2 by default): run the `reviewer` subagent in a fresh context (or `/review`), verify findings and fix confirmed Blocker/Major issues; then run the `verifier` subagent (or `/verify`) with the original request and the behavior-preservation invariants as acceptance criteria. Use `/finish` to run the full gate.
- If a step fails repeatedly, follow `bugfix`/systematic debugging instead of piling on more structural changes.

## 7. Report

Summarize:

- what moved or changed and why (boundaries, file moves, extracted modules);
- what behavior and public contracts were preserved, with evidence;
- characterization tests added and whether they passed unchanged after the refactor;
- checks/browser verification run and their results;
- reviewer and verifier verdicts;
- intentional follow-ups or behavior changes that were deliberately left out.

## Stop conditions

Stop and align with the user when:

- the scope turns into a project-wide rewrite or new architecture;
- public APIs, routes, contracts or user behavior would change beyond the task;
- behavior cannot be characterized or verified cheaply;
- the change would touch unrelated modules or require changing tests to make them pass;
- you cannot explain what existing code does or why it exists.
