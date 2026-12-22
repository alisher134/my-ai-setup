---
name: SEO and Internationalization
description: Use when building public, marketing or multilingual frontend apps — page metadata and social previews, canonical URLs, sitemaps and robots, structured data, localized routing, message catalogs, locale formatting, pluralization and RTL layouts.
---

# SEO and Internationalization

Public pages must be discoverable, shareable and correct in every supported locale. Authenticated dashboards usually need accessibility and i18n more than search SEO. Use `readability-first` for code quality; put SEO/i18n infrastructure in `app`/`shared` and page-specific metadata with the page (`fsd-architecture`).

## When this skill applies

- public/marketing pages, product pages, blogs, landing pages built by freelancers/teams;
- adding a language, localized routing or message catalogs;
- reviewing metadata, sitemaps, hreflang, structured data or locale-dependent formatting;
- fixing hardcoded UI strings, broken pluralization or RTL bugs.

## Part A — SEO for public pages

### Crawlability basics

- Search engines need rendered HTML with meaningful content. A pure client-side SPA renders content only after JS; for indexable public pages use SSG/SSR/prerender (Next.js, Astro, Remix, `vite-ssg`, prerender service) or document the limitation and choose the framework accordingly. Never promise SEO on a client-only page without verifying what the crawler sees (`curl` page HTML or Search Console URL inspection).
- One `<h1>` per page, logical heading order (`h2` → `h3`), semantic landmarks (`header`, `nav`, `main`, `footer`), descriptive internal link text.
- Real `<a href>` links for navigation (crawlers do not follow `onClick` buttons); clean, stable URLs; avoid changing URLs without redirects.
- Important content/images must not require interaction to appear in the DOM; lazy-loaded content should still exist in HTML.
- Return proper status codes: `404` for missing pages, `301/308` for permanent moves; avoid soft-404 pages returning 200 with "not found" text.

### Metadata per route

- Unique `<title>` (roughly 50–60 chars) and `<meta name="description">` (roughly 140–160 chars) describing the page, not the whole site.
- `<link rel="canonical" href="absolute-url">` on every indexable page, including localized/hreflang variants and filtered/paginated variants; decide which parameter combinations are canonical.
- Open Graph and Twitter Card metadata for social sharing: `og:title`, `og:description`, `og:url`, `og:type`, `og:image` (absolute URL, typically 1200×630, meaningful alt), `twitter:card`; verify with platform debuggers when possible.
- `meta robots` (`noindex` for private/internal/thank-you pages; do not accidentally noindex public pages or leave staging indexable).
- Favicons, web manifest, theme-color; mobile viewport.

### Sitemaps, robots, structured data

- `sitemap.xml` generated from actual routes with `<loc>` and `<lastmod>`; include public indexable pages only; submit to search consoles.
- `robots.txt`: allow public site, point to sitemap, disallow private routes/admin; remember `Disallow` does not hide URLs from search results — use `noindex` for that.
- JSON-LD structured data appropriate to page type: `Organization`, `WebSite`, `Product` (with offers/reviews), `Article`, `BreadcrumbList`, `FAQPage`. Must match visible content; validate with schema validator.
- Localized pages: `hreflang` alternate links (including `x-default` if used), self-referencing `hreflang`, canonical points to the current locale version.

### Technical SEO hygiene

- `lang` attribute on `<html>` reflects locale; `dir` reflects direction.
- Core Web Vitals and mobile-first quality matter for search (see `perf-audit`); avoid blocking CTAs, broken layouts on mobile.
- Environment-specific site URL config (`SITE_URL`/`metadataBase`) validated; never ship `localhost` in canonical/og:url/sitemap.
- Redirects for legacy/renamed URLs; no redirect chains/loops.
- `noindex`/robots/preview deployments: staging and preview builds should be `noindex` or password-protected, production indexable.
- SEO copy is real content: avoid empty image-only hero text; include useful alt text for meaningful images; decorative images alt="".

## Part B — Internationalization (i18n)

### Architecture decisions first

