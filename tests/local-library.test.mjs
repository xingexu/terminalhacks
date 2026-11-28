import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdtemp, mkdir, readFile, rm, symlink, truncate, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { createApp } from '../apps/api/server.mjs';
import { createStore } from '../apps/api/store.mjs';
import { listLocalMedia, selectLocalMedia } from '../apps/api/local-library.mjs';
import { integrationManifest } from '../apps/mcp/manifest.mjs';

const photo = async (color = '#426589') => sharp({ create: { width: 48, height: 32, channels: 3, background: color } }).jpeg().toBuffer();
const sourceCredit = { creator: 'Public photographer', title: 'Village street', sourceUrl: 'https://example.org/village',
  license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' };

async function setup(t, options = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-local-library-'));
  const library = join(dir, 'Mont-Tremblant');
  await mkdir(library);
  await writeFile(join(library, 'Mont-Tremblant village.jpg'), await photo());
  const store = createStore(join(dir, 'data'));
  const owner = store.newBrowser(), other = store.newBrowser();
  const project = store.create(owner.actor, 'My Memories');
  const unconnected = store.create(owner.actor, 'Other project');
  const pair = store.pair(owner.actor, project.id);
  store.close();
  const app = await createApp({ dataDir: join(dir, 'data'), serveWeb: false,
    importDir: library, importProject: project.id, ...options });
  t.after(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });
  const path = '/v1/projects/' + project.id;
  async function request(url, body, { status = 200, headers = {}, cookie = owner.token } = {}) {
    const response = await app.inject({ method: body === undefined ? 'GET' : 'POST', url,
      headers: { ...(cookie && { cookie: 'ew_session=' + cookie }), ...headers }, ...(body !== undefined && { payload: body }) });
    const result = response.json();
    assert.equal(response.statusCode, status, JSON.stringify(result));
    return result;
  }
  const voice = (tool, input = {}, options = {}) => request(path + '/voice/' + tool, input,
    { ...options, cookie: null, headers: { authorization: 'Bearer ' + pair.token } });
  const event = (await voice('create_memory', { title: 'A winter in Mont-Tremblant', placeLabel: 'Mont-Tremblant, Quebec' })).data;
  const listing = () => request(path + '/local-library').then(value => value.data);
  return { dir, library, app, owner, other, project, unconnected, pair, path, request, voice, event, listing };
}

test('connected folder lists bounded regular media only, with stable IDs and filename search', async t => {
  const ctx = await setup(t);
  await writeFile(join(ctx.library, '.secret.jpg'), await photo());
  await writeFile(join(ctx.library, 'instructions.txt'), 'not a media file');
  await mkdir(join(ctx.library, 'directory.jpg'));
  await symlink(join(ctx.library, 'Mont-Tremblant village.jpg'), join(ctx.library, 'symlink.jpg'));
  await writeFile(join(ctx.library, 'too-large.jpg'), '');
  await truncate(join(ctx.library, 'too-large.jpg'), 49 * 1024 ** 2);
  const first = await ctx.listing(), second = await ctx.listing();
  assert.deepEqual(first, second);
  assert.equal(first.connected, true);
  assert.equal(first.name, 'Mont-Tremblant');
  assert.equal(first.count, 1);
  assert.match(first.items[0].id, /^[a-f0-9]{64}$/);
  assert.deepEqual(Object.keys(first.items[0]).sort(), ['id', 'mime', 'name', 'size']);
  assert.equal((await ctx.voice('list_local_media', { query: 'tremblant village' })).data.count, 1);
  assert.equal((await ctx.voice('list_local_media', { query: 'Banff' })).data.count, 0);
});

