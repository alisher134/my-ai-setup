---
name: Design to Code
description: Turn a design (Figma, Pencil, screenshot or exported image) into React components that match the project's design system, with states, responsive behavior and visual verification. Use when implementing UI from a design source.
---

# Design to Code

## 1. Inspect the design source

- Use connected design tools (for example Pencil or Figma MCP) when available; otherwise ask for screenshots or exports and note what assets are missing.
- Identify layout structure, spacing, typography, colors, radii, shadows, icons and the breakpoint states shown.
- Ask when the design is ambiguous (missing states, unclear behavior, unspecified breakpoints) instead of inventing brand decisions.

## 2. Map to the design system

- Read `.opencode/docs/design-system.md` and look for existing tokens, primitives and similar components.
- Reuse existing tokens and components; map design values to the closest system token. If the design introduces a genuinely new token or primitive, name it and flag the addition instead of scattering magic values.
- Keep semantics in mind: design layers suggest structure, but choose DOM elements by meaning (buttons, links, lists, headings).

## 3. Define the component contract

- List components to create or change with typed props and states.
- Include states not shown in the design: hover, focus-visible, active, disabled, loading, empty, error, long text, RTL if supported.
- Note responsive rules: which elements stack, hide, reflow or change density.

## 4. Implement

- Build from primitives up: tokens, then small components, then layout, then integration.
- Match the project's styling approach and file conventions; keep markup semantic.
- Use real or clearly local placeholder data only for verification; never ship invented data.

## 5. Verify visually and functionally

- Run typecheck, lint, tests and the dev server.
- With a browser tool or screenshots, compare implementation versus design at desktop and mobile widths; check keyboard focus and hover/focus-visible states.
- Iterate on spacing and typography mismatches before reporting; list anything still different and why.

## 6. Report

Summarize components created or changed, token or design deltas found, states covered, screenshots or visual checks performed, and assets or decisions needed from the designer.
