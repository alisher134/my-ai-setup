#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const templateDir = path.join(repoRoot, 'templates/react-vite/project');
const kitCli = path.join(repoRoot, 'bin/ai-kit.mjs');
const DEFAULT_MODEL = 'opencode-go/deepseek-v4.1-flash';

const USAGE = `Usage:
  node eval/run.mjs --task <task.md> --out <dir> [options]

Options:
  --arms baseline,setup      Arms to run: baseline, setup, core, full, project or setup:<profile> (default: baseline,setup)
  --source <dir>             Existing git repo for the "project" arm (cloned into the run dir)
  --runs <n>                 Runs per arm (default: 1)
  --profile full|core        Kit profile for the plain "setup" arm (default: full)
  --fixture <dir>            Overlay fixture files on the starter/repo before the initial commit
  --model <provider/model>   OpenCode model (default: ${DEFAULT_MODEL})
  --timeout-ms <n>           Per-agent timeout in ms (default: 7200000)
  --resume                   Skip the agent run when run.rc already exists
  --help                     Show this help

Each run creates <out>/<arm>-r<run>/ with the project, raw OpenCode JSONL,
logs, changes and metrics. A combined summary is written to <out>/summary.json.`;

function log(message) {
  process.stdout.write(`${message}\n`);
}

function parseArgs(argv) {
  const opts = {
    arms: ['baseline', 'setup'],
    runs: 1,
    profile: 'full',
    fixture: null,
    source: null,
    model: DEFAULT_MODEL,
    timeoutMs: 7_200_000,
    resume: false,
    task: null,
    out: null,
  };

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') {
      opts.help = true;
      continue;
    }
    if (arg === '--resume') {
      opts.resume = true;
      continue;
    }
    const takeValue = () => {
      const value = argv[index + 1];
      if (!value || value.startsWith('--')) {
        throw new Error(`Option ${arg} requires a value.`);
      }
      index += 1;
      return value;
    };
    if (arg === '--task') opts.task = path.resolve(takeValue());
    else if (arg === '--out') opts.out = path.resolve(takeValue());
    else if (arg === '--arms') opts.arms = takeValue().split(',').map((arm) => arm.trim()).filter(Boolean);
    else if (arg === '--runs') opts.runs = Number.parseInt(takeValue(), 10);
    else if (arg === '--profile') opts.profile = takeValue();
    else if (arg === '--fixture') opts.fixture = path.resolve(takeValue());
    else if (arg === '--source') opts.source = path.resolve(takeValue());
    else if (arg === '--model') opts.model = takeValue();
    else if (arg === '--timeout-ms') opts.timeoutMs = Number.parseInt(takeValue(), 10);
    else throw new Error(`Unknown option: ${arg}`);
  }

  if (opts.help) return opts;
  if (!opts.task) throw new Error('--task is required.');
  if (!fs.existsSync(opts.task)) throw new Error(`Task prompt not found: ${opts.task}`);
  if (opts.fixture && !fs.existsSync(opts.fixture)) {
    throw new Error(`Fixture directory not found: ${opts.fixture}`);
  }
  if (!Number.isInteger(opts.runs) || opts.runs < 1) throw new Error('--runs must be a positive integer.');
  if (!Number.isInteger(opts.timeoutMs) || opts.timeoutMs < 1000) {
    throw new Error('--timeout-ms must be a positive integer.');
  }
  const supportedArms = new Set(['baseline', 'setup', 'core', 'full', 'project']);
  for (const arm of opts.arms) {
    if (arm.startsWith('setup:')) {
      const profile = arm.slice('setup:'.length);
      if (!['core', 'full'].includes(profile)) {
        throw new Error(`Unknown setup profile in arm "${arm}". Available profiles: core, full.`);
      }
      continue;
    }
    if (!supportedArms.has(arm)) {
      throw new Error(
        `Unknown arm "${arm}". Available: baseline, setup, core, full, project, setup:<profile>.`,
      );
    }
  }
  if (opts.arms.includes('project')) {
    if (!opts.source) throw new Error('The "project" arm requires --source <git repo dir>.');
    if (!fs.existsSync(opts.source)) throw new Error(`Source repo not found: ${opts.source}`);
  }
  const armSpecs = opts.arms.map((arm) => {
    if (arm === 'baseline') return { name: 'baseline', kind: 'baseline', profile: null };
    if (arm === 'project') return { name: 'project', kind: 'project', profile: null };
    if (arm === 'setup') return { name: 'setup', kind: 'setup', profile: opts.profile };
    if (arm === 'core' || arm === 'full') return { name: arm, kind: 'setup', profile: arm };
    const profile = arm.slice('setup:'.length);
    return { name: `setup-${profile}`, kind: 'setup', profile };
  });
  return { ...opts, armSpecs };
  if (!opts.out) {
    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    opts.out = path.join(os.tmpdir(), `ai-kit-eval-${stamp}`);
  }
  return opts;
}

