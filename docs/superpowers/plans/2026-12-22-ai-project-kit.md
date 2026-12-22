# Per-project AI Coding Kit — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build `my-ai-setup` as a zero-dependency Node CLI + content kit that installs and syncs a complete per-project OpenCode setup (`AGENTS.md` + `.opencode/`) into any React/TypeScript repository.

**Architecture:** `kit/` holds portable static content (`AGENTS.md.template`, `.opencode/` config, agent, commands, skills, docs). `lib/` holds pure Node modules: `detect.mjs` (project facts and commands), `render.mjs` (AGENTS.md output), `kit.mjs` (file listing/hash), `install.mjs` (init/sync with manifest + conflict policy). `bin/ai-kit.mjs` is a thin CLI. Tests use built-in `node:test` in temp directories.

**Tech Stack:** Node >= 20 ESM, `node:test`, `node:assert/strict`, `node:fs`, `node:crypto`. No runtime dependencies.

**Spec:** `docs/superpowers/specs/2026-12-22-ai-project-kit-design.md`

## Global Constraints

- No runtime dependencies; Node >= 20; ESM (`"type": "module"`).
- Never touch `~/.config/opencode` or require global config.
- Kit files must not contain `opencode-go/` model pins, local absolute paths, or plugins in active config (commented examples only).
- `AGENTS.md` is project-owned: never overwritten by `sync` or `--force`.
- All tests run with `node --test tests/` and must pass before any task is complete.
- All commits land on branch `project-kit`.

## Review Focus

- Target repo that already has `AGENTS.md` and `.opencode/opencode.jsonc` — init must keep existing content and report conflicts, exit 1.
- Target directory does not exist yet — init creates it and still renders a valid AGENTS.md without detection data.
- Locally modified kit file after init — sync must skip it, keep manifest baseline, exit 1; `--force` overwrites.
- File deleted after init — sync recreates it (status `created`).
- `package.json` with scripts like `test:e2e`, `type-check`, no lockfile — detection maps aliases and defaults package manager to npm.
- Malformed/absent `package.json` in target — detection must not throw; AGENTS.md renders "Not detected" values.
- Corrupted manifest JSON — CLI reports a clear error and exits 1.

---

### Task 1: Repo bootstrap and project detection

**Files:**
- Create: `package.json`
- Create: `lib/detect.mjs`
- Test: `tests/detect.test.mjs`

**Interfaces:**
- Consumes: nothing.
- Produces: `detectProject(targetDir) -> { name, framework, language, styling, libraries, packageManager, commands }`.
  - `framework`: `'Next.js (App Router)' | 'Next.js (Pages Router)' | 'Next.js' | 'Vite + React' | 'React' | null`
  - `language`: `'TypeScript' | 'JavaScript' | null`
  - `packageManager`: `'pnpm' | 'npm' | 'yarn' | 'bun'`
  - `commands`: object with keys `typecheck`, `lint`, `test`, `build`, `e2e`, `dev`, each `string | null`.
  - Script commands are formatted `<pm> run <script>`; inferred typecheck fallback is `npx tsc --noEmit`.

- [ ] **Step 1: Initialize package.json**

```json
{
  "name": "my-ai-setup",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "description": "Per-project AI coding kit for OpenCode (React/TypeScript)",
  "bin": { "ai-kit": "./bin/ai-kit.mjs" },
  "scripts": { "test": "node --test tests/" },
  "engines": { "node": ">=20" }
}
```

- [ ] **Step 2: Write failing detection tests**

