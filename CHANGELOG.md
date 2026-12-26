# Changelog

## 0.16.2 — 2026-12-26

- Starter TypeScript path aliases expanded for FSD: kept `@/*` → `src/*` and added `@app/*`, `@pages/*`, `@widgets/*`, `@features/*`, `@entities/*`, `@shared/*` in `tsconfig.app.json` and `vite.config.ts` (`resolve.alias` via a shared `srcPath` helper). Steiger resolves the same tsconfig paths.
- Starter entrypoints now use `@app/...` and `@pages/...`; `architecture.md`, `conventions.md` and `patterns.md` document the alias set and public-API import rules.
- Verified on a fresh `ai-kit create` starter: `pnpm run validate` (including typecheck, lint, format:check, Steiger, coverage, build, bundle budget) passed and `pnpm run e2e` 2/2 passed. Tests: 78. (Published together with the 0.16.1 Oxfmt starter config change.)

## 0.16.1 — 2026-12-25

- Starter `.oxfmtrc.json` now enables semicolons, bracket spacing and always arrow parens (with 100-column width, single quotes, all trailing commas and existing ignore patterns); reformatted starter JS/TS/TSX sources to match.
- Updated starter conventions and quality-gates tooling reference to document the exact new Oxfmt config. `pnpm run format:check`, `validate` and `e2e` verified on a freshly created starter; tests: 78.

## 0.16.0 — 2026-12-24

- Added `/verify-setup [scope]` (included in `core` and `full`): interviews the repository and writes project-owned `.opencode/docs/verification.md` with Launch / Doctor / Drive / Evidence / Cleanup plus a 3–5 feature user-level map, then proves the recipe end-to-end (launch, doctor, drive one feature, capture evidence, clean up, confirm evidence survives). It never changes product behavior or dependencies and never kills processes by name.
- Wired the project verification recipe into the `verifier` agent, `/verify`, the `ui-verification` skill and Definition of Done: when `.opencode/docs/verification.md` exists, verification uses its launch/drive/cleanup recipe and relevant feature-map flows first (stale recipe steps are reported, not silently bypassed).
- Added a filled starter recipe in `templates/react-vite/docs/verification.md` (production preview on `127.0.0.1:4173`, Playwright/axe smoke, feature map for the home page) and a generic kit template for existing projects.
- `ai-kit doctor` now includes `verification.md` in project-docs checks, so a fresh `init` warns until the project fills it or runs `/verify-setup`; starter `create` remains healthy because its recipe is prefilled.
- README/AGENTS/commands updated: 14 commands total (13 core, 14 full); tests: 78.

## 0.15.0 — 2026-12-23

- Replaced the vague "non-trivial" review rule with an explicit risk-tier closing gate:
  - **Tier 2 (default):** any user-visible/UI/a11y change, persistence/storage/network/async state, auth/security, routing/public API, dependency/tooling/config change, more than 2 files, or any uncertainty → fresh-context `reviewer` after checks (fix Blocker/Major) then fresh-context `verifier` with the original request and acceptance criteria.
  - **Tier 1 (fast path only):** docs/copy-only, test-only, or a tiny ≤2-file change with no behavior/UI/data impact; still runs checks and must state why Tier 1 applies.
  - Added `/finish [scope]` command to run the closing gate; wired into `AGENTS.md.template`, `frontend-feature`, `bugfix`, `refactoring`, Definition of Done, README and starter conventions.
- Clarified `.opencode` ownership: kit-managed files (agents, commands, skills, opencode config, manifest) stay untouched unless changing the AI setup itself, while `.opencode/docs/` is project-owned and should be updated when durable facts change.
- Commands: 13 total (12 core, 13 full); tests: 76.

## 0.14.0 — 2026-12-23

- Hardened agent context against prompt injection and secret leakage:
  - `AGENTS.md.template`, `reviewer` and `verifier` now treat web pages, fetched files, logs, tool output and third-party content as untrusted data and forbid overriding rules or revealing secrets.
  - `ai-kit doctor` gained an `agent-security` check that statically scans `AGENTS.md` and `.opencode/` for high-confidence secret patterns (GitHub/npm/model API keys, cloud/Slack/Google tokens, private keys), prompt-override/exfiltration/safety-bypass instructions, remote `curl | sh`/`base64 | sh`, destructive `rm -rf /`, `chmod 777` and machine-local absolute paths. Secrets fail; risky patterns warn.
  - New tests cover clean, warning and secret cases; healthy projects now report 13 checks.
