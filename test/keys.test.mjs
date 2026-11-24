import assert from 'node:assert/strict';
import { test } from 'node:test';
import { popKey } from '../src/tui.mjs';

function keysFrom(...chunks) {
  const buffer = { buf: '' };
  const keys = [];
  for (const chunk of chunks) {
    buffer.buf += chunk;
    let key;
    while ((key = popKey(buffer)) !== null) keys.push(key);
  }
  return { keys, rest: buffer.buf };
}

test('plain arrows, home and end', () => {
  assert.deepEqual(keysFrom('\x1b[A\x1b[B\x1b[C\x1b[D\x1b[H\x1b[F').keys, ['up', 'down', 'right', 'left', 'home', 'end']);
  assert.deepEqual(keysFrom('\x1bOA\x1bOB').keys, ['up', 'down']);
});

test('shift arrows reorder, other modified keys are dropped instead of blocking input', () => {
  assert.deepEqual(keysFrom('\x1b[1;2A\x1b[1;2B').keys, ['shift-up', 'shift-down']);
  assert.deepEqual(keysFrom('\x1b[1;5A\x1b[1;3C').keys, ['unknown', 'unknown']);
  const afterCtrlArrow = keysFrom('\x1b[1;5Aq');
  assert.deepEqual(afterCtrlArrow.keys, ['unknown', 'q']);
  assert.equal(afterCtrlArrow.rest, '');
});

test('page keys and shift-tab', () => {
  assert.deepEqual(keysFrom('\x1b[5~\x1b[6~\x1b[3~\x1b[Z').keys, ['pgup', 'pgdn', 'unknown', 'shift-tab']);
});

test('a sequence split across reads waits for the rest', () => {
  const first = keysFrom('\x1b[1;');
  assert.deepEqual(first.keys, []);
  assert.deepEqual(keysFrom('\x1b[1;', '2A').keys, ['shift-up']);
});

test('an unparseable escape sequence is discarded', () => {
  assert.deepEqual(keysFrom('\x1b[?q').keys, ['unknown', '?', 'q']);
});
