import { cp, mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
import { exists, home } from './env.mjs';

export async function removeEmptyParents(path) {
  let current = dirname(path);
  while (current !== home && current.startsWith(home + sep)) {
    const entries = await readdir(current).catch(() => null);
    if (!entries || entries.length) return;
    await rm(current, { recursive: true });
    current = dirname(current);
  }
}

export async function ensureDir(path) {
  try {
    await mkdir(path, { recursive: true });
  } catch (error) {
    if (error?.code !== 'EEXIST') throw error;
    const info = await stat(path).catch(() => null);
    if (!info || !info.isDirectory()) throw error;
  }
}

export async function backup(path, backupRoot) {
  if (!await exists(path)) return;
  const destination = join(backupRoot, relative(home, path));
  await ensureDir(dirname(destination));
  await cp(path, destination, { recursive: true, dereference: false });
}

// Readers never see a half-written file: the new content lands under a temporary name, then renames over the target.
export async function writeFileAtomic(path, content, mode = 0o644) {
  await ensureDir(dirname(path));
  const temporary = `${path}.${process.pid}.tmp`;
  try {
    await writeFile(temporary, content, { mode });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true });
    throw error;
  }
}

// Both replace functions leave identical targets alone and return 'added', 'updated' or 'unchanged'.
export async function replace(source, destination, backupRoot) {
  const existed = await exists(destination);
  if (existed && await sameContent(source, destination)) return 'unchanged';
  if (existed) {
    await backup(destination, backupRoot);
    await rm(destination, { recursive: true, force: true });
  }
  await ensureDir(dirname(destination));
  await cp(source, destination, { recursive: true });
  return existed ? 'updated' : 'added';
}

export async function replaceWithText(text, destination, backupRoot) {
  const info = await stat(destination).catch(() => null);
  if (info?.isFile() && await sameText(text, destination)) return 'unchanged';
  if (info) await backup(destination, backupRoot);
  if (info && !info.isFile()) await rm(destination, { recursive: true, force: true });
  await writeFileAtomic(destination, text);
  return info ? 'updated' : 'added';
}

export async function sameText(text, destination) {
  const current = await readFile(destination).catch(() => null);
  return current !== null && current.equals(Buffer.from(text));
}

export async function sameContent(source, destination) {
  const sourceInfo = await stat(source);
  const targetInfo = await stat(destination).catch(() => null);
  if (!targetInfo || sourceInfo.isDirectory() !== targetInfo.isDirectory()) return false;
  if (sourceInfo.isFile()) return (await readFile(source)).equals(await readFile(destination));
  const left = (await readdir(source)).sort();
  const right = (await readdir(destination)).sort();
  if (left.join('\0') !== right.join('\0')) return false;
  for (const entry of left) if (!await sameContent(join(source, entry), join(destination, entry))) return false;
  return true;
}
