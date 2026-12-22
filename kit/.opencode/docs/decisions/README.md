# Architecture Decision Records

Record decisions that are expensive to reverse or non-obvious to newcomers:
library choices, rendering and data-fetching strategy, state ownership, folder
boundaries, API contracts, testing strategy, deployment constraints.

## When to write one

- You chose between two or more real alternatives.
- The decision affects multiple modules or future features.
- Someone might reasonably ask "why is it done this way?" later.

## Template

Create `NNNN-short-title.md` in this folder:

```md
# NNNN — Short title

- Status: proposed | accepted | superseded by NNNN
- Date: YYYY-MM-DD

## Context
What problem or constraint forced a decision?

## Options considered
- Option A — pros and cons
- Option B — pros and cons

## Decision
What we chose and why.

## Consequences
What becomes easier, harder or forbidden; follow-up work.
```

Keep decision records short. Update the status instead of rewriting history.
