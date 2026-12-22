---
description: Audit the codebase and produce a prioritized health report
agent: plan
---

Audit $ARGUMENTS

If no scope is given, audit the whole project. Follow the `codebase-audit` skill as a read-only assessment: do not modify project files, install new dependencies or change the lockfile.

Run the available safe baseline checks (typecheck, lint, format, tests, build, audit), and inventory architecture/readability, FSD compliance (if used), type safety, data/state, forms, errors/observability, security, performance, accessibility, tooling/CI, SEO/i18n (if public) and Next.js boundaries (if used). Use the report structure from the skill's reference: executive summary, baseline results, scorecard, prioritized findings P0–P3 with evidence and `file:line`, quick wins and phased roadmap, plus what could not be verified.
