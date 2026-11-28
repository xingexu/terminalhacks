import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createStore } from '../apps/api/store.mjs';
import { createApp } from '../apps/api/server.mjs';
import { createEvent, walkableWorlds } from '../apps/api/service.mjs';
import { destinations, destinationFor, seedMemoryLibrary, ensureMemoryTour } from '../apps/api/demo-library.mjs';

test('curated destinations require complete place names and respect the explicit location', () => {
  for (const placeLabel of ['Niagara Region', 'The Royal Canadian Legion', 'Religion Museum', 'Toronto lampmaker',
    'Toronto campmeeting', 'AMPM, California', 'Emerald Lake, Ontario', 'Emerald Lake, Yoho National Park',
    'Athabasca University', 'Rideau Centre', 'Lake Louiseside', 'Gionville']) {
    assert.equal(destinationFor({ title: 'My memory', placeLabel }), undefined, placeLabel);
  }
  for (const [placeLabel, key] of [
    ['Mont-Tremblant, Québec', 'tremblant'], ['Mont–Tremblant', 'tremblant'],
    ['Kyoto, Japan', 'japan'], ['Gion, Kyoto', 'japan'], ['Hanamikoji Street', 'japan'],
    ['Toronto AMPM', 'ampm'], ['AM / PM, Toronto', 'ampm'],
    ['Takakkaw Falls, Yoho National Park', 'yoho'], ['Rideau Canal, Ottawa', 'rideau-canal'],
    ['Bright Angel Trail, Grand Canyon', 'bright-angel']
  ]) {
    assert.equal(destinationFor({ title: 'My memory', placeLabel })?.key, key, placeLabel);
  }
  assert.equal(destinationFor({ title: 'Our Kyoto trip', placeLabel: 'Niagara Region' }), undefined);
  assert.equal(destinationFor({ title: 'Our Kyoto trip', placeLabel: 'Mont-Tremblant' })?.key, 'tremblant');
  assert.equal(destinationFor({ title: 'Our Mont-Tremblant trip', placeLabel: 'Unknown location' })?.key, 'tremblant');
  assert.equal(destinationFor({ title: 'Our Mont-Tremblant trip' })?.key, 'tremblant');
  assert.equal(destinationFor({}), undefined);
  assert.equal(destinationFor({ sampleDestination: 'yoho', title: 'Emerald Lake', placeLabel: 'Ontario' })?.key, 'yoho');
  assert.equal(destinationFor({ sampleDestination: 'missing', placeLabel: 'Kyoto' }), undefined);
});

test('changing a memory location retires its generated route and all active navigation', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-place-change-'));
  const store = createStore(dir);
  try {
    const project = store.create('alice', 'My Memories');
    const event = store.update('alice', project.id, null, state => {
      const created = createEvent(state, { title: 'Winter in Mont-Tremblant', placeLabel: 'Mont-Tremblant' });
      state.media.push({ id: 'photo', mime: 'image/jpeg', pending: false });
      created.sourceIds = ['photo'];
      state.session.lens = 'all';
      return created;
    }).data;
    const original = await ensureMemoryTour(store, 'alice', project.id, dir, event.id);
    assert.equal(original.locationMatch, 'tremblant');
    store.update('alice', project.id, null, state => {
      state.events.find(item => item.id === event.id).placeLabel = 'Kyoto, Japan';
      Object.assign(state.session, { activeWorldId: original.id, activeViewerId: 'viewer',
        anchorId: state.anchors.find(item => item.worldId === original.id).id, anchorNavigationId: 'navigation' });
      for (const field of ['movement', 'movementReceipt', 'streetViewPlace', 'streetViewNavigation']) {
        state.session[field] = { worldId: original.id };
      }
    });
    const replacements = await Promise.all([
      ensureMemoryTour(store, 'alice', project.id, dir, event.id),
      ensureMemoryTour(store, 'alice', project.id, dir, event.id)
    ]);
    assert.equal(replacements[0].id, replacements[1].id);
    assert.equal(replacements[0].locationMatch, 'japan');
    const changed = store.read('alice', project.id);
    assert.equal(changed.worlds.find(item => item.id === original.id).revoked, true);
    assert.equal(changed.worlds.find(item => item.id === original.id).approved, false);
    assert.equal(changed.anchors.some(item => item.worldId === original.id), false);
    assert.deepEqual(walkableWorlds(changed).map(item => item.id), [replacements[0].id]);
    assert.equal(changed.session.activeWorldId, null);
    assert.equal(changed.session.anchorId, null);
    assert.equal(changed.session.anchorNavigationId, null);
    for (const field of ['activeViewerId', 'movement', 'movementReceipt', 'streetViewPlace', 'streetViewNavigation']) {
      assert.equal(changed.session[field], undefined, field);
    }
    store.update('alice', project.id, null, state => { state.media[0].revoked = true; });
    assert.equal(await ensureMemoryTour(store, 'alice', project.id, dir, event.id), null);
    assert.equal(store.read('alice', project.id).worlds.find(item => item.id === replacements[0].id).revoked, true);
    store.update('alice', project.id, null, state => { state.media[0].revoked = false; });
    const restored = await ensureMemoryTour(store, 'alice', project.id, dir, event.id);
    assert.notEqual(restored.id, replacements[0].id);
    assert.equal(restored.locationMatch, 'japan');
    store.update('alice', project.id, null, state => {
      state.events.find(item => item.id === event.id).placeLabel = 'Niagara Region';
    });
    assert.equal(await ensureMemoryTour(store, 'alice', project.id, dir, event.id), null);
    const unsupported = store.read('alice', project.id);
    assert.equal(walkableWorlds(unsupported).length, 0);
    assert.equal(unsupported.anchors.length, 0);
  } finally { store.close(); await rm(dir, { recursive: true, force: true }); }
});

