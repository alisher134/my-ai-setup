---
name: Codebase Audit
description: Use when assessing an existing frontend codebase — taking over a project, preparing a large feature or refactor, checking project health, or producing a prioritized audit report across architecture, readability, types, tests, security, performance, accessibility and tooling.
---

# Codebase Audit

An audit answers "where are we now, what hurts most, and what should we do first?" It is a diagnostic pass before prescribing changes. Do not refactor during the audit unless the user explicitly asks. Use `readability-first` as the code-quality lens and `fsd-architecture` when the project claims or wants FSD.

## When this skill applies

- a new project is taken over (team or freelance kickoff);
- the team suspects architectural or quality debt before a big feature;
- periodic health check / pre-release review;
- the user asks "is this codebase good?", "what should we improve first?", "audit the project".

## Workflow

### 1. Set context and limits

- Clarify (or infer and state) product type, audience, critical flows and constraints. Ask only what changes priorities.
- Read `AGENTS.md`, README, docs/ADRs, package.json, lockfile, CI config and folder tree.
- Check repository state: branch, recent history if available, uncommitted work (do not touch it).
- Agree on scope: whole repo vs specific area; report-only vs plan-and-fix follow-up.

### 2. Run baseline checks (record exact commands and results)

- Install with existing lockfile only if dependencies are missing; never modify lockfile during audit.
- Run typecheck, lint, format check, tests, build; note pass/fail, counts and runtime. Pre-existing failures are findings.
- Run the test suite for coverage info only if available without heavy setup; note missing scripts.
- Run the project's FSD linter (for example Steiger) if configured; run bundle analyzer/Lighthouse only if feasible in the environment; record when you could not.

### 3. Inventory the codebase

- Stack, routing, state/data layer, styling/design system, test/tooling and runtime versions.
- Folder architecture: layers/features, import rules, path aliases, circular dependencies, boundary violations.
- Hotspots: largest files/components/functions, highest fan-in/fan-out modules, duplicated logic, dead code/exports, TODOs with owners, suppressed lint/type rules.
- Dependencies: outdated/vulnerable/heavy packages, duplicate libraries solving the same problem, unused dependencies.
- Documentation health: README/AGENTS accuracy, ADRs, outdated docs.

### 4. Assess quality dimensions

For each dimension, cite evidence (`file:line`, command output, measured numbers) and do not list speculative issues.

| Dimension | Look for | Related skill |
| --- | --- | --- |
| Readability & architecture | God components/files/functions, mixed responsibilities, UI with fetch/business logic, unclear names, deep nesting, mechanical fragmentation, inconsistent conventions | `readability-first` (+ `fsd-architecture`) |
| FSD compliance (if applicable) | upward imports, same-layer slice imports, deep imports bypassing public API, wildcard barrels, misplaced code, empty layers | `fsd-architecture` |
| Type safety | `any`, casts, `@ts-ignore`, missing boundary validation, weak tsconfig flags, untyped env/API | `type-safety` |
| Data & state | effect-fetching, copied server state, prop drilling, duplicated sources of truth, race conditions, unstable context | `state-and-data` |
| Forms | schema duplication, poor validation/error mapping, inaccessible forms, submit-state bugs | `forms-validation` |
| Errors & observability | silent catches, missing boundaries/fallbacks, raw errors to users, no error tracking/PII leaks, analytics quality | `error-handling-observability` |
| Tests | missing levels, implementation-detail tests, flakiness, missing critical-path/e2e coverage, slow suite | `testing-strategy` |
| Security | XSS sinks, secrets in public env, client-only authorization, unsafe redirects/links, risky deps, PII in logs | `frontend-security` |
| Performance | heavy imports on critical path, waterfalls, image/font issues, re-render hotspots, bundle size, CWV baseline | `perf-audit` |
| Accessibility | semantics/keyboard/focus/labels/contrast baseline, axe violations, missing a11y checks | `a11y-audit` |
| Design system | duplicated primitives, hardcoded tokens, inconsistent components, missing docs/visual checks | `design-system` |
| SEO & i18n (public apps) | missing metadata/canonical/sitemap/hreflang, hardcoded strings, locale formatting/RTL gaps | `seo-and-i18n` |
| Next.js boundaries (if used) | oversized client components, server/client mistakes, caching/data issues, unprotected server actions | `nextjs-app-router` |
| Tooling & CI | missing scripts/gates, no frozen installs, missing Node pin, no dependency automation, stale AGENTS commands | `quality-gates` |

### 5. Validate and prioritize

- Verify each finding: reproduce or point to exact code/tool output. Drop anything you cannot substantiate.
- Severity:
  - **P0 / Blocker:** security exposure, data loss risk, broken build/tests blocking releases, critical accessibility failure.
  - **P1 / High:** architecture or quality issues causing recurring bugs or slowing delivery (effect-fetching everywhere, no boundary validation, no tests on money/auth paths, major bundle bloat).
  - **P2 / Medium:** maintainability and consistency issues with limited immediate impact.
  - **P3 / Low:** polish, nits, long-term ideas.
- Estimate effort roughly (S/M/L) and classify as **quick win** (hours), **planned change** (days), **structural** (needs spec/migration).
- Separate "must fix before next feature" from "roadmap".

### 6. Write the report

Use the structure in [audit report template](references/audit-report.md):

1. Executive summary (5–7 bullets max) and overall health verdict.
2. Scorecard per dimension (strong / acceptable / weak / critical, with one-line evidence).
3. Prioritized findings table/list with severity, evidence, impact, fix direction, effort and related skill.
4. Baseline metrics (commands, pass/fail, counts, build/bundle numbers if measured).
5. Quick wins, then 30/60/90-day or phased roadmap.
6. What could not be verified and assumptions.
7. If the user approves, next step is a focused plan for P0/P1 items (`/spec` for structural changes).

### 7. Follow-up rules

- Do not start refactors during the report-only audit; do not mix fixes into the audit branch without consent.
- After approval, fix in small verified PRs using the relevant skills; re-run the baseline after each phase; update the audit report with before/after metrics.
- Never recommend a big-bang rewrite unless the codebase is unmaintainable and the user explicitly decides on it; prefer incremental stabilization per `readability-first` and `fsd-architecture` migration guidance.

## Anti-patterns

- Judging by folder names or reading a few files without running the tools.
- A 100-item unranked list of style nits; findings without `file:line` or evidence.
- Reporting hypothetical security/performance issues without a concrete path or measurement.
- Prescribing a rewrite or new framework without tying it to a business need and cost.
- Mixing audit with unsolicited edits, dependency changes or lockfile updates.
- Repeating rules from the skills inline instead of referencing the skill for the fix.

## Reference

- [Audit report template and checklists](references/audit-report.md) — report structure, scoring rubric, command checklist and example finding entries.
