---
name: Accessibility Audit
description: Audit and fix accessibility of a page, component or change set — semantics, keyboard and focus, forms and errors, ARIA, contrast and motion — with verification. Use when asked for an accessibility check or before shipping user-facing UI.
---

# Accessibility Audit

Automated tools catch only part of the problems. Combine code inspection, keyboard reasoning and, when available, automated checks.

## 1. Scope

- Identify the page, component or flow to audit and read its code plus the design-system conventions.
- If a browser tool is available, plan to exercise the UI; otherwise reason from code and report what still needs manual browser confirmation.

## 2. What to check

**Semantics and structure** — headings in order and not skipped, landmarks, lists, buttons versus links, native elements before ARIA, no `role="button"` on a `div` without full keyboard support.

**Keyboard and focus** — every interactive control reachable in logical order; visible focus indicator with sufficient area/contrast (WCAG 2.2 Focus Appearance, 2.4.13); no keyboard traps; focused controls are not hidden behind sticky headers, footers or overlays (Focus Not Obscured, 2.4.11); modals, drawers and menus move focus in, trap it, close on Escape and return focus; skip links where needed; custom widgets implement expected key behavior.

**Forms** — every input has a label; required and invalid states are programmatic; error messages are associated (`aria-describedby`, `aria-invalid`) and announced; errors are not color-only; groups use fieldset/legend or equivalent.

**Names and images** — icon-only buttons have accessible names; images have meaningful `alt` or empty `alt` when decorative; SVGs have titles or are hidden.

**Dynamic content** — status, toast and loading updates are announced appropriately (`aria-live` sparingly); `aria-expanded`, `aria-controls`, `aria-selected` reflect real state; focus is managed after navigation or route change when needed.

**Visual** — text contrast including states and placeholders, focus indicator contrast, no information by color alone, reduced motion respected, target size at least 24×24 CSS px or equivalent spacing (WCAG 2.2 Target Size, 2.5.8), dragging actions have a non-dragging alternative (2.5.7), zoom and reflow not broken (no fixed-height text containers).

**WCAG 2.2 forms and cognition** — let users paste into password fields and use password managers; avoid forcing re-entry of information already provided earlier in the flow (Redundant Entry, 3.3.7); do not require a cognitive-function test for login (Accessible Authentication, 3.3.8).

**ARIA discipline** — no redundant or invalid ARIA, no `aria-hidden` on focusable elements, no positive `tabindex`.

## 3. Automated checks when available

- Run axe or the project's accessibility tests or Storybook a11y addon. Do not treat zero automated violations as done.

## 4. Fix and verify

- Prefer fixing with native elements over adding ARIA.
- Keep changes focused; run typecheck, lint and relevant tests after fixes.
- Re-verify each issue; with a browser tool, tab through the flow and check focus order.

## 5. Report

List findings with severity, `path:line`, user impact, and the fix applied or proposed. Note which issues were verified by a tool, which by manual reasoning, and which still need a browser or screen-reader check.
