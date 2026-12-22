---
name: FSD Architecture
description: Use when designing, implementing, reviewing, or refactoring a frontend project that follows Feature-Sliced Design (FSD) — placing code in App, Pages, Widgets, Features, Entities and Shared layers, slices and segments, enforcing import direction and public APIs, always together with the readability-first skill.
---

# Feature-Sliced Design (FSD)

FSD defines **where code lives and which imports are allowed**. The `readability-first` skill defines **how code is written inside every module**. In an FSD project both skills are mandatory together: FSD provides the architectural frame, readability-first provides the quality of code inside each frame.

## Mandatory pairing with readability-first

1. Before writing, moving, refactoring or reviewing code in an FSD project, load and follow the `readability-first` skill.
2. FSD decides placement and dependency direction: layers, slices, segments, public APIs.
3. readability-first decides code quality inside every file: expressive names, small focused functions, guard clauses, explicit data flow, clean separation of rendering / business logic / data access / state, no unnecessary effects or abstractions, and the self-review protocol.
4. Never satisfy FSD by writing fragmented or cryptic code, and never satisfy readability-first by breaking FSD boundaries or import rules.

### Division of responsibility

| Concern | FSD skill | readability-first skill |
| --- | --- | --- |
| Where a file/folder lives | Layers, slices, segments | — |
| Which imports are allowed | Import rule, isolation, public API | — |
| Public API files | Slice `index.ts`, explicit exports | Thin re-exports only, no logic, no unused surface |
| Naming | Lowercase layers/segments, domain slice names | Expressive names for everything inside a module |
| UI, rules, data | Segments `ui`, `model`, `api`, `lib`, `config` | Inside each segment: rendering vs logic vs data stay separate |
| Hooks and services | Where they belong in the slice | One responsibility, explicit return shape, no God hook |
| Creating files/folders | Only layers/slices/segments that contain real code | No mechanical fragmentation; every file has a named responsibility |
| Review | Layer/slice/import/public API checks | Readability, decomposition, simplicity self-review |

### Mapping readability-first layers into FSD segments

The generic layers from readability-first map to FSD as follows inside a slice:

