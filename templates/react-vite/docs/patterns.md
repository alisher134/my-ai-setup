# Reference Patterns

Concrete patterns for this Vite + React + TypeScript starter. Follow them together with `architecture.md`, `conventions.md`, `design-system.md`, `testing.md` and the kit `readability-first` / `fsd-architecture` skills. If an existing pattern differs, follow the existing code and update this file only for durable decisions.

## Minimum sufficient change

- Reuse existing components, hooks, tokens and utilities before creating new ones; search `src/` first.
- Keep a small feature in the current slice when that is simplest. Create `features/<action>/` when the user action has its own state and UI; add `entities/<domain>/` only when several features share the same model; add `widgets/` only for reusable composed blocks.
- Do not create empty layers or folders for symmetry; `steiger ./src` enforces layer boundaries and public APIs.
- Do not add a shared `shared/ui` primitive until it is used at least twice or is clearly foundational. Local composition is cheaper than a premature design system.
- Keep CSS in the existing token system (`src/app/styles/index.css`). Add tokens only for a real design decision; avoid one-off stylesheets or large decorative CSS for a small feature.
- Every new file or abstraction needs a concrete reason in the current task; no placeholders, unused exports or TODO scaffolding.
- If the task is a bug fix, do not mix it with a refactor; add a regression test and keep the diff focused.

## Feature slice shape

```text
src/
├── app/                 bootstrap, routes, global styles and tokens
├── pages/               route-level composition (home/ in the starter)
├── widgets/             optional: reusable composed blocks
├── features/<action>/
│   ├── ui/              feature components + tests
│   ├── model/           hooks, schemas, pure rules
│   ├── api/             requests/DTO parsing (only if needed)
│   ├── lib/             pure helpers used by this feature
│   ├── config/          constants and labels
│   └── index.ts         explicit public API
├── entities/<domain>/   optional: shared domain model + UI
├── shared/              business-agnostic lib/ and ui/
└── test/                Vitest setup and MSW server
```

- `ui/` renders and composes; business rules, storage and network calls do not belong in JSX or event handlers.
- `model/` owns state, validation and derived values; expose a typed hook/API to `ui/`.
- `api/` owns requests and response parsing; no React imports.
- `lib/` is pure and deterministic; `config/` holds named constants and labels.
- Import lower layers only, and import other slices through their public `index.ts` via the layer alias (`@pages/home`, `@features/add-to-cart`, `@shared/lib/formatDate`; `@/*` also maps to `src/*`). Use explicit named exports; never add logic to a barrel.
- Colocate `*.test.ts(x)` next to code. Put cross-module flows in page tests or e2e.

## Persistence boundary

Validate everything read from storage (and APIs, URL params, env) at the boundary. Keep parsing pure and return an explicit status instead of throwing everywhere:

```ts
import { z } from 'zod';

const storedNotesSchema = z.array(
  z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    done: z.boolean(),
  }),
);

export type StoredNotes =
  | { status: 'ok'; notes: z.infer<typeof storedNotesSchema> }
  | { status: 'empty' }
  | { status: 'corrupt' };

export function readStoredNotes(storage: Storage, key: string): StoredNotes {
  const raw = storage.getItem(key);
  if (raw === null) return { status: 'empty' };

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: 'corrupt' };
  }

  const parsed = storedNotesSchema.safeParse(value);
  return parsed.success ? { status: 'ok', notes: parsed.data } : { status: 'corrupt' };
}
```

- Model failures explicitly (discriminated union), show a visible dismissible notice for unavailable/corrupt storage, and never overwrite unreadable data on the next action.
- Guard storage access itself (`try/catch` around `getItem`/`setItem`): private mode, quota or browser policy can throw.
- Add unit tests for empty, valid, corrupt and storage-unavailable cases.

## API and MSW

- Validate request and response shapes with Zod; map DTOs to domain types inside `api/`.
- Normalize failures into a typed error (`ApiError` or equivalent) and keep user-facing messages safe.
- Mock network at the boundary with MSW in component/model tests (`src/test/server.ts`), not by mocking internal modules.
- Use the project query layer when one is added; otherwise keep fetch calls in `api/` and call them from a `model/` hook with explicit loading/error states.

## Async states

Use one explicit state instead of several booleans:

```ts
type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'empty' }
  | { status: 'error'; message: string }
```

Render every applicable state. Ignore stale responses when inputs change or the component unmounts, keep form values after a failed submit, and allow retry without a page reload.

## Forms

`react-hook-form`, `zod` and `@hookform/resolvers` are installed.

- Derive the form type from the Zod schema and use `zodResolver`.
- Give every field a real `<label>`; tie errors with `aria-invalid` and `aria-describedby`.
- Disable submit while pending, prevent double submit, keep values on failure, and map server errors to fields.
- Test with user interactions (typing, blur, submit) and assert roles, labels and announced errors.

## Shared UI primitives

- Put business-agnostic primitives in `src/shared/ui/<component>/` with `index.ts`, CSS and tests when the second real use case appears.
- Use `variant`/`size` props rather than boolean piles; extend native props where wrapping a native element; keep `type="button"` on non-submit buttons.
- Use design tokens for color, spacing and radius; include `:focus-visible` and disabled states.
- No feature-specific logic or data fetching in `shared/ui`.

## Focus and keyboard

- After removing or filtering the focused item, move focus to a predictable next item or heading; do not leave it on `<body>`.
- Modals/drawers move focus in, close on Escape and return focus to the trigger.
- Use semantic elements first; add ARIA only when native semantics cannot express the widget.

## Tests and verification

- Pure rules/parsers: direct unit tests next to the module.
- Components/pages: Testing Library by role, label and text; cover loading, empty, error and edge states.
- Network: MSW handlers; no real requests in unit tests.
- Critical user flows: Playwright e2e + axe; run browser verification with the `ui-verification` skill after UI changes.
- Coverage gate: `pnpm run test:coverage` enforces global lines/statements/functions ≥ 80% and branches ≥ 75%. Keep new behavior covered instead of lowering thresholds.
- Bug fixes start with a failing regression test; do not weaken or skip assertions to get green.

## Decisions

Record an ADR in `.opencode/docs/decisions/` only for durable architectural trade-offs (routing, state ownership, API layer, design system direction), not for routine implementation choices.

## Refactoring

For behavior-preserving refactors and migrations, use the `refactoring` skill (`/refactor`): run the baseline checks, add characterization tests before moving code, keep public contracts and behavior unchanged, move in small steps and run the relevant checks after each step. For FSD moves run `steiger` after each step; for UI changes verify with `ui-verification`, then `reviewer` and `verifier` for non-trivial work.
