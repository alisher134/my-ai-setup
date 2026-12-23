---
description: Run the closing gate — checks, risk tier, and required reviewer/verifier evidence
---

Close this scope: $ARGUMENTS

If the scope above is empty, close the current changes. Follow `AGENTS.md` and the project docs.

1. Run the checks from `AGENTS.md` that are relevant to the change and fix failures before continuing.
2. Classify the change with the `AGENTS.md` closing gate:
   - **Tier 2 (default):** any user-visible/UI/accessibility change, persistence/storage/network/async state, auth/security, routing/public API, dependency/tooling/config change, a change touching more than 2 files, or any uncertainty.
   - **Tier 1 (fast path only):** docs/copy-only, test-only, or a tiny (at most 2 files) change with no behavior/UI/data impact. Still run the relevant checks and state why Tier 1 applies.
3. For Tier 2: after local checks pass, launch the `reviewer` subagent in a fresh context (or `/review`) with the original request and acceptance criteria. Verify its findings, fix confirmed Blocker/Major findings with tests, push back with evidence on findings that are wrong, and re-run checks. Then launch the `verifier` subagent in a fresh context (or `/verify`) with the original request, acceptance criteria and scope; fix confirmed failures or `FAIL` criteria, re-run checks and re-verify. If unsure which tier applies, use Tier 2.
4. Report: what changed, files, checks with results, the tier (and why for Tier 1), reviewer outcome, verifier verdict and evidence for Tier 2, and anything unverified. Do not claim done while a Tier 2 gate is unfinished or a criterion is `FAIL`/`UNVERIFIED` without saying so.
