# FSD Rules and Migration

Detailed reference for the `fsd-architecture` skill, aligned with Feature-Sliced Design v2.1. Always combine with the `readability-first` skill for code inside each module.

## 1. Layers in detail

Order from highest responsibility to lowest:

```text
app  →  pages  →  widgets  →  features  →  entities  →  shared
```

`processes` is deprecated. Do not add it to new code; place cross-page flows in `features` or `app` as appropriate.

### App

Everything that makes the application run. No slices — only segments:

- `routes/` — router configuration and route definitions;
- `providers/` — global providers and context composition;
- `entrypoint/` — framework entry file/bootstrap (or `main.tsx` where the project keeps it);
- `styles/` — global styles, resets, theme setup;
- `store/` — global store wiring if the app uses one;
- `analytics/`, `i18n/` — app-wide setup when applicable.

May import any layer below. Segments inside `app` may import each other.

### Pages

Route-level screens or large parts of a page in nested routing.

- One slice per page, or one slice for very similar pages (for example `sign-in` and `sign-up`).
- Composes widgets, features and entities; owns page-level loading, error and empty states.
- Blocks that are used only on this page and never reused stay inside the page slice.
- A typical page slice: `ui/` (page composition), `model/` (page-specific hooks/state), sometimes `api/` (page-specific requests). Not every page needs every segment.
- Exposes the page component (and a loader if the project needs it) through `index.ts`.

### Widgets

Large, self-contained UI blocks that usually deliver a complete use case and are reused across pages or are large independent regions of a page.

- Examples: app header, sidebar, dashboard summary, product gallery with its controls.
- If a block makes up most of a page's content and is never reused, keep it in the page slice instead of creating a widget.
- Compose features and entities; widgets do not contain unrelated domain rules beyond their own composition.

### Features

Reused user interactions/actions that bring business value.

- Examples: `add-to-cart`, `apply-coupon`, `sign-in`, `change-theme`, `search-products`, `filter-orders`.
- Not everything needs to be a feature. A useful signal is reuse on several pages or a clearly independent user action. Avoid "god features" that bundle unrelated actions.
- A feature slice may contain `ui/` (button/form), `api/` (requests for this action), `model/` (state, validation, hooks), `config/` (feature flags/constants).
- A feature imports only `entities` and `shared` (plus its own internals).

### Entities

Real business concepts the application works with: `user`, `product`, `order`, `article`.

- An entity slice may contain `model/` (types, domain rules, schemas, stores), `api/` (entity-related request functions and DTO mappers), `ui/` (representative reusable appearance such as `ProductCard`, `UserAvatar`), `lib/`, `config/`.
- Entity UI is primarily reused appearance; business logic is passed in via props/slots by higher layers.
- Entity slices are isolated from each other by default. Relationships between entities are composed in higher layers; unavoidable entity cross-references use the explicit `@x` API.
- Avoid excessive entities: do not create an entity for every small value object or type. An entity must have real domain meaning and reuse.

### Shared

Foundation without business logic: reusable, project-agnostic or infrastructure code.

- Standard segments:
  - `ui/` — UI kit primitives (buttons, inputs, dialogs) without business logic; UI-only logic such as autocomplete is allowed.
  - `api/` — base HTTP client, generic request helpers, shared API configuration;
  - `lib/` — focused internal libraries (dates, formatting, colors, URL builders); not a generic "utils dump"; document each library's purpose;
  - `config/` — environment parsing, global flags, app configuration;
  - `i18n/`, `routes/` — setup/constants where applicable.
- Shared has no slices, and its segments may import each other.
- Shared must not import `entities`, `features`, `widgets`, `pages` or `app`.
- Shared must not contain business rules. Business-themed primitive appearance (logo, layout shell) is acceptable; domain calculations are not.

## 2. Slices

