# Examples and Anti-Patterns

Concrete bad-versus-good examples for the Readability First skill, followed by a full case study of turning one overloaded component into a readable feature.

## Quick bad-versus-good gallery

### 1. Nested conditionals and magic numbers

Bad:

```ts
function getTrialDays(user: User | null): number {
  if (user) {
    if (user.subscription) {
      if (user.subscription.plan === 'pro') {
        if (user.subscription.status === 'active') {
          return 30;
        }
      }
    }
  }
  return 14;
}
```

Good:

```ts
const PRO_TRIAL_DAYS = 30;
const DEFAULT_TRIAL_DAYS = 14;

function getTrialDays(user: User | null): number {
  if (!user?.subscription) return DEFAULT_TRIAL_DAYS;

  const isActivePro =
    user.subscription.plan === 'pro' && user.subscription.status === 'active';

  return isActivePro ? PRO_TRIAL_DAYS : DEFAULT_TRIAL_DAYS;
}
```

### 2. Derived state stored in state

Bad:

```tsx
const [fullName, setFullName] = useState('');

useEffect(() => {
  setFullName(`${user.firstName} ${user.lastName}`);
}, [user.firstName, user.lastName]);
```

Good:

```tsx
const fullName = `${user.firstName} ${user.lastName}`;
```

No effect, no duplicate source of truth, no frame where the name is stale.

### 3. API call and calculation inside a component

Bad:

```tsx
useEffect(() => {
  fetch('/api/cart')
    .then((response) => response.json())
    .then((items) => {
      setTotal(
        items.reduce(
          (sum: number, item: any) => sum + item.price * item.quantity,
          0,
        ),
      );
    });
}, []);
```

Good: separate the three responsibilities.

```ts
// features/cart/services/cartService.ts — network only
export async function fetchCartItems(): Promise<CartItem[]> {
  const response = await fetch('/api/cart');
  if (!response.ok) throw new Error('Failed to load cart');
  return response.json();
}

// features/cart/cartRules.ts — pure calculation, unit-testable
export function calculateCartTotal(items: CartItem[]): number {
  return items.reduce(
    (total, item) => total + item.price * item.quantity,
    0,
  );
}

// features/cart/hooks/useCartTotal.ts — wires the service to React state
export function useCartTotal() {
  // loads items through fetchCartItems, exposes { total, isLoading, error }
}
```

### 4. Comments explaining code that should explain itself

Bad:

```tsx
// check if the button should be shown
if (u.r === 2 && u.s !== 0) {
  return <Button>Billing</Button>;
}
```

Good:

```tsx
const canManageBilling =
  user.role === 'admin' && user.subscription.status !== 'cancelled';

if (!canManageBilling) return null;
return <Button>Billing</Button>;
```

### 5. Over-fragmentation is not separation of concerns

Bad — six files for one small card, every file needs a jump to understand the whole:

```text
ProductCard.tsx
ProductCardTitle.tsx
ProductCardPrice.tsx
ProductCardStock.tsx
formatProductCardTitle.ts
productCardConstants.ts
```

Good — one readable component with a local display helper; shared pieces are extracted only when another component actually reuses them:

```tsx
// features/products/components/ProductCard.tsx
export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const stockNote = getStockNote(product.stock);
  // title, price, button...
}

function getStockNote(stock: number): string | null {
  if (stock <= 0) return 'Out of stock';
  if (stock < LOW_STOCK_THRESHOLD) return `Only ${stock} left`;
  return null;
}
```

### 6. Boolean explosion instead of composition

Bad:

```tsx
<Modal
  hasHeader
  showFooter
  isWide
  isDismissible
  headerTitle="Edit profile"
  footerButtonLabel="Save"
  onFooterButtonClick={save}
/>
```

Good:

