# Conventions

## TypeScript

- `strict`, `noUncheckedIndexedAccess`, `noImplicitOverride` are enabled in app and node tsconfigs; `pnpm run typecheck` runs `tsc -b`.
- No `any`, unsafe casts or non-null assertions. Validate external data with Zod at boundaries; use `import type` for types.

## Files and naming

- Components: `PascalCase.tsx`, named export matching the file name.
- Hooks: `useSomething.ts` with an explicit `UseSomethingResult` interface.
- Pure rules: `somethingRules.ts`, functions named by intent.
- Constants/labels: `config/` segment; tests colocated as `*.test.ts(x)`.
- FSD: imports only to lower layers; other slices via public API (`@/pages/home`, `@/shared/ui/text-field`); explicit named exports in slice-root `index.ts`, no `export *` and no logic in barrels.

## Styling

- Tokens are CSS custom properties in `src/app/styles/index.css`; components use classes and semantic tokens, no inline style objects.
- Keep visible `:focus-visible` outlines; never encode meaning by color alone.

## React

- Components render and compose; state, effects and orchestration live in hooks; effects only synchronize with external systems.
- Semantic HTML first (`main`, `section`, `label`, `button type="button"`).

## Verification

- `pnpm run validate` before every commit/PR; `pnpm run e2e` for critical flows; CI runs both.
- Conventional commits, small focused PRs.
