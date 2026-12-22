import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderAgentsMd } from '../lib/render.mjs';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const kitDir = path.join(repoRoot, 'kit');
const ocDir = path.join(kitDir, '.opencode');

const SKILLS = [
  'frontend-feature',
  'react-component',
  'bugfix',
  'code-review',
  'a11y-audit',
  'perf-audit',
  'design-to-code',
];
const COMMANDS = ['spec', 'review', 'fix', 'a11y', 'perf', 'pr', 'retro'];
const DOCS = [
  'architecture.md',
  'conventions.md',
  'design-system.md',
  'testing.md',
  'decisions/README.md',
  'checklists/definition-of-done.md',
  'checklists/frontend-review.md',
];

function readKit(rel) {
  return fs.readFileSync(path.join(kitDir, rel), 'utf8');
}

function frontmatter(text) {
  const match = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n/);
  assert.ok(match, 'missing YAML frontmatter');
  return match[1];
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

function listAllFiles(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...listAllFiles(full));
    else result.push(full);
  }
  return result;
}

test('every skill has valid frontmatter and a substantive body', () => {
  for (const id of SKILLS) {
    assert.match(id, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    const file = path.join(ocDir, 'skills', id, 'SKILL.md');
    assert.ok(fs.existsSync(file), `missing skill ${id}`);
    const text = fs.readFileSync(file, 'utf8');
    const fm = frontmatter(text);
    assert.match(fm, /^name:\s*.+$/m, `${id}: missing name`);
    assert.match(fm, /^description:\s*.+$/m, `${id}: missing description`);
    const body = text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
    assert.ok(body.length > 400, `${id}: body too short`);
  }
});

test('commands exist with descriptions and expected agent settings', () => {
  for (const name of COMMANDS) {
    const file = path.join(ocDir, 'commands', `${name}.md`);
    assert.ok(fs.existsSync(file), `missing command ${name}`);
    const text = fs.readFileSync(file, 'utf8');
    const fm = frontmatter(text);
    assert.match(fm, /^description:\s*.+$/m, `${name}: missing description`);
    assert.ok(text.length > 100, `${name}: prompt too short`);
  }

  const specFm = frontmatter(fs.readFileSync(path.join(ocDir, 'commands/spec.md'), 'utf8'));
  assert.match(specFm, /^agent:\s*plan$/m);

  const reviewFm = frontmatter(fs.readFileSync(path.join(ocDir, 'commands/review.md'), 'utf8'));
  assert.match(reviewFm, /^agent:\s*reviewer$/m);
  assert.match(reviewFm, /^subagent:\s*true$/m);
});

test('reviewer agent is a read-only subagent', () => {
  const text = fs.readFileSync(path.join(ocDir, 'agents/reviewer.md'), 'utf8');
  const fm = frontmatter(text);
  assert.match(fm, /^description:\s*.+$/m);
  assert.match(fm, /^mode:\s*subagent$/m);
  assert.match(fm, /action:\s*edit/);
  assert.match(fm, /resource:\s*["']\*["']/);
  assert.match(fm, /effect:\s*deny/);
  assert.match(text, /severity/i);
  assert.match(text, /file:line|file:line reference/i);
});

test('opencode.jsonc is valid, minimal and portable', () => {
  const raw = readKit('.opencode/opencode.jsonc');
  const parsed = JSON.parse(stripJsonc(raw));
  assert.deepEqual(parsed, { $schema: 'https://opencode.ai/config.json' });
  assert.equal(parsed.model, undefined);
  assert.equal(parsed.mcp, undefined);
  assert.equal(raw.includes('opencode-go/'), false);
  assert.equal(raw.includes('/Applications/'), false);
});

test('AGENTS.md template uses exactly the supported placeholders', () => {
  const template = readKit('AGENTS.md.template');
  const keys = [
    ...new Set([...template.matchAll(/\{\{([A-Z_]+)\}\}/g)].map((m) => m[1])),
  ].sort();
  assert.deepEqual(keys, [
    'COMMANDS',
    'FRAMEWORK',
    'LANGUAGE',
    'LIBRARIES',
    'MISSING_COMMANDS_NOTE',
    'PACKAGE_MANAGER',
    'PROJECT_NAME',
    'STYLING',
  ]);

  const out = renderAgentsMd(
    {
      name: 'x',
      framework: null,
      language: null,
      styling: [],
      libraries: [],
      packageManager: 'npm',
      commands: { typecheck: null, lint: null, test: null, build: null, e2e: null, dev: null },
    },
    template,
  );
  assert.equal(out.includes('{{'), false);
});

test('docs and checklists exist with expected content', () => {
  for (const rel of DOCS) {
    const text = readKit(`.opencode/docs/${rel}`);
    assert.ok(text.trim().length > 200, `${rel}: too short`);
  }
  assert.match(readKit('.opencode/docs/checklists/definition-of-done.md'), /Definition of Done/);
  assert.match(readKit('.opencode/docs/checklists/frontend-review.md'), /Frontend Review Checklist/);
});

test('kit is self-contained: no superpowers, provider pins or local paths', () => {
  for (const file of listAllFiles(kitDir)) {
    const text = fs.readFileSync(file, 'utf8');
    const rel = path.relative(kitDir, file);
    assert.equal(/superpowers/i.test(text), false, `${rel}: references superpowers`);
    assert.equal(text.includes('opencode-go/'), false, `${rel}: contains provider model pin`);
    assert.equal(text.includes('/Applications/'), false, `${rel}: contains local absolute path`);
    assert.equal(text.includes('/Users/'), false, `${rel}: contains local absolute path`);
  }
});
