#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { refreshAgentsRules } from '../lib/agents.mjs';
import { createProject } from '../lib/create.mjs';
import { diagnoseProject } from '../lib/doctor.mjs';
import { initProject, syncProject } from '../lib/install.mjs';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function profileCounts(profileName) {
  const profiles = JSON.parse(fs.readFileSync(path.join(rootDir, 'kit/profiles.json'), 'utf8'));
  const profile = profiles[profileName] ?? {};
  const excludedSkills = new Set(profile.excludeSkills ?? []);
  const excludedCommands = new Set(profile.excludeCommands ?? []);
  const skills = fs
    .readdirSync(path.join(rootDir, 'kit/.opencode/skills'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && !excludedSkills.has(entry.name)).length;
  const commands = fs
    .readdirSync(path.join(rootDir, 'kit/.opencode/commands'))
    .filter((file) => file.endsWith('.md') && !excludedCommands.has(file.replace(/\.md$/, ''))).length;
  return { skills, commands };
}

const coreCounts = profileCounts('core');
const fullCounts = profileCounts('full');

const USAGE = `Usage:
  ai-kit create <target-dir> [--template react-vite] [--profile full|core]   Scaffold a new project with the kit
  ai-kit init <target-dir> [--profile full|core] [--force]                    Install the AI kit into an existing project
  ai-kit sync <target-dir> [--force] [--refresh-agents]                       Update kit-managed files in a project
  ai-kit doctor <target-dir> [--json] [--strict]                              Check project health against the kit
  ai-kit --help                                                               Show this help

Profiles:
  full  (default) ${fullCounts.skills} skills and ${fullCounts.commands} commands
  core  ${coreCounts.skills} skills and ${coreCounts.commands} commands for projects with a smaller catalog

Templates:
  react-vite  Vite + React + TypeScript strict, FSD layers, Vitest/RTL/MSW,
              Playwright + axe, bundle budget, CI, prefilled AGENTS.md and docs

AGENTS.md is created once at init and is never overwritten by sync.
--refresh-agents updates only the kit rules block in AGENTS.md between the
ai-kit markers, preserving project-specific edits outside the block.
--force overwrites locally modified kit files under .opencode/.
doctor warnings do not fail; --strict exits 1 on warnings too; --json prints
a machine-readable report.`;

function parseArgs(argv) {
  const flags = new Set();
  const positionals = [];
  let profile;
  let template;

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--help' || arg === '-h') flags.add('help');
    else if (arg === '--force') flags.add('force');
    else if (arg === '--refresh-agents') flags.add('refresh-agents');
    else if (arg === '--json') flags.add('json');
    else if (arg === '--strict') flags.add('strict');
    else if (arg === '--profile') {
      const value = argv[index + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Option --profile requires a value.');
      }
      profile = value;
      index += 1;
    } else if (arg.startsWith('--profile=')) {
      const value = arg.slice('--profile='.length);
      if (!value) throw new Error('Option --profile requires a value.');
      profile = value;
    } else if (arg === '--template') {
      const value = argv[index + 1];
      if (!value || value.startsWith('-')) {
        throw new Error('Option --template requires a value.');
      }
      template = value;
      index += 1;
    } else if (arg.startsWith('--template=')) {
      const value = arg.slice('--template='.length);
      if (!value) throw new Error('Option --template requires a value.');
      template = value;
    } else if (arg.startsWith('-')) {
      throw new Error(`Unknown option: ${arg}`);
    } else {
      positionals.push(arg);
    }
  }

  return { flags, positionals, profile, template };
}

function printResult(command, result) {
  const verb = command === 'init' ? 'initialized in' : 'synced in';
  console.log(`AI kit ${verb} ${result.targetDir} (profile: ${result.profile})\n`);

  if (command === 'init') {
    const label = result.agents === 'created' ? 'created' : 'kept';
    const note =
      result.agents === 'created'
        ? ' (project-owned; edit freely)'
        : ' (already exists; not overwritten)';
    console.log(`  ${label.padEnd(11)} AGENTS.md${note}`);
  }

  const counts = { created: 0, updated: 0, unchanged: 0, overwritten: 0, kept: 0, conflict: 0 };
  for (const entry of result.entries) {
    counts[entry.status] += 1;
    console.log(`  ${entry.status.padEnd(11)} ${entry.path}`);
  }

  console.log(
    `\nSummary: ${counts.created} created, ${counts.updated} updated, ${counts.unchanged} unchanged, ${counts.overwritten} overwritten, ${counts.kept} kept, ${counts.conflict} conflicts`,
  );

  if (result.conflicts.length > 0) {
    console.log('\nConflicts (left untouched; use --force to overwrite):');
    for (const rel of result.conflicts) console.log(`  ${rel}`);
  }
}

