import { stdout as output } from 'node:process';

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {NodeJS.Platform} platform
 * @param {boolean} isTTY
 * @returns {boolean}
 */
export function supportsUnicode(env = process.env, platform = process.platform, isTTY = output.isTTY ?? false) {
  if (env.FORCE_UNICODE) return true;
  if (env.NO_UNICODE) return false;
  if (platform !== 'win32') return env.TERM !== 'linux';

  // Native Windows consoles need no terminal-specific environment variables.
  // Node writes Unicode to the console even when its code page is not UTF-8.
  if (isTTY) return true;

  // Pseudo-terminals and redirected UTF-8 output may have no console handle.
  const locale = env.LC_ALL || env.LC_CTYPE || env.LANG || '';
  if (/utf-?8/i.test(locale)) return true;

  return Boolean(env.CI || env.WT_SESSION || env.VSCODE_INJECTION || env.WINDOWS_TERMINAL
    || env.TERMINUS_SUBLIME || env.ConEmuTask || env.HYPER || env.ConEmuANSI === 'ON')
    || env.TERM_PROGRAM === 'vscode' || env.TERM_PROGRAM === 'WezTerm'
    || env.TERM_PROGRAM === 'Hyper' || env.TERM_PROGRAM === 'Alacritty'
    || /^xterm(?:-|$)/i.test(env.TERM ?? '') || env.TERM === 'alacritty' || env.TERM === 'wezterm';
}

export const unicode = supportsUnicode();

export const sym = unicode
  ? { check: '✓', dash: '–', rule: '─', right: '→', dot: '·', ellipsis: '…', upDown: '↑↓', back: '←', cross: '✗' }
  : { check: 'v', dash: '-', rule: '-', right: '->', dot: '-', ellipsis: '...', upDown: 'Up/Down', back: '<-', cross: 'x' };

const useColor = (output.isTTY ?? false) && !process.env.NO_COLOR;
const paint = code => value => useColor ? `\x1b[${code}m${value}\x1b[0m` : value;
export const bold = paint(1);
export const dim = paint(2);
export const green = paint(32);
export const yellow = paint(33);
export const red = paint(31);
export const inverse = value => useColor ? `\x1b[7m${value}\x1b[0m` : value;

export function printHeader(title, subtitle = '') {
  console.log(`\n${bold(title)}`);
  if (subtitle) console.log(dim(subtitle));
  console.log(dim(sym.rule.repeat(44)));
}

export function printOptions(items) {
  const labelWidth = Math.max(...items.filter(item => !item.sep).map(item => item.label.length));
  for (const item of items) {
    if (item.sep) {
      console.log();
      continue;
    }
    const key = String(item.key).padStart(2);
    const detail = item.detail ? `  ${dim(item.detail)}` : '';
    console.log(`  ${key}  ${item.label.padEnd(labelWidth)}${detail}`);
  }
  console.log();
}

export function menuItems(config, { skills, instructions, updating = 0 }) {
  return [
    { key: 1, label: 'Apply setup', detail: 'Pull updates and copy them to the apps', hint: 'Pulls new commits, then installs your choices into every enabled app. Replaced files are backed up.', action: 'update' },
    { key: 2, label: 'Verify setup', detail: 'Check the installed files', hint: 'Compares the installed files with your choices. Changes nothing.', action: 'verify' },
    { sep: true },
    { key: 3, label: 'Choose apps', detail: `${updating} ${updating === 1 ? 'app' : 'apps'} will be updated`, hint: 'Pick which coding apps get the setup. Apps that are not installed are skipped.', action: 'harnesses' },
    { key: 4, label: 'Choose skills', detail: skills.detail, hint: 'Pick which skills are installed.', action: 'skills' },
    { key: 5, label: 'Arrange instructions', detail: instructions.detail, hint: 'Pick and order the sections merged into one instructions file.', action: 'instructions' },
    { sep: true },
    { key: 6, label: 'Apply on sign-in', detail: config.runOnStartup ? 'on' : 'off', hint: 'Applies the setup each time you sign in to this computer.', action: 'startup' },
    { key: 7, label: 'Pull updates automatically', detail: config.autoFetch ? 'on' : 'off', hint: 'Every 15 minutes, pulls new changes from git and applies them.', action: 'autofetch' },
    { sep: true },
    { key: 8, label: 'Exit', detail: '', hint: '', action: 'exit' }
  ];
}

export function skillInfoFor(config, allSkills) {
  const enabled = allSkills.filter(name => !config.disabledSkills.includes(name));
  return {
    total: allSkills.length,
    enabled: enabled.length,
    detail: `${enabled.length} of ${allSkills.length} enabled`
  };
}

export function checkbox(enabled) {
  return enabled ? green('[x]') : dim('[ ]');
}

export const harnessStatusWidth = 11;

export function harnessStatusLabel({ found, always }) {
  if (found) return 'found';
  return always ? 'will create' : 'not found';
}

export function harnessStatus(status) {
  const label = harnessStatusLabel(status).padEnd(harnessStatusWidth);
  return (status.found || status.always ? green : dim)(label);
}

export function printHarnessOptions(rows) {
  const nameWidth = Math.max(...rows.map(row => row.name.length));
  for (const row of rows) {
    console.log(`  ${String(row.key).padStart(2)}  ${checkbox(row.enabled)}  ${row.name.padEnd(nameWidth)}  ${harnessStatus(row)}`);
  }
  console.log();
}

export function printSkillOptions(rows) {
  for (const row of rows) {
    const box = row.enabled ? green('[x]') : dim('[ ]');
    console.log(`  ${String(row.key).padStart(2)}  ${box}  ${row.name}`);
  }
  console.log();
}

export function printInstructionOptions(rows) {
  const titleWidth = Math.max(...rows.map(row => row.title.length));
  for (const row of rows) {
    console.log(`  ${String(row.key).padStart(2)}  ${checkbox(row.enabled)}  ${row.title.padEnd(titleWidth)}  ${dim(row.id)}`);
  }
  console.log();
}

export async function ask(prompt, query) {
  if (prompt.closed) return null;
  let onClose;
  try {
    const closed = new Promise(resolve => {
      onClose = () => resolve(null);
      prompt.once('close', onClose);
    });
    return await Promise.race([prompt.question(query).catch(() => null), closed]);
  } catch {
    return null;
  } finally {
    if (onClose) prompt.removeListener('close', onClose);
  }
}