function runText(command, args, options = {}) {
  return spawnSync(command, args, {
    cwd: options.cwd,
    env: options.env ?? process.env,
    encoding: 'utf8',
    maxBuffer: 50 * 1024 * 1024,
  });
}

function runLogged(command, args, { cwd, env = process.env, logFile, timeout }) {
  const fd = fs.openSync(logFile, 'w');
  const started = Date.now();
  const result = spawnSync(command, args, {
    cwd,
    env,
    stdio: ['ignore', fd, fd],
    timeout,
  });
  fs.closeSync(fd);
  const elapsedMs = Date.now() - started;
  const status = result.status ?? (result.error?.code === 'ETIMEDOUT' ? 124 : 1);
  return { status, signal: result.signal, error: result.error?.message ?? null, elapsedMs };
}

function toPackageName(directoryName) {
  const normalized = directoryName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-_.]+|[-_.]+$/g, '');
  return normalized || 'frontend-app';
}

function fail(message, logFile) {
  if (logFile && fs.existsSync(logFile)) {
    const content = fs.readFileSync(logFile, 'utf8').trim().split('\n').slice(-15).join('\n');
    throw new Error(`${message}\n--- ${path.basename(logFile)} (tail) ---\n${content}`);
  }
  throw new Error(message);
}

function createBaselineProject(target) {
  fs.cpSync(templateDir, target, { recursive: true });
  const templateGitignore = path.join(target, 'gitignore');
  if (fs.existsSync(templateGitignore)) {
    fs.renameSync(templateGitignore, path.join(target, '.gitignore'));
  }
  const packagePath = path.join(target, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  pkg.name = toPackageName(path.basename(target));
  fs.writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);
}

function createSetupProject(target, profile) {
  const result = runText(process.execPath, [kitCli, 'create', target, '--profile', profile], {
    cwd: repoRoot,
  });
  if (result.status !== 0) {
    throw new Error(
      `ai-kit create failed (${result.status}): ${(result.stdout || '').slice(-500)} ${(result.stderr || '').slice(-500)}`,
    );
  }
}

function installDependencies(target, runDir) {
  const installLog = path.join(runDir, 'install.log');
  const install = runLogged('pnpm', ['install'], {
    cwd: target,
    env: process.env,
    logFile: installLog,
    timeout: 15 * 60_000,
  });
  if (install.status !== 0) fail(`pnpm install failed (${install.status})`, installLog);
  return install;
}

function commitAll(target, message, runDir, logName) {
  let result = runText('git', ['add', '-A'], { cwd: target });
  if (result.status !== 0) fail(`git add failed: ${result.stderr}`, null);
  const commitLog = path.join(runDir, logName);
  const commit = runLogged(
    'git',
    ['-c', 'user.name=Eval Runner', '-c', 'user.email=eval@example.invalid', 'commit', '-q', '-m', message],
    { cwd: target, env: process.env, logFile: commitLog, timeout: 120_000 },
  );
  if (commit.status !== 0) fail(`git commit failed (${commit.status})`, commitLog);
  return commit;
}

function headOf(target) {
  const result = runText('git', ['rev-parse', 'HEAD'], { cwd: target });
  if (result.status !== 0) throw new Error(`git rev-parse failed: ${result.stderr}`);
  return result.stdout.trim();
}

