---
name: Forms and Validation
description: Use when building or reviewing forms — schema-based validation, field state and errors, server error mapping, submission and pending states, accessible fields, multi-step wizards, array fields and unsaved-changes handling.
---

# Forms and Validation

Forms are where UX, data integrity and accessibility meet. The validation schema is the source of truth for shape and rules; the UI renders fields and feedback; the server is the final authority. Apply `readability-first`; place schemas/rules in `model/` and request logic in `api/` (FSD), using `type-safety`, `state-and-data`, `testing-strategy` and `a11y-audit` where relevant.

## When this skill applies

- building or modifying any form (login, checkout, profile, filters with validation, admin CRUD);
- reviewing validation rules, error messages, submit behavior, form accessibility;
- multi-step forms, dynamic fields or draft persistence.

## 1. Schema first

- Define the form schema once with the project's validation library (Zod, Valibot, Yup, etc.). Infer the form value type from the schema; do not hand-write a duplicate interface.
- Rules mirror server constraints but the server validates again. Keep client validation messages tied to error codes/keys, not ad-hoc strings scattered in JSX.
- Defaults: initialize `defaultValues` explicitly for every field (including empty strings/nulls) so inputs stay controlled and resets predictable.
- Normalize input at boundaries: trim strings, parse numbers/dates explicitly; avoid implicit coercion bugs (`valueAsNumber` returning `NaN`).
- Cross-field rules (password confirmation, date ranges, conditional required fields) live in the schema via `superRefine`/`refine` or pure rule functions, not in click handlers.

## 2. Form state and library choice

- Use the project's form library (for example React Hook Form + schema resolver); do not mix two form approaches on one screen. Without a library, a small `useReducer`/state hook in the form module is acceptable for simple forms.
- Keep form state local to the form; lift only if a multi-step wizard or a parent needs to read/persist it.
- Track explicit submission state: `idle | submitting | success | error` (or library equivalents); do not infer from loose booleans.
- Reset semantics: reset after success only when appropriate (for example after creating a new item); keep values after network failure; reset when editing a different entity (use `key` or explicit reset).

## 3. Validation timing and UX

- Default: validate on submit and on blur; after a field has an error, re-validate on change so the error clears as the user fixes it. Avoid aggressive validation on first keystroke before the user finishes.
- Validate on change for constraints that benefit from instant feedback (password strength, character count), but keep error announcements polite and not noisy.
- Async validation (username uniqueness, coupon): debounce, cancel outdated requests, show checking state, handle request failure distinctly from "taken".
- Do not block typing or hide messages; errors explain how to fix the input.
- Error summary on submit for long forms: focus the summary or first invalid field; each error links to its field when feasible.
- Disabled submit only when truly invalid and user has attempted? Prefer keeping submit enabled and showing validation feedback (discoverable errors). For pending submission, disable submit and prevent double submit.

## 4. Submission and server errors

- Submit handler: prevent default, validate, serialize typed payload, call API via service; never put raw `fetch` in the component.
- On validation failure: map field errors to fields, form-level message for general errors.
- On server 422/field errors: map by field name, keep entered values, move focus to first error/summary, show form-level message for unmapped errors.
- On 401/403/network/5xx: keep values, show actionable message, allow retry/double-submit protection; do not clear the form silently.
- Disable controls that trigger duplicate actions while submitting; allow navigation only with an unsaved-changes warning if needed.
- Server action / React 19 forms: follow `nextjs-app-router` patterns (`useActionState`, validation and authorization inside action, revalidate after success).

## 5. Accessibility (non-negotiable)

- Every input has a programmatic label (`<label htmlFor>` or wrapping label); never placeholder-only labels.
- Errors: associate message with `aria-describedby`, set `aria-invalid="true"`, keep `role="alert"`/`aria-live` appropriate; do not rely on red color alone (add icon/text).
- Required fields: indicate visually and programmatically (`required`/`aria-required`) with text hint if not obvious; mark optional fields when most are required.
- Group related controls with `fieldset`/`legend` (radio groups, checkbox groups, address groups); error summary uses a heading and list of links.
- Focus management: after failed submit, focus error summary or first invalid field; after async field validation, don't steal focus; on step change in wizard, focus heading.
- Keyboard: submit on Enter where expected, Escape closes dialogs, custom controls keep native semantics where possible.
- Attributes: `type` and `inputMode`/`autoComplete` (email, tel, one-time-code, current-password, new-password, street-address), `name` on every field, proper labels.
- Disabled vs read-only: use `disabled` only when submission must be blocked; explain why if non-obvious.

## 6. Complex forms

- **Field groups:** extract reusable `FormField`, `TextField`, `SelectField` primitives (design-system / shared/ui) with label/error/hint wiring once.
- **Dynamic arrays:** use library array API (`useFieldArray`) with stable ids as keys (not index); add/remove accessible buttons; validate each row and array-level limits.
- **Multi-step wizards:** step state in parent or URL if shareable; validate current step before next; allow Back; summarize/review before submit; preserve values across steps; focus heading on step change.
- **Conditional fields:** when a field becomes irrelevant, clear its value and errors; validate only active fields; keep field names stable.
- **Drafts/persistence:** if persisting drafts (localStorage/API), define versioned schema, validate on restore, clear on success/logout, be mindful of sensitive data (security skill).
- **Unsaved changes:** warn on navigation when dirty and data would be lost; don't warn after successful submit/reset.

## 7. Forms in FSD and readability-first

- FSD: schema + form hooks + pure rules in `model/`; submit request in `api/`; form component and fields in `ui/`; shared field primitives in `shared/ui`. A form used across pages is a feature (`features/<action>/ui/...Form.tsx`); a page-specific form may live in `pages/<page>/ui`.
- readability-first: keep the form component focused on layout composition; extract field components and submit logic; no fetch/business calculations in JSX; meaningful names; small focused functions; constants for limits/labels.

## 8. Workflow and verification

1. Identify fields, types, rules, conditional behavior, API contract and success outcome.
2. Write/confirm schema + inferred types; implement pure validation/mapping rules; unit test them.
3. Build field UI using shared primitives; wire form library/hook state; add accessibility semantics.
4. Implement submit via service; map server errors; add pending/success/error handling.
5. Tests (see `testing-strategy`): valid submit, validation errors, server field error, network failure keeps values, pending disables submit, keyboard-only flow, a11y roles/descriptions.
6. Verify typecheck, lint, tests and manual/browser keyboard check; report what was verified.

## Anti-patterns

- Placeholder-only labels; errors not associated with inputs; errors shown only in a toast.
- Duplicated validation rules/types between schema and component; rules in click handlers.
- `useEffect` syncing form values on every render or watching fields to compute validity.
- Clearing form inputs on failed submit; submitting twice because button isn't disabled; losing values on validation error.
- Saving card data/PII to localStorage or logs.
- Index keys for dynamic field arrays; conditional `required` without schema update.
- Submitting raw `FormData` straight to fetch without validation/typed mapping in the component.

## References

- [Form recipes](references/form-recipes.md) — schema + React Hook Form example, accessible field component, server error mapping, multi-step skeleton and tests.
