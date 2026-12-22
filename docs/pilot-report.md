# Pilot Report — AI Coding Setup on `test`

Date: 2026-12-22
Project: `/Users/alisher134/Desktop/test` (Vite 8 + React 19 + TypeScript 7, pnpm 12)
Kit: `my-ai-setup` v0.5.0 (`full` profile)

## Goal

Verify the setup on a real feature instead of Hello World: build a small task board using the kit skills and gates, measure the result, find gaps in both the kit and the project, and fix them.

## What was built

FSD-structured task board ("Доска задач"):

```text
src/
├── app/          entrypoint/main.tsx, routes/App.tsx, styles/index.css (tokens)
├── pages/tasks/  TasksPage, TaskFilters, TaskList, useTaskFilters
├── features/add-task/  AddTaskForm, addTaskSchema (Zod)
├── entities/task/      task types/rules/labels, taskStorage (Zod), useTasks, TaskItem
├── shared/       lib/createId, ui/text-field
└── test/         Vitest setup + MSW server
```

Feature set: add a task (title + priority, trimmed, validated), change status, filter by status, counters (total/done), delete, `localStorage` persistence validated at the boundary, visible storage-failure warning, accessible errors/labels/focus, design tokens in CSS variables.

## Gates added to the project

- `pnpm run typecheck` (`tsc -b`), `pnpm run lint` (oxlint with `react`, `typescript`, `oxc`, `jsx-a11y`, `vitest` plugins), `pnpm run test`, `pnpm run build`, aggregate `pnpm run validate`.
- Strict TypeScript: `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` in app and node tsconfigs.
- CI workflow `.github/workflows/ci.yml`: pnpm + Node from `.nvmrc` + `pnpm install --frozen-lockfile` + `pnpm run validate`.
- `packageManager` pinned, `.nvmrc` added.
- Dependencies added: `zod`, `react-hook-form`, `@hookform/resolvers`, test stack (`vitest`, `jsdom`, Testing Library, MSW).

## Final metrics

| Metric | Value |
| --- | --- |
| Source files / LOC (without tests) | 464 LOC |
| Test files / LOC / test cases | 5 files · 282 LOC · 20 tests |
| `pnpm run validate` (typecheck + lint + test + build) | ~1.6 s, all green |
| Lint warnings | 0 |
| Bundle | JS 342.67 kB (106.48 kB gzip), CSS 3.99 kB |
| Git history in `test` | 3 commits: feature, kit manifest sync, audit fixes |
| Approx. agent time for feature + tests + gates + audit fixes | ~10 minutes |

## Findings from the pilot and fixes

### Kit (`my-ai-setup`) — fixed

1. **Filled project docs conflicted on `sync`.** `.opencode/docs/**` were tracked like managed kit files, so editing `architecture.md`/`conventions.md` made `sync` exit 1. Now docs are project-owned templates: installed once at `init`, kept on re-init, never tracked in the manifest, skipped by `sync`. Manifest for `test` dropped from 56 to 49 tracked files; `sync` is clean.
2. **AGENTS rules updates were manual.** Added `ai-kit sync --refresh-agents` with a marked rules block; `Project map` and project notes outside the block are preserved.
3. **Skill catalog was always all 20 skills.** Added `--profile core` (12 skills, 9 commands) / `--profile full` (default, 20/10), stored in the manifest and respected by `sync`.
4. Tests for the kit grew from 44 to **54**, all green; changelog and README updated.

### Project (`test`) — found by gates and live audit, fixed

1. **oxlint caught real issues:** untyped `vi.fn()` (`vitest/require-mock-type-parameters`) and `role="group"` on a `div` (`jsx-a11y/prefer-tag-over-role`) → typed mocks and `<fieldset>/<legend>`.
2. **Test ambiguity:** `getByText('Высокий')` matched both the badge and a `<select>` option → scoped with `within(listItem)`.
3. **Live OpenCode audit (`codebase-audit` skill, plan agent) found:**
   - `strict` was missing in both tsconfigs (Vite template default) → enabled `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride`; typecheck passes.
   - `saveTasks` failure was silent → `storageError` state, visible `role="alert"` warning, tasks stay usable in memory, test added.
   - Focus lost after deleting a task, counters not announced → focus moves to the page heading (`tabIndex={-1}`), stats use `aria-live="polite"`, empty state uses `<output>`; tests added.
4. Moving persistence from `useEffect` to the event commit path removed the `react(set-state-in-effect)` warning; final lint is clean.

