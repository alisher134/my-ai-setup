# Data and State Patterns

Reference for the `state-and-data` skill. Use the libraries already present in the project; examples below illustrate patterns, not mandatory dependencies.

## 1. Server state via a query layer

```ts
// entities/order/api/orderService.ts — typed boundary
export async function fetchOrders(): Promise<Order[]> {
  const response = await fetch('/api/orders');
  if (!response.ok) throw new Error('Failed to load orders');
  return orderListSchema.parse(await response.json());
}
```

```ts
// entities/order/model/orderQueries.ts — keys + query options in one place
import { queryOptions } from '@tanstack/react-query';
import { fetchOrders } from '../api/orderService';

export const orderKeys = {
  all: ['orders'] as const,
  list: (status: OrderFilter) => [...orderKeys.all, 'list', status] as const,
};

export function ordersQueryOptions(status: OrderFilter) {
  return queryOptions({
    queryKey: orderKeys.list(status),
    queryFn: fetchOrders,
    select: (orders) => getVisibleOrders(orders, status),
  });
}
```

```tsx
// pages/orders/ui/OrdersPage.tsx — UI reads query state, no effects or fetches
export function OrdersPage() {
  const [filter, setFilter] = useOrderFilterParam();
  const { data: orders, isPending, isError, refetch } = useQuery(
    ordersQueryOptions(filter),
  );

  if (isPending) return <OrdersSkeleton />;
  if (isError) return <ErrorPanel onRetry={() => refetch()} />;
  if (orders.length === 0) return <OrdersEmpty />;

  return (
    <OrdersLayout>
      <OrderFilters value={filter} onChange={setFilter} />
      <OrdersList orders={orders} />
    </OrderLayout>
  );
}
```

For non-query projects, wrap the service in a focused hook with cancellation and an explicit state union; do not scatter `fetch` + `setState` across components.

## 2. When the project has no query library

```ts
type OrdersState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'success'; orders: Order[] };

export function useOrders(): OrdersState {
  const [state, setState] = useState<OrdersState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();

    fetchOrders({ signal: controller.signal })
      .then((orders) => setState({ status: 'success', orders }))
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: 'error', message: getErrorMessage(error) });
      });

    return () => controller.abort();
  }, []);

  return state;
}
```

If the same pattern appears in several places, prefer adding the query library with the team's agreement instead of duplicating manual caches.

## 3. URL state for filters and pagination

```ts
// features/order-filters/model/useOrderFilterParam.ts
import { useSearchParams } from 'react-router-dom';

const ORDER_FILTERS = ['all', 'paid', 'shipped'] as const;
export type OrderFilter = (typeof ORDER_FILTERS)[number];

function parseFilter(value: string | null): OrderFilter {
  return ORDER_FILTERS.find((filter) => filter === value) ?? 'all';
}

export function useOrderFilterParam() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = parseFilter(searchParams.get('status'));

  function setFilter(nextFilter: OrderFilter) {
    const nextParams = new URLSearchParams(searchParams);
    if (nextFilter === 'all') nextParams.delete('status');
    else nextParams.set('status', nextFilter);
    nextParams.delete('page');
    setSearchParams(nextParams, { replace: true });
  }

  return [filter, setFilter] as const;
}
```

- Parse defensively, default invalid values, reset dependent params (page) when filters change.
- Read URL state as the source of truth; do not copy it into `useState` and sync back with effects.

Next.js App Router variant: `useSearchParams` + `router.replace` / `router.push` in a client component; server components read `searchParams` after awaiting them per the installed Next.js version. Keep parsing/validation in a shared pure helper.

## 4. Context boundaries

```tsx
interface ThemeContextValue {
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => readStoredTheme());
  const value = useMemo(() => ({ theme, setTheme }), [theme]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used within ThemeProvider');
  return value;
}
```

- Split contexts by concern (theme, auth, i18n) rather than one AppContext.
- Memoize context values or keep state that changes often out of broad providers.
- For state used in one subtree, prefer local state or composition (`children`, slots) over context.

## 5. Derived values, not duplicated state

```tsx
// Bad
const [total, setTotal] = useState(0);
useEffect(() => {
  setTotal(items.reduce((sum, item) => sum + item.price * item.quantity, 0));
}, [items]);

// Good: compute during render, extract pure rule
const total = calculateCartTotal(items);
```

Expensive derivations can use `useMemo` with real dependencies, but only after the pure function exists and measurement justifies it.

## 6. Race conditions and stale responses

- Query libraries deduplicate and cancel/ignore stale requests using keys; realtime data needs explicit invalidation on websocket events.
- Manual fetch hooks must either use `AbortController` or an `isCancelled` flag in cleanup (see above).
- Debounced search: cancel the previous request on new input, ignore out-of-order responses, show loading only when useful (avoid flashing skeletons on every keystroke).

## 7. Optimistic updates with rollback (when UX benefits)

```ts
const mutation = useMutation({
  mutationFn: addToCart,
  onMutate: async (product) => {
    await queryClient.cancelQueries({ queryKey: cartKeys.all });
    const previousCart = queryClient.getQueryData<Cart>(cartKeys.all);
    queryClient.setQueryData<Cart>(cartKeys.all, (cart) =>
      cart ? addProductToCart(cart, product) : cart,
    );
    return { previousCart };
  },
  onError: (_error, _product, context) => {
    if (context?.previousCart) {
      queryClient.setQueryData(cartKeys.all, context.previousCart);
    }
    showErrorToast('Could not add product to cart');
  },
  onSettled: () => {
    queryClient.invalidateQueries({ queryKey: cartKeys.all });
  },
});
```

Use only for fast, easily reversible interactions; otherwise show pending state and wait for the server.

## 8. Form state and URL/query state

- Form drafts are local to the form unless a multi-step wizard needs lifted state; use the `forms-validation` skill.
- After a mutation, update/invalidate the affected queries and close/reset the form intentionally; never leave stale query data hidden behind a modal.
- On logout, clear query cache and stores that hold user data (`queryClient.clear()`), and redirect.

## 9. Testing state and data

- Test hooks via `renderHook` with MSW handlers; test URL state by rendering with `MemoryRouter` initial entries and asserting the search params after interactions.
- Test that stale responses are ignored if you own cancellation logic (delayed handlers in MSW + fake timers or deferred promises).
- Component tests assert loading, error, empty and success states through visible UI; no assertions on internal hook state when avoidable.

## 10. Placement in an FSD project

```text
entities/order/
  api/orderService.ts           # network + validation
  model/orderQueries.ts         # query keys/options (or repository)
  model/useOrders.ts            # page-facing hook when needed
  model/order.ts, orderRules.ts # domain types and pure rules
features/order-filters/
  model/useOrderFilterParam.ts  # URL state hook
  ui/OrderFilters.tsx
shared/api/httpClient.ts        # base client, auth headers, error normalization
```

Readability-first inside: small hooks with explicit return objects; pure rules separate from React; no component directly calling `fetch`.
