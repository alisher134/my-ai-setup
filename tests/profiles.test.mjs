import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { refreshAgentsRules } from '../lib/agents.mjs';
import { initProject, syncProject } from '../lib/install.mjs';
import { MANIFEST_PATH } from '../lib/kit.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const realKit = path.join(repoRoot, 'kit');
const CORE_SKILLS = [
  'a11y-audit',
  'bugfix',
  'code-review',
  'frontend-feature',
  'frontend-security',
  'fsd-architecture',
  'perf-audit',
  'react-component',
  'readability-first',
  'refactoring',
  'state-and-data',
  'testing-strategy',
  'type-safety',
  'ui-verification',
];

function tmpDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function copyKit(t) {
  const dir = tmpDir(t, 'ai-kit-kit-');
  fs.cpSync(realKit, dir, { recursive: true });
  return dir;
}

function readManifest(targetDir) {
  return JSON.parse(fs.readFileSync(path.join(targetDir, MANIFEST_PATH), 'utf8'));
}

test('init --profile core installs only core skills and commands', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  const result = initProject({
    targetDir: target,
    kitDir: realKit,
    version: '0.5.0',
    profile: 'core',
  });

  assert.equal(result.profile, 'core');
  assert.deepEqual(result.conflicts, []);

  const manifest = readManifest(target);
  assert.equal(manifest.profile, 'core');
  assert.equal(manifest.kitVersion, '0.5.0');

  const skills = fs.readdirSync(path.join(target, '.opencode/skills')).sort();
  assert.deepEqual(skills, CORE_SKILLS);

  const commands = fs
    .readdirSync(path.join(target, '.opencode/commands'))
    .map((file) => file.replace(/\.md$/, ''))
    .sort();
  assert.equal(commands.length, 13);
  assert.equal(commands.includes('audit'), false);
  assert.equal(commands.includes('test'), true);
  assert.equal(commands.includes('verify'), true);
  assert.equal(commands.includes('verify-setup'), true);
  assert.equal(commands.includes('finish'), true);
  assert.equal(commands.includes('refactor'), true);

  assert.equal(
    Object.keys(manifest.files).some((rel) => rel.startsWith('.opencode/skills/nextjs-app-router/')),
    false,
  );
  assert.equal(Object.hasOwn(manifest.files, '.opencode/commands/audit.md'), false);
  assert.ok(fs.existsSync(path.join(target, 'AGENTS.md')));
  assert.match(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), /ai-kit:rules:start/);
});

test('sync keeps the project profile when the kit gains new files', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.5.0', profile: 'core' });

  const includedExtra = '.opencode/skills/testing-strategy/extra-note.md';
  const excludedExtra = '.opencode/skills/nextjs-app-router/extra-note.md';
  fs.writeFileSync(path.join(kit, includedExtra), 'included note\n');
  fs.writeFileSync(path.join(kit, excludedExtra), 'excluded note\n');
  fs.appendFileSync(path.join(kit, '.opencode/skills/testing-strategy/SKILL.md'), '\n<!-- update -->\n');

  const result = syncProject({ targetDir: target, kitDir: kit, version: '0.5.1' });

  assert.equal(result.profile, 'core');
  assert.deepEqual(result.conflicts, []);
  assert.ok(fs.existsSync(path.join(target, includedExtra)));
  assert.equal(fs.existsSync(path.join(target, excludedExtra)), false);

  const manifest = readManifest(target);
  assert.equal(manifest.profile, 'core');
  assert.equal(manifest.kitVersion, '0.5.1');
  assert.equal(Object.hasOwn(manifest.files, excludedExtra), false);
});

test('re-running init with --profile full expands a core install', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: realKit, version: '0.5.0', profile: 'core' });

  const result = initProject({
    targetDir: target,
    kitDir: realKit,
    version: '0.5.0',
    profile: 'full',
  });

  assert.equal(result.profile, 'full');
  assert.deepEqual(result.conflicts, []);
  assert.ok(fs.existsSync(path.join(target, '.opencode/skills/nextjs-app-router/SKILL.md')));
  assert.ok(fs.existsSync(path.join(target, '.opencode/commands/audit.md')));
  assert.equal(readManifest(target).profile, 'full');
});

test('invalid profiles are rejected before writing anything', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  assert.throws(
    () => initProject({ targetDir: target, kitDir: realKit, version: '0.5.0', profile: 'bogus' }),
    /Unknown profile "bogus".*Available profiles/i,
  );
  assert.equal(fs.existsSync(path.join(target, 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(target, '.opencode')), false);
});

test('sync uses full profile for legacy manifests without a profile field', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: realKit, version: '0.5.0' });

  const manifestFile = path.join(target, MANIFEST_PATH);
  const legacy = readManifest(target);
  delete legacy.profile;
  fs.writeFileSync(manifestFile, JSON.stringify(legacy, null, 2));

  const result = syncProject({ targetDir: target, kitDir: realKit, version: '0.5.0' });
  assert.equal(result.profile, 'full');
  assert.equal(readManifest(target).profile, 'full');
});

test('refreshAgentsRules updates only the marked rules block and preserves project edits', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.5.0' });

  const agentsPath = path.join(target, 'AGENTS.md');
  fs.appendFileSync(agentsPath, '\n## Project-specific note\n\nKeep this line.\n');

  const templatePath = path.join(kit, 'AGENTS.md.template');
  const template = fs.readFileSync(templatePath, 'utf8');
  fs.writeFileSync(
    templatePath,
    template.replace(
      '<!-- ai-kit:rules:end -->',
      '- New kit rule from the updated template.\n<!-- ai-kit:rules:end -->',
    ),
  );

  const first = refreshAgentsRules({ targetDir: target, kitDir: kit });
  assert.equal(first.updated, true);

  const agents = fs.readFileSync(agentsPath, 'utf8');
  assert.match(agents, /- New kit rule from the updated template\./);
  assert.match(agents, /Keep this line\./);
  assert.match(agents, /ai-kit:rules:start/);

  const second = refreshAgentsRules({ targetDir: target, kitDir: kit });
  assert.equal(second.updated, false);
});

test('refreshAgentsRules fails clearly when markers are missing', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.5.0' });

  const agentsPath = path.join(target, 'AGENTS.md');
  fs.writeFileSync(agentsPath, '# Custom AGENTS.md without markers\n');
  assert.throws(
    () => refreshAgentsRules({ targetDir: target, kitDir: kit }),
    /markers not found.*manually/i,
  );

  const templatePath = path.join(kit, 'AGENTS.md.template');
  fs.writeFileSync(templatePath, '# Template without markers\n');
  assert.throws(
    () => refreshAgentsRules({ targetDir: target, kitDir: kit }),
    /markers not found.*manually/i,
  );
});
