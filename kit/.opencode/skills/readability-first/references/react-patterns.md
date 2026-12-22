# React Patterns

React-specific guidance for the Readability First skill. The goal is components that are easy to scan and logic that can be understood and tested without rendering a screen.

## Component roles

| Kind | Responsibility | Examples |
| --- | --- | --- |
| Presentational component | Renders props as UI; owns local UI state only when it is purely visual (open/closed, hover) | `ProductCard`, `PriceTag`, `ConfirmDialog` |
| Page / container component | Composes the screen, calls hooks, wires callbacks, renders route-level loading/error/empty states | `ProductsPage`, `CheckoutPage` |
| Layout component | Positions regions and shared chrome; no data fetching or business rules | `DashboardLayout`, `AuthLayout` |
| UI primitive | Generic, reusable design-system building block | `Button`, `Input`, `Modal` |

A file that fetches, computes business rules, holds page state and renders a large tree is a God component. Split by responsibility, not by line count.

## Reading a component top to bottom

Use a predictable order inside a component so a reader always knows where to look:

1. Hooks (`useProducts`, `useProductFilters`, router hooks).
2. Derived values (pure calculations, formatted labels).
3. Event handlers and callbacks.
4. Early returns for loading, error or empty states.
5. JSX: composition of child components.

```tsx
export function ProductsPage() {
  const { products, isLoading, error } = useProducts();
  const { filters, visibleProducts, setSearch, setOnlyInStock } =
    useProductFilters(products);

  if (isLoading) return <PageSpinner label="Loading products…" />;
  if (error) return <PageError message={error} />;

  return (
    <main>
      <PageHeading>Products</PageHeading>
      <ProductFilters
        filters={filters}
        onSearchChange={setSearch}
        onOnlyInStockChange={setOnlyInStock}
      />
      <ProductList products={visibleProducts} />
    </main>
  );
}
```

This component has no fetch calls, no filtering logic, no magic labels. Each imported piece has one job.

## Presentational components

- Props fully describe what the component renders. No hidden data access.
- Keep JSX declarative: compute small display values above the JSX, or extract a child component when a branch has its own meaning.
- Avoid nested ternaries in JSX. Use early returns, a small component (`StockBadge`), or a lookup map.
- Give every interactive element a semantic role, accessible name and visible disabled state.
- Do not pass whole stores or API clients into presentational components; pass the data and callbacks they need.

```tsx
interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const isOutOfStock = product.stock <= 0;
  const stockNote = getStockNote(product.stock);

  return (
    <article>
      <img src={product.imageUrl} alt="" width={120} height={120} />
      <h2>{product.title}</h2>
      <p>{formatPrice(product.price)}</p>
      {stockNote && <p>{stockNote}</p>}
      <button
        type="button"
        disabled={isOutOfStock}
        onClick={() => onAddToCart(product)}
      >
        Add to cart
      </button>
    </article>
  );
}

function getStockNote(stock: number): string | null {
  if (stock <= 0) return 'Out of stock';
  if (stock < LOW_STOCK_THRESHOLD) return `Only ${stock} left`;
  return null;
}
```

`getStockNote` is a single-use display helper in the same file. Keeping it local is better than creating `getStockNote.ts`; extract it only when reused or tested separately.

## Custom hooks

Use a custom hook when logic involves state, effects, subscriptions or reusable orchestration of services.

- One hook, one responsibility. Names describe the capability: `useUserProfile`, `useAuthentication`, `useProductFilters`, `useCheckout`.
- Return an object with explicit field names: `{ user, isLoading, error, reload }` — not a positional tuple of six values.
- Do not return JSX from hooks. Do not hide unrelated features in a `useEverything` hook.
- Keep pure calculations in plain functions; the hook only wires them to React state/effects.
- Do not create a hook for a single `useState` used in one place; inline state is clearer.

```ts
interface ProductFilters {
  search: string;
  onlyInStock: boolean;
}

interface UseProductFiltersResult {
  filters: ProductFilters;
  visibleProducts: Product[];
  setSearch: (search: string) => void;
  setOnlyInStock: (onlyInStock: boolean) => void;
}

export function useProductFilters(products: Product[]): UseProductFiltersResult {
  const [filters, setFilters] = useState<ProductFilters>({
    search: '',
    onlyInStock: false,
  });

  const visibleProducts = useMemo(
    () => filterProducts(products, filters),
    [products, filters],
  );

  function setSearch(search: string) {
    setFilters((current) => ({ ...current, search }));
  }

  function setOnlyInStock(onlyInStock: boolean) {
    setFilters((current) => ({ ...current, onlyInStock }));
  }

  return { filters, visibleProducts, setSearch, setOnlyInStock };
}
```

`filterProducts` is a pure function in `productRules.ts`; it can be tested without React.

Other examples of clear hook boundaries:

- `useAuthentication()` — exposes `{ user, isAuthenticated, login, logout }`, delegates token/session work to `authService`, keeps UI components free of auth details.
- `useUserProfile(userId)` — fetches and exposes `{ profile, isLoading, error }`, handles cancellation; components render states.
- `useCheckout(cart)` — orchestrates checkout steps and submits through `checkoutService`; pure price and validation rules live in domain functions, not inside the hook body.

## Services

Services own communication with APIs and external systems. They are plain TypeScript modules: no React imports, no hooks, no JSX.

```ts
// features/products/services/productService.ts
import { productListSchema } from './productListSchema';

export async function fetchProducts(): Promise<Product[]> {
  const response = await fetch('/api/products');
  if (!response.ok) {
    throw new Error('Failed to load products');
  }
  const payload: unknown = await response.json();
  return productListSchema.parse(payload);
}
```

