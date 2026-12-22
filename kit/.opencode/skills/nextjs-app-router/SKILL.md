---
name: Next.js App Router
description: Use when working in a Next.js App Router project — deciding server/client component boundaries, fetching and caching data, server actions and route handlers, loading/error/not-found states, metadata, streaming, images and keeping route files compatible with FSD layers.
---

# Next.js App Router

App Router changes the architecture: components are Server Components by default, data fetching moves to the server, and the client bundle is opt-in. Follow `readability-first` for code quality and `fsd-architecture` for placement. Always verify exact API behavior against the installed Next.js version's docs (for example via Context7) — caching, params and proxy/middleware details evolve between versions.

## When this skill applies

- project uses Next.js `app/` directory (App Router);
- deciding `'use client'` vs Server Component;
- data fetching, caching, revalidation, mutations (Server Actions / Route Handlers);
- `loading.tsx` / `error.tsx` / `not-found.tsx`, metadata/SEO, streaming;
- the project is Next.js and you need FSD-compatible structure.

For Pages Router projects use the general React skills; do not mix App Router patterns into Pages Router files.

## 1. Server/client boundary (most important decision)

- **Server Components by default.** Use them for data fetching, accessing server resources, secrets, heavy dependencies, static content, layout and composition.
- **Client Components only when needed:** state/effects, event handlers, browser APIs (`window`, `localStorage`), custom hooks requiring client runtime, third-party client libraries, context providers for client state.
- Put `'use client'` at the **smallest interactive leaf** (for example `AddToCartButton`), not on the page or layout. A page that fetches data and renders a small interactive widget should keep the page a Server Component and import the client island.
- Client Components can receive Server Components as `children`/props (composition pattern) — use this to keep server data fetching on the server while a client wrapper handles interactivity/layout.
- Props crossing the boundary must be serializable (no functions, classes, dates not handled per version, or server-only objects). Do not import server-only modules (`fs`, database clients, secret config) into `'use client'` files; use `server-only` package where available to catch leaks at build time.
- Only `NEXT_PUBLIC_*` env values reach the client; never pass secrets to client components or expose them in props.

## 2. Data fetching and caching

- Fetch in Server Components (async component functions) or server-side data functions called from them; do not replicate server data into client effects.
- Avoid request waterfalls: start independent fetches in parallel (`Promise.all`) or split into Suspense boundaries; fetch in the component that needs the data (or share via cached server function), not by threading data through many layers.
- Understand the installed version's caching semantics: default caching behavior, `fetch` cache options, `revalidate` options, `revalidatePath` / `revalidateTag`, dynamic APIs (`cookies`, `headers`, `searchParams`) marking routes dynamic. Do not rely on memory of old versions — verify.
- Use `<Suspense fallback={...}>` and/or `loading.tsx` for slow parts; stream meaningful sections rather than blanking the page.
- Parse/validate API responses at the boundary (see `type-safety`), normalize errors, handle failures explicitly (see `error-handling-observability`).
- Client-side data (after initial render, user-specific live widgets) can use a query library as in SPA; use server components for SEO-critical/first-paint data where appropriate.

## 3. Route files and states

