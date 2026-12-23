---
name: Readability First
description: Use when writing, refactoring, or reviewing React and TypeScript code to keep every file readable top to bottom, responsibilities clearly separated, naming explicit, and cognitive load low across the codebase.
---

# Readability First

Write code so another developer can open almost any file, read it from top to bottom, and immediately understand what the file does, why it exists, and what responsibility it owns. The codebase must communicate its architecture through structure and naming, not through comments or tribal knowledge.

**Goal: minimum cognitive load, not maximum fragmentation.** Separation of concerns does not mean creating as many files as possible.

## Paired skill: FSD Architecture

In a project that follows Feature-Sliced Design, this skill is mandatory together with the `fsd-architecture` skill: FSD decides where code lives and which imports are allowed (layers, slices, segments, public APIs), while this skill decides how code is written inside each module. Generic example folders such as `components/`, `hooks/` and `services/` map to FSD segments `ui/`, `model/` and `api/`; the FSD skill defines the mapping and conflict resolution. Never drop readability rules to satisfy a folder structure, and never break FSD boundaries to keep code together.

## Priorities (in this order)

1. Readability.
2. Clear responsibility boundaries.
3. Maintainability.
4. Simplicity.
5. Reusability.
6. Performance optimization only when measured or clearly required.

Never trade readability for cleverness or unnecessary abstraction. Do not apply SOLID, Clean Architecture or design patterns mechanically; use them only when they make this code easier to understand and change.

## When this skill applies

Load and follow this skill when you:

- create or modify components, hooks, services, utilities, types, modules or folders;
- refactor code or review a diff;
- are about to call any implementation complete and need the self-review protocol;
- notice a file mixing UI, business rules, data fetching, state, configuration or side effects;
- spot any anti-pattern listed below.

## Non-negotiable rules

### Names

- Every variable, function, component, hook, class, type and module gets a name that states its purpose or content.
- Avoid abbreviations (except universal ones such as `id` or `url`) and vague names such as `data`, `item`, `handleClick`, `utils`, `helpers`, `manager` unless the scope makes the meaning exact.
- Booleans read as predicates: `isLoading`, `hasError`, `canSubmit`. Functions start with a verb: `fetchProducts`, `formatPrice`. Hooks start with `use`. Types describe the shape: `Product`, `ProductFilters`.
- Do not encode types in names (`userString`) or repeat context that the module already provides (`ProductCardProductTitle` becomes `ProductTitle` inside `ProductCard`).

### Functions and control flow

- A function does one thing at one level of abstraction. If you describe it with "and", split it.
- Prefer about 20–30 lines as a warning threshold for functions; length is a signal, not a law. Long functions usually mean mixed responsibilities.
- Use guard clauses and early returns. Keep the happy path at the lowest indentation level; avoid `else` after `return`.
- Prefer obvious data transformations (`map`, `filter`, `find`) over nested loops, flags and mutation; do not force `reduce` where it becomes harder to read.
- Avoid hidden side effects. A function that reads like a lookup or formatting helper must not also fetch, mutate arguments or write storage.

### Responsibility boundaries

- A component renders UI. It does not contain API calls, business rules, price or permission calculations, storage access, analytics or routing policy.
- Business rules live in pure functions or dedicated domain modules, not inside JSX or event handlers beyond wiring.
- Data fetching and API communication live in service modules. A custom hook may call a service and expose state to components.
- One primary responsibility per file. A file is not a bin for everything related to one noun.
- Split only when there is a real reason: a second real use case, an independent responsibility, or a meaningful concept that deserves a name. Do not create files just to move a few lines elsewhere.

### Simplicity

- Prefer explicit code over implicit magic: no hidden registries, stringly-typed events, action-at-a-distance or clever one-liners that need decoding.
- Prefer explicit props and plain data over configuration objects with many switches.
- Do not add abstraction layers before the second real use case. Duplicating two small blocks is cheaper than a wrong abstraction.
- Prefer the smallest sufficient change: reuse existing modules, primitives and patterns (see `.opencode/docs/patterns.md`); do not add speculative layers, shared abstractions, docs or styling systems before a real need.
- Remove dead code, unused props, unnecessary effects and premature memoization instead of commenting them out.

## React essentials

- **Components describe what is rendered:** composition, typed props and UI-specific conditional rendering. A component that fetches data, computes business rules and renders a large screen is a God component. See [React patterns](references/react-patterns.md).
- **Custom hooks own reusable stateful behavior:** for example `useUserProfile`, `useAuthentication`, `useProductFilters`, `useCheckout`. Each hook has one clear responsibility and returns explicitly named values; prefer an object with named fields over a long tuple.
- **Services own external communication:** for example `productService.list(filters)`. They accept typed inputs, return typed results, normalize errors, and contain no React.
- **Utilities are pure helpers** with no React, DOM or network side effects, placed with the domain that uses them.
- **Composition over giant components:** build screens from small focused components. Split a component when a piece has its own responsibility or reuse; never split artificially if reading requires jumping through five trivial files.
- **Avoid unnecessary effects:** derive values during render. Effects are for synchronizing with external systems only, and every subscription, timer or request handler cleans up after itself.
- **State lives at the right level:** local when local, lifted only when shared, server state in the project's query layer, URL state for shareable filters and pagination.
- **No magic values in JSX:** shared constants, tokens, labels and types live in named modules; a literal that carries meaning gets a name.

