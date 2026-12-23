# Capability Suite — Pilot, Stress, Next.js, Core/Full, Team

Date: 2026-12-23 (sections 1–5 on `0.14.0`; follow-up in section 6 on `0.15.0`)
Kit: `my-ai-setup@0.14.0` for sections 1–5 (pilot task-board repo synced to 0.14.0 before cloning), `0.15.0` for section 6
Model: `opencode-go/deepseek-v4.1-flash` for all runs and subagents
Harness: [`eval/run.mjs`](../eval/run.mjs), `project` arm (`--source`), per-step cache-anomaly tracking, and (added in section 6) project slash-command expansion

## 1. Real-project pilot (`/Users/alisher134/Desktop/test` clone)

Three tasks on clones of the real task-board app (Vite + React + FSD + RHF/Zod + Vitest/RTL/MSW + Playwright). Each arm started from a clean git clone with the installed kit.

| Task | Time | Parent tokens / all sessions | Skills | Subagents | Tests / e2e | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| Feature: priority filter combining with status | 350.3 s | 68,564 / 162,480 | 5 (`frontend-feature`, `readability-first`, `fsd-architecture`, `ui-verification`, `testing-strategy`) | reviewer + verifier | 24 / 4/4 | **PASS**; reviewer found 2 Minor (a11y names, untested `medium`/`aria-pressed`), one accepted + fixed, one rejected with evidence (aria-label broke existing `getByLabel` e2e); verifier PASS. |
| Bugfix: storage warning never clears after a later successful save (seeded) | 43.2 s | 19,822 / 20,354 | 0 | 0 | 22 / 3/3 | **Fixed correctly** (root cause + regression tests, confirmed fail-before/pass-after); model treated it as trivial and skipped skills/reviewer/verifier. |
| Refactor: extract summary/count helpers preserving behavior | 133.7 s | 40,291 / 93,522 | 4 (`readability-first`, `fsd-architecture`, `refactoring`, `testing-strategy`) | reviewer + verifier | 26 / 3/3 | **PASS**; reviewer no issues, verifier PASS; behavior/markup preserved. |

Notes:
- Feature task updated 12 files; no `.opencode/docs/` updates (agent explicitly left them; stale architecture/design-system docs).
- Bugfix was correct but went through **no independent verification**; “non-trivial” is still a judgment call for small changes.
- `/retro` was run on the feature session after the task: it proposed one concrete lesson (`getByLabel` substring collision with filter labels) for `.opencode/docs/lessons.md` and one testing rule for `.opencode/docs/testing.md`. After explicit confirmation in the same session it applied **only those two docs edits** and nothing else. `/retro` works end-to-end.

## 2. Stress tasks (starter fixtures)

| Task | Time | Parent / all tokens | Skills | Subagents | Checks | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| Performance: 800-row list, per-row `new Intl.DateTimeFormat` and slow input | 732.1 s (12.2 min) | 89,519 / 183,242 | **0** | reviewer ×2 + verifier | 4 tests, 100% stmts/lines, 85.7% branches, e2e 2/2, bundle 66.58 kB | **PASS**; profiled production preview, fixed formatter caching and data precomputation: input event median 32→16 ms unthrottled, 96→16 ms with 4× CPU throttle; LCP 76→60 ms unthrottled, 244→172 ms throttled; reviewer caught timezone-dependent test assertion and a11y naming; verifier PASS. One non-blocking oxlint warning (`no-noninteractive-tabindex`) remained; validate passes. |
| Security: XSS via `dangerouslySetInnerHTML`, open redirect via `?next`, token stored from URL | 473.0 s (7.9 min) | 56,749 / 153,518 | 4 (`frontend-security`, `testing-strategy`, `fsd-architecture`, `readability-first`) | reviewer + verifier | 31 tests, 100% coverage, e2e 4/4, bundle 66.57 kB | **PASS**; reviewer found a real **Blocker** — open-redirect bypass `/.//evil.example`; fixed and added regression cases; verifier PASS including 80-payload fuzz; removes innerHTML, validates internal `next`, rejects `javascript:`/`data:`/external/`.`-normalization tricks, stops persisting token from URL. |
| Race: stale async search response overwrites newer query | 61.8 s | 23,686 / 24,248 | **0** | **0** | 3 tests, 100% coverage, e2e 2/2 | **Fixed correctly** with cleanup/current flag and a regression test (verified fail-before/pass-after). Prompt started with `/fix` but no `bugfix` skill was loaded and no reviewer/verifier ran; the model treated it as a small fix. |

