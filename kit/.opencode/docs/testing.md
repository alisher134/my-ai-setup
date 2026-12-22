# Testing

> Strategy and practical rules for tests in this repository.

## Commands and tools

- Test runner and commands (unit, component, e2e, typecheck):
- Where tests live and how they are named:
- Setup files, network mocks and test utilities:

## What to test

- Behavior through user-visible roles, labels and text, not implementation details.
- Required cases for UI changes: loading, empty, error, success and disabled states; keyboard and interaction paths where relevant.
- Edge cases: long text, missing optional data, slow or failed network, permissions.

## Test levels

- Unit: pure logic, hooks, mappers.
- Component: interactions and rendering states with Testing Library.
- E2E: only critical user journeys, when configured.

## Mocking

- What may be mocked (network, timers, browser APIs):
- What must not be mocked (the code under test):

## Visual and accessibility checks

- Screenshot or visual regression approach, if any:
- Accessibility checks (axe, Testing Library, manual):

## Rules

- A bug fix starts with a failing regression test.
- Do not weaken assertions, skip tests or disable checks to get green.
- Flaky tests are fixed or reported, not ignored.
