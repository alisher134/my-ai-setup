import fs from 'node:fs';
import path from 'node:path';

const STYLING_MAP = [
  ['tailwindcss', 'Tailwind CSS'],
  ['sass', 'Sass'],
  ['styled-components', 'styled-components'],
  ['@emotion/react', 'Emotion'],
  ['@mui/material', 'MUI'],
  ['antd', 'Ant Design'],
  ['@chakra-ui/react', 'Chakra UI'],
  ['@mantine/core', 'Mantine'],
];

const LIBRARY_MAP = [
  ['@tanstack/react-query', 'TanStack Query'],
  ['zustand', 'Zustand'],
  ['@reduxjs/toolkit', 'Redux Toolkit'],
  ['react-hook-form', 'React Hook Form'],
  ['zod', 'Zod'],
  ['vitest', 'Vitest'],
  ['jest', 'Jest'],
  ['@testing-library/react', 'Testing Library'],
  ['msw', 'MSW'],
  ['@playwright/test', 'Playwright'],
  ['playwright', 'Playwright'],
  ['cypress', 'Cypress'],
  ['@storybook/react', 'Storybook'],
  ['storybook', 'Storybook'],
  ['react-router-dom', 'React Router'],
  ['react-router', 'React Router'],
];

const SCRIPT_ALIASES = {
  typecheck: ['typecheck', 'type-check', 'tsc', 'check-types'],
  lint: ['lint'],
  test: ['test'],
  build: ['build'],
  e2e: ['e2e', 'test:e2e', 'test-e2e', 'playwright', 'cypress'],
  dev: ['dev', 'start', 'serve'],
};

function isDir(p) {
  try {
    return fs.statSync(p).isDirectory();
  } catch {
    return false;
  }
}

function isFile(p) {
  try {
    return fs.statSync(p).isFile();
  } catch {
    return false;
  }
}

function readPackageJson(targetDir) {
  try {
    const raw = fs.readFileSync(path.join(targetDir, 'package.json'), 'utf8');
    const pkg = JSON.parse(raw);
    return pkg && typeof pkg === 'object' && !Array.isArray(pkg) ? pkg : null;
  } catch {
    return null;
  }
}

export function stripJsonComments(text) {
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

function readJsonFile(file) {
  try {
    return JSON.parse(stripJsonComments(fs.readFileSync(file, 'utf8')));
  } catch {
    return null;
  }
}

function isSolutionStyleTsconfig(dir) {
  const config = readJsonFile(path.join(dir, 'tsconfig.json'));
  if (!config || typeof config !== 'object' || Array.isArray(config)) return false;
  const hasReferences =
    Array.isArray(config.references) && config.references.length > 0;
  const hasOwnSources =
    (Array.isArray(config.files) && config.files.length > 0) ||
    (Array.isArray(config.include) && config.include.length > 0);
  return hasReferences && !hasOwnSources;
}

function detectPackageManager(targetDir, pkg) {
  const field = typeof pkg?.packageManager === 'string' ? pkg.packageManager : '';
  const name = field.split('@')[0];
  if (['pnpm', 'npm', 'yarn', 'bun'].includes(name)) return name;

  if (isFile(path.join(targetDir, 'pnpm-lock.yaml'))) return 'pnpm';
  if (isFile(path.join(targetDir, 'yarn.lock'))) return 'yarn';
  if (
    isFile(path.join(targetDir, 'bun.lockb')) ||
    isFile(path.join(targetDir, 'bun.lock'))
  ) {
    return 'bun';
  }
  if (isFile(path.join(targetDir, 'package-lock.json'))) return 'npm';
  return 'npm';
}

function collectKnown(deps, map) {
  const result = [];
  for (const [dep, label] of map) {
    if (Object.hasOwn(deps, dep) && !result.includes(label)) result.push(label);
  }
  return result;
}

export function detectProject(targetDir) {
  const dir = path.resolve(targetDir);
  const pkg = readPackageJson(dir);
  const deps = pkg
    ? { ...(pkg.dependencies ?? {}), ...(pkg.devDependencies ?? {}) }
    : {};

  const name =
    typeof pkg?.name === 'string' && pkg.name.trim()
      ? pkg.name.trim()
      : path.basename(dir);

  let framework = null;
  if (Object.hasOwn(deps, 'next')) {
    if (isDir(path.join(dir, 'app')) || isDir(path.join(dir, 'src/app'))) {
      framework = 'Next.js (App Router)';
    } else if (
      isDir(path.join(dir, 'pages')) ||
      isDir(path.join(dir, 'src/pages'))
    ) {
      framework = 'Next.js (Pages Router)';
    } else {
      framework = 'Next.js';
    }
  } else if (Object.hasOwn(deps, 'vite') && Object.hasOwn(deps, 'react')) {
    framework = 'Vite + React';
  } else if (Object.hasOwn(deps, 'react')) {
    framework = 'React';
  }

  const hasTsConfig = isFile(path.join(dir, 'tsconfig.json'));
  let language = null;
  if (Object.hasOwn(deps, 'typescript') || hasTsConfig) {
    language = 'TypeScript';
  } else if (pkg) {
    language = 'JavaScript';
  }

  const packageManager = detectPackageManager(dir, pkg);
  const scripts =
    pkg && pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};

  const commands = {};
  for (const [key, aliases] of Object.entries(SCRIPT_ALIASES)) {
    const script = aliases.find(
      (alias) =>
        typeof scripts[alias] === 'string' && scripts[alias].trim() !== '',
    );
    commands[key] = script ? `${packageManager} run ${script}` : null;
  }

  if (!commands.typecheck && language === 'TypeScript' && hasTsConfig) {
    // Solution-style tsconfig (references, no own files) checks nothing with
    // `tsc --noEmit`; building the referenced projects does the real check.
    commands.typecheck = isSolutionStyleTsconfig(dir)
      ? 'npx tsc -b'
      : 'npx tsc --noEmit';
  }

  return {
    name,
    framework,
    language,
    styling: collectKnown(deps, STYLING_MAP),
    libraries: collectKnown(deps, LIBRARY_MAP),
    packageManager,
    commands,
  };
}
