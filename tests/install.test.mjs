import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject, syncProject } from '../lib/install.mjs';
import { MANIFEST_PATH, hashContent, listKitFiles } from '../lib/kit.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const realKit = path.join(repoRoot, 'kit');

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

function statusOf(result, rel) {
  return result.entries.find((entry) => entry.path === rel)?.status;
}

test('fresh init installs the whole kit and writes the manifest', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  const result = initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  assert.equal(result.agents, 'created');
  assert.deepEqual(result.conflicts, []);

  const kitFiles = listKitFiles(realKit);
  const managedFiles = kitFiles.filter((rel) => !rel.startsWith('.opencode/docs/'));
  assert.ok(kitFiles.length > 10);
  assert.ok(kitFiles.includes('.opencode/opencode.jsonc'));
  assert.ok(kitFiles.includes('.opencode/agents/reviewer.md'));
  assert.equal(result.entries.length, kitFiles.length);

  for (const rel of kitFiles) {
    assert.equal(statusOf(result, rel), 'created', rel);
    assert.deepEqual(
      fs.readFileSync(path.join(target, rel)),
      fs.readFileSync(path.join(realKit, rel)),
      rel,
    );
  }

  const manifest = readManifest(target);
  assert.equal(manifest.kit, 'my-ai-setup');
  assert.equal(manifest.kitVersion, '0.1.0');
  assert.deepEqual(
    Object.keys(manifest.files).sort(),
    [...managedFiles].sort(),
  );
  for (const rel of managedFiles) {
    assert.equal(
      manifest.files[rel],
      hashContent(fs.readFileSync(path.join(realKit, rel))),
      rel,
    );
  }
  assert.equal(
    Object.keys(manifest.files).some((rel) => rel.startsWith('.opencode/docs/')),
    false,
  );

  assert.ok(fs.existsSync(path.join(target, 'AGENTS.md')));
  assert.equal(result.entries.some((e) => e.path === 'AGENTS.md'), false);
});

test('fresh init creates a missing target directory', (t) => {
  const base = tmpDir(t, 'ai-kit-target-');
  const target = path.join(base, 'nested', 'app');

  const result = initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  assert.equal(result.agents, 'created');
  assert.ok(fs.existsSync(path.join(target, 'AGENTS.md')));
  assert.ok(fs.existsSync(path.join(target, '.opencode/opencode.jsonc')));
  assert.deepEqual(result.conflicts, []);
});

test('init keeps an existing AGENTS.md untouched', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  fs.writeFileSync(path.join(target, 'AGENTS.md'), '# my custom rules\n');

  const result = initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  assert.equal(result.agents, 'kept');
  assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), '# my custom rules\n');
  assert.equal(statusOf(result, '.opencode/opencode.jsonc'), 'created');
});

test('init reports a conflict for an existing differing kit file and keeps it', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  fs.mkdirSync(path.join(target, '.opencode'), { recursive: true });
  fs.writeFileSync(path.join(target, '.opencode/opencode.jsonc'), '{"custom":true}\n');

  const result = initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  assert.deepEqual(result.conflicts, ['.opencode/opencode.jsonc']);
  assert.equal(statusOf(result, '.opencode/opencode.jsonc'), 'conflict');
  assert.equal(
    fs.readFileSync(path.join(target, '.opencode/opencode.jsonc'), 'utf8'),
    '{"custom":true}\n',
  );
  assert.equal(statusOf(result, '.opencode/agents/reviewer.md'), 'created');

  const manifest = readManifest(target);
  assert.equal(Object.hasOwn(manifest.files, '.opencode/opencode.jsonc'), false);
  assert.equal(Object.hasOwn(manifest.files, '.opencode/agents/reviewer.md'), true);
});

test('re-running init is idempotent', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });
  const agentsBefore = fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8');

  const second = initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  assert.equal(second.agents, 'kept');
  assert.deepEqual(second.conflicts, []);
  for (const entry of second.entries) {
    const expected = entry.path.startsWith('.opencode/docs/') ? 'kept' : 'unchanged';
    assert.equal(entry.status, expected, entry.path);
  }
  assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), agentsBefore);
});

test('init renders AGENTS.md from the detected project stack', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  fs.writeFileSync(
    path.join(target, 'package.json'),
    JSON.stringify({
      name: 'vite-demo',
      dependencies: { vite: '7.0.0', react: '19.0.0', 'react-dom': '19.0.0' },
      devDependencies: { typescript: '5.0.0' },
      scripts: { dev: 'vite', lint: 'eslint .', test: 'vitest run' },
    }),
  );
  fs.writeFileSync(path.join(target, 'pnpm-lock.yaml'), '');
  fs.writeFileSync(path.join(target, 'tsconfig.json'), '{}');

  initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });
  const agents = fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8');

  assert.match(agents, /vite-demo/);
  assert.match(agents, /Vite \+ React/);
  assert.ok(agents.includes('`pnpm run lint`'));
  assert.ok(agents.includes('`pnpm run dev`'));
  assert.ok(agents.includes('`npx tsc --noEmit`'));
  assert.equal(agents.includes('{{'), false);
});