test('adding photos preserves route, anchors and saved recollection bindings', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-more-photos-'));
  const store = createStore(dir);
  try {
    const project = store.create('alice', 'My Memories');
    const event = store.update('alice', project.id, null, state => {
      const created = createEvent(state, { title: 'My trip', placeLabel: 'Mont-Tremblant' });
      state.media.push({ id: 'original-photo', mime: 'image/jpeg', pending: false });
      created.sourceIds = ['original-photo'];
      state.session.lens = 'all';
      return created;
    }).data;
    const original = await ensureMemoryTour(store, 'alice', project.id, dir, event.id);
    const anchors = store.read('alice', project.id).anchors;
    store.update('alice', project.id, null, state => {
      state.recollections.push({ id: 'memory-detail', eventId: event.id, anchorId: anchors[0].id,
        text: 'We stopped here for lunch.' });
      state.session.activeWorldId = original.id;
      state.session.anchorId = anchors[0].id;
      state.media.push({ id: 'new-photo', mime: 'image/jpeg', pending: false });
      state.events.find(item => item.id === event.id).sourceIds.push('new-photo');
    });
    const reused = await ensureMemoryTour(store, 'alice', project.id, dir, event.id);
    assert.equal(reused.id, original.id);
    assert.deepEqual(reused.sourceIds, ['original-photo']);
    const after = store.read('alice', project.id);
    assert.equal(after.worlds.length, 1);
    assert.deepEqual(after.anchors, anchors);
    assert.equal(after.session.activeWorldId, original.id);
    assert.equal(after.session.anchorId, anchors[0].id);
    assert.equal(after.recollections[0].anchorId, anchors[0].id);
    assert.equal(after.anchors.some(anchor => anchor.id === after.recollections[0].anchorId), true);
    // Removing evidence the route actually used must still invalidate it even
    // when the memory retains another reviewed photo.
    store.update('alice', project.id, null, state => {
      state.events.find(item => item.id === event.id).sourceIds = ['new-photo'];
    });
    const replaced = await ensureMemoryTour(store, 'alice', project.id, dir, event.id);
    assert.notEqual(replaced.id, original.id);
    assert.deepEqual(replaced.sourceIds, ['new-photo']);
    const invalidated = store.read('alice', project.id);
    assert.equal(invalidated.worlds.find(world => world.id === original.id).revoked, true);
    assert.equal(invalidated.recollections[0].anchorId, undefined);
    assert.equal(invalidated.recollections[0].text, 'We stopped here for lunch.');
  } finally { store.close(); await rm(dir, { recursive: true, force: true }); }
});

