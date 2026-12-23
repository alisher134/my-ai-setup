---
description: Refactor or migrate safely — preserve behavior, add characterization tests and take small verified steps
---

Refactor this scope: $ARGUMENTS

If no scope is given, inspect the current diff and say what you will refactor before editing. Follow the `refactoring` skill: define behavior invariants, establish a baseline, add characterization tests for uncovered behavior before moving code, keep public APIs and behavior unchanged, make small steps and run the relevant checks after each one, verify UI changes in a real browser with `ui-verification`, and finish with `reviewer` and `verifier` for non-trivial work. Record unrelated issues as follow-ups instead of fixing them inside the refactor.
