# A/B Experiment 5 — Explicit Refactor (`refactor-home-checks`) with Setup 0.13.1

Date: 2026-12-23
Model: `opencode-go/deepseek-v4.1-flash` (same for both arms)
Task: [`eval/tasks/refactor-home-checks.md`](../eval/tasks/refactor-home-checks.md)
Starter: current `react-vite` 0.13.1 template; baseline = starter files only, setup = `ai-kit create --profile full`
Harness: [`eval/run.mjs`](../eval/run.mjs) with the same fake-`HOME` isolation (no global skills/plugins; baseline loaded 0 skills)

## Metrics

| Metric | Baseline | Setup 0.13.1 | Delta |
| --- | --- | --- | --- |
| Wall time | 47.7 s | 175.8 s | 3.7× |
| Model steps | 8 | 19 | 2.4× |
| Tool calls | 22 (`read` 14, `shell` 4, `write` 3, `edit` 1) | 34 (`read` 14, `shell` 10, `skill` 4, `edit` 2, `write` 2, `subagent` 2) | +55% |
| Skills loaded | 0 | 4: `readability-first`, `fsd-architecture`, `refactoring`, `ui-verification` | — |
| Subagents | 0 | `reviewer` + `verifier` | — |
| Parent tokens | 14,716 (11,388 in / 2,555 out / 773 reasoning) | 92,900 (86,606 in / 3,989 out / 2,305 reasoning) | 6.3× |
| Subagent tokens (DB) | 0 | 64,958 (reviewer 18,973; verifier 45,985) | — |
| All-session tokens (DB) | 15,325 | 158,467 | **10.3×** |
| Files changed | 4 (2 new, 2 modified) | 4 (2 new, 2 modified) | identical |
| Test / non-test LOC (`src`) | 35 / 77 | 41 / 77 | +6 test LOC |
| Tests | 2 in 2 files, 100% coverage | 2 in 2 files, 100% coverage | — |
| `pnpm run validate` / e2e + axe | ✅ / ✅ 2/2 | ✅ / ✅ 2/2 | — |
| Bundle JS / CSS gzip | 66.26 / 0.46 kB | 66.26 / 0.46 kB | — |

## What each arm did

Both arms produced the **same structural refactor**:

- new `src/pages/home/config/includedChecks.ts` exporting the six checks as `as const`;
- new `src/pages/home/ui/IncludedChecksList.tsx` with `checks: readonly string[]` prop and the existing `<ul><li key={check}>…`;
- `HomePage.tsx` imports both and replaces the inline constant/map;
- no styling, tooling, dependency, route, layer or slice changes; `src/pages/home/index.ts` untouched.

Differences:

- **Baseline:** one edit/rewrite pass; strengthened `HomePage.test.tsx` to assert the exact ordered six list items; ran `validate` and `e2e`; 47.7 s.
- **Setup:** loaded `refactoring` along with `readability-first`, `fsd-architecture` and `ui-verification`; ran a desktop/mobile browser check, a read-only `reviewer` (PASS, no Blocker/Major; checked behavior preservation, segment placement, public API, keys, test independence) and `verifier` (PASS on all criteria, including independent browser + axe); strengthened the test with `main`/`h2` landmarks plus the ordered six items; 175.8 s. Reviewer noted it did not re-run full `validate`/`e2e` itself and relied on the author's reported pass.

## Verdict

- **Outcome code quality is equal** for this small, explicit task. The kit did not produce a better refactor; both implementations are clean, identical in structure and pass every gate, coverage and axe check.
- **Setup's extra value is evidence and process:** independent review/verification, browser checks at desktop/mobile and slightly stronger test assertions. For a 4-file behavior-preserving refactor, that costs 3.7× wall time and ~10.3× tokens including subagents.
- **The `refactoring` skill works as intended:** setup explicitly loaded it, kept public contracts unchanged, made no speculative layers/slices and verified preservation. It also exercised `reviewer`/`verifier` on a non-feature change.
- For small refactors the setup loop is expensive relative to the outcome; for risky moves on larger code it is reasonable to expect the independent checks to matter more.

## Limitations

- Single run, one small explicit task, same model; non-blind scoring.
- Subagent token totals from OpenCode SQLite (same methodology as experiment 4); parent JSONL excludes them.
- Both arms started from the same starter and tests; no pre-existing characterization tests were missing for the moved constant/list, so the skill's "add characterization tests" step was satisfied by the existing page tests plus strengthened assertions.

## Artifacts

`/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-refactor.eT9x7r` (`summary.json`, both projects, JSONL, logs).