test('sync updates a kit file that was not modified locally', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.1.0' });

  const rel = '.opencode/skills/bugfix/SKILL.md';
  const updated = `${fs.readFileSync(path.join(kit, rel), 'utf8')}\n<!-- updated -->\n`;
  fs.writeFileSync(path.join(kit, rel), updated);

  const result = syncProject({ targetDir: target, kitDir: kit, version: '0.2.0' });

  assert.deepEqual(result.conflicts, []);
  assert.equal(statusOf(result, rel), 'updated');
  assert.equal(fs.readFileSync(path.join(target, rel), 'utf8'), updated);
  const manifest = readManifest(target);
  assert.equal(manifest.files[rel], hashContent(updated));
  assert.equal(manifest.kitVersion, '0.2.0');
  assert.equal(
    result.entries.filter((e) => e.path !== rel).every((e) => e.status === 'unchanged'),
    true,
  );
});

test('sync reports locally modified files as conflicts and force overwrites them', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.1.0' });

  const rel = '.opencode/commands/pr.md';
  const originalHash = hashContent(fs.readFileSync(path.join(kit, rel)));
  const local = `${fs.readFileSync(path.join(target, rel), 'utf8')}\nlocal tweak\n`;
  fs.writeFileSync(path.join(target, rel), local);
  const kitUpdate = `${fs.readFileSync(path.join(kit, rel), 'utf8')}\nkit update\n`;
  fs.writeFileSync(path.join(kit, rel), kitUpdate);

  const conflicted = syncProject({ targetDir: target, kitDir: kit, version: '0.2.0' });
  assert.deepEqual(conflicted.conflicts, [rel]);
  assert.equal(statusOf(conflicted, rel), 'conflict');
  assert.equal(fs.readFileSync(path.join(target, rel), 'utf8'), local);
  assert.equal(readManifest(target).files[rel], originalHash);

  const forced = syncProject({ targetDir: target, kitDir: kit, version: '0.2.0', force: true });
  assert.deepEqual(forced.conflicts, []);
  assert.equal(statusOf(forced, rel), 'overwritten');
  assert.equal(fs.readFileSync(path.join(target, rel), 'utf8'), kitUpdate);
  assert.equal(readManifest(target).files[rel], hashContent(kitUpdate));
});

test('sync recreates a deleted kit file', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  const rel = '.opencode/agents/reviewer.md';
  fs.rmSync(path.join(target, rel));

  const result = syncProject({ targetDir: target, kitDir: realKit, version: '0.1.0' });

  assert.equal(statusOf(result, rel), 'created');
  assert.ok(fs.existsSync(path.join(target, rel)));
  assert.deepEqual(result.conflicts, []);
});

test('sync adds new kit files and forgets removed ones without deleting target files', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.1.0' });

  const addedRel = '.opencode/skills/extra/SKILL.md';
  fs.mkdirSync(path.join(kit, '.opencode/skills/extra'), { recursive: true });
  fs.writeFileSync(path.join(kit, addedRel), '---\nname: Extra\ndescription: Extra skill\n---\n\nBody.\n');
  const removedRel = '.opencode/skills/bugfix/SKILL.md';
  fs.rmSync(path.join(kit, removedRel));

  const result = syncProject({ targetDir: target, kitDir: kit, version: '0.2.0' });

  assert.equal(statusOf(result, addedRel), 'created');
  assert.ok(fs.existsSync(path.join(target, addedRel)));
  const manifest = readManifest(target);
  assert.equal(Object.hasOwn(manifest.files, addedRel), true);
  assert.equal(Object.hasOwn(manifest.files, removedRel), false);
  assert.ok(fs.existsSync(path.join(target, removedRel)));
  assert.deepEqual(result.conflicts, []);
});

