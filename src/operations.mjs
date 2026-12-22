import { access, readFile, readdir, rm, stat } from 'node:fs/promises';
import { constants } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { exists, home, root, scriptPath, sourceSkills, statePath, timestamp } from './env.mjs';
import { backup, ensureDir, removeEmptyParents, replace, replaceWithText, sameContent, sameText, writeFileAtomic } from './fsutil.mjs';
import { harnesses, harnessWillInstall, targetPath } from './presets.mjs';
import { loadConfig } from './config.mjs';
import { composeInstructions, loadInstructionChunks } from './instructions.mjs';
import { acquireWatcher, readyWatcher, releaseWatcher, waitForNextFetch } from './watcher.mjs';
import { applyReport, printReport, verifyReport } from './reports.mjs';
import { pullUpdates } from './updates.mjs';

export async function sourceSkillNames() {
  const entries = await readdir(sourceSkills, { withFileTypes: true });
  const names = entries.filter(entry => entry.isDirectory() && entry.name !== '.system').map(entry => entry.name);
  if (!names.length) throw new Error('The skills directory contains no skills.');
  for (const name of names) await access(join(sourceSkills, name, 'SKILL.md'), constants.R_OK);
  return names;
}

async function readState() {
  try {
    const state = JSON.parse(await readFile(statePath, 'utf8'));
    return Array.isArray(state?.managedPaths) ? state : null;
  } catch { return null; }
}

async function installPlan(config) {
  const skillNames = (await sourceSkillNames()).filter(name => !config.disabledSkills.includes(name));
  const instructions = composeInstructions(await loadInstructionChunks(), config);
  const activeHarnesses = [];
  const skippedHarnesses = [];
  for (const harness of harnesses(config)) {
    if (await harnessWillInstall(harness)) activeHarnesses.push(harness);
    else skippedHarnesses.push(harness);
  }
  const managedPaths = activeHarnesses.flatMap(harness => [
    ...(harness.instructions && instructions ? [targetPath(harness.instructions)] : []),
    ...(harness.skills ? skillNames.map(skill => join(targetPath(harness.skills), skill)) : [])
  ]);
  return { skillNames, instructions, activeHarnesses, skippedHarnesses, managedPaths };
}

// True when everything installed matches the choices and nothing turned off is still installed.
export async function isApplied(config) {
  if (!await readState()) return false;
  return (await checkInstalled(config)).ok;
}

export async function install(config, { quiet = false } = {}) {
  const { skillNames, instructions, activeHarnesses, skippedHarnesses } = await installPlan(config);
  const backupRoot = join(home, '.ai-setup-backup', timestamp());
  const results = [];
  const managedPaths = [];
  for (const harness of activeHarnesses) {
    const result = { harness };
    if (harness.instructions && instructions) {
      const path = targetPath(harness.instructions);
      result.instructions = { path, change: await replaceWithText(instructions, path, backupRoot) };
      managedPaths.push(path);
    }
    if (harness.skills) {
      const path = targetPath(harness.skills);
      await ensureDir(path);
      const skills = { path, added: [], updated: [], unchanged: [] };
      for (const skill of skillNames) {
        const skillPath = join(path, skill);
        skills[await replace(join(sourceSkills, skill), skillPath, backupRoot)].push(skill);
        managedPaths.push(skillPath);
      }
      result.skills = skills;
    }
    results.push(result);
  }
  const removed = [];
  for (const previousPath of (await readState())?.managedPaths ?? []) {
    if (managedPaths.includes(previousPath)) continue;
    if (await exists(previousPath)) {
      await backup(previousPath, backupRoot);
      await rm(previousPath, { recursive: true, force: true });
      removed.push(previousPath);
    }
    await removeEmptyParents(previousPath);
  }
  await writeFileAtomic(statePath, JSON.stringify({ version: 1, repository: root, managedPaths }, null, 2) + '\n');
  await configureHooks(config);
  await setAutostart(config.runOnStartup, config.autoFetch);
  const summary = { results, skippedHarnesses, removed, backupRoot, backupExists: await exists(backupRoot) };
  if (!quiet) printReport(applyReport(summary));
  return summary;
}

export async function update(config, { quiet = false } = {}) {
  const pull = await pullUpdates();
  const summary = { ...await install(config, { quiet: true }), pull };
  if (!quiet) printReport(applyReport(summary));
  return summary;
}

// Compares every installed target with what an apply would write. State is 'ok', 'missing' or 'outdated'.
export async function checkInstalled(config) {
  const { skillNames, instructions, activeHarnesses, skippedHarnesses, managedPaths } = await installPlan(config);
  const stateOf = async (path, matches) => !await exists(path) ? 'missing' : (await matches() ? 'ok' : 'outdated');
  const checked = [];
  for (const harness of activeHarnesses) {
    const items = [];
    if (harness.instructions && instructions) {
      const path = targetPath(harness.instructions);
      items.push({ kind: 'instructions', name: 'instructions', path, state: await stateOf(path, () => sameText(instructions, path)) });
    }
    if (harness.skills) for (const skill of skillNames) {
      const path = join(targetPath(harness.skills), skill);
      items.push({ kind: 'skill', name: skill, path, state: await stateOf(path, () => sameContent(join(sourceSkills, skill), path)) });
    }
    checked.push({ harness, items });
  }
  const leftovers = [];
  for (const path of (await readState())?.managedPaths ?? []) {
    if (!managedPaths.includes(path) && await exists(path)) leftovers.push(path);
  }
  const ok = leftovers.length === 0 && checked.every(app => app.items.every(item => item.state === 'ok'));
  return { checked, skipped: skippedHarnesses, leftovers, ok };
}

