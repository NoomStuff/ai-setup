import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import {
  arrangeInstructions,
  composeInstructions,
  loadInstructionChunks,
  movedOrder,
  orderChunks,
  parseChunk,
  toggledDisabled
} from '../src/instructions.mjs';

const chunk = (id, text = `# ${id}\n\nBody of ${id}.`) => ({ id, file: `${id}.md`, title: id, text });
const chunks = [chunk('alpha'), chunk('beta'), chunk('gamma')];
const config = (overrides = {}) => ({ instructionOrder: [], disabledInstructions: [], ...overrides });
const ids = list => list.map(item => item.id);

async function withDirectory(files, run) {
  const dir = await mkdtemp(join(tmpdir(), 'ai-setup-chunks-'));
  try {
    for (const [name, content] of Object.entries(files)) await writeFile(join(dir, name), content);
    await run(dir);
  } finally { await rm(dir, { recursive: true, force: true }); }
}

test('parseChunk drops the numeric prefix and reads the first heading as the title', () => {
  const parsed = parseChunk('10-general-info.md', '# General info:\r\n\r\nBody\r\n');
  assert.deepEqual(parsed, { id: 'general-info', file: '10-general-info.md', title: 'General info', text: '# General info:\n\nBody' });
});

test('parseChunk copes with an escaped heading and falls back to the file name', () => {
  assert.equal(parseChunk('10-introduction.md', '\\# Introduction\n\nBody').title, 'Introduction');
  assert.equal(parseChunk('notes.md', 'no heading').title, 'Notes');
  assert.equal(parseChunk('writing-patterns.md', 'no heading').title, 'Writing patterns');
});

test('parseChunk skips files that are not chunks', () => {
  assert.equal(parseChunk('notes.txt', '# x'), null);
  assert.equal(parseChunk('.hidden.md', '# x'), null);
});

test('chunks load in numeric file order, not text order', async () => {
  await withDirectory({ '10-ten.md': '# Ten', '9-nine.md': '# Nine', '2-two.md': '# Two', 'readme.txt': 'ignored', 'empty.md': '  \n' }, async dir => {
    assert.deepEqual(ids(await loadInstructionChunks(dir)), ['two', 'nine', 'ten']);
  });
});

test('two files with the same name after the prefix are rejected', async () => {
  await withDirectory({ '10-same.md': '# A', '20-same.md': '# B' }, async dir => {
    await assert.rejects(loadInstructionChunks(dir), /share the name "same"/);
  });
});

test('a missing or empty directory is an error', async () => {
  await assert.rejects(loadInstructionChunks(join(tmpdir(), 'ai-setup-does-not-exist')), /no instruction files/);
  await withDirectory({}, async dir => {
    await assert.rejects(loadInstructionChunks(dir), /no instruction files/);
  });
});

test('orderChunks keeps the saved order, appends unknown chunks and ignores stale ids', () => {
  assert.deepEqual(ids(orderChunks(chunks, [])), ['alpha', 'beta', 'gamma']);
  assert.deepEqual(ids(orderChunks(chunks, ['gamma', 'deleted', 'alpha'])), ['gamma', 'alpha', 'beta']);
  assert.deepEqual(ids(orderChunks(chunks, ['beta', 'beta'])), ['beta', 'alpha', 'gamma']);
});

test('composeInstructions joins enabled chunks in order with one blank line', () => {
  const merged = composeInstructions(chunks, config({ instructionOrder: ['gamma', 'alpha', 'beta'], disabledInstructions: ['alpha'] }));
  assert.equal(merged, '# gamma\n\nBody of gamma.\n\n# beta\n\nBody of beta.\n');
});

test('composeInstructions is empty when every chunk is disabled', () => {
  assert.equal(composeInstructions(chunks, config({ disabledInstructions: ['alpha', 'beta', 'gamma'] })), '');
});

test('arrangeInstructions flags disabled chunks', () => {
  const arranged = arrangeInstructions(chunks, config({ disabledInstructions: ['beta'] }));
  assert.deepEqual(arranged.map(item => [item.id, item.enabled]), [['alpha', true], ['beta', false], ['gamma', true]]);
});

test('movedOrder swaps neighbours and stops at the ends', () => {
  assert.deepEqual(movedOrder(chunks, config(), 'beta', -1), ['beta', 'alpha', 'gamma']);
  assert.deepEqual(movedOrder(chunks, config(), 'beta', 1), ['alpha', 'gamma', 'beta']);
  assert.deepEqual(movedOrder(chunks, config(), 'alpha', -1), ['alpha', 'beta', 'gamma']);
  assert.deepEqual(movedOrder(chunks, config(), 'gamma', 1), ['alpha', 'beta', 'gamma']);
});

test('toggledDisabled flips one id and drops unknown ids', () => {
  assert.deepEqual(toggledDisabled(chunks, config({ disabledInstructions: ['gone'] }), 'beta'), ['beta']);
  assert.deepEqual(toggledDisabled(chunks, config({ disabledInstructions: ['beta'] }), 'beta'), []);
});

test('the shipped chunks load and none is empty', async () => {
  const shipped = await loadInstructionChunks();
  assert.ok(shipped.length > 0);
  for (const item of shipped) assert.ok(item.text.length > 0, `${item.file} is empty`);
});