- One service per external concern (products, orders, authentication), not one generic `apiService`.
- Accept typed input objects and return typed results. Validate untrusted responses at the boundary when the project has a schema library.
- Normalize or translate transport errors into stable domain errors the calling hook can present.
- Keep URL builders, request options and mapping near the service; do not leak `fetch` or endpoint strings into components.
- Do not put React state or UI text selection inside the service.

## Domain rules

Business logic belongs in pure functions grouped by feature: pricing, discounts, filtering, sorting, permissions, validation, status transitions.

```ts
// features/products/productRules.ts
export function filterProducts(
  products: Product[],
  filters: ProductFilters,
): Product[] {
  const query = filters.search.trim().toLowerCase();
  return products
    .filter((product) => !filters.onlyInStock || product.stock > 0)
    .filter((product) => query === '' || product.title.toLowerCase().includes(query))
    .sort((first, second) => first.price - second.price);
}
```

Pure rules are easy to test, reuse on the server and read without React knowledge.

## State and effects

- **Derive during render.** Full name, filtered lists, totals, labels and "is empty" states are computed values, not `useState` + `useEffect` pairs.
- **Events handle events.** A click that submits a form should call a handler; it should not set a flag that a `useEffect` watches.
- **Effects only synchronize with the outside world:** subscriptions, timers, imperative DOM, analytics on mount, external widgets. Every effect cleans up.
- **Use the project's data layer.** If the project uses a query library, server components/loaders or a store, fetch through it. Do not add a parallel fetching mechanism in a component.
- **URL state for shareable view state:** filters, search, sort and pagination belong in the URL when users share or reload them; use the router's search-params API.
- **Colocate state.** Keep state in the component that owns it; lift only when a sibling needs it. Avoid one giant page-level state object when independent pieces can own their own state.
- **Prop drilling:** passing props one or two levels is fine and explicit. If the same value is threaded through many unrelated layers, prefer composition (`children`, slots, render props only if already idiomatic) or a focused context/provider that owns one concern. Do not reach for global state first.
- **Memoization is a performance tool:** add `memo`/`useMemo`/`useCallback` for measured problems or to preserve referential stability required by an effect/memo contract. Do not wrap everything by default.

## Composition and component APIs

- Prefer explicit variants and composition over piles of booleans:

```tsx
// Hard to reason about: 2^3 visual variants hidden in boolean props
<Button isPrimary isSmall isIconOnly isLoading />

// Clear: named variant and explicit composition
<IconButton variant="primary" size="small" aria-label="Submit order" />
```

- Use `children` and slots for layout flexibility instead of adding `headerContent`, `footerContent`, `rightSlot`, `showTopDivider` props.
- Group related props into objects only when it clarifies the contract (`filters`, `product`), not to reduce typing.
- Keep component files exporting the public component (and its public prop types). Internal helpers stay unexported.
- Split when a piece has its own responsibility, state, reuse or a meaningful name. Do not create one component per element; `<ProductTitle>` wrapping a single `<h2>` inside `ProductCard` adds indirection without meaning.

## Types, constants and configuration

- Shared types live with their domain or in a clearly named `types.ts`; avoid a global `types.ts` dumping ground.
- Derive prop types from the domain types (`Product`, `ProductFilters`) instead of duplicating shapes.
- No magic numbers or raw status strings in JSX. Define named constants and label maps:

```ts
export const LOW_STOCK_THRESHOLD = 5;

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'Awaiting payment',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
};
```

- Configuration (API base URL, feature limits, environment flags) is read in one config module; components and domain modules receive values they need.

## File and folder structure

- A feature folder may own its `components/`, `hooks/`, `services/`, `productRules.ts`, `productTypes.ts`, `constants.ts`. Create subfolders only when the feature has enough files to need them.
- Shared primitives, formatting helpers and infrastructure live outside feature folders under a shared area the project already uses.
- Keep import direction one way: `shared` → `features` → `pages/app`. A feature exposes a small public surface; other features do not import its internal components.
- Name component files after the component (`ProductCard.tsx`) and hooks after the hook (`useProducts.ts`).

## Testing by layer

- Pure rules (`filterProducts`, `calculateTotal`): unit tests without React.
- Hooks with complex behavior: test through a small harness or `renderHook` using the project's testing library.
- Presentational components: test user-visible behavior via roles, labels and text.
- Page composition: test the important flows and states (loading, empty, error, success) at the page level.
- Add tests for a bug before fixing it; keep tests readable with descriptive names and no implementation-detail assertions.

## React smells and fixes

| Smell | Fix |
| --- | --- |
| `useEffect` fetches data, then another `useEffect` reacts to it | One hook or query layer call; derive values during render |
| `useEffect(() => setFullName(first + last), [first, last])` | `const fullName = [first, last].filter(Boolean).join(' ')` or a pure formatter |
| Filtering, sorting and totals in JSX or handlers | Pure domain functions called from a hook or the component body |
| `fetch` inside a component or event handler for anything non-trivial | Service function called from a hook/loader |
| 15 props and 5 boolean flags on a component | Composition, slots, explicit subcomponents |
| One `useState` object for an entire page | State split by owner and purpose |
| Context created for data used in one branch | Props or composition; context for genuinely shared cross-cutting concerns |
| `useMemo` on every value | Measure; memoize only where it matters or stability is required |
| Loading/error/success checked with separate booleans | One status value or the query library's state |
| `key={index}` on reorderable lists | Stable domain id as key |
