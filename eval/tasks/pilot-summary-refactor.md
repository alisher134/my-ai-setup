Refactor the task board statistics without changing behavior:

- Move the completed-task count and the formatted Russian summary ("Всего задач: N · Выполнено: M") into pure helpers in the task entity rules.
- Use those helpers from the tasks page; keep public APIs, rendered text, markup, styling and all tests/e2e behavior identical.
- Strengthen or add unit tests for the pure helpers, then run `pnpm run validate` and `pnpm run e2e` and report what you verified.
