---
name: Frontend Security
description: Use when handling user input, links or redirects, authentication and tokens, file uploads, third-party scripts, environment variables, or reviewing a frontend/client application for security risks such as XSS, secret leakage, open redirects and client-only authorization.
---

# Frontend Security

Everything shipped to the browser is public: code, bundle, source maps, network calls, env values. Client-side checks are UX, never a security boundary. Assume all input is hostile and all authorization is enforced on the server. Keep the code readable (`readability-first`) and placed in the right boundary (`fsd-architecture`: validation in `api/`, no trust in `ui/`).

## When this skill applies

- rendering user-generated or third-party content (HTML, markdown, SVG, links);
- handling login, tokens, sessions, permissions or redirects;
- uploading or previewing files;
- adding third-party scripts, embeds, iframes or analytics;
- adding environment variables, config or public keys;
- reviewing a client/freelance project for security before delivery.

## Threat map

Think in **sources** (URL params, forms, API responses, `localStorage`, `postMessage`, third-party scripts, file content) and **sinks** (HTML injection, navigation, script execution, storage, network requests, logs). Trace untrusted data from source to sink and validate/encode at the boundary.

## Checklist by area

### 1. XSS and unsafe rendering

- React escapes text by default. Do not bypass it.
- Avoid `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `eval`, `new Function`. If HTML rendering is required (rich text, CMS, markdown), sanitize with a proven library (for example DOMPurify) using an explicit allowlist configuration; keep it in one utility, not scattered.
- Validate URLs before putting them into `href`, `src`, `action` or `window.open`: allow only expected schemes (`https:`, `http:` for links, `mailto:`, `tel:`), block `javascript:` and unexpected `data:` where relevant. Prefer constructing URLs from trusted IDs/base URLs.
- Never concatenate user input into inline event handlers, CSS, or `<script>` content.
- When rendering markdown, use a renderer that disables raw HTML or sanitizes it; validate link protocols.
- Third-party embeds (maps, videos, chat) in iframes: use `sandbox` with minimal permissions and `referrerpolicy`; only embed trusted origins.

### 2. Secrets and environment variables

- Only public env prefixes are embedded in client bundles (`VITE_*`, `NEXT_PUBLIC_*`, `REACT_APP_*`, `PUBLIC_*` depending on tooling). Never put API secrets, private tokens, database URLs or signing keys into them.
- Keep `.env*` out of git; commit only `.env.example` with dummy values. Rotate anything that was ever committed or bundled — it is compromised.
- Check what is actually in the client: build output, `import.meta.env`, source maps, error reports, analytics payloads.
- Source maps in production: upload them to the error tracker (private) rather than serving them publicly if code is sensitive; follow team policy.

### 3. Authentication, tokens and authorization

- **Authorization is server-side.** Hiding a button or guarding a route in the SPA is UX; the API must reject unauthorized requests. Never rely on `user.role` from client state for real permissions.
- Prefer session cookies with `HttpOnly; Secure; SameSite=Lax|Strict` for session tokens. `localStorage`/`sessionStorage` tokens are readable by any XSS — use only when the project's threat model accepts it, and keep XSS protection strict.
- Never log tokens, passwords, session cookies or personal data. Do not put tokens in URLs/query strings.
- Cookie-authenticated state-changing requests need CSRF protection as defined by the backend (`SameSite`, CSRF token, double-submit, or custom header policy); follow the backend contract.
- On logout/session expiry clear cached private data (query cache, stores) and redirect appropriately. Avoid caching authenticated HTML/API responses in shared caches unless designed for it.
- OAuth flows: use PKCE and `state`; redirect URIs must be allowlisted; do not implement implicit flow.
- Client validation is UX; always duplicate validation on the server.

### 4. Redirects, links and messaging

- `target="_blank"` with untrusted destinations: add `rel="noopener noreferrer"`.
- Redirect targets from query params (`?next=...`) must be validated against an allowlist of internal paths; reject absolute external URLs and protocol-relative `//evil.com`.
- `postMessage`: always specify the exact target origin, and on receive validate `event.origin` and `event.data` shape. Never use `'*'` with sensitive data.
- Do not navigate to URLs from API/user data without scheme validation.

### 5. Files, uploads and media

- Validate type/size on the client for UX; the server must enforce both. Never trust `File.type` alone.
- Do not render uploaded SVG/HTML inline in the app origin unless sanitized (SVG can contain scripts). Prefer isolated origin/CDN or raster conversion.
- Revoke object URLs created with `URL.createObjectURL` when no longer needed; avoid leaking blob URLs or file contents into logs.

### 6. Third-party code and supply chain

- Every third-party script is code running with full page access. Load only what is necessary, from expected origins, with `integrity` (SRI) and `crossorigin` where supported.
- Prefer self-hosted or vetted packages; check new dependencies for legitimacy (typosquatting, maintainers, install scripts). Commit the lockfile and use frozen installs in CI.
- Run dependency audit tools (project's package manager audit, Dependabot/Renovate alerts); triage high/critical findings with the team.
- Avoid `postinstall` scripts from unknown packages; review lockfile diffs in PRs.

### 7. Browser protections and transport

- Production over HTTPS only. Recommend/configure security headers at the hosting/edge layer when within scope: `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Strict-Transport-Security`, `Permissions-Policy`.
- If CSP is configured, do not weaken it with broad `unsafe-inline`/`unsafe-eval`; adapt build/script strategy instead.
- Understand CORS: CORS is enforced by browsers and is not access control; secrets/authorization stay on the server.

### 8. Errors, logs and privacy

- Error messages shown to users must not reveal stack traces, internal URLs, SQL/backend details or tokens.
- Scrub PII and secrets from error tracking, analytics and logs; use IDs instead of emails/phones where possible.
- Be careful with `localStorage`/`IndexedDB`: minimize stored personal data, validate on read, clear on logout.
- Analytics/consent: respect user consent and privacy requirements; do not send form contents or tokens.

## Review and verification workflow

1. Identify the changed data flows: new sources, new sinks, new requests, new env values, new redirects, new third-party embeds.
2. Check only relevant categories from the checklist, with concrete exploit scenarios (input → execution/leak).
3. Verify claims in the code; do not report hypotheticals without a path.
4. Report findings with severity, `file:line`, attack scenario, impact and fix direction.
5. Fix confirmed issues with tests where practical (for example a link-sanitizer unit test); run typecheck, lint and tests.
6. Note anything that requires backend/infra action (headers, cookies, API authorization) explicitly — the frontend cannot fix it alone.

## Common anti-patterns

| Anti-pattern | Fix |
| --- | --- |
| `dangerouslySetInnerHTML={{ __html: comment.text }}` | Render text as text, or sanitize with a strict allowlist |
| `localStorage.setItem('token', jwt)` without a deliberate threat model | HttpOnly cookie sessions preferred; otherwise harden XSS and scope token lifetime |
| `if (user.role === 'admin')` as the only permission check | Server enforces authorization; UI hides as UX only |
| `window.location.href = params.get('next')` | Allowlist internal paths only |
| `NEXT_PUBLIC_STRIPE_SECRET_KEY` / `VITE_API_SECRET` | Secrets stay server-side; only publishable keys in client env |
| Rendering user SVG/HTML inline | Sanitize or isolate; do not execute in app origin |
| `target="_blank"` without `rel` | Add `noopener noreferrer` for untrusted links |
| Logging full API errors or tokens to console/Sentry | Scrub sensitive fields; log typed error codes/IDs |

## References

- [Security checklist and safe patterns](references/security-checklist.md) — code examples for safe URLs, sanitization, redirects, env handling, token storage trade-offs and headers.