- `layout.tsx` — shared shell/providers; keep providers minimal (`'use client'` providers as leaf wrappers).
- `page.tsx` — route composition; read `params`/`searchParams` per installed version conventions and validate them.
- `loading.tsx` — route-level streaming fallback; also use Suspense boundaries for granular loading.
- `error.tsx` — must be a Client Component with `reset()`; show actionable fallback (see `error-handling-observability`); `global-error.tsx` for root fallback.
- `not-found.tsx` and `notFound()` for missing resources; ensure real 404 semantics.
- Route handlers (`route.ts`) only when you need HTTP endpoints (webhooks, public APIs, downloads), not as a replacement for Server Actions on internal forms.
- Keep route files thin when using FSD: route `page.tsx` imports the screen from `pages/<page>` (or the project's established convention) and passes validated params; Next's `app/` directory and an FSD `app` layer must not be conflated — follow the project's documented layout.

## 4. Mutations: Server Actions and forms

- Use Server Actions (`'use server'`) for internal mutations triggered by forms/buttons; Route Handlers for external HTTP/webhooks.
- **Every Server Action and Route Handler is a public endpoint:** validate input (schema), check authentication and authorization inside the action/handler, never trust hidden fields or client-only checks.
- Server Action pattern:

```ts
'use server';

export async function updateProfile(prevState: FormState, formData: FormData): Promise<FormState> {
  const session = await requireUser(); // auth check returns session or throws/redirects
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { fieldErrors: parsed.error.flatten().fieldErrors };

  await profileService.update(session.userId, parsed.data);
  revalidatePath('/profile');
  return { status: 'success' };
}
```

- Client form uses React form state primitives (`useActionState`, `useFormStatus`) available in the project's React/Next version; disable submit while pending, show field and form errors, preserve values on error.
- Revalidate affected paths/tags after mutations; avoid revalidating everything without reason.
- Keep actions in the feature/entity server layer (or `api`/`model` per FSD convention) and import business rules from pure modules; actions are thin adapters (see `forms-validation`, `error-handling-observability`).

## 5. Routing, layouts and boundaries

- Use route groups (`(marketing)`, `(app)`) for separate layouts; dynamic segments `[id]` validated before use.
- Parallel/intercepting routes only for real UX needs (modals with deep links, split views); otherwise keep routing simple.
- Auth redirects for coarse gating can live in proxy/middleware per version guidance, but data access and Server Actions must still enforce authorization.
- Avoid importing client-only libraries into Server Components; avoid marking layouts `'use client'` because one button needs interactivity.

## 6. Metadata and SEO

- Use the Metadata API (`metadata` / `generateMetadata`) in Server Components; follow `seo-and-i18n` for titles, descriptions, canonical, OG, sitemap/robots, JSON-LD.
- Generate localized metadata per locale segment when the project is multilingual.
- `next/image` for images (dimensions, sizes, priority for LCP), `next/font` for fonts with subset/display swap, `next/script` with appropriate strategy for third-party scripts (and security review per `frontend-security`).

## 7. Performance and UX

- Keep client bundle small: check why a component needs `'use client'`; prefer server rendering + small islands.
- Use `next/link` for navigation/prefetch; Suspense boundaries around slow independent sections; loading skeletons stable layout to avoid CLS.
- Avoid fetching the same data repeatedly across nested server components; use request-level caching/dedup (`cache()` from React or framework mechanisms) where supported.
- Measure before optimizing (see `perf-audit`); watch serialization cost of large props from server to client.

## 8. Testing and verification

- Pure rules, validators, mappers and server data functions: unit tests without Next.js runtime.
- Server Actions/Route Handlers: unit/integration test by calling functions with constructed inputs (mock auth/session/data layers at boundaries) or route-level tests per available tooling.
- Client islands/components: Testing Library + MSW; pages/routes with server rendering and metadata: Playwright against the running app.
- Always run `next build`/typecheck per `AGENTS.md`; verify `'use client'` boundaries, error/loading/not-found states, and metadata in the rendered HTML (`curl` or browser devtools).

## Anti-patterns

| Anti-pattern | Fix |
| --- | --- |
| `'use client'` at top of every page/layout | Server Components by default; client islands for interactivity |
| Fetching data in `useEffect` for SEO/first-paint content | Fetch in Server Component or server data function |
| Passing non-serializable props/functions from Server to Client | Pass serializable data; keep callbacks inside client components or use Server Actions |
| Secret env used in Client Component or passed as prop | Server-only access; `NEXT_PUBLIC_*` only for public values |
| Server Action updates data without auth check | Auth + validation inside every action/handler |
| Huge serialized props from server to client | Select minimal data; pass IDs or small view models |
| Ignoring version-specific caching rules | Check installed Next docs; use explicit revalidation; test behavior |
| `app/` route files also holding big page components and business logic | Thin route files; screens in pages/widgets/features per FSD convention |

## References

- [App Router patterns](references/app-router-patterns.md) — server/client composition, data fetching/caching, Server Action forms, error/loading/not-found, metadata and FSD layout.
