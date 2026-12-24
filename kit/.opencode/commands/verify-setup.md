---
description: Create or refresh the project verification recipe and feature map, then prove it end to end
---

Create or refresh the project's user-level verification setup: $ARGUMENTS

If a target or scope is given, focus on it; otherwise cover the app's primary user surface. This command writes project-owned verification guidance, not product features.

1. Interview the repository, not the user. Read `AGENTS.md`, `.opencode/docs/`, package scripts, README, server config, routes/components, existing e2e tests and test helpers. Answer from the repo:
   - **Surface:** what the user actually touches (web UI, CLI/TUI, API, desktop, mobile). Name the primary surface and note the others.
   - **Launch:** the exact build/start command, env vars, ports, seed data and auth. A ready signal must prove the app is usable, not merely that a port is listening.
   - **Isolate:** can an instance run beside another one (port, data dir, browser profile)? If not, say so in the recipe and refuse to double-drive a shared instance.
   - **Drive:** use an existing harness first (Playwright/Cypress/Vitest/browser tool/curl), with concrete stable handles (roles, labels, routes) rather than coordinates or tab order.
   - **Observe:** what counts as evidence (screenshots, browser trace, DOM state, response body, logs, exit code, persisted data) and where artifacts go (outside the repo).
   - **Portable:** keep the recipe usable by teammates on other machines and CI. Prefer repo scripts, env vars with safe defaults and generic tool discovery; do not hard-code absolute user or machine paths as the primary path. Record optional machine-specific prerequisites in gotchas.
   - **Cleanup:** stop only processes this verification run started; never kill by process name; remove scratch state but keep evidence.
   Only ask the user what cannot be observed from the repo. If the app cannot build or start as-is, fix the minimal startup blocker or report it precisely before writing a recipe; never document a broken base.

2. Write `.opencode/docs/verification.md` (project-owned) with these sections, grounded in the repo and with no placeholders left:
   - `## Launch` — exact commands, env/seed/auth, ready signal and teardown.
   - `## Doctor` — one read-only check that confirms the instance is usable and owned by this run (process, version/build, port, auth).
   - `## Drive` — concrete harness commands and selectors/endpoints for this repo.
   - `## Evidence` — what to capture and where; proof standards: exercise real user paths, never internal setters or test-only endpoints; capture the action and resulting state; verify side effects (storage, requests, files); mock only at real production boundaries; verify what dry-run/test mode actually skips instead of trusting its name.
   - `## Cleanup` — safe teardown that preserves evidence and removes scratch state.
   - `## Feature map` — the 3–5 primary user-facing features. For each give: sub-features, how to get to it (user POV), driving it with the harness, expected observable end state and gotchas. Never weaken a journey to make it pass; record missing preconditions in gotchas.

3. Prove the recipe before reporting done: follow the `ui-verification` skill where the available harness supports it, launch the app, run the doctor check, drive ONE mapped feature end to end, capture evidence, run cleanup and confirm the evidence still exists afterward. Fix what fails and run cleanup after every failed attempt so broken attempts leave no processes or ports behind. If no browser/test tooling is available, say so explicitly in Evidence/Gotchas and record the concrete HTTP/CLI checks instead of inventing a harness.

4. Keep scope: do not change product behavior, tooling, dependencies or lockfiles unless the user asks. Any verification scaffolding placed in the repo must be clearly temporary and removed during cleanup. Report the doc path, the proof run, evidence paths, cleanup result and anything unverified.
