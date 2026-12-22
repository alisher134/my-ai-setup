import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAgentsMd } from '../lib/render.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const template = fs.readFileSync(
  path.join(repoRoot, 'kit/AGENTS.md.template'),
  'utf8',
);

const fullProfile = {
  name: 'acme-web',
  framework: 'Next.js (App Router)',
  language: 'TypeScript',
  styling: ['Tailwind CSS', 'Sass'],
  libraries: ['TanStack Query', 'Zod', 'Vitest'],
  packageManager: 'pnpm',
  commands: {
    typecheck: 'pnpm run typecheck',
    lint: 'pnpm run lint',
    test: 'pnpm run test',
    build: 'pnpm run build',
    e2e: 'pnpm run test:e2e',
    dev: 'pnpm run dev',
  },
};

test('renders full profile into the real template', () => {
  const out = renderAgentsMd(fullProfile, template);

  assert.match(out, /acme-web/);
  assert.match(out, /Next\.js \(App Router\)/);
  assert.match(out, /TypeScript/);
  assert.match(out, /Tailwind CSS, Sass/);
  assert.match(out, /TanStack Query, Zod, Vitest/);
  assert.match(out, /pnpm/);
  assert.ok(out.includes('- **Typecheck:** `pnpm run typecheck`'));
  assert.ok(out.includes('- **Lint:** `pnpm run lint`'));
  assert.ok(out.includes('- **Test:** `pnpm run test`'));
  assert.ok(out.includes('- **Build:** `pnpm run build`'));
  assert.ok(out.includes('- **E2E:** `pnpm run test:e2e`'));
  assert.ok(out.includes('- **Dev server:** `pnpm run dev`'));
  assert.equal(out.includes('{{'), false);
  assert.equal(out.includes('Not configured:'), false);
  assert.ok(out.endsWith('\n'));
});

test('renders empty profile with friendly fallbacks', () => {
  const emptyProfile = {
    name: 'blank-app',
    framework: null,
    language: null,
    styling: [],
    libraries: [],
    packageManager: 'npm',
    commands: { typecheck: null, lint: null, test: null, build: null, e2e: null, dev: null },
  };
  const out = renderAgentsMd(emptyProfile, template);

  assert.ok(out.includes('blank-app'));
  assert.ok(out.includes('Not detected — update this line'));
  assert.ok(out.includes('None detected'));
  assert.ok(out.includes('_No verification scripts detected yet.'));
  assert.ok(out.includes('Not configured: typecheck, lint, test, build.'));
  assert.equal(out.includes('{{'), false);
});

test('lists only configured commands and reports missing core gates', () => {
  const profile = {
    ...fullProfile,
    commands: { typecheck: null, lint: null, test: 'pnpm run test', build: null, e2e: null, dev: null },
  };
  const out = renderAgentsMd(profile, template);

  assert.ok(out.includes('- **Test:** `pnpm run test`'));
  assert.equal(out.includes('- **Typecheck:**'), false);
  assert.equal(out.includes('- **Dev server:**'), false);
  assert.ok(out.includes('Not configured: typecheck, lint, build.'));
});

test('throws on unknown placeholders', () => {
  assert.throws(
    () => renderAgentsMd(fullProfile, '# {{PROJECT_NAME}}\n{{NOPE}}\n'),
    /NOPE/,
  );
});

test('replaces placeholders in a custom mini template', () => {
  const out = renderAgentsMd(fullProfile, '# {{PROJECT_NAME}}\n{{COMMANDS}}\n');
  assert.equal(out, '# acme-web\n- **Typecheck:** `pnpm run typecheck`\n- **Lint:** `pnpm run lint`\n- **Test:** `pnpm run test`\n- **Build:** `pnpm run build`\n- **E2E:** `pnpm run test:e2e`\n- **Dev server:** `pnpm run dev`\n');
});
