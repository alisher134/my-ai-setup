# App Router Patterns

Reference for the `nextjs-app-router` skill. Exact APIs and defaults differ by Next.js version; verify against the installed version's docs before coding.

## 1. Server page + small client island

```tsx
// app/products/page.tsx — Server Component (no 'use client')
import { ProductFilters } from '@/features/product-filters';
import { ProductGrid } from '@/widgets/product-grid';
import { getProducts } from '@/entities/product/server';

export default async function ProductsPage({ searchParams }: PageProps) {
  const params = await searchParams; // await per installed Next.js version
  const query = typeof params.q === 'string' ? params.q : '';

  return (
    <main>
      <h1>Products</h1>
      <ProductFilters initialQuery={query} />
      <ProductGrid products={await getProducts({ query })} />
    </main>
  );
}
```

```tsx
// features/product-filters/ui/ProductFilters.tsx — Client Component
'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';

export function ProductFilters({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [query, setQuery] = useState(initialQuery);

  function submitFilter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = new URLSearchParams(searchParams);
    if (query.trim()) next.set('q', query.trim());
    else next.delete('q');
    router.push(`/products?${next.toString()}`);
  }

  return (
    <form onSubmit={submitFilter} role="search">
      <label htmlFor="product-query">Search products</label>
      <input
        id="product-query"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <button type="submit">Search</button>
    </form>
  );
}
```

The page stays a Server Component, fetches on the server, and only the filter form ships JavaScript.

## 2. Passing Server Components into Client Components

```tsx
// widgets/sidebar/SidebarShell.tsx — client shell for open/close state
'use client';

import { useState, type ReactNode } from 'react';

export function SidebarShell({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <aside data-open={isOpen}>
      <button type="button" onClick={() => setIsOpen((value) => !value)}>
        {isOpen ? 'Collapse sidebar' : 'Expand sidebar'}
      </button>
      {isOpen && children}
    </aside>
  );
}
```

```tsx
// app/(dashboard)/layout.tsx — Server Component composition
import { SidebarShell } from '@/widgets/sidebar';
import { ProjectList } from '@/widgets/project-list/server';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <SidebarShell>
      <ProjectList />
    </SidebarShell>
  );
}
```

Server components passed as `children` keep fetching and secrets on the server even inside a client wrapper.

## 3. Data fetching: parallel, Suspense, errors

```tsx
// app/dashboard/page.tsx
import { Suspense } from 'react';

export default function DashboardPage() {
  return (
    <main>
      <h1>Dashboard</h1>
      <Suspense fallback={<OrdersSkeleton />}>
        <OrdersSummary /> {/* async Server Component */}
      </Suspense>
      <Suspense fallback={<ActivitySkeleton />}>
        <RecentActivity />
      </Suspense>
    </main>
  );
}
```

```ts
// entities/order/server/getOrders.ts — server data function used by Server Components
import { cache } from 'react';
import { cookies } from 'next/headers';
import { orderListSchema } from '../model/schema';

export const getOrders = cache(async (): Promise<Order[]> => {
  const cookieStore = await cookies();
  const token = cookieStore.get('session')?.value;
  if (!token) return [];

  const response = await fetch(`${process.env.API_URL}/orders`, {
    headers: { Authorization: `Bearer ${token}` },
    next: { revalidate: 60, tags: ['orders'] }, // verify cache options for installed Next.js version
  });
  if (!response.ok) throw new Error('Failed to load orders');
  return orderListSchema.parse(await response.json());
});
```

- Use `Promise.all` for independent server fetches or split Suspense boundaries; avoid sequential awaits for unrelated data.
- `cache()` deduplicates per request; for cross-request caching use the framework's cache/revalidation mechanisms according to the installed version.
- Validate external responses at the boundary; throw typed errors that route error boundaries can render.

## 4. Server Action form with validation, auth and revalidation

```ts
// features/update-profile/api/updateProfile.ts
'use server';

import { revalidatePath } from 'next/cache';
import { requireUser } from '@/entities/session/server';
import { profileFormSchema } from '../model/profileFormSchema';

export interface ProfileFormState {
  status: 'idle' | 'error' | 'success';
  message?: string;
  fieldErrors?: Record<string, string[]>;
}

export async function updateProfileAction(
  _prevState: ProfileFormState,
  formData: FormData,
): Promise<ProfileFormState> {
  const user = await requireUser(); // redirects/throws when unauthenticated

  const parsed = profileFormSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) {
    return { status: 'error', fieldErrors: parsed.error.flatten().fieldErrors };
  }

  try {
    await profileService.update(user.id, parsed.data);
  } catch (error) {
    if (isApiError(error)) return { status: 'error', message: 'Could not save profile' };
    throw error; // unexpected bug → error boundary / tracker
  }

  revalidatePath('/profile');
  return { status: 'success' };
}
```

