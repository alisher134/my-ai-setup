# Component Guidelines and Governance

Reference for the `design-system` skill. Adapt to the project's styling stack (Tailwind, CSS modules, CSS variables, CSS-in-JS) and framework conventions.

## 1. Token naming example (CSS variables)

```css
:root {
  /* semantic color tokens — components consume these, not raw palettes */
  --color-surface: #ffffff;
  --color-surface-muted: #f5f6f8;
  --color-text: #16181d;
  --color-text-muted: #5c6470;
  --color-border: #d9dde3;
  --color-accent: #2563eb;
  --color-accent-hover: #1d4ed8;
  --color-danger: #dc2626;
  --color-focus-ring: #2563eb;

  /* spacing scale */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-6: 1.5rem;
  --space-8: 2rem;

  /* typography */
  --font-body: 'Inter', system-ui, sans-serif;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --leading-tight: 1.25;
  --leading-normal: 1.5;

  /* shape and motion */
  --radius-sm: 4px;
  --radius-md: 8px;
  --shadow-md: 0 4px 12px rgb(0 0 0 / 0.08);
  --duration-fast: 120ms;
  --ease-standard: cubic-bezier(0.2, 0, 0, 1);
}

[data-theme='dark'] {
  --color-surface: #121419;
  --color-surface-muted: #1b1f27;
  --color-text: #f4f6fa;
  --color-text-muted: #a7b0be;
  --color-border: #2b313c;
  --color-accent: #60a5fa;
  --color-accent-hover: #3b82f6;
  --color-danger: #f87171;
  --color-focus-ring: #93c5fd;
}
```

Rules:

- Feature code uses semantic tokens (`bg-surface`, `text-text-muted`, `gap-4` via Tailwind theme mapping or `var(--space-4)`).
- Add a token only when a value recurs or carries design meaning; document decisions in the design-system docs.
- Never hardcode theme colors in components or branch on `theme === 'dark'` in JSX; let tokens handle it.

## 2. Primitive API checklist

For every new `shared/ui` component:

- [ ] Single purpose and name; folder `shared/ui/<name>/` with `index.ts` entry point.
- [ ] Props typed explicitly; native props extended when wrapping native elements.
- [ ] Variants/sizes modeled as string unions, not boolean combinations.
- [ ] Composable content via `children`/subcomponents; no bloated content-prop APIs.
- [ ] All states designed: default, hover, active, focus-visible, disabled, loading, error, empty, selected/checked where applicable.
- [ ] Keyboard and screen-reader behavior implemented once (dialog focus trap/Escape/return focus, menu arrow keys, combobox pattern, etc.).
- [ ] Accessibility baseline: semantic element, accessible name, `aria-*` only where necessary, focus ring visible, contrast passes in all themes, reduced-motion respected.
- [ ] Controlled and/or uncontrolled API chosen deliberately; `ref` forwarded when DOM access is expected.
- [ ] Tests: behavior/roles + keyboard interactions + a11y checks; stories when Storybook is used.
- [ ] No business logic, API calls or domain terms in `shared/ui`.

## 3. Composition example (Dialog)

```tsx
// shared/ui/dialog/Dialog.tsx (outline; adapt to project primitives)
export function Dialog({ open, onOpenChange, children }: DialogProps) {
  // accessibility behavior: focus trap, initial focus, Escape close, return focus, aria-modal, labelled by title
  return open ? (
    <div role="presentation" onMouseDown={handleBackdropClick}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId}>
        {children}
      </div>
    </div>
  ) : null;
}

export function DialogHeader({ children }: { children: ReactNode }) {
  return <header>{children}</header>;
}

export function DialogTitle({ children }: { children: ReactNode }) {
  return <h2 id={useDialogTitleId()}>{children}</h2>;
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <footer>{children}</footer>;
}
```

Feature code composes it with domain content:

```tsx
<Dialog open={isOpen} onOpenChange={setIsOpen}>
  <DialogHeader>
    <DialogTitle>Delete order?</DialogTitle>
  </DialogHeader>
  <p>This action cannot be undone.</p>
  <DialogFooter>
    <Button variant="ghost" onClick={() => setIsOpen(false)}>Cancel</Button>
    <Button variant="danger" onClick={confirmDelete}>Delete</Button>
  </DialogFooter>
</Dialog>
```

Prefer an existing accessible primitive/headless library already in the project (Radix, React Aria, Headless UI, MUI, etc.) rather than reimplementing focus management from scratch.

## 4. Storybook story pattern

```tsx
// shared/ui/button/Button.stories.tsx
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from './Button';

const meta = {
  title: 'Shared/Button',
  component: Button,
  args: { children: 'Save changes', variant: 'primary', size: 'md' },
  argTypes: {
    variant: { control: 'select', options: ['primary', 'secondary', 'ghost', 'danger'] },
    size: { control: 'select', options: ['sm', 'md', 'lg'] },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Primary: Story = {};
export const Secondary: Story = { args: { variant: 'secondary' } };
export const Loading: Story = { args: { isLoading: true } };
export const Disabled: Story = { args: { disabled: true } };
export const LongLabel: Story = { args: { children: 'Очень длинная подпись кнопки для проверки переноса' } };
```

- Cover meaningful states, not every prop permutation.
- Keep stories business-agnostic; domain examples belong in docs/usage.
- Enable a11y addon when available; run interaction tests for keyboard-critical widgets.

## 5. Governance workflow

1. **Request:** feature team needs a UI pattern; check inventory and existing primitives first.
2. **Decide:** extend an existing primitive or add a new one; reject one-off components in `shared/ui` until reused or foundational.
3. **Design:** API props, variants, token usage, accessibility behavior, states, docs/stories/tests.
4. **Build:** implement with `react-component` + `readability-first`; no business logic.
5. **Adopt:** replace local duplicates incrementally; do not break existing consumers mid-migration.
6. **Maintain:** visual regression/a11y/tests on changes; changelog/migration notes.

## 6. Deprecation and breaking changes

- Prefer additive changes: add new prop/variant/component, keep old working, mark deprecated in docs/Storybook and (if the project supports it) a dev-only console warning.
- Provide a migration example and codemod when many usages exist; track occurrences with `rg "OldComponent|oldProp"`.
- Remove deprecated API only after the agreed period/major release; never silently change defaults or visual output without review.
- Deprecating a token: map old token to new via CSS variable alias temporarily, document replacement, remove after migration.

## 7. Theming checklist

- [ ] Components consume semantic tokens only; no image/color literals that break dark mode.
- [ ] Theme switch applies before first paint when persisted; no flash of wrong theme.
- [ ] Contrast and focus ring verified in all supported themes.
- [ ] Reduced motion respected for animations/transitions.
- [ ] Storybook/visual tests run for supported themes if available.
- [ ] Print/high-contrast overrides only if required, via tokens not per-component hacks.

## 8. Component file template

```text
shared/ui/<component>/
├── <Component>.tsx
├── <Component>.test.tsx
├── <Component>.stories.tsx   # when Storybook is used
├── index.ts                  # public API: component + public prop types only
└── README.md                  # optional usage notes for complex widgets
```

Keep internal helpers unexported. Consumers import `@/shared/ui/<component>` — not deep internal files.
