import { readFile } from 'node:fs/promises';
import { configPath, defaultConfigPath, exists } from './env.mjs';
import { writeFileAtomic } from './fsutil.mjs';
import { presets } from './presets.mjs';

const stringLists = {
  enabledHarnesses: 'a list of harness IDs',
  disabledSkills: 'a list of skill names',
  instructionOrder: 'a list of instruction names',
  disabledInstructions: 'a list of instruction names'
};
const flags = ['runOnStartup', 'autoFetch'];
const preferenceKeys = [...Object.keys(stringLists), ...flags];

export function normalizeConfig(base, local) {
  const config = { ...base, ...local };
  config.enabledHarnesses ??= Object.keys(presets);
  for (const key of Object.keys(stringLists)) {
    config[key] ??= [];
    if (!Array.isArray(config[key]) || config[key].some(item => typeof item !== 'string')) {
      throw new Error(`${key} must be ${stringLists[key]}.`);
    }
  }
  for (const key of flags) {
    if (typeof config[key] !== 'boolean') throw new Error(`${key} must be true or false.`);
  }
  return config;
}

async function readJson(path, fallback) {
  let source;
  try { source = await readFile(path, 'utf8'); }
  catch (error) {
    if (error?.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
  try { return JSON.parse(source); }
  catch (error) { throw new Error(`${path} is not valid JSON: ${error.message}`); }
}

export async function loadConfig() {
  const base = await readJson(defaultConfigPath);
  const hasUserConfig = await exists(configPath);
  const config = normalizeConfig(base, await readJson(configPath, {}));
  if (!hasUserConfig) await savePreferences(config);
  return config;
}

export function preferencesOf(config) {
  return Object.fromEntries(preferenceKeys.map(key => [key, config[key]]));
}

export async function savePreferences(config) {
  await writeFileAtomic(configPath, JSON.stringify(preferencesOf(config), null, 2) + '\n');
}

// Applies the change in memory, saves it, and restores the previous values when saving fails.
export async function updatePreferences(config, change) {
  const previous = structuredClone(preferencesOf(config));
  change(config);
  try { await savePreferences(config); }
  catch (error) {
    Object.assign(config, previous);
    throw error;
  }
}
