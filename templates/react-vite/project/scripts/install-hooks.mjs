import { execFileSync } from 'node:child_process';

function isGitRepository() {
  try {
    execFileSync('git', ['rev-parse', '--git-dir'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

if (process.env.CI) {
  process.exit(0);
}

if (!isGitRepository()) {
  console.log(
    'No git repository yet — skipping Lefthook hooks. Run `pnpm run hooks:install` after `git init`.',
  );
  process.exit(0);
}

execFileSync('lefthook', ['install'], {
  stdio: 'inherit',
  shell: process.platform === 'win32',
});
