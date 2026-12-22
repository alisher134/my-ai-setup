# A/B Experiment — Quick Notes on the React Starter

Date: 2026-12-22
Model: `opencode-go/deepseek-v4.1-flash` (same for both runs)
Mode: `opencode --standalone run --agent build --auto --format json`
Isolation: separate `XDG_CONFIG_HOME` for each run (`--standalone`), so global plugins (`superpowers`) and global MCP (`pencil`) were **not** available to either run. Only project-level kit files differed.

## Setup

Both projects started from the same `react-vite` starter source (22 files) and had dependencies installed + an initial git commit.

- **baseline**: starter files only (no `.opencode/`, no `AGENTS.md`).
- **setup**: created with `ai-kit create notes-setup --profile full` (same starter + `.opencode/` kit 56 files + `AGENTS.md` + prefilled docs).

Identical prompt for both (requirements summary): implement "Quick Notes" — add note (title 1–80 chars trimmed, priority low/medium/high), newest-first list showing title/priority/done state, toggle done, delete, filter all/active/done, validated `localStorage` persistence that discards corrupt data safely, distinct empty states, semantic/accessible markup with announced errors and focus management after delete, behavior-focused Vitest/Testing Library tests, keep modules separated/readable, run `pnpm run validate`, do not run e2e, do not change tooling config, do not ask questions.

## Results

| Metric | Baseline (no kit) | Setup (with kit) | Delta |
| --- | --- | --- | --- |
| Wall time | 300.0 s | 366.1 s | +22% |
| Model steps | 16 | 12 | −25% |
| Tool calls | 32 (`shell` 11, `write` 16, `edit` 5) | 54 (`read` 17, `shell` 9, `write` 19, `edit` 3, `skill` 6) | +69% |
| Skills loaded | 0 (none available) | 6: `fsd-architecture`, `readability-first`, `forms-validation`, `state-and-data`, `testing-strategy`, `type-safety` | — |
| Input tokens | 28,230 | 52,046 | +84% |
| Output tokens | 17,447 | 13,782 | −21% |
| Reasoning tokens | 28,165 | 42,212 | +50% |
| Input+output+reasoning | 73,842 | 108,040 | +46% |
| Cache read tokens | 589,824 | 666,112 | +13% |
| New files vs starter | 12 | 16 | +4 |
| Source LOC (non-test) | 618 | 651 | +5% |
| Test LOC / test cases | 602 LOC / 50 tests | 539 LOC / 37 tests | −20% / −26% |
| Bundle JS gzip (check:bundle) | 89.49 kB | 104.04 kB | +16% |
| Bundle JS gzip (Vite report) | 92.57 kB | 107.61 kB | +16% |
| `pnpm run validate` | ✅ pass (4 files / 50 tests, 0 warnings) | ✅ pass (4 files / 37 tests, 0 warnings) | — |
| Existing Playwright smoke + axe | ✅ 2/2 (axe 0 violations) | ⚠️ axe ✅, heading smoke ❌ | regression |
| `any` / type casts / suppressions | 0 / 1 `as Priority` / 0 | 0 / 0 / 0 | — |
| AGENTS/docs updated | n/a (no kit) | AGENTS.md Project map updated (3+/1−); `.opencode/docs/*` not updated | — |

Both used the existing starter stack (strict TS, oxlint incl. jsx-a11y/vitest rules, Vitest/RTL/MSW, Playwright config).

## Quality rubric (1–10, single-run expert judgment)

| Criterion | Baseline | Setup | Notes |
| --- | --- | --- | --- |
| Functional requirements | 10 | 10 | Both implement add/toggle/delete/filter/persistence/empty states/corrupt-data recovery |
| Architecture & boundaries | 8.5 | 9.5 | Setup: `entities/note` + `features/quick-notes` (`api`/`model`/`ui`) + public APIs. Baseline: one feature slice with `model`/`ui` (storage inside `model`, no entity split) — clean but less strict FSD |
| Readability & naming | 9 | 9 | Baseline: very readable, slightly larger files (QuickNotes 132, NoteForm 110 LOC). Setup: smaller components but more files/indirection |
| Type safety | 9 | 10 | Baseline has one `event.target.value as Priority` cast; setup uses typed Zod schema + RHF, zero casts. Setup duplicates title rules in form schema + storage schema instead of entity domain; baseline puts `validateTitle` in domain model and reuses it |
| Accessibility & focus | 9.5 | 9.5 | Both: labels, fieldsets/radios, `role="alert"`, `aria-invalid/describedby`, focus after delete, visible focus, axe-clean. Setup also handles focus when toggling removes the last visible note in a filter; baseline returns focus to the title input when list becomes empty |
| Tests | 9.5 | 9 | Baseline 50 tests incl. storage invalid-shape matrix, unreadable/unwritable storage, removal-failure, max-length edges, focus flows. Setup 37 tests: covers all requested areas, unique-id storage, monotonic createdAt, keyboard submit, toggle-removal focus; misses a couple of boundary/failure cases and does not test domain-level invalid title |
| Regression safety (existing tests) | 10 | 6 | Setup changed the h1 from "AI-ready React starter" to "Quick Notes" and broke the existing e2e heading smoke (it did not run e2e because the prompt said not to). Baseline kept the h1 and e2e stayed green (axe passed for both) |
| Efficiency (time/tokens/bundle) | 9.5 | 7 | Setup +22% time, +46% tokens, +16% bundle JS gzip (RHF/Zod form stack); baseline is leaner |
| Process & docs | n/a | 9 | Setup loaded 6 relevant skills and updated `AGENTS.md` Project map; starter `.opencode/docs/architecture.md` was not updated after adding new layers (minor) |

## Verdict

- **Quality outcome is close to parity.** Both implementations meet the task and pass all local gates with zero lint warnings and clean axe scans.
- **Setup's measurable advantages** are architectural (strict FSD entities/features + public APIs), type safety (zero casts, schema-driven form) and process adherence (6 skills loaded, AGENTS Project map updated; handled focus loss on filter toggle).
- **Baseline's measurable advantages** are efficiency (≈1.2× faster, ≈32% fewer tokens, smaller bundle), test breadth (50 vs 37 tests), a more DRY domain validation rule, and not breaking the existing e2e smoke.
- **Setup did not deliver a multiple-x quality/speed improvement** on this task. The shared starter + explicit prompt + automated gates already produced a strong baseline.
- **Skill overhead is real:** the skill catalog + loaded skill bodies roughly doubled input tokens on a small feature; value is more likely on larger/ambiguous tasks or weaker starting points, which needs separate measurement.
- **Caveats:** single task, single model, single run; rubric scored non-blind by the same agent; prompt itself listed quality requirements (reduces the delta a setup might provide on vague requests); baseline still had the starter README and strict gates; e2e was intentionally forbidden in the prompt, yet the regression it would have caught is still a real outcome.

## Artifacts

Temporary experiment directory (logs + both projects + original prompt): `/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/tmp.PFnxIoCXts/ai-kit-eval` (may be cleaned by the OS).
Key files: `task.txt`, `baseline.jsonl`, `setup.jsonl`, `baseline.validate.log`, `setup.validate.log`, `setup.e2e.log`.

## Next experiments

1. Repeat with a vaguer prompt (no a11y/test/architecture checklist) to measure whether skills make requirements emerge.
2. Test `--profile core` vs `full` to reduce catalog overhead.
3. Run 3 tasks with 2 models (top + flash) and a blind judge for statistical signal.
4. Fix starter e2e smoke to assert a stable landmark instead of exact heading text, or ensure agents run e2e when it exists.
