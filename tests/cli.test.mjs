import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bin = path.join(repoRoot, 'bin/ai-kit.mjs');
const kitFile = path.join(repoRoot, 'kit/.opencode/opencode.jsonc');

function run(args) {
  return spawnSync(process.execPath, [bin, ...args], {
    encoding: 'utf8',
    cwd: repoRoot,
  });
}

function tmpDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('--help prints usage and exits 0', () => {
  const help = run(['--help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /init/);
  assert.match(help.stdout, /sync/);
  assert.match(help.stdout, /doctor/);

  const profiles = JSON.parse(fs.readFileSync(path.join(repoRoot, 'kit/profiles.json'), 'utf8'));
  const kitSkills = fs
    .readdirSync(path.join(repoRoot, 'kit/.opencode/skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory()).length;
  const kitCommands = fs
    .readdirSync(path.join(repoRoot, 'kit/.opencode/commands'))
    .filter((file) => file.endsWith('.md')).length;
  const coreSkills = kitSkills - profiles.core.excludeSkills.length;
  const coreCommands = kitCommands - profiles.core.excludeCommands.length;
  assert.match(
    help.stdout,
    new RegExp(`full\\s+\\(default\\) ${kitSkills} skills and ${kitCommands} commands`),
  );
  assert.match(
    help.stdout,
    new RegExp(`core\\s+${coreSkills} skills and ${coreCommands} commands`),
  );

  const noArgs = run([]);
  assert.equal(noArgs.status, 1);
  assert.match(noArgs.stderr, /Usage/i);
});

test('init installs into a new target directory', (t) => {
  const base = tmpDir(t, 'ai-kit-cli-');
  const target = path.join(base, 'new-app');

  const result = run(['init', target]);

  assert.equal(result.status, 0, result.stderr);
  assert.ok(fs.existsSync(path.join(target, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(target, '.opencode/agents/reviewer.md')));
  assert.ok(fs.existsSync(path.join(target, '.opencode/.ai-kit-manifest.json')));
  assert.match(result.stdout, /AGENTS\.md/);
  assert.match(result.stdout, /Summary: \d+ created/);
});

test('init exits 1 on conflicts and still installs the rest', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');
  fs.mkdirSync(path.join(target, '.opencode'), { recursive: true });
  fs.writeFileSync(path.join(target, '.opencode/opencode.jsonc'), '{"custom":true}\n');

  const result = run(['init', target]);
  const output = result.stdout + result.stderr;

  assert.equal(result.status, 1);
  assert.match(output, /\.opencode\/opencode\.jsonc/);
  assert.match(output, /conflict/i);
  assert.ok(fs.existsSync(path.join(target, '.opencode/agents/reviewer.md')));
  assert.equal(
    fs.readFileSync(path.join(target, '.opencode/opencode.jsonc'), 'utf8'),
    '{"custom":true}\n',
  );
});

test('sync on a directory without a manifest explains what to do', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');

  const result = run(['sync', target]);

  assert.equal(result.status, 1);
  assert.match(result.stderr + result.stdout, /manifest/i);
  assert.match(result.stderr + result.stdout, /init/i);
});

test('sync succeeds after init, and init --force overwrites kit files but not AGENTS.md', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');
  assert.equal(run(['init', target]).status, 0);

  const synced = run(['sync', target]);
  assert.equal(synced.status, 0, synced.stderr);
  assert.match(synced.stdout, /unchanged/);
  assert.match(synced.stdout, /Summary:/);

  fs.writeFileSync(path.join(target, 'AGENTS.md'), '# mine\n');
  fs.writeFileSync(path.join(target, '.opencode/opencode.jsonc'), '{"custom":true}\n');

  const forced = run(['init', '--force', target]);
  assert.equal(forced.status, 0, forced.stderr);
  assert.match(forced.stdout, /overwritten/);
  assert.match(forced.stdout, /AGENTS\.md/);
  assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), '# mine\n');
  assert.equal(
    fs.readFileSync(path.join(target, '.opencode/opencode.jsonc'), 'utf8'),
    fs.readFileSync(kitFile, 'utf8'),
  );
});

test('sync reports a locally modified file as a conflict, exits 1, and --force overwrites it', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');
  assert.equal(run(['init', target]).status, 0);

  const rel = '.opencode/commands/pr.md';
  const kitText = fs.readFileSync(path.join(repoRoot, 'kit', rel), 'utf8');
  fs.appendFileSync(path.join(target, rel), '\nlocal tweak\n');

  const conflicted = run(['sync', target]);
  const output = conflicted.stdout + conflicted.stderr;
  assert.equal(conflicted.status, 1);
  assert.match(output, /\.opencode\/commands\/pr\.md/);
  assert.match(output, /conflict/i);
  assert.ok(
    fs.readFileSync(path.join(target, rel), 'utf8').endsWith('\nlocal tweak\n'),
  );

  const forced = run(['sync', '--force', target]);
  assert.equal(forced.status, 0, forced.stderr);
  assert.match(forced.stdout, /overwritten/);
  assert.equal(fs.readFileSync(path.join(target, rel), 'utf8'), kitText);
});

test('rejects unknown options and extra positional arguments', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');

  const badOption = run(['init', target, '--nope']);
  assert.equal(badOption.status, 1);
  assert.match(badOption.stderr, /Unknown option: --nope/);
  assert.equal(fs.existsSync(path.join(target, 'AGENTS.md')), false);

  const extraArg = run(['init', target, 'extra']);
  assert.equal(extraArg.status, 1);
  assert.match(extraArg.stderr, /Usage/i);
  assert.equal(fs.existsSync(path.join(target, 'AGENTS.md')), false);
});

