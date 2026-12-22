# FSD Examples

Practical examples for the `fsd-architecture` skill. Every example is also governed by the `readability-first` skill: FSD decides the folder and imports, readability-first decides how the code inside each file is written.

## 1. Typical FSD project tree

```text
src/
├── app/
│   ├── routes/
│   ├── providers/
│   ├── styles/
│   └── entrypoint/
├── pages/
│   ├── orders/
│   │   ├── ui/
│   │   │   ├── OrdersPage.tsx
│   │   │   └── OrderList.tsx
│   │   └── index.ts
│   └── products/
│       ├── ui/ProductsPage.tsx
│       └── index.ts
├── widgets/
│   └── app-header/
│       ├── ui/AppHeader.tsx
│       └── index.ts
├── features/
│   ├── add-to-cart/
│   │   ├── ui/AddToCartButton.tsx
│   │   ├── model/useAddToCart.ts
│   │   ├── api/addToCart.ts
│   │   └── index.ts
│   └── order-filters/
│       ├── ui/OrderFilters.tsx
│       ├── model/useOrderFilters.ts
│       ├── config/orderFilters.ts
│       └── index.ts
├── entities/
│   ├── order/
│   │   ├── api/orderService.ts
│   │   ├── config/orderLabels.ts
│   │   ├── model/
│   │   │   ├── order.ts
│   │   │   ├── orderRules.ts
│   │   │   └── useOrders.ts
│   │   ├── ui/OrderRow.tsx
│   │   └── index.ts
│   └── product/
│       └── ...
└── shared/
    ├── api/httpClient.ts
    ├── config/env.ts
    ├── lib/formatPrice.ts
    ├── lib/formatDate.ts
    └── ui/
        └── button/
            ├── Button.tsx
            └── index.ts
```

This is an illustration, not a required set. A small project may only have `app`, `pages`, `shared`; the layer folder may live under `src/` or at the repository root depending on the project.

## 2. Import direction: good versus bad

```ts
// pages/orders/ui/OrdersPage.tsx — good: page composes features and entities
import { OrderRow, useOrders } from '@/entities/order';
import { OrderFilters, useOrderFilters } from '@/features/order-filters';
import { formatPrice } from '@/shared/lib/formatPrice';
```

```ts
// features/order-filters/model/useOrderFilters.ts — good: feature uses a lower layer
import { getVisibleOrders, sumOrderTotals } from '@/entities/order';
import type { Order, OrderFilter } from '@/entities/order';
```

Bad imports and why:

```ts
// 1. Upward import: feature knows about a page
import { OrdersPage } from '@/pages/orders'; // forbidden: features -> pages

// 2. Same-layer slice import
import { AddToCartButton } from '@/features/add-to-cart'; // inside features/order-filters — forbidden without a deliberate strategy

// 3. Deep import into another slice instead of its public API
import { useOrders } from '@/entities/order/model/useOrders'; // forbidden
import { useOrders } from '@/entities/order'; // good

// 4. Importing another slice's internals from an entity
import { Order } from '@/entities/order/@x/order';
// good: entities/order exposes @x only when an explicit entity cross-import was designed and documented
```

## 3. Slice anatomy with readability-first inside

### Entity: `entities/order`

```ts
// model/order.ts — domain types, no React
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled';
export type OrderFilter = 'all' | 'paid' | 'shipped';

export interface Order {
  id: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
}
```

```ts
// model/orderRules.ts — pure business rules, unit-testable without React
import type { Order, OrderFilter } from './order';

export function isVisibleOrder(order: Order): boolean {
  return order.status === 'paid' || order.status === 'shipped';
}

export function getVisibleOrders(orders: Order[], filter: OrderFilter): Order[] {
  const visibleOrders = orders.filter(isVisibleOrder);
  if (filter === 'all') return visibleOrders;
  return visibleOrders.filter((order) => order.status === filter);
}

export function sumOrderTotals(orders: Order[]): number {
  return orders.reduce((total, order) => total + order.total, 0);
}
```

```ts
// api/orderService.ts — network only, typed, no React
import type { Order } from '../model/order';

export async function fetchOrders(): Promise<Order[]> {
  const response = await fetch('/api/orders');
  if (!response.ok) throw new Error('Failed to load orders');
  return response.json();
}
```

```ts
// model/useOrders.ts — stateful hook, one responsibility, cancellation on unmount
import { useEffect, useState } from 'react';
import { fetchOrders } from '../api/orderService';
import type { Order } from './order';

interface UseOrdersResult {
  orders: Order[];
  isLoading: boolean;
  error: string | null;
}

export function useOrders(): UseOrdersResult {
  const [orders, setOrders] = useState<Order[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isCancelled = false;

    fetchOrders()
      .then((loadedOrders) => {
        if (!isCancelled) setOrders(loadedOrders);
      })
      .catch(() => {
        if (!isCancelled) setError('Failed to load orders');
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, []);

  return { orders, isLoading, error };
}
```

