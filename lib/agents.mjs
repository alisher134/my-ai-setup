import fs from 'node:fs';
import path from 'node:path';

const RULES_START = '<!-- ai-kit:rules:start -->';
const RULES_END = '<!-- ai-kit:rules:end -->';

export function extractAgentsRulesBlock(text, label) {
  const start = text.indexOf(RULES_START);
  const end = text.indexOf(RULES_END);
  if (start === -1 || end === -1 || end <= start) {
    throw new Error(
      `AGENTS.md rules markers not found in ${label}. Merge the kit template manually.`,
    );
  }
  return {
    start,
    end,
    block: text.slice(start + RULES_START.length, end),
  };
}

export function refreshAgentsRules({ targetDir, kitDir }) {
  const agentsPath = path.join(targetDir, 'AGENTS.md');
  if (!fs.existsSync(agentsPath)) {
    throw new Error(`No AGENTS.md found at ${agentsPath}`);
  }

  const template = fs.readFileSync(path.join(kitDir, 'AGENTS.md.template'), 'utf8');
  const target = fs.readFileSync(agentsPath, 'utf8');

  const templateRules = extractAgentsRulesBlock(template, 'kit/AGENTS.md.template');
  const targetRules = extractAgentsRulesBlock(target, 'AGENTS.md');

  const next = `${target.slice(0, targetRules.start + RULES_START.length)}${templateRules.block}${target.slice(targetRules.end)}`;
  const updated = next !== target;
  if (updated) fs.writeFileSync(agentsPath, next);

  return { updated, path: agentsPath };
}
