# Systematic Debugging

Detailed workflow behind the `bugfix` skill. Use it for any non-trivial bug: the goal is to find and fix the **root cause**, never to make the symptom disappear.

## Core rule

**No root cause, no fix.** A change that makes the failure go away without explaining why it happened is a guess, not a fix. If you cannot state the root cause as `file:line` + mechanism, keep investigating.

## Phase 1 — Reproduce and stabilize

- Restate expected vs actual behavior and exact steps; note environment, data, browser/viewport, feature flags.
- Reproduce reliably with the smallest possible scenario: a failing unit/component/e2e test, a Storybook story, or a deterministic manual flow.
- Minimize the input: remove unrelated fields, reduce the list to one item, isolate the component/page.
- Capture evidence: full error text and stack, console output, network requests/responses, DOM snapshot, state at the failure point, recent `git log` / `git diff`.
- If you cannot reproduce, stop and ask for the missing evidence (browser, recording, request payload, exact data). Do not fix by reading tea leaves.

## Phase 2 — Locate the root cause

1. **Read the error and the code path completely** before forming a theory. Trace from the user action to the failure: event handler → state/hook → service/API/storage → state update → render → effect.
2. **Compare working vs broken.** Find a nearby flow that works (another field, another page, a previous commit) and list what differs. `git bisect` or checking recent changes is often faster than reading everything.
3. **Instrument at boundaries.** Add temporary logs/tests at the boundary between layers to see which side receives or returns the wrong value. Remove instrumentation before finishing (unless it becomes a real test/diagnostic).
4. **One hypothesis at a time.** State "I believe X causes Y because Z", change one variable, observe. Do not change multiple things in one attempt.
5. **Trace backward from the symptom to the source.** If a value is wrong in the UI, find where it was last correct. Fix the earliest place where the invariant is broken, not a downstream consumer.
6. **Record the cause.** Write: `Root cause: <file:line> — <mechanism>. Evidence: <observed fact>.` If the statement is vague, the cause is not found yet.

### React-specific leads

- Stale closures and wrong effect dependencies; effects without cleanup; subscriptions/timers left alive.
- Derived state stored in state and synced by an effect; props copied into state and never refreshed.
- Wrong/missing `key`; index keys with reordering; conditional hooks or early returns before hooks.
- State mutation (in-place sort/push/object mutation) hiding updates; shared objects across renders.
- Async races: older response overwriting newer state; missing loading/cancellation guards.
- Server/client boundary mistakes; hydration mismatches; browser-only APIs used during SSR.
- Form state not reset when entity/id changes; validation errors out of sync with values.
- Cache invalidation/query keys; stale data shown after mutation.
- Locale/timezone/date formatting; CSS layout/overflow/stacking rather than logic.

## Phase 3 — Regression test first, then minimal fix

1. Write a failing test at the lowest level that reproduces the verified cause; watch it fail for the expected reason.
2. Make the smallest change that fixes the **cause**, not just the observed call site.
3. Check sibling code paths only for the same mistake/cause; do not refactor unrelated code or guess at similar bugs.
4. Do not weaken assertions, skip tests, relax lint/type rules, or add arbitrary timeouts/sleeps to force green.

## Phase 4 — Verify and harden

- Confirm the regression test passes and the original reproduction no longer fails.
- Run the project checks from `AGENTS.md` (typecheck, lint, tests, build/e2e when relevant) and report exact commands/results.
- Verify the user-visible behavior in a browser when available.
- **Defense in depth (when proportionate):** validate invalid data at boundaries (API/storage/URL), fail fast with a clear error, use error boundaries/fallbacks, add tests at the right levels. Do not add speculative layers for a single unlikely case.

## Stop rule: after three failed fixes

If **three attempts** to fix the bug have not resolved it, stop changing code. Attempts usually fail because an assumption is wrong or the architecture/shared state is fighting you — not because you need a fourth guess.

1. Summarize what you tried, what happened, and what you now believe.
2. Re-question assumptions: is this the real component? is the state coming from elsewhere? does the test environment differ from the browser?
3. Add better instrumentation/reproduction before another edit.
4. Report findings and the decision needed to the user; discuss the design/contract before attempting a structural fix. Never hide failed attempts or shotgun patches.

## Red flags

| Thought or action | What to do instead |
| --- | --- |
| "Let me just try this change and see" | State a hypothesis and evidence first |
| Fixing several things at once | One hypothesis/variable per experiment |
| "It works now" after deleting a test or assertion | Find why the test failed originally |
| Adding `sleep`/timeouts/retries to hide flakiness | Find the race/ordering cause |
| Swallowing an error with an empty catch | Handle, map, or rethrow with context |
| "The root cause is probably X" without checking | Reproduce/instrument until proven |
| Changing shared behavior to satisfy one caller | Fix the actual source or the contract |
| A fourth speculative patch | Invoke the stop rule |

## Debugging note template

```text
Symptom: <expected vs actual, exact repro>
Evidence: <error/stack/network/DOM/test observation>
Root cause: <file:line — mechanism>
Regression test: <file::test name> (failed before fix)
Fix: <what changed and why it addresses the cause>
Verification: <commands + results; browser check if relevant>
Follow-ups / hardening: <only if proportionate>
```
