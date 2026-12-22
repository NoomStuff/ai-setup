import { relativeHome } from './presets.mjs';
import { bold, dim, green, printHeader, red, sym, yellow } from './ui.mjs';

const plural = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const fit = (value, room) => value.length <= room ? value : value.slice(0, Math.max(0, room - sym.ellipsis.length)) + sym.ellipsis;
const MAX_PATHS = 8;

function wrapNames(names, room) {
  const lines = [];
  let line = '';
  for (const name of names) {
    const next = line ? `${line}, ${name}` : name;
    if (line && next.length > room) {
      lines.push(`${line},`);
      line = name;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function wrapWords(text, room) {
  const lines = [''];
  for (const word of text.split(' ')) {
    const next = `${lines.at(-1)} ${word}`.trim();
    if (next.length > room) lines.push(word);
    else lines[lines.length - 1] = next;
  }
  return lines;
}

function pathLines(paths) {
  const shown = paths.slice(0, MAX_PATHS).map(path => `    ${relativeHome(path)}`);
  if (paths.length > MAX_PATHS) shown.push(`    and ${paths.length - MAX_PATHS} more`);
  return shown;
}

function row(label, status, path, width, muted = false) {
  const head = `    ${label.padEnd(13)}${status}`;
  const tail = path ? `  ${relativeHome(path)}` : '';
  if (head.length + tail.length > width) return muted ? dim(fit(head, width)) : fit(head, width);
  return muted ? dim(head + tail) : head + dim(tail);
}

function skillGroup(verb, names) {
  if (!names.length) return '';
  return names.length <= 3 ? `${verb} ${names.join(', ')}` : `${verb} ${plural(names.length, 'skill')}`;
}

const changedCount = result => (result.instructions && result.instructions.change !== 'unchanged' ? 1 : 0)
  + (result.skills ? result.skills.added.length + result.skills.updated.length : 0);

export function applyReport(summary, width = 78) {
  const { results, skippedHarnesses, removed, backupRoot, backupExists, pull = { commits: [], problem: '' } } = summary;
  const touched = results.filter(result => changedCount(result) > 0);
  const untouched = results.filter(result => changedCount(result) === 0);
  const lines = [];
  if (pull.problem) lines.push(...wrapWords(pull.problem, width).map(yellow), '');
  if (pull.commits.length) {
    lines.push(`${green(sym.check)} ${bold(`Pulled ${plural(pull.commits.length, 'commit')}`)}`);
    lines.push(...pull.commits.slice(0, MAX_PATHS).map(subject => `    ${dim(fit(subject, width - 4))}`));
    if (pull.commits.length > MAX_PATHS) lines.push(dim(`    and ${pull.commits.length - MAX_PATHS} more`));
    lines.push('');
  }
  for (const result of touched) {
    lines.push(`${green(sym.check)} ${bold(result.harness.name)}`);
    if (result.instructions) {
      const { change, path } = result.instructions;
      lines.push(row('instructions', change, path, width, change === 'unchanged'));
    }
    if (result.skills) {
      const { added, updated, unchanged, path } = result.skills;
      const parts = [skillGroup('added', added), skillGroup('updated', updated), unchanged.length ? `${unchanged.length} unchanged` : ''].filter(Boolean);
      lines.push(row('skills', parts.join(` ${sym.dot} `), path, width));
    }
  }
  if (untouched.length) {
    if (touched.length) lines.push('');
    const heading = removed.length ? 'with nothing new to install' : 'already up to date';
    lines.push(`${dim(sym.dot)} ${bold(`${plural(untouched.length, 'app')} ${heading}`)}`);
    for (const line of wrapNames(untouched.map(result => result.harness.name), width - 2)) lines.push(`  ${dim(line)}`);
  }
  if (removed.length) {
    lines.push('', `${yellow(sym.dash)} ${bold(`${plural(removed.length, 'item')} removed because they are turned off`)}`);
    lines.push(...pathLines(removed).map(dim));
  }
  if (skippedHarnesses.length) {
    lines.push('', `${dim(sym.dash)} ${bold(`${plural(skippedHarnesses.length, 'app')} not found, skipped`)}`);
    for (const line of wrapNames(skippedHarnesses.map(harness => harness.name), width - 2)) lines.push(`  ${dim(line)}`);
  }
  if (backupExists) lines.push('', `${dim('Backups')}  ${fit(relativeHome(backupRoot), width - 9)}`, dim('Replaced and removed files were copied there first.'));

  if (!touched.length && !removed.length && pull.problem) {
    return { ok: false, title: 'Not updated', subtitle: 'The apps match this copy, but it may be behind', lines };
  }
  if (!touched.length && !removed.length && !pull.commits.length) {
    return { title: 'Already up to date', subtitle: 'Nothing needed changing', lines };
  }
  const subtitle = [
    pull.commits.length ? `${plural(pull.commits.length, 'commit')} pulled` : '',
    touched.length ? `${plural(touched.length, 'app')} updated` : '',
    removed.length ? `${removed.length} removed` : '',
    touched.length && untouched.length ? `${untouched.length} unchanged` : ''
  ].filter(Boolean).join(` ${sym.dot} `);
  return { ok: !pull.problem, title: pull.problem ? 'Applied without updating' : 'Applied', subtitle, lines };
}

export function verifyReport(report, width = 78) {
  const { checked, skipped, leftovers } = report;
  const isBad = item => item.state !== 'ok';
  const broken = checked.filter(app => app.items.some(isBad));
  const healthy = checked.filter(app => !broken.includes(app));
  const problems = broken.reduce((total, app) => total + app.items.filter(isBad).length, 0) + leftovers.length;
  const lines = [];

  for (const app of broken) {
    lines.push(`${red(sym.cross)} ${bold(app.harness.name)}`);
    const instructions = app.items.find(item => item.kind === 'instructions');
    if (instructions && isBad(instructions)) {
      lines.push(row('instructions', instructions.state === 'missing' ? 'missing' : 'differs from your choices', '', width));
    }
    const skills = app.items.filter(item => item.kind === 'skill' && isBad(item));
    for (const [state, word] of [['missing', 'missing'], ['outdated', 'out of date']]) {
      const names = skills.filter(item => item.state === state).map(item => item.name);
      if (!names.length) continue;
      const everySkill = names.length === app.items.filter(item => item.kind === 'skill').length;
      lines.push(fit(`    ${'skills'.padEnd(13)}${everySkill ? `all ${names.length} ${word}` : `${names.length} ${word}: ${names.join(', ')}`}`, width));
    }
  }
  if (leftovers.length) {
    if (lines.length) lines.push('');
    lines.push(`${yellow(sym.dash)} ${bold(`${plural(leftovers.length, 'item')} turned off but still installed`)}`);
    lines.push(...pathLines(leftovers).map(dim));
  }
  if (healthy.length) {
    if (lines.length) lines.push('');
    for (const app of healthy) {
      const skillCount = app.items.filter(item => item.kind === 'skill').length;
      const detail = [app.items.some(item => item.kind === 'instructions') ? 'instructions' : '', skillCount ? plural(skillCount, 'skill') : ''].filter(Boolean).join(', ');
      lines.push(`${green(sym.check)} ${app.harness.name}${detail ? `  ${dim(detail)}` : ''}`);
    }
  }
  if (skipped.length) {
    if (lines.length) lines.push('');
    lines.push(`${dim(sym.dash)} ${bold(`${plural(skipped.length, 'app')} not found, skipped`)}`);
    for (const line of wrapNames(skipped.map(harness => harness.name), width - 2)) lines.push(`  ${dim(line)}`);
  }

  const notFound = skipped.length ? ` ${sym.dot} ${skipped.length} not found` : '';
  if (report.ok) {
    return {
      ok: true,
      title: checked.length ? 'All apps match' : 'Nothing to check',
      subtitle: `${plural(checked.length, 'app')} checked${notFound}`,
      lines
    };
  }
  return {
    ok: false,
    title: 'Out of date',
    subtitle: `${plural(problems, 'problem')}${broken.length ? ` in ${plural(broken.length, 'app')}` : ''}${notFound}`,
    lines
  };
}

export function printReport({ title, subtitle, lines }) {
  printHeader(title, subtitle);
  console.log();
  for (const line of lines) console.log(line);
  console.log();
}
