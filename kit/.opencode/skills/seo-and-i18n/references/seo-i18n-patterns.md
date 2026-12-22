# SEO and i18n Patterns

Reference for the `seo-and-i18n` skill. Framework APIs differ (Next.js Metadata API, React Router/Remix, Astro, plain Vite + prerender); adapt examples to the installed version and libraries. Verify exact APIs against local docs or Context7.

## 1. Route metadata model

```ts
// shared/config/seo.ts — single typed source for page metadata
export interface PageSeo {
  title: string;
  description: string;
  canonicalPath: string;
  imagePath?: string;
  noIndex?: boolean;
}

export const productSeo = (product: Product): PageSeo => ({
  title: `${product.name} — Acme Store`,
  description: product.summary.slice(0, 155),
  canonicalPath: `/products/${product.slug}`,
  imagePath: product.imageUrl,
});
```

- Build absolute URLs with the validated site origin (`env.SITE_URL`); never hardcode localhost.
- Validate uniqueness/required fields in server rendering or route-level helpers; template titles consistently.

## 2. Next.js App Router Metadata API (sketch)

```tsx
// app/products/[slug]/page.tsx
import type { Metadata } from 'next';

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params; // await per installed Next.js version conventions
  const product = await getProductBySlug(slug);
  if (!product) return { title: 'Product not found' };

  return {
    title: `${product.name} — Acme Store`,
    description: product.summary,
    alternates: { canonical: `/products/${product.slug}` },
    openGraph: {
      title: product.name,
      description: product.summary,
      url: `/products/${product.slug}`,
      type: 'website',
      images: [{ url: product.imageUrl, width: 1200, height: 630, alt: product.name }],
    },
  };
}
```

- `app/sitemap.ts`, `app/robots.ts`, `app/opengraph-image.tsx` (or static files) are framework conventions; follow the installed Next.js version docs.
- Metadata in server components only; client components cannot export metadata.
- `metadataBase` in root layout config or explicit absolute URLs for OG/canonical.

## 3. JSON-LD structured data (server-rendered)

```tsx
export function ProductJsonLd({ product }: { product: Product }) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.summary,
    image: [product.imageUrl],
    sku: product.sku,
    offers: {
      '@type': 'Offer',
      priceCurrency: product.currency,
      price: product.price,
      availability: product.stock > 0
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <script
      type="application/ld+json"
      // JSON.stringify escapes quotes; keep data free of user HTML
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
```

Validate with a structured-data testing tool; schema must match visible content.

## 4. robots.txt and sitemap.xml sketches

```text
# public/robots.txt (or generated route)
User-agent: *
Allow: /
Disallow: /account/
Disallow: /checkout/
Sitemap: https://example.com/sitemap.xml
```

```xml
<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
  <url>
    <loc>https://example.com/en/products/desk-lamp</loc>
    <xhtml:link rel="alternate" hreflang="en" href="https://example.com/en/products/desk-lamp" />
    <xhtml:link rel="alternate" hreflang="ru" href="https://example.com/ru/products/desk-lamp" />
    <xhtml:link rel="alternate" hreflang="x-default" href="https://example.com/en/products/desk-lamp" />
  </url>
</urlset>
```

Generate from the same typed route/public-page data used for metadata to avoid drift. Private routes stay out of the sitemap.

## 5. i18n message catalog patterns

```json
{
  "checkout": {
    "title": "Checkout",
    "itemsInCart": "{count, plural, =0 {Your cart is empty} one {# item in your cart} other {# items in your cart}}",
    "submit": "Place order"
  }
}
```

ICU-style messages support plural categories of each locale (for example Russian needs `one`, `few`, `many`, `other`; the message library handles selection if written with the right categories). If the project's library uses a different message syntax, follow it.

- Keys: namespaced, stable, semantic (`checkout.summary.totalLabel`), never the English text itself as key unless the library/project does that.
- No concatenated fragments across keys around inline links — use rich-text/trans components.
- Validation errors: message keys (`validation.required`, `validation.minLength`) with params, mapped from schema error codes.

## 6. Locale-aware formatting helpers

```ts
export function formatCurrency(amount: number, currency: string, locale: string): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency }).format(amount);
}

export function formatDate(isoString: string, locale: string, timeZone = 'UTC'): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone }).format(new Date(isoString));
}

export function formatRelativeDays(date: Date, locale: string, now = new Date()): string {
  const diffDays = Math.round((date.getTime() - now.getTime()) / 86_400_000);
  return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(diffDays, 'day');
}

export function sortLocalized<T>(items: T[], locale: string, getLabel: (item: T) => string): T[] {
  const collator = new Intl.Collator(locale);
  return [...items].sort((a, b) => collator.compare(getLabel(a), getLabel(b)));
}
```

- Keep helpers pure and accept `locale`/`timeZone` explicitly; components pass current locale from the i18n context/router.
- Store server timestamps in UTC; render in the user's time zone when known, otherwise the product's chosen zone.

## 7. Routing and switching locales

- Public site: locale in URL path (`/en/...`, `/de/...`), root redirects to preferred/default locale (307/308 or negotiated redirect documented).
- Validate locale segment against supported locales; unknown locale → 404 (or redirect to default with a single hop).
- Locale switcher maps current route to the same page in another locale when the translation exists, otherwise to that locale's home; preserve valid query params.
- Authenticated app: user locale stored in session/profile; optionally URL prefix still supported for shareable links.
- RTL: set `<html lang="ar" dir="rtl">`; replace physical CSS properties with logical ones (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`); use direction-aware icons; test key pages.

## 8. Verification checklist

### SEO
- [ ] Public pages return rendered HTML with content in initial response (`curl -s` check) or have verified prerender.
- [ ] Unique title/description per route; canonical absolute production URL.
- [ ] `og:*`/Twitter tags complete with absolute 1200×630 image.
- [ ] `robots.txt` and `sitemap.xml` served; staging/preview `noindex`.
- [ ] JSON-LD valid and matching visible content.
- [ ] `hreflang` alternates + canonical per locale; `x-default` if used.
- [ ] No localhost/relative URLs in metadata/sitemap; redirects work; 404 returns proper status.
- [ ] Search Console/social preview check done by owner when access exists (note if not possible).

### i18n
- [ ] No hardcoded user-facing strings on touched screens.
- [ ] Locale routing validated; unknown locale handled.
- [ ] Plural categories correct for every supported locale (write tests with 0/1/2/5/21 where relevant).
- [ ] Dates, numbers, currency, relative time, sorting via locale-aware helpers.
- [ ] `html lang`/`dir` correct; RTL layout and logical properties verified if applicable.
- [ ] Missing-key policy implemented; long translations do not break layout.
- [ ] Metadata/alt/aria/error messages localized.
