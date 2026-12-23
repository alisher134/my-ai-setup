# Eval — `core` vs `full` on Vague Quick Notes + Bugfix Repeatability

Date: 2026-12-23
Model: `opencode-go/deepseek-v4.1-flash` (same for all runs and subagents)
Harness: [`eval/run.mjs`](../eval/run.mjs) with fake-`HOME` isolation and SQLite session-token capture

## Part 1 — `core` vs `full` on Quick Notes (vague)

Same starter, same vague prompt (`eval/tasks/quick-notes-vague.md`), same model. The `full` run is from Experiment 4, kit 0.13.0; the `core` run is kit 0.13.1. The only kit code change between 0.13.0 and 0.13.1 is CLI `--help` text/version, so project behavior is identical. Both runs use one sample; temporal/model variance is not controlled.

| Metric | `full` (0.13.0) | `core` (0.13.1) | Core vs full |
| --- | --- | --- | --- |
| Wall time | 2477.2 s (41.3 min) | 2153.7 s (35.9 min) | −13% |
| Model steps | 60 | 65 | +8% |
| Tool calls | 125 | 158 | +26% |
| Skills loaded | 8: readability-first, fsd-architecture, frontend-feature, testing-strategy, ui-verification, forms-validation, state-and-data, type-safety | 6: readability-first, fsd-architecture, frontend-feature, state-and-data, ui-verification, testing-strategy | −2 specialist skills (forms-validation, type-safety) |
| Subagent sessions | 3 (`reviewer`, `verifier`, `verifier` re-check) | 2 (`reviewer`, `verifier`) | fewer |
| Parent tokens (JSONL) | 225,057 (104,598 in / 47,123 out / 73,336 reasoning) | 1,571,928 (1,438,205 in / 48,053 out / 85,670 reasoning) | **7.0× (cache anomaly — see below)** |
| Subagent tokens (SQLite) | 315,788 | 369,334 (reviewer 120,555; verifier 248,779) | +17% |
| All-session tokens (SQLite) | 541,374 | 1,941,793 | 3.6× (1.25× excluding anomaly) |
| Parent cache-read tokens | 8,558,592 | 8,352,000 | ~same |
| Unit/component tests | 64 in 8 files | 64 in 9 files | same count |
| Coverage (stmts / branches / funcs / lines) | 98.15 / 92.07 / 100 / 98.91% | 95.49 / 90.24 / 100 / 96.27% | full slightly higher |
| Non-test / test LOC | 880 / 846 | 889 / 868 | ~same |
| New / modified files | 22 / 8 | 21 / 9 | ~same |
| Bundle JS / CSS gzip | 104.66 / 2.29 kB | 105.46 / 2.19 kB | ~same |
| `validate` / e2e | ✅ / 4/4 | ✅ / 2/2 (3 axe scans in 2 tests) | both green |
| Real TS `any` / casts / suppressions | 0 / 0 / 0 | 0 / 0 / 0* | — |

\* The harness's old `\bany\b` metric reported 2 for core; manual inspection showed only `expect.any(Number)` and the word "any" in a test title. The metric now matches TypeScript `any` type positions only.

### The core token anomaly

Core spent **1,438,205 uncached input tokens** versus full's 104,598, despite similar cache-read totals (~8.4–8.6M). Seven core steps had 136,659–224,966 uncached input tokens with cache read of only ~1 KB:

`08:43:27` 136,659 · `08:44:40` 145,145 · `08:48:05` 172,210 · `08:49:02` 180,087 · `08:49:43` 185,302 · `08:57:05` 217,919 · `08:58:16` 224,966 — total **1,262,288** tokens.

The preceding tool calls were ordinary (`pnpm run e2e`, small edits/writes, README/AGENTS edits, screenshot reads) with short gaps (12–51 s), so this is not one giant file read. It looks like prompt-cache invalidation/misses on those requests (provider/cache behavior), not core-profile overhead. Excluding those 7 steps:

- core parent tokens ≈ **309,640** vs full 225,057 (~1.4×);
- core all-session tokens ≈ **679,505** vs full 541,374 (~1.25×);
- wall time is still 13% faster for core in this run.

Wall-time comparison is also confounded by full running one extra verifier session (3 vs 2 subagents). Treat the token comparison as inconclusive until a repeat with the same kit version; the anomaly demonstrates why per-step cache/token data matters, not just totals.

### Quality comparison