function prepareProject(target, arm, runDir, fixture, source) {
  if (fs.existsSync(target)) {
    throw new Error(`Project directory already exists: ${target}`);
  }
  fs.mkdirSync(path.dirname(target), { recursive: true });

  if (arm.kind === 'project') {
    const clone = runText('git', ['clone', '-q', '--local', source, target]);
    if (clone.status !== 0) throw new Error(`git clone failed: ${clone.stderr}`);
    runText('git', ['remote', 'remove', 'origin'], { cwd: target });

    if (fixture) {
      fs.cpSync(fixture, target, { recursive: true, force: true });
    }
    const install = installDependencies(target, runDir);
    if (fixture) {
      commitAll(target, 'chore: eval fixture', runDir, 'fixture-commit.log');
    }
    return { baseSha: headOf(target), install, commit: null };
  }

  if (arm.kind === 'baseline') createBaselineProject(target);
  else createSetupProject(target, arm.profile);

  if (fixture) {
    fs.cpSync(fixture, target, { recursive: true, force: true });
  }

  let result = runText('git', ['init', '-q', '-b', 'main'], { cwd: target });
  if (result.status !== 0) fail(`git init failed: ${result.stderr}`, null);

  const install = installDependencies(target, runDir);
  const commit = commitAll(target, 'chore: initial starter', runDir, 'init-commit.log');
  return { baseSha: headOf(target), install, commit };
}

function makeIsolatedEnv(runDir) {
  const realHome = process.env.HOME || os.homedir();
  const fakeHome = path.join(runDir, 'iso-home');
  fs.mkdirSync(path.join(fakeHome, '.config'), { recursive: true });

  for (const rel of ['.local', '.cache', '.opencode']) {
    const source = path.join(realHome, rel);
    if (fs.existsSync(source)) {
      fs.symlinkSync(source, path.join(fakeHome, rel), 'dir');
    }
  }

  const cachesDir = path.join(fakeHome, 'Library', 'Caches');
  fs.mkdirSync(cachesDir, { recursive: true });
  const playwrightSource = path.join(realHome, 'Library', 'Caches', 'ms-playwright');
  if (fs.existsSync(playwrightSource)) {
    fs.symlinkSync(playwrightSource, path.join(cachesDir, 'ms-playwright'), 'dir');
  }
  const pnpmSource = path.join(realHome, 'Library', 'pnpm');
  if (fs.existsSync(pnpmSource)) {
    fs.symlinkSync(pnpmSource, path.join(fakeHome, 'Library', 'pnpm'), 'dir');
  }

  fs.writeFileSync(
    path.join(fakeHome, '.gitconfig'),
    '[user]\n\tname = Eval Runner\n\temail = eval@example.invalid\n',
  );

  const env = { ...process.env, HOME: fakeHome, XDG_CONFIG_HOME: path.join(fakeHome, '.config') };
  delete env.XDG_DATA_HOME;
  delete env.XDG_STATE_HOME;
  delete env.XDG_CACHE_HOME;
  return { fakeHome, env };
}

function runAgent({ target, prompt, model, runDir, env, timeoutMs, resume }) {
  const jsonlPath = path.join(runDir, 'run.jsonl');
  const errPath = path.join(runDir, 'run.err');
  const rcPath = path.join(runDir, 'run.rc');
  const elapsedPath = path.join(runDir, 'run.elapsed_ms');

  if (resume && fs.existsSync(rcPath) && fs.existsSync(elapsedPath)) {
    return {
      skipped: true,
      rc: Number.parseInt(fs.readFileSync(rcPath, 'utf8'), 10),
      elapsedMs: Number.parseInt(fs.readFileSync(elapsedPath, 'utf8'), 10),
    };
  }

  const outFd = fs.openSync(jsonlPath, 'w');
  const errFd = fs.openSync(errPath, 'w');
  const started = Date.now();
  const result = spawnSync(
    'opencode',
    [
      '--standalone',
      'run',
      '--agent',
      'build',
      '--auto',
      '-m',
      model,
      '--format',
      'json',
      prompt,
    ],
    { cwd: target, env, stdio: ['ignore', outFd, errFd], timeout: timeoutMs },
  );
  const elapsedMs = Date.now() - started;
  fs.closeSync(outFd);
  fs.closeSync(errFd);

  const rc = result.status ?? (result.error?.code === 'ETIMEDOUT' ? 124 : 1);
  fs.writeFileSync(rcPath, String(rc));
  fs.writeFileSync(elapsedPath, String(elapsedMs));
  if (result.error) {
    fs.writeFileSync(path.join(runDir, 'run.spawn-error.txt'), `${result.error.message}\n`);
  }
  return { skipped: false, rc, elapsedMs };
}

