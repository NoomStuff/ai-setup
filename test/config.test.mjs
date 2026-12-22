import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeConfig, preferencesOf } from '../src/config.mjs';
import { harnesses, presets } from '../src/presets.mjs';

const base = { autoUpdate: false };

test('missing lists default to empty and every app is on', () => {
  const config = normalizeConfig(base, {});
  assert.deepEqual(harnesses(config).map(app => app.id), Object.keys(presets));
  assert.deepEqual(config.disabledSkills, []);
  assert.deepEqual(config.instructionOrder, []);
  assert.deepEqual(config.disabledInstructions, []);
});

test('local values override the defaults', () => {
  const config = normalizeConfig(base, { autoUpdate: true, disabledInstructions: ['hardware'] });
  assert.equal(config.autoUpdate, true);
  assert.deepEqual(config.disabledInstructions, ['hardware']);
});

test('lists must hold strings', () => {
  assert.throws(() => normalizeConfig(base, { instructionOrder: 'personality' }), /instructionOrder must be a list/);
  assert.throws(() => normalizeConfig(base, { disabledInstructions: [1] }), /disabledInstructions must be a list/);
  assert.throws(() => normalizeConfig(base, { disabledSkills: {} }), /disabledSkills must be a list/);
});

test('flags must be booleans', () => {
  assert.throws(() => normalizeConfig(base, { autoUpdate: 'yes' }), /autoUpdate must be true or false/);
});

test('the two older update settings carry over as one', () => {
  const config = normalizeConfig(base, { runOnStartup: true, autoFetch: false });
  assert.equal(config.autoUpdate, true);
  assert.equal('runOnStartup' in config, false);
  assert.equal(normalizeConfig(base, { runOnStartup: false, autoFetch: false }).autoUpdate, false);
  assert.equal(normalizeConfig(base, { autoFetch: true, autoUpdate: false }).autoUpdate, false);
});

test('an older app list keeps its choices, drops removed apps and turns new ones on', () => {
  const config = normalizeConfig(base, { enabledHarnesses: ['agents', 'claude', 'codex', 'opencode', 'zcode', 'roo', 'windsurf'] });
  assert.deepEqual(harnesses(config).map(app => app.id), ['agents', 'claude', 'codex', 'opencode', 'pi', 'zcode']);
  assert.equal('enabledHarnesses' in config, false);
});

test('preferencesOf keeps only saved keys', () => {
  const saved = preferencesOf({ ...normalizeConfig(base, {}), leftover: 1 });
  assert.equal('leftover' in saved, false);
  assert.deepEqual(Object.keys(saved).sort(), [
    'autoUpdate', 'disabledApps', 'disabledInstructions', 'disabledSkills', 'instructionOrder'
  ]);
});
