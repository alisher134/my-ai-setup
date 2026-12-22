---
name: React Component
description: Build or refactor a React component following project conventions — typed props, composition, state placement, effects, styling tokens, accessibility and component tests. Use when creating or substantially changing a UI component.
---

# React Component

## Before coding

- Find the closest existing component or primitive and the design tokens/styles used in this project. Reuse or extend them.
- Read `.opencode/docs/design-system.md` and `.opencode/docs/conventions.md` when present.
- Check which framework mode, component library, CSS strategy and test utilities the project uses, and follow them.
- Apply the `readability-first` skill: keep the component focused on rendering and props, and move stateful or data logic into hooks and services.
- In a Feature-Sliced Design project, follow the `fsd-architecture` skill to place the component in the right layer, slice and segment and import only through public APIs.

## Component API

- Give props an explicit TypeScript interface/type; avoid `any` and avoid boolean prop explosions — prefer variants or composition.
- Extend native element props when the component wraps a native element, using the pattern already used in the project (for example `ComponentPropsWithoutRef<'button'>`).
- Keep the public API small; colocate internal helpers instead of exporting them.
- Forward refs only when the component wraps a focusable/interactive element or an existing library pattern requires it.

## State and effects

- Derive values during render instead of syncing them with `useEffect`.
- Keep state as close as possible to where it is used; lift only when shared.
- Use URL state for shareable filters/tabs/pagination when the project already does so; use the existing server-state library for remote data; do not fetch in effects when a query layer exists.
- Never copy server data into `useState` just to mirror props or query results.
- Effects are for synchronizing with external systems only; every subscription, timer or listener returns cleanup.
- Add `memo`/`useMemo`/`useCallback` only for measured or clearly structural reasons, not by default.
- With server components: keep `'use client'` at the smallest interactive leaf; no hooks or browser APIs in server components.

## Styling

- Use the project's tokens, utilities and class conventions (Tailwind config, CSS variables, theme). No magic hex colors or pixel values when tokens exist.
- Support responsive layouts and existing themes (dark/light) if present.
- Avoid layout shift: reserve space for async media and skeletons.

## Accessibility and semantics

- Choose the native element first (`button`, `a`, `input`, `dialog`, headings, lists). Add ARIA only when no native element fits.
- Buttons perform actions, links navigate. Every control is reachable and operable by keyboard with a visible focus state.
- Inputs have programmatic labels; errors are associated and announced; icon-only controls have accessible names.
- Modals and drawers manage focus (trap, initial focus, return focus) and close on Escape.

## Tests

- Test through roles, labels and text, not class names or internal state.
- Cover the main interaction plus disabled, loading, error and empty variations the component supports.
- Run typecheck, lint and the relevant tests; verify visually in a browser or screenshot when possible.

## Avoid

- Creating a global state store or context for one component.
- Using array index as key for reorderable lists.
- Mutating props or state objects in place.
- Disabling lint or type rules to make things pass.