function printCreateResult(result) {
  const counts = { created: 0, updated: 0, unchanged: 0, overwritten: 0, kept: 0, conflict: 0 };
  for (const entry of result.entries) counts[entry.status] += 1;

  console.log(
    `AI project created in ${result.targetDir} (template: ${result.template}, profile: ${result.profile})\n`,
  );
  console.log(`  starter files: ${result.starterFiles} copied`);
  console.log(`  AGENTS.md: created (starter stack and Project map prefilled)`);
  console.log(
    `  kit files: ${counts.created} created, ${counts.updated} updated, ${counts.unchanged} unchanged, ${counts.conflict} conflicts`,
  );
  console.log(`\nNext steps:\n  cd ${result.targetDir}\n  pnpm install\n  pnpm exec playwright install chromium\n  pnpm run validate\n  pnpm run e2e`);
}

function printDoctorResult(result) {
  console.log(`AI kit doctor — ${result.targetDir}\n`);
  for (const check of result.checks) {
    console.log(`  ${check.status.padEnd(4)}  ${check.id.padEnd(13)} ${check.message}`);
    for (const detail of check.details ?? []) {
      console.log(`          - ${detail}`);
    }
  }
  console.log(
    `\nSummary: ${result.summary.ok} ok, ${result.summary.warn} warnings, ${result.summary.fail} failures`,
  );
}

function main() {
  let parsed;
  try {
    parsed = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  const { flags, positionals, profile, template } = parsed;

  if (flags.has('help')) {
    console.log(USAGE);
    return;
  }

  if (positionals.length === 0) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const [command, target, ...rest] = positionals;
  if (!['create', 'init', 'sync', 'doctor'].includes(command)) {
    console.error(`Unknown command: ${command}\n\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  if (!target || rest.length > 0) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  if (command !== 'create' && template !== undefined) {
    console.error('Error: --template is only supported by create.');
    process.exitCode = 1;
    return;
  }

  if (command === 'sync' && profile !== undefined) {
    console.error(
      'Error: --profile is only supported by init and create. Use "ai-kit init <target> --profile <name>" or "ai-kit create <target> --profile <name>".',
    );
    process.exitCode = 1;
    return;
  }

  if (command === 'init' && flags.has('refresh-agents')) {
    console.error('Error: --refresh-agents is only supported by sync.');
    process.exitCode = 1;
    return;
  }

  if (
    command === 'create' &&
    (flags.has('force') || flags.has('refresh-agents'))
  ) {
    console.error('Error: --force and --refresh-agents are not supported by create.');
    process.exitCode = 1;
    return;
  }

  if (
    command === 'doctor' &&
    (profile !== undefined || flags.has('force') || flags.has('refresh-agents'))
  ) {
    console.error('Error: --profile, --force and --refresh-agents are not supported by doctor.');
    process.exitCode = 1;
    return;
  }

  if (
    command !== 'doctor' &&
    (flags.has('json') || flags.has('strict'))
  ) {
    console.error('Error: --json and --strict are only supported by doctor.');
    process.exitCode = 1;
    return;
  }

  const version = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'),
  ).version;
  const kitDir = path.join(rootDir, 'kit');
  const force = flags.has('force');

  if (command === 'create') {
    let result;
    try {
      result = createProject({
        targetDir: target,
        kitDir,
        templatesDir: path.join(rootDir, 'templates'),
        version,
        profile,
        template,
      });
    } catch (error) {
      console.error(`Error: ${error.message}`);
      process.exitCode = 1;
      return;
    }

    printCreateResult(result);
    return;
  }

  if (command === 'doctor') {
    let result;
    try {
      result = diagnoseProject({ targetDir: target, kitDir, version });
    } catch (error) {
      console.error(`Error: ${error.message}`);
      process.exitCode = 1;
      return;
    }

    if (flags.has('json')) {
      console.log(JSON.stringify(result, null, 2));
    } else {
      printDoctorResult(result);
    }

    if (!result.ok || (flags.has('strict') && result.summary.warn > 0)) {
      process.exitCode = 1;
    }
    return;
  }

  let result;
  try {
    result =
      command === 'init'
        ? initProject({ targetDir: target, kitDir, version, force, profile })
        : syncProject({ targetDir: target, kitDir, version, force });
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  printResult(command, result);
  if (result.conflicts.length > 0) process.exitCode = 1;

  if (command === 'sync' && flags.has('refresh-agents')) {
    try {
      const refreshed = refreshAgentsRules({
        targetDir: result.targetDir,
        kitDir,
      });
      const status = refreshed.updated ? 'updated' : 'unchanged';
      console.log(`\n  ${status.padEnd(11)} AGENTS.md rules block`);
    } catch (error) {
      console.error(`Error: ${error.message}`);
      process.exitCode = 1;
    }
  }
}

main();