```tsx
<Modal size="wide" onClose={close}>
  <ModalHeader>Edit profile</ModalHeader>
  <ProfileForm id="profile-form" onSubmit={save} />
  <ModalFooter>
    <Button type="submit" form="profile-form">Save</Button>
  </ModalFooter>
</Modal>
```

Each piece is explicit in the composition and can be changed without adding another boolean prop.

## Case study: one overloaded page becomes a readable feature

### Before: `OrdersPage.tsx`

One component fetches data, decides business rules, filters, calculates totals, formats dates, spells status labels and renders the page.

```tsx
import { useEffect, useState } from 'react';

export function OrdersPage() {
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState('all');

  useEffect(() => {
    setLoading(true);
    fetch('/api/orders')
      .then((res) => res.json())
      .then((data) => {
        // keep only paid or shipped
        const good = data.filter(
          (o: any) => o.status === 'paid' || o.status === 'shipped',
        );
        setOrders(good);
        setLoading(false);
      })
      .catch(() => {
        setErr('Something went wrong');
        setLoading(false);
      });
  }, []);

  // filter orders by tab
  const shown = orders.filter((o) => {
    if (tab === 'all') {
      return true;
    } else if (tab === 'paid') {
      return o.status === 'paid';
    } else {
      return o.status === 'shipped';
    }
  });

  let sum = 0;
  for (const o of shown) {
    sum += o.total;
  }

  if (loading) return <div>Loading...</div>;
  if (err) return <div>{err}</div>;

  return (
    <div className="orders">
      <h1>My orders</h1>
      <div>
        <button onClick={() => setTab('all')}>All</button>
        <button onClick={() => setTab('paid')}>Paid</button>
        <button onClick={() => setTab('shipped')}>Shipped</button>
      </div>
      <p>Total: ${sum.toFixed(2)}</p>
      {shown.length === 0 ? (
        <p>No orders</p>
      ) : (
        <ul>
          {shown.map((o) => (
            <li key={o.id}>
              <span>#{o.id}</span>
              <span>
                {o.status === 'paid'
                  ? 'Paid'
                  : o.status === 'shipped'
                    ? 'Shipped'
                    : 'Unknown'}
              </span>
              <span>${o.total.toFixed(2)}</span>
              <span>{new Date(o.createdAt).toLocaleDateString()}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
```

Problems to fix:

- `any[]` hides the data contract; statuses and filters are raw strings.
- Network request lives in an effect inside the view; no request cancellation; failure is collapsed into one message.
- Business rules (which orders are visible, filtering, totals) are mixed into the request callback and JSX.
- Data is filtered twice: first in the fetch callback, then again for tabs, with a copy-pasted status check.
- Display logic uses nested ternaries and magic formatting; buttons do not expose `aria-pressed`.
- Comments describe what the code is already doing wrong instead of the code explaining itself.

### After: boundaries and files

```text
features/orders/
  components/
    OrderHistoryPage.tsx
    OrderFilters.tsx
    OrderList.tsx
    OrderRow.tsx
  hooks/
    useOrderHistory.ts
    useOrderFilters.ts
  services/
    orderService.ts
  orderTypes.ts
  orderConstants.ts
  orderRules.ts
```

#### Types and constants

```ts
// orderTypes.ts
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled';
export type OrderFilter = 'all' | 'paid' | 'shipped';

export interface Order {
  id: string;
  status: OrderStatus;
  total: number;
  createdAt: string;
}

// orderConstants.ts
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
};

export const ORDER_FILTERS: ReadonlyArray<{ value: OrderFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'paid', label: 'Paid' },
  { value: 'shipped', label: 'Shipped' },
];
```

#### Pure rules

```ts
// orderRules.ts
import type { Order, OrderFilter } from './orderTypes';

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

#### Service and hooks

```ts
// services/orderService.ts
import type { Order } from '../orderTypes';

export async function fetchOrders(): Promise<Order[]> {
  const response = await fetch('/api/orders');
  if (!response.ok) throw new Error('Failed to load orders');
  return response.json();
}

