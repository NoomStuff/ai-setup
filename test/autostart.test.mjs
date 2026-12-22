import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, readlink, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';

const home = await mkdtemp(join(tmpdir(), 'ai-setup-autostart-'));
process.argv.push('--home', home);
const { setAutostart, startService } = await import('../src/autostart.mjs');
const { acquireWatcher, releaseWatcher, watcherPath, watcherState } = await import('../src/watcher.mjs');
const linux = process.platform === 'linux';
const systemd = linux && existsSync('/run/systemd/system');
const units = join(home, '.config', 'systemd', 'user');
const unit = join(units, 'ai-setup-watcher.service');
const link = join(units, 'default.target.wants', 'ai-setup-watcher.service');
const desktop = join(home, '.config', 'autostart', 'ai-setup-watcher.desktop');

after(() => rm(home, { recursive: true, force: true }));

test('systemd starts the updater at sign-in and replaces the old autostart file', { skip: !systemd }, async () => {
  await mkdir(dirname(desktop), { recursive: true });
  await writeFile(desktop, 'old');
  await setAutostart(true);
  await setAutostart(true);
  assert.match(await readFile(unit, 'utf8'), /^ExecStart=".+" ".+setup\.mjs" watch$/m);
  assert.equal(await readlink(link), unit);
  assert.equal(existsSync(desktop), false);
  await setAutostart(false);
  assert.equal(existsSync(unit), false);
  await assert.rejects(readlink(link), { code: 'ENOENT' });
});

test('another home folder never controls the real service', async () => {
  await setAutostart(true);
  assert.equal(await startService(), false);
  await setAutostart(false);
});

test('a process ID reused by another program does not count as the updater', { skip: !linux }, async () => {
  await mkdir(dirname(watcherPath), { recursive: true });
  await writeFile(watcherPath, JSON.stringify({ pid: 1, ready: true, version: 2 }));
  assert.equal(await watcherState(), null);
  assert.equal(await acquireWatcher(), true);
  await releaseWatcher();
});
