import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { detectProject } from '../lib/detect.mjs';

function makeProject(t, files = {}, dirs = []) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-kit-detect-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  for (const d of dirs) fs.mkdirSync(path.join(dir, d), { recursive: true });
  for (const [rel, content] of Object.entries(files)) {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return dir;
}

const ALL_COMMANDS = ['typecheck', 'lint', 'test', 'build', 'e2e', 'dev'];

test('detects a Next.js + TypeScript + Tailwind project on pnpm', (t) => {
  const dir = makeProject(
    t,
    {
      'package.json': {
        name: 'acme-web',
        dependencies: {
          next: '16.0.0',
          react: '19.0.0',
          'react-dom': '19.0.0',
          tailwindcss: '4.0.0',
          '@tanstack/react-query': '5.0.0',
          zod: '3.0.0',
        },
        devDependencies: {
          typescript: '5.0.0',
          vitest: '3.0.0',
          '@testing-library/react': '16.0.0',
          '@playwright/test': '1.0.0',
        },
        scripts: {
          dev: 'next dev',
          build: 'next build',
          lint: 'eslint .',
          typecheck: 'tsc --noEmit',
          test: 'vitest run',
          'test:e2e': 'playwright test',
        },
      },
      'pnpm-lock.yaml': '',
      'tsconfig.json': '{}',
    },
    ['app'],
  );

  assert.deepEqual(detectProject(dir), {
    name: 'acme-web',
    framework: 'Next.js (App Router)',
    language: 'TypeScript',
    styling: ['Tailwind CSS'],
    libraries: ['TanStack Query', 'Zod', 'Vitest', 'Testing Library', 'Playwright'],
    packageManager: 'pnpm',
    commands: {
      typecheck: 'pnpm run typecheck',
      lint: 'pnpm run lint',
      test: 'pnpm run test',
      build: 'pnpm run build',
      e2e: 'pnpm run test:e2e',
      dev: 'pnpm run dev',
    },
  });
});

test('detects a Vite + React JavaScript project with npm and no lockfile', (t) => {
  const dir = makeProject(t, {
    'package.json': {
      name: 'vite-app',
      dependencies: { vite: '7.0.0', react: '19.0.0', 'react-dom': '19.0.0' },
      scripts: { dev: 'vite', build: 'vite build' },
    },
  });

  const profile = detectProject(dir);
  assert.equal(profile.framework, 'Vite + React');
  assert.equal(profile.language, 'JavaScript');
  assert.equal(profile.packageManager, 'npm');
  assert.deepEqual(profile.commands, {
    typecheck: null,
    lint: null,
    test: null,
    build: 'npm run build',
    e2e: null,
    dev: 'npm run dev',
  });
});

test('maps type-check alias and yarn lockfile', (t) => {
  const dir = makeProject(t, {
    'package.json': {
      name: 'yarn-app',
      devDependencies: { typescript: '5.0.0' },
      scripts: { 'type-check': 'tsc --noEmit' },
    },
    'yarn.lock': '',
    'tsconfig.json': '{}',
  });

  const profile = detectProject(dir);
  assert.equal(profile.packageManager, 'yarn');
  assert.equal(profile.commands.typecheck, 'yarn run type-check');
});

test('falls back to npx tsc --noEmit for TypeScript without a typecheck script', (t) => {
  const dir = makeProject(t, {
    'package.json': { name: 'bun-app', devDependencies: { typescript: '5.0.0' } },
    'bun.lockb': '',
    'tsconfig.json': '{}',
  });

  const profile = detectProject(dir);
  assert.equal(profile.packageManager, 'bun');
  assert.equal(profile.language, 'TypeScript');
  assert.equal(profile.commands.typecheck, 'npx tsc --noEmit');
});

test('uses tsc -b for solution-style tsconfig projects like the Vite template', (t) => {
  const dir = makeProject(t, {
    'package.json': {
      name: 'vite-ts-solution',
      dependencies: { vite: '8.0.0', react: '19.0.0', 'react-dom': '19.0.0' },
      devDependencies: { typescript: '7.0.0', oxlint: '1.0.0' },
      scripts: { dev: 'vite', build: 'tsc -b && vite build', lint: 'oxlint' },
    },
    'pnpm-lock.yaml': '',
    'tsconfig.json': `{
      // solution-style config used by the Vite React TS template
      "files": [],
      "references": [
        { "path": "./tsconfig.app.json" },
        { "path": "./tsconfig.node.json" }
      ]
    }`,
    'tsconfig.app.json': '{}',
  });

  const profile = detectProject(dir);
  assert.equal(profile.framework, 'Vite + React');
  assert.equal(profile.language, 'TypeScript');
  assert.equal(profile.commands.typecheck, 'npx tsc -b');
});

test('handles an empty directory without throwing', (t) => {
  const dir = makeProject(t);
  const profile = detectProject(dir);

  assert.equal(profile.name, path.basename(dir));
  assert.equal(profile.framework, null);
  assert.equal(profile.language, null);
  assert.deepEqual(profile.styling, []);
  assert.deepEqual(profile.libraries, []);
  assert.equal(profile.packageManager, 'npm');
  assert.deepEqual(profile.commands, Object.fromEntries(ALL_COMMANDS.map((k) => [k, null])));
});

test('handles malformed package.json without throwing', (t) => {
  const dir = makeProject(t, { 'package.json': '{{{ broken' });
  const profile = detectProject(dir);

  assert.equal(profile.name, path.basename(dir));
  assert.equal(profile.framework, null);
  assert.equal(profile.language, null);
  assert.deepEqual(profile.libraries, []);
  assert.equal(profile.packageManager, 'npm');
  assert.deepEqual(profile.commands, Object.fromEntries(ALL_COMMANDS.map((k) => [k, null])));
});

test('distinguishes Next.js Pages Router from unknown router', (t) => {
  const pkg = { name: 'pages-app', dependencies: { next: '16.0.0', react: '19.0.0' } };
  const pagesDir = makeProject(t, { 'package.json': pkg }, ['pages']);
  const plainDir = makeProject(t, { 'package.json': pkg });

  assert.equal(detectProject(pagesDir).framework, 'Next.js (Pages Router)');
  assert.equal(detectProject(plainDir).framework, 'Next.js');
});

test('packageManager field wins over lockfiles and tsc alias maps to typecheck', (t) => {
  const dir = makeProject(t, {
    'package.json': {
      name: 'pinned-pm',
      packageManager: 'pnpm@9.1.0',
      devDependencies: { typescript: '5.0.0' },
      scripts: { tsc: 'tsc --noEmit' },
    },
    'package-lock.json': '{}',
  });

  const profile = detectProject(dir);
  assert.equal(profile.packageManager, 'pnpm');
  assert.equal(profile.commands.typecheck, 'pnpm run tsc');
});
