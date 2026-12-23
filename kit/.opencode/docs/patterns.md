# Reference Patterns

> Canonical implementation patterns for this kit. Adapt names and stack to the project; when the project already has a pattern, follow it. Keep this file current with durable project decisions.

Use together with `readability-first`, `fsd-architecture` (when the project uses FSD) and the project docs (`architecture.md`, `conventions.md`, `design-system.md`, `testing.md`).

## Minimum sufficient change

- Reuse existing components, hooks, services, tokens and tests before creating anything new.
- Create a new layer, slice, segment, shared primitive or dependency only when the current task needs it. A feature starts in one feature slice; split a slice when a second real use case appears, not for symmetry.
- Do not add plumbing for hypothetical requirements: generic factories, event buses, configuration systems, state machines or abstraction layers without a current caller.
- Keep styling inside the project's existing system. Add a token or CSS file only when existing tokens cannot express a real design decision.
- Prefer one clear responsibility per file. Split when a file mixes UI, rules, data access and state; do not create one-line files just to make a folder look complete.
- Every new file or abstraction should have a sentence-long reason tied to the current task. If that sentence is hard to write, reuse or simplify instead.
- Do not leave placeholders, TODO scaffolding or unused exports "for later".

## Feature slice shape

For FSD projects, keep a slice small and explicit:

```text
features/<action>/
├── ui/          components and their tests
├── model/       state hooks, schemas, pure rules
├── api/         requests/DTO mapping (only if the slice talks to a server)
├── lib/         pure helpers used only by this slice
├── config/      constants, labels, limits
└── index.ts     explicit public API
```

- `ui/` renders and composes; no business rules, storage or network calls in components.
- `model/` owns state, validation rules and derived values; expose one typed hook or API to `ui/`.
- `api/` owns requests, response parsing and error normalization; no React imports.
- `lib/` holds pure, deterministic helpers; `config/` holds named constants and labels.
- Imports go only to lower layers. Other slices import through their public `index.ts`, never deep paths.
- Tests live next to the code they verify (`*.test.ts` / `*.test.tsx`). Add integration tests where the flow spans several modules.

Adapt layer names to the project. If the project does not use FSD, keep the same separation of UI, rules, data and helpers without inventing empty folders.

## Validate at boundaries

External data is untrusted: API responses, URL/search params, environment values and browser storage. Parse once at the boundary and work with typed values afterwards.

```ts
import { z } from 'zod'

const storedNotesSchema = z.array(
  z.object({
    id: z.string().min(1),
    title: z.string().min(1),
    done: z.boolean(),
  }),
)

export type StoredNotes =
  | { status: 'ok'; notes: z.infer<typeof storedNotesSchema> }
  | { status: 'empty' }
  | { status: 'corrupt' }

export function readStoredNotes(storage: Storage): StoredNotes {
  const raw = storage.getItem(STORAGE_KEY)
  if (raw === null) return { status: 'empty' }

  let value: unknown
  try {
    value = JSON.parse(raw)
  } catch {
    return { status: 'corrupt' }
  }

  const parsed = storedNotesSchema.safeParse(value)
  return parsed.success ? { status: 'ok', notes: parsed.data } : { status: 'corrupt' }
}
```

- Model failures explicitly (for example a discriminated union) instead of throwing from every storage read or hiding errors in `catch`.
- Never overwrite unreadable stored data on the next action; surface a visible, dismissible notice and keep the app usable.
- Keep pure parsing/mapping functions free of React and browser side effects so they are cheap to unit test.

## Async UI states

Model a request or mutation with one explicit state instead of several booleans:

```ts
type LoadState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'empty' }
  | { status: 'error'; message: string }
```

- Render every applicable state: loading, empty, error, success, disabled/submitting.
- Handle races and cancellation: ignore stale responses, abort when the component unmounts or the query changes.
- Show actionable error copy and keep user input when a submit fails; allow retry without reloading.
- If the project has a query/data layer, use it instead of hand-written fetch effects.

## Forms

- Use one schema as the source of truth (Zod or the project's validator) and infer form types from it.
- With React Hook Form, use `zodResolver` and set accessible labels/error ids; associate errors with fields (`aria-invalid`, `aria-describedby`).
- Disable submit while pending, prevent double submit, keep values on failure, and map server field errors back to inputs.
- Validate on blur/submit, not on every keystroke unless the product requires it. Announce a form-level error summary when several fields fail.

## Shared UI primitives

- Create `shared/ui/<component>` only when a primitive is reused or clearly foundational; otherwise keep it local to the slice.
- Expose explicit variants (`variant`, `size`) instead of piles of booleans; extend native props when wrapping a native element.
- Bake in accessibility (semantics, focus-visible, labels, keyboard handling) and use design tokens; no business logic in `shared/ui`.
- Test primitive states and interactions; document usage when the project maintains a component catalog.

## Focus and keyboard behavior

- After deleting or filtering the item that had focus, move focus to a sensible nearby control or heading instead of losing it to `<body>`.
- Dialogs and menus manage focus on open, close on Escape and return focus to the trigger.
- Do not encode meaning by color alone; keep visible focus styles and respect reduced motion.

## Testing seams

- Put pure rules and parsers in `lib/`/`model/` and test them directly with table-driven edge cases.
- Test components through roles, labels and visible text; mock the network at the boundary (for example MSW) instead of mocking internal modules.
- Keep one critical e2e flow per user journey when the project has e2e; use a regression test for every fixed bug.
- Test failure paths and persistence, not only the happy path.

## Documentation and decisions

- Update `AGENTS.md` and `.opencode/docs/` when a durable project fact, convention or boundary changes.
- Record an ADR in `.opencode/docs/decisions/` only for decisions with real long-term trade-offs; skip it for routine choices.
- Do not create a new document or config file for a one-off task.

## Refactoring

For behavior-preserving refactors and migrations, use the `refactoring` skill (`/refactor`): capture a baseline, add characterization tests before moving code, keep public contracts unchanged, move in small verified steps and finish with `reviewer` and `verifier` for non-trivial work.
