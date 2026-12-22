import fs from 'node:fs';
import path from 'node:path';
import { detectProject } from './detect.mjs';
import { hashContent, listKitFiles, MANIFEST_PATH } from './kit.mjs';
import { renderAgentsMd } from './render.mjs';

const KIT_NAME = 'my-ai-setup';
const HASH_PATTERN = /^[0-9a-f]{64}$/;

function readManifest(targetDir) {
  const manifestFile = path.join(targetDir, MANIFEST_PATH);
  if (!fs.existsSync(manifestFile)) return null;

  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(manifestFile, 'utf8'));
  } catch {
    throw new Error(
      `Invalid AI kit manifest at ${MANIFEST_PATH}: file is not valid JSON.`,
    );
  }

  const files = parsed?.files;
  const valid =
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    parsed.kit === KIT_NAME &&
    typeof parsed.kitVersion === 'string' &&
    parsed.kitVersion.length > 0 &&
    files &&
    typeof files === 'object' &&
    !Array.isArray(files) &&
    Object.values(files).every(
      (value) => typeof value === 'string' && HASH_PATTERN.test(value),
    );

  if (!valid) {
    throw new Error(
      `Invalid AI kit manifest at ${MANIFEST_PATH}: unexpected shape.`,
    );
  }

  return parsed;
}

function writeManifest(targetDir, version, files) {
  const manifestFile = path.join(targetDir, MANIFEST_PATH);
  const payload = { kit: KIT_NAME, kitVersion: version, files };
  fs.mkdirSync(path.dirname(manifestFile), { recursive: true });
  fs.writeFileSync(manifestFile, `${JSON.stringify(payload, null, 2)}\n`);
}

function readIfExists(file) {
  try {
    return fs.readFileSync(file);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

function applyKit({ targetDir, kitDir, version, force, manifest }) {
  fs.mkdirSync(targetDir, { recursive: true });

  const previous = manifest?.files ?? {};
  const nextFiles = {};
  const entries = [];

  for (const rel of listKitFiles(kitDir)) {
    const kitBuf = fs.readFileSync(path.join(kitDir, rel));
    const kitHash = hashContent(kitBuf);
    const dest = path.join(targetDir, rel);
    const currentBuf = readIfExists(dest);

    let status;
    if (currentBuf === null) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, kitBuf);
      status = 'created';
      nextFiles[rel] = kitHash;
    } else {
      const currentHash = hashContent(currentBuf);
      if (currentHash === kitHash) {
        status = 'unchanged';
        nextFiles[rel] = kitHash;
      } else if (force) {
        fs.writeFileSync(dest, kitBuf);
        status = 'overwritten';
        nextFiles[rel] = kitHash;
      } else if (Object.hasOwn(previous, rel) && currentHash === previous[rel]) {
        fs.writeFileSync(dest, kitBuf);
        status = 'updated';
        nextFiles[rel] = kitHash;
      } else {
        status = 'conflict';
        if (Object.hasOwn(previous, rel)) nextFiles[rel] = previous[rel];
      }
    }

    entries.push({ path: rel, status });
  }

  return {
    entries,
    conflicts: entries
      .filter((entry) => entry.status === 'conflict')
      .map((entry) => entry.path),
    manifestFiles: nextFiles,
  };
}

export function initProject({
  targetDir,
  kitDir,
  version = '0.0.0',
  force = false,
}) {
  const dir = path.resolve(targetDir);
  const manifest = readManifest(dir);
  const agentsPath = path.join(dir, 'AGENTS.md');
  const agentsExist = fs.existsSync(agentsPath);

  // Render AGENTS.md before writing anything, so a bad template or a
  // rendering error cannot leave a half-installed project behind.
  let agentsContent = null;
  if (!agentsExist) {
    const template = fs.readFileSync(
      path.join(kitDir, 'AGENTS.md.template'),
      'utf8',
    );
    agentsContent = renderAgentsMd(detectProject(dir), template);
  }

  fs.mkdirSync(dir, { recursive: true });
  const applied = applyKit({ targetDir: dir, kitDir, version, force, manifest });

  if (agentsContent !== null) {
    fs.writeFileSync(agentsPath, agentsContent);
  }
  writeManifest(dir, version, applied.manifestFiles);

  return {
    targetDir: dir,
    agents: agentsExist ? 'kept' : 'created',
    entries: applied.entries,
    conflicts: applied.conflicts,
  };
}

export function syncProject({
  targetDir,
  kitDir,
  version = '0.0.0',
  force = false,
}) {
  const dir = path.resolve(targetDir);
  const manifest = readManifest(dir);

  if (!manifest) {
    throw new Error(
      `No AI kit manifest at ${MANIFEST_PATH}. Run "ai-kit init <target>" first.`,
    );
  }

  const applied = applyKit({ targetDir: dir, kitDir, version, force, manifest });
  writeManifest(dir, version, applied.manifestFiles);

  return {
    targetDir: dir,
    entries: applied.entries,
    conflicts: applied.conflicts,
  };
}