## Architecture

- Adapt to the existing project first; do not impose a universal folder structure.
- Group by domain and responsibility (for example `features/checkout/...`) where the project already does so or where a feature has grown enough to deserve it.
- Keep infrastructure (HTTP client, configuration, design system primitives, shared types) separate from business features.
- Never turn `utils/`, `helpers/`, `common/` or `components/` into a dumping ground; every file there must be reusable and clearly named.
- Avoid circular dependencies. Dependencies flow one way: shared → domain → feature → page/app.
- Avoid unnecessary folder nesting; a folder should exist because it groups something meaningful, not for symmetry.
- File and folder names stay consistent with the project: components match their exported component name, hooks start with `use`, one concept per file.

## Working on new code

1. Read the relevant docs and existing code. Find existing primitives, services, hooks and conventions to reuse before creating anything.
2. Sketch responsibilities before creating files: what renders, what owns state, what fetches, what the business rule is, what types and constants are shared.
3. Name the pieces before implementing. If the names are hard to find, the boundaries are probably unclear.
4. Implement from the outside in: types and contracts → pure logic → service → hook → presentational components → page composition.
5. Extract when a second real case appears or a distinct responsibility needs a name; do not extract preemptively.
6. Verify: run typecheck, lint and tests; then read the diff top to bottom as a stranger would.

## Working with existing code

Use the full workflow in [Refactoring existing code](references/refactoring-existing-code.md). For multi-step refactors and migrations, combine it with the `refactoring` skill (baseline, characterization tests, small verified steps):

1. Inspect architecture, conventions, dependencies and existing tests before editing.
2. Follow established conventions when they are sound; adopt them even when a different style would be your personal preference.
3. Identify responsibility violations and complexity, but change incrementally within the task scope.
4. Never perform a massive architectural rewrite without a clear reason. Preserve public APIs and behavior unless the task explicitly requires changing them.
5. Leave the area you touched clearer than you found it; do not use "refactoring" as an excuse to rename unrelated things.

## Anti-patterns to catch and prevent

| Anti-pattern | Replace with |
| --- | --- |
| God component, God file or God function | Split by responsibility: hook, service, pure module, smaller components |
| Business logic inside presentation | Pure domain functions or a feature module |
| API calls scattered through UI | Service module called by a hook or loader |
| Data fetching in raw `useEffect` everywhere | The project's query layer, or a focused hook around a service |
| Unnecessary prop drilling | Composition, or context only for state truly shared across a subtree |
| Magic numbers and unexplained strings | Named constants, labels, design tokens |
| Deeply nested conditionals | Guard clauses, early returns, extracted predicate functions |
| Derived state stored in state or synced in `useEffect` | Compute during render |
| Unnecessary `useEffect` for events or chains | Handle in the event or derive the value |
| Premature abstraction, one-line files | Keep inline until a second real use or clear boundary exists |
| Duplicate logic with small variations | One parameterized function with an explicit name |
| Comments explaining poorly written code | Rename, restructure or extract until the code explains itself |

See [Examples and anti-patterns](references/examples.md) for bad-versus-good code and a complete before/after case study.

## Self-review protocol

Run this protocol after implementation and after every refactor, before saying the work is done. Answer every question honestly; for each "no", improve the code before reporting completion.

- [ ] Can I understand every changed file by reading it top to bottom as a newcomer, not as the author?
- [ ] Does every function have one clear purpose, a descriptive name and one level of abstraction?
- [ ] Does every module have one clear responsibility, with nothing unrelated hiding inside?
- [ ] Is UI separated from business logic, data fetching, API communication, state and utilities?
- [ ] Are names self-explanatory, without abbreviations or vague placeholders?
- [ ] Did I avoid deep nesting using guard clauses and early returns?
- [ ] Is there unnecessary complexity, duplication, dead code or an unneeded effect?
- [ ] Can the implementation be simpler without losing clarity?
- [ ] Did I introduce unnecessary abstractions, layers or files that do not earn their place?
- [ ] Is the result consistent with the rest of the project?
- [ ] Did I run typecheck, lint and tests and verify behavior after the change?

Then:

- Remove comments that explain what the code should have said itself; keep comments that explain non-obvious constraints and reasons.
- If you cannot explain why a line exists, restructure or remove it instead of adding a comment.
- For non-trivial changes, run the `reviewer` subagent in a fresh context (or `/review`) after self-review, resolve Blocker/Major findings, and include the review outcome in the final report.
- Review the final diff as a stranger and summarize in the final message which boundaries and names changed and what was verified.

## References

- [Engineering principles](references/principles.md) — detailed naming, function, boundary and folder architecture rules.
- [React patterns](references/react-patterns.md) — components, hooks, services, state, composition and project structure.
- [Refactoring existing code](references/refactoring-existing-code.md) — safe incremental workflow for legacy and team code.
- [Examples and anti-patterns](references/examples.md) — compact bad-versus-good examples and a full case study.
