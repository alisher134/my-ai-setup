# Project Verification Recipe

<!-- Project-owned (not kit-managed). Fill this for the real app with `/verify-setup`, then keep it current when user-facing flows change. -->

This is the repository-specific guide for driving the app the way a user does and proving behavior. The `verifier` subagent, `/verify` and the `ui-verification` skill should read this file first when it exists. It describes verification, not product requirements.

## Launch

- Exact command(s) to build and start the app for verification:
- Required env vars, ports, seed data, auth or test mode:
- Ready signal that proves the app is usable (not just a listening port):
- How to tear down the instance:
- Keep commands portable across teammate machines and CI: use repo scripts and environment variables (`$HOME`, `$TMPDIR`), not hard-coded absolute user or machine paths. Put optional machine-specific prerequisites in gotchas.

## Doctor

One read-only check that answers "is this instance worth driving?" — process up, expected version/build, port owned by this run, auth valid. Replace with the concrete command for this repo.

## Drive

The harness recipe with real commands and stable handles (ARIA roles/labels, data attributes, routes, CLI prompts, HTTP endpoints). Prefer an existing Playwright/Cypress/unit-e2e setup over ad-hoc automation; use coordinates or tab order only as a last resort.

## Evidence

- Capture for each proof: action, observed resulting state, side effects (storage, requests, files) and failures.
- Exercise real user paths — not internal setters, hidden debug hooks or test-only endpoints.
- Save screenshots/traces/transcripts in a temp directory outside the repo and list their paths in the report.
- Mock only at a production boundary already isolated by the app; verify what dry-run or test modes actually skip.
- State proof standards and known limits here.

## Cleanup

Stop only the processes this verification run started — never kill by process name. Remove scratch data and temp instances, but keep evidence artifacts. Confirm the evidence still exists after cleanup.

## Feature map

List the 3–5 primary user-facing features. For each feature add a subsection with: sub-features, how to get to it (user POV), driving it with the harness, expected observable end state, and gotchas. Never weaken a journey to make it pass; record missing preconditions in gotchas.