test('real uploads preserve originals and credits, stay pending, deduplicate, and link only after review', async t => {
  const ctx = await setup(t);
  await writeFile(join(ctx.library, '.credits.json'), JSON.stringify({ 'Mont-Tremblant village.jpg': sourceCredit }));
  const ids = (await ctx.listing()).items.map(item => item.id);
  await ctx.request(ctx.path + '/local-library/import', { ids, consent: false }, { status: 400 });
  const uploaded = (await ctx.request(ctx.path + '/local-library/import', { ids, consent: true, eventId: ctx.event.id })).data;
  assert.equal(uploaded.status, 'completed');
  assert.equal(uploaded.uploadedCount, 1);
  assert.equal(uploaded.duplicateCount, 0);
  assert.equal(uploaded.eventId, ctx.event.id);
  const item = uploaded.items[0];
  assert.equal(item.media.attribution.creator, sourceCredit.creator);
  assert.equal(item.media.capturedAt, null);
  assert.equal((await ctx.request(ctx.path + '/snapshot')).data.media.length, 0);
  const original = await ctx.app.inject({ url: ctx.path + '/sources/' + item.media.id,
    headers: { cookie: 'ew_session=' + ctx.owner.token } });
  assert.deepEqual(original.rawPayload, await readFile(join(ctx.library, 'Mont-Tremblant village.jpg')));
  const duplicate = (await ctx.voice('import_local_media', { ids })).data;
  assert.equal(duplicate.uploadedCount, 0);
  assert.equal(duplicate.duplicateCount, 1);
  assert.equal(duplicate.items[0].observationId, item.observationId);
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 1);
  const preview = await ctx.voice('preview_capture_link', { observationId: item.observationId, eventId: ctx.event.id });
  await ctx.voice('confirm_change', { previewToken: preview.data.previewToken, expectedRevision: preview.revision, requestId: randomUUID() });
  const snapshot = (await ctx.request(ctx.path + '/snapshot')).data;
  assert.equal(snapshot.media.length, 1);
  assert.deepEqual(snapshot.events[0].sourceIds, [item.media.id]);
  assert.ok(snapshot.capture.sessions.every(session => session.status === 'stopped'));
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 0);

  const next = (await ctx.voice('create_memory', { title: 'Another village visit' })).data;
  const reused = (await ctx.voice('import_local_media', { ids })).data;
  assert.equal(reused.duplicateCount, 1);
  assert.equal(reused.items[0].observationId, null);
  const reusePreview = await ctx.voice('preview_capture_link', { mediaId: item.media.id, eventId: next.id });
  await ctx.voice('confirm_change', { previewToken: reusePreview.data.previewToken, expectedRevision: reusePreview.revision, requestId: randomUUID() });
  assert.deepEqual((await ctx.request(ctx.path + '/snapshot')).data.events.find(event => event.id === next.id).sourceIds, [item.media.id]);
});

test('folder access is scoped to its configured project and owner, not all browser sessions', async t => {
  const ctx = await setup(t);
  const ids = (await ctx.listing()).items.map(item => item.id);
  await ctx.request(ctx.path + '/local-library', undefined, { status: 404, cookie: ctx.other.token });
  await ctx.request(ctx.path + '/local-library', undefined, { status: 401, cookie: null });
  await ctx.request('/v1/projects/' + ctx.unconnected.id + '/local-library', undefined, { status: 403 });
  await ctx.request('/v1/projects/' + ctx.unconnected.id + '/voice/list_local_media', {},
    { status: 404, cookie: null, headers: { authorization: 'Bearer ' + ctx.pair.token } });
  await ctx.request(ctx.path + '/local-library/import', { ids, consent: true }, { status: 404, cookie: ctx.other.token });
  await ctx.request(ctx.path + '/local-library/import', { ids, consent: true, path: '/etc/passwd' }, { status: 400 });
  await ctx.voice('import_local_media', { ids: ['../../etc/passwd'] }, { status: 400 });
  await ctx.voice('import_local_media', { ids, eventId: 'foreign-event' }, { status: 404 });
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 0);
});

test('missing or disconnected folders return actionable errors without exposing local paths', async t => {
  const disconnected = await setup(t, { importDir: '', importProject: '' });
  assert.equal((await disconnected.listing()).connected, false);
  await disconnected.voice('import_local_media', { ids: ['a'.repeat(64)] }, { status: 503 });
  const ctx = await setup(t);
  await rm(ctx.library, { recursive: true });
  const result = await ctx.request(ctx.path + '/local-library', undefined, { status: 503 });
  assert.equal(result.code, 'LOCAL_LIBRARY_UNAVAILABLE');
  assert.equal(JSON.stringify(result).includes(ctx.dir), false);
});

test('changed files and symlink escapes are rejected before reading bytes', async t => {
  const ctx = await setup(t);
  const ids = (await ctx.listing()).items.map(item => item.id);
  const [selected] = await selectLocalMedia(ctx.library, ids);
  const outside = join(ctx.dir, 'outside.jpg');
  await writeFile(outside, await photo('#fff'));
  await rm(join(ctx.library, selected.name));
  await symlink(outside, join(ctx.library, selected.name));
  await assert.rejects(selected.read, error => error.code === 'LOCAL_MEDIA_CHANGED');
  await ctx.voice('import_local_media', { ids }, { status: 404 });
  assert.equal((await ctx.listing()).count, 0);
  const linkedFolder = join(ctx.dir, 'linked-folder');
  await symlink(ctx.library, linkedFolder);
  await assert.rejects(() => listLocalMedia(linkedFolder), error => error.code === 'LOCAL_LIBRARY_UNAVAILABLE');
});

test('invalid media reports a partial import accurately and invalid credits upload nothing', async t => {
  const ctx = await setup(t);
  await writeFile(join(ctx.library, 'broken.jpg'), 'not a decodable photograph');
  const ids = (await ctx.listing()).items.map(item => item.id);
  const result = (await ctx.voice('import_local_media', { ids })).data;
  assert.equal(result.status, 'partial');
  assert.equal(result.uploadedCount, 1);
  assert.equal(result.failures.length, 1);
  assert.equal(result.failures[0].name, 'broken.jpg');
  assert.equal(JSON.stringify(result).includes(ctx.dir), false);
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 1);
  await writeFile(join(ctx.library, '.credits.json'), '{invalid');
  await ctx.voice('import_local_media', { ids }, { status: 400 });
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 1);
});