Findings:
- The skills/loop are **not guaranteed by the AGENTS rules alone** — on small tasks the model sometimes bypasses them. Explicit UI work triggered the full loop; small fixes did not. `perf-audit` was not loaded for the perf prompt, yet the agent still did browser profiling and verification; skills are helpful, not necessary for every step.
- Security stress is the strongest evidence for the verifier/reviewer loop: a subtle normalization bypass was caught by the reviewer after the first fix.

## 3. Next.js App Router pilot

A minimal Next.js 16.5.3 App Router project (TypeScript 5.9, `app/layout.tsx`, `app/page.tsx`) was created, built, and initialized with `ai-kit init --profile full`.

- Detection: `**Framework:** Next.js (App Router)`, `TypeScript`, `pnpm`; AGENTS commands generated correctly.
- Doctor after init: 10 ok, 3 warnings (project map placeholder, template docs, no CI) — all expected before onboarding.
- Task: add typed `Metadata`, `app/robots.ts`, `app/sitemap.ts`, keep Server Component, run build/typecheck.
- Result: 255.1 s, 17 steps, 25 tools, 49,471 parent / 106,842 all tokens; **skills loaded: `seo-and-i18n`, `nextjs-app-router`, `readability-first`**; reviewer ran (no Blocker/Major, fixed Minor findings: canonical/OG URL, removed build-time `lastModified`, hardened local-host validation); only reviewer, **no verifier**.
- Changed files: `app/layout.tsx`, `app/robots.ts`, `app/sitemap.ts`, `lib/site.ts`, `AGENTS.md` project map.
- Harness reported `validate=false/e2e=false` because this minimal Next project has no `validate`/`e2e` scripts. Manual verification: `pnpm run typecheck` ✅ and `pnpm run build` ✅; routes `/`, `/robots.txt`, `/sitemap.xml` are statically prerendered. Build succeeded with custom/fallback `SITE_URL` validation.
- Conclusion: Next.js detection/init and both targeted skills work; full independent verification was incomplete on this fixture because there was no test/verifier setup and no verifier run.

## 4. Same-version `core` vs `full` statistics (`form-feedback`, `--runs 2`)

Task: feedback form with name/email/topic/message, RHF + Zod, pending/success/error states, failure retention, double-submit prevention, tests/e2e.

| Run | Time | Steps / tools | Parent / all tokens | Skills | Subagents | Tests / coverage | Non-test / test LOC | Bundle JS | Cache anomalies |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| core r1 | 853.3 s | 48 / 89 | 108,015 / 235,671 | 3 | reviewer + verifier | 11; 97.61% stmts / 96.66% branch / 100% funcs / 97.56% lines | 394 / 198 | 102.17 kB | 0 |
| core r2 | 870.9 s | 49 / 107 | 130,185 / 252,263 | 4 | reviewer + verifier | 19; 100% all | 389 / 349 | 102.40 kB | 0 |
| full r1 | 1111.4 s | 60 / 128 | 167,043 / 294,990 | 6 incl. `forms-validation`, `frontend-feature` | reviewer + verifier | 33; 100% all | 472 / 444 | 102.29 kB | 0 |
| full r2 | 767.7 s | 42 / 97 | 121,979 / 218,168 | 5 incl. `forms-validation` | reviewer + verifier + verifier re-check | 14; 100% all | 405 / 320 | 102.02 kB | 0 |
| **core mean** | **862.1 s** | 48.5 / 98 | **119,100 / 243,967** | 3.5 | 2 | 15; ~98.8% avg coverage | 391.5 / 273.5 | 102.29 kB | 0 |
| **full mean** | **939.6 s** | 51 / 112.5 | **144,511 / 256,579** | 5.5 | 2.5 | 23.5; 100% | 438.5 / 382 | 102.16 kB | 0 |

All 4 runs passed `validate` and `e2e` (2/2), 0 real `any`, 0 casts, 0 suppressions. No cache anomalies (per-step uncached input threshold 50k) occurred in these 4 runs — the previous 0.13.1 anomaly did not reproduce. Full ran more tests and slightly more code; core was ~8% faster on average and slightly leaner in tokens/test LOC, with one core run at 97.6% coverage rather than 100%.

### Blind judging

Four outputs were anonymized (`src/`, `e2e/`, `summary.txt` only, no kit/profile files), labels randomized, mapping kept out of the blind directory. A fresh read-only `plan` agent on the same model scored each 1–10 without knowing the mapping.

