# A/B Experiment 4 — Vague Prompt with Setup 0.13.0 (`ui-verification` + `reviewer` + `verifier` + coverage)

Date: 2026-12-23
Model: `opencode-go/deepseek-v4.1-flash` (same for both arms and all subagents)
Starter: current `react-vite` 0.13.0 template (oxlint, oxfmt, steiger, lefthook, commitlint, Vitest + RTL + MSW + V8 coverage thresholds, Playwright + axe, bundle budget, CI)
Prompt: same vague Quick Notes prompt as experiments 2 and 3 (`eval/tasks/quick-notes-vague.md`)
Command: `opencode --standalone run --agent build --auto -m opencode-go/deepseek-v4.1-flash --format json "<prompt>"`
Harness: [`eval/run.mjs`](../eval/run.mjs) (baseline = starter project files only; setup = `ai-kit create --profile full`)

## Isolation

Each arm ran with a fake `HOME`: `.local`, `.cache`, `.opencode` and the Playwright browser cache were symlinked for auth/runtime, while `.agents/` and `XDG_CONFIG_HOME` were empty. Global skills (`~/.agents/skills`, including `unslop`), the global `superpowers` plugin and global MCP servers were therefore unavailable to **both** arms. Loaded skills: baseline **0**, setup **8** (`readability-first`, `fsd-architecture`, `frontend-feature`, `testing-strategy`, `ui-verification`, `forms-validation`, `state-and-data`, `type-safety`).

Each project got its own initial commit; the harness captured `git diff`, logs and JSONL. Setup subagent token totals were read from the OpenCode SQLite session tables for the run's project directory.

## Metrics

