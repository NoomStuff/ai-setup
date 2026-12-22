import { stdin as input, stdout as output } from 'node:process';
import { harnessIsInstalled, presets } from './presets.mjs';
import { savePreferences, updatePreferences } from './config.mjs';
import { toggleAutoFetch } from './preferences.mjs';
import { applyStatus, checkInstalled, setAutostart, sourceSkillNames, update } from './operations.mjs';
import { checkUpdates } from './updates.mjs';
import { applyReport, verifyReport } from './reports.mjs';
import { arrangeInstructions, instructionInfoFor, loadInstructionChunks, movedOrder, toggledDisabled } from './instructions.mjs';
import { bold, checkbox, dim, green, harnessStatus, harnessStatusLabel, harnessStatusWidth, inverse, menuItems, red, skillInfoFor, sym, yellow } from './ui.mjs';

const arrowKeys = { A: 'up', B: 'down', C: 'right', D: 'left', H: 'home', F: 'end' };

export function popKey(buffer) {
  if (!buffer.buf.length) return null;
  if (buffer.buf[0] !== '\x1b') {
    const key = buffer.buf[0];
    buffer.buf = buffer.buf.slice(1);
    return key;
  }
  if (buffer.buf.length === 1) {
    buffer.buf = '';
    return 'esc';
  }
  if (buffer.buf[1] === 'O') {
    if (buffer.buf.length < 3) return null;
    const code = buffer.buf[2];
    buffer.buf = buffer.buf.slice(3);
    return arrowKeys[code] ?? 'unknown';
  }
  if (buffer.buf[1] === '[') {
    const match = /^\x1b\[([\d;]*)([~A-Za-z])/.exec(buffer.buf);
    if (!match) {
      if (/^\x1b\[[\d;]*$/.test(buffer.buf)) return null;
      buffer.buf = buffer.buf.slice(2);
      return 'unknown';
    }
    buffer.buf = buffer.buf.slice(match[0].length);
    const [first, modifier] = match[1].split(';');
    const code = match[2];
    if (modifier === '2' && (code === 'A' || code === 'B')) return code === 'A' ? 'shift-up' : 'shift-down';
    if (modifier) return 'unknown';
    if (code === 'Z') return 'shift-tab';
    if (code === '~') {
      if (first === '5') return 'pgup';
      if (first === '6') return 'pgdn';
      return 'unknown';
    }
    return arrowKeys[code] ?? 'unknown';
  }
  buffer.buf = buffer.buf.slice(1);
  return 'esc';
}

function navigate(key, cursor, last) {
  if (key === 'up' || key === 'shift-tab') return (cursor + last) % (last + 1);
  if (key === 'down' || key === '\t') return (cursor + 1) % (last + 1);
  if (key === 'home' || key === 'g') return 0;
  if (key === 'end' || key === 'G') return last;
  return null;
}

const isSelect = key => key === 'x' || key === '\r' || key === '\n';
const isBack = key => key === 'left' || key === 'h' || key === 'q' || key === 'esc';

export async function menuTui(config) {
  const ids = Object.keys(presets);
  const detected = new Map();
  const refreshDetected = async () => {
    await Promise.all(ids.map(async id => detected.set(id, await harnessIsInstalled(presets[id]))));
  };

  const cols = () => Math.max(40, output.columns || 80);
  const rows = () => Math.max(12, output.rows || 24);
  const fit = (value, room) => value.length <= room ? value : value.slice(0, Math.max(0, room - sym.ellipsis.length)) + sym.ellipsis;
  const rule = () => dim(sym.rule.repeat(cols() - 2));
  const spinnerFrame = () => '|/-\\'[state.spin % 4];

  const state = {
    screen: 'main',
    mainIndex: 0,
    appsCursor: 0,
    skillsCursor: 0,
    instructionsCursor: 0,
    skillNames: [],
    instructionChunks: [],
    resultTitle: '',
    resultSubtitle: '',
    resultLines: [],
    resultTone: '',
    resultFix: false,
    resultScroll: 0,
    toast: '',
    busy: '',
    spin: 0,
    status: { text: '', pending: false }
  };

  const mainItems = () => {
    return menuItems(config, {
      skills: skillInfoFor(config, state.skillNames),
      instructions: instructionInfoFor(config, state.instructionChunks),
      updating: updatingCount()
    });
  };

  const isAvailable = id => presets[id].always === true || detected.get(id) === true;
  const updatingCount = () => config.enabledHarnesses.filter(isAvailable).length;
  let updates;
  async function refreshStatus() {
    state.status = await applyStatus(config, updates);
  }
  async function refreshUpdates() {
    updates = await checkUpdates();
    await refreshStatus();
  }

  function moveMain(direction) {
    const items = mainItems();
    let index = state.mainIndex;
    do {
      index = (index + direction + items.length) % items.length;
    } while (items[index].sep);
    state.mainIndex = index;
  }

  let toastTimer;
  function showStatus(message, duration) {
    state.toast = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      if (state.toast === message) {
        state.toast = '';
        try { render(); } catch { /* terminal already restored */ }
      }
    }, duration);
  }
  function toast(message) {
    showStatus(message, 2500);
  }
  function showError(error) {
    state.busy = '';
    const firstLine = String(error?.message ?? error).split('\n')[0].trim() || 'Unknown error';
    showStatus(`Error: ${firstLine}`, 8000);
  }
  function showResult(title, subtitle, lines, { tone = '', fix = false } = {}) {
    state.resultTitle = title;
    state.resultSubtitle = subtitle;
    state.resultLines = lines;
    state.resultTone = tone;
    state.resultFix = fix;
    state.resultScroll = 0;
    state.screen = 'result';
  }
  function showReport(report, fix = false) {
    const lines = fix ? [...report.lines, '', yellow('Press a to apply and fix this.')] : report.lines;
    showResult(report.title, report.subtitle, lines, { tone: report.ok === false ? 'bad' : 'ok', fix });
  }

  async function saveChange(change, message) {
    try {
      await updatePreferences(config, change);
      await refreshStatus();
      toast(message());
      return true;
    } catch (error) {
      showError(error);
      return false;
    }
  }

  const harnessCount = () => `Saved ${sym.dot} ${updatingCount()} enabled`;
  const setHarnesses = enabled => saveChange(draft => { draft.enabledHarnesses = ids.filter(id => enabled.includes(id)); }, harnessCount);
  const setDisabledSkills = disabled => saveChange(draft => { draft.disabledSkills = state.skillNames.filter(name => disabled.includes(name)); },
    () => `Saved ${sym.dot} ${skillInfoFor(config, state.skillNames).detail}`);
  const saveInstructions = change => saveChange(change, () => `Saved ${sym.dot} ${instructionInfoFor(config, state.instructionChunks).detail}`);

  function checklist({ title, subtitle, cursor, items, ruleWidth }) {
    const width = cols();
    const total = items.length + 1;
    const visible = Math.max(1, rows() - 10);
    const top = Math.min(Math.max(0, cursor - Math.floor(visible / 2)), Math.max(0, total - visible));
    const lines = [bold(title), dim(subtitle), rule(), ''];
    const separator = dim(sym.rule.repeat(Math.max(10, Math.min(ruleWidth, width - 4))));
    for (let index = top; index < Math.min(total, top + visible); index++) {
      const selected = index === cursor;
      if (index === items.length) {
        lines.push(`  ${separator}`);
        lines.push(selected ? inverse(`> ${sym.back} Back`) : `  ${sym.back} Back`);
        continue;
      }
      const item = items[index];
      const pointer = selected ? '> ' : '  ';
      if (selected) lines.push(inverse(pointer + fit(`${item.enabled ? '[x]' : '[ ]'}  ${item.plain}`, width - pointer.length)));
      else if (item.locked) lines.push(dim(`${pointer}[ ]  ${item.plain}`));
      else lines.push(`${pointer}${checkbox(item.enabled)}  ${item.styled}`);
    }
    return lines;
  }

  function render() {
    const width = cols();
    const height = rows();
    const body = [];
    let footer = '';
    let hint = '';
    if (state.screen === 'main') {
      body.push(bold('AI setup'));
      body.push((state.status.pending ? yellow : dim)(fit(state.status.text, width)));
      body.push(rule());
      body.push('');
      const items = mainItems();
      const labelWidth = Math.max(...items.filter(item => !item.sep).map(item => item.label.length));
      items.forEach((item, index) => {
        if (item.sep) {
          body.push('');
          return;
        }
        const selected = index === state.mainIndex;
        const cursor = selected ? '> ' : '  ';
        if (selected) {
          const text = `${item.label.padEnd(labelWidth)}${item.detail ? `  ${item.detail}` : ''}`;
          body.push(inverse(cursor + fit(text, width - cursor.length)));
        } else {
          const detail = item.detail === 'on' ? green('on') : dim(item.detail);
          body.push(`${cursor}${item.label.padEnd(labelWidth)}${item.detail ? `  ${detail}` : ''}`);
        }
      });
      const lastKey = Math.max(...items.filter(item => !item.sep).map(item => item.key));
      hint = items[state.mainIndex].hint;
      footer = dim(`${sym.upDown} select ${sym.dot} Enter open or toggle ${sym.dot} 1-${lastKey} jump ${sym.dot} q quit`);
    } else if (state.screen === 'apps') {
      const nameWidth = Math.max(...ids.map(id => presets[id].name.length));
      body.push(...checklist({
        title: 'Choose apps',
        subtitle: `${updatingCount()} enabled ${sym.dot} ${ids.filter(id => !isAvailable(id)).length} not found`,
        cursor: state.appsCursor,
        ruleWidth: nameWidth + harnessStatusWidth + 6,
        items: ids.map(id => {
          const status = { found: detected.get(id) === true, always: presets[id].always === true };
          const name = presets[id].name.padEnd(nameWidth);
          return {
            enabled: isAvailable(id) && config.enabledHarnesses.includes(id),
            locked: !isAvailable(id),
            plain: `${name}  ${harnessStatusLabel(status).padEnd(harnessStatusWidth)}`,
            styled: `${name}  ${harnessStatus(status)}`
          };
        })
      }));
      hint = 'Apps turn on by themselves once found. Turning one off removes it on apply.';
      footer = dim(`${sym.upDown} select ${sym.dot} Enter on/off ${sym.dot} a all ${sym.dot} n none ${sym.dot} Esc back`);
    } else if (state.screen === 'skills') {
      const names = state.skillNames;
      body.push(...checklist({
        title: 'Choose skills',
        subtitle: skillInfoFor(config, names).detail,
        cursor: state.skillsCursor,
        ruleWidth: Math.max(10, ...names.map(name => name.length)) + 8,
        items: names.map(name => ({ enabled: !config.disabledSkills.includes(name), plain: name, styled: name }))
      }));
      hint = 'Turning a skill off removes it from every app on the next apply.';
      footer = dim(`${sym.upDown} select ${sym.dot} Enter on/off ${sym.dot} a all ${sym.dot} n none ${sym.dot} Esc back`);
    } else if (state.screen === 'instructions') {
      const arranged = arrangeInstructions(state.instructionChunks, config);
      const titleWidth = Math.max(...arranged.map(chunk => chunk.title.length));
      body.push(...checklist({
        title: 'Arrange instructions',
        subtitle: instructionInfoFor(config, state.instructionChunks).detail,
        cursor: state.instructionsCursor,
        ruleWidth: titleWidth + 24,
        items: arranged.map(chunk => ({
          enabled: chunk.enabled,
          plain: `${chunk.title.padEnd(titleWidth)}  ${chunk.id}`,
          styled: `${chunk.title.padEnd(titleWidth)}  ${dim(chunk.id)}`
        }))
      }));
      footer = dim(`${sym.upDown} move ${sym.dot} Enter toggle ${sym.dot} J/K reorder ${sym.dot} a all ${sym.dot} n none ${sym.dot} r reset ${sym.dot} Esc back`);
    } else {
      const mark = state.resultTone === 'ok' ? `${green(sym.check)} ` : (state.resultTone === 'bad' ? `${red(sym.cross)} ` : '');
      body.push(`${mark}${bold(state.resultTitle)}`);
      if (state.resultSubtitle) body.push(dim(state.resultSubtitle));
      body.push(rule());
      body.push('');
      const visible = Math.max(1, height - body.length - 3);
      const maxScroll = Math.max(0, state.resultLines.length - visible);
      state.resultScroll = Math.min(Math.max(0, state.resultScroll), maxScroll);
      const slice = state.resultLines.slice(state.resultScroll, state.resultScroll + visible);
      body.push(...slice);
      const position = state.resultLines.length > visible
        ? ` ${sym.dot} ${state.resultScroll + 1}-${state.resultScroll + slice.length} of ${state.resultLines.length}`
        : '';
      footer = dim(`${state.resultFix ? `a apply now ${sym.dot} ` : ''}${sym.upDown} scroll ${sym.dot} Enter/Esc back${position}`);
    }
    const lines = body.slice(0, height - 2);
    while (lines.length < height - 2) lines.push('');
    lines.push(dim(fit(hint, width)));
    const rawStatus = state.busy ? `  ${spinnerFrame()} ${state.busy}${sym.ellipsis}` : (state.toast ? state.toast : footer);
    lines.push(fit(String(rawStatus).split('\n')[0], width));
    output.write(`\x1b[H\x1b[J${lines.join('\n')}`);
  }

  async function activate(action) {
    if (action === 'exit') return 'quit';
    if (action === 'harnesses') {
      try {
        await refreshDetected();
      } catch (error) {
        showError(error);
        return undefined;
      }
      state.appsCursor = 0;
      state.screen = 'apps';
      return undefined;
    }
    if (action === 'skills') {
      try {
        state.skillNames = await sourceSkillNames();
      } catch (error) {
        showResult('Skills unavailable', '', String(error.message).split('\n'));
        return undefined;
      }
      state.skillsCursor = 0;
      state.screen = 'skills';
      return undefined;
    }
    if (action === 'instructions') {
      try {
        state.instructionChunks = await loadInstructionChunks();
      } catch (error) {
        showResult('Instructions unavailable', '', String(error.message).split('\n'));
        return undefined;
      }
      state.instructionsCursor = 0;
      state.screen = 'instructions';
      return undefined;
    }
    if (action === 'startup') {
      const previous = config.runOnStartup;
      config.runOnStartup = !previous;
      try {
        await setAutostart(config.runOnStartup, config.autoFetch);
        await savePreferences(config);
        toast(`Apply on sign-in: ${config.runOnStartup ? 'on' : 'off'}`);
      } catch (error) {
        config.runOnStartup = previous;
        showError(error);
      }
      return undefined;
    }
    if (action === 'autofetch') {
      try {
        await toggleAutoFetch(config);
        toast(`Pull updates automatically: ${config.autoFetch ? 'on' : 'off'}`);
      } catch (error) {
        showError(error);
      }
      return undefined;
    }
    if (action === 'update') {
      state.busy = 'Applying';
      state.spin = 0;
      render();
      try {
        const summary = await update(config, { quiet: true });
        await refreshDetected();
        await refreshUpdates();
        showReport(applyReport(summary, cols() - 2));
      } catch (error) {
        showResult('Apply failed', '', String(error.message).split('\n'), { tone: 'bad' });
      }
      state.busy = '';
      return undefined;
    }
    if (action === 'verify') {
      state.busy = 'Verifying';
      state.spin = 0;
      render();
      try {
        const check = await checkInstalled(config);
        await refreshStatus();
        showReport(verifyReport(check, cols() - 2), !check.ok);
      } catch (error) {
        showResult('Verification failed', '', String(error.message).split('\n'), { tone: 'bad' });
      }
      state.busy = '';
      return undefined;
    }
    return undefined;
  }

  async function handleMainKey(key) {
    const items = mainItems();
    if (key === 'up' || key === 'shift-tab') moveMain(-1);
    else if (key === 'down' || key === '\t') moveMain(1);
    else if (key === 'home' || key === 'g') state.mainIndex = 0;
    else if (key === 'end' || key === 'G') state.mainIndex = items.length - 1;
    else if (/^[1-9]$/.test(key)) {
      const item = items.find(entry => entry.key === Number(key));
      if (item) {
        state.mainIndex = items.indexOf(item);
        return activate(item.action);
      }
    } else if (key === '\r' || key === '\n' || key === 'x' || key === 'right' || key === 'l') {
      const item = items[state.mainIndex];
      if (!item.sep) return activate(item.action);
    } else if (key === 'q' || key === 'esc') return 'quit';
    return undefined;
  }

  async function handleAppsKey(key) {
    const last = ids.length;
    const next = navigate(key, state.appsCursor, last);
    if (next !== null) state.appsCursor = next;
    else if (isSelect(key)) {
      if (state.appsCursor === last) state.screen = 'main';
      else {
        const id = ids[state.appsCursor];
        if (!isAvailable(id)) toast(`${presets[id].name} was not found on this machine`);
        else {
          const enabled = config.enabledHarnesses.includes(id);
          await setHarnesses(enabled ? config.enabledHarnesses.filter(item => item !== id) : [...config.enabledHarnesses, id]);
        }
      }
    } else if (key === 'a') await setHarnesses(ids);
    else if (key === 'n') await setHarnesses(config.enabledHarnesses.filter(id => !isAvailable(id)));
    else if (isBack(key)) state.screen = 'main';
    return undefined;
  }

  async function handleSkillsKey(key) {
    const names = state.skillNames;
    const last = names.length;
    const next = navigate(key, state.skillsCursor, last);
    if (next !== null) state.skillsCursor = next;
    else if (isSelect(key)) {
      if (state.skillsCursor === last) state.screen = 'main';
      else {
        const name = names[state.skillsCursor];
        const disabled = config.disabledSkills.includes(name);
        await setDisabledSkills(disabled ? config.disabledSkills.filter(item => item !== name) : [...config.disabledSkills, name]);
      }
    } else if (key === 'a') await setDisabledSkills([]);
    else if (key === 'n') await setDisabledSkills(names);
    else if (isBack(key)) state.screen = 'main';
    return undefined;
  }

  async function handleInstructionsKey(key) {
    const chunks = state.instructionChunks;
    const arranged = arrangeInstructions(chunks, config);
    const last = arranged.length;
    const cursor = state.instructionsCursor;
    const current = arranged[cursor];
    const direction = key === 'K' || key === 'shift-up' ? -1 : (key === 'J' || key === 'shift-down' ? 1 : 0);
    const next = navigate(key, cursor, last);
    if (next !== null) state.instructionsCursor = next;
    else if (isSelect(key)) {
      if (!current) state.screen = 'main';
      else await saveInstructions(draft => { draft.disabledInstructions = toggledDisabled(chunks, config, current.id); });
    } else if (direction !== 0) {
      const target = cursor + direction;
      if (current && target >= 0 && target < last) {
        const order = movedOrder(chunks, config, current.id, direction);
        if (await saveInstructions(draft => { draft.instructionOrder = order; })) state.instructionsCursor = target;
      }
    } else if (key === 'a') await saveInstructions(draft => { draft.disabledInstructions = []; });
    else if (key === 'n') await saveInstructions(draft => { draft.disabledInstructions = chunks.map(chunk => chunk.id); });
    else if (key === 'r') await saveInstructions(draft => { draft.instructionOrder = []; });
    else if (isBack(key)) state.screen = 'main';
    return undefined;
  }

  async function handleResultKey(key) {
    if (key === 'a' && state.resultFix) return activate('update');
    const visible = Math.max(1, rows() - 7);
    const maxScroll = Math.max(0, state.resultLines.length - visible);
    if (key === 'up') state.resultScroll = Math.max(0, state.resultScroll - 1);
    else if (key === 'down' || key === '\t') state.resultScroll = Math.min(maxScroll, state.resultScroll + 1);
    else if (key === 'home' || key === 'g') state.resultScroll = 0;
    else if (key === 'end' || key === 'G') state.resultScroll = maxScroll;
    else if (isSelect(key) || key === 'right' || key === 'l' || isBack(key)) {
      state.screen = 'main';
      state.resultScroll = 0;
    }
    return undefined;
  }

  async function handleKey(key) {
    if (key === '\x03' || key === '\x11') {
      process.exitCode = 130;
      return 'quit';
    }
    if (state.busy) return undefined;
    if (state.screen === 'main') return handleMainKey(key);
    if (state.screen === 'apps') return handleAppsKey(key);
    if (state.screen === 'skills') return handleSkillsKey(key);
    if (state.screen === 'instructions') return handleInstructionsKey(key);
    return handleResultKey(key);
  }

  await refreshDetected();
  state.skillNames = await sourceSkillNames().catch(() => []);
  state.instructionChunks = await loadInstructionChunks().catch(() => []);
  await refreshStatus();
  input.resume();
  input.setRawMode(true);
  output.write('\x1b[?1049h\x1b[H\x1b[?25l');
  const buffer = { buf: '' };
  const spinnerTimer = setInterval(() => {
    if (state.busy) {
      state.spin++;
      try { render(); } catch { /* output closed mid-spin, loop exit handles restore */ }
    }
  }, 120);
  const onResize = () => {
    try { render(); } catch { /* terminal closing, ignore */ }
  };
  output.on('resize', onResize);
  let closed = false;
  try {
    render();
    refreshUpdates().then(() => { if (!closed) render(); }).catch(() => { /* the status line keeps its last text */ });
    for await (const chunk of input) {
      buffer.buf += chunk.toString('utf8');
      let key;
      let action;
      while ((key = popKey(buffer)) !== null) {
        try {
          action = await handleKey(key);
        } catch (error) {
          state.busy = '';
          showError(error);
          action = undefined;
        }
        if (action === 'quit') break;
      }
      try {
        render();
      } catch {
        break;
      }
      if (action === 'quit') break;
    }
  } catch (error) {
    // Already fullscreen: never fall back to the basic menu mid-session.
    // Show the failure in the status bar when possible, then restore the terminal.
    try { showError(error); render(); } catch { /* terminal closing */ }
  } finally {
    closed = true;
    clearInterval(spinnerTimer);
    clearTimeout(toastTimer);
    output.removeListener('resize', onResize);
    try { input.setRawMode(false); } catch { /* already restored */ }
    try { output.write('\x1b[?25h\x1b[?1049l'); } catch { /* output closed */ }
    input.pause();
  }
}
