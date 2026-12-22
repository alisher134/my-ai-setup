# A/B Experiment 2 — Vague Prompt (Quick Notes)

Date: 2026-12-22
Model: `opencode-go/deepseek-v4.1-flash` (same as experiment 1)
Mode: `opencode --standalone run --agent build --auto --format json`
Isolation: separate `XDG_CONFIG_HOME` per run, same starter source, deps installed, initial git commit.

**Caveat:** OpenCode's compatibility path also exposes user skills from `~/.agents/skills`; the baseline run actually loaded the global `unslop` skill (design polish). The setup run loaded only the 6 project kit skills (`readability-first`, `fsd-architecture`, `state-and-data`, `forms-validation`, `type-safety`, `testing-strategy`) and did not load `unslop`. So "baseline" here means "no project kit", not "no skills at all".

## Prompt (identical for both arms)

> Implement a Quick Notes feature in this React starter app.
>
> Users should be able to add notes with a title and a priority (low, medium, high), see their notes in a list, mark notes as done, delete notes, and filter notes by status (all, active, done). Notes should be saved between visits.
>
> Make it feel polished and production-ready. Do not ask questions; make reasonable decisions and finish the task.

## Metrics

| Metric | Vague baseline (no kit) | Vague setup (with kit) | Delta |
| --- | --- | --- | --- |
| Wall time | 600.2 s | 1040.4 s | +73% |
| Model steps | 38 | 72 | +89% |
| Tool calls | 80 (`read` 20, `shell` 20, `write` 15, `edit` 24, `skill` 1) | 168 (`read` 28, `shell` 46, `write` 50, `edit` 37, `skill` 6, `subagent` 1) | +110% |
| Skills loaded | 1 (`unslop` global) | 6 project skills | — |
| Input tokens | 48,035 | 144,782 | +201% |
| Output tokens | 30,172 | 41,823 | +39% |
| Reasoning tokens | 49,494 | 83,083 | +68% |
| Total parent tokens | 127,701 | 269,688 | +111% |
| Subagent cost | none | `subagent` reviewer: ~131 s wait + ~134 s post-review edits; its tokens are not in parent JSONL | uncounted |
| Test files / tests | 2 / 17 | 8 / 45 | 4× files, 2.6× tests |
| Test LOC | 317 | 658 | +108% |
| Non-test LOC | 861 | 948 | +10% |
| New files | 8 | 36 (incl. shared UI, CSS, docs, ADR) | +28 |
| Bundle JS gzip (check:bundle) | 69.67 kB | 104.72 kB | +50% |
| `pnpm run validate` | ✅ (17 tests, 0 warnings) | ✅ (45 tests, 0 warnings) | — |
| Playwright + axe | ✅ 3/3 (incl. axe) | ✅ 2/2 (incl. axe) | — |
| `any` / casts / suppressions | 0 / 1 cast / 0 | 0 / 0 / 0 | — |
| Docs / process | README + e2e updated | AGENTS, architecture/design-system/testing docs, ADR 0001, README + e2e updated | — |

## What each implementation built

**Vague baseline** (`src/pages/home/model/*` + `ui/*`, ~1178 LOC total): full Quick Notes feature with hand-written validation (no Zod/RHF), storage parsing in `notes.ts`, undo-delete (6 s), cross-tab sync via `storage` event, friendly timestamp formatting via `Intl`, icon set + favicon, polished CSS/HTML, expanded Playwright suite (3 tests, including axe). 17 tests covering model and page flows. One `as readonly string[]` cast.

**Vague setup** (`entities/note` + `features/quick-notes` + `shared/ui/{Button,TextField}`, ~1606 LOC total): strict FSD slices with public APIs, Zod schemas for form and storage, typed persistence statuses (`ok`/`unavailable`/`corrupt`/`save-failed`) with a dismissible notice, counts + filter bar, focus-management helper and tests (delete + toggle-in-filter), date/copy helpers, shared Button/TextField primitives with CSS, 45 tests in 8 files, e2e updated to the new page (flow + axe), self-invoked reviewer subagent, architecture/design-system/testing docs + ADR updated. 419 lines of feature CSS.

## Quality rubric (1–10, single-run judgment)

| Criterion | Vague baseline | Vague setup | Notes |
| --- | --- | --- | --- |
| Functional requirements | 10 | 10 | Both exceed the prompt; baseline adds undo + cross-tab sync + timestamps; setup adds persistence notices + counts + shared UI primitives |
| Architecture & boundaries | 8.5 | 9.5 | Setup: strict FSD entities/feature/shared with `api`/`model`/`lib`/`config`/`ui`, public APIs, ADR. Baseline: page-local `model`/`ui`, mixes storage parsing + date formatting + rules in one `notes.ts` (181 LOC) |
| Readability & naming | 9 | 9 | Both clear. Setup files are smaller and single-purpose, but 36 new files for a small feature adds navigation/overhead; baseline larger files but cohesive |
| Type safety | 9 | 10 | Baseline hand-written type guards + one `as` cast; setup Zod + inferred types, zero casts/suppressions |
| Accessibility | 9 | 9.5 | Both axe-clean; setup adds tested focus logic for toggle/delete in filtered views and shared form primitives; baseline uses undo banner and semantic controls |
| Tests | 8.5 | 9.5 | Setup 45 tests across 8 files, incl. lib helpers, storage statuses, shared UI; baseline 17 tests in 2 files but 3 e2e scenarios (undo, cross-tab expectations not e2e) |
| Regression safety | 10 | 10 | Both updated and passed their e2e smoke + axe (baseline 3/3, setup 2/2) |
| Efficiency (time/tokens/bundle) | 9.5 | 5.5 | Setup +73% time, +111% parent tokens (plus uncounted reviewer tokens), +50% bundle; baseline leaner and faster |
| Process & docs | n/a | 9.5 | Setup used 6 skills, updated AGENTS + docs + ADR, self-reviewed via subagent; global `unslop` helped baseline's visual polish |

## Verdict

- On a vague prompt, the setup's **behavioral difference becomes clearly visible**: it produced 2.6× more tests, strict FSD boundaries, explicit persistence-failure handling, shared UI primitives, updated project docs/ADR, and a self-review pass (reviewer subagent) — none of which the prompt asked for. That is the intended "quality practices emerge from skills" effect.
- The baseline still delivered a **complete, polished, accessible feature** (driven partly by starter README, strict lint/test gates, and the global `unslop` skill) and was **substantially cheaper** (1.7× faster, ~2× tokens, half the bundle delta).
- Cost of the setup on this run: **~17 min**, **~270k parent tokens** (+ uncounted reviewer tokens), 72 steps, 168 tool calls; the self-review subagent alone took ~4.5 min of wall time. This is a real budget/limit consideration on OpenCode Go.
- Combined with experiment 1 (explicit prompt): when the prompt already lists quality checks, setup's advantage shrinks (baseline 50 tests vs setup 37; setup still better on architecture/types/regression except e2e); when the prompt is vague, setup's quality uplift is larger but so is the cost.

## Limitations

- One task, one model, one run per arm; non-blind scoring.
- Global `~/.agents/skills/unslop` leaked into the baseline (it used it); cannot be disabled via `XDG_CONFIG_HOME` alone.
- Reviewer subagent tokens are not included in the parent JSONL; setup cost is undercounted.
- Different extra features (undo vs persistence notices) make LOC/bundle comparison approximate.
- Prompt wording still said "polished and production-ready", which itself nudges toward tests/a11y.

## Artifacts

`/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/tmp.2zfQ6Ccs6G/ai-kit-eval-vague` (logs, both projects, task prompt; may be cleaned by OS).