test('unknown command prints usage and exits 1', () => {
  const result = run(['nope']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Usage/i);
});

test('init supports --profile core and rejects unknown profiles', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');
  const result = run(['init', target, '--profile', 'core']);

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /profile: core/);
  assert.ok(fs.existsSync(path.join(target, '.opencode/skills/readability-first/SKILL.md')));
  assert.equal(fs.existsSync(path.join(target, '.opencode/skills/nextjs-app-router/SKILL.md')), false);
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(target, '.opencode/.ai-kit-manifest.json'), 'utf8')).profile,
    'core',
  );

  const badTarget = path.join(tmpDir(t, 'ai-kit-cli-'), 'bad');
  const bad = run(['init', badTarget, '--profile', 'bogus']);
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /Unknown profile "bogus"/);
  assert.equal(fs.existsSync(badTarget), false);
});

test('sync rejects --profile and supports --refresh-agents', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');
  assert.equal(run(['init', target]).status, 0);

  const profileOnSync = run(['sync', target, '--profile', 'core']);
  assert.equal(profileOnSync.status, 1);
  assert.match(profileOnSync.stderr, /only supported by init/i);

  const agentsPath = path.join(target, 'AGENTS.md');
  const original = fs.readFileSync(agentsPath, 'utf8');
  const brokenRules = original.replace(
    '- Read the relevant code and docs first; follow existing patterns and naming.\n',
    '',
  );
  assert.notEqual(brokenRules, original);
  fs.writeFileSync(agentsPath, `${brokenRules}\n## My notes\n\nKeep me.\n`);

  const refreshed = run(['sync', target, '--refresh-agents']);
  assert.equal(refreshed.status, 0, refreshed.stderr);
  assert.match(refreshed.stdout, /AGENTS\.md rules block/);
  const agents = fs.readFileSync(agentsPath, 'utf8');
  assert.match(agents, /- Read the relevant code and docs first; follow existing patterns and naming\./);
  assert.match(agents, /Keep me\./);
});

test('doctor reports health, supports --json/--strict and rejects unrelated flags', (t) => {
  const target = tmpDir(t, 'ai-kit-cli-');
  assert.equal(run(['init', target]).status, 0);

  const json = run(['doctor', target, '--json']);
  assert.equal(json.status, 0, json.stderr);
  const report = JSON.parse(json.stdout);
  assert.equal(report.ok, true);
  assert.ok(report.summary.warn > 0);
  assert.equal(
    report.checks.some((check) => check.id === 'project-map' && check.status === 'warn'),
    true,
  );

  const strict = run(['doctor', target, '--strict']);
  assert.equal(strict.status, 1);
  assert.match(strict.stdout, /Summary: \d+ ok, \d+ warnings, 0 failures/);

  const broken = tmpDir(t, 'ai-kit-cli-');
  const brokenResult = run(['doctor', broken]);
  assert.equal(brokenResult.status, 1);
  assert.match(brokenResult.stdout, /fail\s+manifest/);

  const withProfile = run(['doctor', target, '--profile', 'core']);
  assert.equal(withProfile.status, 1);
  assert.match(withProfile.stderr, /not supported by doctor/);

  const jsonOnInit = run(['init', target, '--json']);
  assert.equal(jsonOnInit.status, 1);
  assert.match(jsonOnInit.stderr, /only supported by doctor/);
});

test('create scaffolds a starter project and handles template/profile errors', (t) => {
  const base = tmpDir(t, 'ai-kit-cli-');
  const target = path.join(base, 'new-app');

  const created = run(['create', target]);
  assert.equal(created.status, 0, created.stderr);
  assert.match(created.stdout, /AI project created/);
  assert.match(created.stdout, /template: react-vite, profile: full/);
  assert.match(created.stdout, /Next steps:/);
  assert.ok(fs.existsSync(path.join(target, 'package.json')));
  assert.ok(fs.existsSync(path.join(target, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(target, '.opencode/opencode.jsonc')));
  assert.ok(fs.existsSync(path.join(target, 'src/app/entrypoint/main.tsx')));
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8')).name,
    'new-app',
  );

  const coreTarget = path.join(base, 'core-app');
  const core = run(['create', coreTarget, '--profile', 'core', '--template=react-vite']);
  assert.equal(core.status, 0, core.stderr);
  assert.match(core.stdout, /profile: core/);
  assert.equal(fs.existsSync(path.join(coreTarget, '.opencode/skills/nextjs-app-router')), false);

  const occupied = path.join(base, 'occupied');
  fs.mkdirSync(occupied);
  fs.writeFileSync(path.join(occupied, 'keep.txt'), 'keep');
  const nonEmpty = run(['create', occupied]);
  assert.equal(nonEmpty.status, 1);
  assert.match(nonEmpty.stderr, /not empty/i);

  const badTemplate = run(['create', path.join(base, 'bad-template'), '--template', 'nope']);
  assert.equal(badTemplate.status, 1);
  assert.match(badTemplate.stderr, /Unknown template "nope".*react-vite/i);

  const templateOnInit = run(['init', target, '--template', 'react-vite']);
  assert.equal(templateOnInit.status, 1);
  assert.match(templateOnInit.stderr, /--template is only supported by create/);
});
