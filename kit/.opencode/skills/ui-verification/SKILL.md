---
name: UI Verification
description: Verify user-visible frontend work in a real browser before declaring it done — desktop/tablet/mobile screenshots, keyboard and focus, every UI state, console/network errors, axe, persistence, Core Web Vitals smoke and visual polish. Use after implementing UI changes or fixing UI bugs.
---

# UI Verification

Tests and code review are not enough for user-visible work. Open the product the way a user would, exercise it in a real browser, and report evidence. Use this skill for every feature, bug fix or refactor that changes what a user sees or does.

## 1. Define what must be verified

- Read `AGENTS.md`, the relevant `.opencode/docs/` files and the task's acceptance criteria.
- List the checks you will perform:
  - primary user flow and destructive/irreversible actions;
  - every UI state that applies: loading, empty, error, success, disabled/submitting, permission;
  - edge inputs: empty, whitespace-only, very long text, special characters, duplicate items, invalid stored data;
  - persistence: reload the page and reopen the app in a new tab;
  - keyboard-only operation and focus after every action;
  - responsive layouts at mobile (about 375px), tablet (about 768px) and desktop (about 1280px), plus a narrow 320px check where content is dense;
  - console errors, page errors, failed requests and unexpected network calls;
  - a quick production-preview performance smoke (LCP, CLS, INP/long tasks) when performance is in scope.
- If the task description is vague, derive concrete expectations from existing behavior and note your assumptions explicitly.

## 2. Prepare the running app

- If `.opencode/docs/verification.md` exists, use its Launch, Doctor, Drive, Evidence and Cleanup recipe and the relevant feature-map flows first. If it is missing, stale or wrong for this app, note that in the report and suggest `/verify-setup` to refresh it.
- Run the project's fast checks first (typecheck, lint, tests) and fix failures before browser work.
- Build and start the production preview, or the dev server when preview is not available. Do not verify only against unit tests.
- Prefer the project's existing e2e setup when it already covers the flow; use ad-hoc Playwright/browser checks for exploratory and visual work.
- If a browser tool is available, use it. Otherwise use Playwright from the project's dependencies — see [Browser recipes](references/browser-recipes.md) for a ready script.
- Put temporary scripts, screenshots and traces in a temp directory outside the repository; never commit them unless they become a deliberate, reviewed test or design asset.

## 3. Exercise the UI

### Functional flows

- Walk the primary flow end to end, including add/edit/delete/filter/toggle/undo or whatever the feature does.
- Verify reload persistence and a fresh tab/session when the feature saves data.
- Exercise failure paths: validation errors, empty state, invalid or unavailable storage/API, double submit, rapid repeat clicks.
- Confirm user feedback is perceivable and dismissible; a successful action must not silently do nothing.

### Keyboard and focus

- Tab through the whole flow without a mouse; every interactive control must be reachable with a visible focus indicator.
- Confirm logical focus order and focus return after dialogs/menus close; Escape closes overlays and returns focus to the trigger.
- After an action that removes or filters an item (delete, toggle, filter), check where focus went — it must not be lost to `<body>` or jump unpredictably.
- Check form labels, error association and screen-reader-relevant messages (`role="alert"`, `aria-live` used sparingly).

### States and resilience

- Capture loading, empty, error, populated, validation-error and submitting states where they exist.
- Check long text, missing text, many items and narrow viewports for clipping, overlap, horizontal scroll and hidden controls.
- If storage or API can fail, simulate the failure (block storage, return an error/empty response) and confirm the UI stays usable and explains what happened.

### Performance and loading smoke

- When performance matters, record a quick lab baseline on the production preview for LCP (≤2.5 s target), CLS (≤0.1) and INP/long tasks (≤200 ms INP target); note device, throttling and data size. Lab numbers are not field data.
- Use the `PerformanceObserver` snippet in [Browser recipes](references/browser-recipes.md) or the project's Lighthouse/Web Vitals setup; report numbers, not adjectives.
- Check the loading path: no blank first paint, images/fonts reserve dimensions, no content shift after load, and slow or failed requests show visible states.

### Accessibility and diagnostics

- Run axe on populated and error states, not only an empty page. Zero violations is a floor, not proof of accessibility; axe also reports `incomplete` contrast checks on short text and control borders — inspect computed styles yourself.
- Collect `console` errors, `pageerror`, failed requests and unexpected 4xx/5xx responses; investigate every unexpected one.
- Check reduced-motion behavior and color contrast for important text and focus indicators.

### Visual quality pass

- Look at desktop, tablet and mobile screenshots as a designer: visual hierarchy, alignment, spacing rhythm, typography scale, contrast, states that look intentional, readable microcopy.
- Use the project's tokens and patterns; flag raw colors, magic spacing, inconsistent radii or duplicated components.
- Prefer restraint: no unnecessary gradients, glows, decorative motion or icon walls; polish comes from clear hierarchy and consistent spacing, not decoration.
- Verify light/dark themes if the project supports them.

## 4. Fix loop

- Fix every real Blocker/Major issue found and re-run the affected flow plus the project's relevant checks.
- Re-verify focus and the previously failing state after the fix; do not assume a layout fix did not affect keyboard behavior.
- Keep the fix focused; do not rewrite unrelated UI while verifying.

## 5. Evidence and report

Report concisely with evidence:

- scope and viewports checked;
- commands run and their results;
- flows and states exercised;
- screenshots (temp paths) or tool observations;
- axe/console/network results, plus LCP/CLS/INP numbers if a performance smoke was run;
- every defect found, its severity, reproduction steps and whether it was fixed;
- what could not be verified and why.

Never claim "verified in browser" without concrete observations. If no browser/Playwright is available, state that explicitly and list the manual checks still required. After fixing and re-verifying, run the independent `verifier` subagent (or `/verify`) for final acceptance.
