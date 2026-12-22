# Design System

## Tokens

Defined in `src/app/styles/index.css` under `:root`:

- Color: `--color-text`, `--color-text-muted`, `--color-page`, `--color-surface`, `--color-border`, `--color-accent`.
- Spacing: `--space-2` (8px), `--space-4` (16px), `--space-6` (24px), `--space-8` (32px).
- Radius: `--radius-md` (12px); typography: `--font-sans`.

Components consume tokens instead of raw hex/px values.

## Primitives

The starter ships with no UI kit yet. Add business-agnostic primitives under `src/shared/ui/<component>/` (component, `index.ts`, tests) following variant/size props instead of boolean explosions. Form stack is installed (`react-hook-form`, `zod`, `@hookform/resolvers`); add `TextField`/`SelectField` primitives when the first form appears.

## Patterns

- Home page uses semantic `main` → `h1` → `section` → `h2` → list.
- Focus-visible outline uses `--color-accent`; buttons/links rely on native semantics.
- Empty/loading/error states for async content will be added with the first data feature.

## Do / Don't

- Do keep one component per file, named exports, tokens for visual values.
- Don't add a theme/dark mode or extra tokens before a real requirement exists.

## Gaps

- No shared UI primitives yet; create them in `shared/ui` when reused twice.
- No dark theme; add semantic tokens for it when required.
