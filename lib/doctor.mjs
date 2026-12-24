import fs from 'node:fs';
import path from 'node:path';
import { extractAgentsRulesBlock } from './agents.mjs';
import { stripJsonComments } from './detect.mjs';
import { readManifest } from './install.mjs';
import { hashContent, listKitFiles, MANIFEST_PATH } from './kit.mjs';
import { DEFAULT_PROFILE, isExcludedByProfile, resolveProfile } from './profiles.mjs';
import { formatSecurityFinding, scanProjectSecurity } from './security-scan.mjs';

const FILLED_DOCS = [
  'architecture.md',
  'conventions.md',
  'design-system.md',
  'testing.md',
  'verification.md',
];
const REQUIRED_SCRIPTS = ['typecheck', 'lint', 'test', 'build'];
const CI_FILES = [
  '.gitlab-ci.yml',
  'bitbucket-pipelines.yml',
  'azure-pipelines.yml',
  '.circleci/config.yml',
];

function addCheck(checks, id, status, message, details = []) {
  checks.push({
    id,
    status,
    message,
    ...(details.length > 0 ? { details } : {}),
  });
}

function finish(targetDir, checks) {
  const summary = { ok: 0, warn: 0, fail: 0 };
  for (const check of checks) summary[check.status] += 1;
  return { targetDir, ok: summary.fail === 0, summary, checks };
}

function readJsonc(file) {
  try {
    return JSON.parse(stripJsonComments(fs.readFileSync(file, 'utf8')));
  } catch {
    return null;
  }
}

function findCiFiles(dir) {
  const found = [];
  const workflowsDir = path.join(dir, '.github/workflows');

  if (fs.existsSync(workflowsDir) && fs.statSync(workflowsDir).isDirectory()) {
    for (const file of fs.readdirSync(workflowsDir).sort()) {
      if (/\.ya?ml$/.test(file)) found.push(`.github/workflows/${file}`);
    }
  }

  for (const rel of CI_FILES) {
    if (fs.existsSync(path.join(dir, rel))) found.push(rel);
  }

  return found;
}

function inspectTsconfigs(dir) {
  const rootFile = path.join(dir, 'tsconfig.json');
  if (!fs.existsSync(rootFile)) return null;

  const root = readJsonc(rootFile);
  if (!root || typeof root !== 'object') return { files: [], invalid: true };

  const references = Array.isArray(root.references)
    ? root.references
        .map((reference) => reference?.path)
        .filter((value) => typeof value === 'string')
    : [];
  const hasOwnSources =
    (Array.isArray(root.files) && root.files.length > 0) ||
    (Array.isArray(root.include) && root.include.length > 0);

  if (references.length > 0 && !hasOwnSources) {
    return {
      files: references.map((reference) => {
        const resolved = path.resolve(
          dir,
          reference.endsWith('.json') ? reference : `${reference}.json`,
        );
        const config = fs.existsSync(resolved) ? readJsonc(resolved) : null;
        return {
          rel: path.relative(dir, resolved),
          exists: Boolean(config),
          strict: config?.compilerOptions?.strict === true,
        };
      }),
    };
  }

  return {
    files: [
      {
        rel: 'tsconfig.json',
        exists: true,
        strict: root.compilerOptions?.strict === true,
      },
    ],
  };
}

