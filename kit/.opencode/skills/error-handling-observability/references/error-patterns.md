# Error and Observability Patterns

Reference for the `error-handling-observability` skill. Adapt names/libraries to the project; do not add new dependencies without agreement.

## 1. Typed error shape and normalization

```ts
// shared/api/apiError.ts
export type ApiErrorCode =
  | 'network'
  | 'timeout'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'validation'
  | 'conflict'
  | 'rate_limited'
  | 'server'
  | 'unknown';

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    readonly status: number | null,
    message: string,
    readonly fieldErrors?: Record<string, string>,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = 'ApiError';
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}
```

```ts
// shared/api/httpClient.ts — one normalization point
export async function requestJson<T>(
  input: RequestInfo | URL,
  init: RequestInit,
  parse: (data: unknown) => T,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(input, init);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError('network', null, 'Network request failed', undefined, { cause: error });
  }

  const body: unknown = await readBody(response);

  if (!response.ok) {
    throw toApiError(response.status, body);
  }

  try {
    return parse(body);
  } catch (error) {
    throw new ApiError('unknown', response.status, 'Unexpected response shape', undefined, { cause: error });
  }
}
```

`toApiError` maps statuses (`401 → unauthorized`, `403 → forbidden`, `404 → not_found`, `409 → conflict`, `422 → validation` + field errors from a validated schema, `429 → rate_limited`, `5xx → server`) and never trusts raw error body shapes.

## 2. User-friendly message mapping

```ts
const ERROR_MESSAGES: Record<ApiErrorCode, string> = {
  network: 'Check your internet connection and try again.',
  timeout: 'The request took too long. Please try again.',
  unauthorized: 'Your session has expired. Please sign in again.',
  forbidden: 'You do not have access to this action.',
  not_found: 'We could not find what you were looking for.',
  validation: 'Please check the highlighted fields.',
  conflict: 'This data was changed elsewhere. Refresh and try again.',
  rate_limited: 'Too many attempts. Please wait a moment and try again.',
  server: 'Something went wrong on our side. Please try again later.',
  unknown: 'Something went wrong. Please try again.',
};

export function getUserMessage(error: unknown): string {
  return ERROR_MESSAGES[isApiError(error) ? error.code : 'unknown'];
}
```

For i18n projects, store message keys instead of literal copy and translate in the UI layer.

## 3. Error boundary with reset and reporting

```tsx
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { reportError } from '@/shared/lib/errorReporting';

interface Props {
  children: ReactNode;
  fallback: (reset: () => void) => ReactNode;
  area: string;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    reportError(error, { area: this.props.area, componentStack: info.componentStack });
  }

  private reset = () => this.setState({ hasError: false });

  render() {
    if (this.state.hasError) return this.props.fallback(this.reset);
    return this.props.children;
  }
}
```

```tsx
<ErrorBoundary area="orders-list" fallback={(reset) => <SectionError onRetry={reset} />}>
  <OrdersList />
</ErrorBoundary>
```

Use the framework's route error file in Next.js App Router (`error.tsx`) in addition to or instead of a manual boundary.

## 4. Retry helper for safe requests only

```ts
interface RetryOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
}

export async function retryTransient<T>(
  operation: (attempt: number) => Promise<T>,
  { maxAttempts = 3, baseDelayMs = 300, signal }: RetryOptions = {},
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await operation(attempt);
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt === maxAttempts) throw error;
      const delay = baseDelayMs * 2 ** (attempt - 1) + Math.random() * 100;
      await wait(delay, signal);
    }
  }

  throw lastError;
}

function isRetryable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return error.code === 'network' || error.code === 'timeout' || error.code === 'rate_limited'
    || (error.code === 'server' && (error.status ?? 0) >= 500);
}
```

- Never wrap non-idempotent mutations in blind retries unless the API supports idempotency keys.
- Query libraries already expose retry configuration; prefer configuring them over ad-hoc wrappers.

## 5. Reporting wrapper and PII scrubbing

```ts
// shared/lib/errorReporting.ts
interface ErrorContext {
  area: string;
  operation?: string;
  entityId?: string;
  componentStack?: string | null;
}

export function reportError(error: unknown, context: ErrorContext): void {
  const normalized = error instanceof Error ? error : new Error(String(error));

  // Replace with the project's tracker (Sentry.captureException, etc.)
  tracker.captureException(normalized, {
    tags: { area: context.area, operation: context.operation },
    extra: { entityId: context.entityId, componentStack: context.componentStack ?? undefined },
  });
}
```

Rules:

- Configure tracker beforeSend hooks to strip authorization headers, cookies, emails, phone numbers, card numbers and request bodies.
- Ignore errors that are expected domain/validation/401 outcomes.
- Include release/version and environment tags; upload source maps during build/deploy, not as public assets unless intentional.
- Capture unhandled rejections and global errors in app bootstrap and forward them through the same scrubbed reporter.

## 6. Analytics contract

```ts
// shared/lib/analytics.ts
type AnalyticsEvent =
  | { name: 'order_created'; properties: { orderId: string; total: number } }
  | { name: 'checkout_failed'; properties: { orderId?: string; reason: 'network' | 'validation' | 'server' } }
  | { name: 'product_added_to_cart'; properties: { productId: string; quantity: number } };

export function trackEvent(event: AnalyticsEvent): void {
  analytics.track(event.name, event.properties);
}
```

- Typed events prevent typos and accidental PII properties (use IDs/amounts, not emails/names/card data).
- Fire from event handlers or mutation callbacks, not render; deduplicate where effects are unavoidable.
- Document event names and owners; remove dead events.

## 7. Testing error paths

```tsx
it('shows retryable error state when orders fail to load', async () => {
  server.use(
    http.get('/api/orders', () => HttpResponse.json({ message: 'db down' }, { status: 503 })),
  );

  render(<OrdersPage />);

  const alert = await screen.findByRole('alert');
  expect(alert).toHaveTextContent('Something went wrong');
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByText('No orders yet')).toBeInTheDocument();
});
```

```tsx
it('reports render errors and recovers with reset', () => {
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
  render(
    <ErrorBoundary area="test" fallback={(reset) => <button onClick={reset}>Retry</button>}>
      <BrokenWidget shouldThrow />
    </ErrorBoundary>,
  );
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  consoleError.mockRestore();
});
```

- Verify retries with fake timers and assert attempt count, not real elapsed time.
- Test that expected validation errors are not reported to the tracker.
- Keep error tests focused on behavior (what the user sees and what side effect occurs), not internal error strings.

## 8. Resilience checklist

- [ ] Failure paths mapped (domain, transient, auth, unexpected).
- [ ] Error states have user action and preserve work.
- [ ] Boundaries at route/independent section level in place.
- [ ] All API errors normalized into one typed shape; raw backend messages not displayed.
- [ ] Retries limited to safe transient requests with backoff and cancellation.
- [ ] Error tracker configured, PII scrubbed, source maps handled.
- [ ] Analytics typed and fired from handlers, no PII.
- [ ] Tests cover network failure, server error, retry and boundary fallback.
