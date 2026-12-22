const COMMAND_LABELS = [
  ['typecheck', 'Typecheck'],
  ['lint', 'Lint'],
  ['test', 'Test'],
  ['build', 'Build'],
  ['e2e', 'E2E'],
  ['dev', 'Dev server'],
];

const CORE_GATES = ['typecheck', 'lint', 'test', 'build'];
const NOT_DETECTED = 'Not detected — update this line';

export function renderAgentsMd(profile, template) {
  const commands = profile.commands ?? {};

  const bullets = COMMAND_LABELS.filter(([key]) => commands[key]).map(
    ([key, label]) => `- **${label}:** \`${commands[key]}\``,
  );
  const commandsBlock = bullets.length
    ? bullets.join('\n')
    : '_No verification scripts detected yet. Add scripts to package.json and update this section._';

  const missing = CORE_GATES.filter((key) => !commands[key]);
  const missingNote = missing.length
    ? `> Not configured: ${missing.join(', ')}. Do not claim these checks passed; add scripts when possible.`
    : '';

  const styling = (profile.styling ?? []).join(', ');
  const libraries = (profile.libraries ?? []).join(', ');

  const vars = {
    PROJECT_NAME: profile.name,
    FRAMEWORK: profile.framework ?? NOT_DETECTED,
    LANGUAGE: profile.language ?? NOT_DETECTED,
    STYLING: styling || NOT_DETECTED,
    LIBRARIES: libraries || 'None detected',
    PACKAGE_MANAGER: profile.packageManager ?? 'npm',
    COMMANDS: commandsBlock,
    MISSING_COMMANDS_NOTE: missingNote,
  };

  const out = template.replace(/\{\{([A-Z_]+)\}\}/g, (match, key) => {
    if (!(key in vars)) {
      throw new Error(`Unknown AGENTS.md placeholder: ${key}`);
    }
    return vars[key];
  });

  return `${out.replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}