| Metric | Baseline (no kit) | Setup 0.13.0 | Delta |
| --- | --- | --- | --- |
| Wall time | 371.6 s (~6.2 min) | 2477.2 s (~41.3 min) | **6.7×** |
| Parent model steps | 43 | 60 | +40% |
| Parent tool calls | 83 (`shell` 24, `write` 28, `edit` 28, `read` 2, `glob` 1) | 125 (`shell` 43, `write` 38, `edit` 25, `read` 8, `skill` 8, `subagent` 3) | +51% |
| Skills loaded | 0 | 8 | — |
| Subagent sessions | 0 | 3: `reviewer` + `verifier` + `verifier` re-check | — |
| Parent tokens (JSONL input + output + reasoning) | 87,546 (47,836 in / 25,082 out / 14,628 reasoning) | 225,057 (104,598 in / 47,123 out / 73,336 reasoning) | **2.6×** |
| Subagent tokens (DB) | 0 | **315,788** (reviewer 98,985; verifier #1 117,982; verifier re-check 98,821) | — |
| All-session tokens (DB; baseline vs setup total) | 88,076 | **541,374** | **6.1×** |
| Parent cache read tokens | 1,910,528 | 8,558,592 | 4.5× |
| Unit/component test files / tests | 10 / 31 | 8 / 64 | 0.8× files / 2.1× tests |
| Test LOC | 499 | 846 | +70% |
| Non-test source LOC (`src`, `.ts/.tsx`) | 510 | 880 | +73% |
| Source files (`src`, incl. tests/fixtures) | 30 | 29 | −1 |
| New / modified files vs starter | 22 / 7 | 22 / 8 | — |
| Coverage (stmts / branches / funcs / lines) | **100% / 100% / 100% / 100%** | 98.15% / 92.07% / 100% / 98.91% | slightly lower |
| Bundle JS gzip / CSS gzip | 103.32 kB / 2.41 kB | 104.66 kB / 2.29 kB | +1.3% JS |
| `pnpm run validate` | ✅ | ✅ | — |
| Playwright e2e + axe | ✅ 3/3 | ✅ 4/4 (2 axe scans) | — |
| `any` / casts / suppressions in `src` | 0 / 3 / 0 | 0 / 0 / 0 | — |
| Starter/tooling config changes | `steiger.config.ts` modified (disabled `fsd/insignificant-slice`) | none | — |
| Project docs updated | none | `AGENTS.md` Project map + `README.md` | — |

Subagent token breakdown (setup): input / output / reasoning — reviewer 56,161 / 12,497 / 30,327; verifier #1 65,955 / 32,536 / 19,491; verifier re-check 52,772 / 23,756 / 22,293. The DB parent totals differ by <0.3% from JSONL (105,119 in / 47,131 out / 73,336 reasoning = 225,586); either way setup costs ≈6× the baseline.

## What each arm built

**Baseline** (FSD slices, 31 tests, 100% coverage, 3 e2e tests):
- `entities/note` (model + storage + `useNotes` + `NoteCard`), `features/add-note` (RHF + Zod form), `features/filter-notes` (pure filter/count + tabs), `widgets/quick-notes` (composition), `pages/home`.
- Notes newest-first with date formatting; checkbox toggle, delete, filter tabs with counts, distinct empty states; versioned-ish storage under `quick-notes:v1` with hand-written type guards; cross-tab `storage` sync; light/dark color-scheme theming; responsive CSS (528 lines incl. feature styles).
- Disabled `fsd/insignificant-slice` in `steiger.config.ts` to keep the single-use slices; did not update project docs (no kit installed).

**Setup 0.13.0** (page-local segments, 64 tests, 98.9% line coverage, 4 e2e tests):
- `pages/home/{config,model,ui}`: Zod note/form schemas, versioned `{ version: 1, notes }` storage envelope, discriminated `ok/empty/corrupt/unavailable` read and `saved/unavailable/failed` write statuses, dismissible storage notices, cross-tab sync, URL-synced `?status=` filter with canonicalization, focus management across filter/delete/toggle/empty-state actions, accessible live announcements, pluralized counts, double-click guard, insecure-context UUID fallback, reduced-motion/mobile CSS (641 lines).
- Updated `AGENTS.md` Project map and README; docs under `.opencode/docs/` were not edited.
- Loaded 8 skills and ran three subagent sessions:
  - **reviewer** (fresh context, read-only): no Blocker/Major; 7 Minor/Nit findings, including insecure-context `crypto.randomUUID()`, two contrast issues axe missed (4.39:1 count pill, 1.81:1 control borders), double-click spurious validation, cross-tab overwrite risk, live-region/pluralization/URL normalization. All were addressed with tests.
  - **verifier** (fresh context, read-only): **PARTIAL** — 9/10 criteria passed; 1 Major regression found: after a successful add, an empty submit (click/Enter/changing priority first) was silently ignored because the double-click guard stayed armed. Reproduced in independent Chromium probes.
  - Fix (scoped click guard + regression tests), then **verifier re-check**: **PASS** — 10/10 criteria, 131 independent browser checks (desktop 1280, 390, 375, 320 px; keyboard/focus; corrupt/unavailable/write-failed storage; URL deep links; multi-tab; reduced motion; axe; console/network clean).

## Independently observable baseline behavior

The baseline passed `validate`, 100% coverage, e2e 3/3 and axe, yet two production-readiness gaps were reproduced directly in Chromium against its built preview:

1. **Focus loss after delete:** adding a note, focusing its Delete button and deleting it leaves `document.activeElement === BODY` (no focus fallback); keyboard users lose their place. Setup moves focus to the adjacent note or filter and tests this.
2. **Corrupt storage silently overwritten:** setting `localStorage['quick-notes:v1'] = '{not-json'` and reloading yields `0` alerts and storage becomes `[]` after mount (the persistence effect overwrites the unreadable value). Setup surfaces a dismissible corrupt-storage notice and leaves the raw value untouched.

These gaps are exactly in the vague prompt's "polished and production-ready" territory and were invisible to baseline's green gates.

## Quality rubric (1–10, single-run judgment)

| Criterion | Baseline | Setup | Notes |
| --- | --- | --- | --- |
| Functional requirements | 9.0 | 9.5 | Both meet every explicit requirement; setup adds URL filter, storage-failure notices, focus fallbacks; baseline adds timestamps/themes. |
| Correctness & resilience | 7.5 | 9.0 | Baseline: verified focus loss and corrupt-storage overwrite; setup handles storage states/focus/double-click, verifier found and fixed a self-introduced Major, final PASS on 131 checks. |
| Architecture & boundaries | 8.5 | 9.0 | Baseline has textbook `entities/features/widgets` boundaries but disables a steiger rule; setup stays in `pages/home/{config,model,ui}` (valid FSD, minimal, steiger untouched) with less reuse potential. |
| Readability & naming | 9.0 | 8.5 | Baseline is concise (510 non-test LOC) and clear; setup is clean but 1.7× code with more focus refs/layout effects and closure-based state updates. |
| Type safety | 8.5 | 9.5 | Baseline hand-writes storage guards and has 3 casts; setup uses Zod at form/storage boundaries, 0 casts/any. |
| Accessibility & UX | 7.5 | 9.0 | Both axe-clean, semantic and labelled; setup adds verified keyboard/focus flows, announcements, contrast fixes (two issues axe missed), storage notices; baseline loses focus on delete. |
| Tests & verification | 8.5 | 9.5 | Baseline 31 tests/100% coverage/e2e 3; setup 64 tests/e2e 4 plus independent reviewer and two verifier passes (131 browser checks). |
| Process & docs | 5.0 | 9.0 | Baseline has no independent review and no doc updates; setup loaded 8 skills, fixed reviewer/verifier findings, updated AGENTS/README (kit docs not updated). |
| Efficiency (time/tokens/code) | 9.5 | 2.5 | Setup is 6.7× slower, ~6.1× tokens incl. subagents, +73% non-test LOC, +1.3% bundle. |

## Verdict

- **The new verification loop delivers real, measurable result quality.** Reviewer and verifier caught issues that all baseline-style gates missed: insecure-context ID generation, two WCAG contrast failures axe reported as incomplete, a silent post-add validation regression, focus loss and corrupt-storage overwrite risk. The verifier's Major finding proves the fresh-context acceptance pass is not ceremonial: it rejected a fix whose own tests were green, and the re-check passed only after a regression test and fix.
- **Baseline is still a strong implementation** — especially for cost: 6.2 minutes, 87.5k parent tokens, 31 tests, 100% coverage, clean FSD slices and full e2e/axe in one run with zero skills. On a vague prompt the current starter plus model already yields a polished, accessible, complete feature; the lack of skills does not make baseline bad.
- **Setup's quality advantage is narrower than its cost.** It spends ~6× time/tokens and ~1.7× code to reach a more robust, browser-verified result (plus docs); if the user's priority is correctness and production polish and tokens are not a constraint, the full 0.13.0 loop is justified. For small low-risk tasks, the extra verifier/reviewer cost (41 min for a small feature) is hard to justify; use a lighter loop/core profile or explicit prompt.
- **Scope effect:** setup's extra surface (URL filter, storage notices, live announcements, double-click guard) exceeds the vague prompt while baseline's timestamps/themes also exceed it. Both implementations satisfy the literal request; the rubric rewards robustness of the delivered behavior, not just feature count.
- **Docs:** setup updated the project-owned `AGENTS.md` map and README; it did not update `.opencode/docs/{architecture,design-system,testing}.md` even after adding segments and testing patterns — a follow-up for the review/verifier loop (or `/retro`).

## Limitations

- Single task, single run per arm, one model (`deepseek-v4.1-flash`); wall/token deltas are one sample, not statistical claims. Scoring is non-blind (same evaluator knows the arms).
- Reviewer/verifier sessions share the same model family and read-only permissions; they improve fresh-context checking but are not cross-family independent review.
- The prompt is vague but still says "polished and production-ready", which biases both arms toward tests/accessibility.
- DB token totals include all child sessions; parent JSONL omits subagents. The harness currently reads parent JSONL; session token totals in this report were queried from OpenCode SQLite for the run's project directories.
- Baseline had no `.opencode/docs/` (no kit); setup had kit docs/patterns, so part of the process/doc delta is by construction.
- Chromium only; no live screen-reader session was run. Visual nuance beyond screenshots/contrast was judged manually.

## Artifacts

- Harness and tasks: [`eval/run.mjs`](../eval/run.mjs), [`eval/README.md`](../eval/README.md), [`eval/tasks/`](../eval/tasks/).
- This run: `/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-v013.MqxQ0P` (`baseline-r1/`, `setup-r1/`, `summary.json`, raw JSONL, logs, projects).
- Kit version evaluated: 0.13.0.

## Next evaluation steps

1. Repeat with `--runs 2` on this vague prompt and add the explicit Quick Notes prompt to check whether the 6× cost is consistent.
2. Add a seeded bugfix fixture and a legacy-slice refactor fixture to `eval/`; run the existing `refactor-home-checks.md` against the refactoring skill.
3. Compare `core` vs `full` profiles with the same task and verifier policy to find the cheapest configuration that retains the robustness gains.
4. Consider making the verifier report the exact failing scenario and add a lightweight "acceptance criteria" file to the repo per task so the verifier does not depend on the caller describing scope.
