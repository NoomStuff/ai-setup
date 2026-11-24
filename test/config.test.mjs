import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig, preferencesOf } from '../src/config.mjs';
import { presets } from '../src/presets.mjs';

const base = { runOnStartup: false, autoFetch: false };

test('missing lists default to empty and all harnesses are enabled', () => {
  const config = normalizeConfig(base, {});
  assert.deepEqual(config.enabledHarnesses, Object.keys(presets));
  assert.deepEqual(config.disabledSkills, []);
  assert.deepEqual(config.instructionOrder, []);
  assert.deepEqual(config.disabledInstructions, []);
});

test('local values override the defaults', () => {
  const config = normalizeConfig(base, { autoFetch: true, disabledInstructions: ['hardware'] });
  assert.equal(config.autoFetch, true);
  assert.deepEqual(config.disabledInstructions, ['hardware']);
});

test('lists must hold strings', () => {
  assert.throws(() => normalizeConfig(base, { instructionOrder: 'personality' }), /instructionOrder must be a list/);
  assert.throws(() => normalizeConfig(base, { disabledInstructions: [1] }), /disabledInstructions must be a list/);
  assert.throws(() => normalizeConfig(base, { disabledSkills: {} }), /disabledSkills must be a list/);
});

test('flags must be booleans', () => {
  assert.throws(() => normalizeConfig(base, { autoFetch: 'yes' }), /autoFetch must be true or false/);
  assert.throws(() => normalizeConfig({}, {}), /runOnStartup must be true or false/);
});

test('preferencesOf keeps only saved keys', () => {
  const saved = preferencesOf({ ...normalizeConfig(base, {}), leftover: 1 });
  assert.equal('leftover' in saved, false);
  assert.deepEqual(Object.keys(saved).sort(), [
    'autoFetch', 'disabledInstructions', 'disabledSkills', 'enabledHarnesses', 'instructionOrder', 'runOnStartup'
  ]);
});
