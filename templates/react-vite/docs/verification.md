# Project Verification Recipe

Project-owned (not kit-managed). Refresh it with `/verify-setup` when user-facing flows change. The `verifier` subagent, `/verify` and the `ui-verification` skill read this first.

## Launch

- Install once (already done in this repo): `pnpm install && pnpm exec playwright install chromium`.
- Build and start the production preview: `pnpm run build` then `pnpm run preview -- --host 127.0.0.1 --port 4173 --strictPort`.
- Ready signal: `http://127.0.0.1:4173/` returns HTTP 200 and the `main` landmark renders the starter heading.
- Teardown: stop only the preview process you started (or use Playwright's managed `webServer`). `pnpm run e2e` starts and stops its own preview on `127.0.0.1:4173`.

## Doctor

Read-only check before browser work: `curl -fsS http://127.0.0.1:4173/ | grep -q "AI-ready React starter"`. If the port is already busy with another project's preview, do not reuse or kill it blindly; start on another port or report the conflict.

## Drive

- Automated smoke + accessibility: `pnpm run e2e` (builds, then Playwright runs `e2e/smoke.spec.ts` in Chromium).
- Component/page behavior: `pnpm run test` and `pnpm run test:coverage` (Vitest + Testing Library + MSW).
- Exploratory browser check: use Playwright from the project's dependencies with `baseURL` `http://127.0.0.1:4173`; query by roles/labels/text, not CSS positions.

## Evidence

- Exercise the real home route `/` and capture any action plus resulting DOM state; for changes with state, verify reload/persistence and failure paths.
- Record commands and results, viewport sizes checked, console/page errors, failed requests and axe results.
- Temporary scripts, screenshots and traces go in a temp directory outside the repo; list their paths in the report.
- Do not weaken assertions to make a run pass; report environment conflicts explicitly.

## Cleanup

Stop only processes started by this run; never kill by process name. Keep screenshots/traces for the report, remove temporary scripts and scratch files from the repository. Confirm evidence paths still exist after cleanup.

## Feature map

### Starter home page

- **Sub-features:** renders the `main` landmark, the H1 "AI-ready React starter", lead copy and the "Included checks" list.
- **How to get to it (user POV):** open `/`.
- **Driving it with Playwright:** `page.goto('/')`; `expect(page.getByRole('main')).toBeVisible()`; `expect(page.getByRole('heading', { level: 1 })).toBeVisible()`; run `new AxeBuilder({ page }).analyze()` and expect zero violations.
- **Expected observable end state:** heading and all six included-check items are visible, no console/page errors or failed requests, and axe reports no automatically detectable violations at desktop and mobile widths.
- **Gotchas:** `pnpm run e2e` builds first and binds `127.0.0.1:4173` with `--strictPort`; stop a preview you started yourself before running it. The default Playwright config uses Chromium only.
