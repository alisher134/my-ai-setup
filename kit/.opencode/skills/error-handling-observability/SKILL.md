---
name: Error Handling and Observability
description: Use when designing or reviewing frontend error handling and resilience — classifying errors, error boundaries, user-facing error states, retries and fallbacks, logging and error reporting, analytics events and feature flags.
---

# Error Handling and Observability

Failures are normal: networks drop, permissions change, servers return errors, users hit edge cases. A strong frontend makes failures visible, recoverable and diagnosable without exposing internals. Follow `readability-first` for the code; place error/telemetry modules per `fsd-architecture` (`model/` for state/errors, `api/` for error mapping, `shared/lib` for reporters/analytics wrappers).

## When this skill applies

- designing data fetching, mutations and forms that can fail;
- adding or reviewing error boundaries, fallback UI, retries, offline handling;
- adding error tracking (Sentry or similar), analytics, logging or feature flags;
- reviewing silent `catch`, blank screens or unhelpful error toasts.

## 1. Classify errors first

| Kind | Examples | How to handle |
| --- | --- | --- |
| **Expected domain / validation** | invalid form field, coupon expired, insufficient balance, 404 for a resource | Treat as data: typed error result or field errors; show inline message near the action; no stack trace, no error tracker noise |
| **Operational / transient** | network offline, timeout, 5xx, rate limit (429), conflict (409) | User-friendly message, retry when safe, preserve user input/state, report with context; deduplicate noise |
| **Auth / authorization** | 401 session expired, 403 forbidden | Redirect to login with return path (validated) or show permission state; clear stale private data; do not retry |
| **Unexpected bugs** | render exception, type error, impossible branch | Error boundary / global handler, generic fallback, report to tracker with context, never expose stack/internal details |

Do not use exceptions for normal control flow and do not swallow errors to empty `catch {}`.

## 2. User-facing error states

- **Every async area needs explicit states:** initial loading, refreshing, empty, error, success, disabled/submitting. Error states need an action (retry, go back, contact support) and preserve user work where possible.
- **Placement:**
  - field-level validation — inline next to the field, with an error summary for long forms;
  - section/block failure — local fallback inside that block so the rest of the page keeps working;
  - route/page failure — `error.tsx` / route error boundary with retry/reset and navigation escape;
  - unexpected app crash — root error boundary with a safe fallback and a reload action.
- **Feedback type:** inline message for forms and fields; toasts only for transient non-blocking outcomes (background save succeeded/failed); avoid toasts for critical errors users must act on; never `alert()`.
- **Messages:** explain what happened in user terms and what to do next; no raw `error.message`, status codes, stack traces, backend internals or PII.
- **Accessibility:** error containers use `role="alert"` or `aria-live="assertive"` when appropriate; focus moves to error summary/first invalid field on submit; errors are not conveyed by color alone.

## 3. React error boundaries

- Place boundaries at route/page level and around independent large widgets when a failure there should not blank the page. A single root boundary is the minimum, not the goal.
- Boundaries catch render/lifecycle errors in children; they do **not** catch event handlers, async callbacks, effects or SSR errors. Handle async/event errors in the code that runs them and report them explicitly.
- Provide a fallback component with retry/reset (`resetKeys`, router reset) and a report action; log the error in `componentDidCatch`/boundary effect to the error tracker with route/component context.
- In Next.js App Router use the framework's `error.tsx`/`global-error.tsx` conventions; keep server errors sanitized before reaching the client.

## 4. API and async errors

- Normalize every API failure in the service layer into one typed error shape (`ApiError` with status/code/message/fieldErrors — see `type-safety`); components and hooks switch on that shape, never on raw strings.
- Validate error response bodies with a schema before using them; fall back to a generic error if the body is HTML or malformed.
- **Retries:** only for idempotent reads and transient failures (network error, 5xx, 429 with `Retry-After`); never auto-retry 400/401/403/404 or non-idempotent writes without idempotency keys. Use exponential backoff + jitter in the query layer or a small helper; cap attempts.
- **Cancellation/timeouts:** cancel fetches on unmount/navigation/newer request (`AbortController`, query layer signal); add a reasonable timeout when the platform allows; surface offline state with `navigator.onLine` only as a hint (not proof).
- **Mutations:** handle failure explicitly (rollback optimistic update, keep form values, show actionable error). Guard double-submits.
- Do not silently convert failures into empty lists or zeros; that hides bugs and misleads users.

## 5. Logging, error reporting and analytics

- Add a single wrapper/module for error reporting (for example `reportError(error, context)`); components never import the tracker SDK directly everywhere.
- Capture useful, non-sensitive context: route, feature area, operation name, entity IDs, release/version, browser/runtime tags. Never send tokens, passwords, card data, full request bodies or PII.
- Configure source maps upload so stack traces are readable in the tracker but not exposed as public static files (see `frontend-security`).
- Reduce noise: ignore expected validation/401 errors, deduplicate repeated failures, sample high-volume events; alert on real regressions.
- Logging levels: remove noisy `console.log` before finishing; keep intentional `console.warn/error` for actionable diagnostics or use the project's logger.
- **Analytics events:** define a typed event contract (`object_action`, e.g. `order_created`, `checkout_failed`) with a small typed payload; call through a wrapper; no PII or secrets; avoid duplicate firing from renders/effects; document event names and required properties.
- Do not fire analytics in render; use event handlers or a single effect with cleanup/dedupe where event semantics require it.

## 6. Feature flags and graceful degradation

- If the project has flags: read them through a typed config/provider; default to safe/off when missing; flags are not authorization.
- Remove stale flags after rollout; keep flag names and owners documented.
- Degrade non-critical features instead of crashing the page: failed recommendations widget shows a compact fallback while the main content remains usable; failed analytics load never blocks rendering.

## 7. Workflow and verification

1. Trace every failure path in the feature: which errors can happen, which layer maps them, which UI state shows them.
2. Define the typed error shape; implement mapping in services/queries.
3. Implement UI states and boundaries; wire reporting/analytics at the edges.
4. Test error paths: MSW 4xx/5xx/network failures, empty states, boundary fallback render, retry behavior with fake timers, analytics payload without PII.
5. Review console/network during manual/browser verification; no unhandled promise rejections or React warnings left.
6. Run typecheck, lint, tests from `AGENTS.md`.

## Anti-patterns

| Anti-pattern | Fix |
| --- | --- |
| `try { ... } catch {}` | Handle, transform into typed error, or rethrow with context |
| `catch (e) { setError(e.message) }` showing raw backend text | Map to user-friendly message / typed error code |
| Single root error boundary and blank page on widget crash | Boundary per route/independent widget with local fallback |
| `alert('Error')` or raw toast with request details | Inline/actionable UI message, generic details-safe copy |
| Retrying every failed request automatically | Retry only safe transient failures with backoff |
| Reporting validation/401 errors to Sentry as crashes | Treat expected errors as data, filter noise |
| Sending full form/request data to analytics or tracker | Typed minimal context, IDs only, scrub PII |
| Analytics calls scattered across JSX and effects | One typed analytics module/wrapper with explicit events |
| Feature flags used as permission checks | Server-side authorization; flags only for rollout/UX |

## References

- [Error and observability patterns](references/error-patterns.md) — typed errors, boundaries, retry helper, reporting wrapper, analytics contract and tests.
