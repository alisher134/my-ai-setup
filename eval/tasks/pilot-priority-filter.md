In this task board app, add filtering by priority (all / low / medium / high) on the tasks page, combining with the existing status filter.

- Add an accessible, labelled priority filter with Russian UI text consistent with the app; the default is "all".
- Status and priority filters must combine; when no tasks match, show a clear empty state.
- Preserve all existing behavior (add, status change, delete, persistence, stats, keyboard/focus and accessibility).
- Add or update behavior-focused tests and e2e coverage where appropriate; run `pnpm run validate` and `pnpm run e2e` and report the results.
