---
name: Type Safety
description: Use when typing React and TypeScript code, designing API or domain contracts, eliminating any and unsafe casts, modeling UI or domain states, validating external data at boundaries, or tightening TypeScript settings.
---

# Type Safety

Types are executable documentation and a design tool: they should make valid states easy and invalid states hard to represent. Follow the `readability-first` skill — the goal is clear, honest types, not type-level gymnastics.

## When this skill applies

- typing props, hooks, services, API clients, stores, forms and domain models;
- removing `any`, unsafe assertions or `@ts-ignore`;
- modeling states (loading/error/empty, statuses, variants);
- validating data coming from the network, storage, URL or environment;
- tightening `tsconfig` or reviewing a type-heavy diff.

## Core principles

1. **Make invalid states unrepresentable.** Replace sets of optional fields and booleans that must stay consistent with a discriminated union or one status value.
2. **Trust nothing that enters the app.** API responses, `localStorage`, URL params, env vars and third-party callbacks are `unknown` until validated.
3. **Types follow the domain, not the framework.** Name types with business language (`Order`, `OrderStatus`, `CheckoutDraft`), not `Data`, `Item`, `ResponseType`.
4. **Prefer honesty over convenience.** If a value can be missing, type it as missing and handle it; do not silence the compiler with `!` or `as`.
5. **Simple types beat clever ones.** A readable interface or union is better than conditional types unless the project already has a justified type utility.
6. **Types live with what they describe** (see `readability-first` and `fsd-architecture`): domain types in `model/`, request/response types in `api/`, component props next to the component.

## Non-negotiables

- **No `any`.** Use a real type, a generic, or `unknown` plus narrowing/validation.
- **No type assertions to silence errors.** `as SomeType` is allowed only at a narrow boundary where runtime validation or an unavoidable third-party type gap proves it; add a short reason when non-obvious. Double casts (`as unknown as T`) are forbidden.
- **No `@ts-ignore`.** If a library type is broken, use `@ts-expect-error` with a comment explaining why, and remove it when the library is fixed. Never suppress an error you have not understood.
- **No non-null assertions `!`** unless the invariant is proven on the previous line or by construction (and even then prefer a guard or narrowing).
- **No `Function`, `object`, or empty `{}` types** as lazy placeholders; use precise signatures or `Record<string, unknown>` when the shape is unknown.
- **No `enum` unless the project already uses it;** prefer string literal unions or `as const` objects for values that also need runtime iteration/labels.
- **Use `import type`** for type-only imports (or `verbatimModuleSyntax` conventions of the project).
- **Explicit types on exported boundaries:** exported functions, hooks, context values and service functions declare their parameter and return types; local values rely on inference.
- **Respect lint rules for types** (`@typescript-eslint/consistent-type-imports`, `no-explicit-any`, `no-floating-promises`, `no-misused-promises`, if present) instead of disabling them.

## Modeling state with discriminated unions

Do not encode a state machine as several independent booleans/optionals:

```ts
// Bad: impossible combinations are allowed by the type
interface RequestState<T> {
  data?: T;
  isLoading?: boolean;
  error?: string | null;
}

// Good: exactly one valid shape at a time
type RequestState<T> =
  | { status: 'loading' }
  | { status: 'error'; error: string }
  | { status: 'success'; data: T };
```

Use exhaustive checks so adding a new variant breaks compilation where handling is missing:

```ts
export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${JSON.stringify(value)}`);
}

switch (state.status) {
  case 'loading':
    return renderSpinner();
  case 'error':
    return renderError(state.error);
  case 'success':
    return renderData(state.data);
  default:
    return assertNever(state);
}
```

Other applications: domain statuses (`pending | paid | shipped | cancelled`), form submission state, command/result unions, component variants, API error kinds.

## Validating boundaries

External data enters through a small number of doors. Validate at each door and convert to trusted domain types once.

| Boundary | What to do |
| --- | --- |
| HTTP responses | Validate with the project's schema library (Zod, Valibot, etc.) or a hand-written type guard; parse in the service/`api` layer; map DTO → domain |
| Request payloads / server actions | Validate input on the server/action boundary with the same schema; never trust client validation |
| URL params & search params | Parse into a typed object with defaults and validation; do not cast strings to unions |
| Forms | Schema is the source of truth; infer form values type from it; map server field errors into typed shape |
| `localStorage` / persisted state | Parse JSON, validate shape/version, handle invalid data by falling back safely |
| `JSON.parse` | Returns `any`-like unknown; type as `unknown` and validate before use |
| Environment variables | Parse and validate once in a config module; expose typed, immutable config; no scattered `import.meta.env` / `process.env` reads |
| Third-party callbacks | Type parameters explicitly at the boundary; do not leak `any` from library callbacks into app code |

Schema example (adapt to the project's library):

```ts
import { z } from 'zod';

