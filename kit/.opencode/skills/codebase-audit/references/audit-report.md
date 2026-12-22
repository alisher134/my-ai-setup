# Audit Report Template and Checklists

Reference for the `codebase-audit` skill. Keep reports evidence-based, prioritized and readable by a non-specialist stakeholder as well as engineers.

## Report template

```markdown
# Frontend Codebase Audit — <project>

**Date:** YYYY-MM-DD
**Scope:** <whole repo / area> · **Commit/branch:** <ref> · **Mode:** report only
**Stack:** <framework, language, build, styling, tests, package manager>

## Executive summary
- <Overall verdict in one sentence>
- <Top 3–5 risks / opportunities with severity>
- <What is already healthy>

## Baseline checks
| Command | Result | Notes |
| --- | --- | --- |
| `<typecheck>` | pass / fail (N errors) | ... |
| `<lint>` | ... | ... |
| `<format:check>` | ... | ... |
| `<test>` | ... | ... |
| `<build>` | ... | ... |
| other (e2e/audit/Steiger) | skipped / ... | reason |

## Scorecard
| Area | Rating | Evidence |
| --- | --- | --- |
| Architecture & readability | strong / acceptable / weak / critical | ... |
| Type safety | ... | ... |
| Data & state | ... | ... |
| Tests | ... | ... |
| Security | ... | ... |
| Performance | ... | ... |
| Accessibility | ... | ... |
| Tooling & CI | ... | ... |

## Findings

### P0 — Blocker
- **[Area] Finding title** — `path/file.tsx:42`
  - Evidence: <repro/command/measurement>
  - Impact: <what goes wrong for users/business>
  - Fix direction: <brief, with skill reference>
  - Effort: S/M/L · Quick win / Planned / Structural

### P1 — High
...

### P2 — Medium
...

### P3 — Low / ideas
...

## Recommended roadmap
- Quick wins (this week): ...
- Phase 1 (stabilize): ...
- Phase 2 (strengthen): ...
- Deferred / needs product decision: ...

## Not verified / assumptions
- <what could not be run and why>
- <assumptions about product context>
```

## Scoring rubric

- **Strong:** consistent, automated where mechanical, evidence of deliberate decisions; only minor gaps.
- **Acceptable:** works for current scale; a few known gaps with limited risk; fix as part of normal work.
- **Weak:** recurring issues that slow delivery or cause bugs; needs planned work.
- **Critical:** security/data-loss/release-blocking or systemic failure; fix before feature work.

## Baseline command checklist

Adapt to project scripts; record exact command and output summary, not full logs.

- [ ] Install using existing lockfile (`pnpm install --frozen-lockfile` / `npm ci` / `yarn --immutable`); no dependency changes.
- [ ] `typecheck` (or `tsc --noEmit` / `tsc -b` if script missing — note missing gate).
- [ ] `lint`, `format:check` (if configured).
- [ ] `test` (record counts, failures, duration; note skipped/only tests).
- [ ] `build` (record success and obvious bundle output size if printed).
- [ ] `e2e` if configured and runnable in the environment.
- [ ] FSD linter (Steiger) if the project claims FSD and has it configured.
- [ ] `pnpm audit` / `npm audit` or equivalent if network/registry available (note advisories count).
- [ ] Optional if feasible: Lighthouse/CWV baseline, bundle analyzer, axe run; otherwise record as not verified.

## Hotspot discovery commands (read-only)

Use project tooling/IDE equivalents; these are illustrative:

```bash
# large files (tracked, excluding generated/vendor)
find src -type f \( -name '*.ts' -o -name '*.tsx' \) -exec wc -l {} + | sort -rn | head -20

# suspicious escapes
rg -n "\bany\b|@ts-ignore|@ts-expect-error|dangerouslySetInnerHTML|innerHTML|localStorage|fetch\(" src

# effect and state smells (signal, not proof)
rg -n "useEffect\(" src | wc -l
rg -n "eslint-disable|oxlint-disable|@ts-nocheck|TODO|FIXME|HACK" src

# deep relative climbs and possible boundary violations
rg -n "from ['\"]\.\./\.\./\.\." src

# dependency inventory (adapt to package manager)
pnpm list --depth=0
pnpm outdated
```

Treat command hits as leads to inspect, never as findings by themselves.

## Dimension checklists