test('short videos use the existing verified media decoder and receive a thumbnail', async t => {
  const ctx = await setup(t);
  const path = join(ctx.library, 'village clip.mp4');
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'color=c=blue:s=64x64:r=3', '-t', '1', '-pix_fmt', 'yuv420p', path]);
  const item = (await ctx.listing()).items.find(item => item.name.endsWith('.mp4'));
  const result = (await ctx.voice('import_local_media', { ids: [item.id] })).data;
  assert.equal(result.uploadedCount, 1);
  assert.equal(result.items[0].media.mime, 'video/mp4');
  assert.ok(result.items[0].media.duration > 0);
  const thumbnail = await ctx.app.inject({ url: ctx.path + '/sources/' + result.items[0].media.id + '?variant=thumb',
    headers: { cookie: 'ew_session=' + ctx.owner.token } });
  assert.equal(thumbnail.statusCode, 200);
  assert.equal(thumbnail.headers['content-type'], 'image/jpeg');
});

test('native MCP exposes connected-folder actions and returns completed uploads', async t => {
  const ctx = await setup(t);
  const api = await ctx.app.listen({ port: 0, host: '127.0.0.1' });
  const transport = new StdioClientTransport({ command: process.execPath, args: ['apps/mcp/index.mjs'],
    env: { ...process.env, EVERWHERE_API: api, EVERWHERE_PROJECT: ctx.project.id, EVERWHERE_PAIRING_TOKEN: ctx.pair.token } });
  const client = new Client({ name: 'local-library-test', version: '1.0' });
  t.after(() => client.close());
  await client.connect(transport);
  const tools = (await client.listTools()).tools;
  assert.ok(tools.some(tool => tool.name === 'list_local_media'));
  const list = JSON.parse((await client.callTool({ name: 'list_local_media', arguments: {} })).content[0].text);
  const upload = await client.callTool({ name: 'import_local_media', arguments: { ids: [list.data.items[0].id] } });
  assert.equal(upload.isError, false);
  const completed = JSON.parse(upload.content[0].text);
  assert.equal(completed.data.status, 'completed');
  assert.equal(completed.data.uploadedCount, 1);
  const manifest = integrationManifest();
  assert.ok(manifest.tools.find(tool => tool.name === 'import_local_media').confirmation);
  assert.ok(manifest.tools.find(tool => tool.name === 'create_memory').confirmation);
});

test('one confirmed folder import attaches a batch to its explicit memory and survives retries', async t => {
  const ctx = await setup(t);
  await writeFile(join(ctx.library, 'second.jpg'), await photo('#123456'));
  const ids = (await ctx.listing()).items.map(item => item.id);
  const other = (await ctx.voice('create_memory', { title: ctx.event.title })).data;
  await ctx.voice('import_local_media', { ids, linkToMemory: true }, { status: 400 });
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 0);
  await ctx.voice('select_event', { query: ctx.event.title }, { status: 409 });
  const result = (await ctx.voice('import_local_media', { ids, eventId: ctx.event.id, linkToMemory: true })).data;
  assert.equal(result.status, 'completed');
  assert.equal(result.uploadedCount, 2);
  assert.equal(result.linkedCount, 2);
  assert.equal((await ctx.voice('get_capture_inbox')).data.length, 0);
  let snapshot = (await ctx.request(ctx.path + '/snapshot')).data;
  assert.equal(snapshot.events.find(event => event.id === ctx.event.id).sourceIds.length, 2);
  assert.equal(snapshot.events.find(event => event.id === other.id).sourceIds.length, 0);
  assert.equal(snapshot.capture.localImport.eventId, ctx.event.id);
  assert.equal(snapshot.capture.localImport.linkedCount, 2);
  assert.equal(snapshot.capture.localImport.items.length, 2);
  const repeated = (await ctx.voice('import_local_media', { ids, eventId: ctx.event.id, linkToMemory: true })).data;
  assert.equal(repeated.uploadedCount, 0);
  assert.equal(repeated.duplicateCount, 2);
  assert.equal(repeated.linkedCount, 2);
  const selected = await ctx.voice('select_event', { query: other.id });
  assert.equal(selected.data.eventId, other.id);
  const grant = snapshot.capture.sessions[0].grantId;
  await ctx.request(ctx.path + '/capture/grants/' + grant + '/revoke', {});
  snapshot = (await ctx.request(ctx.path + '/snapshot')).data;
  assert.equal(snapshot.capture.localImport.items.length, 0, 'receipt must not reveal withdrawn sources');
});

test('pending imports retain their intended memory even if selection changes', async t => {
  const ctx = await setup(t);
  const ids = (await ctx.listing()).items.map(item => item.id);
  await ctx.voice('import_local_media', { ids, eventId: ctx.event.id });
  await ctx.voice('create_memory', { title: 'Mont-Tremblant village photo JPG' });
  const pending = (await ctx.voice('get_capture_inbox')).data;
  assert.equal(pending[0].candidates[0].id, ctx.event.id);
  assert.match(pending[0].candidates[0].reason, /Imported for this memory/);
});
