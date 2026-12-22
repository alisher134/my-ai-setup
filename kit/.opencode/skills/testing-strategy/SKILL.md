---
name: Testing Strategy
description: Use when writing, reviewing, or planning frontend tests — choosing the right test level, testing behavior with Vitest and Testing Library, mocking network with MSW, covering loading/error/empty states, writing Playwright e2e for critical flows, or fixing flaky tests.
---

# Testing Strategy

Tests exist to give confidence that behavior works and stays working — not to reach a coverage number. Test code is production code for the team: it follows the `readability-first` skill and is named so a failure explains what broke.

## When this skill applies

- writing tests for a new feature, refactor or bug fix;
- reviewing existing tests or deciding what to test;
- setting up or changing the test layer in a project;
- diagnosing slow, brittle or flaky tests.

## Choosing the test level

Pick the lowest level that can prove the behavior. Use higher levels only when the behavior crosses boundaries.

| Level | Test here when… | Tools (use what the project has) |
| --- | --- | --- |
| **Pure unit** | business rules, calculations, formatters, mappers, state transitions, validators | Vitest/Jest, plain functions |
| **Hook / state** | reusable stateful behavior with meaningful logic (debounce, pagination, filters) | `renderHook`, fake timers, MSW |
| **Component** | user sees or interacts with a component: states, events, keyboard, conditional UI | Testing Library + `userEvent` |
| **Page / feature integration** | several components, hooks and data layer work together on a screen | Testing Library + MSW + router/query providers |
| **E2E** | a critical end-to-end journey must work in a real browser: sign-in, checkout, core CRUD | Playwright |
| **Static** | types, contracts and invariants | `typecheck`, schema validation |
| **Accessibility / visual** | automated a11y checks, screenshots for key layouts when the project already uses them | axe, project's visual tooling |

If a pure rule can be extracted from a component (see `readability-first`), extract it and unit-test it instead of testing it through the DOM.

## Workflow for adding tests

1. **State the behavior** in one sentence: given this situation, when the user or system does X, then Y happens. If you cannot state it, the requirement is unclear.
2. **List cases** before writing code: main flow, edge cases, and UI states that apply — loading, empty, error, success, disabled/submitting, permissions, long text, slow/failed network.
3. **Choose the level** from the table. For a bug, the reproduction becomes a failing regression test first (`bugfix` skill).
4. **Arrange minimal data** with factories/builders (`makeProduct({ stock: 0 })`), not huge inline objects duplicated across tests. Only set fields that matter to the behavior.
5. **Interact as a user:** query by role, label, text or accessible name; use `userEvent` for clicks/typing; avoid `container.querySelector`, class names, test ids and internal state assertions.
6. **Wait for observable results:** use `findBy*` / `waitFor` around user-visible changes; never fixed sleeps. Assert both the visible result and important side effects (request sent, handler called, navigation occurred).
7. **Mock at boundaries:** network via MSW handlers; time/random/uuid via fake timers or injected functions; browser APIs (IntersectionObserver, matchMedia, clipboard) via minimal test setup. Do not mock the module under test or its pure helpers.
8. **Run targeted tests**, then the project's test command, typecheck and lint from `AGENTS.md`. Report exact commands and results.

## Component testing rules

- One behavior per test; the name describes behavior, not implementation: "shows validation error when email is empty", not "calls setError".
- Render the component as the app renders it: wrap with only the providers it needs (query client, router, theme). Create a small `renderWithProviders` test utility when several tests share the same wrapper.
- Test states through realistic props/network responses: loading initially, error from a 500/timeout handler, empty data, success, disabled while submitting.
- Async: prefer `screen.findByText` for appearance and `waitFor` for callbacks; never `sleep`.
- Forms: type into fields via labels, click submit, assert validation messages and the submitted payload; cover server field errors.
- Accessibility in tests: assert roles/names and keyboard flow where relevant; do not snapshot entire DOM trees as a substitute for behavior assertions.
- Snapshot tests only for small stable serializable outputs and only if the project already uses them; review every snapshot diff.

## Network mocking with MSW

- Define default handlers per test file or shared `server` used in test setup; reset handlers after each test (`afterEach(() => server.resetHandlers())`), restore once after all.
- Override per test with `server.use(http.get(..., () => HttpResponse.json(..., { status: 500 })))`; test loading, error, empty and slow responses by delaying or never resolving a handler.
- Assert on requests when it matters (method, URL, body) using captured request variables — not by mocking `fetch` internals.
- Start the server only in test setup; never let tests hit real network.

## E2E rules (Playwright or the project's tool)

- Cover only critical user journeys that give confidence the app works assembled: auth, checkout, primary create/edit/delete flow, critical navigation. Do not mirror every unit case in e2e.
- Use semantic locators (`getByRole`, `getByLabel`, `getByText`); test ids only when no user-facing locator exists.
- No arbitrary `waitForTimeout`; rely on auto-waiting and web-first assertions. Each test creates its own data or uses isolated fixtures; no order dependence; no shared mutable state.
- Run against a production build when possible; control test data seeding/auth state through the project's supported mechanism.
- Keep e2e fast enough to run on every PR; tag slow suites separately.

## Flaky and slow tests

- A flaky test is a defect: reproduce, find the race/time/network/order dependence, fix the cause. Do not hide it with retries or `.skip` without a tracked issue and owner.
- Make time and randomness deterministic; avoid relying on real timers, real network, real current date, generated ids, or test execution order.
- Fake timers: enable only in the test that needs them and restore real timers afterward; advance timers explicitly.
- Keep tests independent so they can run in parallel; clean up global listeners, storage and mocks.
- Investigate slow tests: usually excessive rendering of huge trees, real network, or waiting for fixed timeouts.

## Coverage and quality

- Use coverage to find untested critical paths, not as a target to inflate with assertions on internals.
- Prioritize tests by risk: business rules, money/auth flows, forms and failure states first; trivial presentational markup last.
- Delete or rewrite tests that only lock implementation details: they slow refactoring and hide real regressions.
- Every fixed bug keeps its regression test. Refactors do not change behavior, so existing tests must stay green without weakening assertions.

## What to avoid

- Snapshotting large component trees instead of asserting behavior.
- Mocking the component/hook under test and then asserting the mock was called.
- Testing CSS classes, DOM structure, internal state or private functions.
- `setTimeout`/sleep-based async waits; arbitrary retries to mask flakiness.
- One giant test covering five behaviors; hidden order dependence.
- Expecting a test to catch errors only via coverage percentage.
- Leaving unhandled console errors/warnings in tests — treat console errors as failures unless explicitly expected.

## Verification checklist

- [ ] Behavior, edge cases and UI states are covered at the right level.
- [ ] Tests read as behavior and fail for the right reason when the code is broken.
- [ ] Network mocked at the boundary; no real requests; handlers reset between tests.
- [ ] Tests are deterministic, independent and parallel-safe.
- [ ] Bug fix has a regression test that failed before the fix.
- [ ] Project test command, typecheck and lint run and reported.

## References

- [Testing recipes and setup](references/testing-recipes.md) — Vitest config, component/state tests, MSW setup, Playwright examples and anti-patterns.
