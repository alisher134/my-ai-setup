# Per-project AI coding kit for React — design

Date: 2026-12-22
Status: approved in conversation ("давай"), working branch `project-kit`.

## Intent

Build a reusable kit that drops a complete AI coding setup into each project
repository, so the setup travels with the repo and can be shared with a team,
reused on freelance projects, and used as a lab on pet projects. No global
OpenCode configuration is required or modified.

Why per-project: the user works in a team (rules must live in the repo),
freelances (needs a repeatable quality pipeline and reusable template), and
builds pet projects (a safe place to evolve the setup). A single global setup
cannot know each project's stack, commands, conventions, or privacy rules.

## Goals

- One command installs the kit into a project: root `AGENTS.md` + `.opencode/`
  with config, a read-only reviewer subagent, slash commands, and skills.
- The kit is self-contained: no dependence on global rules, plugins, or
  machine-specific paths. It works with OpenCode V2 (v2.5.1 installed).
- Portable by default: files are safe to commit and share with a team.
  Personal model routing stays opt-in and documented, never baked into shared
  files.
- The kit can be updated in projects over time (`sync`) without overwriting
  project-owned `AGENTS.md` or silently clobbering local edits.
- `AGENTS.md` is generated from facts detected in the target project
  (framework, language, styling, libraries, package manager, check commands).
- Quality bar encoded in the kit: spec → plan → small steps → tests →
  verification → cross-model review → PR → retro.

## Non-goals

- Changing `~/.config/opencode/*` or requiring a global config.
- Shipping an application starter (Vite/Next template app) — separate project.
- Hooks/plugins, eval harness, custom OpenCode plugin code.
- Calling model APIs or enforcing provider/auth setup.
- Git operations (commit/push) performed by the kit.

## Decisions

- **Distribution:** `my-ai-setup` is the source of truth. `ai-kit init` copies
  the kit into a target project and writes a manifest with content hashes.
  `ai-kit sync` updates kit-managed files whose local content is unmodified
  since the last sync; locally edited files are reported as conflicts and left
  alone unless `--force`.
- **Layout in targets:** everything AI-specific lives under `.opencode/`,
  except the root `AGENTS.md` entry point. Project knowledge and checklists
  live in `.opencode/docs/` (not root `docs/`) to avoid colliding with the
  project's own documentation. Refinement of the earlier chat sketch; user
  approved per-project direction.
- **`AGENTS.md` is project-owned:** created once at init if absent; never
  overwritten by `sync` or `--force`. Existing `AGENTS.md` is kept.
- **Portability:** kit `opencode.jsonc` contains only `$schema` plus commented
  examples. No `opencode-go/*` model pins, no local MCP commands, no plugins
  in shared files. Personal routing (Go models, reviewer on another model
  family, browser/Pencil MCP) is documented in README and enabled per project.
- **Privacy guidance:** free/contributor models that train on prompts are for
  pet projects only; client/team code uses 0-day-retention models.
- **React skills are stack-agnostic** and read stack facts from `AGENTS.md`
  and project docs; stack-specific details are filled per project.
- **Reviewer subagent:** `.opencode/agents/reviewer.md`, `mode: subagent`,
  `description` set, `edit` denied, prompt requires verified findings with
  file:line and severity. Model unset by default (inherits session model);
  comments show how to pin a different model family.
- **Commands:** `/spec`, `/review`, `/fix`, `/a11y`, `/perf`, `/pr`, `/retro`.
  `/review` runs in a subagent using the `reviewer` agent.
- **Skills:** `frontend-feature`, `react-component`, `bugfix`, `code-review`,
  `a11y-audit`, `perf-audit`, `design-to-code`.
- **Docs:** `.opencode/docs/architecture.md`, `conventions.md`,
  `design-system.md`, `testing.md`, `decisions/README.md`, and
  `checklists/definition-of-done.md`, `checklists/frontend-review.md`.

## CLI contract

- `node bin/ai-kit.mjs init <target-dir> [--force]`
- `node bin/ai-kit.mjs sync <target-dir> [--force]`
- Node >= 20, zero runtime dependencies; tests use `node:test`.
- `detectProject(targetDir)` returns `{ name, framework, language, styling,
  libraries, packageManager, commands }`; `commands` maps
  `typecheck|lint|test|build|e2e|dev` to a ready-to-run command or `null`.
  TypeScript project with `tsconfig.json` and no typecheck script falls back
  to `npx tsc --noEmit`.
- `renderAgentsMd(profile, template)` replaces
  `{{PROJECT_NAME}}`, `{{FRAMEWORK}}`, `{{LANGUAGE}}`, `{{STYLING}}`,
  `{{LIBRARIES}}`, `{{PACKAGE_MANAGER}}`, `{{COMMANDS}}`,
  `{{MISSING_COMMANDS_NOTE}}`; unknown placeholders throw.
- Manifest `.opencode/.ai-kit-manifest.json`:
  `{ kit, kitVersion, files: { "<path>": "<sha256 of kit content at last sync>" } }`.
- File statuses: `created`, `updated`, `unchanged`, `overwritten`, `conflict`.
  `init` creates AGENTS.md when absent (`kept` otherwise). Conflicts make the
  CLI exit 1 while still applying non-conflicting files.
- `kit/` layout: `kit/AGENTS.md.template`, `kit/.opencode/...`.

## Three work contexts

- Team: commit the kit, keep models unpinned, use reviewer as an extra check,
  not a replacement for human review; small PRs; respect privacy policy.
- Freelance: pin 0-day-retention models in the project config, use `/spec`
  for scope/estimates, DoD + review checklist for every deliverable.
- Pet: place to test new models/skills and run `/retro`.

## Left to the builder

Implement CLI with tests first, validate kit content (frontmatter, JSONC,
placeholders), write Russian README, run full tests and a smoke init on a
temp project, final review.
