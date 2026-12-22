---
name: State and Data
description: Use when choosing where state lives, fetching or caching server data, handling loading/error/race conditions, sharing filters through the URL, managing forms, using context or global stores, or removing unnecessary effects and duplicated state.
---

# State and Data

Most frontend complexity comes from putting state in the wrong place or copying it between sources of truth. Use the `readability-first` skill for code quality and `fsd-architecture` for placement (`model/` for state and rules, `api/` for requests); this skill helps choose **which state**, **where it lives**, and **how data flows**.

## The five kinds of state

| Kind | Examples | Default home |
| --- | --- | --- |
| **Server state** | API data, user profile, lists, mutations | The project's query layer / server loaders / RSC because it is asynchronous, shared and cacheable |
| **URL state** | filters, search, sort, active tab, page, pagination | URL search params — shareable, reload-safe, back-button friendly |
| **Form state** | field values, touched, errors, dirty, submitting | Form library or local reducer in the form component; not a global store |
| **Local UI state** | modal open, hover, active menu, expanded section, draft input | `useState`/`useReducer` inside the component that owns it |
| **Global client state** | theme, session flag, feature flags, cross-feature prefs | Small store/context only when genuinely shared across distant parts of the app |

**Derived state is not state.** Compute filtered lists, totals, labels and flags during render from existing sources.

## Decision rules

- **Server data is not copied into `useState` or a global store.** Use the query layer (for example TanStack Query, SWR, Apollo, RSC/loaders per project) and its cache; if the project has no data layer, wrap service calls in a focused hook and say so.
- **Shareable view state goes to the URL** if users reload, share or use Back/Forward with it: search, filters, tabs, sort, pagination. Use the router's search-params API. Do not mirror URL state into `useState` unless needed as an editable draft.
- **Keep state colocated.** Start in the component that renders it. Lift only when a sibling needs it or when two distant branches genuinely share it.
- **Do not reach for global state by default.** Prefer local state, lifted state, URL state, query cache, then context/store last.
- **Context is for genuinely shared, low-frequency values** (theme, auth session, i18n). Split contexts by concern and keep their values stable; do not put a whole app's state into one context.
- **Derive, don't synchronize.** `useEffect(() => setX(derive(a, b)), [a, b])` is a bug magnet. Compute directly or use `useMemo` only when computation is expensive.
- **Effects are for external systems only.** Fetching, subscriptions, timer wiring, DOM measurement, analytics on mount. Events (click, submit, change) are handled in event handlers, not effects watching flags.
- **Reset state with keys.** When the same component shows a different entity, use `key={entity.id}` to reset local state instead of writing effects that reset fields.
- **One source of truth per piece of data.** Duplicated state across URL, store and component leads to drift; choose one owner.

## Server state and async data

- Define the service function in the API layer: typed input, validated output, normalized errors (see `type-safety` and `frontend-security`).
- Choose a stable, serializable query key: arrays of primitives, domain-specific (`['orders', { filter, page }]`), centralized key factory per feature when keys are reused.
- Handle every UI state explicitly: initial loading, background refreshing, empty, error with retry, success, disabled/optimistic pending. Do not collapse error and empty into one blank state.
- **Mutations:** invalidate or update the exact affected query keys; for optimistic updates, snapshot previous data, apply update, rollback on error, and reconcile with the server result. Use only when the UX benefit is real.
- **Race conditions and cancellation:** use the query library's built-in cancellation; for manual fetches use `AbortController` or an ignore flag with cleanup. Never let an older response overwrite a newer one.
- **Retries:** retry only idempotent reads and transient failures; do not retry validation/401/403 by default; let the query layer handle retry/backoff policy.
- **Polling/subscriptions:** use query refetch intervals or subscription APIs with cleanup; stop when the component unmounts or becomes irrelevant.
- **Do not call `setState` after unmount or stale closures**: guard async callbacks with cancellation or effect cleanup.

## URL state patterns

- Parse URL params into a typed object with defaults (`parseOrderFilter(searchParams.get('status'))`), validate invalid values and fall back.
- When updating filters, reset pagination to page 1; preserve unrelated query params.
- Prefer `replace` navigation for live typing filters if history spam is undesirable; `push` for deliberate navigation.
- Keep local input state only if needed for debounced typing; commit final value to the URL.

## Forms

Use the `forms-validation` skill for detailed guidance. Core rules here: the schema is the source of truth for values/validation; server errors map to typed field/form errors; submission state is explicit; keep values on failure; disable submit while pending; do not store form state globally unless resuming a multi-step flow.

## State in FSD and readability-first

- FSD: cross-feature state in entities `model/` or dedicated feature `model/`; server requests in `api/`; page-level view state and its hook in `pages/<page>/model/`; shared base clients in `shared/api/`.
- readability-first: one hook per responsibility (`useOrders`, `useOrderFilters`, `useCheckout`), explicit named return object, no God hook that wraps the whole app. Return derived values and actions, not raw setters for internal implementation details.

## Workflow

1. List every piece of state and where it comes from (server, URL, form, UI, global).
2. Place each one according to the rules above; identify and remove duplicates.
3. Design data flow: service → hook/query → components; props/callbacks for UI events.
4. Implement state and data logic in `model/`/`api/` (or project equivalents), keeping render components free of requests and business rules.
5. Cover states with tests (MSW for network; URL/form state tests as appropriate) per `testing-strategy`.
6. Verify: typecheck, lint, tests; check loading/error/empty/race scenarios manually or in a browser tool.

## Anti-patterns

| Anti-pattern | Replace with |
| --- | --- |
| Copying query data into `useState`/store | Read from query layer; derive view data |
| `useEffect` fetch in many components | Service + query layer/hook; one owner per resource |
| `useEffect` syncing props to state / deriving values | Derive during render; reset with `key` |
| Filter/tab/page state only in `useState` when URL matters | URL search params (validated) |
| One global store for every piece of UI state | Local state first; global only for real cross-cutting needs |
| Boolean soup (`isLoading`, `isSuccess`, `isError`) | Query library state or discriminated union |
| Duplicate sources of truth (store + URL + local) | One owner, pass values down |
| Unstable context value causing full subtree rerenders | Split contexts, memoize value intentionally, update only what consumers need |
| `setLoading(true); fetch...; setLoading(false)` without cancellation | Query layer or hook with cleanup/AbortController and explicit error state |
| Storing secrets or sensitive form data in global/local persistence without need | Keep in memory; follow security skill |

## References

- [Data and state patterns](references/data-patterns.md) — query hook + service, URL filters, race cancellation, optimistic updates, context/store boundaries and tests.