function captureChanges(target, baseSha, runDir) {
  const entries = new Map();

  const diff = runText('git', ['diff', '--name-status', baseSha], { cwd: target });
  if (diff.status === 0) {
    for (const line of diff.stdout.trim().split('\n')) {
      if (!line) continue;
      const parts = line.split('\t');
      if (parts.length < 2) continue;
      const status = parts[0];
      const file = parts[parts.length - 1];
      entries.set(file, status);
    }
  }

  const status = runText('git', ['status', '--porcelain=v1', '-uall'], { cwd: target });
  if (status.status === 0) {
    for (const line of status.stdout.split('\n')) {
      if (!line) continue;
      const match = line.match(/^(.{2}) (.+)$/);
      if (!match) continue;
      const code = match[1];
      const file = match[2].replace(/ -> .*$/, '');
      if (code === '??') entries.set(file, '??');
      else if (!entries.has(file)) entries.set(file, code.trim() || 'M');
    }
  }

  const list = [...entries.entries()]
    .map(([file, status]) => ({ file, status }))
    .sort((a, b) => a.file.localeCompare(b.file));
  fs.writeFileSync(path.join(runDir, 'changes.json'), `${JSON.stringify(list, null, 2)}\n`);
  return list;
}

function walkSourceFiles(root) {
  const files = [];
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) files.push(full);
    }
  };
  walk(root);
  return files.sort();
}

function countLines(text) {
  if (!text) return 0;
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

function measureSource(target) {
  const files = walkSourceFiles(path.join(target, 'src'));
  let nonTestLoc = 0;
  let testLoc = 0;
  let testFiles = 0;
  let anyCount = 0;
  let castCount = 0;
  let suppressionCount = 0;

  for (const file of files) {
    const text = fs.readFileSync(file, 'utf8');
    const isTest = /\.test\.(ts|tsx)$/.test(path.basename(file));
    if (isTest) {
      testFiles += 1;
      testLoc += countLines(text);
    } else {
      nonTestLoc += countLines(text);
    }
    anyCount += (text.match(/:\s*any\b|\bas\s+any\b|<any>|\bany\s*\||\|\s*any\b/g) ?? [])
      .length;
    castCount += (text.match(/\sas\s+[A-Z]/g) ?? []).length;
    suppressionCount += (text.match(/@ts-(?:ignore|expect-error)/g) ?? []).length;
  }

  return {
    sourceFiles: files.length,
    nonTestLoc,
    testFiles,
    testLoc,
    anyCount,
    castCount,
    suppressionCount,
  };
}

function firstMatch(text, patterns) {
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1] ?? match[0];
  }
  return null;
}

