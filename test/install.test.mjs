import assert from 'node:assert/strict';
import { cp, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repository = dirname(dirname(fileURLToPath(import.meta.url)));
let sandbox;
let checkout;
let home;

const run = (...args) => spawnSync(process.execPath, [join(checkout, 'src', 'setup.mjs'), ...args, '--home', home], {
  cwd: checkout, encoding: 'utf8', timeout: 60_000
});
const installed = () => join(home, '.claude', 'CLAUDE.md');
const saveConfig = async overrides => writeFile(join(checkout, 'config.json'), JSON.stringify({
  enabledHarnesses: ['claude'], disabledSkills: [], instructionOrder: [], disabledInstructions: [],
  runOnStartup: false, autoFetch: false, ...overrides
}));

before(async () => {
  sandbox = await mkdtemp(join(tmpdir(), 'ai-setup-test-'));
  checkout = join(sandbox, 'checkout');
  home = join(sandbox, 'home');
  await mkdir(join(home, '.claude'), { recursive: true });
  for (const folder of ['src', 'agents', 'skills']) await cp(join(repository, folder), join(checkout, folder), { recursive: true });
});

after(async () => { await rm(sandbox, { recursive: true, force: true }); });

test('install writes the merged instructions and verify passes', async () => {
  await saveConfig({});
  const merged = run('compose');
  assert.equal(merged.status, 0, merged.stderr);
  const result = run('install');
  assert.equal(result.status, 0, result.stderr);
  assert.equal(await readFile(installed(), 'utf8'), merged.stdout);
  assert.match(result.stdout, /Applied/);
  const verified = run('verify');
  assert.equal(verified.status, 0);
  assert.match(verified.stdout, /All apps match/);
});

test('applying twice reports that nothing changed', () => {
  const again = run('install');
  assert.equal(again.status, 0, again.stderr);
  assert.match(again.stdout, /Already up to date/);
});

test('git hooks keep custom commands and stop changing once installed', async () => {
  const hook = join(checkout, '.git', 'hooks', 'post-commit');
  const original = await readFile(hook, 'utf8');
  await writeFile(hook, original.replace('#!/bin/sh\n', '#!/bin/sh\necho custom\n\n\n\n'));
  assert.equal(run('install').status, 0);
  const settled = await readFile(hook, 'utf8');
  assert.equal(settled, original.replace('#!/bin/sh\n', '#!/bin/sh\necho custom\n'));
  assert.equal(run('install').status, 0);
  assert.equal(await readFile(hook, 'utf8'), settled);
});

test('disabling and reordering chunks changes the installed file and verify catches stale copies', async () => {
  const sections = (await readdir(join(checkout, 'agents'))).map(file => file.replace(/^\d+-|\.md$/g, ''));
  assert.ok(sections.length >= 3);
  const [first, second] = sections;
  await saveConfig({ instructionOrder: [second, first], disabledInstructions: [sections.at(-1)] });
  const stale = run('verify');
  assert.notEqual(stale.status, 0);
  assert.match(stale.stdout, /Out of date/);
  assert.match(stale.stdout, /instructions\s+differs from your choices/);
  assert.equal(run('install').status, 0);
  const text = await readFile(installed(), 'utf8');
  assert.ok(text.indexOf(`# `) >= 0);
  assert.equal(text, run('compose').stdout);
  assert.equal(run('verify').status, 0);
  await writeFile(installed(), 'tampered\n');
  assert.notEqual(run('verify').status, 0);
});

test('a previous copy is backed up before it is replaced', async () => {
  await saveConfig({});
  await writeFile(installed(), 'hand written\n');
  assert.equal(run('install').status, 0);
  const backups = join(home, '.ai-setup-backup');
  const stamps = await readdir(backups);
  const copies = await Promise.all(stamps.map(stamp => readFile(join(backups, stamp, '.claude', 'CLAUDE.md'), 'utf8').catch(() => null)));
  assert.ok(copies.includes('hand written\n'));
});

test('with every chunk disabled the installed file is removed', async () => {
  const sections = (await readdir(join(checkout, 'agents'))).map(file => file.replace(/^\d+-|\.md$/g, ''));
  await saveConfig({ disabledInstructions: sections });
  const result = run('install');
  assert.equal(result.status, 0);
  await assert.rejects(readFile(installed(), 'utf8'), { code: 'ENOENT' });
  assert.match(result.stdout, /removed because they are turned off/);
  assert.equal(run('verify').status, 0);
});

test('an invalid config.json names the file in the error', async () => {
  await writeFile(join(checkout, 'config.json'), '{ nope');
  const result = run('verify');
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /config\.json is not valid JSON/);
});

test('a corrupt state file does not block install', async () => {
  await saveConfig({});
  assert.equal(run('install').status, 0);
  const stateDir = join(home, '.ai-setup-state');
  for (const file of await readdir(stateDir)) if (file.endsWith('.json')) await writeFile(join(stateDir, file), '{ broken');
  assert.equal(run('install').status, 0);
});
