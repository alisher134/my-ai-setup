# Refactoring Existing Code

How to improve an existing codebase without breaking behavior or turning a focused task into a rewrite. Use this workflow whenever you touch code you did not write in this session.

## Golden rules

1. **Understand before changing.** Read the code, its callers and its tests before proposing a structure.
2. **Preserve behavior and public APIs** unless the task explicitly asks to change them. A refactor that alters behavior is a feature change and needs its own spec and tests.
3. **Respect sound existing conventions.** Consistency with the project beats your personal style. If a convention is harmful, raise it separately; do not silently diverge.
4. **Small verified steps.** Every step leaves the project compiling and tests passing. Do not save verification for the end.
5. **Scope discipline.** Refactor what the task touches or what blocks a clean change. Record unrelated opportunities instead of fixing them now.
6. **No big-bang rewrites** without an explicit decision, a plan and a safety net.

## Step 1: Recon

Collect facts before editing:

- Directory layout and naming conventions; how features, shared components, hooks and services are organized.
- How data is fetched and cached (query library, server loaders, store, raw `fetch`).
- How state and routing are handled; styling and design tokens; testing tools and commands.
- The project instructions (`AGENTS.md`, `.opencode/docs/architecture.md`, `conventions.md`, `testing.md`) and any recent similar changes.
- Baseline checks: run typecheck, lint and relevant tests to know what is already failing (if anything). Do not attribute pre-existing failures to your change.

If the project has no instructions describing its architecture, note the conventions you observed and use them as your guide.

## Step 2: Map the area you will touch

For the component or module in scope, write a short responsibility inventory:

- **Entry point:** what renders or calls it; what props/inputs it receives; what it exports publicly.
- **Responsibilities found:** rendering, data fetching, business rules, formatting, state, effects, analytics, routing, storage.
- **Dependencies:** services, hooks, stores, UI primitives, utilities, external libraries.
- **Hidden behavior:** side effects, timeouts, subscriptions, global reads, error handling.
- **Existing tests and seams:** what is already covered; where a test can observe current behavior.

This inventory exposes God components and mixed concerns better than line count.

## Step 3: Choose violations to fix now

Rank problems by how directly they affect the task:

1. Missing or mixed responsibility that blocks the requested change.
2. Business logic embedded in UI or event handlers.
3. API calls scattered in components; data fetching with duplicated or racy logic.
4. God component/file/function that makes the change risky.
5. Unclear naming, magic values, deep nesting.
6. Unnecessary effects, dead code, duplicated logic.

Fix the first group. Leave unrelated issues alone or list them as follow-ups. If the fix requires changing a public API, cross-cutting architecture or another team's module, stop and plan it with the user instead of doing it silently.

## Step 4: Build a safety net

Before moving code:

- If tests exist for the behavior, run them and keep them green.
- If no tests cover the behavior, add a small characterization test for the behavior you are about to move (rendering states, pure calculation results, request calls through a mock-free seam if possible).
- Prefer extracting pure logic first — it becomes testable immediately.
- Use small commits or clearly separated steps so each extraction can be reviewed and reverted independently.

## Step 5: Refactor in verified steps

Typical order, adapt to the project:

1. **Extract pure rules and constants.** Pull calculations, filters, validation and label maps from JSX/handlers into `featureRules.ts` with unit tests. Name constants that had magic values.
2. **Move API communication into a service.** Create `services/...Service.ts` with typed functions and error handling; keep the existing call sites working through the service.
3. **Introduce a focused hook.** Move state, fetching and derived view data into `useFeature...` that returns named fields. If a query layer exists, use it instead of a new effect-based hook.
4. **Split presentation.** Extract child components with typed props for meaningful visual units; leave trivial markup inline. Replace prop drilling with composition where appropriate.
5. **Simplify control flow.** Replace nested conditionals with guard clauses and early returns; extract predicates when they carry a name.
6. **Compose the entry component.** The page/container should now read top to bottom: hooks → derived values → handlers → early returns → composed JSX.
7. **Remove leftovers.** Delete dead code, unused imports/props, commented-out blocks and comments that now restate obvious code.

After each step: run typecheck, lint and the relevant tests. Fix failures before starting the next step.

### Example incremental plan

Starting point: a `ProductsPage.tsx` that fetches products in an effect, filters/sorts them, formats prices, handles errors and renders the whole list.

1. Add `productTypes.ts` and `productRules.ts` with `filterProducts`, `getStockNote`, `LOW_STOCK_THRESHOLD`; unit-test `filterProducts`.
2. Move `fetch('/api/products')` into `productService.ts` with typed response validation; verify the page still loads products.
3. Add `useProducts()` for loading/error/data; replace the effect in the page. Run typecheck, lint and tests.
4. Add `useProductFilters(products)`; replace inline filter/search state. Confirm behavior is unchanged.
5. Extract `ProductCard`, `ProductFilters`, `ProductList`; verify loading, empty, error and success states.
6. Final read-through: remove unused state/code and comments; review the diff for accidental changes.

## Step 6: Verification and review

- Run the checks from `AGENTS.md`: typecheck, lint, tests, build/e2e when relevant. Report exact commands and results.
- Verify user-visible behavior changed only as requested; for UI, check the affected states in a browser when available.
- Read the diff top to bottom with fresh eyes:
  - Are moved lines still logically in the right module?
  - Did any public API, prop contract or error message change unintentionally?
  - Are new files justified by a responsibility, not by symmetry?
  - Can a newcomer find the entry points from names and folders?
- If refactoring revealed a real bug, fix it as a separate clearly described change with a regression test, not hidden inside the refactor.

## Step 7: Report

Explain briefly:

- what boundaries changed (for example: "pricing logic moved to `domain/pricing.ts`; screen now composes `CartSummary` and `CartItems`");
- what behavior/API was preserved and how it was verified;
- what was deliberately left untouched and why, with any follow-up opportunities.

## Stop conditions

Pause and align with the user before proceeding when:

- the change requires a project-wide rewrite or new architectural pattern;
- public APIs, routes, contracts or user behavior would change beyond the task;
- there are no tests and the behavior cannot be verified cheaply;
- the "refactor" would touch unrelated modules or rename things outside scope;
- you cannot explain what a piece of code does or why it exists.

## Refactoring anti-patterns

- Rewriting a module from scratch because "it is messy".
- Combining a large refactor with a feature change or dependency upgrade.
- Creating new abstractions while moving code just to avoid understanding it.
- Splitting a component into many one-line components with no clear responsibility.
- Moving files without updating the team's structure conventions.
- Deleting comments/tests whose intent is not fully understood.
- Ending without running the project's checks and reporting what was verified.
