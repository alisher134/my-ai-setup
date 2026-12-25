# CI and Tooling Recipes

Reference for the `quality-gates` skill. Adapt paths, package manager and tool choices to the existing project; do not replace working tooling without agreement.

## 1. package.json scripts

```json
{
  "engines": { "node": ">=20" },
  "packageManager": "pnpm@10.0.0",
  "scripts": {
    "dev": "vite",
    "typecheck": "tsc -b",
    "lint": "oxlint",
    "format": "prettier --write .",
    "format:check": "prettier --check .",
    "test": "vitest run",
    "test:watch": "vitest",
    "test:coverage": "vitest run --coverage",
    "e2e": "playwright test",
    "build": "tsc -b && vite build",
    "validate": "pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run test && pnpm run build"
  }
}
```

- For npm use `npm run <script>`; for yarn `yarn <script>` — keep commands consistent with the lockfile present.
- `tsc -b` covers solution-style tsconfigs (`files: []`, `references`); for single-config projects `tsc --noEmit` is fine.
- If the project replaces oxlint with ESLint/Biome, keep the script name `lint` so docs/agents stay stable.

## 2. Oxlint configuration example

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc", "jsx-a11y", "vitest"],
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }],
    "typescript/no-explicit-any": "error",
    "typescript/no-non-null-assertion": "warn"
  },
  "ignorePatterns": ["dist", "coverage", "playwright-report"]
}
```

Only enable rules that actually pass or have a planned cleanup. Check the linter version's supported plugins/rules before copying options; plugin names and rule IDs differ between oxlint and ESLint.

## 3. ESLint flat config sketch (if ESLint is already used)

```js
// eslint.config.js
import js from '@eslint/js';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'playwright-report'] },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    plugins: {
      'react-hooks': reactHooks,
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      ...jsxA11y.configs.recommended.rules,
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
    },
  },
);
```

## 4. Formatter (Oxfmt) and editor baseline

```json
{
  "$schema": "./node_modules/oxfmt/configuration_schema.json",
  "printWidth": 100,
  "singleQuote": true,
  "semi": true,
  "trailingComma": "all",
  "bracketSpacing": true,
  "arrowParens": "always",
  "ignorePatterns": [
    ".opencode/**",
    "coverage",
    "dist",
    "playwright-report",
    "pnpm-lock.yaml",
    "test-results"
  ]
}
```

```text
# .editorconfig
root = true

[*]
charset = utf-8
end_of_line = lf
indent_style = space
indent_size = 2
insert_final_newline = true
trim_trailing_whitespace = true
```

## 5. Pre-commit hooks (optional, fast)

Using lint-staged with husky or lefthook:

```json
{
  "lint-staged": {
    "*.{ts,tsx,js,jsx}": ["oxlint --fix", "prettier --write"],
    "*.{css,json,md,yml,yaml}": ["prettier --write"]
  }
}
```

Run full typecheck/tests in CI and optionally pre-push; commit hooks must stay fast (< a few seconds). Never make hooks silently modify unrelated files.

## 6. GitHub Actions CI example with e2e job

```yaml
name: ci

on:
  pull_request:
  push:
    branches: [main]

concurrency:
  group: ci-${{ github.ref }}
  cancel-in-progress: true

permissions:
  contents: read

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

  e2e:
    needs: quality
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version-file: .nvmrc
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm exec playwright install --with-deps chromium
      - run: pnpm run e2e
      - uses: actions/upload-artifact@v4
        if: failure()
        with:
          name: playwright-report
          path: playwright-report/
```

Adjust to the real package manager (npm/yarn/bun equivalents), repo platform (GitLab CI, CircleCI) and existing workflows. If the project has no e2e yet, omit that job until Playwright is set up.

## 7. Playwright on CI — baseline config expectations

- `reporter: [['list'], ['html', { open: 'never' }]]` or project standard; traces/screenshots/video on failure.
- One worker on CI unless tests are isolated per worker with seeded data; retries 0 or team-agreed (track flaky tests instead of hiding them).
- Web server started by Playwright config with production build/preview when feasible; explicit base URL; no reliance on dev-only behavior.
- Browser matrix: Chromium at minimum; add Firefox/WebKit only for features/traffic that need them.

## 8. Renovate example (or Dependabot equivalent)

```json
{
  "$schema": "https://docs.renovatebot.com/renovate-schema.json",
  "extends": ["config:recommended"],
  "packageRules": [
    { "matchUpdateTypes": ["patch", "minor"], "groupName": "non-major dependencies" },
    { "matchUpdateTypes": ["major"], "dependencyDashboardApproval": true }
  ]
}
```

- Group non-major updates to reduce PR noise; review major upgrades individually using the upgrade workflow.
- Keep lockfile changes visible; require CI green before merge; do not auto-merge major or security-sensitive changes without verification.

## 9. Upgrade checklist

- [ ] Read official migration guide and changelog for breaking changes.
- [ ] Check Node/package-manager/runtime version requirements and update `engines`/`.nvmrc`/CI accordingly.
- [ ] Upgrade one dependency family at a time; apply codemods; keep behavior changes separate.
- [ ] Run `typecheck`, `lint`, `format:check`, `test`, `build`, `e2e`; smoke-test main flows.
- [ ] Update README/`AGENTS.md` commands or config notes if needed.
- [ ] Record rollback plan (revert commit + lockfile) and any removed APIs still used in code.

## 10. Baseline audit for an existing repo

1. List existing scripts and CI workflows; run each and record failures/time.
2. Identify missing gates: typecheck? lint? tests? build? frozen install? Node pin?
3. Check lockfile policy, audit status, outdated critical dependencies.
4. Add missing baseline steps first (fixing or explicitly failing), then stronger rules incrementally.
5. Make CI required checks match `AGENTS.md` commands; document the commands and local `validate` in README.
