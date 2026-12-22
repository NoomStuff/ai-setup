import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { harnesses, harnessIsInstalled, harnessWillInstall, presets } from './presets.mjs';
import { savePreferences, updatePreferences } from './config.mjs';
import { toggleAutoFetch } from './preferences.mjs';
import { applyStatus, checkInstalled, setAutostart, sourceSkillNames, update } from './operations.mjs';
import { checkUpdates } from './updates.mjs';
import { printReport, verifyReport } from './reports.mjs';
import { arrangeInstructions, instructionInfoFor, loadInstructionChunks, movedOrder, toggledDisabled } from './instructions.mjs';
import { ask, menuItems, printHarnessOptions, printHeader, printInstructionOptions, printOptions, printSkillOptions, skillInfoFor, sym } from './ui.mjs';

export async function chooseHarnesses(config, prompt) {
  const ids = Object.keys(presets);
  const rows = [];
  for (const [index, id] of ids.entries()) {
    rows.push({
      key: index + 1,
      name: presets[id].name,
      enabled: config.enabledHarnesses.includes(id),
      found: await harnessIsInstalled(presets[id]),
      always: presets[id].always === true
    });
  }
  for (const row of rows) row.enabled &&= row.found || row.always;
  printHeader('Choose apps', `${rows.filter(row => row.enabled).length} enabled. Only apps found on this machine can be enabled.`);
  printHarnessOptions(rows);
  const rawHarness = await ask(prompt, 'Toggle numbers with commas, "all" enables every app found here, "none" disables them, Enter keeps this selection: ');
  if (rawHarness === null) return;
  const answer = rawHarness.trim().toLowerCase();
  if (!answer) return;
  let enabled;
  const available = rows.map(row => row.found || row.always);
  if (answer === 'all') enabled = [...ids];
  else if (answer === 'none') enabled = ids.filter((id, index) => !available[index] && config.enabledHarnesses.includes(id));
  else {
    const indexes = answer.split(',').map(value => Number(value.trim()) - 1);
    if (!indexes.length || indexes.some(index => !ids[index])) throw new Error('Enter valid numbers separated by commas.');
    const missing = indexes.find(index => !available[index]);
    if (missing !== undefined) throw new Error(`${presets[ids[missing]].name} was not found on this machine.`);
    const selected = new Set(config.enabledHarnesses);
    for (const index of indexes) selected.has(ids[index]) ? selected.delete(ids[index]) : selected.add(ids[index]);
    enabled = ids.filter(id => selected.has(id));
  }
  await updatePreferences(config, draft => { draft.enabledHarnesses = enabled; });
  const enabledCount = ids.filter((id, index) => available[index] && config.enabledHarnesses.includes(id)).length;
  console.log(`\nSaved ${sym.dot} ${enabledCount} enabled`);
}

export async function chooseSkills(config, prompt, allSkills = null) {
  const names = allSkills ?? await sourceSkillNames();
  const rows = names.map((name, index) => ({
    key: index + 1,
    name,
    enabled: !config.disabledSkills.includes(name)
  }));
  const enabledCount = rows.filter(row => row.enabled).length;
  printHeader('Choose skills', `${enabledCount} of ${names.length} enabled. Skills you turn off are removed on the next apply.`);
  printSkillOptions(rows);
  const rawSkills = await ask(prompt, 'Toggle numbers with commas, "all" enables every skill, "none" disables every skill, Enter keeps this selection: ');
  if (rawSkills === null) return;
  const answer = rawSkills.trim().toLowerCase();
  if (!answer) return;
  let disabledSkills;
  if (answer === 'all') {
    disabledSkills = [];
  } else if (answer === 'none') {
    disabledSkills = [...names];
  } else {
    const indexes = answer.split(',').map(value => Number(value.trim()) - 1);
    if (!indexes.length || indexes.some(index => !names[index])) throw new Error('Enter valid numbers separated by commas.');
    const disabled = new Set(config.disabledSkills);
    for (const index of indexes) disabled.has(names[index]) ? disabled.delete(names[index]) : disabled.add(names[index]);
    disabledSkills = names.filter(name => disabled.has(name));
  }
  await updatePreferences(config, draft => { draft.disabledSkills = disabledSkills; });
  const kept = names.filter(name => !config.disabledSkills.includes(name)).length;
  console.log(`\nSaved ${sym.dot} ${kept} of ${names.length} enabled`);
}