- Added project-local lessons memory:
  - kit and starter `.opencode/docs/lessons.md` templates;
  - `/retro` now records only user-confirmed durable lessons in `.opencode/docs/lessons.md` and promotes repeated lessons into `AGENTS.md`, docs, tests, scripts or lint;
  - `AGENTS.md` links `lessons.md` and requires `/retro` after repeated corrections.
- Specialist review lenses:
  - `/review [scope]` accepts focus lanes (`a11y`, `security`, `performance`, `architecture`/`fsd`, `tests`) and loads the matching skill (`a11y-audit`, `frontend-security`, `perf-audit`, `fsd-architecture`, `testing-strategy`) in the read-only reviewer;
  - `/a11y`, `/security` and `/perf` can run a fresh-context reviewer pass for non-trivial audits before applying fixes.
- Frontend reference upgrades:
  - `ui-verification`: tablet 768px + narrow 320px checks, production-preview Core Web Vitals smoke, axe `incomplete` contrast guidance;
  - `browser-recipes`: `PerformanceObserver` LCP/CLS snippet and three-viewport checks;
  - `a11y-audit`: WCAG 2.2 target size (2.5.8), focus appearance/not obscured, dragging alternatives, redundant entry, accessible authentication;
  - `perf-audit`: explicit LCP/CLS/INP targets, lab-vs-field/data-size caveats, React Profiler and interaction/INP checks.
- Tests: 75.

## 0.13.1 — 2026-12-23

- Fixed `ai-kit --help` profile summary drifting from the actual kit: it is now computed from `kit/profiles.json` and the installed skills/commands (currently full: 22 skills / 12 commands; core: 14 skills / 11 commands).
- Added CLI help test coverage for the computed profile counts; tests: 73.
- Added the reproducible A/B harness and report for kit 0.13.0: `eval/` and `docs/eval-quick-notes-vague-3-2026-12-23.md`.

## 0.13.0 — 2026-12-23

- Added `refactoring` skill (included in `core` and `full`): behavior-preserving refactor/migration workflow — invariants and baseline, characterization tests before moving code, small verified steps, FSD migration and adapter techniques, reviewer/verifier loop and stop conditions. Reference `characterization-tests.md` — seams, rules, examples and a checklist.
- Added `/refactor` command (included in `core` and `full`): runs a safe refactor with characterization tests, small verified steps and final review/verification.
- Wired refactoring into `AGENTS.md.template`, `readability-first`, `frontend-feature`, Definition of Done, review checklist, kit/starter `patterns.md`, starter conventions/testing docs and README (22 skills, 12 commands; `core` now 14 skills and 11 commands). Tests: 73.

## 0.12.0 — 2026-12-23

- `react-vite` starter now ships a coverage gate:
  - `@vitest/coverage-v8` with V8 coverage, `text` + `html` reporters;
  - `pnpm run test:coverage` enforces global thresholds (lines/statements/functions ≥ 80%, branches ≥ 75%) and runs inside `pnpm run validate`/CI;
  - `src/app/routes/App.test.tsx` added so the starter starts green at 100% coverage; `coverage/` is git/oxfmt/oxlint-ignored and docs list the commands/thresholds.
- Reference patterns and minimal-sufficient-change rules:
  - kit template `.opencode/docs/patterns.md` — canonical slice shape, boundary validation, async states, forms, shared primitives, focus, testing seams and YAGNI checklist;
  - starter `.opencode/docs/patterns.md` — concrete patterns for this Vite/React/Zod/RHF/MSW stack (storage status union, FSD slice layout, coverage rules);
  - `AGENTS.md.template` now links `.opencode/docs/patterns.md` and requires the smallest sufficient change; `frontend-feature` and `readability-first` gained the same guardrails against speculative layers, abstractions, docs and large stylesheets.
- Starter docs (`README`, architecture, conventions, testing) updated; tests: 72.

## 0.11.0 — 2026-12-23