function stripAnsi(text) {
  return text.replace(/\u001B\[[0-9;]*m/g, '');
}

function parseProjectLogs(runDir) {
  const read = (name) => {
    const file = path.join(runDir, name);
    return fs.existsSync(file) ? stripAnsi(fs.readFileSync(file, 'utf8')) : '';
  };
  const validate = read('validate.log');
  const e2e = read('e2e.log');

  return {
    validateRc: fs.existsSync(path.join(runDir, 'validate.rc'))
      ? Number.parseInt(read('validate.rc'), 10)
      : null,
    e2eRc: fs.existsSync(path.join(runDir, 'e2e.rc'))
      ? Number.parseInt(read('e2e.rc'), 10)
      : null,
    testFiles: firstMatch(validate, [/Test Files\s+(\d+) passed/]),
    tests: firstMatch(validate, [/Tests\s+(\d+) passed/]),
    coverageStatements: firstMatch(validate, [/Statements\s*:\s*([\d.]+)%/]),
    coverageBranches: firstMatch(validate, [/Branches\s*:\s*([\d.]+)%/]),
    coverageFunctions: firstMatch(validate, [/Functions\s*:\s*([\d.]+)%/]),
    coverageLines: firstMatch(validate, [/Lines\s*:\s*([\d.]+)%/]),
    bundleJsKb: firstMatch(validate, [/Bundle gzip: JS ([\d.]+) kB/]),
    bundleCssKb: firstMatch(validate, [/Bundle gzip: JS [\d.]+ kB \(budget [\d.]+ kB\), CSS ([\d.]+) kB/]),
    e2ePassed: (e2e.match(/\bpassed\b/g) ?? []).length > 0 && /passed/.test(e2e),
  };
}

function parseEvents(jsonlPath) {
  const stats = {
    steps: 0,
    stepTokens: [],
    tokens: { input: 0, output: 0, reasoning: 0, cacheRead: 0, total: 0 },
    tools: {},
    skillCalls: [],
    skills: [],
    subagents: [],
    backgroundWaits: [],
    errors: [],
    texts: [],
  };
  if (!fs.existsSync(jsonlPath)) return stats;

  for (const line of fs.readFileSync(jsonlPath, 'utf8').trim().split('\n')) {
    if (!line) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      continue;
    }
    if (event.type === 'step_finish') {
      stats.steps += 1;
      const tokens = event.part?.tokens ?? event.tokens ?? {};
      const stepInput = tokens.input ?? 0;
      stats.tokens.input += stepInput;
      stats.tokens.output += tokens.output ?? 0;
      stats.tokens.reasoning += tokens.reasoning ?? 0;
      stats.tokens.cacheRead += tokens.cache?.read ?? 0;
      stats.stepTokens.push({
        input: stepInput,
        output: tokens.output ?? 0,
        reasoning: tokens.reasoning ?? 0,
        cacheRead: tokens.cache?.read ?? 0,
      });
    } else if (event.type === 'tool_use') {
      const part = event.part ?? {};
      const tool = part.tool ?? part.name ?? 'unknown';
      stats.tools[tool] = (stats.tools[tool] ?? 0) + 1;
      const input = part.state?.input ?? part.input ?? {};
      if (tool === 'skill') {
        const id = input.id ?? input.name ?? 'unknown';
        stats.skillCalls.push(id);
        if (!stats.skills.includes(id)) stats.skills.push(id);
      } else if (tool === 'subagent') {
        stats.subagents.push({
          agent: input.agent ?? 'unknown',
          description: input.description ?? '',
        });
      }
    } else if (event.type === 'background_wait') {
      for (const job of event.jobs ?? []) {
        stats.backgroundWaits.push({ kind: job.kind ?? '', title: job.title ?? '' });
      }
    } else if (event.type === 'error') {
      stats.errors.push(event.error?.message ?? JSON.stringify(event.error));
    } else if (event.type === 'text' && event.part?.text) {
      stats.texts.push(event.part.text);
    }
  }

  stats.tokens.total = stats.tokens.input + stats.tokens.output + stats.tokens.reasoning;
  return stats;
}

function readSessionTokens(projectDir) {
  const dbPath = path.join(os.homedir(), '.local/share/opencode/opencode.db');
  if (!fs.existsSync(dbPath)) return { sessions: [], totals: null, error: 'opencode db not found' };
  const escaped = projectDir.replace(/'/g, "''");
  const sql = `SELECT id, parent_id AS parentId, agent, title, tokens_input AS input, tokens_output AS output, tokens_reasoning AS reasoning, tokens_cache_read AS cacheRead FROM session_v2 WHERE directory='${escaped}' ORDER BY time_created`;
  const result = spawnSync('sqlite3', ['-json', dbPath, sql], { encoding: 'utf8' });
  if (result.status !== 0) {
    return {
      sessions: [],
      totals: null,
      error: (result.stderr || result.error?.message || 'sqlite3 failed').trim(),
    };
  }
  let sessions;
  try {
    sessions = result.stdout.trim() ? JSON.parse(result.stdout) : [];
  } catch (error) {
    return { sessions: [], totals: null, error: `invalid sqlite JSON: ${error.message}` };
  }
  const totals = { input: 0, output: 0, reasoning: 0, cacheRead: 0, total: 0 };
  for (const session of sessions) {
    totals.input += session.input ?? 0;
    totals.output += session.output ?? 0;
    totals.reasoning += session.reasoning ?? 0;
    totals.cacheRead += session.cacheRead ?? 0;
  }
  totals.total = totals.input + totals.output + totals.reasoning;
  return { sessions, totals, error: null };
}

// `opencode run` sends the message as plain text in v2.5.1 (it does not expand
// project slash commands like the TUI does), so expand `.opencode/commands/<name>.md`
// here before invoking the agent. This mirrors what a developer gets by typing
// `/fix ...` in OpenCode.
function expandSlashCommand(target, prompt) {
  const match = prompt.match(/^\/([A-Za-z0-9_-]+)(?:\s+([\s\S]*))?$/);
  if (!match) return { prompt, command: null };
  const commandName = match[1];
  const commandPath = path.join(target, '.opencode', 'commands', `${commandName}.md`);
  if (!fs.existsSync(commandPath)) return { prompt, command: null };
  const raw = fs.readFileSync(commandPath, 'utf8');
  const body = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '').trim();
  const args = (match[2] ?? '').trim();
  const expanded = body.includes('$ARGUMENTS')
    ? body.replaceAll('$ARGUMENTS', args)
    : args
      ? `${body}\n\n${args}`
      : body;
  return { prompt: expanded, command: commandName };
}