const orderStatusSchema = z.enum(['pending', 'paid', 'shipped', 'cancelled']);

export const orderSchema = z.object({
  id: z.string(),
  status: orderStatusSchema,
  total: z.number().nonnegative(),
  createdAt: z.string().datetime(),
});

export const orderListSchema = z.array(orderSchema);

export type Order = z.infer<typeof orderSchema>;

export async function fetchOrders(): Promise<Order[]> {
  const response = await fetch('/api/orders');
  if (!response.ok) throw new Error('Failed to load orders');
  return orderListSchema.parse(await response.json());
}
```

If the project generates types from OpenAPI/GraphQL, use the generated types instead of redeclaring DTOs by hand; still validate at runtime when the backend can drift.

## Component and hook types

- Props: explicit `interface XProps`; extend native props for wrapper components (`ComponentPropsWithoutRef<'button'>`).
- Children: `ReactNode` usually; render-prop callbacks typed with explicit parameter and return types. React 19 / recent `@types/react` allow `ReactNode` as return type for function components in many setups; follow the project's React version and conventions.
- Events: type handlers with the specific event (`ChangeEvent<HTMLInputElement>`, `FormEvent<HTMLFormElement>`) or let inference work when passed inline to JSX.
- Discriminated props for variants instead of optional-field combinations:

```ts
type ButtonProps =
  | { variant: 'link'; href: string; onClick?: never }
  | { variant: 'button'; onClick: () => void; href?: never };
```

- Hooks: explicit return type interface; named object return; generic hooks only when a real input/output relationship exists (`useLocalStorage<T>(key, initial: T)`), with clear constraints.
- Context: `createContext<AuthContextValue | null>(null)` plus a `useAuth()` hook that throws a clear error outside the provider — no `!` casts in consumers.

## Generics and utility types

Use generics when they express a relationship: `function mapItems<T, U>(items: T[], map: (item: T) => U): U[]`. Avoid generics when a concrete type is simpler. Prefer `Pick`, `Omit`, `Partial`, `Required`, `Record` and `ReturnType`/`Parameters` of an existing function over re-declaring shapes. Do not build type puzzles with chained conditional/mapped types unless the project already owns that abstraction and it is tested.

## Tightening tsconfig safely

Typical strict baseline for a React + TypeScript project:

```jsonc
{
  "compilerOptions": {
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "verbatimModuleSyntax": true,
    "jsx": "react-jsx"
  }
}
```

- Do not flip flags on a legacy repo without checking the blast radius and agreeing on an approach; enable new strictness in new code or fix incrementally with a plan.
- Solution-style tsconfig projects (references, `files: []`, like Vite templates) need `tsc -b` to actually typecheck; use the command from `AGENTS.md`.
- TypeScript errors are not warnings: fix the type or change the model; do not leave a trail of suppressions.

## Workflow

1. Read the domain and existing types first; reuse existing types and schema library conventions.
2. Name the domain shapes and states before writing implementation; decide what is input, validated data, and view model.
3. Validate at boundaries; keep trusted domain types inside the app.
4. Implement functions/components with explicit public types; let local inference reduce noise.
5. Remove casts/suppressions in the touched area where safe; report any remaining as follow-ups.
6. Run typecheck, lint and tests from `AGENTS.md`; report results.

## Anti-patterns to catch

| Anti-pattern | Fix |
| --- | --- |
| `any` in props, handlers, API responses | Real type, generic, or `unknown` + validation |
| `as User` after `await response.json()` | Schema/type guard at the service boundary |
| `data!` after async state | Discriminated state or explicit null check |
| Many booleans for one status | Single discriminated union |
| `@ts-ignore` | Understand the error; fix the type or use `@ts-expect-error` with reason |
| Giant utility type puzzles | Simple interfaces/unions, extract named type, add tests for tricky generic helpers |
| Re-typing third-party/generated types | Import/re-export the canonical type |
| Types scattered in a `types/` dump | Colocate with domain/component/service (FSD segments) |
| Floating promises hidden by casts | `await`, `void` with intent, or explicit error handling |

## References

- [TypeScript patterns](references/typescript-patterns.md) — state unions, exhaustive checks, boundary validation, typed API/env/forms, component props and migration tips.
