import { savePreferences } from './config.mjs';
import { setAutostart } from './operations.mjs';
import { startWatcher, stopWatcher } from './watcher.mjs';

export async function toggleAutoUpdate(config) {
  const previous = config.autoUpdate;
  config.autoUpdate = !previous;
  try {
    await savePreferences(config);
    await setAutostart(config.autoUpdate);
    if (config.autoUpdate) await startWatcher();
    else await stopWatcher();
  } catch (error) {
    config.autoUpdate = previous;
    await savePreferences(config);
    await setAutostart(config.autoUpdate);
    if (!previous) await stopWatcher();
    throw error;
  }
}
