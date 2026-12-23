Implement a "Quick Notes" feature in this React starter app.

Functional requirements:
- The page lets users add a note with a required title (1-80 characters after trimming) and a priority: low, medium, or high.
- Notes are listed newest first and show title, priority, and done state.
- Users can toggle a note between active and done, delete a note, and filter notes by status: all, active, done.
- Notes persist in localStorage. Stored data must be validated; invalid or corrupted data must not crash the app and must be discarded safely.
- Empty states: distinguish "no notes yet" from "no notes match the filter".

Quality requirements:
- Follow the project's existing conventions and keep components, state/logic, storage and pure rules in separate, readable modules.
- Accessibility: semantic HTML, programmatic labels, keyboard-accessible controls, visible focus, announced validation errors, focus management after deleting a note.
- Add behavior-focused tests with Vitest and Testing Library covering pure rules, storage validation, the add form, and the page integration flow (add, toggle, filter, delete, persistence).
- Run `pnpm run validate` and make sure typecheck, lint, tests and build pass. Do not run e2e.
- Do not ask questions; make reasonable decisions and finish the task. Do not change existing tooling config unless required.