```tsx
// features/update-profile/ui/ProfileForm.tsx
'use client';

import { useActionState } from 'react';
import { updateProfileAction, type ProfileFormState } from '../api/updateProfile';

const initialState: ProfileFormState = { status: 'idle' };

export function ProfileForm({ profile }: { profile: Profile }) {
  const [state, formAction, isPending] = useActionState(updateProfileAction, initialState);

  return (
    <form action={formAction} noValidate>
      <label htmlFor="name">Name</label>
      <input id="name" name="name" defaultValue={profile.name} aria-invalid={Boolean(state.fieldErrors?.name)} />
      {state.fieldErrors?.name && <p role="alert">{state.fieldErrors.name[0]}</p>}
      <button type="submit" disabled={isPending}>{isPending ? 'Saving…' : 'Save'}</button>
      {state.status === 'success' && <p role="status">Profile saved</p>}
      {state.message && <p role="alert">{state.message}</p>}
    </form>
  );
}
```

- Validate, authenticate and authorize inside every action — it is a public endpoint.
- Revalidate exact tags/paths affected; keep action code as a thin adapter over domain/service functions.
- Check the React/Next version's recommended form primitives (`useActionState`, `useFormStatus`) and progressive enhancement behavior.

## 5. Route Handler (webhooks / external APIs)

```ts
// app/api/webhooks/payment/route.ts
import { NextResponse } from 'next/server';

export async function POST(request: Request) {
  const signature = request.headers.get('x-signature');
  const rawBody = await request.text();
  if (!verifySignature(rawBody, signature)) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  const parsed = paymentEventSchema.safeParse(JSON.parse(rawBody));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });
  }

  await processPaymentEvent(parsed.data);
  return NextResponse.json({ received: true });
}
```

- Check HTTP method, verify signatures/secrets, validate payloads, return correct status codes; never leak internals in errors.
- Do not use route handlers as an internal form endpoint when a Server Action fits and the project uses actions.

## 6. Loading, error and not-found files

```tsx
// app/products/error.tsx
'use client';

export default function ProductsError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    reportError(error, { area: 'products' });
  }, [error]);

  return (
    <section role="alert">
      <h2>Could not load products</h2>
      <button type="button" onClick={reset}>Try again</button>
    </section>
  );
}
```

```tsx
// app/products/[slug]/not-found.tsx
export default function ProductNotFound() {
  return (
    <section>
      <h1>Product not found</h1>
      <p>The product may have been removed or the link is incorrect.</p>
      <a href="/products">Back to products</a>
    </section>
  );
}
```

- Trigger `notFound()` from server components when a resource is missing.
- Error boundaries must be Client Components; use `global-error.tsx` for root layout fallback with `<html>/<body>` when required.
- Keep fallbacks accessible and actionable; report errors without exposing internals/PII.

## 7. Metadata example

```tsx
// app/products/[slug]/page.tsx
import type { Metadata } from 'next';

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) return { title: 'Product not found' };

  return {
    title: `${product.name} — Acme Store`,
    description: product.summary,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.summary,
      images: [{ url: product.imageUrl, width: 1200, height: 630, alt: product.name }],
    },
  };
}
```

Use `sitemap.ts`, `robots.ts`, `next/image`, `next/font`, `next/script` per framework docs and `seo-and-i18n` guidance.

## 8. FSD + Next.js layout

Keep Next.js route files thin adapters and FSD layers for the actual code. Typical arrangement (follow the project if already established):

```text
app/                          # Next.js App Router route files (thin!)
  (marketing)/
    page.tsx                  # imports MarketingHomePage from pages/marketing
  products/
    page.tsx
    loading.tsx
    error.tsx
  layout.tsx
  sitemap.ts
  robots.ts
pages/                        # FSD Pages layer screens
  marketing/ui/MarketingHomePage.tsx
  products/ui/ProductsPage.tsx
widgets/ features/ entities/ shared/   # FSD layers below
```

If the project maps FSD `app` layer to Next's root `app/`, keep providers/styles/entrypoint organized as the project documents; never mix business logic into route files. Remember environment-specific public API split (server/client) from the FSD rules if a slice exports server-only code.

## 9. Verification checklist

- [ ] `'use client'` only on files that need browser/interactivity; pages/layouts default to server.
- [ ] No secrets/server modules imported into client components; only public env in client.
- [ ] Props across server→client boundary are serializable and minimal.
- [ ] Data fetching uses server components/server functions where appropriate; no SEO-critical content fetched in effects.
- [ ] Caching/revalidation options verified for installed Next.js version.
- [ ] Every Server Action and Route Handler validates input and checks auth/authorization.
- [ ] loading/error/not-found states exist for routes that need them.
- [ ] `next build` / typecheck / tests / e2e pass; metadata visible in HTML for public pages.