- **Both** delivered a complete Quick Notes app at 64 tests, 100% function coverage, 0 casts, 0 real `any`, validate + e2e + axe green, and touched no tooling config.
- **Full**: page-local `config/model/ui` (22 new files); reviewer found 7 Minor/Nit (contrast failures axe missed, insecure-context UUID, double-click guard, cross-tab overwrite, live announcements, pluralization, URL normalization) — all fixed. First verifier returned **PARTIAL** because the double-click fix suppressed empty-title validation after add; after a fix + regression tests, the re-check returned **PASS** (10/10 criteria, 131 browser checks). Coverage 98.15/92.07%.
- **Core**: page segmented into `config/api/lib/model/ui`; reviewer found no Blocker/Major and actionable Minors (missing cross-tab sync, unsafe retry after failed read, state+effect refocus, contrast, URL normalization) — all fixed. Verifier returned **PASS** on the first pass (~190 browser checks, including HTML-like title XSS check, 120-char title, storage retry/merge, keyboard/focus, mobile). Coverage 95.49/90.24%; e2e merged into 2 tests with axe scans on empty/populated/filtered-empty states.
- Core dropped `forms-validation` and `type-safety` from the loaded skills but still used Zod/RHF, produced 0 real `any`/casts and passed verifier checks. Full's extra skills did not prevent a verifier-caught regression; core's smaller skill set did not hurt the outcome on this task.
- **Verdict:** `core` is a credible default for most React projects: the safety loop (ui-verification, reviewer, verifier, refactoring, feature/bugfix) is fully present; only specialist skills are removed. Use `full` when the task involves shared design-system primitives, complex forms, Next.js App Router, SEO/i18n, or when broader specialist guidance is worth the extra catalog. More data (same-version core/full repeats, explicit prompt) is needed before claiming core is cheaper in tokens; in this run it was 13% faster with equivalent functional quality.

## Part 2 — Bugfix repeatability (`--runs 2`)

Task `bugfix-checklist` + fixture `eval/fixtures/bugfix-checklist` (counter not decremented on uncheck), setup 0.13.1 full. Two independent runs per arm in fresh project copies.

| Run | Time | Steps / tools | Parent tokens | All-session tokens | Skills | Subagents | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| baseline r1 | 50.0 s | 13 / 12 | 15,900 | 16,495 | 0 | 0 | 4 tests, 100%, e2e 2/2 |
| baseline r2 | 45.1 s | 11 / 14 | 29,791 | 30,386 | 0 | 0 | 4 tests, 100%, e2e 2/2 |
| setup r1 | 205.9 s | 21 / 36 | 147,555 | 205,856 | 5 (`readability-first`, `bugfix`, `fsd-architecture`, `testing-strategy`, `ui-verification`) | reviewer + verifier | 4 tests, 100%, e2e 2/2 |
| setup r2 | 191.1 s | 15 / 18 | 40,349 | 98,757 | 1 (`bugfix`) | reviewer + verifier | 4 tests, 100%, e2e 2/2 |
| **baseline mean** | **47.5 s** | **12 / 13** | 22,846 | **23,441** | — | — | — |
| **setup mean** | **198.5 s** | **18 / 27** | 93,952 | **152,307** | 3 avg | 2 | — |

- **Fix correctness:** all four diffs fix the root cause by deriving the counter from `reviewed.length`; two use a functional `setReviewed` updater, two keep the `if/else` with derived count — all equivalent and correct. Every run added regression assertions and finished at 4 tests / 100% coverage / e2e 2/2.
- **Time overhead is stable:** setup ≈ **4.2×** baseline in both repeats (4.1× and 4.2×); wall-time variance is low (baseline 45–50 s, setup 191–206 s).
- **Token overhead is variable:** setup all-session tokens were 205.9k then 98.8k (2.1× spread), while baseline was 16.5k then 30.4k (1.8× spread). Setup mean is **6.5×** baseline. The spread comes from how many skills the model loads (5 vs 1) and how much reviewer/verifier work happens; both runs still invoked reviewer + verifier.
- **Takeaway:** for a two-file bug fix with an explicit "write a failing test first" prompt, the baseline fixed it correctly both times at ~48 s; the full kit loop cost ~3.3 minutes and 4–9× tokens for extra independent verification (and in r1 loaded 5 skills). The repeat confirms this overhead is consistent in time, not in tokens; lightweight bug fixes may not justify the full loop unless risk is high.

## Limitations

- `core` vs `full` uses one run each from different dates/kit patch versions (0.13.0 vs 0.13.1, identical project files), and the core token total is corrupted by a cache-miss anomaly. Do not treat 7×/3.6× token ratios as profile cost.
- Single evaluator, non-blind scoring; one model.
- Bugfix repeats are only 2 runs per arm; they estimate spread, not significance.
- Full Experiment 4 tokens are from parent JSONL + SQLite subagent totals; core and bugfix repeats use the updated harness with automatic SQLite session totals.
- The SQLite DB is shared across runs on this machine; per-project directories make session queries unique, but historical sessions remain in the DB.

## Artifacts

- Bugfix repeats: `/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-next.HhlSrf/bugfix-repeats`
- Core Quick Notes: `/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-next.HhlSrf/core-vague`
- Previous full Quick Notes: `/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-v013.MqxQ0P/setup-r1`

## Next steps

1. Repeat core vs full with the same kit version (and ideally `--runs 2`), watching per-step uncached input/cache-read to catch caching anomalies.
2. Try an explicit Quick Notes prompt with core vs full to see whether removed specialist skills matter when requirements are detailed.
3. Consider a lighter policy for low-risk bugs: run reviewer/verifier only when the fix touches storage, auth, accessibility, or user-visible UI, not for every two-file fix.