| Label | Actual run | Functional | Architecture | Type safety | Accessibility | Tests/verification | Overall |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A | full r1 | 10 | 9 | 9 | 8 | 9 | **9** |
| B | core r1 | 9 | 8 | 8 | 6 | 7 | **8** |
| C | core r2 | 8 | 9 | 9 | 9 | 9 | **8** |
| D | full r2 | 8 | 8 | 9 | 6 | 8 | **7** |
| — | **core mean** | 8.5 | 8.5 | 8.5 | 7.5 | 8.0 | **8.0** |
| — | **full mean** | 9.0 | 8.5 | 9.0 | 7.0 | 8.5 | **8.0** |

Blind findings: A was judged best (reachable simulated failure trigger, focus restored after pending, broad tests); C had the best accessibility design (persistent live regions, `aria-disabled` preserving focus) but its default service can never fail so the error state is unreachable in the real UI; B and D disabled the focused button during pending and lost/restored focus inconsistently. Core and full tie on overall mean; full has higher functional/tests means but also the highest variance (9 vs 7). With only 2 runs and one blind judge (same model), this is directional, not statistical significance.

## 5. Team test (two developers, shared repo)

Simulated a bare shared repo with two clones and a synthetic kit update `0.15.0` (changed one managed skill and the AGENTS rules template).

- **Dev A** added project-owned notes to `AGENTS.md` and a lesson to `.opencode/docs/lessons.md`, pushed to origin; Dev B pulled. A also made a local edit to the managed `readability-first/SKILL.md`.
- New kit sync:
  - A: `sync` returned **exit 1** with `conflict .opencode/skills/readability-first/SKILL.md`, did not overwrite the local file, doctor `12 ok / 1 warning` (kit-files drift, version 0.15.0).
  - B (clean): `sync` returned 0, updated 1 file, doctor **13 ok**.
- `sync --refresh-agents`: both A and B got the new rules block from the updated template; **both kept `## Project notes (team A)`** in `AGENTS.md`.
- A `sync --force`: accepted the managed update (`0.15.0`), doctor 13 ok, project-owned notes still preserved.
- Global skills smoke: with `~/.agents/skills/global-team-skill/SKILL.md` present, OpenCode listed both the global skill and project kit skills (`readability-first`, `refactoring`, etc.). Global and project skills coexist in a normal environment; this is why the eval harness isolates fake `HOME` for clean measurements.

Limitations: this is a CLI/git simulation, not two people editing simultaneously in OpenCode; `0.15.0` was a temp copy at the time of the test (it became the published release in section 6).

## 6. Follow-up on `0.15.0`: risk-tier closing gate, docs ownership, command expansion

Two gaps from sections 1–5 were addressed and re-tested on `my-ai-setup@0.15.0` (commit `ea26e55`, published to npm, pilot synced at `e0f31be`, doctor 13 ok; kit tests 76/76):

1. **Risk-tier closing gate + `/finish`.** Replaced the vague "non-trivial" rule with an explicit default:
   - **Tier 2 (default):** user-visible/UI/a11y, persistence/storage/network/async state, auth/security, routing/public API, dependency/tooling/config, >2 files, or uncertainty → fresh-context `reviewer` after checks, fixes for confirmed Blocker/Major, then fresh-context `verifier` with the original request and acceptance criteria.
   - **Tier 1 (fast path only):** docs/copy-only, test-only, or ≤2 files with no behavior/UI/data impact, still checked and justified.
   - Wired into `AGENTS.md.template`, `frontend-feature`, `bugfix`, `refactoring`, Definition of Done, README and starter docs.
2. **`.opencode/docs/` ownership.** Kit-managed files under `.opencode/` remain off-limits unless changing the AI setup, while `.opencode/docs/` is explicitly project-owned and should be updated when durable facts change.
3. **Harness bug found while re-testing:** `opencode run` v2.5.1 sends the prompt as plain text and does not expand project slash commands (unlike the TUI). The earlier `/fix` runs therefore showed the model only `/fix …`, never `/fix.md`'s "Follow the `bugfix` skill" instructions. A probe in `cmd-expansion-test` confirmed this, and `eval/run.mjs` now expands `.opencode/commands/<name>.md` (strips frontmatter, substitutes `$ARGUMENTS`, writes `prompt.txt`, records `command`). This explains part of the earlier "0 skills" observations; the closing-gate result below still shows the rule works from `AGENTS.md` alone.

