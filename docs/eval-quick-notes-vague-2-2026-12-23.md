# A/B Experiment 3 — Vague Prompt with Quality-First Setup 0.8.0

Date: 2026-12-23
Model: `opencode-go/deepseek-v4.1-flash` for all roles (main + reviewer subagents)
Starter: `react-vite` 0.8.0 (fixed smoke: checks `main` + any `h1`, not exact heading text)
Prompt: same vague Quick Notes prompt as experiment 2 ("…polished and production-ready").
Run: `opencode --standalone run --agent build --auto -m opencode-go/deepseek-v4.1-flash --format json` with isolated `XDG_CONFIG_HOME`.

## Changes in kit 0.8.0 tested here

- Independent `reviewer` subagent is now a **mandatory** step after any non-trivial change (AGENTS rules block, `frontend-feature`, `bugfix`, `readability-first`): run in fresh context, fix Blocker/Major findings, report review outcome.
- Model policy standardized on `opencode-go/deepseek-v4.1-flash` for every role (main, planner, reviewer, explore).
- Starter e2e smoke no longer depends on the exact H1 text.

## Result

The agent loaded **10 skills** (`readability-first`, `fsd-architecture`, `frontend-feature`, `state-and-data`, `forms-validation`, `testing-strategy`, `type-safety`, `react-component`, `design-system`, `a11y-audit`) and ran the reviewer **twice**:

1. `Review Quick Notes feature` — found real Major issues: invalid/unreadable stored notes being overwritten on next action, focus loss when a filter hides a toggled note, undo bar accessibility/order edge cases.
2. After fixes + regression tests + visual checks (desktop/mobile screenshots), `Verify Quick Notes review fixes` — fresh read-only verification review.

Final state: **61 tests passing** (was 49 before review fixes), **4 Playwright tests** passing including two axe scans (empty + populated with notes/validation/undo), `pnpm run validate` green with 0 lint warnings, bundle JS **104.90 kB gzip** (budget 130), `AGENTS.md` Project map and README updated, e2e notes flow added (`e2e/notes.spec.ts`).

## Metrics comparison (same model, same prompt)

| Metric | Vague baseline (no kit) | Vague setup 0.7.0 (1 reviewer) | Vague setup 0.8.0 (mandatory reviewer ×2) |
| --- | --- | --- | --- |
| Wall time | 600 s | 1040 s | **2107 s (~35 min)** |
| Steps | 38 | 72 | 78 |
| Tool calls | 80 | 168 | 174 (`read` 36, `shell` 49, `skill` 10, `write` 49, `edit` 39) |
| Reviewer subagent runs | 0 | 1 | **2** (review + fix verification) |
| Skills loaded | 1 (`unslop` global) | 6 | **10** |
| Parent tokens (in+out+reasoning) | 127,701 | 269,688 | **325,963** (+ uncounted reviewer tokens) |
| Tests / files | 17 / 2 | 45 / 8 | **61 / 8** |
| Test LOC | 317 | 658 | **1077** |
| Non-test LOC | 861 | 948 | 1032 |
| Bundle JS gzip | 69.67 kB | 104.72 kB | 104.90 kB |
| `pnpm run validate` | ✅ | ✅ | ✅ (0 warnings) |
| Playwright + axe | ✅ 3/3 | ✅ 2/2 | ✅ **4/4** (incl. 2 axe scans) |
| Existing smoke regression | none | none | none (fixed starter smoke works) |

## Quality assessment

- The mandatory reviewer produced **concrete quality value**: it surfaced real data-loss and accessibility/focus bugs in the first-pass implementation that all local tests had missed; fixes added regression coverage (49 → 61 tests) and a second fresh review confirmed them.
- The final implementation is stricter on data safety (versioned storage + salvage of invalid entries), focus management, and persistent/timed undo accessibility; e2e now covers the real user flow and accessibility on populated states.
- Architecture stayed clean: `entities/note` (model + Zod + rules + storage adapter), `pages/home` (state/form model, config, UI + tests), `shared/ui` primitives (`Button`, `TextField`, `SelectField`), updated `AGENTS.md` Project map; 0 casts/suppressions (only the word "any" in a test title matched the grep).
- Costs are high but accepted by policy: 35 min, ~326k parent tokens (+ reviewer sessions uncounted), +50% bundle vs baseline; under the user's "result over tokens" preference this is the recommended mode.
- Reviewer-on-same-model limitation remains: fresh context catches mistakes, but it is not cross-family independence; a second model could still add value later.

## Artifacts

`/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/tmp.gx3VLGPcQK/ai-kit-eval-vague-2` (`setup/`, `setup.jsonl`, `setup.validate.log`, `setup.e2e.log`, `task.txt`).
Related reports: `docs/eval-quick-notes-2026-12-22.md` (explicit prompt), `docs/eval-quick-notes-vague-2026-12-22.md` (vague prompt).
