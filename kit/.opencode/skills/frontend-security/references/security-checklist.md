# Security Checklist and Safe Patterns

Reference for the `frontend-security` skill. Use together with the backend/security policy of the project.

## 1. Safe URL handling

```ts
const ALLOWED_LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:', 'tel:']);

export function sanitizeLinkUrl(rawUrl: string): string | null {
  try {
    const url = new URL(rawUrl, window.location.origin);
    return ALLOWED_LINK_PROTOCOLS.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}
```

```tsx
const safeUrl = sanitizeLinkUrl(user.website);
return safeUrl ? (
  <a href={safeUrl} target="_blank" rel="noopener noreferrer">
    {user.website}
  </a>
) : (
  <span>{user.website}</span>
);
```

Never pass raw user strings into `href`/`src` when `javascript:`, `data:` or `vbscript:` would be dangerous.

## 2. Safe redirects

```ts
const INTERNAL_ORIGIN = window.location.origin;

export function getSafeRedirectTarget(next: string | null, fallback = '/dashboard'): string {
  if (!next) return fallback;
  try {
    const target = new URL(next, INTERNAL_ORIGIN);
    if (target.origin !== INTERNAL_ORIGIN) return fallback;
    return `${target.pathname}${target.search}${target.hash}`;
  } catch {
    return fallback;
  }
}

// usage after login
navigate(getSafeRedirectTarget(searchParams.get('next')), { replace: true });
```

This rejects `//evil.com`, `https://evil.com` and malformed targets while keeping internal query strings.

## 3. HTML and sanitization

- Default: render untrusted text as React children, not HTML.
- If rich HTML is an actual product requirement (CMS article, email body), sanitize once at a boundary with an explicit allowlist and keep the sanitizer in one module.

```ts
import DOMPurify from 'dompurify';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'em', 'ul', 'ol', 'li', 'a', 'blockquote', 'code', 'pre'];
const ALLOWED_ATTR = ['href', 'title'];

export function sanitizeArticleHtml(dirtyHtml: string): string {
  return DOMPurify.sanitize(dirtyHtml, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
  });
}
```

```tsx
<article dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(article.bodyHtml) }} />
```

Do not accept user-supplied sanitizer configuration. Do not render user-provided SVG inline; serve it from an isolated origin or sanitize with an SVG-aware allowlist if unavoidable.

## 4. Environment variables and secrets

```ts
// Vite: only VITE_* values reach the client bundle
const apiUrl = import.meta.env.VITE_API_URL; // public URL — fine
// import.meta.env.VITE_PAYMENT_SECRET — NEVER
```

- Server-only secrets belong in backend/edge env vars: `STRIPE_SECRET_KEY`, database URLs, JWT signing keys, admin tokens.
- Publishable keys (e.g. payment provider publishable key, analytics write key if required) are acceptable only when the provider designs them as public and domain-restricted.
- `.gitignore` includes `.env`, `.env.*`, except `.env.example` with empty placeholders; verify with `git check-ignore -v .env`.
- Scan built output when in doubt: `grep -r "secret" dist/` or inspect the bundle; remember source maps may include source.
- On suspected leak: rotate the key first, then remove it from the client and history if needed.

## 5. Token storage trade-offs

| Storage | XSS can read it | CSRF risk | Notes |
| --- | --- | --- | --- |
| `HttpOnly`, `Secure`, `SameSite` cookie | No (JS cannot read) | Yes, mitigate with SameSite + CSRF protection | Preferred for session cookies when backend supports it |
| `localStorage` / `sessionStorage` | Yes | No (not auto-sent) | Only with strict XSS controls and short-lived tokens; avoid for high-risk apps |
| In-memory variable | Only while page lives | No | Lost on refresh; often paired with refresh cookie |

Regardless of storage: authorization is enforced by the API, not by the presence of a token in the client.

## 6. Links and `postMessage`

```ts
window.addEventListener('message', (event) => {
  if (event.origin !== 'https://widget.trusted-partner.example') return;
  if (!isWidgetMessage(event.data)) return;
  handleWidgetMessage(event.data);
});
```

- Always verify `event.origin` and validate payload shape before acting.
- When sending messages to an iframe/window, pass an explicit target origin, never `'*'` for sensitive payloads.
- For untrusted external links with `target="_blank"`, set `rel="noopener noreferrer"`.

## 7. Forms and files

- Client-side validation is UX; submit to a server that validates types, lengths, ranges and permissions.
- Validate uploaded files on the client for early feedback (MIME, extension, size) and always enforce on the server. Do not accept `file.type` alone as proof.
- Revoke object URLs after use; never render uploaded HTML/SVG in the app origin.
- Do not include sensitive fields in `console.log`, analytics events or error payloads.
- File download/preview links must be authorized server-side; do not rely on hidden URLs (security by obscurity).

## 8. Security headers (coordinate with infra)

Typical production baseline (adjust to app needs — CSP must be tested):

```text
Strict-Transport-Security: max-age=63072000; includeSubDomains; preload
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
Permissions-Policy: camera=(), microphone=(), geolocation=()
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'
```

A CSP with `'unsafe-inline'`/`'unsafe-eval'` gives much weaker protection; avoid weakening it just to make third-party scripts work without discussion.

## 9. Dependency and supply-chain checklist

- [ ] Lockfile committed; CI installs with frozen lockfile.
- [ ] No unexplained new dependency in a PR; check package name, maintainers, downloads, install scripts.
- [ ] `pnpm audit` / `npm audit` (or the project's scanner) run; high/critical findings triaged.
- [ ] Renovate/Dependabot enabled for security updates.
- [ ] CI secrets are not exposed to pull requests from forks.
- [ ] Production source maps handled according to policy (private error tracking vs public files).

## 10. Error and observability hygiene

```ts
// Bad: leaks raw backend response and user email
captureException(error, { extra: { request, email: user.email } });

// Good: minimal context, no PII or secrets
captureException(error, { tags: { area: 'checkout' }, extra: { orderId: order.id } });
```

Strip tokens, cookies, passwords, card numbers and personal data from logs, error trackers and analytics. User-facing errors should be actionable without exposing stack traces or internals.

## 11. Review questions

- What new data enters the browser, and where does it end up in the DOM, storage, URL or network?
- Can any user-controlled value become HTML, a URL scheme, a redirect, executable script or a sensitive log?
- Do any new env values or bundled constants reveal secrets?
- Is every authorization check duplicated on the server?
- Are new third-party scripts/iframes trusted, limited and isolated?
- Are new dependencies legitimate and pinned by the lockfile?
- Are tokens and personal data handled according to the project's threat model?
- What frontend issue actually needs a backend/infra fix, and is that handed off explicitly?