## Verification evidence

- `test`: `pnpm install --frozen-lockfile` OK; `pnpm run validate` → typecheck ✅, oxlint ✅ 0 warnings, Vitest **20/20**, build ✅.
- `my-ai-setup`: `npm test` → **54/54**.
- Kit sync on `test`: `49 unchanged, 0 conflicts`; `--refresh-agents` → `AGENTS.md rules block unchanged`.
- Live OpenCode: loaded `codebase-audit` and returned concrete findings with `file:line` that were then fixed.

## Follow-up gates: E2E, axe and bundle budget

After the first pilot pass, the remaining quality gaps were closed in `test`:

- **Playwright E2E** (`@playwright/test` 1.66.1): `e2e/task-board.spec.ts` with 3 tests — add/move/filter/persist/delete flow, accessible validation error, and axe scan of the populated screen (`@axe-core/playwright` 4.14.1) expecting zero violations. Config runs against the production preview on `127.0.0.1:4173`, retries 0, trace retained on failure.
- **Bundle budget** (`scripts/check-bundle-size.mjs`): gzip limits JS ≤ 130 kB, CSS ≤ 20 kB; wired into `pnpm run validate`. Current: JS **102.98 kB gzip** (script measure; Vite reports 106.48 kB raw-gzip), CSS 1.17 kB — pass.
- **CI** got a second `e2e` job: installs Chromium and runs `pnpm run e2e`, uploading `playwright-report/` on failure.
- **Gates found during setup (all fixed):** Vitest initially picked up Playwright specs and failed to import `@playwright/test` → restricted `test.include` to `src/**/*.test.{ts,tsx}`; `pnpm run preview -- --host …` passed an extra `--` and preview bound the wrong port → switched webServer to `pnpm exec vite preview --host 127.0.0.1 --port 4173 --strictPort`; Playwright `getByText` matched hidden labels and `<option>` text → scoped/exact locators.

Final verification for this step: `pnpm run validate` ✅ (20/20 unit/component tests, 0 lint warnings, bundle budget pass), `pnpm run e2e` ✅ **3/3** (including axe, zero violations), `test` git tree clean.

## Follow-up: `ai-kit doctor` (kit 0.6.0)

Added `ai-kit doctor <target> [--json] [--strict]` to diagnose the setup itself: manifest/version/profile, missing or locally modified managed kit files, `AGENTS.md` rules block and `Project map`, unfilled project docs, missing core scripts, disabled TS `strict` (including solution-style tsconfigs), git repo and CI config.

- On `test`: **12 ok, 0 warnings, 0 failures** after syncing the manifest to `0.6.0`.
- On a fresh `init --profile core` demo: **6 ok, 6 warnings** (placeholder map, template docs, missing scripts/tsconfig/git/CI); `--strict` exits 1.
- Covered by unit + CLI tests: 62/62 in `my-ai-setup`.

## Follow-up: starter template and `ai-kit create` (kit 0.7.0)

- Added `templates/react-vite/` (22 starter files + 4 starter docs) and `ai-kit create <dir> [--template react-vite] [--profile full|core]`.
- `create` copies the template, installs the kit, generates `AGENTS.md` with prefilled stack + `Project map`, and writes starter project docs so `doctor` is green (after `git init`).
- Verified the npm tarball locally (`npm pack` → install in temp dir): both bins (`ai-kit`, `my-ai-setup`) work; the template's `gitignore` is renamed to `.gitignore` on create because npm excludes files literally named `.gitignore` from packages. `npm pack --dry-run`: 97 files, ~153 kB tarball.
- Generated starter verification: `pnpm install` → `pnpm run validate` (1 unit test, 0 lint warnings, bundle JS 66.24 kB gzip / budget 130) → `pnpm run e2e` 2/2 (incl. axe, 0 violations) → `ai-kit doctor` **12 ok, 0 warnings, 0 failures**.

## Limitations / next steps

- CI workflow is validated locally via the same `validate` and `e2e` commands; it has not run on GitHub (no remote yet).
- Visual regression screenshots and a Lighthouse CI run are not configured yet; no dark theme; acceptable for the pilot size.
- Bundle has a budget now; consider route-level code splitting before adding heavier libraries.
- `localStorage` data is per-browser; the ADR records how to replace `entities/task/api` with a backend later.
- Next pilot idea: take a real freelance/team feature and compare before/after metrics over 2–3 tasks using the same report format.