export async function chooseInstructions(config, prompt, chunks = null) {
  const available = chunks ?? await loadInstructionChunks();
  const arranged = arrangeInstructions(available, config);
  printHeader('Arrange instructions', `${instructionInfoFor(config, available).detail}. Sections are merged top to bottom.`);
  printInstructionOptions(arranged.map((chunk, index) => ({ key: index + 1, ...chunk })));
  const raw = await ask(prompt, 'Toggle numbers with commas, "up 2" or "down 2" moves a section, "all", "none" or "reset", Enter keeps this: ');
  if (raw === null) return;
  const answer = raw.trim().toLowerCase();
  if (!answer) return;
  const chunkAt = value => {
    const chunk = arranged[Number(value) - 1];
    if (!chunk) throw new Error(`Enter a number from 1 to ${arranged.length}.`);
    return chunk;
  };
  const move = /^(up|down)\s+(\d+)$/.exec(answer);
  let change;
  if (answer === 'all') change = draft => { draft.disabledInstructions = []; };
  else if (answer === 'none') change = draft => { draft.disabledInstructions = available.map(chunk => chunk.id); };
  else if (answer === 'reset') change = draft => { draft.instructionOrder = []; };
  else if (move) {
    const order = movedOrder(available, config, chunkAt(move[2]).id, move[1] === 'up' ? -1 : 1);
    change = draft => { draft.instructionOrder = order; };
  } else {
    const ids = answer.split(',').map(value => chunkAt(value.trim()).id);
    const disabled = ids.reduce((current, id) => toggledDisabled(available, { disabledInstructions: current }, id), config.disabledInstructions);
    change = draft => { draft.disabledInstructions = disabled; };
  }
  await updatePreferences(config, change);
  console.log(`\nSaved ${sym.dot} ${instructionInfoFor(config, available).detail}`);
}

async function toggleFlag(config, key, label, sideEffect) {
  const previous = config[key];
  config[key] = !previous;
  try {
    await sideEffect?.();
    await savePreferences(config);
    console.log(`\n${label}: ${config[key] ? 'on' : 'off'}`);
  } catch (error) {
    config[key] = previous;
    throw error;
  }
}

export async function menuPrompt(config) {
  const prompt = createInterface({ input, output });
  try {
    while (true) {
      try {
        const list = harnesses(config);
        const updating = (await Promise.all(list.map(harnessWillInstall))).filter(Boolean).length;
        const allSkills = await sourceSkillNames().catch(() => []);
        const chunks = await loadInstructionChunks().catch(() => []);
        printHeader('AI setup', (await applyStatus(config, await checkUpdates())).text);
        const items = menuItems(config, { skills: skillInfoFor(config, allSkills), instructions: instructionInfoFor(config, chunks), updating });
        printOptions(items);
        const rawChoice = await ask(prompt, 'Choose an option: ');
        if (rawChoice === null) return;
        const choice = rawChoice.trim();
        if (choice === '') return;
        const item = items.find(entry => String(entry.key) === choice);
        if (!item) {
          console.log(`Enter a number from 1 to ${items.filter(entry => !entry.sep).length}.`);
          continue;
        }
        if (item.action === 'exit') return;
        else if (item.action === 'update') await update(config);
        else if (item.action === 'verify') {
          const check = await checkInstalled(config);
          printReport(verifyReport(check));
          if (!check.ok) console.log('Choose Apply setup to fix this.\n');
        } else if (item.action === 'harnesses') await chooseHarnesses(config, prompt);
        else if (item.action === 'skills') await chooseSkills(config, prompt, allSkills);
        else if (item.action === 'instructions') await chooseInstructions(config, prompt, chunks);
        else if (item.action === 'startup') await toggleFlag(config, 'runOnStartup', 'Apply on sign-in', () => setAutostart(config.runOnStartup, config.autoFetch));
        else if (item.action === 'autofetch') {
          await toggleAutoFetch(config);
          console.log(`\nPull updates automatically: ${config.autoFetch ? 'on' : 'off'}`);
        }
      } catch (error) {
        if (error?.name === 'AbortError') return;
        console.error(`\nError: ${String(error?.message ?? error).split('\n')[0]}`);
      }
    }
  } finally { prompt.close(); }
}
