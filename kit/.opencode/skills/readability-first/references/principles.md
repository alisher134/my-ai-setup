# Engineering Principles

Detailed rules behind the Readability First skill. Use judgment: these are signals and defaults, not a contest to maximize file count.

## 1. Naming

A name must answer "what is this?" or "what does this do?" without forcing the reader to open its definition.

| Instead of | Prefer |
| --- | --- |
| `data`, `info`, `item` | `products`, `orderSummary`, `selectedProduct` |
| `handleClick`, `onPress` | `submitOrder`, `openFilters`, `removeFromCart` |
| `flag`, `isOk`, `check` | `isLoading`, `canSubmit`, `hasUnsavedChanges` |
| `fetchData` | `fetchProducts`, `fetchOrderHistory` |
| `UserComponent`, `productCardProductTitle` | `UserProfile`, `ProductTitle` inside `ProductCard` |
| `utils.ts` with ten unrelated helpers | `formatPrice.ts` or the domain module that owns them |

Rules:

- Use domain language that the team and product already use. Consistent terminology beats synonyms.
- Booleans read as predicates (`is*`, `has*`, `can*`, `should*`); functions start with a verb; hooks start with `use`.
- Name by role, not by type or implementation detail: `selectedProduct`, not `productObject` or `productFromStore`.
- Length is proportional to scope: a loop variable can be short (`product`), a module-level export must be precise.
- If a name needs a comment to be understood, rename it.

## 2. Functions

- **One job, one level of abstraction.** A function should either orchestrate high-level steps or perform one detailed step. Mixing both creates a "God function".
- **The "and" test.** If you need "and" to describe what a function does, it has more than one responsibility.
- **Small, not microscopic.** Around 20–30 lines is a warning threshold. A 45-line function with a single clear responsibility can be fine; a 12-line function that juggles two unrelated concerns is not.
- **Guard clauses first.** Handle invalid input and edge cases at the top and return early. Keep the main path unindented.

```ts
// Hard to scan: the happy path is buried
function getDiscount(order: Order): number {
  if (order.customer) {
    if (!order.customer.isBlocked) {
      if (order.total > 10_000) {
        return order.total * 0.1;
      } else {
        return 0;
      }
    } else {
      return 0;
    }
  } else {
    return 0;
  }
}

// Flat: edge cases leave early, one clear result remains
function getDiscount(order: Order): number {
  if (!order.customer || order.customer.isBlocked) return 0;
  if (order.total <= 10_000) return 0;
  return order.total * 0.1;
}
```

- **Avoid boolean parameters that switch behavior.** `render(true)` tells the reader nothing. Prefer two named functions or an options object with explicit fields used only when genuinely needed.
- **Pure functions by default.** Given the same input, return the same output without touching external state. Push I/O, time, randomness and mutation to the edges.
- **Make side effects obvious.** A function named `get*`, `is*`, `format*` must not fetch, save or mutate. Verbs like `save`, `send`, `sync`, `submit` signal effects.
- **Return early instead of accumulating flags.** Prefer `return` over `let found = false; ...; return found`.
- **Keep argument lists readable.** More than three positional parameters or several of the same type is a sign to introduce a named object type. Do not wrap parameters in an object purely to avoid typing them out.

## 3. Cognitive complexity

- **Nesting:** two levels of branching is normal, three is a warning, four is a refactor. Extract named predicates (`isEligibleForDiscount(order)`) or invert conditions with early returns.
- **Conditional chains:** replace long `if/else if` chains over a discriminant with a lookup map when the result is data; keep a `switch` when the logic differs per branch and each branch is short.
- **Data transformations:** prefer `map`/`filter`/`find` chains that read like the requirement. Avoid `reduce` for anything that needs a comment to explain the accumulator.
- **State flags:** several booleans that must stay consistent (`isLoading`, `isSuccess`, `isError`, `hasData`) are a state machine in disguise. Represent status as one explicit value where practical.
- **Hidden dependencies:** do not read globals, `Date.now()`, `localStorage` or router state deep inside a helper. Pass values in, or isolate the dependency in a service/hook.
- **Abstraction cost:** every abstraction adds a jump. The reader must gain more clarity than they lose from not seeing the code inline.

## 4. Separation of concerns