| readability-first concept | FSD placement |
| --- | --- |
| Presentational components, page composition | `ui/` of the slice |
| Custom hooks with state, effects, orchestration | `model/` (or the project's existing convention for hooks) |
| Pure business rules, validation, pricing, filtering | `model/` (pure modules inside the segment) |
| API requests, DTO schemas, response mappers | `api/` of the slice; base HTTP client stays in `shared/api` |
| Slice-specific pure helpers | `lib/` of the slice |
| Shared formatting / generic helpers | `shared/lib/<purpose>` |
| Constants, labels, feature flags | `config/` of the slice; global config → `shared/config` |
| Domain types and interfaces | With the domain in `model/`; request/response types in `api/`; not a separate `types` segment |
| App-wide router, providers, entrypoint, global styles | `app/` segments (`routes`, `providers`, `entrypoint`, `styles`, ...) |
| Business-agnostic UI primitives | `shared/ui/<component>/` with its own entry point when needed |

If the project already has a different mapping inside slices, follow the project as long as FSD layer/slice/public API rules hold.

### Resolving apparent conflicts

- **"Do not fragment files" vs FSD structure.** FSD layers, slices, segments and explicit public API boundaries are mandatory architecture, not unnecessary abstraction. Inside those boundaries split only for a real responsibility that contains actual code: never create empty segments, placeholder files or one-line files just to look FSD.
- **Public API index files vs boilerplate.** A slice-level `index.ts` is the required contract. Keep it a short list of explicit named re-exports with no logic. Do not add `index.ts` inside segments of sliced layers (`features/cart/ui/index.ts` is noise). In `shared/ui` and `shared/lib`, small per-component/per-library entry points are allowed when the project uses them for tree-shaking.
- **Reuse layers vs premature abstraction.** Entities, Features and Widgets exist for real domain concepts and reuse. A block used on one page and never reused stays inside that page slice. Do not promote code to `entities/` or `shared/` speculatively.
- **Performance vs structure.** readability-first puts performance last unless measured; FSD's public API limits and slice isolation likewise forbid speculative complexity. Optimize only with evidence.
- **Generic readability-first example folders vs FSD.** The illustrative `components/`, `hooks/`, `services/` folders from readability-first become FSD segments `ui/`, `model/`, `api/` with a slice-level `index.ts`. The responsibilities stay the same; only the folder vocabulary changes.
- If both skills still seem to conflict, choose the simplest structure that satisfies FSD layering and readability-first quality, and report the tradeoff instead of silently violating either skill.

## Core FSD rules

### Layers (top to bottom)

| Layer | Responsibility | Typical slices/segments |
| --- | --- | --- |
| **App** | Everything that makes the app run: routing, entrypoint, providers, global styles, global store wiring, analytics | Segments only: `routes`, `providers`, `entrypoint`, `styles`, `store`, ... |
| **Pages** | Route-level screens: compose widgets, features, entities; page-level loading/error/empty states; page-specific blocks | Slices per page (or grouped similar pages, e.g. `sign-in`, `sign-up`) |
| **Widgets** | Large self-contained UI blocks, usually reused on several pages; independent meaningful sections | Slices per widget |
| **Features** | Reused user interactions that bring business value (add to cart, apply coupon, sign in, change theme) | Slices per action/feature |
| **Entities** | Real business concepts (`user`, `product`, `order`): domain types, rules, state, API, representative UI | Slices per entity |
| **Shared** | Foundation without business logic: UI kit, API client, libs, config, i18n, route constants | Segments only |

`Processes` is deprecated: do not add it to new code; put multi-step flows in `features` or `app` as the methodology recommends. You do not have to use every layer — add a layer only when real code belongs there. A typical small app has `shared`, `pages`, `app`; add `entities`, `features`, `widgets` as the product needs them.

### Import rule (non-negotiable)

- A module in a layer may import **only from layers strictly below it**:
  - `app` → `pages`, `widgets`, `features`, `entities`, `shared`
  - `pages` → `widgets`, `features`, `entities`, `shared`
  - `widgets` → `features`, `entities`, `shared`
  - `features` → `entities`, `shared`
  - `entities` → `shared`
  - `shared` → only other `shared` modules
- Slices on the same layer must be independent: `features/add-to-cart` cannot import `features/product-filters`; `entities/product` cannot import `entities/order`.
- `app` and `shared` have no slices: their segments may import each other freely within the layer.
- No upward imports and no circular dependencies.

### Slices and segments

- Slices live inside `Pages`, `Widgets`, `Features`, `Entities` and group code by business domain, in business language (`product`, `order`, `checkout`, `add-to-cart`).
- Segments live inside slices (and directly inside `App`/`Shared`) and group code by purpose: `ui`, `api`, `model`, `lib`, `config`. Add custom segments only when a purpose is not covered and name them by purpose (`routes`, `providers`, `i18n`), never by essence such as `components`, `hooks` or `types`.
- One slice = one cohesive business responsibility. Do not mix unrelated domains in one slice; do not over-split into tiny slices with no reusable meaning.
- Slice groups (folders containing several related slices) are structural only: slices inside them stay isolated and share no code.

### Public API

- Every slice exposes a single public API in `index.ts` at the slice root. Other slices and layers import only from that public API through the project alias (`@/features/add-to-cart`, `@/entities/product`).
- Use explicit named re-exports of the minimal useful surface. Never `export *`, never put logic in `index.ts`.
- Inside the slice, use relative imports with the full path (`../model/useAddToCart`), never import the slice's own `index.ts` or `from '../'` — that creates circular imports.
- Do not add `index.ts` inside segments of sliced layers (`features/cart/ui/index.ts` is unnecessary).
- `shared/ui/<component>/index.ts` and `shared/lib/<purpose>/index.ts` are appropriate entry points when the project uses them; avoid one giant `shared/ui/index.ts` barrel that drags heavy dependencies everywhere.

### Cross-imports

Cross-imports between slices on the same layer are a code smell. When tempted:

1. **Reuse a lower layer:** move shared domain logic into `entities` (or `shared` for business-agnostic code).
2. **Compose in an upper layer:** let the page/widget/app combine independent features via props, children, slots or render props.
3. **Merge slices:** if two slices always change together, they are probably one slice.
4. **Explicit Public API only:** if a cross-import is unavoidable, import only from the other slice's root public API, never from its internal files/model/store.
5. **`@x` notation:** only for entity-to-entity cross-references, only when unavoidable, declared explicitly as `entities/A/@x/B.ts` and used as `entities/A/@x/B`. Keep it minimal and documented. `@x` is not a general reuse mechanism.

## Workflow: adding or changing code

1. Load and follow the `readability-first` skill first.
2. Read `AGENTS.md`, the project's FSD structure, path aliases, existing slices and conventions. Do not invent a new alias or layer naming if the project already has one.
3. Decide ownership:
   - Is it a route screen? → `pages`
   - Is it a large reusable UI block? → `widgets`
   - Is it a reusable user action/use case? → `features`
   - Is it a business entity (types, rules, state, API, representative UI)? → `entities`
   - Is it business-agnostic foundation (UI kit, HTTP client, generic lib, config)? → `shared`
   - Is it app-wide wiring? → `app`
   - Is it used only on one page and not reused? Keep it in that page slice.
4. Create only the slice and segments that the code actually needs; no empty folders, no extra layers for symmetry.
5. Inside each segment, apply readability-first:
   - `ui/` renders and composes; no API calls, business rules or magic values.
   - `model/` owns state, pure rules, schemas, selectors and stateful hooks with clear responsibilities.
   - `api/` owns requests, DTOs and mappers; typed input/output, no React.
   - `lib/` owns pure slice helpers; keep single-use display helpers with their component.
   - `config/` owns named constants, labels and flags.
6. Write the slice's `index.ts` as a thin, explicit public surface of only what outsiders need.
7. Import from lower layers only and only through their public APIs.
8. Run the project checks from `AGENTS.md` (typecheck, lint, tests, FSD linter such as Steiger if configured) and run both review checklists (readability-first self-review + FSD checklist below).

## Working with existing or non-FSD projects

- Do not impose FSD on a project that does not use it unless the user asks to adopt FSD. Follow the existing architecture and the `readability-first` skill.
- When touching an existing FSD project, follow its current conventions and fix import/public API violations only in the area you are already changing.
- Migrating an existing codebase to FSD must be incremental and behavior-preserving (details in [FSD rules and migration](references/fsd-rules.md)):
  1. Shape `shared` and `app` module by module first as the foundation.
  2. Move existing UI into `pages` and `widgets` in broad strokes, even if some imports still violate the rules.
  3. Gradually resolve import violations and extract `entities` and `features` where domain logic and reuse become clear.
  4. Avoid big-bang rewrites; keep checks green after each step; combine with the readability-first refactoring workflow.

## FSD anti-patterns to catch

| Anti-pattern | Correct approach |
| --- | --- |
| Upward import (`features` → `pages`/`widgets`) | Move composition up; feature receives props/callbacks |
| Same-layer slice import by default | Lower-layer reuse, compose above, merge slices, or deliberate public API contract |
| Deep import into another slice (`@/features/auth/model/store`) | Import only from the slice public API (`@/features/auth`) |
| `export *` or business logic in `index.ts` | Explicit named re-exports of the minimal public surface |
| One giant `shared/ui/index.ts` pulling heavy dependencies | Per-component/per-library entry points or direct public paths |
| Index files in every segment of a sliced layer | Slice-level `index.ts` only |
| Business logic or API calls in `ui/` | Move to `model/` or `api/`; `ui/` renders and composes |
| Empty layers/slices/segments created "for FSD" | Create structure when real code lands there |
| Promoting every block into `shared`/`entities`/`widgets` prematurely | Keep single-use code in its page slice until reuse/domain justifies extraction |
| Splitting one page into many one-line segments | Group by real responsibility; small page slices can have one or two files |
| Generic segment names (`components`, `hooks`, `types`) | Purpose-based segments (`ui`, `model`, `api`, `lib`, `config`) |
| `@x` everywhere between entities | Minimal deliberate entity cross-references only |
| Mixing FSD refactor with feature changes in one giant rewrite | Incremental verified steps, separate feature work from restructuring |

## Verification checklist

Run both parts before reporting completion.

**readability-first (mandatory):**

- [ ] Loaded and applied the `readability-first` skill to every changed file.
- [ ] Names, function size, nesting and control flow follow readability-first.
- [ ] UI, business rules, data access, state, constants and types are separated inside each slice.
- [ ] No unnecessary effects, premature abstraction or mechanical fragmentation.
- [ ] readability-first self-review checklist completed; typecheck, lint and tests run.

**FSD architecture:**

- [ ] Every file sits in the correct layer, slice and segment; no speculative layers/slices/files.
- [ ] Imports go only to lower layers; no same-layer slice imports except a deliberate, documented strategy.
- [ ] Imports from another slice use its public API through the project alias, never deep paths.
- [ ] Slice `index.ts` is a thin explicit re-export of the needed surface; no logic, no `export *`; no segment `index.ts` noise.
- [ ] `@x` used only for deliberate entity cross-imports, or not at all.
- [ ] Slice is cohesive and named in business language; segments match real purposes.
- [ ] FSD linter (for example Steiger) and project checks pass if configured; any deliberate FSD exception is explained in the final report.

## References

- [FSD rules and migration](references/fsd-rules.md) — detailed layer/segment/import rules, public API patterns, cross-import strategies, placement matrix and incremental adoption.
- [FSD examples](references/examples.md) — folder trees, good vs bad imports, slice anatomy with readability-first inside, `@x` example and step-by-step migration case study.
