# Conventions

## TypeScript

- `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` are enabled in app and node tsconfigs; `pnpm run typecheck` runs `tsc -b`.
- No `any`, unsafe casts or non-null assertions. Validate external data with Zod at boundaries; use `import type` for types.

## Files and naming

- Components: `PascalCase.tsx`, named export matching the file name.
- Hooks: `useSomething.ts` with an explicit `UseSomethingResult` interface.
- Pure rules: `somethingRules.ts`, functions named by intent.
- Constants/labels: `config/` segment; tests colocated as `*.test.ts(x)`.
- FSD: imports only to lower layers; use the layer aliases — `@app/*`, `@pages/*`, `@widgets/*`, `@features/*`, `@entities/*`, `@shared/*` (and `@/*` for `src/*`) — configured in `tsconfig.app.json` and `vite.config.ts`. Import other slices via their public API (`@pages/home`, `@shared/ui/text-field`), keep intra-slice imports relative; explicit named exports in slice-root `index.ts`, no `export *` and no logic in barrels.

## Formatting

- Oxfmt with `.oxfmtrc.json`: single quotes, semicolons, 100-column width, `all` trailing commas, bracket spacing, always arrow parens, sorted `package.json`.
- `pnpm run format` writes formatting; `pnpm run format:check` verifies it (runs in `validate` and in the pre-commit hook for staged files).
- Generated and kit-owned folders (`.opencode/**`, `dist`, `coverage`, reports, lockfile) are ignored by the formatter.

## Git hooks and commits

- `lefthook` installs git hooks via `scripts/install-hooks.mjs` (`prepare`) when `.git` exists; it skips outside git and in CI. Run `pnpm run hooks:install` after a late `git init`.
- Pre-commit runs `oxfmt --check` and `oxlint` on staged files; commit-msg runs `commitlint` with Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, …).
- Hooks are a fast local guard; `pnpm run validate` in CI stays the source of truth.

## Styling

- Tokens are CSS custom properties in `src/app/styles/index.css`; components use classes and semantic tokens, no inline style objects.
- Keep visible `:focus-visible` outlines; never encode meaning by color alone.

## React

- Components render and compose; state, effects and orchestration live in hooks; effects only synchronize with external systems.
- Semantic HTML first (`main`, `section`, `label`, `button type="button"`).

## Verification

- `pnpm run validate` before every commit/PR (typecheck, lint, format:check, steiger, test:coverage, build, bundle budget); `pnpm run e2e` for critical flows; CI runs both.
- Before reporting done, run the AGENTS.md closing gate (`/finish`): Tier 2 changes (UI, storage/network/state, security, public contracts, >2 files) get reviewer + verifier; Tier 1 only for docs/copy/test-only or tiny non-behavioral changes.
- User-level verification follows `.opencode/docs/verification.md` (launch, doctor, drive, evidence, cleanup and the feature map). Refresh it with `/verify-setup` when user-facing flows change.
- `pnpm run test:coverage` enforces global thresholds (lines/statements/functions ≥ 80%, branches ≥ 75%); add meaningful tests instead of lowering them.
- `steiger` checks FSD boundaries (no higher-layer imports, no public-API sidesteps, slice naming) with the recommended config in `steiger.config.ts`.
- Prefer the smallest sufficient change and reuse the patterns in `.opencode/docs/patterns.md`.
- For behavior-preserving refactors and migrations, follow the `refactoring` skill (`/refactor`): baseline, characterization tests before moving code, small verified steps, then reviewer/verifier.
- Conventional commits, small focused PRs; hooks enforce formatting, lint and commit messages locally.
