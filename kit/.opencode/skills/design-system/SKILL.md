---
name: Design System
description: Use when building or maintaining a design system or shared UI kit — design tokens, theming, shared UI primitives, component API conventions, Storybook documentation, visual regression, adoption and deprecation.
---

# Design System

A design system keeps UI consistent and cheap to change: tokens carry visual decisions, primitives encapsulate accessibility and interaction, and documented patterns stop every feature from reinventing buttons, modals and forms. For one-off feature UI use `react-component`; use this skill when building or governing shared UI (`shared/ui` in FSD projects). Code follows `readability-first`.

## When this skill applies

- creating or refactoring `shared/ui` primitives and shared patterns;
- introducing/changing tokens, themes or dark mode;
- standardizing duplicated buttons, inputs, dialogs, tables, badges;
- setting up Storybook, visual regression or component documentation;
- deprecating or migrating component APIs.

## 1. Tokens first

- One source of truth: CSS custom properties, Tailwind theme config, or a tokens file — whichever the project uses; do not duplicate palettes in components.
- Semantic tokens over raw palette values: `--color-surface`, `--color-text-muted`, `--color-border`, `--color-accent`, `--color-danger` rather than `blue-500`/`#1d4ed8` in feature code. Changing a theme should not require editing components.
- Token groups: color, typography (family/size/weight/line-height), spacing, radii, borders, shadows/elevation, motion (duration/easing), breakpoints, z-index scale.
- Every token has a purpose/name that scales; avoid one-off tokens without a documented need. Tokens are a public contract: rename/deprecate deliberately.
- Feature/entity code does not introduce raw hex values or magic pixel spacing when tokens exist (see `readability-first`).

## 2. Primitive API conventions

- One component per folder (`shared/ui/button/Button.tsx`, `index.ts`, tests, stories when the project uses them).
- API rules:
  - explicit variants (`variant="primary"`, `size="sm"`) instead of piles of boolean props;
  - extend native props when wrapping a native element (`ComponentPropsWithoutRef<'button'>`);
  - compose with `children`/slots for flexible layout (`<Modal><ModalHeader/><ModalFooter/></Modal>`), not dozens of content props;
  - controlled/uncontrolled patterns only when genuinely needed; otherwise simple controlled component;
  - forward refs where consumers need DOM access (or `ref` prop per project's React version/conventions);
  - default `type="button"` for buttons unless inside a form submit context; `disabled`/`aria-busy` states built in.
- Accessibility is built into primitives, not left to consumers: focus-visible styles, keyboard interaction for dialogs/menus/comboboxes, labels wired via ids, contrast tokens, reduced-motion handling.
- No business logic or API calls in `shared/ui`; business-specific compositions live in `entities`/`features`/`widgets` (FSD).

## 3. Shared patterns and composition

- Primitives: Button, IconButton, Input, Textarea, Select, Checkbox, Radio, Switch, Field/FormField, Dialog, Drawer, Tooltip, Popover, Menu, Tabs, Table, Pagination, Toast, Badge, Skeleton, EmptyState.
- Composite patterns (FormField, DataTable, ConfirmDialog) can live in `shared/ui` if business-agnostic; anything that knows domain terms belongs higher in the layers.
- Prefer composing primitives in the consuming feature over adding a prop for every layout variation.
- Search the inventory before creating a new component; if two components solve the same problem, consolidate.

## 4. Storybook and documentation

When the project uses Storybook, a primitive is not done until it has:

- stories for every meaningful state (default, variants, sizes, disabled, loading, error, long content, empty, mobile viewport when relevant);
- interactive stories/play functions for important interactions when the project uses them;
- a11y addon checks passing (automated part; keyboard still checked manually);
- usage guidance: when to use, when not to use, do/don't examples.

Without Storybook, keep a component catalog in docs with examples and the same state coverage in tests. Keep docs close to code; update them in the same change.

## 5. Theming

- Themes switch semantic tokens (light/dark/high-contrast/brand), not component internals.
- Use CSS variables/media queries and a theme provider/attribute on the root; components consume semantic tokens only.
- Support `prefers-reduced-motion` and `prefers-color-scheme` where relevant; avoid flash of wrong theme (initialize before paint if persisted).
- Verify contrast and focus styles in every supported theme; visual tests/screenshots when available.

## 6. Governance and lifecycle

- Adding a component: prove the need (used in 2+ places or clearly foundational), check existing inventory, define API + tokens + a11y + tests + docs.
- Changing API: treat as a breaking change; add new API alongside old, migrate usages in small steps, mark old deprecated with a removal plan.
- Deprecation: document replacement, add runtime/dev warning if the project uses one, track usages (`rg`), remove after agreed period or major version.
- Keep a changelog or migration notes for the internal kit when the team grows; assign an owner/reviewer for `shared/ui`.
- Visual regression tests for stable primitives if the project has them; otherwise rely on stories + interaction/a11y tests and careful review.

## 7. Workflow

1. Inventory existing primitives/tokens and identify the gap or duplication.
2. Define the API contract in props (variants, slots, states) and token usage; decide tests/stories.
3. Implement the primitive in the right folder (`shared/ui/<name>/` in FSD) with accessibility baked in; use `react-component` + `readability-first`.
4. Add stories/tests (states, keyboard, a11y, visual where available) and docs.
5. Replace usages incrementally; remove duplicated local components only after migration.
6. Verify: typecheck, lint, tests, Storybook build if present.

## Anti-patterns

| Anti-pattern | Fix |
| --- | --- |
| Raw hex/px values across feature components | Semantic tokens in one source of truth |
| `isPrimary isSmall isBlock isDanger` boolean explosion | `variant`/`size` props or composition |
| Duplicate Button/Input implementations per feature | One primitive in `shared/ui`, feature composition above |
| Dialog without focus trap/Escape/return focus | Reuse an accessible primitive; add missing behavior once |
| Overlay/Modal content built from many content props | Composed subcomponents/slots |
| Business logic inside `shared/ui` | Move to entities/features/widgets |
| Theme-specific overrides inside every component | Themed semantic tokens |
| Deprecated prop kept forever with no migration | Document replacement, migrate usages, set removal milestone |

## References

- [Component guidelines and governance](references/component-guidelines.md) — token naming, primitive API checklist, Storybook story patterns, theming, deprecation workflow.