test('sync and init reject a missing or corrupted manifest', (t) => {
  const empty = tmpDir(t, 'ai-kit-target-');
  assert.throws(
    () => syncProject({ targetDir: empty, kitDir: realKit, version: '0.1.0' }),
    /manifest/i,
  );

  const corrupt = tmpDir(t, 'ai-kit-target-');
  fs.mkdirSync(path.join(corrupt, '.opencode'), { recursive: true });
  fs.writeFileSync(path.join(corrupt, MANIFEST_PATH), '{ not json');

  assert.throws(
    () => syncProject({ targetDir: corrupt, kitDir: realKit, version: '0.1.0' }),
    /manifest/i,
  );
  assert.throws(
    () => initProject({ targetDir: corrupt, kitDir: realKit, version: '0.1.0' }),
    /manifest/i,
  );

  fs.writeFileSync(path.join(corrupt, MANIFEST_PATH), '[]');
  assert.throws(
    () => syncProject({ targetDir: corrupt, kitDir: realKit, version: '0.1.0' }),
    /manifest/i,
  );

  const badShapes = [
    { files: {} },
    { kit: 'other', kitVersion: '1', files: {} },
    { kit: 'my-ai-setup', files: {} },
    { kit: 'my-ai-setup', kitVersion: '1', files: { '.opencode/opencode.jsonc': 'not-a-hash' } },
    { kit: 'my-ai-setup', kitVersion: '1', files: { '.opencode/opencode.jsonc': 'a'.repeat(63) } },
  ];
  for (const bad of badShapes) {
    fs.writeFileSync(path.join(corrupt, MANIFEST_PATH), JSON.stringify(bad));
    assert.throws(
      () => syncProject({ targetDir: corrupt, kitDir: realKit, version: '0.1.0' }),
      /manifest/i,
      JSON.stringify(bad),
    );
  }
});

test('init renders AGENTS.md before writing kit files, so a broken template leaves no partial install', (t) => {
  const kit = copyKit(t);
  fs.writeFileSync(path.join(kit, 'AGENTS.md.template'), '# {{PROJECT_NAME}}\n{{BROKEN}}\n');
  const target = tmpDir(t, 'ai-kit-target-');

  assert.throws(
    () => initProject({ targetDir: target, kitDir: kit, version: '0.1.0' }),
    /BROKEN/,
  );
  assert.equal(fs.existsSync(path.join(target, 'AGENTS.md')), false);
  assert.equal(fs.existsSync(path.join(target, '.opencode')), false);
});

test('project-owned docs are never tracked by sync and never conflict', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: realKit, version: '0.5.0' });

  const docsRel = '.opencode/docs/testing.md';
  fs.writeFileSync(path.join(target, docsRel), '# Project testing notes\n');
  assert.equal(Object.hasOwn(readManifest(target).files, docsRel), false);

  const result = syncProject({ targetDir: target, kitDir: realKit, version: '0.5.0' });
  assert.deepEqual(result.conflicts, []);
  assert.equal(result.entries.some((entry) => entry.path === docsRel), false);
  assert.equal(
    fs.readFileSync(path.join(target, docsRel), 'utf8'),
    '# Project testing notes\n',
  );

  fs.rmSync(path.join(target, '.opencode/docs/conventions.md'));
  const reinit = initProject({ targetDir: target, kitDir: realKit, version: '0.5.0' });
  assert.equal(statusOf(reinit, docsRel), 'kept');
  assert.equal(statusOf(reinit, '.opencode/docs/conventions.md'), 'created');
  assert.equal(
    fs.readFileSync(path.join(target, docsRel), 'utf8'),
    '# Project testing notes\n',
  );
  assert.equal(Object.hasOwn(readManifest(target).files, docsRel), false);
});

test('project verification recipe is project-owned and survives sync', (t) => {
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: realKit, version: '0.5.0', profile: 'core' });

  const rel = '.opencode/docs/verification.md';
  assert.ok(fs.existsSync(path.join(target, rel)));
  assert.equal(Object.hasOwn(readManifest(target).files, rel), false);

  const custom = '# Project verification recipe\n\npnpm run custom-drive\n';
  fs.writeFileSync(path.join(target, rel), custom);
  const result = syncProject({ targetDir: target, kitDir: realKit, version: '0.5.1' });
  assert.deepEqual(result.conflicts, []);
  assert.equal(result.entries.some((entry) => entry.path === rel), false);
  assert.equal(fs.readFileSync(path.join(target, rel), 'utf8'), custom);
});

test('sync never overwrites the project-owned AGENTS.md', (t) => {
  const kit = copyKit(t);
  const target = tmpDir(t, 'ai-kit-target-');
  initProject({ targetDir: target, kitDir: kit, version: '0.1.0' });

  fs.writeFileSync(path.join(target, 'AGENTS.md'), '# local rules\n');
  fs.appendFileSync(path.join(kit, 'AGENTS.md.template'), '\n<!-- template change -->\n');

  const result = syncProject({ targetDir: target, kitDir: kit, version: '0.2.0' });

  assert.equal(fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8'), '# local rules\n');
  assert.equal(result.entries.some((e) => e.path === 'AGENTS.md'), false);
  assert.deepEqual(result.conflicts, []);
});