```ts
// config/orderLabels.ts — named constants, no logic
import type { OrderStatus } from '../model/order';

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
};
```

```tsx
// ui/OrderRow.tsx — presentation only; formats through shared helpers
import { formatDate } from '@/shared/lib/formatDate';
import { formatPrice } from '@/shared/lib/formatPrice';
import { ORDER_STATUS_LABELS } from '../config/orderLabels';
import type { Order } from '../model/order';

export function OrderRow({ order }: { order: Order }) {
  return (
    <li>
      <span>#{order.id}</span>
      <span>{ORDER_STATUS_LABELS[order.status]}</span>
      <span>{formatPrice(order.total)}</span>
      <span>{formatDate(order.createdAt)}</span>
    </li>
  );
}
```

```ts
// index.ts — thin, explicit public API of the entity
export { useOrders } from './model/useOrders';
export { getVisibleOrders, isVisibleOrder, sumOrderTotals } from './model/orderRules';
export { ORDER_STATUS_LABELS } from './config/orderLabels';
export { OrderRow } from './ui/OrderRow';
export type { Order, OrderFilter, OrderStatus } from './model/order';
```

Why this works: FSD puts everything order-related into one entity slice with clear segments; readability-first keeps each file small, named by intent and testable. `ui/` contains no fetching, `api/` no React, `model/` no JSX.

### Feature: `features/order-filters`

Justified because order filtering is reused on multiple pages (orders page and dashboard). If it were used on one page only, it would stay inside that page slice.

```text
features/order-filters/
├── ui/OrderFilters.tsx
├── model/useOrderFilters.ts
├── config/orderFilters.ts
└── index.ts
```

```ts
// model/useOrderFilters.ts — composes entity rules and React state
import { useMemo, useState } from 'react';
import { getVisibleOrders, sumOrderTotals } from '@/entities/order';
import type { Order, OrderFilter } from '@/entities/order';

export function useOrderFilters(orders: Order[]) {
  const [activeFilter, setActiveFilter] = useState<OrderFilter>('all');
  const visibleOrders = useMemo(
    () => getVisibleOrders(orders, activeFilter),
    [orders, activeFilter],
  );
  const visibleTotal = useMemo(
    () => sumOrderTotals(visibleOrders),
    [visibleOrders],
  );

  return { activeFilter, visibleOrders, visibleTotal, setActiveFilter };
}
```

```ts
// index.ts — only what pages/widgets actually need
export { OrderFilters } from './ui/OrderFilters';
export { useOrderFilters } from './model/useOrderFilters';
```

### Page: `pages/orders`

```tsx
// ui/OrdersPage.tsx — composition and page states only
import { useOrders } from '@/entities/order';
import { OrderFilters, useOrderFilters } from '@/features/order-filters';
import { formatPrice } from '@/shared/lib/formatPrice';
import { OrderList } from './OrderList';

export function OrdersPage() {
  const { orders, isLoading, error } = useOrders();
  const { activeFilter, visibleOrders, visibleTotal, setActiveFilter } =
    useOrderFilters(orders);

  if (isLoading) return <p>Loading orders…</p>;
  if (error) return <p role="alert">{error}</p>;

  return (
    <main>
      <h1>My orders</h1>
      <OrderFilters
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
      />
      <p>Total: {formatPrice(visibleTotal)}</p>
      <OrderList orders={visibleOrders} />
    </main>
  );
}
```

```ts
// index.ts
export { OrdersPage } from './ui/OrdersPage';
```

`OrderList` lives in `pages/orders/ui/OrderList.tsx` because only this page uses it; it imports `OrderRow` from the entity public API. If another page started reusing `OrderList`, it would be promoted to `widgets/order-list` or an entity UI export.

## 4. Composing independent features without cross-imports

When two features need to interact, compose them in an upper layer (`pages`, `widgets`, `app`) via props, children, slots or render props.

```tsx
// pages/post/ui/PostPage.tsx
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

`features/comment-list` does not import the avatar feature; the page injects the avatar component through a render prop. The two features stay independent and are composed in the upper layer.

## 5. `@x` cross-import between entities

Use only when one entity's data truly contains another entity and the relationship should be explicit.

```ts
// entities/song/model/song.ts
import type { Artist } from '@/entities/artist/@x/song';

