import { constants } from 'node:fs';
import { lstat, open, readdir, realpath } from 'node:fs/promises';
import { basename, extname, isAbsolute, join } from 'node:path';
import { createHash } from 'node:crypto';
import { requireCondition as check } from '../../packages/runtime/memory.mjs';
import { normalizeAttribution } from '../../packages/media/attribution.mjs';

export const LOCAL_IMPORT_LIMIT = 12;
const MAX_FILE_SIZE = 48 * 1024 ** 2;
const types = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp',
  '.mp4': 'video/mp4', '.webm': 'video/webm' };
const unavailable = () => check(false, 503, 'LOCAL_LIBRARY_UNAVAILABLE', 'The connected photo folder is unavailable. Reconnect it and try again.');
const changed = () => check(false, 409, 'LOCAL_MEDIA_CHANGED', 'This local file changed. Refresh the photo library and select it again.');
const sameFile = (left, right) => left.dev === right.dev && left.ino === right.ino && left.size === right.size && left.mtimeMs === right.mtimeMs;

async function connectedDirectory(directory) {
  check(typeof directory === 'string' && isAbsolute(directory), 503, 'LOCAL_LIBRARY_UNAVAILABLE',
    'Connect a local photo folder before importing.');
  try {
    const entry = await lstat(directory);
    if (!entry.isDirectory() || entry.isSymbolicLink()) return unavailable();
    const path = await realpath(directory);
    const current = await lstat(path);
    if (!sameFile(entry, current)) return unavailable();
    return { path, stat: current, name: basename(path) };
  } catch (error) {
    if (error.code === 'LOCAL_LIBRARY_UNAVAILABLE') throw error;
    return unavailable();
  }
}

// File IDs describe a listed version, not an arbitrary path supplied by a caller.
const fileId = (name, info) => createHash('sha256').update(JSON.stringify([name, info.dev, info.ino, info.size, info.mtimeMs])).digest('hex');
const publicItem = item => ({ id: item.id, name: item.name, mime: item.mime, size: item.size });

async function scan(directory) {
  const root = await connectedDirectory(directory);
  let entries;
  try { entries = await readdir(root.path, { withFileTypes: true }); }
  catch { return unavailable(); }
  check(entries.length <= 2000, 400, 'LOCAL_LIBRARY_TOO_LARGE', 'Connect a folder with at most 2,000 files.');
  const items = [];
  for (const entry of entries) {
    const mime = types[extname(entry.name).toLowerCase()];
    if (entry.name.startsWith('.') || !mime || !entry.isFile() || entry.isSymbolicLink()) continue;
    let info;
    try { info = await lstat(join(root.path, entry.name)); } catch { continue; }
    if (!info.isFile() || info.isSymbolicLink() || info.size <= 0 || info.size > MAX_FILE_SIZE) continue;
    items.push({ id: fileId(entry.name, info), name: entry.name, mime, size: info.size, stat: info });
  }
  items.sort((a, b) => a.name.localeCompare(b.name));
  return { root, items };
}

async function readRegularFile(root, name, expected, limit) {
  let handle;
  try {
    const directory = await lstat(root.path);
    if (!directory.isDirectory() || directory.isSymbolicLink() || directory.dev !== root.stat.dev || directory.ino !== root.stat.ino) return changed();
    handle = await open(join(root.path, name), constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const before = await handle.stat();
    if (!before.isFile() || before.size > limit || !sameFile(before, expected)) return changed();
    const bytes = await handle.readFile();
    const after = await handle.stat();
    const finalDirectory = await lstat(root.path);
    if (bytes.length !== before.size || !sameFile(before, after) || finalDirectory.isSymbolicLink() ||
      finalDirectory.dev !== root.stat.dev || finalDirectory.ino !== root.stat.ino) return changed();
    return bytes;
  } catch (error) {
    if (error.code === 'LOCAL_MEDIA_CHANGED') throw error;
    return changed();
  } finally { await handle?.close(); }
}

async function credits(root) {
  let info;
  try { info = await lstat(join(root.path, '.credits.json')); }
  catch (error) { if (error.code === 'ENOENT') return {}; return unavailable(); }
  check(info.isFile() && !info.isSymbolicLink() && info.size <= 64 * 1024, 400, 'INVALID_ATTRIBUTION',
    'The connected folder needs a regular, bounded photo credits file.');
  const bytes = await readRegularFile(root, '.credits.json', info, 64 * 1024);
  let value;
  try { value = JSON.parse(bytes.toString('utf8')); }
  catch { check(false, 400, 'INVALID_ATTRIBUTION', 'The connected folder photo credits must be valid JSON.'); }
  check(value && typeof value === 'object' && !Array.isArray(value), 400, 'INVALID_ATTRIBUTION', 'Photo credits must map filenames to their source credits.');
  return value;
}

export async function listLocalMedia(directory, query = '') {
  check(typeof query === 'string' && query.length <= 400, 400, 'INVALID_QUERY', 'Use a short photo filename search.');
  const { root, items } = await scan(directory);
  const words = query.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const filtered = items.filter(item => {
    const name = item.name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
    return words.every(word => name.includes(word));
  });
  return { connected: true, name: root.name, items: filtered.map(publicItem), count: filtered.length, importLimit: LOCAL_IMPORT_LIMIT };
}

export async function selectLocalMedia(directory, ids) {
  check(Array.isArray(ids) && ids.length > 0 && ids.length <= LOCAL_IMPORT_LIMIT &&
    ids.every(id => typeof id === 'string' && /^[a-f0-9]{64}$/.test(id)) && new Set(ids).size === ids.length,
  400, 'INVALID_LOCAL_SELECTION', `Choose between 1 and ${LOCAL_IMPORT_LIMIT} unique photos or videos from the connected folder.`);
  const { root, items } = await scan(directory);
  const selected = ids.map(id => items.find(item => item.id === id));
  check(selected.every(Boolean), 404, 'LOCAL_MEDIA_NOT_FOUND', 'A selected photo is no longer available. Refresh the connected folder.');
  const sourceCredits = await credits(root);
  // Validate all source credits before uploading the first selected item.
  const attributed = selected.map(item => ({ ...item, attribution: Object.hasOwn(sourceCredits, item.name) ? normalizeAttribution(sourceCredits[item.name]) : null }));
  return attributed.map(item => ({ ...publicItem(item), attribution: item.attribution,
    read: () => readRegularFile(root, item.name, item.stat, MAX_FILE_SIZE) }));
}
