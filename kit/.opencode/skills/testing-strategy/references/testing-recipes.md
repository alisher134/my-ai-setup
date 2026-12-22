# Testing Recipes and Setup

Reference for the `testing-strategy` skill. Use the project's existing tools first; examples below use Vitest, Testing Library, MSW and Playwright, which are the common defaults for React and TypeScript projects.

## 1. Suggested setup

```ts
// vite.config.ts (or vitest.config.ts)
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
    clearMocks: true,
  },
});
```

```ts
// src/test/setup.ts
import '@testing-library/jest-dom/vitest';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { server } from './server';

// MSW 2 uses `onUnhandledRequest: 'error'`; MSW 3 renamed it to `onUnhandledFrame`.
// Check the installed version's types and use the matching option.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
```

```ts
// src/test/server.ts
import { setupServer } from 'msw/node';

export const server = setupServer();
```

Keep the setup file small. Add global polyfills for browser APIs only when the project needs them (for example `matchMedia`, `ResizeObserver`, `scrollTo`) and keep them in `src/test/` as test-only utilities.

## 2. Component test: data states and interaction

```tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/server';
import { ProductsPage } from './ProductsPage';

describe('ProductsPage', () => {
  it('renders loaded products', async () => {
    server.use(
      http.get('/api/products', () =>
        HttpResponse.json([makeProduct({ title: 'Desk lamp' })]),
      ),
    );

    render(<ProductsPage />);

    expect(await screen.findByRole('heading', { name: 'Desk lamp' })).toBeInTheDocument();
  });

  it('shows an error message when loading fails', async () => {
    server.use(
      http.get('/api/products', () => new HttpResponse(null, { status: 500 })),
    );

    render(<ProductsPage />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Failed to load products');
  });

  it('lets the user filter products', async () => {
    const user = userEvent.setup();
    server.use(
      http.get('/api/products', () =>
        HttpResponse.json([
          makeProduct({ title: 'Desk lamp' }),
          makeProduct({ title: 'Office chair' }),
        ]),
      ),
    );

    render(<ProductsPage />);
    await screen.findByRole('heading', { name: 'Desk lamp' });

    await user.type(screen.getByLabelText('Search products'), 'chair');

    expect(screen.queryByRole('heading', { name: 'Desk lamp' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Office chair' })).toBeInTheDocument();
  });
});
```

```ts
// src/test/factories.ts — minimal data, override only what matters
import type { Product } from '@/entities/product';

export function makeProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: 'product-1',
    title: 'Test product',
    price: 1000,
    stock: 5,
    imageUrl: '/placeholder.png',
    ...overrides,
  };
}
```

## 3. Form test with validation and server error

```tsx
it('shows validation errors and keeps values on server failure', async () => {
  const user = userEvent.setup();
  server.use(
    http.post('/api/orders', () =>
      HttpResponse.json(
        { fieldErrors: { phone: 'Phone is already used' } },
        { status: 422 },
      ),
    ),
  );

  render(<CheckoutForm />);

  await user.click(screen.getByRole('button', { name: 'Place order' }));
  expect(screen.getByText('Enter your phone number')).toBeInTheDocument();
  expect(screen.getByLabelText('Phone')).toHaveAttribute('aria-invalid', 'true');

  await user.type(screen.getByLabelText('Phone'), '+1 555 0100');
  await user.click(screen.getByRole('button', { name: 'Place order' }));

  expect(await screen.findByText('Phone is already used')).toBeInTheDocument();
  expect(screen.getByLabelText('Phone')).toHaveValue('+1 555 0100');
  expect(screen.getByRole('button', { name: 'Place order' })).toBeEnabled();
});
```

## 4. Hook / state test

```tsx
import { act, renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { server } from '../../test/server';

it('loads orders and exposes an error state', async () => {
  server.use(
    http.get('/api/orders', () => new HttpResponse(null, { status: 503 })),
  );

  const { result } = renderHook(() => useOrders());

  expect(result.current.isLoading).toBe(true);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.error).toBe('Failed to load orders');
  expect(result.current.orders).toEqual([]);
});
```

```tsx
it('filters visible orders by status', async () => {
  const orders = [
    makeOrder({ status: 'paid' }),
    makeOrder({ status: 'shipped' }),
    makeOrder({ status: 'pending' }),
  ];

  const { result } = renderHook(() => useOrderFilters(orders));

  act(() => result.current.setActiveFilter('shipped'));
  expect(result.current.visibleOrders).toHaveLength(1);
  expect(result.current.visibleOrders[0].status).toBe('shipped');
});
```

## 5. Provider wrapper test utility

```tsx
// src/test/renderWithProviders.tsx
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router-dom';

export function renderWithProviders(ui: ReactElement) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}
```

Keep one shared wrapper instead of repeating provider nesting in every test. Disable retries in tests so error paths fail fast and deterministically.

## 6. Playwright e2e example

```ts
// e2e/checkout.spec.ts
import { expect, test } from '@playwright/test';

test('a signed-in user can place an order', async ({ page }) => {
  await page.goto('/products');
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();

  await page.getByRole('article', { name: 'Desk lamp' }).getByRole('button', { name: 'Add to cart' }).click();
  await page.getByRole('link', { name: 'Cart' }).click();

  await expect(page.getByText('Desk lamp')).toBeVisible();
  await page.getByRole('button', { name: 'Checkout' }).click();
  await page.getByLabel('Phone').fill('+1 555 0100');
  await page.getByRole('button', { name: 'Place order' }).click();

  await expect(page.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
});
```

- Use role/label/text locators; avoid CSS selectors and fixed `waitForTimeout`.
- Authenticate through a reusable fixture (`storageState` or project's login helper), not copy-pasted UI login in every test.
- Keep e2e data isolated per test/worker, for example with a unique title prefix or seeded API fixture.

## 7. Fake timers and debounce

```tsx
it('updates results after the debounce delay', async () => {
  vi.useFakeTimers();
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  render(<SearchBox onSearch={onSearch} />);

  await user.type(screen.getByRole('searchbox'), 'lamp');
  expect(onSearch).not.toHaveBeenCalled();

  await act(async () => {
    vi.advanceTimersByTime(300);
  });

  expect(onSearch).toHaveBeenCalledWith('lamp');
  vi.useRealTimers();
});
```

Restore real timers even when an assertion fails — use `afterEach(() => vi.useRealTimers())` in the test file.

## 8. Testing accessibility behavior

```tsx
it('closes the dialog with Escape and returns focus', async () => {
  const user = userEvent.setup();
  render(<DeleteOrderDialog order={makeOrder()} />);

  await user.click(screen.getByRole('button', { name: 'Delete order' }));
  expect(screen.getByRole('dialog', { name: 'Delete order?' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();

  await user.keyboard('{Escape}');
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Delete order' })).toHaveFocus();
});
```

## 9. Test setup rules

- One setup file for global hooks and polyfills; no test logic in setup.
- Reset handlers/mocks/localStorage between tests; no shared mutable fixtures.
- Use `data-testid` only when no accessible query exists; add an accessible name instead of a test id whenever possible.
- Do not assert internal hook calls, store internals or CSS classes.
- Every error-path test should fail fast: disable query retries, avoid long real timeouts, use MSW error responses.
- When testing Next.js server components, test pure data functions separately and cover rendered routes with Playwright; test client islands with Testing Library and MSW.
