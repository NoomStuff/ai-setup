import { relative, resolve, sep } from 'node:path';
import { exists, home } from './env.mjs';

// Apps without a skills path read the shared folder. A second copy there would list every skill twice.
export const presets = {
  agents: { name: 'Shared skills folder', detect: ['.agents'], skills: ['.agents', 'skills'], always: true },
  claude: { name: 'Claude Code', detect: ['.claude'], instructions: ['.claude', 'CLAUDE.md'], skills: ['.claude', 'skills'] },
  codex: { name: 'OpenAI Codex', detect: ['.codex'], instructions: ['.codex', 'AGENTS.md'] },
  copilot: { name: 'GitHub Copilot CLI', detect: ['.copilot'], instructions: ['.copilot', 'copilot-instructions.md'], skills: ['.copilot', 'skills'] },
  opencode: { name: 'OpenCode', detect: ['.config', 'opencode'], instructions: ['.config', 'opencode', 'AGENTS.md'], skills: ['.config', 'opencode', 'skills'] },
  pi: { name: 'Pi', detect: ['.pi'], instructions: ['.pi', 'agent', 'AGENTS.md'] },
  grok: { name: 'Grok Build', detect: ['.grok'], instructions: ['.grok', 'AGENTS.md'] },
  antigravity: { name: 'Google Antigravity', detect: ['.gemini'], instructions: ['.gemini', 'GEMINI.md'] },
  cline: { name: 'Cline', detect: ['.cline'], instructions: ['.cline', 'rules', 'ai-setup.md'], skills: ['.cline', 'skills'] },
  zcode: { name: 'ZCode', detect: ['.zcode'], instructions: ['.zcode', 'AGENTS.md'], skills: ['.zcode', 'skills'] }
};

export function harnesses(config) {
  return Object.entries(presets)
    .filter(([id]) => !config.disabledApps.includes(id))
    .map(([id, preset]) => ({ id, ...preset }));
}

export function targetPath(parts) {
  if (!Array.isArray(parts) || !parts.length) throw new Error('Harness paths must be non-empty arrays.');
  const target = resolve(home, ...parts);
  const prefix = home.endsWith(sep) ? home : home + sep;
  if (target !== home && !target.startsWith(prefix)) throw new Error(`Target escapes the home directory: ${target}`);
  return target;
}

export async function harnessIsInstalled(harness) {
  return exists(targetPath(harness.detect));
}

export async function harnessWillInstall(harness) {
  return harness.always === true || await harnessIsInstalled(harness);
}

export function relativeHome(path) {
  const value = relative(home, path).split(sep).join('/');
  return value ? `~/${value}` : '~';
}
