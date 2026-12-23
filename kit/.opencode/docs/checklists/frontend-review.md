# Frontend Review Checklist

Reference for `/review`, the `reviewer` subagent and self-review. Not every item applies to every change — report only real, verified issues. Acceptance against the original request and browser evidence are verified separately by `/verify` and the `verifier` subagent.

## Severity

- **Blocker:** incorrect behavior, crash, data loss, security hole, build or test failure, inaccessible core flow.
- **Major:** real regression, missing important state or test, significant accessibility or performance problem.
- **Minor:** limited-impact bug or gap worth fixing.
- **Nit:** optional polish; never blocks.

## Correctness and behavior

- [ ] Logic matches the stated intent and acceptance criteria.
- [ ] Edge cases handled: empty, null, long text, slow or failed requests, permissions, invalid input.
- [ ] Async flows: race conditions, cancellation, stale responses, error propagation.
- [ ] Forms: validation consistent with the server contract, disabled/submitting states, reset, double submit.

## React and state

- [ ] Hook rules respected; effects have correct dependencies and cleanup; no derived state kept in state.
- [ ] Keys stable and unique; no array index keys for reorderable items.
- [ ] No state mutation; state lives at the right level; URL and server-state patterns respected.
- [ ] Server/client boundaries correct (no hooks in server components; `'use client'` only where needed).
- [ ] Memoization added only with a concrete reason.

## UI states and UX

- [ ] Loading, empty, error, success and disabled states exist and look intentional.
- [ ] Responsive layout at small and large breakpoints; no overflow or hidden controls.
- [ ] User actions give feedback: pending indicators, errors and toasts are perceivable and dismissible.
- [ ] No layout shift from images, fonts or async content.

## Accessibility

- [ ] Semantic elements and heading order; landmarks where relevant.
- [ ] Accessible names on controls; labels and errors tied to inputs.
- [ ] Keyboard operable, logical focus order, visible focus, focus managed in overlays, Escape closes.
- [ ] ARIA only where needed and correct; no `aria-hidden` on focusable elements; no positive tabindex.
- [ ] Contrast sufficient; information not conveyed by color alone; reduced motion respected.

## Performance

- [ ] No heavy dependency or large module pulled into the critical path without reason.
- [ ] Images sized, optimized and lazy-loaded appropriately; LCP image prioritized.
- [ ] No obvious request waterfalls or duplicate fetches.
- [ ] Expensive computations or re-renders justified or measured; lists handled at scale.

## Types, contracts and security

- [ ] No `any`, unsafe casts or ignored nullables hiding bugs.
- [ ] API types match actual request and response contracts; error shapes handled.
- [ ] No XSS sinks with untrusted content; URLs validated; no secrets in client code.
- [ ] Authorization not enforced only in the UI.
- [ ] External data (API responses, storage, env, URL params) is validated at the boundary; state modeled with discriminated unions instead of loose booleans.
- [ ] Redirect targets and links are validated; third-party embeds trusted; logs/trackers contain no tokens or PII.

## Data, state, forms and errors

- [ ] Server state comes from the query layer/loaders; derived values are computed, not synced by effects; no duplicated sources of truth.
- [ ] Loading, empty, error, refreshing and race/cancellation states are handled explicitly.
- [ ] Shareable filters, tabs and pagination live in the URL; global store/context only for genuinely shared state.
- [ ] Forms use a schema as the source of truth, keep values on failure, map server errors, prevent double submit, and are keyboard/screen-reader accessible.
- [ ] Errors are typed and normalized; no silent `catch`; user messages are safe and actionable; trackers/analytics respect PII.
- [ ] Effects only synchronize with external systems; events are handled in event handlers.

## Readability and boundaries

- [ ] Every changed file can be read top to bottom; names are clear and consistent with the domain.
- [ ] Components, hooks, services, pure rules, constants and types each own one responsibility.
- [ ] No business logic, API calls or magic values are buried in presentation code.
- [ ] No unnecessary effects, premature abstractions or one-line files without a distinct responsibility.
- [ ] Behavior-preserving refactors keep public contracts unchanged, do not hide behavior changes and have characterization tests for moved behavior.

## Architecture (when the project uses FSD)

- [ ] Files live in the correct layer, slice and segment; no speculative layers, slices or empty folders.
- [ ] Imports flow only to lower layers; same-layer slices stay isolated or use a deliberate, documented strategy.
- [ ] Cross-slice imports go through the slice public API and project alias, never deep internal paths.
- [ ] Slice `index.ts` is a thin explicit re-export surface (no `export *`, no logic); no segment `index.ts` noise.
- [ ] `ui/` renders, `model/` owns state and rules, `api/` owns requests, `lib/` owns pure helpers, `config/` owns constants and flags.
- [ ] FSD skill and readability-first skill are applied together; no FSD exception without documented reasoning.

## Tests and docs

- [ ] New behavior and edge cases have meaningful tests.
- [ ] Tests assert behavior, not implementation details; no weakened assertions or skips.
- [ ] Docs or `AGENTS.md` updated when contracts or conventions changed.