`tests/detect.test.mjs`: create temp project fixtures with `fs.mkdtempSync(os.tmpdir())`, clean up with `t.after`.
1. Next.js + TS + Tailwind project with `package.json` (deps `next`, `react`, `react-dom`, `tailwindcss`, `@tanstack/react-query`, `zod`; devDeps `typescript`, `vitest`, `@testing-library/react`, `@playwright/test`; scripts `dev`, `build`, `lint`, `typecheck`, `test`, `test:e2e`), `pnpm-lock.yaml`, `tsconfig.json`, dir `app/`. Expect: name from package.json, framework `'Next.js (App Router)'`, language `'TypeScript'`, styling `['Tailwind CSS']`, libraries in map order (`['TanStack Query', 'Zod', 'Vitest', 'Testing Library', 'Playwright']`), packageManager `'pnpm'`, commands `{typecheck:'pnpm run typecheck', lint:'pnpm run lint', test:'pnpm run test', build:'pnpm run build', e2e:'pnpm run test:e2e', dev:'pnpm run dev'}`.
2. Vite + React JS project without lockfile (`dependencies {vite, react, react-dom}`, scripts `{dev, build}`). Expect framework `'Vite + React'`, language `'JavaScript'`, packageManager `'npm'`, commands dev/build prefixed `npm run`, others null.
3. TS project with `tsconfig.json`, `typescript` devDep, `yarn.lock`, script `type-check` only. Expect commands.typecheck `'yarn run type-check'`, no fallback applied.
4. TS project with `tsconfig.json`, `typescript` devDep, `bun.lockb`, no typecheck script. Expect commands.typecheck `'npx tsc --noEmit'`, packageManager `'bun'`.
5. Empty directory: no `package.json`. Expect name = basename(targetDir), framework null, language null, packageManager `'npm'`, all commands null, no throw.
6. Malformed `package.json` (`'{ broken'`): no throw, same as empty-directory defaults.
7. Next.js with `pages/` only: framework `'Next.js (Pages Router)'`. Next.js without `app/` or `pages/`: `'Next.js'`.
8. packageManager field in package.json (`"packageManager": "pnpm@9.1.0"`) wins over lockfile presence; script alias `tsc` maps to typecheck.

- [ ] **Step 3: Run tests to verify they fail**

Run: `node --test tests/detect.test.mjs`
Expected: FAIL — `ERR_MODULE_NOT_FOUND` for `lib/detect.mjs` (or missing export `detectProject`).

- [ ] **Step 4: Implement `lib/detect.mjs`**