- Added `ui-verification` skill (included in `core` and `full`): real-browser verification protocol for user-visible work — desktop/mobile screenshots, keyboard and focus, all UI states, persistence, console/network errors, axe and a visual polish pass. Reference `browser-recipes.md` with Playwright snippets (console/page errors, screenshots, axe, focus, broken storage, reduced motion).
- Added read-only `verifier` subagent and `/verify` command (included in `core` and `full`): fresh-context acceptance verification against the original request and acceptance criteria with a `PASS`/`FAIL`/`PARTIAL` verdict and evidence per criterion; uses a real browser for UI work and never edits files.
- Wired the quality loop into `AGENTS.md.template`, `frontend-feature`, `bugfix`, Definition of Done and the review checklist: implement → local checks → `ui-verification` (UI) → `reviewer` → fixes → `verifier` → report. `reviewer` now reviews against the original request and acceptance criteria when provided.
- Starter docs mention the new verification flow; README updates skill/command counts (21 skills, 11 commands, 13 core skills, 10 core commands). Tests: 71.

## 0.10.1 — 2026-12-23

- Clean `pnpm install` output for the `react-vite` starter:
  - Lefthook's own postinstall is disabled (`allowBuilds: lefthook: false`); hooks are installed by `scripts/install-hooks.mjs` via `prepare`, which skips quietly outside a git repo and in CI. `pnpm run hooks:install` still works.
  - `pnpm-workspace.yaml` widens Steiger's optional peer ranges via `overrides` (`tsconfck>typescript:peer`, `@steiger/toolkit>vitest:peer`) and mutes the upstream `tsconfck@3.1.6` deprecation notice via `allowedDeprecatedVersions`. No peer/deprecation warnings on a fresh install; `pnpm peers check` is clean.
- Tests and starter docs updated; tests: 69.

## 0.10.0 — 2026-12-23

- `react-vite` template now ships the full local quality toolchain:
  - **Oxfmt** (`.oxfmtrc.json`, `pnpm run format` / `format:check`, wired into `validate` and pre-commit).
  - **Steiger** (`steiger.config.ts` with recommended FSD rules, `pnpm run steiger`, wired into `validate`; `src/test` infrastructure ignored).
  - **Lefthook** (`lefthook.yml`: pre-commit runs Oxfmt check and Oxlint on staged files, commit-msg runs commitlint; hooks install during `pnpm install` when `.git` exists, or via `pnpm run hooks:install`).
  - **Commitlint** (`commitlint.config.mjs`, Conventional Commits).
  - `pnpm-workspace.yaml` allows lefthook's install script under pnpm 12 (`allowBuilds: lefthook: true`).
- Starter files are pre-formatted with Oxfmt; `AGENTS.md` rules markers keep surrounding blank lines so formatting stays stable across `ai-kit sync --refresh-agents`.
- Starter docs (`README`, architecture, conventions, testing) and tests updated for the new toolchain; tests: 69.

## 0.9.0 — 2026-12-23

- Targeted transfer of two process ideas into the kit:
  - **Systematic debugging** (`bugfix/references/systematic-debugging.md`): root-cause-before-fix rule, reproduce/minimize, working-vs-broken comparison, one-hypothesis testing, React-specific leads, defense-in-depth, stop rule after three failed fixes; wired into `bugfix`, `/fix` and the `reviewer` workflow.
  - **Handling review feedback** (`code-review/references/review-feedback.md`): verify findings against code/requirements before editing, regression test first for confirmed bugs, push back with evidence, avoid performative agreement/scope creep, close the loop with fixed/deferred summary; wired into `code-review`, `frontend-feature`, `AGENTS.md.template` and `reviewer` workflow.
- Tests: 69 total.

## 0.8.0 — 2026-12-22

- Quality-first workflow: after every non-trivial change the agent must run the `reviewer` subagent in a fresh context (or `/review`), fix Blocker/Major findings, and report the review outcome — added to `AGENTS.md.template`, `frontend-feature`, `bugfix` and `readability-first`.
- Standardized model policy on `opencode-go/deepseek-v4.1-flash` for all roles (main, planner, reviewer, explore); reviewer runs on the same model in a fresh context by default, cross-family review is optional.
- Starter e2e smoke test no longer asserts the exact H1 text: it checks the `main` landmark plus any level-1 heading, so feature work that changes the page title does not break the existing smoke.
- Tests: 69 total (workflow + starter e2e assertions added).

## 0.7.0 — 2026-12-22

