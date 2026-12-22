import { open, readFile, rm, writeFile, mkdir } from 'node:fs/promises';
import { openSync, closeSync } from 'node:fs';
import { spawn, spawnSync } from 'node:child_process';
import { basename, dirname } from 'node:path';
import { startService } from './autostart.mjs';
import { home, root, scriptPath, statePath, watcherLogPath } from './env.mjs';

// Raise this when the background loop itself changes, so running copies get replaced.
const watcherVersion = 2;
export const watcherPath = `${statePath}.watcher`;
const stopPath = `${watcherPath}.stop`;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function watcherState() {
  let state;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      state = JSON.parse(await readFile(watcherPath, 'utf8'));
      break;
    } catch (error) {
      if (error.code === 'ENOENT') return null;
      if (!(error instanceof SyntaxError) || attempt === 9) throw error;
      await delay(50);
    }
  }
  if (!state) return null;
  if (process.platform === 'win32') {
    const result = spawnSync('tasklist.exe', ['/FI', `PID eq ${state.pid}`, '/FO', 'CSV', '/NH'],
      { windowsHide: true, encoding: 'utf8', timeout: 5000 });
    if (result.status !== 0) throw new Error('Could not check whether automatic updates are running.');
    return result.stdout.split('\n').some(line => line.split(',')[1] === `"${state.pid}"`) ? state : null;
  }
  // A shutdown leaves this file behind, and after a reboot its process ID can belong to another program.
  if (process.platform === 'linux') {
    const commandLine = await readFile(`/proc/${state.pid}/cmdline`, 'utf8').catch(() => '');
    return commandLine.includes(basename(scriptPath)) ? state : null;
  }
  try { process.kill(state.pid, 0); }
  catch (error) {
    if (error.code !== 'ESRCH') throw error;
    return null;
  }
  return state;
}

export async function acquireWatcher() {
  await mkdir(dirname(watcherPath), { recursive: true });
  let file;
  try { file = await open(watcherPath, 'wx'); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    if (await watcherState()) return false;
    await rm(watcherPath, { force: true });
    try { file = await open(watcherPath, 'wx'); }
    catch (retryError) {
      if (retryError.code === 'EEXIST') return false;
      throw retryError;
    }
  }
  try {
    await file.writeFile(JSON.stringify({ pid: process.pid, ready: false, version: watcherVersion }));
    await rm(stopPath, { force: true });
  } finally { await file.close(); }
  return true;
}

export async function readyWatcher() {
  await writeFile(watcherPath, JSON.stringify({ pid: process.pid, ready: true, version: watcherVersion }));
}

export async function releaseWatcher() {
  await rm(watcherPath, { force: true });
  await rm(stopPath, { force: true });
}

export async function waitForNextFetch(interval) {
  const deadline = Date.now() + interval;
  do {
    if (await readFile(stopPath, 'utf8').catch(() => '') === String(process.pid)) return false;
    await delay(Math.min(1000, Math.max(0, deadline - Date.now())));
  } while (Date.now() < deadline);
  return true;
}

// Git hooks set GIT_* variables for their own run. A process that outlives the hook must not keep them.
const spawnDetached = (command, stdio) => spawn(process.execPath, [scriptPath, command, '--home', home], {
  cwd: root, detached: true, windowsHide: true, stdio,
  env: Object.fromEntries(Object.entries(process.env).filter(([key]) => !key.startsWith('GIT_')))
});

// Starts the updater when it is missing or from an older version. This does not wait for it,
// because that older updater may itself be waiting for the current process.
export async function ensureWatcher() {
  if ((await watcherState())?.version === watcherVersion) return;
  spawnDetached('background', 'ignore').unref();
}

export async function startWatcher() {
  let existing = await watcherState();
  if (existing && existing.version !== watcherVersion) {
    await stopWatcher();
    existing = null;
  }
  if (existing?.ready) return;
  await mkdir(dirname(watcherLogPath), { recursive: true });
  const log = openSync(watcherLogPath, 'a');
  let child;
  let failure;
  try {
    if (!existing && !await startService()) child = spawnDetached('watch', ['ignore', log, log]);
    child?.on('error', error => { failure = error; });
    child?.unref();
  } finally { closeSync(log); }
  for (let attempt = 0; attempt < 100; attempt++) {
    if (failure) throw failure;
    if ((await watcherState())?.ready) return;
    if (child && child.exitCode !== null) break;
    await delay(100);
  }
  throw new Error(`Automatic updates failed to start. See ${watcherLogPath}`);
}

export async function stopWatcher() {
  const state = await watcherState();
  if (!state) return;
  await writeFile(stopPath, String(state.pid));
  for (let attempt = 0; attempt < 100; attempt++) {
    if ((await watcherState())?.pid !== state.pid) return;
    await delay(100);
  }
  throw new Error(`Automatic updates have not stopped yet. See ${watcherLogPath}`);
}
