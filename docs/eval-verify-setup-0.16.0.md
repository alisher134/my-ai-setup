# `/verify-setup` — проект-специфичный рецепт проверки приложения (0.16.0)

Date: 2026-12-24
Kit: `my-ai-setup@0.16.0` (release commit follows this report)
Model: `opencode-go/deepseek-v4.1-flash` for all agent runs
Harness: [`eval/run.mjs`](../eval/run.mjs) with project slash-command expansion, `project` arm and `--source`

## What changed

- Added `/verify-setup [scope]` (in `core` and `full`): interviews the repo, writes project-owned `.opencode/docs/verification.md` with `Launch` / `Doctor` / `Drive` / `Evidence` / `Cleanup` and a 3–5 feature user map, then proves the recipe once end to end (launch, doctor, drive one feature, capture evidence, cleanup, confirm evidence survives).
- Added explicit portability rules: prefer repo scripts/env vars and generic browser discovery; avoid hard-coded absolute user/machine paths; optional machine prerequisites go into gotchas. Requires cleanup only for processes the run started (never kill by process name) and keeps evidence outside the repo.
- Wired the recipe into `verifier`, `/verify`, `ui-verification` and Definition of Done: when `.opencode/docs/verification.md` exists, verification uses its recipe and relevant feature-map flows first, and reports stale recipe steps instead of silently bypassing them.
- Added a filled starter recipe in `templates/react-vite/docs/verification.md` (preview on `127.0.0.1:4173`, Playwright/axe, home-page feature map) and a generic kit template for existing projects.
- `ai-kit doctor` now includes `verification.md` in project-docs checks; tests: **78/78**.

## Live proof on the Next.js App Router pilot (no e2e/validate scripts)

The minimal Next.js 16.5.3 App Router project had been synced to 0.16.0 and committed, then cloned and run with `eval/tasks/verify-setup-nextjs.md`:

```
/verify-setup primary home page and SEO routes (/, /robots.txt, /sitemap.xml)
```

The harness expanded the project-local command file (replacing `$ARGUMENTS`), so the model received the real `verify-setup.md` instructions.

### Run 1 — before portability guidance

- Root: `.../verify-setup-nextjs`; **265.2 s**, parent tokens **79,904**, all sessions **79,916**; 1 new file `.opencode/docs/verification.md`; `command=/verify-setup`.
- Agent built the app, started `next start` on `127.0.0.1:4317`, ran a doctor check, drove `/` with curl and installed Playwright headless Chromium, captured desktop/mobile screenshots, reported `/robots.txt`/`/sitemap.xml` as 404 missing routes and missing `<title>` meta as gaps, stopped its own PID and retained evidence outside the repo.
- Finding: the generated recipe contained macOS-specific fallback paths (`$HOME/Library/Caches/ms-playwright`, `/Applications/Google Chrome.app/...`) and machine-specific evidence wording — not portable for a shared repo.

### Run 2 — final command with portability + `ui-verification` guidance

- Root: `.../verify-setup-nextjs-v2`; **151.5 s**, parent tokens **44,058**, all sessions **44,071**; 1 new file `.opencode/docs/verification.md`; `command=/verify-setup`; 0 product/tooling/dependency changes; 0 cache anomalies.
- Generated recipe (`288` lines) has **no absolute machine paths**; uses `EVIDENCE_DIR`/`TMPDIR`/`HOST`/`PORT` defaults, `mktemp`, `CHROME_PATH`/`PW_CHANNEL` discovery, and an optional temp-only Playwright-core install under `$EVIDENCE_DIR` (never repo dependencies).
- Proof actually executed from the recipe:
  - `pnpm run typecheck`, `lint`, `test` (stub), `build` passed; build route table `○ /`.
  - Launched the production server via the direct Next binary on `127.0.0.1:3107`; doctor verified PID/cwd, port ownership, Next version, build ID in served HTML, and home content.
  - curl `/` → `200`, expected heading/paragraph/lang/build ID; optional Chromium render at 1280/768/375/320 with no overflow; screenshots at 1280 and 375; reload/fresh tab consistent; no page errors.
  - Recorded real defects instead of weakening expectations: axe `document-title` (serious, missing `<title>`), missing meta description, `/favicon.ico` 404 console error, and `/robots.txt` + `/sitemap.xml` returning 404 `text/html` (not implemented — not counted as passes).
  - Cleanup stopped only the recorded PID, confirmed the port free, removed scratch tooling, and left evidence files outside the repo.
- Harness post-checks: `validate=false`, `e2e=false`, `tests=null` because this fixture has no `validate`/`e2e` scripts or real test runner (known fixture limitation, not a recipe failure).

## Starter smoke

`node bin/ai-kit.mjs create <tmp>` produced 14 commands including `verify-setup.md` and a filled `.opencode/docs/verification.md` (preview on `127.0.0.1:4173`, `pnpm run e2e`, starter home-page feature map). `ai-kit doctor` on the temp starter: **12 ok, 1 warning** (no git repository in the temp dir; project-docs ok because the starter recipe is prefilled). `node bin/ai-kit.mjs --help` reports full 22 skills / 14 commands and core 14 skills / 13 commands.

## Limits

- Live proof was on a minimal Next.js App Router app; the command's CLI/TUI/mobile/desktop branches are specified but not exercised here.
- The optional browser harness needs a Chromium-based browser and network (or cached `playwright-core`) for temporary tooling; the curl path works without either and the recipe requires saying what could not be verified.
- `verify-setup` is a docs/verification recipe task (Tier 1) and does not run reviewer/verifier; actual product changes remain under the 0.15.0 closing gate.
- The tooling paths in the recipe (`lsof`, `mktemp`, POSIX shell) are Unix-oriented; Windows-specific launch recipes were not tested.

## Artifacts

Root: `/private/var/folders/by/l3c6qg9x7gx3vtnd8hyqvxmm0000gn/T/opencode/ai-kit-eval-ext.8pMtsZ`

- `verify-setup-nextjs/` (run 1), `verify-setup-nextjs-v2/` (run 2), `starter-0.16-smoke/`, `starter-create.log`
- `eval/tasks/verify-setup-nextjs.md`, `eval/README.md`
