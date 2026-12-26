import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createProject } from '../lib/create.mjs';
import { diagnoseProject } from '../lib/doctor.mjs';
import { MANIFEST_PATH } from '../lib/kit.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const realKit = path.join(repoRoot, 'kit');
const realTemplates = path.join(repoRoot, 'templates');
const VERSION = '0.7.0';

function tmpDir(t, prefix) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

function stripJsonc(text) {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (inString) {
      out += ch;
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < text.length && !(text[i] === '*' && text[i + 1] === '/')) i++;
      i++;
      continue;
    }
    out += ch;
  }
  return out;
}

test('create scaffolds a runnable starter with prefilled AGENTS.md and docs', (t) => {
  const target = path.join(tmpDir(t, 'ai-kit-create-'), 'My App');
  const result = createProject({
    targetDir: target,
    kitDir: realKit,
    templatesDir: realTemplates,
    version: VERSION,
  });

  assert.equal(result.template, 'react-vite');
  assert.equal(result.profile, 'full');
  assert.equal(result.agents, 'created');
  assert.ok(result.starterFiles >= 15);
  assert.deepEqual(result.conflicts, []);

  const pkg = JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8'));
  assert.equal(pkg.name, 'my-app');
  assert.ok(pkg.scripts.validate);
  assert.ok(pkg.scripts.e2e);
  assert.ok(pkg.scripts['check:bundle']);
  assert.ok(pkg.scripts.format);
  assert.ok(pkg.scripts['format:check']);
  assert.ok(pkg.scripts.steiger);
  assert.ok(pkg.scripts['test:coverage']);
  assert.ok(pkg.scripts['hooks:install']);
  assert.equal(pkg.scripts.prepare, 'node scripts/install-hooks.mjs');
  assert.match(pkg.scripts.validate, /format:check/);
  assert.match(pkg.scripts.validate, /steiger/);
  assert.match(pkg.scripts.validate, /test:coverage/);
  assert.ok(pkg.devDependencies['@vitest/coverage-v8']);

  const viteConfig = fs.readFileSync(path.join(target, 'vite.config.ts'), 'utf8');
  assert.match(viteConfig, /provider: 'v8'/);
  assert.match(viteConfig, /thresholds:/);
  assert.match(viteConfig, /lines: 80/);
  assert.match(viteConfig, /branches: 75/);
  for (const alias of ['@app', '@pages', '@widgets', '@features', '@entities', '@shared', '@']) {
    assert.match(
      viteConfig,
      new RegExp(`(['"])${alias}\\1:\\s*srcPath\\(`),
      `missing Vite alias ${alias}`,
    );
  }

  const tsconfigApp = JSON.parse(
    stripJsonc(fs.readFileSync(path.join(target, 'tsconfig.app.json'), 'utf8')),
  );
  assert.deepEqual(tsconfigApp.compilerOptions.paths, {
    '@/*': ['./src/*'],
    '@app/*': ['./src/app/*'],
    '@pages/*': ['./src/pages/*'],
    '@widgets/*': ['./src/widgets/*'],
    '@features/*': ['./src/features/*'],
    '@entities/*': ['./src/entities/*'],
    '@shared/*': ['./src/shared/*'],
  });

  const mainEntry = fs.readFileSync(
    path.join(target, 'src/app/entrypoint/main.tsx'),
    'utf8',
  );
  assert.match(mainEntry, /from '@app\/routes\/App'/);
  assert.match(mainEntry, /import '@app\/styles\/index\.css'/);
  const appRoutes = fs.readFileSync(path.join(target, 'src/app/routes/App.tsx'), 'utf8');
  assert.match(appRoutes, /from '@pages\/home'/);

  const oxfmtConfig = JSON.parse(fs.readFileSync(path.join(target, '.oxfmtrc.json'), 'utf8'));
  assert.deepEqual(oxfmtConfig, {
    $schema: './node_modules/oxfmt/configuration_schema.json',
    printWidth: 100,
    singleQuote: true,
    semi: true,
    trailingComma: 'all',
    bracketSpacing: true,
    arrowParens: 'always',
    ignorePatterns: [
      '.opencode/**',
      'coverage',
      'dist',
      'playwright-report',
      'pnpm-lock.yaml',
      'test-results',
    ],
  });

  const steigerConfig = fs.readFileSync(path.join(target, 'steiger.config.ts'), 'utf8');
  assert.match(steigerConfig, /fsd\.configs\.recommended/);
  assert.match(steigerConfig, /src\/test/);
  assert.match(
    fs.readFileSync(path.join(target, 'tsconfig.node.json'), 'utf8'),
    /"steiger\.config\.ts"/,
  );

  const lefthook = fs.readFileSync(path.join(target, 'lefthook.yml'), 'utf8');
  assert.match(lefthook, /pre-commit:/);
  assert.match(lefthook, /commit-msg:/);
  assert.match(lefthook, /oxfmt --check --no-error-on-unmatched-pattern \{staged_files\}/);
  assert.match(lefthook, /exclude:/);
  assert.match(lefthook, /oxlint \{staged_files\}/);
  assert.match(lefthook, /commitlint --edit \{1\}/);

  assert.match(
    fs.readFileSync(path.join(target, 'commitlint.config.mjs'), 'utf8'),
    /@commitlint\/config-conventional/,
  );
  const installHooks = fs.readFileSync(path.join(target, 'scripts/install-hooks.mjs'), 'utf8');
  assert.match(installHooks, /git.*rev-parse/);
  assert.match(installHooks, /process\.env\.CI/);
  assert.match(installHooks, /lefthook.*install/);

  const pnpmWorkspace = fs.readFileSync(path.join(target, 'pnpm-workspace.yaml'), 'utf8');
  assert.match(pnpmWorkspace, /allowBuilds:\s*\n\s*lefthook: false/);
  assert.match(pnpmWorkspace, /'tsconfck>typescript:peer'/);
  assert.match(pnpmWorkspace, /'@steiger\/toolkit>vitest:peer'/);
  assert.match(pnpmWorkspace, /allowedDeprecatedVersions:\s*\n(\s*#.*\n)*\s*tsconfck: '\*'/);

  const agents = fs.readFileSync(path.join(target, 'AGENTS.md'), 'utf8');
  assert.match(agents, /ai-kit:rules:start/);
  assert.match(agents, /- \*\*Styling:\*\* CSS with custom properties/);
  assert.match(agents, /- `src\/app\/`/);
  assert.match(agents, /steiger\.config\.ts/);
  assert.match(agents, /lefthook\.yml/);
  assert.match(agents, /\.opencode\/docs\/patterns\.md/);
  assert.match(agents, /\.opencode\/docs\/lessons\.md/);
  assert.match(agents, /\.opencode\/docs\/verification\.md/);
  assert.match(agents, /\/verify-setup/);
  assert.match(agents, /smallest sufficient change/);
  assert.match(agents, /`refactoring` skill/);
  assert.match(agents, /\/refactor/);
  assert.match(agents, /Closing gate:/);
  assert.match(agents, /\/finish/);
  assert.match(agents, /\.opencode\/docs\/` are project-owned/);
  assert.equal(agents.includes('Replace this line with the real directory map'), false);
  assert.match(agents, /Libraries:.*MSW.*Playwright/);
  assert.match(agents, /`pnpm run test`/);
  assert.match(agents, /`pnpm run e2e`/);

  assert.equal(fs.existsSync(path.join(target, '.gitignore')), true);
  assert.equal(fs.existsSync(path.join(target, 'gitignore')), false);
  assert.match(fs.readFileSync(path.join(target, '.gitignore'), 'utf8'), /\.env/);
  assert.match(fs.readFileSync(path.join(target, '.gitignore'), 'utf8'), /coverage/);

  assert.ok(fs.existsSync(path.join(target, 'src/app/routes/App.test.tsx')));

  const starterPatterns = fs.readFileSync(path.join(target, '.opencode/docs/patterns.md'), 'utf8');
  assert.match(starterPatterns, /Minimum sufficient change/);
  assert.match(starterPatterns, /Persistence boundary/);
  assert.match(starterPatterns, /test:coverage/);
  const kitPatterns = fs.readFileSync(path.join(realKit, '.opencode/docs/patterns.md'), 'utf8');
  assert.notEqual(starterPatterns, kitPatterns);

  const starterLessons = fs.readFileSync(path.join(target, '.opencode/docs/lessons.md'), 'utf8');
  const kitLessons = fs.readFileSync(path.join(realKit, '.opencode/docs/lessons.md'), 'utf8');
  assert.match(starterLessons, /Lessons Learned/);
  assert.notEqual(starterLessons, kitLessons);

  const starterVerification = fs.readFileSync(
    path.join(target, '.opencode/docs/verification.md'),
    'utf8',
  );
  assert.match(starterVerification, /http:\/\/127\.0\.0\.1:4173/);
  assert.match(starterVerification, /pnpm run e2e/);
  assert.match(starterVerification, /Feature map/);
  assert.notEqual(
    starterVerification,
    fs.readFileSync(path.join(realKit, '.opencode/docs/verification.md'), 'utf8'),
  );

  const smokeSpec = fs.readFileSync(path.join(target, 'e2e/smoke.spec.ts'), 'utf8');
  assert.match(smokeSpec, /getByRole\('main'\)/);
  assert.equal(smokeSpec.includes("name: 'AI-ready React starter'"), false);

  const manifest = JSON.parse(fs.readFileSync(path.join(target, MANIFEST_PATH), 'utf8'));
  assert.equal(manifest.kitVersion, VERSION);
  assert.equal(manifest.profile, 'full');

  const architecture = fs.readFileSync(path.join(target, '.opencode/docs/architecture.md'), 'utf8');
  const kitArchitecture = fs.readFileSync(
    path.join(realKit, '.opencode/docs/architecture.md'),
    'utf8',
  );
  assert.notEqual(architecture, kitArchitecture);
  assert.match(architecture, /Vite \+ React \+ TypeScript starter/);

  const diagnosis = diagnoseProject({ targetDir: target, kitDir: realKit, version: VERSION });
  assert.equal(diagnosis.ok, true);
  assert.equal(diagnosis.summary.fail, 0);
  assert.equal(diagnosis.summary.warn, 1);
  assert.equal(diagnosis.checks.find((check) => check.id === 'git').status, 'warn');
  for (const id of ['agents', 'project-map', 'project-docs', 'scripts', 'strict-ts', 'ci', 'agent-security']) {
    assert.equal(diagnosis.checks.find((check) => check.id === id).status, 'ok', id);
  }
});

test('create accepts an existing empty directory', (t) => {
  const target = tmpDir(t, 'ai-kit-create-');
  const result = createProject({
    targetDir: target,
    kitDir: realKit,
    templatesDir: realTemplates,
    version: VERSION,
  });

  assert.equal(result.template, 'react-vite');
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(target, 'package.json'), 'utf8')).name,
    path.basename(target).toLowerCase(),
  );
  assert.ok(fs.existsSync(path.join(target, 'e2e/smoke.spec.ts')));
});

test('create refuses a non-empty directory and leaves it untouched', (t) => {
  const target = tmpDir(t, 'ai-kit-create-');
  fs.writeFileSync(path.join(target, 'keep.txt'), 'precious');

  assert.throws(
    () =>
      createProject({
        targetDir: target,
        kitDir: realKit,
        templatesDir: realTemplates,
        version: VERSION,
      }),
    /not empty/i,
  );
  assert.equal(fs.readFileSync(path.join(target, 'keep.txt'), 'utf8'), 'precious');
  assert.equal(fs.existsSync(path.join(target, 'package.json')), false);
});

test('create rejects unknown templates and invalid profiles before writing', (t) => {
  const base = tmpDir(t, 'ai-kit-create-');
  const unknownTemplateTarget = path.join(base, 'unknown-template');

  assert.throws(
    () =>
      createProject({
        targetDir: unknownTemplateTarget,
        kitDir: realKit,
        templatesDir: realTemplates,
        version: VERSION,
        template: 'nextjs',
      }),
    /Unknown template "nextjs".*react-vite/i,
  );
  assert.equal(fs.existsSync(unknownTemplateTarget), false);

  const invalidProfileTarget = path.join(base, 'invalid-profile');
  assert.throws(
    () =>
      createProject({
        targetDir: invalidProfileTarget,
        kitDir: realKit,
        templatesDir: realTemplates,
        version: VERSION,
        profile: 'bogus',
      }),
    /Unknown profile "bogus"/,
  );
  assert.equal(fs.existsSync(invalidProfileTarget), false);
});

test('create supports the core profile', (t) => {
  const target = path.join(tmpDir(t, 'ai-kit-create-'), 'core-app');
  const result = createProject({
    targetDir: target,
    kitDir: realKit,
    templatesDir: realTemplates,
    version: VERSION,
    profile: 'core',
  });

  assert.equal(result.profile, 'core');
  assert.ok(fs.existsSync(path.join(target, '.opencode/skills/readability-first/SKILL.md')));
  assert.equal(fs.existsSync(path.join(target, '.opencode/skills/nextjs-app-router/SKILL.md')), false);
  assert.equal(
    JSON.parse(fs.readFileSync(path.join(target, MANIFEST_PATH), 'utf8')).profile,
    'core',
  );
});
