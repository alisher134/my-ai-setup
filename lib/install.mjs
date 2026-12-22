import fs from 'node:fs';
import path from 'node:path';
import { detectProject } from './detect.mjs';
import { hashContent, listKitFiles, MANIFEST_PATH } from './kit.mjs';
import {
  DEFAULT_PROFILE,
  isExcludedByProfile,
  resolveProfile,
} from './profiles.mjs';
import { renderAgentsMd } from './render.mjs';

const KIT_NAME = 'my-ai-setup';
const HASH_PATTERN = /^[0-9a-f]{64}$/;

export function readManifest(targetDir) {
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
  const profileValid =
    parsed?.profile === undefined ||
    (typeof parsed.profile === 'string' && parsed.profile.length > 0);
  const valid =
    parsed &&
    typeof parsed === 'object' &&
    !Array.isArray(parsed) &&
    parsed.kit === KIT_NAME &&
    typeof parsed.kitVersion === 'string' &&
    parsed.kitVersion.length > 0 &&
    profileValid &&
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

function writeManifest(targetDir, version, files, profile) {
  const manifestFile = path.join(targetDir, MANIFEST_PATH);
  const payload = { kit: KIT_NAME, kitVersion: version, profile, files };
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

function isProjectOwnedTemplate(rel) {
  return rel.startsWith('.opencode/docs/');
}

function applyKit({ targetDir, kitDir, version, force, manifest, profile, mode }) {
  fs.mkdirSync(targetDir, { recursive: true });

  const previous = manifest?.files ?? {};
  const nextFiles = {};
  const entries = [];
  const kitFiles = listKitFiles(kitDir).filter(
    (rel) => !isExcludedByProfile(rel, profile),
  );

  for (const rel of kitFiles) {
    const isProjectOwned = isProjectOwnedTemplate(rel);
    if (isProjectOwned && mode === 'sync') continue;

    const kitBuf = fs.readFileSync(path.join(kitDir, rel));
    const dest = path.join(targetDir, rel);
    const currentBuf = readIfExists(dest);

    if (isProjectOwned) {
      if (currentBuf === null) {
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, kitBuf);
        entries.push({ path: rel, status: 'created' });
      } else {
        entries.push({ path: rel, status: 'kept' });
      }
      continue;
    }

    const kitHash = hashContent(kitBuf);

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
  profile,
}) {
  const dir = path.resolve(targetDir);
  const manifest = readManifest(dir);
  const profileName = profile ?? manifest?.profile ?? DEFAULT_PROFILE;
  const resolvedProfile = resolveProfile(kitDir, profileName);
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
  const applied = applyKit({
    targetDir: dir,
    kitDir,
    version,
    force,
    manifest,
    profile: resolvedProfile,
    mode: 'init',
  });

  if (agentsContent !== null) {
    fs.writeFileSync(agentsPath, agentsContent);
  }
  writeManifest(dir, version, applied.manifestFiles, profileName);

  return {
    targetDir: dir,
    profile: profileName,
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

  const profileName = manifest.profile ?? DEFAULT_PROFILE;
  const resolvedProfile = resolveProfile(kitDir, profileName);
  const applied = applyKit({
    targetDir: dir,
    kitDir,
    version,
    force,
    manifest,
    profile: resolvedProfile,
    mode: 'sync',
  });
  writeManifest(dir, version, applied.manifestFiles, profileName);

  return {
    targetDir: dir,
    profile: profileName,
    entries: applied.entries,
    conflicts: applied.conflicts,
  };
}
