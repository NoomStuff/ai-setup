import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { home } from '../src/env.mjs';
import { applyReport, verifyReport } from '../src/reports.mjs';

const app = name => ({ name });
const claude = app('Claude Code');
const codex = app('OpenAI Codex');
const skills = (parts = {}) => ({ path: join(home, '.claude', 'skills'), added: [], updated: [], unchanged: [], ...parts });
const text = report => report.lines.join('\n');

test('apply report says nothing changed when every target was already current', () => {
  const report = applyReport({
    results: [{ harness: claude, instructions: { path: join(home, '.claude', 'CLAUDE.md'), change: 'unchanged' }, skills: skills({ unchanged: ['pr', 'yeet'] }) }],
    skippedHarnesses: [codex], removed: [], backupRoot: '', backupExists: false
  });
  assert.equal(report.title, 'Already up to date');
  assert.match(text(report), /1 app already up to date/);
  assert.match(text(report), /1 app not found, skipped/);
  assert.doesNotMatch(text(report), /Backups/);
});

test('apply report lists what changed per app and what was removed', () => {
  const report = applyReport({
    results: [
      { harness: claude, instructions: { path: join(home, '.claude', 'CLAUDE.md'), change: 'updated' }, skills: skills({ added: ['pitch'], updated: ['pr', 'yeet'], unchanged: ['preview'] }) },
      { harness: codex, skills: skills({ unchanged: ['pr'] }) }
    ],
    skippedHarnesses: [], removed: [join(home, '.cursor', 'skills', 'pr')], backupRoot: join(home, '.ai-setup-backup', 'x'), backupExists: true
  });
  const lines = text(report);
  assert.equal(report.title, 'Applied');
  assert.equal(report.subtitle, '1 app updated · 1 removed · 1 unchanged');
  assert.match(lines, /Claude Code/);
  assert.match(lines, /instructions\s+updated\s+~\/\.claude\/CLAUDE\.md/);
  assert.match(lines, /skills\s+added pitch · updated pr, yeet · 1 unchanged/);
  assert.match(lines, /1 app with nothing new to install\n\s+OpenAI Codex/);
  assert.match(lines, /1 item removed because they are turned off\n\s+~\/\.cursor\/skills\/pr/);
  assert.match(lines, /Backups/);
});

const item = (kind, name, state) => ({ kind, name, path: join(home, name), state });

test('verify report passes when everything matches', () => {
  const report = verifyReport({
    ok: true, leftovers: [], skipped: [codex],
    checked: [{ harness: claude, items: [item('instructions', 'instructions', 'ok'), item('skill', 'pr', 'ok'), item('skill', 'yeet', 'ok')] }]
  });
  assert.equal(report.ok, true);
  assert.equal(report.title, 'All apps match');
  assert.equal(report.subtitle, '1 app checked · 1 not found');
  assert.match(text(report), /Claude Code\s+instructions, 2 skills/);
});

test('verify report names each problem and groups skills by state', () => {
  const report = verifyReport({
    ok: false, skipped: [], leftovers: [join(home, '.cursor', 'skills', 'pr')],
    checked: [
      { harness: claude, items: [item('instructions', 'instructions', 'outdated'), item('skill', 'pr', 'missing'), item('skill', 'yeet', 'missing'), item('skill', 'pitch', 'outdated'), item('skill', 'preview', 'ok')] },
      { harness: codex, items: [item('instructions', 'instructions', 'ok')] }
    ]
  });
  const lines = text(report);
  assert.equal(report.ok, false);
  assert.equal(report.title, 'Out of date');
  assert.equal(report.subtitle, '5 problems in 1 app');
  assert.match(lines, /instructions\s+differs from your choices/);
  assert.match(lines, /skills\s+2 missing: pr, yeet/);
  assert.match(lines, /skills\s+1 out of date: pitch/);
  assert.match(lines, /1 item turned off but still installed\n\s+~\/\.cursor\/skills\/pr/);
  assert.match(lines, /OpenAI Codex/);
  assert.ok(lines.indexOf('Claude Code') < lines.indexOf('OpenAI Codex'), 'broken apps come first');
});