Rules:
- `readPackageJson`: parse or `{}` on missing/malformed.
- `name`: `pkg.name` or `path.basename(path.resolve(targetDir))`.
- `hasDir`: `fs.statSync(...).isDirectory()` guarded.
- Framework: `next` dep → `'Next.js'` + router suffix based on `app`/`src/app` → `' (App Router)'`, else `pages`/`src/pages` → `' (Pages Router)'`; else `vite` + `react` → `'Vite + React'`; else `react` → `'React'`; else null.
- Language: TypeScript if dep/devDep `typescript` or `tsconfig.json` exists; else `'JavaScript'` if `package.json` exists; else null.
- Styling map: `tailwindcss`→`Tailwind CSS`, `sass`→`Sass`, `styled-components`→`styled-components`, `@emotion/react`→`Emotion`, `@mui/material`→`MUI`, `antd`→`Ant Design`, `@chakra-ui/react`→`Chakra UI`, `@mantine/core`→`Mantine`.
- Libraries map (ordered): `@tanstack/react-query`→`TanStack Query`, `zustand`→`Zustand`, `@reduxjs/toolkit`→`Redux Toolkit`, `react-hook-form`→`React Hook Form`, `zod`→`Zod`, `vitest`→`Vitest`, `jest`→`Jest`, `@testing-library/react`→`Testing Library`, `@playwright/test`/`playwright`→`Playwright`, `cypress`→`Cypress`, `@storybook/react`/`storybook`→`Storybook`, `react-router-dom`/`react-router`→`React Router`.
- Package manager: `packageManager` field prefix if in `pnpm|npm|yarn|bun`; else lockfile order `pnpm-lock.yaml`, `yarn.lock`, `bun.lockb`/`bun.lock`, `package-lock.json`; else `'npm'`.
- Script aliases: typecheck `['typecheck','type-check','tsc','check-types']`; lint `['lint']`; test `['test']`; build `['build']`; e2e `['e2e','test:e2e','test-e2e','playwright','cypress']`; dev `['dev','start','serve']`. First present alias wins.
- `runPrefix`: pnpm/npm/yarn/bun → `${pm} run ${script}`.
- Typecheck fallback only when no typecheck script, language TypeScript, `tsconfig.json` exists → `'npx tsc --noEmit'`.
- Emit commands object with all six keys (null when absent).

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test tests/detect.test.mjs`
Expected: PASS, all tests green.

- [ ] **Step 6: Commit**

```bash
git add package.json lib/detect.mjs tests/detect.test.mjs
git commit -m "feat: add project stack and command detection"
```

---

### Task 2: AGENTS.md renderer and template

**Files:**
- Create: `kit/AGENTS.md.template`
- Create: `lib/render.mjs`
- Test: `tests/render.test.mjs`

**Interfaces:**
- Consumes: profile shape from Task 1.
- Produces: `renderAgentsMd(profile, template) -> string`.

- [ ] **Step 1: Write failing render tests**

`tests/render.test.mjs`:
1. Full profile + real `kit/AGENTS.md.template` → output contains project name, framework, language, styling, libraries, package manager; command bullets (`- **Typecheck:** \`pnpm run typecheck\`` etc.); no `{{` remaining; ends with `\n`.
2. Profile with missing styling/libraries/framework/language and mostly null commands → contains `'Not detected — update this line'` for framework/language/styling, `'None detected'` for libraries, commands section contains fallback italic line `_No verification scripts detected yet.` and missing-gates note mentions unconfigured core gates.
3. Partial commands (only test present) → only test bullet in commands; missing note lists `typecheck, lint, build`.
4. Unknown placeholder `{{NOPE}}` in template → throws `Error` mentioning `NOPE`.
5. Custom mini template `'# {{PROJECT_NAME}}\n{{COMMANDS}}\n'` → replaced correctly.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/render.test.mjs`
Expected: FAIL — missing module/template.

- [ ] **Step 3: Create `kit/AGENTS.md.template`**

Sections: title + intro; Project snapshot (placeholders); Commands (`{{COMMANDS}}`, `{{MISSING_COMMANDS_NOTE}}`); Project map (single placeholder line for real dirs); Where to look (`.opencode/docs/...` links); Working rules (read first, spec for multi-file, ask before deps/API/refactor, tests for behavior, a11y, no placeholders/mocks/debug, verify before done, small diffs, don't edit `.opencode/` unless asked, update docs); Useful commands (`/spec`, `/review`, `/fix`, `/a11y`, `/perf`, `/pr`, `/retro`). Keep concise (~65 lines).

- [ ] **Step 4: Implement `lib/render.mjs`**

- Placeholder regex `/\{\{([A-Z_]+)\}\}/g`; unknown key throws `new Error(\`Unknown AGENTS.md placeholder: ${key}\`)`.
- Vars:
  - `PROJECT_NAME`: profile.name
  - `FRAMEWORK`, `LANGUAGE`, `STYLING`: value or `'Not detected — update this line'` (styling joined `', '`)
  - `LIBRARIES`: joined `', '` or `'None detected'`
  - `PACKAGE_MANAGER`: profile.packageManager
  - `COMMANDS`: labels order `[['typecheck','Typecheck'],['lint','Lint'],['test','Test'],['build','Build'],['e2e','E2E'],['dev','Dev server']]`; bullets `- **Label:** \`command\``; if none → `_No verification scripts detected yet. Add scripts to package.json and update this section._`
  - `MISSING_COMMANDS_NOTE`: core gates `typecheck, lint, test, build` missing → `> Not configured: a, b. Do not claim these checks passed; add scripts when possible.` else `''`.
- Return rendered string.

- [ ] **Step 5: Run tests to verify they pass**

Run: `node --test tests/render.test.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add kit/AGENTS.md.template lib/render.mjs tests/render.test.mjs
git commit -m "feat: render project AGENTS.md from detected stack"
```

---

### Task 3: Static kit content

**Files (under `kit/.opencode/`):**
- Create: `opencode.jsonc`
- Create: `agents/reviewer.md`
- Create: `commands/spec.md`, `review.md`, `fix.md`, `a11y.md`, `perf.md`, `pr.md`, `retro.md`
- Create: `skills/frontend-feature/SKILL.md`, `react-component/SKILL.md`, `bugfix/SKILL.md`, `code-review/SKILL.md`, `a11y-audit/SKILL.md`, `perf-audit/SKILL.md`, `design-to-code/SKILL.md`
- Create: `docs/architecture.md`, `conventions.md`, `design-system.md`, `testing.md`, `decisions/README.md`, `checklists/definition-of-done.md`, `checklists/frontend-review.md`
- Test: `tests/kit-content.test.mjs`

**Interfaces:**
- Produces: static files copied by `init`/`sync` (Task 4); file list discoverable under `kit/.opencode/`.

- [ ] **Step 1: Write content validation test first**

`tests/kit-content.test.mjs`:
- All expected skills exist with `SKILL.md` frontmatter containing `name:` and `description:`; directory id kebab-case and equals path id.
- All 7 commands exist, each has frontmatter `description:`; `review.md` frontmatter has `agent: reviewer` and `subagent: true`.
- `agents/reviewer.md` frontmatter has `mode: subagent`, `description:`, and permission rule denying `edit`; body mentions findings and severity.
- `opencode.jsonc`: strip line/block comments respecting strings, `JSON.parse` succeeds, has `$schema` equal `https://opencode.ai/config.json`; active JSON has no `model` key and no `mcp.servers` entries; raw text does not contain `opencode-go/` or `/Applications/`.
- `AGENTS.md.template` contains exactly the placeholder keys used by `render.mjs` (all replaced in a rendered sample).
- Docs files exist and are non-empty; checklists contain "Definition of Done" / review headings.
- No file under `kit/` references `superpowers` (kit must be self-contained).

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/kit-content.test.mjs`
Expected: FAIL — missing files.

- [ ] **Step 3: Write kit content**

- `opencode.jsonc`: `$schema` + commented examples for pinning models per-project, `agents.reviewer`/`agents.explore` model overrides, `mcp.servers.playwright` example, privacy reminder. No active settings beyond `$schema`.
- `reviewer.md`: YAML frontmatter (`description`, `mode: subagent`, permissions deny `edit` on `*`; shell allowed for read-only git/test commands), body: read-only reviewer, verify each finding in code before reporting, severity order blocker/major/minor/nit, file:line + why + suggested fix, cover correctness, React semantics, edge states, types, a11y, perf, security, tests; say "No findings" with residual risks if clean; do not modify files.
- Commands (frontmatter `description`; prompts reference kit skills; use `$ARGUMENTS`; no shell blocks that depend on untrusted args):
  - `spec.md`: plan agent, produce spec (goal, scope in/out, acceptance criteria, UI states, data contracts, files, test plan, open questions), no code edits.
  - `review.md`: `agent: reviewer`, `subagent: true`; review uncommitted/staged changes or `$ARGUMENTS` (base ref/path), follow `code-review`.
  - `fix.md`: reproduce → failing regression test → root cause → minimal fix → checks, follow `bugfix`; stop if cannot reproduce.
  - `a11y.md`: audit target or current diff using `a11y-audit`.
  - `perf.md`: audit target or current diff using `perf-audit`, measure before/after.
  - `pr.md`: run checks from AGENTS.md, self-review diff with `code-review`, produce PR title/description (what/why/how verified/risks/manual steps); do not commit/push unless asked.
  - `retro.md`: identify repeated corrections/missing project facts from session; propose concrete edits to AGENTS.md/docs/tests/lint rules; keep short; do not edit `.opencode/` without confirmation.
- Skills: each with frontmatter `name`, `description` (when to use), then actionable workflow steps, React-specific checks, output/report requirements, and anti-patterns. Keep each ~40–80 lines, self-contained, no superpowers references.
  - `frontend-feature`: understand → spec → plan → vertical slices → tests → verify (checks + browser if available) → report.
  - `react-component`: reuse primitives/tokens → typed props/API → server/client boundary → state placement/derived state/effects/memo → styling tokens → a11y → tests → visual verify.
  - `bugfix`: reproduce → locate/root cause → regression test RED → minimal fix GREEN → checks → report; common React suspects.
  - `code-review`: diff scope → read context → verify before reporting → output findings by severity with file:line/why/fix → no rewrite; use `frontend-review.md` checklist.
  - `a11y-audit`: semantics, keyboard/focus, forms/labels/errors, ARIA last, contrast/motion, automated axe if available, fixes + verification, report findings; automated tools catch only part.
  - `perf-audit`: measure first, identify bottleneck, fix highest-impact (code split, images/fonts, re-renders with evidence, virtualization, caching), measure after, report numbers/caveats.
  - `design-to-code`: inspect design via available design tools or ask for screenshots → extract/reuse tokens → map primitives/layout/responsive → states missing in design → implement → tests/a11y → visual diff at desktop+mobile → report deltas.
- Docs: templates with prompts/TODO guidance, concrete and short:
  - `architecture.md`: overview, rendering model, directory map, data flow, state, routing, error handling, boundaries.
  - `conventions.md`: TS, components/files, naming, imports, styling, state/data, git/PR.
  - `design-system.md`: tokens, typography, spacing, themes, primitives, component patterns, do/don't.
  - `testing.md`: test pyramid, tools/commands, helpers, what to test, a11y/e2e/visual, flaky policy.
  - `decisions/README.md`: ADR template + when to write.
  - `checklists/definition-of-done.md`: concrete DoD checklist (spec match, focused diff, types, states, a11y, responsive, perf, tests, errors, no debug/secrets/placeholders, lint/format, docs, PR description, explain every line).
  - `checklists/frontend-review.md`: grouped review checklist (correctness, React/state/effects, UI states, a11y, perf, tests, types/security, maintainability) + severity definitions.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/kit-content.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add kit/.opencode tests/kit-content.test.mjs
git commit -m "feat: add per-project OpenCode kit content"
```

---

### Task 4: Kit file listing and init/sync logic

**Files:**
- Create: `lib/kit.mjs`
- Create: `lib/install.mjs`
- Test: `tests/install.test.mjs`

**Interfaces:**
- `lib/kit.mjs`:
  - `KIT_SKIP = new Set(['.DS_Store'])`
  - `listKitFiles(kitDir) -> string[]` — walks `kitDir/.opencode`, returns sorted POSIX paths like `.opencode/opencode.jsonc`.
  - `hashContent(content: Buffer|string) -> string` — sha256 hex.
  - `MANIFEST_PATH = '.opencode/.ai-kit-manifest.json'`.
- `lib/install.mjs`:
  - `initProject({ targetDir, kitDir, version = '0.0.0', force = false }) -> { targetDir, agents: 'created'|'kept', entries: [{ path, status }], conflicts: string[] }`
  - `syncProject({ targetDir, kitDir, version = '0.0.0', force = false }) -> { targetDir, entries, conflicts }`
  - Statuses: `created | updated | unchanged | overwritten | conflict`.
  - Throws if `syncProject` manifest missing or manifest JSON invalid; `initProject` tolerates missing manifest, throws on invalid JSON.

- [ ] **Step 1: Write failing install tests**

`tests/install.test.mjs` using a temp copy helper: `makeKit()` copies repo `kit/` into temp dir so tests can mutate kit content for update scenarios; `makeTarget()` creates temp target with an optional Next-style package.json.
1. Fresh init into existing empty dir: agents `'created'`; all kit files exist in target with identical bytes; entries all `created`; manifest exists with `kitVersion`, and `files` has hash for every kit file; conflicts `[]`.
2. Fresh init into nonexistent dir path: directory created, same result.
3. Existing `AGENTS.md` with custom content + fresh `.opencode`: AGENTS kept byte-identical, `agents === 'kept'`, kit files created.
4. Existing `.opencode/opencode.jsonc` with different content (no manifest): file kept, entry status `conflict`, conflicts includes path; other files created; no manifest hash entry for conflicted file.
5. Idempotent re-init on installed target: no conflicts, every entry `unchanged`, AGENTS kept.
6. Generated AGENTS.md in a target with `package.json` (scripts `dev`, `lint`, `test`; pnpm-lock.yaml; deps react/vite/typescript; tsconfig) contains `Vite + React` and `pnpm run lint`.
7. Sync after modifying a kit file (e.g. append to `skills/bugfix/SKILL.md` in temp kit): untouched target file updates (`updated`), manifest hash updated, content matches new kit.
8. Sync when target file locally edited: entry `conflict`, target content preserved, manifest hash unchanged, exit result conflicts non-empty. Then `force: true` overwrites (`overwritten`) and manifest updated.
9. Sync recreates deleted target file (`created`).
10. Sync adds a new kit file (`created`) and removes dropped file from manifest while leaving target file on disk.
11. Sync without manifest throws `/manifest/i`; invalid manifest JSON throws `/manifest/i` (both init and sync where applicable).
12. `AGENTS.md` never overwritten by sync even if local AGENTS.md differs from template.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/install.test.mjs`
Expected: FAIL — missing modules.

- [ ] **Step 3: Implement `lib/kit.mjs` and `lib/install.mjs`**

Implementation notes:
- `listKitFiles`: recursive `readdirSync(..., { withFileTypes: true })`, skip `KIT_SKIP`; return POSIX-joined paths.
- Manifest read helper: missing → `null`; invalid JSON or non-object → throw `Error('Invalid AI kit manifest at ...')`.
- Shared `applyKit`: create target dir + `.opencode` as needed; for each kit file compute hashes and statuses by rules: missing → created; same as kit → unchanged; force → overwritten; matches manifest baseline → updated; else conflict (keep old manifest entry if any, skip new).
- AGENTS.md: `initProject` writes rendered file only when target AGENTS.md does not exist; `syncProject` ignores it.
- Write manifest after processing: `{ kit: 'my-ai-setup', kitVersion: version, files }` with 2-space indent + newline.
- Never delete target files.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/install.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add lib/kit.mjs lib/install.mjs tests/install.test.mjs
git commit -m "feat: add kit manifest, init and sync logic"
```

---

### Task 5: CLI

**Files:**
- Create: `bin/ai-kit.mjs`
- Test: `tests/cli.test.mjs`

**Interfaces:**
- Consumes: `initProject`, `syncProject` from `lib/install.mjs`; version from `package.json`.
- Produces: CLI `ai-kit init|sync <target> [--force]`, `--help`.

- [ ] **Step 1: Write failing CLI tests**

`tests/cli.test.mjs` (use `spawnSync(process.execPath, [binPath, ...args], { encoding: 'utf8' })`):
1. `--help` → exit 0, stdout contains `init` and `sync`.
2. No args → exit 1, stderr contains `Usage`.
3. `init <nonexistent temp target>` → exit 0, files exist, stdout mentions `AGENTS.md` and summary counts.
4. Conflict scenario (pre-create differing `.opencode/opencode.jsonc`) → exit 1, stdout or stderr lists the conflict path, non-conflicting files still installed.
5. `sync <fresh non-kit dir>` → exit 1, stderr mentions manifest/init.
6. `sync` on initialized target → exit 0, stdout has summary; `init --force` overwrites differing kit file while AGENTS.md stays.

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/cli.test.mjs`
Expected: FAIL — missing bin.

- [ ] **Step 3: Implement `bin/ai-kit.mjs`**

- `#!/usr/bin/env node`, ESM imports, `fileURLToPath(import.meta.url)` to resolve repo root (`..`), `kitDir = <root>/kit`, `version` read from `<root>/package.json`.
- Parse args: command, target, `--force`, `--help`; unknown command/extra args → usage to stderr + exit 1.
- `init`: call `initProject`; print header, AGENTS.md line (`created` or `kept — existing file not overwritten`), each entry line `status.padEnd(11) path`, conflict warning lines, summary `Summary: N created, N updated, N unchanged, N overwritten, N conflicts`. Set `process.exitCode = conflicts.length ? 1 : 0`.
- `sync`: same but `syncProject`; errors printed `Error: <message>` to stderr, exit 1.
- chmod +x on bin file.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/cli.test.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add bin/ai-kit.mjs tests/cli.test.mjs
git commit -m "feat: add ai-kit CLI for init and sync"
```

---

### Task 6: README and full verification

**Files:**
- Create: `README.md` (Russian)
- Create: `.gitignore` (`.superpowers/`, `.DS_Store`, `node_modules/`)
- Test: full suite + smoke run.

- [ ] **Step 1: Write README.md (Russian)**

Sections: what it is and why per-project; what's inside; requirements (Node >= 20, OpenCode V2); quick start (`node bin/ai-kit.mjs init /path/to/project`, optional `npm link` → `ai-kit`); what happens after init (fill Project map + `.opencode/docs`); commands table (`/spec`, `/review`, `/fix`, `/a11y`, `/perf`, `/pr`, `/retro`); skills list; `sync`/`--force`/conflict rules and "AGENTS.md не перезаписывается"; optional per-project model routing for OpenCode Go (commented example in `.opencode/opencode.jsonc`: main `opencode-go/kimi-k3.1-pro` or `glm-5.4`/`qwen4-max`, reviewer different family e.g. `glm-5.4`, explore fast e.g. `glm-5.3-flash`/`deepseek-v4.1-flash`; don't hardcode Go models in team repos); privacy (0-day vs free/contributor); three contexts (team/freelance/pet); updating the kit; development (`npm test`, `node --test tests/`).

- [ ] **Step 2: Run full test suite**

Run: `node --test tests/`
Expected: all tests PASS, zero failures.

- [ ] **Step 3: Smoke test CLI on realistic temp project**

Create temp project with Next.js-style package.json + pnpm-lock.yaml + tsconfig + `app/` dir; run `node bin/ai-kit.mjs init <tmp>`; run `node bin/ai-kit.mjs sync <tmp>`; inspect generated `AGENTS.md` (snapshot + commands correct, no `{{`), list installed files. Expected: exit 0 for both, output shows all unchanged on sync.

- [ ] **Step 4: Verify no secrets/global paths leaked**

Run: `grep -rn "opencode-go/\|/Applications/\|/Users/" kit/ lib/ bin/ | grep -v commented` — evaluated manually; README may mention model names as guidance. Active kit config must have no provider IDs. Expected: only commented examples / docs guidance.

- [ ] **Step 5: Commit**

```bash
git add README.md .gitignore
git commit -m "docs: add Russian README and repo hygiene"
```

---

## Final verification checklist

- [ ] `node --test tests/` green.
- [ ] `node bin/ai-kit.mjs --help` works.
- [ ] Smoke init/sync on temp Next.js project works.
- [ ] `kit/.opencode/opencode.jsonc` valid JSONC with only `$schema` active.
- [ ] `AGENTS.md` in targets is project-owned; sync never overwrites it.
- [ ] No active global-scope changes made to `~/.config/opencode`.
