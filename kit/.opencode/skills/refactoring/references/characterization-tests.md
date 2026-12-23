# Characterization Tests

Characterization tests pin the **current observable behavior** of code before you change its structure. They are the safety net for a refactor: they must pass before you move code, remain unchanged while you move it, and still pass afterwards.

## What to characterize

Choose the highest seam that is cheap and stable, and cover the behavior you are about to move:

| Code you are moving | Best seam | What to assert |
| --- | --- | --- |
| Pure rules, formatters, parsers, mappers | Direct unit test in `lib/`/`model/` | Inputs and outputs for normal and edge cases (empty, invalid, boundaries) |
| Custom hook with state/effects | Hook test or a small probe component | Exposed state transitions and returned values through actions |
| Component / page | Testing Library interaction test | Roles, labels, visible text, focus, enabled/disabled, emitted callbacks |
| Data/API boundary | MSW with realistic handlers | Request shape and mapped success/error results; never mock the module under test |
| Storage/persistence boundary | Fake `Storage` or jsdom `localStorage` | Valid, empty, corrupt and unavailable cases |
| Critical user flow | Existing e2e/Playwright or a temporary test | Outcome visible to the user, reload persistence, no console errors |
| Layout/semantics only | `ui-verification` browser checklist + screenshots | Same headings/controls, keyboard order, responsive behavior |

If the code has no seam that can be tested cheaply, extract a pure function only after confirming its behavior from callers, or list the manual verification steps before touching it.

## Rules

- **Write tests against the old code first.** Run them on the unchanged implementation; they must pass. If one fails, you have described intended behavior instead of current behavior — inspect the code and adjust the expected behavior or record a separate bug.
- **Assert the contract, not the implementation.** Prefer roles, labels, text, return values and errors over internal state, class names, call counts or snapshots of the whole DOM.
- **Keep them unchanged during the refactor.** If a characterization test fails after a structural move, treat it as a real behavior regression until proven otherwise. Updating the expectation is only valid when the user explicitly changes the contract.
- **Cover the risky edges you are moving:** empty inputs, null/undefined, whitespace, long strings, ordering, duplicates, error branches, focus after destructive actions, persistence reload, and unusual formatting users already see.
- **Do not add characterization tests for unrelated code.** Cover the modules and flows affected by the refactor; leave the rest for another task.
- **Bugs are not contracts by default.** If current behavior is clearly broken and the fix is out of scope, record the failing scenario in the report instead of silently encoding the bug as a permanent requirement.

## Examples

### Pure rule

```ts
import { describe, expect, it } from 'vitest'
import { sortTasks } from './taskRules'

describe('sortTasks (characterization)', () => {
  it('orders active tasks before done tasks and keeps input order for ties', () => {
    const tasks = [
      { id: '1', title: 'Done', done: true },
      { id: '2', title: 'Active', done: false },
      { id: '3', title: 'Another active', done: false },
    ]

    expect(sortTasks(tasks).map((task) => task.id)).toEqual(['2', '3', '1'])
  })
})
```

### Component behavior

```tsx
it('keeps the entered title after a failed submit and announces the error', async () => {
  const user = userEvent.setup()
  render(<TaskForm onCreate={vi.fn().mockRejectedValue(new Error('offline'))} />)

  await user.type(screen.getByLabelText('Title'), 'Buy milk')
  await user.click(screen.getByRole('button', { name: 'Add task' }))

  expect(await screen.findByRole('alert')).toHaveTextContent('offline')
  expect(screen.getByLabelText('Title')).toHaveValue('Buy milk')
  expect(screen.getByRole('button', { name: 'Add task' })).toBeEnabled()
})
```

### Storage boundary

```ts
it('treats unreadable stored data as corrupt without throwing', () => {
  const storage = new MemoryStorage()
  storage.setItem('tasks', '{not-json')

  expect(readTasks(storage)).toEqual({ status: 'corrupt' })
})
```

## Workflow checklist

1. List the behaviors the refactor could break.
2. For each, identify an existing test or add a small characterization test.
3. Run the tests on unchanged code and confirm they pass.
4. Keep them untouched while refactoring; run them after every step.
5. After the refactor, compare results with the baseline and note any edge cases that remain unverified.

Temporary characterization scripts belong in a temp directory and must not be committed; tests that encode real, durable behavior can stay in the suite as regression coverage.
