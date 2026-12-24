# Evaluation

Small, reproducible A/B harness for the `my-ai-setup` kit. It creates the same React starter for every arm (with or without the kit), runs OpenCode on a task prompt in an isolated environment, runs the project gates, and extracts comparable metrics.

## Quick start

```bash
node eval/run.mjs \
  --task eval/tasks/quick-notes-vague.md \
  --arms baseline,setup \
  --runs 1 \
  --out /path/to/eval-run
```

Then read `summary.json` in the output directory. Each run has its project, raw OpenCode JSONL, logs and `metrics.json`.

## Tasks

- `quick-notes-vague.md` — same vague Quick Notes prompt used in previous experiments.
- `quick-notes-explicit.md` — the explicit checklist version from the first experiment.
- `refactor-home-checks.md` — behavior-preserving refactor of the starter home page.
- `bugfix-checklist.md` — seeded bug in the starter checklist counter; use with `--fixture eval/fixtures/bugfix-checklist`.
- `stress-perf-list.md` — 800-row list with per-row `Intl.DateTimeFormat`; use with `--fixture eval/fixtures/stress-perf-list`.
- `stress-security-xss.md` — XSS/open-redirect/token-storage fixture; use with `--fixture eval/fixtures/stress-security-xss`.
- `stress-race-search.md` — stale async search response race; use with `--fixture eval/fixtures/stress-race-search`.
- `pilot-priority-filter.md`, `pilot-storage-warning.md`, `pilot-summary-refactor.md` — feature, seeded bugfix and refactor on the pilot task-board repo (use `--arms project --source /path/to/pilot`; warning task uses `eval/fixtures/pilot-storage-warning`).
- `nextjs-seo.md` — SEO metadata/robots/sitemap on an existing Next.js App Router repo (`--arms project --source ...`).
- `verify-setup-nextjs.md` — run `/verify-setup` on the Next.js App Router repo (no e2e/validate scripts) to generate/prove `.opencode/docs/verification.md`.
- `form-feedback.md` — fixed-scope React Hook Form + Zod feature task used for `core` vs `full` repeats and blind scoring.

The stress fixtures intentionally start with passing starter tests where possible so the defect is hidden until the prompt is investigated; `stress-perf-list` measures real browser timings.

More tasks (larger features, other seeded bugs) can live in `eval/tasks/`; `run.mjs` does not depend on a task's subject. `--fixture` overlays files from a fixture directory onto the starter (for both arms) before the initial commit.

## Arms

- `baseline` — copies `templates/react-vite/project` (no `.opencode/`, no `AGENTS.md`), renames `gitignore`, installs dependencies and creates an initial commit.
- `setup` — runs `ai-kit create --profile <profile>` (default `full`) with the current repo kit.
- `core` / `full` — shorthand for `setup:core` / `setup:full`; output directories are `core-r1`, `full-r1`, etc.
- `setup:<profile>` — explicit setup profile, e.g. `--arms setup:core`.
- `project` — clones an existing git repo with `--source <dir>`; use for real-project pilots, Next.js or seeded fixtures.

Both arms get the same starter files, dependencies, Node/pnpm, model and prompt. Example profile comparison:

```bash
node eval/run.mjs --task eval/tasks/quick-notes-vague.md \
  --arms full,core --runs 1 --out /path/to/eval-run
```

## Isolation

Each run gets a fake `HOME` whose `.local`, `.cache`, `.opencode` and Playwright browser cache are symlinked to the real machine for OpenCode auth/runtime, but whose `.agents/` and `XDG_CONFIG_HOME` are empty. This prevents global user skills (`~/.agents/skills/*`) and global plugins/MCP (for example the user's `superpowers` plugin and Pencil MCP) from leaking into either arm.

The model is invoked as:

```bash
opencode --standalone run --agent build --auto -m opencode-go/deepseek-v4.1-flash --format json "<task prompt>"
```

`opencode run` v2.5.1 sends the message as plain text and does not expand project slash commands. If a task starts with `/name ...` and the run project has `.opencode/commands/name.md`, the harness expands that command (strips frontmatter, substitutes `$ARGUMENTS`, writes `prompt.txt`, records `command` in `metrics.json`) before invoking the model. This matches typing the command in OpenCode; arms without the command file (for example `baseline`, or a project arm running an older kit) receive the raw prompt.

## Root metrics

- wall time, wall-clock steps and parent tokens (`input`, `output`, `reasoning`, `cache.read`) from JSONL `step_finish` events;
- tool call counts by tool, skills loaded via `skill` tool calls, `subagent` tool calls and `background_wait` jobs;
- validate/e2e exit codes, test files/count, coverage summary and bundle gzip sizes parsed from logs;
- changed/new files from `git diff <base>` plus untracked files, source and test LOC, and `any`/cast/suppression counts in `src/`.

## Notes and limitations

- Parent tokens come from JSONL `step_finish` events. The harness also queries the OpenCode SQLite `session_v2` table for the run's project directory and stores per-session tokens in `sessionTokens` / `sessions` (`sqlite3` must be available; otherwise `sessionError` is reported).
- Single-run scores are noisy. Use `--runs 2` (or more) and blind/human rubric scoring before drawing strong conclusions.
- The output directory contains full logs and projects; treat it as temporary unless you choose to keep it.
- `--resume` skips re-running arms whose `run.rc` already exists, to resume after interruption; delete the run directory to force a fresh run.
