Fix a bug in the starter checklist on the home page.

Users report that marking an item as reviewed updates the "N of 6 reviewed" counter, but unchecking an item leaves the counter too high. The error accumulates as items are toggled, so the reviewed counter gets out of sync with the checked boxes.

Requirements:
- Reproduce the bug with a failing regression test first.
- Fix the root cause so the counter always matches the checked items, including after unchecking and repeated toggles.
- Keep the existing heading, list items, labels and visual behavior unchanged; do not change tooling config or add dependencies.
- Run the relevant project checks and report what you verified.
- Do not ask questions; make reasonable decisions and finish the task.
