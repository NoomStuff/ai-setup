import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { agentsDir } from './env.mjs';

const fileName = /^(?:\d+-)?([^.].*)\.md$/i;
const byFileName = (left, right) => left.file.localeCompare(right.file, 'en', { numeric: true });

export function parseChunk(file, source) {
  const id = fileName.exec(file)?.[1];
  if (!id) return null;
  const text = source.replace(/\r\n?/g, '\n').trim();
  const heading = /^\\?#{1,6}\s+(.+?)\s*:?\s*$/m.exec(text)?.[1];
  const words = id.replaceAll('-', ' ');
  return { id, file, title: heading ?? words[0].toUpperCase() + words.slice(1), text };
}

export async function loadInstructionChunks(dir = agentsDir) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(error => {
    if (error?.code === 'ENOENT') return [];
    throw error;
  });
  const chunks = [];
  for (const entry of entries) {
    if (!entry.isFile()) continue;
    const chunk = parseChunk(entry.name, await readFile(join(dir, entry.name), 'utf8'));
    if (chunk?.text) chunks.push(chunk);
  }
  if (!chunks.length) throw new Error('The agents directory contains no instruction files.');
  chunks.sort(byFileName);
  const seen = new Map();
  for (const chunk of chunks) {
    const other = seen.get(chunk.id);
    if (other) throw new Error(`Instruction files ${other} and ${chunk.file} share the name "${chunk.id}".`);
    seen.set(chunk.id, chunk.file);
  }
  return chunks;
}

// Saved order wins. Chunks missing from it (new files) follow in file name order, and saved ids with no file are ignored.
export function orderChunks(chunks, order) {
  const byId = new Map(chunks.map(chunk => [chunk.id, chunk]));
  const listed = [...new Set(order)].flatMap(id => byId.has(id) ? [byId.get(id)] : []);
  const placed = new Set(listed);
  return [...listed, ...chunks.filter(chunk => !placed.has(chunk))];
}

export function arrangeInstructions(chunks, config) {
  return orderChunks(chunks, config.instructionOrder)
    .map(chunk => ({ ...chunk, enabled: !config.disabledInstructions.includes(chunk.id) }));
}

export function composeInstructions(chunks, config) {
  const active = arrangeInstructions(chunks, config).filter(chunk => chunk.enabled);
  return active.length ? `${active.map(chunk => chunk.text).join('\n\n')}\n` : '';
}

export function instructionInfoFor(config, chunks) {
  const enabled = arrangeInstructions(chunks, config).filter(chunk => chunk.enabled).length;
  return { total: chunks.length, enabled, detail: `${enabled} of ${chunks.length} enabled` };
}

export function movedOrder(chunks, config, id, direction) {
  const ids = orderChunks(chunks, config.instructionOrder).map(chunk => chunk.id);
  const from = ids.indexOf(id);
  const to = from + direction;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}

export function toggledDisabled(chunks, config, id) {
  const disabled = new Set(config.disabledInstructions);
  if (!disabled.delete(id)) disabled.add(id);
  return chunks.map(chunk => chunk.id).filter(known => disabled.has(known));
}
