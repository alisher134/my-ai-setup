import fs from 'node:fs';
import path from 'node:path';
import { detectProject } from './detect.mjs';
import { hashContent, listKitFiles, MANIFEST_PATH } from './kit.mjs';
import { renderAgentsMd } from './render.mjs';

const KIT_NAME = 'my-ai-setup';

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

  const valid =
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    parsed.files &&
    typeof parsed.files === 'object' &&
    !Array.isArray(parsed.files);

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

  writeManifest(targetDir, version, nextFiles);

  return {
    entries,
    conflicts: entries
      .filter((entry) => entry.status === 'conflict')
      .map((entry) => entry.path),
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

  fs.mkdirSync(dir, { recursive: true });
  const applied = applyKit({ targetDir: dir, kitDir, version, force, manifest });

  const agentsPath = path.join(dir, 'AGENTS.md');
  let agents;
  if (fs.existsSync(agentsPath)) {
    agents = 'kept';
  } else {
    const template = fs.readFileSync(
      path.join(kitDir, 'AGENTS.md.template'),
      'utf8',
    );
    const profile = detectProject(dir);
    fs.writeFileSync(agentsPath, renderAgentsMd(profile, template));
    agents = 'created';
  }

  return {
    targetDir: dir,
    agents,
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

  return {
    targetDir: dir,
    entries: applied.entries,
    conflicts: applied.conflicts,
  };
}
