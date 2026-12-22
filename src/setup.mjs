#!/usr/bin/env node
import { stdin as input, stdout as output } from 'node:process';
import { args, command } from './env.mjs';
import { loadConfig } from './config.mjs';
import { install, sourceSkillNames, sync, update, watch } from './operations.mjs';
import { arrangeInstructions, composeInstructions, instructionInfoFor, loadInstructionChunks } from './instructions.mjs';
import { harnessIsInstalled, presets } from './presets.mjs';
import { menuPrompt } from './prompt.mjs';
import { menuTui } from './tui.mjs';
import { ensureWatcher, startWatcher } from './watcher.mjs';
import { dim, green, harnessStatus, printHeader, printInstructionOptions, printSkillOptions, skillInfoFor } from './ui.mjs';

async function menu(config) {
  if (config.autoUpdate) ensureWatcher().catch(() => { /* the menu works without it */ });
  const noTui = args.includes('--no-tui');
  if (!noTui && (input.isTTY ?? false) && (output.isTTY ?? false) && typeof input.setRawMode === 'function') {
    try {
      await menuTui(config);
      return;
    } catch (error) {
      console.error(`Fullscreen menu unavailable (${error.message}), using basic menu.`);
    }
  }
  await menuPrompt(config);
}

try {
  const config = await loadConfig();
  if (command === 'menu') await menu(config);
  else if (command === 'install') {
    if (!process.env.AI_SETUP_PULLING) {
      const json = args.includes('--json');
      const summary = await install(config, { quiet: json });
      if (json) process.stdout.write(JSON.stringify(summary));
      if (config.autoUpdate) await ensureWatcher();
    }
  }
  else if (command === 'update') await update(config);
  else if (command === 'sync') await sync(config);
  else if (command === 'watch') await watch(config);
  else if (command === 'background') {
    if (!config.autoUpdate) throw new Error('Automatic updates are turned off.');
    await startWatcher();
  }
  else if (command === 'compose') process.stdout.write(composeInstructions(await loadInstructionChunks(), config));
  else if (command === 'list') {
    const rows = [];
    for (const [id, harness] of Object.entries(presets)) {
      const found = await harnessIsInstalled(harness);
      rows.push({
        key: id,
        name: harness.name,
        enabled: !config.disabledApps.includes(id) && (found || harness.always === true),
        found,
        always: harness.always === true
      });
    }
    printHeader('Apps', `${rows.filter(row => row.enabled).length} enabled of ${rows.length}`);
    const nameWidth = Math.max(...rows.map(row => row.name.length));
    for (const row of rows) {
      const box = row.enabled ? green('[x]') : dim('[ ]');
      console.log(`  ${box}  ${row.name.padEnd(nameWidth)}  ${harnessStatus(row)}  ${dim(row.key)}`);
    }
    console.log();
    const allSkills = await sourceSkillNames();
    const info = skillInfoFor(config, allSkills);
    printHeader('Skills', info.detail);
    printSkillOptions(allSkills.map((name, index) => ({
      key: index + 1,
      name,
      enabled: !config.disabledSkills.includes(name)
    })));
    const chunks = await loadInstructionChunks();
    printHeader('Instructions', instructionInfoFor(config, chunks).detail);
    printInstructionOptions(arrangeInstructions(chunks, config).map((chunk, index) => ({ key: index + 1, ...chunk })));
  }
  else throw new Error(`Unknown command "${command}".`);
} catch (error) {
  if (error?.name !== 'AbortError') {
    console.error(`ai-setup: ${error.message}`);
    process.exitCode = 1;
  }
}
