---
name: Quality Gates
description: Use when setting up or strengthening a frontend project's automated quality gates — package scripts, strict TypeScript, linter/formatter rules, pre-commit hooks, CI checks, dependency hygiene and upgrades, bundle budgets, or when `AGENTS.md` commands need to match real verification.
---

# Quality Gates

Skills tell the agent how to write good code; quality gates make those rules automatic. Every mechanical rule should be enforced by a tool or CI, not by hope. Gates must be fast enough to run locally, identical to CI, and visible in `AGENTS.md` so humans and agents run the same commands.

## When this skill applies

- starting or hardening a frontend project (team, freelance, pet);
- adding/changing linter, formatter, TypeScript, test or CI configuration;
- a rule keeps getting violated in review and should be automated;
- upgrading dependencies or Node/package-manager toolchain;
- `AGENTS.md` lists commands that are missing or stale.

## Gate layers

| Layer | Minimum baseline | Add when the project grows |
| --- | --- | --- |
| Static | `typecheck` (`tsc --noEmit` or `tsc -b`), `lint`, format check, `build` | stricter TS flags, boundary rules (FSD/import), unused exports/deps checks, i18n key checks |
| Tests | unit + component tests for core logic, `test` script | integration tests with MSW, coverage report, mutation/contract tests if team uses them |
| E2E | — | Playwright on critical user journeys, run against production build |
| UI quality | code review checklist | axe/a11y tests, Storybook interaction/visual checks, Lighthouse CI/bundle budgets |
| Dependencies | lockfile committed, frozen install in CI | Dependabot/Renovate, audit scan, license checks, grouped upgrade PRs |
| Delivery | CI runs gates on every PR; required checks | preview deployments, artifact reports, scheduled audits |

Do not enable a gate you cannot keep green. Adopt new rules incrementally: fix or baseline first, then make the check blocking.

## Script contract

Keep one obvious command per gate in `package.json` (names may vary if the project already has conventions):

```json
{
  "scripts": {
    "dev": "vite",
    "typecheck": "tsc -b",
    "lint": "oxlint",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "e2e": "playwright test",
    "build": "tsc -b && vite build",
    "validate": "npm run typecheck && npm run lint && npm run test && npm run build"
  }
}
```

- Use the project's package manager (`pnpm run …`, `npm run …`); never mix lockfiles.
- `validate` is a convenience for local verification; CI should still run gates as separate visible steps, not only one opaque aggregate.
- Update `AGENTS.md` commands immediately when scripts change (and re-run init only for the commands block if the team keeps a template).
- For solution-style tsconfig with project references, use `tsc -b` (not `tsc --noEmit`, which can check zero files).

## Tooling rules

- **TypeScript:** strict mode mandatory for new code. Consider `noUncheckedIndexedAccess`, `noImplicitOverride`, `noFallthroughCasesInSwitch`, `verbatimModuleSyntax`; do not flip repo-wide flags without measuring and planning fixes.
- **Linter:** stay with the project's linter — if it uses oxlint, configure oxlint; if ESLint, use flat config. Enable rules matching the team's actual failure modes: React hooks, a11y (`jsx-a11y`), testing-library rules, import boundaries (FSD layers/slices if the project uses FSD), `no-floating-promises`/`no-misused-promises` when type-aware linting is configured, no `any` for new code.
- **Formatter:** one formatter only (Prettier or project standard), enforced in CI via check mode; editors format on save.
- **Rules policy:** no blanket `eslint-disable`/`oxlint-disable`; justified suppressions with reason and narrow scope only. Don't add a rule that conflicts with team conventions; align config with `readability-first` and `fsd-architecture` checklists.
- **Hooks:** optional fast pre-commit (lint/format staged files; maybe typecheck). Keep slow suites (full tests, e2e) in pre-push or CI. Do not bypass hooks with `--no-verify` as a habit.

## CI baseline (adapt to the existing platform)

For a GitHub Actions project (GitLab CI/CircleCI equivalent principles apply):

```yaml
name: ci

on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

jobs:
  quality:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm run typecheck
      - run: pnpm run lint
      - run: pnpm run format:check
      - run: pnpm run test
      - run: pnpm run build
```

- Pin Node version via `.nvmrc`/`.node-version`/`engines`; use frozen lockfile installs.
- Cache the package manager store; keep jobs under a reasonable time; split e2e into its own job with browser install and artifacts (traces/screenshots on failure).
- Use `concurrency` to cancel superseded runs; run on PRs and main; make checks required in branch protection once stable.
- Never expose secrets to fork PR workflows; use minimal `permissions`; pin third-party actions to major versions/commit SHAs per team policy.
- Upload reports on failure (coverage, test results, Playwright traces, Storybook/Lighthouse artifacts) to make failures diagnosable.

## E2E, accessibility, bundle and performance gates

- E2E (Playwright) on PR: critical journeys only, deterministic data/auth, retries off or minimal with flaky tests tracked; keep unit/component suite fast.
- A11y: axe checks in component tests or Playwright scans for key pages; keep manual keyboard checks for interactive flows (see `a11y-audit`).
- Bundle budgets: `size-limit` or bundler analyzer with agreed limits; Lighthouse CI budgets for public pages; fail only on regressions the team commits to fixing.
- Performance checks belong with `perf-audit`; add only measurements the team can act on.

## Dependency hygiene and upgrades

- Commit the lockfile; CI uses frozen installs; no mixed package managers.
- Enable automated security/dependency updates (Dependabot/Renovate) grouped by ecosystem and update type; review PRs, don't merge blindly.
- Run `pnpm audit`/`npm audit` or the project's scanner; triage critical/high issues by reachability and impact.
- Evaluate new dependencies before adding: maintenance, bundle cost, license, install scripts, alternatives already in the project; use package-manager overrides/resolutions deliberately.
- **Upgrade workflow:**
  1. Read release notes/migration guides for breaking changes; check peer dependency compatibility.
  2. Upgrade one major thing at a time (runtime/compiler/tooling/framework), lowest risk first.
  3. Apply codemods where official; keep mechanical changes separate from behavior changes.
  4. Run all gates + smoke-test key flows manually or via e2e.
  5. Update `AGENTS.md`/docs if commands/config changed; note rollback plan.
  6. Do not combine large framework upgrades with feature work; ask before dropping Node/browser support.

## Rollout without breaking the team

- Measure current state first: run existing scripts and CI, count warnings/errors, check job durations.
- Start with missing baseline gates; make them pass with small fixes/baselines before adding stricter rules.
- When introducing a stricter rule into a legacy repo, prefer fixing touched files and a ratchet (allowlist/legacy ignore list) over mass churn; schedule cleanup with a clear owner.
- Document the gates in README/AGENTS and link the exact commands; every PR should run them.

## Verification checklist

- [ ] Every gate in `AGENTS.md` has a real script and runs locally.
- [ ] CI runs the same commands on PRs with frozen lockfile and pinned runtime.
- [ ] `typecheck`, `lint`, format check, tests and build are green.
- [ ] Rules match project linter/tooling; no blanket suppressions.
- [ ] Hooks are fast and skippable only intentionally.
- [ ] Dependencies: lockfile committed, update automation/audit configured, upgrade workflow known.
- [ ] New rules were adopted without breaking existing work; suppressions/baselines documented with owners.

## References

- [CI and tooling recipes](references/ci-and-tooling.md) — config snippets for scripts, linter examples, Playwright CI, Renovate/Dependabot and upgrade checklist.
