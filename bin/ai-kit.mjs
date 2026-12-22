#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initProject, syncProject } from '../lib/install.mjs';

const USAGE = `Usage:
  ai-kit init <target-dir> [--force]   Install the AI kit into a project
  ai-kit sync <target-dir> [--force]   Update kit-managed files in a project
  ai-kit --help                        Show this help

AGENTS.md is created once at init and is never overwritten afterwards.
--force overwrites locally modified kit files under .opencode/.`;

function parseArgs(argv) {
  const flags = new Set();
  const positionals = [];
  for (const arg of argv) {
    if (arg === '--help' || arg === '-h') flags.add('help');
    else if (arg === '--force') flags.add('force');
    else if (arg.startsWith('-')) throw new Error(`Unknown option: ${arg}`);
    else positionals.push(arg);
  }
  return { flags, positionals };
}

function printResult(command, result) {
  const verb = command === 'init' ? 'initialized in' : 'synced in';
  console.log(`AI kit ${verb} ${result.targetDir}\n`);

  if (command === 'init') {
    const label = result.agents === 'created' ? 'created' : 'kept';
    const note =
      result.agents === 'created'
        ? ' (project-owned; edit freely)'
        : ' (already exists; not overwritten)';
    console.log(`  ${label.padEnd(11)} AGENTS.md${note}`);
  }

  const counts = { created: 0, updated: 0, unchanged: 0, overwritten: 0, conflict: 0 };
  for (const entry of result.entries) {
    counts[entry.status] += 1;
    console.log(`  ${entry.status.padEnd(11)} ${entry.path}`);
  }

  console.log(
    `\nSummary: ${counts.created} created, ${counts.updated} updated, ${counts.unchanged} unchanged, ${counts.overwritten} overwritten, ${counts.conflict} conflicts`,
  );

  if (result.conflicts.length > 0) {
    console.log('\nConflicts (left untouched; use --force to overwrite):');
    for (const rel of result.conflicts) console.log(`  ${rel}`);
  }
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

  const { flags, positionals } = parsed;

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
  if (!['init', 'sync'].includes(command)) {
    console.error(`Unknown command: ${command}\n\n${USAGE}`);
    process.exitCode = 1;
    return;
  }

  if (!target || rest.length > 0) {
    console.error(USAGE);
    process.exitCode = 1;
    return;
  }

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const version = JSON.parse(
    fs.readFileSync(path.join(rootDir, 'package.json'), 'utf8'),
  ).version;
  const kitDir = path.join(rootDir, 'kit');
  const force = flags.has('force');

  let result;
  try {
    result =
      command === 'init'
        ? initProject({ targetDir: target, kitDir, version, force })
        : syncProject({ targetDir: target, kitDir, version, force });
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
    return;
  }

  printResult(command, result);
  if (result.conflicts.length > 0) process.exitCode = 1;
}

main();
