---
description: Audit a page, feature or current changes for frontend security risks
---

Audit $ARGUMENTS for frontend security risks.

If no target is given, audit the current uncommitted changes. Follow the `frontend-security` skill: trace untrusted data from sources to sinks; check XSS/unsafe URLs, redirects, secrets and public env values, token storage and authorization boundaries, third-party scripts/iframes, file uploads, dependencies, and logging/PII risks.

For non-trivial audits, first launch the `reviewer` subagent in a fresh context with the target and ask it to apply the `frontend-security` skill read-only, verify its findings, then fix confirmed issues. Report findings first with severity, `file:line`, concrete scenario, impact and fix direction. Apply confirmed frontend fixes, then run the relevant checks from `AGENTS.md`. Call out backend or infrastructure actions explicitly.
