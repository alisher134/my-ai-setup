# Testing

## Commands

- `pnpm run test` — Vitest (jsdom).
- `pnpm run test:coverage` — Vitest with V8 coverage; enforces global thresholds (lines/statements/functions ≥ 80%, branches ≥ 75%).
- `pnpm run e2e` — builds, then runs Playwright against the production preview on `127.0.0.1:4173`.
- `pnpm run validate` — typecheck, lint, format check, Steiger FSD check, tests with coverage, build, bundle budget (CI quality job).
- `pnpm run format` / `pnpm run format:check` — Oxfmt write / verify.
- `pnpm run steiger` — FSD architecture linter (`steiger.config.ts`).
- `pnpm run check:bundle` — gzip budget: JS ≤ 130 kB, CSS ≤ 20 kB.

For user-visible changes, also verify the app in a real browser with the `ui-verification` skill using `.opencode/docs/verification.md` when present (launch/doctor/drive/evidence/cleanup + feature map; refresh it with `/verify-setup`). Check desktop/tablet/mobile, keyboard focus, states, console/network, axe, and a quick Core Web Vitals smoke. Non-trivial changes go through the `reviewer` first and then the independent `verifier` (`/verify`) after fixes.

Confirmed durable lessons live in `.opencode/docs/lessons.md`; run `/retro` after repeated corrections and keep that file current.

## Setup

- `src/test/setup.ts` — jest-dom, RTL cleanup, localStorage clear, MSW lifecycle.
- `src/test/server.ts` — MSW `setupServer()`; handlers are reset after each test, unhandled frames are errors.
- `vite.config.ts` — Vitest + V8 coverage config; `coverage/` is generated and git-ignored.
- `e2e/smoke.spec.ts` — Playwright smoke + axe scan (`@axe-core/playwright`), zero detectable violations expected.

## Layout

- `src/app/routes/App.test.tsx` — app shell renders the home page.
- `src/pages/home/ui/HomePage.test.tsx` — component test with Testing Library (roles/text).
- Add pure-rule tests next to model files, storage/API tests at boundary modules, page integration tests next to pages.

## Rules

- Query by role, label or text; no test ids or implementation-detail assertions.
- Network code is mocked at the boundary with MSW handlers; no real requests.
- Bug fixes start with a failing regression test. Flaky tests are fixed, not retried (Playwright `retries: 0`).
- Before a behavior-preserving refactor, add characterization tests for uncovered behavior and keep them unchanged while moving code.
- One shared test setup file; no test logic in `beforeAll` beyond server lifecycle.
- Coverage thresholds are a floor, not a target: cover behavior and edge cases, do not lower thresholds to get green.
