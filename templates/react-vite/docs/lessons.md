# Lessons Learned

> Confirmed, durable lessons for this project. `/retro` appends entries only after the user confirms them, and repeated lessons get promoted into `AGENTS.md`, `.opencode/docs/`, tests or lint rules.

## Project facts and quirks

- The starter uses Feature-Sliced Design (`src/app` → `pages` → optional `widgets`/`features`/`entities` → `shared`); `pnpm run steiger` enforces boundaries.
- UI changes need `ui-verification` evidence and a fresh-context `verifier` pass; `reviewer` runs before it for non-trivial changes.
- `pnpm run validate` runs typecheck, oxlint, oxfmt check, steiger, tests with coverage thresholds, build and bundle budget.

## Repeated corrections

- (none yet — add lessons only after `/retro` confirms them)

## Commands and workflows that worked

- (none yet)
