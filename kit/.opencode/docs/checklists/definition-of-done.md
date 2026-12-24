# Definition of Done

Use this before calling any task complete. Skip an item only with an explicit reason.

## Scope and change quality

- [ ] The change matches the agreed spec and acceptance criteria; nothing extra slipped in.
- [ ] The diff is focused on one concern and does not rewrite unrelated code.
- [ ] Refactors preserve behavior and are separated from feature/bug changes; characterization tests existed before moving code.
- [ ] Existing patterns, components, hooks and tokens were reused; any new abstraction is justified.
- [ ] No new dependency, public API change or architectural shift was added without approval.

## Types and code health

- [ ] TypeScript passes (`typecheck`); no new `any`, unsafe cast or `@ts-ignore` without a written reason.
- [ ] Lint and formatting pass.
- [ ] No debug logs, commented-out code, mock data or TODOs left in delivered paths.
- [ ] Errors are handled: failures show useful UI or propagate with context; nothing is silently swallowed.

## UI and behavior

- [ ] Loading, empty, error, success and disabled/submitting states are implemented where relevant.
- [ ] Edge cases covered: long or missing text, slow or failed network, permissions, invalid input.
- [ ] Responsive behavior checked at mobile and desktop breakpoints.
- [ ] Media has dimensions or reserved space; no obvious layout shift.

## Accessibility

- [ ] Semantic elements are used; every control has an accessible name.
- [ ] The flow is operable by keyboard with visible focus; modals manage focus and close on Escape.
- [ ] Form labels and errors are associated and announced; color is not the only signal.
- [ ] Contrast and reduced-motion requirements are respected.

## Tests and verification

- [ ] Behavior changes have tests covering the main flow and key edge cases.
- [ ] Tests pass locally; a bug fix includes a regression test that failed before the fix.
- [ ] Relevant checks from `AGENTS.md` were run and their exact results are reported.
- [ ] User-visible changes were verified in a real browser (desktop and mobile, keyboard/focus, states, console/network, axe) with concrete evidence, using `.opencode/docs/verification.md` when present.
- [ ] Closing gate recorded: Tier 2 changes ran fresh-context `reviewer` and `verifier` with verdicts/evidence; Tier 1 applies only to docs/copy/test-only or ≤2-file non-behavioral changes and states why.
- [ ] Anything that could not be verified is stated explicitly.

## Delivery

- [ ] The pull request description covers what and why, how it was verified, risks and manual steps.
- [ ] Docs or `AGENTS.md` updated if a contract, convention or project fact changed.
- [ ] I can explain every line of the diff and why it is there.