- Locale strategy: URL prefix (`/en/`, `/de/`) is best for SEO/multi-locale; domain or subdomain per locale; cookie/user preference for logged-in apps. Pick per product, document it.
- Default locale behavior: prefix always vs default without prefix (be consistent); fallback locale; negotiation from `Accept-Language` only as suggestion + persist user choice.
- Libraries are project-specific (i18next, react-intl/FormatJS, next-intl, Lingui, etc.): use what's installed; do not add a heavy framework for one string. Use framework-native integrations for Next.js App Router when present.
- Message catalogs live with locales (`locales/en.json`, `locales/ru.json`, feature scope optional); source locale is reviewed like code; keys are stable and namespaced (`checkout.summary.title`, `common.actions.cancel`).

### Messages and formatting rules

- No hardcoded user-facing strings in components. Errors, validation messages, meta titles/descriptions, alt text, ARIA labels, toasts, empty states are all localized.
- Interpolation over concatenation: `"{count} items in {cartName}"`, never `count + ' items'` or fragment concatenation that breaks grammar.
- Pluralization uses the library's ICU/plural rules with categories (`one`/`few`/`many`/`other` where the language requires them); never `count === 1 ? 'item' : 'items'` for Russian/Arabic/etc.
- Use `Intl.DateTimeFormat`, `Intl.NumberFormat`, `Intl.RelativeTimeFormat`, `Intl.ListFormat`, `Intl.Collator` or library wrappers; store/transport UTC ISO timestamps and convert at render; dates/numbers respect locale + timezone; never hand-format dates with string slicing.
- Currency: store minor units or decimal+currency code, format via `Intl.NumberFormat(locale, { style: 'currency', currency })`; do not concatenate currency symbols.
- Locale-aware sorting/case (collator, lowercasing is locale-sensitive for Turkish i etc.).
- Plural-sensitive strings in tests; test pseudo-locale/long text (German expansion, Russian plural cases).
- Missing key behavior: clear fallback policy (default locale or key visible in dev), plus check in CI/lint for missing/unused keys when the library supports it.
- Rich text: avoid splitting sentences into multiple keys around inline links; use rich/trans tags from the library for embedded components.

### Routing, SEO and i18n together

- Every locale is a separate crawlable URL if public: `<html lang>` matches; `hreflang` alternates + canonical per locale; sitemap lists localized URLs; `og:locale` and localized metadata.
- Locale switcher preserves current path/query where valid; unknown locale falls back safely with 404/redirect policy; locale is validated against supported list.
- Right-to-left (`ar`, `he`, `fa`, `ur`): set `dir="rtl"` on `<html>`, use CSS logical properties (`margin-inline-start`, `padding-inline`, `inset-inline-start`) instead of left/right; mirror directional icons; test layouts; fonts supporting the script.
- Use `next-intl`/framework utilities for Next.js App Router; keep server components localized where metadata/SEO is generated.

### Workflow

1. Identify public routes and supported locales; verify rendered HTML crawlability and choose the rendering strategy.
2. Add/verify metadata for every indexable route (title, description, canonical, OG, robots) and localized alternates.
3. Verify sitemap/robots/structured data and staging noindex.
4. Audit hardcoded strings; add message keys and localized catalogs; implement plural/format helpers.
5. Test: default + secondary locale, plural categories, long text, RTL if applicable, metadata in HTML, no missing keys, link switcher.
6. Run checks from `AGENTS.md`; report what could not be validated (search console, social debugger, production crawl).

## Anti-patterns

| Anti-pattern | Fix |
| --- | --- |
| Client-only SPA with marketing pages and no prerender | SSG/SSR/prerender or framework migration for public routes |
| Same title/description on every route | Unique metadata per route |
| Relative/invalid `og:image` or `localhost` canonical | Absolute production URLs from validated config |
| `noindex` left from staging | Environment-aware metadata; check production HTML |
| `count === 1 ? 'item' : 'items'` globally | Locale-aware plural rules |
| Date/number string hacks | `Intl`/library formatting |
| Hardcoded strings in components | Message keys in catalogs |
| Left/right CSS in RTL locales | Logical properties + RTL testing |
| `dangerouslySetInnerHTML` for translated rich text with raw HTML interpolation | Library rich-text components + escaping |
| Sitemap listing private routes | Generate from public route map only |

## References

- [SEO and i18n patterns](references/seo-i18n-patterns.md) — metadata/JSON-LD examples, hreflang/sitemap/robots sketches, localized routing, plural/format examples and testing checklist.
