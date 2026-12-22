import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_PROFILE = 'full';

function loadProfiles(kitDir) {
  const file = path.join(kitDir, 'profiles.json');
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Invalid kit profiles file at ${file}: ${error.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`Invalid kit profiles file at ${file}: expected an object.`);
  }
  return parsed;
}

export function resolveProfile(kitDir, name = DEFAULT_PROFILE) {
  const profiles = loadProfiles(kitDir);
  if (!Object.hasOwn(profiles, name)) {
    throw new Error(
      `Unknown profile "${name}". Available profiles: ${Object.keys(profiles).join(', ')}.`,
    );
  }

  const profile = profiles[name];
  return {
    name,
    excludeSkills: new Set(
      Array.isArray(profile.excludeSkills) ? profile.excludeSkills : [],
    ),
    excludeCommands: new Set(
      Array.isArray(profile.excludeCommands) ? profile.excludeCommands : [],
    ),
  };
}

export function isExcludedByProfile(relPath, profile) {
  const skillMatch = relPath.match(/^\.opencode\/skills\/([^/]+)\//);
  if (skillMatch) return profile.excludeSkills.has(skillMatch[1]);

  const commandMatch = relPath.match(/^\.opencode\/commands\/([^/]+)\.md$/);
  if (commandMatch) return profile.excludeCommands.has(commandMatch[1]);

  return false;
}
