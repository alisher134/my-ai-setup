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

More tasks (larger features, other seeded bugs) can live in `eval/tasks/`; `run.mjs` does not depend on a task's subject. `--fixture` overlays files from a fixture directory onto the starter (for both arms) before the initial commit.

## Arms

- `baseline` — copies `templates/react-vite/project` (no `.opencode/`, no `AGENTS.md`), renames `gitignore`, installs dependencies and creates an initial commit.
- `setup` — runs `ai-kit create --profile <profile>` (default `full`) with the current repo kit.
- `core` / `full` — shorthand for `setup:core` / `setup:full`; output directories are `core-r1`, `full-r1`, etc.
- `setup:<profile>` — explicit setup profile, e.g. `--arms setup:core`.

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