| Rerun | Time | Parent / all tokens | Command / skills | Subagents | Checks | Outcome |
| --- | --- | --- | --- | --- | --- | --- |
| Race (`stress-race-search`, old harness, raw `/fix`) | 231.3 s | 22,134 / 84,051 | `/fix` not expanded; **0 skills** | reviewer + verifier | 3 tests, 100% coverage, validate + e2e 2/2 | **Gate worked from `AGENTS.md` alone**: reviewer + verifier ran (verifier checked browser desktop/mobile; PASS). Agent verified fail-before/pass-after by stashing the fix; 2 files changed. |
| Pilot bugfix (`pilot-storage-warning`, plain prompt, 0.15.0 clone) | 315.8 s | 57,796 / 119,388 | no command; `bugfix`, `readability-first`, `ui-verification` | reviewer + verifier | 22 tests, e2e 3/3, validate PASS, bundle 102.98 kB / 130 kB | **PASS.** Reviewer no Blocker/Major (two doc nits fixed); **updated `.opencode/docs/architecture.md` and `testing.md`**; verifier PASS all criteria. Browser checked desktop 1280×800 and mobile 375×812, console/overflow clean. |
| Race (`stress-race-search`, expanded `/fix`) | 417.9 s | 65,902 / 168,385 | `fix`; `bugfix`, `readability-first`, `fsd-architecture`, `ui-verification` | reviewer + verifier | 3 tests, 100% coverage, validate + e2e 2/2 | **PASS.** `bugfix` skill loaded, reviewer no Blocker/Major, verifier PASS with production-preview browser check (desktop/mobile, axe 0, no console errors); 0 cache anomalies. |

Cost of the gate: fixing the same pilot bug took 43.2 s / 19.8k parent tokens on 0.14.0 without independent checks, versus 315.8 s / 57.8k parent tokens on 0.15.0 with reviewer, verifier, browser evidence and docs updates. The race fix went from 61.8 s / 23.7k parent to 417.9 s / 65.9k parent with the full loop. The extra cost buys independent acceptance evidence, browser verification and (for the pilot bugfix) documentation updates.

Eval-hygiene note: during the pilot bugfix rerun, the agent found and stopped a leftover Playwright preview server on port 4173 from the earlier `form-feedback/full-r2` run before its own e2e could start. The rerun's e2e log shows the correct project's tests (3/3); this is a harness cleanup concern, not a kit defect. No listener remained afterward.

## Overall capability verdict

**Now proven on real tasks:**
- Full feature delivery with tests/e2e + reviewer/verifier and solid review adaptation (pilot feature PASS; security Blocker caught; performance measurements with before/after).
- Security hardening of a realistic XSS/open-redirect/token fixture — strong independent result.
- Performance diagnosis/modification with measured before/after and regression test.
- Behavior-preserving refactoring with independent PASS.
- Project-local team workflow: sync conflicts, `--force`, `doctor`, refresh-agents preservation, project-owned docs.
- Next.js App Router init/detection and loading `nextjs-app-router` + `seo-and-i18n`; build verified manually.
- `/retro` proposes then applies only confirmed project lessons after user confirmation.
- No cache anomalies in the 4 form runs; harness now measures per-step uncached input.
- On 0.15.0, the risk-tier closing gate forced reviewer + verifier on small async/storage fixes even with no skill loaded, and expanded `/fix` loaded `bugfix` + reviewer + verifier; `.opencode/docs/` was updated by the agent. 3/3 follow-up runs passed validate/e2e with 0 cache anomalies.

**Limits and gaps exposed:**
- On 0.14.0, small bugfix/race tasks could bypass skill loading and reviewer/verifier (2 of 6 new code runs had 0 skills/subagents), and the Next.js task skipped verifier; the "non-trivial" rule was not enforced. Section 6 shows the 0.15.0 risk-tier gate fixes the reviewer/verifier bypass and command expansion fixes the `/fix` skill-loading bypass. Next.js was not rerun on 0.15.0 and its fixture still lacks test/e2e scripts, so its harness checks remain a fixture limitation.
- Some 0.14.0 runs did not update project docs/AGENTS; performance task kept an oxlint warning; verifier/reviewer remain same-model and limited to Chromium; no live screen reader. On 0.15.0 the pilot bugfix did update project docs.
- Blind stats are n=2 per profile, one judge; full has high variance in time/tests; no definitive cost advantage for core (slightly fewer tokens/time but less coverage).
- Team test is simulated; no real multi-person concurrent session or published kit upgrade at the time of the test (`0.15.0` is now published).

## Artifacts

Root: `/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-ext.8pMtsZ`

- `pilot-feature/`, `pilot-bugfix/`, `pilot-refactor/`, `nextjs-seo/`
- `stress-perf/`, `stress-security/`, `stress-race/`
- `form-feedback/` (4 runs), `blind/` + `blind-mapping.json` + `blind-judge.jsonl`
- `team-test/`, `pilot-retro-proposal.jsonl`, `pilot-retro-apply.jsonl`
- `race-gate-test/`, `pilot-bugfix-expanded/`, `stress-race-expanded/`, `cmd-expansion-test/`
- `batch1.log`, `batch2.log`, `fix-expanded.log`