export async function verify(config) {
  const report = await checkInstalled(config);
  printReport(verifyReport(report));
  if (!report.ok) throw new Error('Installed files are out of date. Run "install" to fix them.');
  return report;
}

export async function lastAppliedAt() {
  const info = await stat(statePath).catch(() => null);
  return info ? info.mtime : null;
}

// pending is true when saved choices, the repository or its remote differ from what is installed.
// Leave updates out while the remote has not been checked yet.
export async function applyStatus(config, updates) {
  const [at, applied] = await Promise.all([lastAppliedAt().catch(() => null), isApplied(config).catch(() => null)]);
  if (!at) return { text: 'Not applied yet. Choose Apply setup.', pending: true };
  const ago = formatAgo(at);
  if (applied === false) return { text: `Changes not applied yet. Choose Apply setup. Last applied ${ago}.`, pending: true };
  if (updates?.behind) return { text: `${updates.behind} new ${updates.behind === 1 ? 'commit' : 'commits'} to pull. Choose Apply setup. Last applied ${ago}.`, pending: true };
  if (updates?.problem) return { text: `Applied ${ago}. ${updates.problem}`, pending: true };
  if (applied === true && updates) return { text: `Up to date. Applied ${ago}.`, pending: false };
  return { text: `Applied ${ago}.${updates ? '' : ' Checking for updates.'}`, pending: false };
}

export function formatAgo(date, now = new Date()) {
  const seconds = Math.max(0, Math.floor((now - date) / 1000));
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return date.toLocaleDateString();
}

export function git(...gitArgs) {
  const result = spawnSync('git', gitArgs, { cwd: root, encoding: 'utf8', windowsHide: true, timeout: 30_000 });
  if (result.status !== 0) throw new Error((result.error?.message || result.stderr || result.stdout || `git ${gitArgs.join(' ')} failed`).trim());
  return result.stdout.trim();
}

export async function configureHooks(config) {
  const markerStart = '# ai-setup managed start';
  const markerEnd = '# ai-setup managed end';
  const invocation = `"${process.execPath.replaceAll('\\', '/')}" "${scriptPath.replaceAll('\\', '/')}" install --home "${home.replaceAll('\\', '/')}"`;
  for (const name of ['post-commit', 'post-merge', 'post-rewrite']) {
    const path = join(root, '.git', 'hooks', name);
    const current = await readFile(path, 'utf8').catch(() => '#!/bin/sh\n');
    const custom = current.replace(new RegExp(`\\n?${markerStart}[\\s\\S]*?${markerEnd}\\n?`, 'g'), '\n').trimEnd();
    const content = `${custom}\n\n${markerStart}\n${invocation}\n${markerEnd}\n`;
    // Windows refuses to replace a hook while it runs, and these hooks run this code.
    if (content !== current) await writeFileAtomic(path, content, 0o755);
  }
}

export function startupFiles() {
  return {
    windows: join(home, 'AppData', 'Roaming', 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Startup', 'AI Setup Watcher.cmd'),
    macos: join(home, 'Library', 'LaunchAgents', 'dev.ai-setup.watcher.plist'),
    linux: join(home, '.config', 'autostart', 'ai-setup-watcher.desktop')
  };
}

export function xmlEscape(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

export async function setAutostart(enabled, autoFetch = false) {
  const files = startupFiles();
  for (const path of Object.values(files)) await rm(path, { force: true });
  if (!enabled) return;

  let path;
  let content;
  const startupCommand = autoFetch ? 'watch' : 'install';
  if (process.platform === 'win32') {
    path = files.windows;
    content = `@echo off\r\n"${process.execPath}" "${scriptPath}" ${autoFetch ? 'background' : startupCommand}\r\n`;
  } else if (process.platform === 'darwin') {
    path = files.macos;
    content = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
<key>Label</key><string>dev.ai-setup.watcher</string>
<key>ProgramArguments</key><array><string>${xmlEscape(process.execPath)}</string><string>${xmlEscape(scriptPath)}</string><string>${startupCommand}</string></array>
<key>RunAtLoad</key><true/>${autoFetch ? '<key>KeepAlive</key><true/>' : ''}
</dict></plist>
`;
  } else {
    path = files.linux;
    const quote = value => `"${value.replaceAll('\\', '\\\\').replaceAll('"', '\\"')}"`;
    content = `[Desktop Entry]\nType=Application\nName=AI Setup\nExec=${quote(process.execPath)} ${quote(scriptPath)} ${startupCommand}\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;
  }
  await writeFileAtomic(path, content, 0o755);
}

export async function watch(config) {
  if (!config.autoFetch) throw new Error('Auto background updates are turned off.');
  if (!await acquireWatcher()) return;
  try {
    const interval = 15 * 60_000;
    await install(config, { quiet: true });
    await readyWatcher();
    console.log(`Applied local files. Watching for updates every ${interval / 60_000} minutes. Press Ctrl+C to stop.`);
    while (true) {
      try {
        if (git('status', '--porcelain')) throw new Error('Repository has local changes. Skipping pull.');
        const pull = await pullUpdates();
        const pulled = pull.commits.length > 0;
        // Local commits, branch switches and config edits never pull anything, so compare targets too.
        const current = await loadConfig();
        if (pulled || !await isApplied(current)) {
          await install(current, { quiet: true });
          console.log(`[${new Date().toLocaleString()}] ${pulled ? 'Pulled and applied' : 'Applied'} ${git('rev-parse', '--short=8', 'HEAD')}.`);
        }
        if (pull.problem) throw new Error(pull.problem);
      } catch (error) { console.error(`[${new Date().toLocaleString()}] ${error.message}`); }
      if (!await waitForNextFetch(interval)) break;
    }
  } finally { await releaseWatcher(); }
}
