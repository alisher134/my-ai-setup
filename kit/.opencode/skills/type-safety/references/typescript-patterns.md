# TypeScript Patterns

Reference for the `type-safety` skill. Examples assume strict TypeScript and React; adapt schema library names to the project (Zod is used for illustration).

## 1. State machines with discriminated unions

```ts
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string };

function renderOrders(state: AsyncState<Order[]>) {
  switch (state.status) {
    case 'idle':
    case 'loading':
      return <OrdersSkeleton />;
    case 'error':
      return <ErrorPanel message={state.message} />;
    case 'success':
      return <OrdersList orders={state.data} />;
    default:
      return assertNever(state);
  }
}
```

React Query and similar libraries already model these states. Use their discriminated results (`isPending`, `isError`, `data`) instead of duplicating booleans; when wrapping them in your own hook, return a clear named object and preserve the existing state semantics.

## 2. Exhaustiveness helper

```ts
export function assertNever(value: never): never {
  throw new Error(`Unhandled value: ${JSON.stringify(value)}`);
}
```

Used in `switch` default branches and never-passing callbacks. If a new union member is added, TypeScript points to every missing handler.

## 3. Validating external data

```ts
import { z } from 'zod';

const userSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  name: z.string().min(1),
  role: z.enum(['admin', 'manager', 'viewer']),
});

export type User = z.infer<typeof userSchema>;

export async function fetchCurrentUser(): Promise<User> {
  const response = await fetch('/api/me');
  if (!response.ok) throw new Error('Failed to load profile');
  return userSchema.parse(await response.json());
}
```

- Parse at the service/`api` boundary; components receive the trusted `User` type.
- For graceful fallback on bad data, use `safeParse` and convert failure into a typed error or fallback per product requirements; do not silently cast.
- Keep schemas close to request functions (FSD: `api/` segment) or the domain model they describe (`model/`).

## 4. API error shape

```ts
export interface ApiError {
  status: number;
  code: 'network' | 'unauthorized' | 'forbidden' | 'validation' | 'not_found' | 'server';
  message: string;
  fieldErrors?: Record<string, string>;
}
```

Return or throw one typed error shape from the API layer. UI code switches on `code`/`fieldErrors`; it never parses raw error strings. If the backend returns problem+json or another envelope, map it once in `shared/api` or the slice `api/` mapper.

## 5. URL and storage boundaries

```ts
const filterSchema = z.enum(['all', 'paid', 'shipped']);
type OrderFilter = z.infer<typeof filterSchema>;

export function parseOrderFilter(value: string | null): OrderFilter {
  return filterSchema.catch('all').parse(value);
}
```

```ts
export function readDraft<T>(key: string, schema: z.ZodType<T>): T | null {
  const raw = localStorage.getItem(key);
  if (!raw) return null;
  try {
    return schema.parse(JSON.parse(raw));
  } catch {
    localStorage.removeItem(key);
    return null;
  }
}
```

The `catch` here is intentional: corrupted persistence falls back safely and is removed. Explain this with the function name/behaviour rather than a vague comment.

## 6. Typed environment configuration

```ts
import { z } from 'zod';

const envSchema = z.object({
  API_URL: z.string().url(),
  FEATURE_NEW_CHECKOUT: z.enum(['true', 'false']).default('false'),
});

export const env = envSchema.parse({
  API_URL: import.meta.env.VITE_API_URL,
  FEATURE_NEW_CHECKOUT: import.meta.env.VITE_FEATURE_NEW_CHECKOUT,
});
```

- Parse once at startup; export typed values (`env.API_URL`, `env.FEATURE_NEW_CHECKOUT === 'true'`).
- Never read `import.meta.env` / `process.env` scattered across components.
- Validate that no secret values use public prefixes (`VITE_`, `NEXT_PUBLIC_`, …).

## 7. Component props

```tsx
import type { ComponentPropsWithoutRef, ReactNode } from 'react';

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: 'primary' | 'secondary' | 'ghost';
  isLoading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  isLoading = false,
  disabled,
  children,
  ...buttonProps
}: ButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      {...buttonProps}
    >
      {children}
    </button>
  );
}
```

For components with mutually exclusive modes, use a union of prop objects rather than several optional props that are only valid in pairs. Do not over-genericize polymorphic components unless the project already uses that pattern.

## 8. Typed hooks

```ts
interface UseToggleResult {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

export function useToggle(initialOpen = false): UseToggleResult {
  const [isOpen, setIsOpen] = useState(initialOpen);
  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((current) => !current), []);
  return { isOpen, open, close, toggle };
}
```

```ts
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  schema: z.ZodType<T>,
): [T, (value: T) => void] {
  // read with schema.parse, write JSON, handle storage errors explicitly
}
```

Generic only when callers supply the type relationship; otherwise concrete types are clearer.

## 9. Component state patterns

```ts
// Bad: invalid combinations possible
interface FetchResult {
  users?: User[];
  loading?: boolean;
  failed?: boolean;
}

// Good: use the query library's discriminated state or define a union
const { data: users, isPending, isError } = useUsersQuery();
```

For a multi-field form, keep form values and submission state separate: values in the form library, submission state as `idle | submitting | success | error`.

## 10. Safe narrowing examples

```ts
// Guard instead of non-null assertion
if (!selectedOrder) return null;
return <OrderSummary order={selectedOrder} />;

// Array index access with noUncheckedIndexedAccess
const firstProduct = products[0];
if (!firstProduct) return <EmptyState />;
```

## 11. Tightening an existing project

1. Turn on/verify `strict: true` first; record the error count baseline.
2. Enable extra flags (`noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`) one at a time, fixing errors in focused PRs or only enforcing them for new code via lint/PR review.
3. Ban `any` and `@ts-ignore` in lint for new code, remove suppressions in touched files.
4. Add schema parsing at the highest-value boundaries first: auth/user, payments/orders, forms, env.
5. Do not enable flags without running the full typecheck and tests; never commit `// @ts-nocheck`.