- A slice is a cohesive group of code for one business domain/use case, named in business language (kebab-case or the project's folder convention: `product`, `add-to-cart`, `order-history`).
- Slices are zero-coupling and high-cohesion: everything needed for the slice's job lives inside it; nothing unrelated does.
- Slices on the same layer do not import each other by default.
- Slice groups (a folder of related slices) are only a structural grouping. Slices inside a group remain isolated and must not share code through the group folder.

## 3. Segments

Standard purpose-based segments inside a slice (or inside `app`/`shared`):

| Segment | Content |
| --- | --- |
| `ui/` | Components, JSX, styles, UI-only helpers and local visual state |
| `api/` | Request functions, endpoint paths, DTO types, mappers, API-specific error normalization |
| `model/` | Domain types, schemas, pure business rules, state, stores, selectors, stateful/domain hooks |
| `lib/` | Pure helpers that only this slice needs |
| `config/` | Slice-level constants, label maps, feature flags, configuration |

Rules:

- A segment exists only when it contains real code. A small slice may have only `ui/` and `index.ts`.
- Custom segment names are allowed in `app` and `shared` (and rarely in slices) when no standard name fits; name them by purpose (`routes`, `providers`, `i18n`, `table`), never by essence (`components`, `hooks`, `types`).
- Do not create `index.ts` inside segments of sliced layers. The slice's public API is its root `index.ts`.
- `ui/` must not fetch data or contain business rules. If a component needs data or logic, move it to `model/`/`api/` and pass the result down.
- Hooks: stateful/domain hooks belong in `model/` by default; purely visual hooks used by one component may stay in `ui/` next to it. Follow the project's existing convention if it places hooks elsewhere.
- Types live with what they describe: domain types in `model/`, request/response types in `api/`, component props next to the component. Do not create a `types/` segment.

## 4. Public API

Every slice on `pages`, `widgets`, `features` and `entities` must have an `index.ts` at its root. In `app` and `shared`, entry points are optional per component/library segment.

```ts
// features/add-to-cart/index.ts — good: explicit, minimal, no logic
export { AddToCartButton } from './ui/AddToCartButton';
export { useAddToCart } from './model/useAddToCart';
```

```ts
// features/add-to-cart/index.ts — bad
export * from './ui/AddToCartButton'; // hides the public surface
export * from './model/useAddToCart'; // exposes internals accidentally
export function addToCart() { /* logic in a barrel */ }
```

Consumer imports:

```ts
// good: other layers import only through the slice public API via alias
import { AddToCartButton } from '@/features/add-to-cart';

// bad: deep import into slice internals
import { AddToCartButton } from '@/features/add-to-cart/ui/AddToCartButton';
import { useAddToCart } from '@/features/add-to-cart/model/useAddToCart';
```

Inside the same slice, use relative imports with full paths:

```ts
// inside features/add-to-cart/model/useAddToCart.ts
import { addToCart } from '../api/addToCart';

// avoid importing the slice's own public API from inside it:
// import { addToCart } from '../index'; // can create circular imports
// import { addToCart } from '..';        // same problem
```

Additional rules:

- Export only what other modules genuinely need. Everything else stays internal so refactoring does not break consumers.
- Never put logic in `index.ts`; never use `export *`.
- Do not create segment-level index files in sliced layers.
- `shared/ui` and `shared/lib`: if one big barrel pulls heavy dependencies into unrelated pages, use per-component/per-library entry points (`shared/ui/button/index.ts`, `shared/lib/date/index.ts`). Small projects may import shared modules directly; follow the project's existing convention.
- In framework setups with environment-specific modules (for example server/client components), split public entry files only when needed for that boundary; do not mix incompatible environments in one entry point.
- Respect the project's path alias (`@/`, `~/`, `#app/`, etc.). Do not introduce a new alias style just for one slice.
- If the project uses an FSD linter (for example Steiger) or import-boundary ESLint rules, run it and fix violations rather than hiding them.

## 5. Cross-imports between slices on the same layer

Default: forbidden by the layer import rule. When two slices on the same layer seem to need each other, apply strategies in order:

1. **Merge slices.** If they always change together and depend on each other, they are one slice. Example: `features/profile` and `features/profile-settings` that constantly cross-import become `features/profile`.
2. **Push shared domain logic down.** If several slices share domain rules, move the domain-only part into an entity (for example `entities/session`), keeping UI and action logic in the upper layers. Both features then import the entity's public API.
3. **Compose in an upper layer.** A page, widget or app composes independent features via props, children, slots or render props instead of features importing each other.

```tsx
// pages/post/ui/PostPage.tsx — good: the page composes independent features
import { CommentList } from '@/features/comment-list';
import { UserAvatar } from '@/entities/user';

export function PostPage() {
  return (
    <CommentList
      comments={comments}
      renderAuthor={(userId) => <UserAvatar userId={userId} />}
    />
  );
}
```

4. **Explicit public API cross-import as a deliberate exception.** If the strategies above do not fit and reuse is truly necessary, import only from the other slice's root public API, never its internals. Avoid bidirectional dependencies, document the reason in the pull request or an ADR, and revisit it periodically.

5. **`@x` notation for entities only.** When one entity's data genuinely contains another entity (for example `Artist` has `Song[]`), expose a dedicated cross-import entry point for the consumer slice:

```text
entities/
  artist/
    @x/
      song.ts          # re-exports only what entities/song needs
    model/
      artist.ts
    index.ts
  song/
    model/
      song.ts
    index.ts
```

```ts
// entities/song/model/song.ts
import type { Artist } from 'entities/artist/@x/song';
```

`@x` is not a general reuse mechanism. Keep entity cross-imports minimal; if they grow, the entity boundaries are probably wrong or the composition belongs in a higher layer.

## 6. Placement matrix

| Code | Layer / slice / segment |
| --- | --- |
| Router config, providers, global styles, bootstrap | `app/routes`, `app/providers`, `app/styles`, `app/entrypoint` |
| Route screen composition | `pages/<page>/ui` |
| Page-specific state or data loading | `pages/<page>/model`, `pages/<page>/api` |
| Block reused across pages or large independent screen block | `widgets/<widget>/ui` (+ `model`, `api`) |
| Reused user action (apply coupon, add to cart, sign in) | `features/<action>/ui`, `model`, `api`, `config` |
| Entity types, rules, schemas, stores, API | `entities/<entity>/model`, `entities/<entity>/api` |
| Reused entity appearance (avatar, card, badge) | `entities/<entity>/ui` |
| Business-agnostic Button/Input/Dialog | `shared/ui/<component>` |
| Base HTTP client, interceptors, shared request helpers | `shared/api` |
| Date/format/color/URL helper libraries | `shared/lib/<purpose>` |
| Environment parsing, global flags, app config | `shared/config` |
| Route path constants, i18n setup | `shared/routes`, `shared/i18n` (or the project's existing segments) |
| Single-use block or helper inside a page | Keep it inside that page slice; do not promote prematurely |

## 7. Readability inside a slice

FSD determines the segments; `readability-first` determines how each file is written:

- In `ui/`: one component per file named after the export; typed props; composition; no `fetch`, no pricing/permission calculations; guard clauses and early returns for loading/empty/error states; local single-use display helpers stay next to the component.
- In `model/`: pure rules in plain functions (unit-testable without React); stateful hooks one responsibility each, explicit named return object; no JSX; no raw network calls when an `api/` function exists.
- In `api/`: typed input/output, error normalization, response validation/mapping at the boundary; no React; no UI messages selected deep inside unless the project returns error codes.
- In `lib/`: pure, focused helpers with meaningful names; no React/DOM side effects.
- In `config/`: named constants, label maps, flags; no logic.
- In `index.ts`: re-exports only.

A slice is not an excuse for a 500-line `ui/Page.tsx`. If a page grows, split by real responsibility inside the slice (`ui/` subcomponents, `model/` hooks/rules, `api/` requests) and only promote pieces to lower layers when reuse/domain justifies it.

## 8. Incremental adoption and migration

Use this when a project is not yet FSD or when cleaning an existing FSD codebase. Always pair with the readability-first refactoring workflow: inspect first, preserve behavior/APIs, small verified steps.

1. **Recon.** Map current folders, path aliases, routing, data fetching, tests/lint/typecheck, team conventions. Run baseline checks.
2. **Foundation first.** Shape `app` and `shared` module by module: extract the HTTP client into `shared/api`, UI primitives into `shared/ui`, generic formatting into `shared/lib`, global config into `shared/config`, providers/router/styles into `app`. Do this only for code you touch or that blocks the current task.
3. **Broad UI placement.** Distribute existing screens into `pages` and large blocks into `widgets`, even if some imports still violate FSD. Do not attempt perfect extraction in one pass.
4. **Resolve violations gradually.** When touching an area, replace upward imports with composition in upper layers, replace deep imports with slice public APIs, extract duplicated domain rules into `entities`, and extract reused actions into `features`.
5. **Avoid new large entities during a broad migration.** Prefer refactoring focused areas; add slices only when their domain meaning and reuse are clear.
6. **Verify every step.** Run typecheck, lint, tests and the FSD linter if present. Keep behavior unchanged. Do not combine a large migration with a feature change in one big diff unless the user explicitly asked for it.
7. **Record decisions.** If a deliberate deviation is required (for example an unavoidable cross-import), document it in an ADR or the repository docs as agreed with the team.

Recommended adoption order from the methodology: start by shaping `app` and `shared`; distribute UI across `widgets` and `pages`; then gradually resolve imports and extract `entities` and possibly `features`. Do not start by inventing dozens of entities.

## 9. Tooling and guardrails

- If the project has **Steiger** or another FSD linter configured, run it as part of verification and treat violations as findings.
- If ESLint import-boundary rules or path aliases are configured, respect them rather than bypassing them with relative climbs like `../../pages/...`.
- Do not install new linters, folders generators or dependencies unless the user agrees.
- Do not add FSD layers/slices "for the future" without code. Delete or avoid empty directories.

## 10. Edge cases and governance

- **Small app:** `app`, `pages`, `shared` is enough. Add `entities`/`features`/`widgets` only when code earns the layer.
- **Page-only block reused nowhere else:** keep inside `pages/<page>` (no premature widget/feature).
- **Two pages share a large block:** extract to `widgets`; if they share a domain calculation, extract to `entities`.
- **Two features need each other:** merge, push shared domain to `entities`, or compose in `pages`/`widgets` via props/slots. Use explicit public API cross-import only as a deliberate last resort.
- **Entity references another entity's type in its data:** use `@x` for that specific reference; keep it minimal.
- **Several FSD roots in a monorepo:** each package may have its own set of layers; cross-package imports follow the workspace dependency graph, not FSD layer rules alone.
- **Team strictness:** how strictly to allow cross-imports is a team decision; the default is strict. Any exception must be explicit, public-API-only, documented, and reviewable.
- **Non-FSD project:** do not restructure to FSD unless asked. When asked, follow the migration workflow above and keep readability-first fully in force.
