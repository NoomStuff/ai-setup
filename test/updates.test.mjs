import assert from 'node:assert/strict';
import { appendFile, cp, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repository = dirname(dirname(fileURLToPath(import.meta.url)));
let sandbox;
let author;
let checkout;
let home;

function git(cwd, ...args) {
  const result = spawnSync('git', ['-c', 'user.name=test', '-c', 'user.email=test@example.com', ...args], { cwd, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}
const run = command => spawnSync(process.execPath, [join(checkout, 'src', 'setup.mjs'), command, '--home', home], {
  cwd: checkout, encoding: 'utf8', timeout: 60_000
});
const update = () => run('update');
const skill = (base, name) => join(base, 'skills', name, 'SKILL.md');
const installedSkill = name => readFile(join(home, '.claude', 'skills', name, 'SKILL.md'), 'utf8');
async function publish(name, text) {
  await appendFile(skill(author, name), `${text}\n`);
  git(author, 'commit', '-qam', text);
  git(author, 'push', '-q');
}

before(async () => {
  sandbox = await mkdtemp(join(tmpdir(), 'ai-setup-updates-'));
  author = join(sandbox, 'author');
  checkout = join(sandbox, 'checkout');
  home = join(sandbox, 'home');
  await mkdir(join(home, '.claude'), { recursive: true });
  await mkdir(author);
  for (const folder of ['src', 'agents', 'skills']) await cp(join(repository, folder), join(author, folder), { recursive: true });
  await writeFile(join(author, '.gitignore'), 'config.json\n');
  git(author, 'init', '-q', '-b', 'main');
  git(author, 'config', 'core.autocrlf', 'false');
  git(author, 'add', '-A');
  git(author, 'commit', '-qm', 'Start');
  git(sandbox, 'init', '-q', '--bare', '-b', 'main', 'remote.git');
  git(author, 'remote', 'add', 'origin', join(sandbox, 'remote.git'));
  git(author, 'push', '-qu', 'origin', 'main');
  git(sandbox, 'clone', '-q', '-c', 'core.autocrlf=false', 'remote.git', 'checkout');
  await writeFile(join(checkout, 'config.json'), JSON.stringify({
    disabledApps: ['agents'], disabledSkills: [], instructionOrder: [], disabledInstructions: [], autoUpdate: false
  }));
  assert.equal(update().status, 0);
});

after(async () => { await rm(sandbox, { recursive: true, force: true, maxRetries: 5 }); });

test('update pulls new commits and installs them', async () => {
  await publish('pr', 'Newer pr skill');
  const result = update();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Pulled 1 commit\n\s+Newer pr skill/);
  assert.match(result.stdout, /Claude Code\n.*\n\s+skills\s+updated pr/);
  assert.match(await installedSkill('pr'), /Newer pr skill/);
});

test('an automatic round pulls and applies, then stays quiet', async () => {
  await publish('pr', 'Pushed from elsewhere');
  assert.match(run('sync').stdout, /Pulled 1 commit and applied/);
  assert.match(await installedSkill('pr'), /Pushed from elsewhere/);
  const quiet = run('sync');
  assert.equal(quiet.stdout + quiet.stderr, '');
});

test('an automatic round repairs installed files', async () => {
  await rm(join(home, '.claude', 'skills', 'pr'), { recursive: true });
  assert.match(run('sync').stdout, /Applied/);
  assert.match(await installedSkill('pr'), /Pushed from elsewhere/);
});

test('an automatic round leaves uncommitted edits alone but still pulls', async () => {
  await appendFile(skill(checkout, 'preview'), 'Half finished\n');
  assert.equal(run('sync').stdout, '');
  assert.doesNotMatch(await installedSkill('preview'), /Half finished/);
  await publish('pr', 'Pushed during an edit');
  assert.match(run('sync').stdout, /Pulled 1 commit/);
  assert.match(await installedSkill('pr'), /Pushed during an edit/);
  git(checkout, 'checkout', '--', 'skills/preview');
});

test('uncommitted edits to other files survive a pull', async () => {
  await appendFile(skill(checkout, 'yeet'), 'Local edit\n');
  await publish('pr', 'Another pr change');
  const result = update();
  assert.match(result.stdout, /Pulled 1 commit/);
  assert.match(await installedSkill('pr'), /Another pr change/);
  assert.match(await installedSkill('yeet'), /Local edit/);
});

test('an update that touches edited files is refused, named and not called up to date', async () => {
  await publish('yeet', 'Remote yeet change');
  const result = update();
  assert.match(result.stdout, /Not pulled/);
  assert.match(result.stdout, /skills\/yeet\/SKILL\.md/);
  assert.doesNotMatch(result.stdout, /Already up to date/);
  assert.match(await readFile(skill(checkout, 'yeet'), 'utf8'), /Local edit/);
});

test('diverged branches are left alone', () => {
  git(checkout, 'commit', '-qam', 'Local commit');
  const head = git(checkout, 'rev-parse', 'HEAD');
  assert.match(update().stdout, /both this copy and the remote\s+have new commits/);
  assert.equal(git(checkout, 'rev-parse', 'HEAD'), head);
});

test('an unreachable remote is reported', () => {
  git(checkout, 'remote', 'set-url', 'origin', join(sandbox, 'missing.git'));
  assert.match(update().stdout, /Could not check for updates/);
});
