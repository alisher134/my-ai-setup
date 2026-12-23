Fix a bug in the task board: after the storage warning "Не удалось сохранить задачи в браузере..." appears, it stays visible even after a later task change saves successfully.

Reproduce the bug with a failing regression test first, fix the root cause so the warning clears only after a successful save, preserve all existing behavior, and run `pnpm run validate` and `pnpm run e2e`. Report exactly what you verified.
