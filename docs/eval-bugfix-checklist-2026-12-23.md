# A/B Experiment 6 — Seeded Bugfix (`bugfix-checklist`) with Setup 0.13.1

Date: 2026-12-23
Model: `opencode-go/deepseek-v4.1-flash` (same for both arms)
Task: [`eval/tasks/bugfix-checklist.md`](../eval/tasks/bugfix-checklist.md)
Fixture: [`eval/fixtures/bugfix-checklist`](../eval/fixtures/bugfix-checklist) overlaid on the starter before the initial commit
Starter: current `react-vite` 0.13.1; baseline = starter + fixture only, setup = `ai-kit create --profile full` + same fixture
Harness: [`eval/run.mjs`](../eval/run.mjs) (`--fixture`), fake-`HOME` isolation (baseline loaded 0 skills)

## The seeded bug

The home page shows the six included checks with checkboxes and an `"N of 6 reviewed"` counter. The fixture stores `reviewed` and a separate `reviewedCount` state; checking increments `reviewedCount`, unchecking removes from `reviewed` but never decrements the counter (and checking again drifts further). The initial fixture passes `pnpm run validate` (3 tests, 100% coverage) and `e2e` 2/2 — the bug is hidden from the gates.

## Metrics

| Metric | Baseline | Setup 0.13.1 | Delta |
| --- | --- | --- | --- |
| Wall time | 40.4 s | 226.8 s | 5.6× |
| Model steps | 9 | 15 | +67% |
| Tool calls | 10 (`shell` 5, `read` 2, `edit` 2, `glob` 1) | 16 (`shell` 5, `edit` 4, `read` 3, `skill` 2, `subagent` 2) | +60% |
| Skills loaded | 0 | 2: `bugfix`, `readability-first` | — |
| Subagents | 0 | `reviewer` (no findings) + `verifier` (PASS) | — |
| Parent tokens (JSONL) | 27,169 (25,068 in / 1,648 out / 453 reasoning) | 47,295 (44,461 in / 2,215 out / 619 reasoning) | 1.74× |
| Subagent tokens (DB) | 0 | 57,156 (reviewer 21,949; verifier 35,207) | — |
| All-session tokens (DB) | 27,764 | 105,047 | **3.8×** |
| Files changed | 2 (both modified) | 2 (both modified) | identical |
| Non-test / test LOC (`src`) | 87 / 74 | 89 / 72 | ±2 LOC |
| Tests | 4 in 2 files, 100% coverage | 4 in 2 files, 100% coverage | — |
| `validate` / e2e + axe | ✅ / ✅ 2/2 | ✅ / ✅ 2/2 | — |
| Bundle JS / CSS gzip | 66.37 / 0.46 kB | 66.37 / 0.46 kB | — |

Subagent breakdown (setup): reviewer 18,485 in / 1,605 out / 1,859 reasoning; verifier 25,198 in / 7,716 out / 2,293 reasoning. Parent DB totals: baseline 27,764, setup 47,891.

## What each arm did

Both found the same root cause — duplicated `reviewedCount` state — and fixed it by deriving the count from `reviewed.length`, adding regression coverage first.

**Baseline:**
- Added failing assertions for uncheck (`0 of 6 reviewed`) and a repeated-toggle/multiple-items regression test; confirmed failures against the fixture before the fix.
- Removed `reviewedCount`, derived `const reviewedCount = reviewed.length`, and simplified `toggleReviewed` to a functional `setReviewed((current) => …)` update (removes stale-closure risk).
- `HomePage.tsx` + `HomePage.test.tsx`, 40.4 s, 27.2k parent tokens, no skills/subagents.

**Setup:**
- Loaded `bugfix` and `readability-first`; reproduced with a failing regression test (uncheck + repeated toggles); removed the duplicate counter state and rendered `{`${reviewed.length} of ${INCLUDED_CHECKS.length} reviewed`}`.
- Kept the original `if (reviewed.includes(check))` toggle structure rather than switching to a functional updater; behavior is equivalent in normal use.
- Reviewer: **No findings** — verified root cause, tests would fail on old code, a11y/UI unchanged, scope limited to 2 files; did not re-run full e2e/browser.
- Verifier: **PASS** on all criteria — independently ran the updated tests against the pre-fix file (2 fail / 1 pass) and exercised check/uncheck/repeated toggles in Chromium at desktop + mobile, mouse + keyboard, 72 mutations, axe 0 violations, no console/network errors.
- 226.8 s, 47.3k parent tokens + 57.2k subagent tokens.

## Verdict

- **Fix correctness is equal and both are good.** Both remove the duplicated state (the real root cause, not a counter patch), add meaningful regression tests, preserve markup/labels/aria-live, and pass all gates at 100% coverage. Baseline's functional updater is slightly more robust to batched updates; setup's implementation is also correct for the tested flows.
- **The kit's value here is verification depth, not a better patch:** setup's verifier independently proved the regression test fails on the pre-fix code and ran 72 browser mutations; reviewer found nothing to block. That is useful confidence, but the same fix was already achieved by baseline in 40 s.
- **Cost:** 5.6× wall time and 3.8× total tokens (incl. subagents) for a two-file bug fix with identical code quality. For small bugs this full loop is hard to justify unless the area is high-risk. The `bugfix` skill guided the same test-first/root-cause behavior baseline produced from the prompt's explicit "reproduce with failing test" instruction.
- This task's prompt explicitly required a failing regression test, which narrows the gap between baseline and kit; a vaguer bug report would test the `bugfix` skill more sharply.

## Limitations

- Single run, one seeded bug, explicit prompt, same model; non-blind scoring.
- Both arms got the same fixture files; baseline has no kit/docs, setup has kit docs/patterns.
- Subagent tokens from OpenCode SQLite; parent JSONL excludes them. DB parent totals differ <2% from JSONL.
- The verifier's "tests fail on pre-fix code" proof is strong evidence for regression-test validity; we did not independently inspect the author's test-first ordering.

## Artifacts

`/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-bugfix.EyvHhS` (`summary.json`, both projects, JSONL, logs).
