import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const MANIFEST_PATH = '.opencode/.ai-kit-manifest.json';

const KIT_SKIP = new Set(['.DS_Store']);

export function listKitFiles(kitDir) {
  const root = path.join(kitDir, '.opencode');
  if (!fs.existsSync(root)) {
    throw new Error(`Kit content not found at ${root}`);
  }

  const files = [];
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (KIT_SKIP.has(entry.name)) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        files.push(path.relative(kitDir, full).split(path.sep).join('/'));
      }
    }
  };

  walk(root);
  return files.sort();
}

export function hashContent(content) {
  return crypto.createHash('sha256').update(content).digest('hex');
}
