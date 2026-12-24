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
  'readability-first',
  'refactoring',
  'fsd-architecture',
  'testing-strategy',
  'type-safety',
  'frontend-security',
  'state-and-data',
  'forms-validation',
  'error-handling-observability',
  'quality-gates',
  'codebase-audit',
  'design-system',
  'seo-and-i18n',
  'nextjs-app-router',
  'ui-verification',
];
const COMMANDS = [
  'spec',
  'review',
  'verify',
  'verify-setup',
  'finish',
  'fix',
  'refactor',
  'test',
  'security',
  'a11y',
  'perf',
  'pr',
  'retro',
  'audit',
];
const DOCS = [
  'architecture.md',
  'conventions.md',
  'design-system.md',
  'testing.md',
  'verification.md',
  'patterns.md',
  'lessons.md',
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

  const verifyFm = frontmatter(fs.readFileSync(path.join(ocDir, 'commands/verify.md'), 'utf8'));
  assert.match(verifyFm, /^agent:\s*verifier$/m);
  assert.match(verifyFm, /^subagent:\s*true$/m);
});

function listField(fm, field) {
  const lines = fm.split(/\r?\n/);
  const start = lines.findIndex((line) => line === `${field}:`);
  assert.notEqual(start, -1, `missing ${field}:`);
  const items = [];
  for (const line of lines.slice(start + 1)) {
    if (line.trim() === '') continue;
    if (!line.startsWith(' ')) break;
    if (line.startsWith('  - ')) {
      items.push({});
      const [key, ...rest] = line.slice(4).split(':');
      items.at(-1)[key.trim()] = rest.join(':').trim().replace(/^['"]|['"]$/g, '');
    } else if (line.startsWith('    ')) {
      const [key, ...rest] = line.trim().split(':');
      items.at(-1)[key.trim()] = rest.join(':').trim().replace(/^['"]|['"]$/g, '');
    } else {
      assert.fail(`unexpected ${field} indentation: ${JSON.stringify(line)}`);
    }
  }
  return items;
}

test('reviewer agent is a read-only subagent', () => {
  const text = fs.readFileSync(path.join(ocDir, 'agents/reviewer.md'), 'utf8');
  const fm = frontmatter(text);
  assert.match(fm, /^description:\s*.+$/m);
  assert.match(fm, /^mode:\s*subagent$/m);
  assert.deepEqual(listField(fm, 'permissions'), [
    { action: 'edit', resource: '*', effect: 'deny' },
  ]);
  assert.match(text, /severity/i);
  assert.match(text, /file:line|file:line reference/i);
});

test('verifier agent is a read-only acceptance subagent', () => {
  const text = fs.readFileSync(path.join(ocDir, 'agents/verifier.md'), 'utf8');
  const fm = frontmatter(text);
  assert.match(fm, /^description:\s*.+$/m);
  assert.match(fm, /^mode:\s*subagent$/m);
  assert.deepEqual(listField(fm, 'permissions'), [
    { action: 'edit', resource: '*', effect: 'deny' },
  ]);
  assert.match(text, /acceptance/i);
  assert.match(text, /PASS/);
  assert.match(text, /FAIL/);
  assert.match(text, /ui-verification/);
});

test('references between kit files resolve to existing skills, commands and docs', () => {
  const template = readKit('AGENTS.md.template');
  const commandFiles = fs
    .readdirSync(path.join(ocDir, 'commands'))
    .filter((file) => file.endsWith('.md'))
    .map((file) => file.replace(/\.md$/, ''))
    .sort();
  assert.deepEqual(commandFiles, [...COMMANDS].sort());

  const scanned = [
    'AGENTS.md.template',
    '.opencode/opencode.jsonc',
    '.opencode/agents/reviewer.md',
    '.opencode/agents/verifier.md',
    ...COMMANDS.map((name) => `.opencode/commands/${name}.md`),
    ...SKILLS.map((id) => `.opencode/skills/${id}/SKILL.md`),
    ...DOCS.map((rel) => `.opencode/docs/${rel}`),
  ];

  const referencedSkills = new Set();
  const referencedPaths = new Set();
  for (const rel of scanned) {
    const text = readKit(rel);
    for (const match of text.matchAll(/`([a-z0-9]+(?:-[a-z0-9]+)*)`\s+skill/g)) {
      referencedSkills.add(match[1]);
    }
    for (const match of text.matchAll(/`(\.opencode\/[A-Za-z0-9._/-]+)`/g)) {
      referencedPaths.add(match[1]);
    }
  }

  assert.ok(referencedSkills.size >= 4, 'expected commands to reference kit skills');
  for (const id of referencedSkills) {
    assert.ok(
      fs.existsSync(path.join(ocDir, 'skills', id, 'SKILL.md')),
      `missing referenced skill: ${id}`,
    );
  }

  assert.ok(referencedPaths.size >= 5, 'expected docs paths to be referenced');
  for (const rel of referencedPaths) {
    assert.ok(
      fs.existsSync(path.join(kitDir, rel.replace(/\/$/, ''))),
      `missing referenced path: ${rel}`,
    );
  }

  const listedCommands = [
    ...template.matchAll(/^- `\/([a-z0-9-]+)[^`]*`/gm),
  ].map((match) => match[1]);
  assert.deepEqual([...new Set(listedCommands)].sort(), [...COMMANDS].sort());
});

test('skill reference links resolve to existing files one level below the skill', () => {
  let totalReferences = 0;

  for (const id of SKILLS) {
    const skillDir = path.join(ocDir, 'skills', id);
    const text = fs.readFileSync(path.join(skillDir, 'SKILL.md'), 'utf8');
    const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]);

    for (const link of links.filter((value) => value.startsWith('references/'))) {
      assert.match(
        link,
        /^references\/[A-Za-z0-9._-]+$/,
        `${id}: reference must live directly under references/: ${link}`,
      );
      const file = path.join(skillDir, link);
      assert.ok(fs.existsSync(file), `${id}: missing reference file ${link}`);
      assert.ok(
        fs.statSync(file).size > 400,
        `${id}: reference file is too short: ${link}`,
      );
      totalReferences += 1;
    }
  }

  assert.ok(totalReferences >= 4, 'expected linked reference files in the kit');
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

test('kit workflow requires an independent reviewer after non-trivial changes', () => {
  assert.match(readKit('AGENTS.md.template'), /`reviewer` subagent/);
  for (const id of ['frontend-feature', 'bugfix', 'readability-first']) {
    assert.match(
      readKit(`.opencode/skills/${id}/SKILL.md`),
      /`reviewer` subagent/,
      `${id}: missing reviewer requirement`,
    );
  }
});

test('kit workflow requires UI verification and an independent verifier', () => {
  const template = readKit('AGENTS.md.template');
  assert.match(template, /`verifier` subagent/);
  assert.match(template, /`ui-verification` skill/);
  assert.match(template, /\/verify/);

  const feature = readKit('.opencode/skills/frontend-feature/SKILL.md');
  assert.match(feature, /`ui-verification` skill/);
  assert.match(feature, /`verifier` subagent/);

  const bugfix = readKit('.opencode/skills/bugfix/SKILL.md');
  assert.match(bugfix, /`ui-verification` skill/);
  assert.match(bugfix, /`verifier` subagent/);

  const dof = readKit('.opencode/docs/checklists/definition-of-done.md');
  assert.match(dof, /`verifier`/);
  assert.match(dof, /real browser/);

  const verifier = readKit('.opencode/skills/ui-verification/SKILL.md');
  assert.match(verifier, /axe/);
  assert.match(verifier, /keyboard/i);
  assert.match(verifier, /references\/browser-recipes\.md/);
});

test('kit documents reference patterns and minimal-change rules', () => {
  const patterns = readKit('.opencode/docs/patterns.md');
  assert.match(patterns, /Minimum sufficient change/);
  assert.match(patterns, /Validate at boundaries|Persistence boundary/);

  const template = readKit('AGENTS.md.template');
  assert.match(template, /\.opencode\/docs\/patterns\.md/);
  assert.match(template, /smallest sufficient change/);

  for (const id of ['frontend-feature', 'readability-first']) {
    assert.match(
      readKit(`.opencode/skills/${id}/SKILL.md`),
      /\.opencode\/docs\/patterns\.md/,
      `${id}: missing patterns reference`,
    );
  }
});

test('kit workflow requires safe refactoring with characterization tests', () => {
  const template = readKit('AGENTS.md.template');
  assert.match(template, /`refactoring` skill/);
  assert.match(template, /\/refactor/);

  const skill = readKit('.opencode/skills/refactoring/SKILL.md');
  assert.match(skill, /characterization/i);
  assert.match(skill, /preserve/i);
  assert.match(skill, /references\/characterization-tests\.md/);

  const command = readKit('.opencode/commands/refactor.md');
  assert.match(command, /`refactoring` skill/);

  assert.match(readKit('.opencode/skills/readability-first/SKILL.md'), /`refactoring` skill/);
  assert.match(readKit('.opencode/docs/checklists/definition-of-done.md'), /Refactors preserve behavior/);
});

test('kit ships a project verification recipe and prove-it command', () => {
  const template = readKit('AGENTS.md.template');
  assert.match(template, /\.opencode\/docs\/verification\.md/);
  assert.match(template, /\/verify-setup/);

  const setup = readKit('.opencode/commands/verify-setup.md');
  const fm = frontmatter(setup);
  assert.match(fm, /^description:\s*.+$/m);
  assert.match(setup, /\.opencode\/docs\/verification\.md/);
  for (const heading of ['Launch', 'Doctor', 'Drive', 'Evidence', 'Cleanup', 'Feature map']) {
    assert.match(setup, new RegExp(`\\b${heading}\\b`), `verify-setup: missing ${heading}`);
  }
  assert.match(setup, /project-owned/i);
  assert.match(setup, /3[–-]5/);
  assert.match(setup, /prove/i);
  assert.match(setup, /cleanup.*after|after.*cleanup/i);
  assert.match(setup, /never kill by process name/i);
  assert.match(setup, /portable/i);
  assert.match(setup, /absolute (user|machine)|machine paths/i);
  assert.match(setup, /`ui-verification` skill/);
  assert.match(setup, /do not change product behavior|not product features|without changing/i);

  const recipe = readKit('.opencode/docs/verification.md');
  assert.match(recipe, /\/verify-setup/);
  assert.match(recipe, /portable|machine paths|absolute user paths/i);
  for (const heading of ['Launch', 'Doctor', 'Drive', 'Evidence', 'Cleanup', 'Feature map']) {
    assert.match(recipe, new RegExp(`^## ${heading}`, 'm'), `verification.md: missing ${heading}`);
  }

  const verifier = readKit('.opencode/agents/verifier.md');
  assert.match(verifier, /\.opencode\/docs\/verification\.md/);
  const ui = readKit('.opencode/skills/ui-verification/SKILL.md');
  assert.match(ui, /\.opencode\/docs\/verification\.md/);
  const verifyCommand = readKit('.opencode/commands/verify.md');
  assert.match(verifyCommand, /\.opencode\/docs\/verification\.md/);
});

test('kit defines the risk-tier closing gate and project-owned docs', () => {
  const template = readKit('AGENTS.md.template');
  assert.match(template, /Closing gate:/);
  assert.match(template, /Tier 2 \(default\)/);
  assert.match(template, /\/finish/);
  assert.match(template, /\.opencode\/docs\/` are project-owned/i);

  const finish = readKit('.opencode/commands/finish.md');
  assert.match(finish, /Tier 2 \(default\)/);
  assert.match(finish, /Tier 1/);
  assert.match(finish, /reviewer/);
  assert.match(finish, /verifier/);

  assert.match(readKit('.opencode/skills/frontend-feature/SKILL.md'), /closing gate/i);
  assert.match(readKit('.opencode/skills/bugfix/SKILL.md'), /closing gate/i);
  assert.match(readKit('.opencode/skills/bugfix/SKILL.md'), /Tier 2/);
  assert.match(readKit('.opencode/skills/refactoring/SKILL.md'), /closing gate/i);
  assert.match(
    readKit('.opencode/docs/checklists/definition-of-done.md'),
    /Closing gate recorded/,
  );
});

test('kit protects untrusted context, records lessons and offers specialist review lanes', () => {
  const template = readKit('AGENTS.md.template');
  assert.match(template, /untrusted data/i);
  assert.match(template, /\.opencode\/docs\/lessons\.md/);

  const retro = readKit('.opencode/commands/retro.md');
  assert.match(retro, /lessons\.md/);

  for (const id of ['reviewer', 'verifier']) {
    assert.match(
      readKit(`.opencode/agents/${id}.md`),
      /untrusted input/i,
      `${id}: missing untrusted-input rule`,
    );
  }

  const review = readKit('.opencode/commands/review.md');
  assert.match(review, /a11y-audit/);
  assert.match(review, /frontend-security/);
  assert.match(review, /perf-audit/);

  const a11y = readKit('.opencode/skills/a11y-audit/SKILL.md');
  assert.match(a11y, /WCAG 2\.2/);
  assert.match(a11y, /Target Size/);
  assert.match(a11y, /Focus Appearance/);

  const ui = readKit('.opencode/skills/ui-verification/SKILL.md');
  assert.match(ui, /Core Web Vitals/i);
  assert.match(ui, /tablet/i);

  const perf = readKit('.opencode/skills/perf-audit/SKILL.md');
  assert.match(perf, /LCP/);
  assert.match(perf, /INP/);
  assert.match(perf, /CLS/);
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