export function diagnoseProject({ targetDir, kitDir, version = '0.0.0' }) {
  const dir = path.resolve(targetDir);
  const checks = [];

  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) {
    addCheck(checks, 'project', 'fail', `Project directory not found: ${dir}`);
    return finish(dir, checks);
  }
  addCheck(checks, 'project', 'ok', `Project directory exists: ${dir}`);

  // Manifest, version and profile
  let manifest = null;
  try {
    manifest = readManifest(dir);
  } catch (error) {
    addCheck(checks, 'manifest', 'fail', error.message);
  }
  if (manifest === null && !checks.some((check) => check.id === 'manifest')) {
    addCheck(
      checks,
      'manifest',
      'fail',
      `No AI kit manifest at ${MANIFEST_PATH}. Run "ai-kit init ${dir}".`,
    );
  }

  let profile = null;
  if (manifest) {
    addCheck(
      checks,
      'manifest',
      'ok',
      `AI kit manifest found (profile: ${manifest.profile ?? DEFAULT_PROFILE}, kitVersion: ${manifest.kitVersion}).`,
    );

    if (manifest.kitVersion === version) {
      addCheck(checks, 'kit-version', 'ok', `Kit version is up to date (${version}).`);
    } else {
      addCheck(
        checks,
        'kit-version',
        'warn',
        `Installed kit ${manifest.kitVersion} differs from available ${version} — run "ai-kit sync ${dir}".`,
      );
    }

    const profileName = manifest.profile ?? DEFAULT_PROFILE;
    try {
      profile = resolveProfile(kitDir, profileName);
      addCheck(checks, 'profile', 'ok', `Install profile "${profileName}" is valid.`);
    } catch (error) {
      addCheck(checks, 'profile', 'fail', error.message);
    }

    if (profile) {
      const managedFiles = listKitFiles(kitDir).filter(
        (rel) => !isExcludedByProfile(rel, profile) && !rel.startsWith('.opencode/docs/'),
      );
      const missing = [];
      const modified = [];

      for (const rel of managedFiles) {
        const dest = path.join(dir, rel);
        if (!fs.existsSync(dest)) {
          missing.push(rel);
          continue;
        }
        const currentHash = hashContent(fs.readFileSync(dest));
        if (!Object.hasOwn(manifest.files, rel) || manifest.files[rel] !== currentHash) {
          modified.push(rel);
        }
      }

      if (missing.length > 0) {
        addCheck(
          checks,
          'kit-files',
          'fail',
          `Missing ${missing.length} managed kit file(s) — run "ai-kit sync ${dir}".`,
          missing.slice(0, 5),
        );
      } else if (modified.length > 0) {
        addCheck(
          checks,
          'kit-files',
          'warn',
          `${modified.length} kit file(s) differ from the manifest baseline (local edits or drift); sync will report conflicts.`,
          modified.slice(0, 5),
        );
      } else {
        addCheck(
          checks,
          'kit-files',
          'ok',
          `All ${managedFiles.length} managed kit files match the manifest.`,
        );
      }
    }
  }

  // AGENTS.md and project map
  const agentsPath = path.join(dir, 'AGENTS.md');
  if (!fs.existsSync(agentsPath)) {
    addCheck(checks, 'agents', 'fail', 'AGENTS.md not found. Run "ai-kit init" or create it.');
  } else {
    const agentsText = fs.readFileSync(agentsPath, 'utf8');
    const templateText = fs.readFileSync(path.join(kitDir, 'AGENTS.md.template'), 'utf8');
    let rulesBlock = null;

    try {
      rulesBlock = extractAgentsRulesBlock(agentsText, 'AGENTS.md').block;
    } catch (error) {
      addCheck(checks, 'agents', 'warn', error.message);
    }

    if (rulesBlock !== null) {
      const templateBlock = extractAgentsRulesBlock(
        templateText,
        'kit/AGENTS.md.template',
      ).block;
      if (rulesBlock === templateBlock) {
        addCheck(
          checks,
          'agents',
          'ok',
          'AGENTS.md rules block matches the kit template.',
        );
      } else {
        addCheck(
          checks,
          'agents',
          'warn',
          `AGENTS.md rules block differs from the kit template — run "ai-kit sync ${dir} --refresh-agents".`,
        );
      }
    }

    if (
      /Replace this line with the real directory map|Describe key directories and what each one is responsible for/.test(
        agentsText,
      )
    ) {
      addCheck(
        checks,
        'project-map',
        'warn',
        'AGENTS.md Project map is still a placeholder — describe the real directories.',
      );
    } else {
      addCheck(checks, 'project-map', 'ok', 'AGENTS.md Project map is filled in.');
    }
  }

  // Project docs
  const docsDir = path.join(dir, '.opencode/docs');
  const templateDocsDir = path.join(kitDir, '.opencode/docs');
  const missingDocs = [];
  const unfilledDocs = [];

  for (const rel of FILLED_DOCS) {
    const targetFile = path.join(docsDir, rel);
    if (!fs.existsSync(targetFile)) {
      missingDocs.push(rel);
      continue;
    }
    const templateFile = path.join(templateDocsDir, rel);
    if (
      fs.existsSync(templateFile) &&
      fs.readFileSync(targetFile, 'utf8') === fs.readFileSync(templateFile, 'utf8')
    ) {
      unfilledDocs.push(rel);
    }
  }

  if (missingDocs.length > 0) {
    addCheck(
      checks,
      'project-docs',
      'warn',
      `Missing project docs: ${missingDocs.join(', ')}. Run "ai-kit init ${dir}" to add templates.`,
    );
  } else if (unfilledDocs.length > 0) {
    addCheck(
      checks,
      'project-docs',
      'warn',
      `Project docs are still kit templates: ${unfilledDocs.join(', ')}. Fill in architecture, conventions, design system, testing and verification (or run /verify-setup).`,
    );
  } else {
    addCheck(
      checks,
      'project-docs',
      'ok',
      'Project docs are filled in (architecture, conventions, design system, testing, verification).',
    );
  }

  // Agent context security (AGENTS.md + .opencode): secrets, prompt injection, dangerous shell patterns, local paths
  const securityFindings = scanProjectSecurity(dir);
  const securityFailures = securityFindings.filter((finding) => finding.severity === 'fail');
  const securityWarnings = securityFindings.filter((finding) => finding.severity === 'warn');
  const securityDetails = [...securityFailures, ...securityWarnings]
    .slice(0, 5)
    .map(formatSecurityFinding);

  if (securityFailures.length > 0) {
    addCheck(
      checks,
      'agent-security',
      'fail',
      `Agent security scan found ${securityFailures.length} secret-like match(es) and ${securityWarnings.length} risky pattern(s) in AGENTS.md/.opencode — remove secrets before continuing.`,
      securityDetails,
    );
  } else if (securityWarnings.length > 0) {
    addCheck(
      checks,
      'agent-security',
      'warn',
      `Agent security scan found ${securityWarnings.length} risky pattern(s) in AGENTS.md/.opencode — review them.`,
      securityDetails,
    );
  } else {
    addCheck(
      checks,
      'agent-security',
      'ok',
      'Agent security scan passed (no secrets or risky instruction/shell patterns in AGENTS.md and .opencode).',
    );
  }

  // package.json scripts
  let pkg = null;
  try {
    pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'));
  } catch {
    pkg = null;
  }

  if (!pkg || typeof pkg.scripts !== 'object' || pkg.scripts === null) {
    addCheck(
      checks,
      'scripts',
      'warn',
      'No package.json scripts found — add typecheck, lint, test and build scripts.',
    );
  } else {
    const missing = REQUIRED_SCRIPTS.filter(
      (name) => typeof pkg.scripts[name] !== 'string' || pkg.scripts[name].trim() === '',
    );
    if (missing.length > 0) {
      addCheck(
        checks,
        'scripts',
        'warn',
        `Missing recommended package.json scripts: ${missing.join(', ')}.`,
      );
    } else {
      addCheck(
        checks,
        'scripts',
        'ok',
        `Core package scripts present: ${REQUIRED_SCRIPTS.join(', ')}.`,
      );
    }
  }

  // TypeScript strict mode
  const tsconfigs = inspectTsconfigs(dir);
  if (tsconfigs === null) {
    addCheck(
      checks,
      'strict-ts',
      'warn',
      'No tsconfig.json found — strict TypeScript settings could not be verified.',
    );
  } else if (tsconfigs.invalid) {
    addCheck(
      checks,
      'strict-ts',
      'warn',
      'tsconfig.json could not be parsed — strict mode not verified.',
    );
  } else {
    const notStrict = tsconfigs.files
      .filter((file) => !file.exists || !file.strict)
      .map((file) => file.rel);
    if (tsconfigs.files.length === 0 || notStrict.length > 0) {
      addCheck(
        checks,
        'strict-ts',
        'warn',
        `TypeScript strict mode is not enabled in: ${notStrict.join(', ') || 'tsconfig.json'}.`,
      );
    } else {
      addCheck(
        checks,
        'strict-ts',
        'ok',
        `TypeScript strict mode enabled (${tsconfigs.files.map((file) => file.rel).join(', ')}).`,
      );
    }
  }

  // Git and CI
  if (fs.existsSync(path.join(dir, '.git'))) {
    addCheck(checks, 'git', 'ok', 'Git repository detected.');
  } else {
    addCheck(
      checks,
      'git',
      'warn',
      'Not a git repository — initialize git for diffs, reviews and audit history.',
    );
  }

  const ciFiles = findCiFiles(dir);
  if (ciFiles.length > 0) {
    addCheck(checks, 'ci', 'ok', `CI configuration detected: ${ciFiles.join(', ')}.`);
  } else {
    addCheck(
      checks,
      'ci',
      'warn',
      'No CI configuration found — add a workflow that runs typecheck, lint, tests and build.',
    );
  }

  return finish(dir, checks);
}
