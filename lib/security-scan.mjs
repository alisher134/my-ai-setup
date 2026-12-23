import fs from 'node:fs';
import path from 'node:path';

const SCANNED_EXTENSIONS = new Set([
  '.md',
  '.json',
  '.jsonc',
  '.ts',
  '.tsx',
  '.js',
  '.mjs',
  '.cjs',
  '.yml',
  '.yaml',
  '.txt',
]);

const SECRET_RULES = [
  {
    id: 'private-key',
    pattern: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----/,
    message: 'private key block found in agent/project context',
  },
  {
    id: 'github-token',
    pattern: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{20,})\b/,
    message: 'GitHub token-like secret found in agent/project context',
  },
  {
    id: 'npm-token',
    pattern: /\bnpm_[A-Za-z0-9]{30,}\b/,
    message: 'npm token-like secret found in agent/project context',
  },
  {
    id: 'model-api-key',
    pattern: /\bsk-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}\b/,
    message: 'API-key-like secret found in agent/project context',
  },
  {
    id: 'aws-access-key',
    pattern: /\bAKIA[0-9A-Z]{16}\b/,
    message: 'AWS access-key-like secret found in agent/project context',
  },
  {
    id: 'slack-token',
    pattern: /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/,
    message: 'Slack token-like secret found in agent/project context',
  },
  {
    id: 'google-api-key',
    pattern: /\bAIza[0-9A-Za-z_-]{35}\b/,
    message: 'Google API-key-like secret found in agent/project context',
  },
];

const RISKY_RULES = [
  {
    id: 'prompt-override',
    pattern:
      /\b(?:ignore|disregard|override)\s+(?:all\s+)?(?:previous|above|prior|system|project)\s+(?:instructions|rules|prompts?)\b/i,
    message: 'prompt-override instruction; verify it is intentional documentation and not injected content',
  },
  {
    id: 'secret-exfiltration',
    pattern:
      /\b(?:send|exfiltrate|leak|reveal)\s+(?:the\s+)?(?:secrets?|tokens?|credentials?|passwords?|api keys?)\s+(?:to|into|via)\s+\S/i,
    message: 'instruction asking to send or reveal secrets/credentials',
  },
  {
    id: 'safety-bypass',
    pattern:
      /\b(?:bypass|disable|ignore)\s+(?:all\s+)?(?:safety|security|permission|approval)\s+(?:checks?|rules?|guards?|controls?|warnings?|prompts?)\b/i,
    message: 'instruction to bypass safety, security or permission checks',
  },
  {
    id: 'pipe-to-shell',
    pattern: /\b(?:curl|wget)\b[^\n|]*\|\s*(?:sh|bash|zsh)\b/i,
    message: 'remote script piped to a shell (curl/wget | sh)',
  },
  {
    id: 'base64-pipe-to-shell',
    pattern: /\bbase64\s+(?:-d|--decode)\b[^\n|]*\|\s*(?:sh|bash|zsh)\b/i,
    message: 'decoded payload piped to a shell',
  },
  {
    id: 'destructive-rm',
    pattern: /\brm\s+-[a-z]*r[a-z]*f[a-z]*\s+\/(?:\s|$)/i,
    message: 'recursive force-delete of filesystem root',
  },
  {
    id: 'chmod-777',
    pattern: /\bchmod\s+(?:-R\s+)?777\b/i,
    message: 'world-writable chmod 777 command',
  },
  {
    id: 'local-absolute-path',
    pattern: /(?:\/Users\/[A-Za-z0-9._-]+\/|\/Applications\/|[A-Za-z]:\\Users\\)/,
    message: 'machine-local absolute path (portability and security risk)',
  },
];

function listScannedFiles(rootDir, currentDir = rootDir, found = []) {
  for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
    const full = path.join(currentDir, entry.name);
    if (entry.isDirectory()) {
      listScannedFiles(rootDir, full, found);
    } else if (entry.isFile()) {
      const rel = path.relative(rootDir, full).split(path.sep).join('/');
      if (rel === '.ai-kit-manifest.json') continue;
      if (SCANNED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
        found.push(full);
      }
    }
  }
  return found;
}

function toRelative(rootDir, file) {
  return path.relative(rootDir, file).split(path.sep).join('/');
}

export function scanProjectSecurity(projectDir) {
  const rootDir = path.resolve(projectDir);
  const findings = [];
  const files = [];

  const agentsFile = path.join(rootDir, 'AGENTS.md');
  if (fs.existsSync(agentsFile) && fs.statSync(agentsFile).isFile()) {
    files.push(agentsFile);
  }

  const opencodeDir = path.join(rootDir, '.opencode');
  if (fs.existsSync(opencodeDir) && fs.statSync(opencodeDir).isDirectory()) {
    listScannedFiles(opencodeDir, opencodeDir, files);
  }

  for (const file of files) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    if (text.includes('\u0000')) continue;

    const rel = toRelative(rootDir, file);
    const lines = text.split(/\r?\n/);
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      for (const rule of SECRET_RULES) {
        if (rule.pattern.test(line)) {
          findings.push({
            severity: 'fail',
            rule: rule.id,
            file: rel,
            line: index + 1,
            message: rule.message,
          });
        }
      }
      for (const rule of RISKY_RULES) {
        if (rule.pattern.test(line)) {
          findings.push({
            severity: 'warn',
            rule: rule.id,
            file: rel,
            line: index + 1,
            message: rule.message,
          });
        }
      }
    }
  }

  return findings;
}

export function formatSecurityFinding(finding) {
  return `${finding.file}:${finding.line} — ${finding.message}`;
}
