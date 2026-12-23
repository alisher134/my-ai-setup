import fs from 'node:fs';
import path from 'node:path';
import { initProject } from './install.mjs';
import { DEFAULT_PROFILE, resolveProfile } from './profiles.mjs';

const STARTER_PROJECT_MAP = [
  '- `src/app/` — bootstrap (`entrypoint/main.tsx`), app shell (`routes/App.tsx`), global styles and tokens.',
  '- `src/pages/home/` — starter home screen (`HomePage`) and its tests.',
  '- `src/shared/` — business-agnostic helpers and UI primitives (add `lib/` and `ui/` slices as needed).',
  '- `src/test/` — Vitest setup and MSW server.',
  '- `e2e/` — Playwright smoke and axe accessibility test; `playwright.config.ts` runs against the production preview.',
  '- `scripts/check-bundle-size.mjs` — gzip bundle budget check; `scripts/install-hooks.mjs` — Lefthook installer for `pnpm install` (skips outside git/CI).',
  '- `steiger.config.ts` — FSD architecture rules; `steiger ./src` runs in `validate`.',
  '- `.oxfmtrc.json`, `commitlint.config.mjs`, `lefthook.yml`, `pnpm-workspace.yaml` — Oxfmt, commitlint, git hooks and pnpm build-approval configs.',
  '- `.github/workflows/ci.yml` — CI: frozen install + `pnpm run validate` + Playwright e2e job.',
].join('\n');

function toPackageName(directoryName) {
  const normalized = directoryName
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-_.]+|[-_.]+$/g, '');
  return normalized || 'frontend-app';
}

function listFiles(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) files.push(path.relative(dir, full).split(path.sep).join('/'));
    }
  };
  walk(dir);
  return files.sort();
}

function availableTemplates(templatesDir) {
  if (!fs.existsSync(templatesDir)) return [];
  return fs
    .readdirSync(templatesDir, { withFileTypes: true })
    .filter(
      (entry) =>
        entry.isDirectory() &&
        fs.existsSync(path.join(templatesDir, entry.name, 'project')),
    )
    .map((entry) => entry.name)
    .sort();
}

function fillStarterAgents({ targetDir, starterName }) {
  const agentsPath = path.join(targetDir, 'AGENTS.md');
  let text = fs.readFileSync(agentsPath, 'utf8');

  text = text.replace(
    '- **Styling:** Not detected — update this line',
    '- **Styling:** CSS with custom properties (tokens in `src/app/styles/index.css`)',
  );

  const placeholder =
    /## Project map\n\n<!-- Replace this line with the real directory map as the project grows\. -->\n- Describe key directories and what each one is responsible for\./;
  if (!placeholder.test(text)) {
    throw new Error(
      `Could not fill AGENTS.md Project map for template "${starterName}": placeholder not found.`,
    );
  }
  text = text.replace(placeholder, `## Project map\n\n${STARTER_PROJECT_MAP}`);
  fs.writeFileSync(agentsPath, text);
}

export function createProject({
  targetDir,
  kitDir,
  templatesDir,
  version = '0.0.0',
  profile = DEFAULT_PROFILE,
  template = 'react-vite',
}) {
  const dir = path.resolve(targetDir);
  const templatesRoot = path.resolve(templatesDir);
  const available = availableTemplates(templatesRoot);

  if (!available.includes(template)) {
    throw new Error(
      `Unknown template "${template}". Available templates: ${available.join(', ') || 'none'}.`,
    );
  }

  // Validate profile and template before touching the filesystem.
  resolveProfile(kitDir, profile);
  const templateRoot = path.join(templatesRoot, template);
  const projectTemplateDir = path.join(templateRoot, 'project');

  if (fs.existsSync(dir)) {
    if (!fs.statSync(dir).isDirectory()) {
      throw new Error(`Target path exists and is not a directory: ${dir}`);
    }
    if (fs.readdirSync(dir).length > 0) {
      throw new Error(`Target directory is not empty: ${dir}. Choose a new path.`);
    }
  }

  fs.mkdirSync(dir, { recursive: true });
  fs.cpSync(projectTemplateDir, dir, { recursive: true });

  const templateGitignore = path.join(dir, 'gitignore');
  if (fs.existsSync(templateGitignore)) {
    // npm pack excludes dotfiles named .gitignore, so the template stores it as "gitignore".
    fs.renameSync(templateGitignore, path.join(dir, '.gitignore'));
  }

  const packagePath = path.join(dir, 'package.json');
  const pkg = JSON.parse(fs.readFileSync(packagePath, 'utf8'));
  pkg.name = toPackageName(path.basename(dir));
  fs.writeFileSync(packagePath, `${JSON.stringify(pkg, null, 2)}\n`);

  const starterFiles = listFiles(dir);

  const initResult = initProject({ targetDir: dir, kitDir, version, profile });

  const docsTemplateDir = path.join(templateRoot, 'docs');
  if (fs.existsSync(docsTemplateDir)) {
    fs.cpSync(docsTemplateDir, path.join(dir, '.opencode/docs'), {
      recursive: true,
      force: true,
    });
  }
  fillStarterAgents({ targetDir: dir, starterName: template });

  return {
    targetDir: dir,
    template,
    profile: initResult.profile,
    starterFiles: starterFiles.length,
    agents: initResult.agents,
    entries: initResult.entries,
    conflicts: initResult.conflicts,
  };
}
