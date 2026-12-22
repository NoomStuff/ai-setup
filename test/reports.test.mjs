import assert from 'node:assert/strict';
import { join } from 'node:path';
import { test } from 'node:test';
import { home } from '../src/env.mjs';
import { applyReport } from '../src/reports.mjs';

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
  assert.match(lines, /1 item removed, no longer part of your setup\n\s+~\/\.cursor\/skills\/pr/);
  assert.match(lines, /Backups/);
});