### Architecture & readability
- [ ] Folder structure consistent and navigable; layers/boundaries clear or FSD rules respected.
- [ ] God files/components/functions (size + multiple responsibilities) located with line refs.
- [ ] UI free of API calls, business rules and magic values; logic pure and testable.
- [ ] Naming, imports, aliases, circular dependencies checked.
- [ ] Dead code, commented blocks, stale feature flags noted.

### Type safety
- [ ] tsconfig strictness flags; `any`/casts/`@ts-ignore` counts in touched/high-risk areas.
- [ ] External data boundaries (API, storage, env, URL) validated; untyped responses noted.
- [ ] State modeling issues (boolean soup vs discriminated unions).

### Data & state
- [ ] Fetching patterns (effect-fetching, duplicate requests, race/cancel gaps, missing cache invalidation).
- [ ] Server state copied into local/global state; duplicated sources of truth.
- [ ] URL state vs local filters; prop drilling; unstable context; unnecessary effects.

### Tests
- [ ] Missing scripts/layers; untested critical paths (auth, payments, checkout, core CRUD).
- [ ] Behavior vs implementation tests; snapshot reliance; flaky patterns; slow suite; no regression tests for bugs.
- [ ] MSW/network isolation; deterministic fixtures; coverage used meaningfully.

### Security
- [ ] XSS sinks (`dangerouslySetInnerHTML`, unsanitized HTML/markdown/SVG), unsafe URLs/redirects.
- [ ] Secrets/public env prefixes, `.env` in git, tokens in logs/storage, authz only in UI.
- [ ] Third-party scripts/iframes, cookie settings/CSRF, dependency advisories, source map exposure.
- [ ] Follow `frontend-security` for fixes; hand off backend/infra items explicitly.

### Performance & accessibility
- [ ] Run baseline audits if feasible (Lighthouse, bundle analyzer, axe); otherwise static signals only (heavy imports, unoptimized images, hydration/client boundaries, missing dimensions).
- [ ] Keyboard/focus/semantics spot-checks on critical flows; missing a11y test coverage.
- [ ] Reference `perf-audit` / `a11y-audit` for remediation; never claim measurements you did not run.

### Tooling & delivery
- [ ] Scripts match `AGENTS.md`; CI runs frozen install + gates; required checks set.
- [ ] Node/PM pinned; lockfile policy; dependency update automation; audit scan.
- [ ] Missing gates prioritized with effort; note quick wins (add `typecheck`/CI step) vs structural work.

### FSD (if applicable)
- [ ] Upward imports, same-layer slice imports, deep imports bypassing public API (`rg` import paths).
- [ ] Slice `index.ts` wildcard/logic; segment-level index noise; misplaced logic in `ui/`.
- [ ] Empty/speculative layers/slices; excessive entities; business logic in `shared`.
- [ ] Steiger or custom boundary lint configured? If not, note as improvement.

## Example findings

```markdown
### P1 — High

- **[Data & State] Orders page fetches in useEffect and duplicates server state** — `src/pages/OrdersPage.tsx:18-44`
  - Evidence: fetch inside effect with no cancellation; `orders` copied to local state and refetched on every filter click (`rg "fetch\\('/api/orders'" src` → 3 sites).
  - Impact: race conditions on fast filter changes, unnecessary requests, stale cache after mutations.
  - Fix direction: `orderService.fetchOrders` + query layer/hook per `state-and-data`; keep derived filter state in URL.
  - Effort: M · Planned.

- **[Security] Auth token stored in localStorage and rendered raw error from API** — `src/shared/auth/tokenStorage.ts:4`, `src/pages/LoginPage.tsx:61`
  - Evidence: `localStorage.setItem('token', ...)`; `setError(error.response.data.message)` shown directly.
  - Impact: token readable by any XSS; backend internals leak to users.
  - Fix direction: prefer HttpOnly cookie session with backend; map errors through typed ApiError (see `frontend-security`, `error-handling-observability`).
  - Effort: M · Structural (needs backend coordination).
```

## Report quality rules

- Every finding has location, evidence, impact, direction and effort.
- Cap the executive summary at 5–7 bullets; put details in findings.
- Distinguish measured facts from static signals; list unverified areas.
- Recommend the smallest next step per finding and the related skill instead of repeating long instructions.
- Keep the report actionable for a solo freelancer or a team lead: quick wins first, then phases with clear outcomes.