function collectMetrics({ arm, run, taskPath, model, runDir, projectDir, baseSha, elapsedMs, rc, command = null }) {
  const events = parseEvents(path.join(runDir, 'run.jsonl'));
  const logs = parseProjectLogs(runDir);
  const source = measureSource(projectDir);
  const sessionData = readSessionTokens(projectDir);
  const changes = fs.existsSync(path.join(runDir, 'changes.json'))
    ? JSON.parse(fs.readFileSync(path.join(runDir, 'changes.json'), 'utf8'))
    : [];
  const newFiles = changes.filter((entry) => entry.status === '??' || entry.status === 'A');
  const modifiedFiles = changes.filter((entry) => !(entry.status === '??' || entry.status === 'A'));

  const manifestPath = path.join(projectDir, '.opencode/.ai-kit-manifest.json');
  const manifest = fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : null;

  const anomalyThreshold = 50000;
  const anomalousSteps = events.stepTokens.filter((step) => step.input > anomalyThreshold);
  const anomalyInput = anomalousSteps.reduce((total, step) => total + step.input, 0);
  const cacheAnomaly = {
    thresholdUncachedInput: anomalyThreshold,
    steps: anomalousSteps.length,
    uncachedInput: anomalyInput,
    parentTotalWithoutAnomaly: events.tokens.total - anomalyInput,
  };
  const metrics = {
    arm,
    run,
    task: path.basename(taskPath),
    model,
    command,
    kitVersion: manifest?.kitVersion ?? null,
    profile: manifest?.profile ?? null,
    elapsedSeconds: Number((elapsedMs / 1000).toFixed(1)),
    agentRc: rc,
    valid: logs.validateRc === 0,
    validateRc: logs.validateRc,
    e2eRc: logs.e2eRc,
    testFiles: logs.testFiles === null ? null : Number(logs.testFiles),
    tests: logs.tests === null ? null : Number(logs.tests),
    coverageStatements: logs.coverageStatements === null ? null : Number(logs.coverageStatements),
    coverageBranches: logs.coverageBranches === null ? null : Number(logs.coverageBranches),
    coverageFunctions: logs.coverageFunctions === null ? null : Number(logs.coverageFunctions),
    coverageLines: logs.coverageLines === null ? null : Number(logs.coverageLines),
    bundleJsKb: logs.bundleJsKb === null ? null : Number(logs.bundleJsKb),
    bundleCssKb: logs.bundleCssKb === null ? null : Number(logs.bundleCssKb),
    newFiles: newFiles.length,
    modifiedFiles: modifiedFiles.length,
    sourceFiles: source.sourceFiles,
    nonTestLoc: source.nonTestLoc,
    testLoc: source.testLoc,
    anyCount: source.anyCount,
    castCount: source.castCount,
    suppressionCount: source.suppressionCount,
    steps: events.steps,
    tokens: events.tokens,
    cacheAnomaly,
    tools: events.tools,
    toolCalls: Object.values(events.tools).reduce((total, count) => total + count, 0),
    skills: events.skills,
    skillCalls: events.skillCalls,
    subagents: events.subagents,
    backgroundWaits: events.backgroundWaits,
    errors: events.errors,
    sessions: sessionData.sessions,
    sessionTokens: sessionData.totals,
    sessionError: sessionData.error,
  };

  if (events.texts.length > 0) {
    fs.writeFileSync(path.join(runDir, 'final.txt'), `${events.texts.join('\n\n---\n\n')}\n`);
  }
  fs.writeFileSync(path.join(runDir, 'metrics.json'), `${JSON.stringify(metrics, null, 2)}\n`);
  return metrics;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    log(USAGE);
    return;
  }

  const prompt = fs.readFileSync(opts.task, 'utf8').trimEnd();
  fs.mkdirSync(opts.out, { recursive: true });
  const meta = {
    task: path.relative(repoRoot, opts.task),
    prompt,
    model: opts.model,
    profile: opts.profile,
    fixture: opts.fixture ? path.relative(repoRoot, opts.fixture) : null,
    source: opts.source ?? null,
    arms: opts.armSpecs.map((arm) => arm.name),
    armProfiles: Object.fromEntries(opts.armSpecs.map((arm) => [arm.name, arm.profile])),
    runs: opts.runs,
    startedAt: new Date().toISOString(),
    kitVersion: JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8')).version,
  };
  fs.writeFileSync(path.join(opts.out, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  fs.writeFileSync(path.join(opts.out, 'task.txt'), `${prompt}\n`);

  const allMetrics = [];
  for (const arm of opts.armSpecs) {
    for (let run = 1; run <= opts.runs; run += 1) {
      const runDir = path.join(opts.out, `${arm.name}-r${run}`);
      const projectDir = path.join(runDir, 'project');
      fs.mkdirSync(runDir, { recursive: true });

      log(`[${arm.name} r${run}] preparing project...`);
      let baseSha;
      if (opts.resume && fs.existsSync(projectDir)) {
        const rev = runText('git', ['rev-parse', 'HEAD'], { cwd: projectDir });
        const first = runText('git', ['rev-list', '--max-parents=0', 'HEAD'], { cwd: projectDir });
        baseSha = first.status === 0 ? first.stdout.trim().split('\n')[0] : rev.stdout.trim();
      } else {
        const prepared = prepareProject(projectDir, arm, runDir, opts.fixture, opts.source);
        baseSha = prepared.baseSha;
      }

      const expanded = expandSlashCommand(projectDir, prompt);
      if (expanded.command) {
        fs.writeFileSync(path.join(runDir, 'prompt.txt'), `${expanded.prompt}\n`);
      }

      const isolated = makeIsolatedEnv(runDir);
      const agent = runAgent({
        target: projectDir,
        prompt: expanded.prompt,
        model: opts.model,
        runDir,
        env: isolated.env,
        timeoutMs: opts.timeoutMs,
        resume: opts.resume,
      });
      log(
        `[${arm.name} r${run}] agent ${agent.skipped ? 'reused' : 'finished'} rc=${agent.rc} in ${(agent.elapsedMs / 1000).toFixed(1)}s${expanded.command ? ` command=/${expanded.command}` : ''}`,
      );

      const validate = runLogged('pnpm', ['run', 'validate'], {
        cwd: projectDir,
        env: process.env,
        logFile: path.join(runDir, 'validate.log'),
        timeout: 15 * 60_000,
      });
      fs.writeFileSync(path.join(runDir, 'validate.rc'), String(validate.status));

      const e2e = runLogged('pnpm', ['run', 'e2e'], {
        cwd: projectDir,
        env: process.env,
        logFile: path.join(runDir, 'e2e.log'),
        timeout: 15 * 60_000,
      });
      fs.writeFileSync(path.join(runDir, 'e2e.rc'), String(e2e.status));
      captureChanges(projectDir, baseSha, runDir);

      const metrics = collectMetrics({
        arm: arm.name,
        run,
        taskPath: opts.task,
        model: opts.model,
        runDir,
        projectDir,
        baseSha,
        elapsedMs: agent.elapsedMs,
        rc: agent.rc,
        command: expanded.command,
      });
      allMetrics.push(metrics);
      log(
        `[${arm.name} r${run}] validate=${metrics.valid} e2e=${metrics.e2eRc === 0} tests=${metrics.tests} files=${metrics.newFiles} tokens=${metrics.tokens.total} allSessions=${metrics.sessionTokens?.total ?? 'n/a'} skills=${metrics.skills.length} subagents=${metrics.subagents.length} cacheAnomalies=${metrics.cacheAnomaly.steps}`,
      );
    }
  }

  const summary = {
    meta: { ...meta, finishedAt: new Date().toISOString(), out: opts.out },
    runs: allMetrics,
  };
  fs.writeFileSync(path.join(opts.out, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
  log(`Summary written to ${path.join(opts.out, 'summary.json')}`);
}

try {
  main();
} catch (error) {
  console.error(`eval error: ${error.message}`);
  process.exitCode = 1;
}