| Layer | Owns | Must not contain |
| --- | --- | --- |
| Presentational components | Rendering, layout, composition, typed props, UI-only conditional rendering | API calls, business rules, storage, analytics, data shaping beyond display needs |
| Page / container components | Composing feature pieces, wiring hooks and callbacks, route-level states | Detailed markup for large sections, raw request logic, business calculations |
| Custom hooks | Reusable stateful logic, effects, orchestrating services, derived view data | JSX, raw HTTP details, unrelated responsibilities bundled into one "god hook" |
| Services | API requests, external systems, request/response mapping, error normalization | React hooks/state, JSX, UI messages beyond stable error codes/types |
| Domain / business logic | Pure rules and calculations: pricing, permissions, filtering, validation | React, DOM, network, storage |
| State modules / stores | Application state and transitions | JSX, direct raw API calls, unrelated UI concerns |
| Utilities | Small pure helpers with no app-specific policy | React hooks, DOM side effects, features pretending to be generic |
| Constants / configuration | Named values, limits, labels, environment config, tokens | Logic and state |
| Types / contracts | Shared shapes and domain types | Runtime values (schemas that produce types are fine when the project uses them) |

Practical checks:

- A component file importing an HTTP client or `fetch` directly is a smell. Move the call into a service and call it through a hook/loader.
- A hook file that contains long pure calculations should move them into a plain domain module so they can be unit-tested without React.
- A pure function that uses React hooks is not a utility.
- A `constants.ts` that only re-exports everything from everywhere is not a boundary.

## 5. Single responsibility and size

- **One reason to change.** A module should have one primary reason to be modified. "It renders the product card and also decides discounts and sends analytics" is three reasons.
- **Signals worth acting on** (not mechanical limits):
  - function longer than ~30–40 lines or nesting deeper than 3 levels;
  - component longer than ~150–200 lines or with many unrelated handlers;
  - file longer than ~300 lines or exporting unrelated concepts;
  - more than ~7–8 props, several boolean props, or prop names containing "and"/`show*` combinations that change large parts of the markup;
  - the file name needs "helpers" or "utils" to describe its contents.
- **Do not split mechanically.** Two 15-line functions in one file can be clearer than two new files. Extract when the new unit has a name, a single purpose and a reader benefit.

## 6. Folder architecture

There is no universal structure; there are rules for choosing one:

- **Follow the project.** If it groups by feature, keep grouping by feature. If it groups by layer (`components/`, `hooks/`, `services/`), keep that until a feature genuinely needs its own folder.
- **Group by domain when a feature grows.** A checkout feature with components, hooks, services, types and constants can own its folder. A single small button component does not need a folder with five subfolders.
- **Keep infrastructure separate from business features:** shared UI primitives, HTTP client, configuration, formatting helpers, design tokens.
- **Avoid garbage-collector folders:** `utils/`, `helpers/`, `common/`, `shared/` must contain genuinely reusable, clearly named modules. Feature-specific code does not belong there.
- **Dependency direction is one-way:** app/pages → features → shared. A feature must not import another feature's internals; share through a deliberate public surface or move the shared concept to a shared module. Circular dependencies are always a defect.
- **Nesting earns its place.** Add a folder when it groups several related files or clarifies ownership. Avoid `components/common/ui/buttons/...` for one file.
- **Naming consistency:** follow the project's file naming convention (`kebab-case`, `PascalCase`, etc.). A component file is named after its main export (`ProductCard.tsx`); hooks are `useSomething.ts`; types live next to the domain or in a clearly named `types.ts`.

```text
features/products/
  components/
    ProductCard.tsx
    ProductFilters.tsx
    ProductList.tsx
  hooks/
    useProducts.ts
    useProductFilters.ts
  services/
    productService.ts
  productTypes.ts
  productRules.ts
```

This is an example, not a mandate. A small feature may keep components and hook in one folder; a large one may split further by sub-domain.

## 7. Simplicity and abstraction

- **Rule of two uses:** extract after the second real use case or when a concept clearly deserves a name. The first use can stay inline.
- **Duplication is cheaper than the wrong abstraction.** If two pieces of code look alike but change for different reasons, keep them separate.
- **No speculative flexibility.** Do not add strategy patterns, factories, generic wrappers or configuration flags for use cases that do not exist yet.
- **No pattern for pattern's sake.** SOLID, repositories, adapters and dependency injection are tools for a concrete pain. Applying them to a small feature usually makes it harder to navigate.
- **Explicit beats implicit.** Direct code is better than magic registration, string keys that must match elsewhere, or clever metaprogramming.

## 8. Comments

- Good code explains itself; comments explain **why**, not **what**.
- Keep comments for non-obvious constraints, browser quirks, temporary workarounds with a reference, business reasons, or warnings about consequences.
- Do not narrate the code (`// increment counter`). Do not keep stale commented-out code.
- If a block needs a "what" comment, first try a better name or an extracted function. If it still needs explanation, keep the comment precise.

## 9. Definition of a readable change

A change is readable when:

- every changed file can be understood top to bottom in one pass;
- architecture is visible from file and folder names without opening every file;
- each module has one responsibility and its name matches it;
- business rules and data access can be tested without rendering UI;
- the simplest explanation of the change is the code itself;
- a new teammate can find where to add the next related feature without guessing.