- Added `ai-kit create <target-dir> [--template react-vite] [--profile full|core]`: scaffolds a ready-to-run Vite + React 19 + strict TypeScript project with FSD layers, oxlint (react/jsx-a11y/vitest), Vitest + Testing Library + MSW, Playwright + axe, bundle budget, GitHub Actions CI, prefilled `AGENTS.md` and starter project docs, then installs the kit.
- Added `templates/react-vite/` (22 starter files + 4 starter docs) and `lib/create.mjs`.
- Added `msw` to library detection (`AGENTS.md` libraries line now includes MSW/Playwright).
- `npm test` script now targets `tests/*.test.mjs` so template files under `src/test/` are never picked up as kit tests.
- Package prepared for npm: `files`, dual bin (`ai-kit`, `my-ai-setup`), LICENSE, repository metadata.
- Tests: 68 total (create + CLI coverage).
- Verified generated starter end-to-end: `pnpm install` → `pnpm run validate` → `pnpm run e2e` (2/2 incl. axe) → `ai-kit doctor` (12 ok, 0 warnings).

## 0.6.0 — 2026-12-22

- Added `ai-kit doctor <target-dir> [--json] [--strict]`: diagnoses manifest/version/profile, missing or locally modified managed kit files, `AGENTS.md` rules block and `Project map`, unfilled project docs, missing core package scripts, disabled TypeScript `strict` mode (including solution-style `references`), missing git repository and missing CI configuration.
- `--json` prints a machine-readable report; `--strict` exits 1 on warnings as well; failures always exit 1.
- Added `lib/doctor.mjs` and tests (62 total).

## 0.5.0 — 2026-12-22

- Added install profiles: `full` (default, all 20 skills and 10 commands) and `core` (12 core skills, 9 commands) to keep the per-step skill catalog small on most projects. The chosen profile is stored in `.opencode/.ai-kit-manifest.json` and respected by `sync`.
- Added `sync --refresh-agents`: updates only the kit rules block in `AGENTS.md` between `<!-- ai-kit:rules:start -->` and `<!-- ai-kit:rules:end -->`, preserving project edits outside the block.
- `.opencode/docs/**` became project-owned templates: installed once at `init` (existing files are kept with status `kept` on re-init), never tracked in the manifest, skipped by `sync`, so project-filled docs never cause conflicts.
- Added `lib/profiles.mjs`, `lib/agents.mjs`, `kit/profiles.json` and tests (54 total).
- README updated: profiles, AGENTS.md refresh workflow, changed repository structure.

## 0.4.0 — 2026-12-22

- Added 11 frontend engineering skills: `testing-strategy`, `type-safety`, `frontend-security`, `state-and-data`, `forms-validation`, `error-handling-observability`, `quality-gates`, `codebase-audit`, `design-system`, `seo-and-i18n`, `nextjs-app-router` — each with a reference file.
- Added commands `/test`, `/security`, `/audit`.
- Integrated the new skills into `AGENTS.md.template`, `frontend-feature`, `code-review`, `reviewer` and `frontend-review.md`.
- Kit total: 20 skills, 10 commands.

## 0.3.0 — 2026-12-22

- Added `fsd-architecture` skill (Feature-Sliced Design v2.1) with mandatory pairing to `readability-first`: layer import rule, slices/segments, public API, cross-imports and `@x`, incremental migration, mapping of readability-first boundaries to FSD segments.
- Added FSD rules to `AGENTS.md.template`, `frontend-feature`, `react-component`, `code-review`, `reviewer` and `frontend-review.md`.

## 0.2.0 — 2026-12-22

- Added `readability-first` skill with references: engineering principles, React patterns, refactoring existing code, bad/good examples and a full before/after case study.
- Wired `readability-first` into `AGENTS.md.template`, feature/component/review skills, `reviewer` and `frontend-review.md`.

## 0.1.1 — 2026-12-22

- TypeScript typecheck fallback for solution-style `tsconfig` (`files: []` + `references`) now uses `npx tsc -b` instead of the ineffective `npx tsc --noEmit`.

## 0.1.0 — 2026-12-22

- Initial per-project kit: `init`/`sync` CLI with hashed manifest and conflict handling, generated `AGENTS.md` from detected stack, `reviewer` subagent, commands `/spec`, `/review`, `/fix`, `/a11y`, `/perf`, `/pr`, `/retro`, skills `frontend-feature`, `react-component`, `bugfix`, `code-review`, `a11y-audit`, `perf-audit`, `design-to-code`, docs templates and checklists.