export interface Song {
  id: string;
  title: string;
  artist: Artist;
}
```

```ts
// entities/artist/@x/song.ts — public API for entities/song only
export type { Artist } from '../model/artist';
```

Do not turn `@x` into a generic re-export of the whole entity; keep it to the types/functions the other entity actually needs.

## 6. Before and after: migrating a messy page to FSD + readability-first

### Before

```text
src/
├── pages/OrdersPage.tsx      # fetch, filtering, totals, labels, row markup — all in one file
├── helpers.ts                # formatPrice, formatDate, getVisibleOrders mixed together
└── App.tsx
```

`OrdersPage.tsx` has the same problems described in readability-first (raw fetch in an effect, `any`, nested ternaries, business rules in JSX). FSD violations: no layers, shared helpers mixed with domain rules, route file at the wrong level.

### After

```text
src/
├── app/
│   └── routes/router.tsx     # imports OrdersPage from '@/pages/orders'
├── pages/
│   └── orders/
│       ├── ui/
│       │   ├── OrdersPage.tsx
│       │   └── OrderList.tsx
│       └── index.ts
├── features/
│   └── order-filters/
│       ├── ui/OrderFilters.tsx
│       ├── model/useOrderFilters.ts
│       ├── config/orderFilters.ts
│       └── index.ts
├── entities/
│   └── order/
│       ├── api/orderService.ts
│       ├── config/orderLabels.ts
│       ├── model/order.ts
│       ├── model/orderRules.ts
│       ├── model/useOrders.ts
│       ├── ui/OrderRow.tsx
│       └── index.ts
└── shared/
    ├── lib/formatPrice.ts
    ├── lib/formatDate.ts
    └── api/httpClient.ts
```

### Migration steps (incremental, behavior-preserving)

1. **Load readability-first** and run its recon: inspect existing behavior, tests and helpers. Run baseline typecheck/lint/tests.
2. **Extract generic helpers into `shared/lib`:** move `formatPrice` and `formatDate` into separate pure modules; keep behavior identical.
3. **Create `entities/order`:** move domain types to `model/order.ts`, pure rules (`isVisibleOrder`, `getVisibleOrders`, `sumOrderTotals`) to `model/orderRules.ts`, the `fetchOrders` request to `api/orderService.ts`, stateful loading into `model/useOrders.ts`, order labels into `config/orderLabels.ts`, row markup into `ui/OrderRow.tsx`; expose a minimal `index.ts`. Update tests to cover pure rules.
4. **Extract `features/order-filters`** once filters are reused across pages: `OrderFilters` UI + `useOrderFilters` + `ORDER_FILTERS` config; it imports only public APIs of `entities/order`.
5. **Slim `pages/orders`:** the page composes `useOrders`, `useOrderFilters`, `OrderFilters` and a page-local `OrderList`; its `index.ts` exports `OrdersPage`.
6. **Update `app/routes`** to import `OrdersPage` from `@/pages/orders`.
7. **Resolve imports gradually:** search for `../../` climbs and deep imports inside the touched area; replace them with public API imports through the alias.
8. **Verify:** run typecheck, lint, tests, build/e2e if available, and the FSD linter (for example Steiger) if configured; read the changed files with the readability-first self-review checklist.

What did **not** happen: no big-bang rewrite of the whole app, no new layers without code, no file created "for FSD" without responsibility, and no readability-first rules dropped inside the new slice.

## 7. Quick bad-versus-good recap

| Bad | Good |
| --- | --- |
| `features/cart/model/cart.ts` imports `features/product/model/product.ts` | Move shared domain into `entities/product`; cart feature uses entity public API or page composes both |
| `pages/home/ui/HomePage.tsx` imports `features/auth/ui/LoginForm.tsx` directly | Import `{ LoginForm }` from `@/features/auth` (slice public API) |
| `features/auth/index.ts` does `export * from './model/auth'` | Explicit named re-exports of only the public surface |
| `features/auth/ui/index.ts`, `features/auth/model/index.ts` | No index files inside segments; only slice root `index.ts` |
| `features/auth/ui/AuthForm.tsx` calls `fetch('/api/login')` | Request in `features/auth/api/login.ts`; hook in `model/`; component renders and calls props/hook |
| Put a one-page-only `OrdersPage` helper into `shared/lib` | Keep it inside `pages/orders/` until genuinely reusable |
| Create `entities/order`, `entities/order-item`, `entities/order-status` for a tiny app | One `entities/order` slice with clear internal files |
| Create `processes/checkout` | Keep the flow in `features/checkout` or compose in `app` / pages |
| Rewrite the whole app into FSD in one PR | Migrate touched areas incrementally, keeping checks green |