// hooks/useOrderHistory.ts
import { useEffect, useState } from 'react';
import { fetchOrders } from '../services/orderService';
import type { Order } from '../orderTypes';

interface UseOrderHistoryResult {
  orders: Order[];
  isLoading: boolean;
  error: string | null;
}

export function useOrderHistory(): UseOrderHistoryResult {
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

// hooks/useOrderFilters.ts
import { useMemo, useState } from 'react';
import { getVisibleOrders, sumOrderTotals } from '../orderRules';
import type { Order, OrderFilter } from '../orderTypes';

interface UseOrderFiltersResult {
  activeFilter: OrderFilter;
  visibleOrders: Order[];
  visibleTotal: number;
  setActiveFilter: (filter: OrderFilter) => void;
}

export function useOrderFilters(orders: Order[]): UseOrderFiltersResult {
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

In a project with a query library or server loaders, loading belongs there instead of an effect-based hook; the component and rules stay the same.

#### Presentation

```tsx
// components/OrderHistoryPage.tsx
import { useOrderFilters } from '../hooks/useOrderFilters';
import { useOrderHistory } from '../hooks/useOrderHistory';
import { formatPrice } from '../../../shared/lib/formatPrice';
import { OrderFilters } from './OrderFilters';
import { OrderList } from './OrderList';

export function OrderHistoryPage() {
  const { orders, isLoading, error } = useOrderHistory();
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

// components/OrderFilters.tsx
import { ORDER_FILTERS } from '../orderConstants';
import type { OrderFilter } from '../orderTypes';

interface OrderFiltersProps {
  activeFilter: OrderFilter;
  onFilterChange: (filter: OrderFilter) => void;
}

export function OrderFilters({ activeFilter, onFilterChange }: OrderFiltersProps) {
  return (
    <div role="group" aria-label="Filter orders">
      {ORDER_FILTERS.map((filter) => (
        <button
          key={filter.value}
          type="button"
          aria-pressed={filter.value === activeFilter}
          onClick={() => onFilterChange(filter.value)}
        >
          {filter.label}
        </button>
      ))}
    </div>
  );
}

// components/OrderList.tsx
import { OrderRow } from './OrderRow';
import type { Order } from '../orderTypes';

export function OrderList({ orders }: { orders: Order[] }) {
  if (orders.length === 0) return <p>No orders</p>;

  return (
    <ul>
      {orders.map((order) => (
        <OrderRow key={order.id} order={order} />
      ))}
    </ul>
  );
}

// components/OrderRow.tsx
import { ORDER_STATUS_LABELS } from '../orderConstants';
import type { Order } from '../orderTypes';
import { formatDate } from '../../../shared/lib/formatDate';
import { formatPrice } from '../../../shared/lib/formatPrice';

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

### What improved

- **Readable top to bottom:** `OrderHistoryPage` now shows exactly what the screen does: load, derive filter state, show loading/error, compose header, filters, total and list.
- **Clear boundaries:** network (`orderService`), pure rules (`orderRules`), reusable state (`hooks`), display (`components`), vocabulary (`orderTypes`/`orderConstants`).
- **Testability:** `isVisibleOrder`, `getVisibleOrders` and `sumOrderTotals` can be unit-tested without React; the service can be tested without UI; components can be tested through roles and text.
- **Lower cognitive load:** no nested ternaries, no `any`, no magic strings, no comments narrating bad code; filter buttons expose state with `aria-pressed`.
- **Bug surface reduced:** filtering rules exist once, derived total is computed from visible orders, effect cancels stale updates.
- **No over-splitting:** `OrderRow` exists because it names a visual unit and keeps `OrderList` small; we did not create a file per `<span>` or a generic `BaseList` abstraction.

Apply the same reasoning to your own code: name the responsibilities, move each to the module that should own it, keep the entry file short enough to read in one pass, and stop when the next split would add more jumping than clarity.