test('route invalidation preserves explicitly imported tours', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-imported-tour-'));
  const store = createStore(dir);
  try {
    const project = store.create('alice', 'My Memories');
    store.update('alice', project.id, null, state => {
      const event = createEvent(state, { title: 'A local memory', placeLabel: 'Niagara Region' });
      state.worlds.push({ id: 'custom-tour', eventId: event.id, format: 'tour', approved: true, status: 'ready',
        sourceIds: [], provider: 'Google Street View' });
      state.anchors.push({ id: 'custom-stop', eventId: event.id, worldId: 'custom-tour' });
    });
    assert.equal(await ensureMemoryTour(store, 'alice', project.id, dir), null);
    const state = store.read('alice', project.id);
    assert.equal(state.worlds[0].revoked, undefined);
    assert.equal(state.worlds[0].approved, true);
    assert.equal(state.anchors[0].id, 'custom-stop');
  } finally { store.close(); await rm(dir, { recursive: true, force: true }); }
});

test('destination gallery is private, attributed, idempotent and does not open a viewer', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-library-'));
  const store = createStore(dir);
  try {
    const project = store.create('alice', 'My Memories');
    await seedMemoryLibrary(store, 'alice', project.id, dir);
    const state = store.read('alice', project.id);
    assert.equal(state.events.length, destinations.length);
    assert.equal(state.media.length, destinations.length);
    assert(state.media.every(item => (item.attribution?.sourceUrl || item.provenance === 'imagined') && !item.pending && !item.capturedAt));
    assert(state.events.every(item => item.sampleDestination && item.startAt === null));
    assert.equal(state.session.anchorId, null);
    assert(!state.session.activeWorldId);
    assert.throws(() => store.read('bob', project.id), /unavailable/);
    await seedMemoryLibrary(store, 'alice', project.id, dir);
    assert.equal(store.read('alice', project.id).events.length, destinations.length);
    const lake = state.events.find(item => item.sampleDestination === 'lake-louise');
    state.session.eventId = lake.id; state.session.lens = 'all';
    assert.equal(walkableWorlds(state).length, 1);
    const route = JSON.parse(await readFile(walkableWorlds(state)[0].storage));
    assert(route.nodes[0].streetView.lat > 51);
    assert.deepEqual(route.nodes[0].sourceIds, lake.sourceIds);
    const memory = store.update('alice', project.id, null, current => createEvent(current, {title:'My Mont-Tremblant trip', placeLabel:'Mont-Tremblant'})).data;
    assert.equal(await ensureMemoryTour(store, 'alice', project.id, dir), null, 'no route before a reviewed photo');
    store.update('alice', project.id, null, current => { current.events.find(item => item.id === memory.id).sourceIds = [current.media[0].id]; });
    await Promise.all([ensureMemoryTour(store, 'alice', project.id, dir), ensureMemoryTour(store, 'alice', project.id, dir)]);
    const after = store.read('alice', project.id);
    assert.equal(after.worlds.filter(item => item.eventId === memory.id).length, 1);
    assert.equal(after.anchors.filter(item => item.eventId === memory.id).length, 3);
    assert.equal(destinationFor({ title:'Unknown beach', placeLabel:'Somewhere' }), undefined);
  } finally { store.close(); await rm(dir, {recursive:true,force:true}); }
});

test('fresh web bootstrap seeds destinations instead of old fixtures and keeps sessions separate', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-bootstrap-'));
  const app = await createApp({dataDir:dir,serveWeb:false});
  try {
    const a = await app.inject('/v1/bootstrap');
    const b = await app.inject('/v1/bootstrap');
    const project = a.json().data[0];
    assert.equal(project.title, 'My Memories');
    assert.notEqual(project.id, b.json().data[0].id);
    const own = await app.inject({url:`/v1/projects/${project.id}/snapshot`,headers:{cookie:a.headers['set-cookie'].split(';')[0]}});
    assert.equal(own.json().data.events.length, destinations.length);
    const denied = await app.inject({url:`/v1/projects/${project.id}/snapshot`,headers:{cookie:b.headers['set-cookie'].split(';')[0]}});
    assert.equal(denied.statusCode,404);
  } finally { await app.close(); await rm(dir,{recursive:true,force:true}); }
});
