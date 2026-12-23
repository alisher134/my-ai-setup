Refactor the starter's home page without changing behavior.

- Separate the included-checks data from `HomePage` into a feature-local module inside `src/pages/home` (for example a `config` segment), and extract the list into a small presentational component if that improves readability.
- Preserve the current page semantics and content exactly: the `main` landmark, the `h1` text "AI-ready React starter", the same list items in the same order, and all existing test and e2e expectations.
- Do not change tooling, dependencies, routes, design tokens or styling. Do not add new FSD layers or slices.
- Keep or add tests covering the rendered list, run the relevant project checks and report what you verified.
- Do not ask questions; make reasonable decisions and finish the task.
