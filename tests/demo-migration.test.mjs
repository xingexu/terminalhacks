import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { createStore } from '../apps/api/store.mjs';
import { applyCommand, createMemory, digest, eventDependencies } from '../packages/runtime/memory.mjs';

function legacyDemo() {
  const state = createMemory('The Dolomites', true);
  delete state.demoSampleVersion;
  state.events = [
    { id: 'e-lake', title: 'Lago di Braies', placeLabel: 'South Tyrol, Italy', startAt: '2024-10-12T10:00:00+02:00', story: 'The lake was still that morning. From the old boathouse, the mountains seemed to go on forever below the waterline.', gps: [46.694, 12.085], sourceIds: ['m-lake', 'm-boats'], tags: 'lake water harbor rowboats dock dolomites autumn', version: 0 },
    { id: 'e-cabin', title: 'The mountain refuge', placeLabel: 'South Tyrol, Italy', startAt: '2024-10-13T16:00:00+02:00', story: 'After a long climb, we found a little wooden refuge tucked against the mountain.', gps: [46.675, 12.113], sourceIds: ['m-cabin'], tags: 'cabin coffee refuge dinner wood afternoon dolomites', version: 0 },
    { id: 'e-trail', title: 'Sunrise at Tre Cime', placeLabel: 'Belluno, Italy', startAt: '2024-10-14T07:00:00+02:00', story: 'We set out before sunrise and reached the ridge as the first light found the peaks.', gps: [46.618, 12.303], sourceIds: ['m-trail'], tags: 'sunrise hike trail mountain dawn peaks dolomites', version: 0 }
  ];
  state.media = [
    { id: 'm-lake', mime: 'image/webp', caption: 'From the lakeshore', capturedAt: null, provenance: 'imagined', demoFile: 'lake.webp', hash: digest('lake') },
    { id: 'm-boats', mime: 'image/webp', caption: 'The old boathouse', capturedAt: null, provenance: 'imagined', demoFile: 'boats.webp', hash: digest('boats') },
    { id: 'm-cabin', mime: 'image/webp', caption: 'A refuge in the mountains', capturedAt: null, provenance: 'imagined', demoFile: 'cabin.webp', hash: digest('cabin') },
    { id: 'm-trail', mime: 'image/webp', caption: 'First light on the ridge', capturedAt: null, provenance: 'imagined', demoFile: 'trail.webp', hash: digest('trail') }
  ];
  state.anchors = [
    { id: 'a-lake', eventId: 'e-lake', sourceIds: ['m-lake'], title: 'Lakeshore', position: [0, 0, 0], worldId: 'trail-e-lake' },
    { id: 'a-boats', eventId: 'e-lake', sourceIds: ['m-boats'], title: 'Boathouse', position: [1, 0, 0], worldId: 'trail-e-lake' },
    { id: 'a-cabin', eventId: 'e-cabin', sourceIds: ['m-cabin'], title: 'Refuge', position: [0, 0, 0], worldId: 'trail-e-cabin' },
    { id: 'a-trail', eventId: 'e-trail', sourceIds: ['m-trail'], title: 'Ridge', position: [0, 0, 0], worldId: 'trail-e-trail' }
  ];
  return state;
}

test('fresh demo seed uses Mont Tremblant and hashes the supplied filenames', () => {
  const state = createMemory('Mont Tremblant', true);
  assert.equal(state.demoSampleVersion, 1);
  assert.deepEqual(state.events.map(event => event.id), ['e-lake', 'e-cabin', 'e-trail']);
  assert.equal(state.events[0].title, 'Place Saint-Bernard village');
  assert.match(state.events[0].startAt, /^2025-01-18/);
  assert.deepEqual(state.events.map(event => event.gps), [
    [46.2142, -74.5859], [46.2135, -74.5867], [46.2332, -74.5557]
  ]);
  assert.deepEqual(state.media.map(item => item.demoFile), [
    'tremblant-village.webp', 'tremblant-gondola.webp', 'tremblant-apres.webp', 'tremblant-ski.webp'
  ]);
  assert.ok(state.media.every(item => item.hash === digest(item.demoFile)));
});

test('startup migrates untouched seeded events while preserving personalized history', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'everwhere-demo-migration-'));
  let store;
  try {
    store = createStore(dir);
    const actor = randomUUID();
    const demo = store.create(actor, 'Mont Tremblant', true);
    const allUntouched = store.create(actor, 'The Dolomites', true);
    const nonDemo = store.create(actor, 'The Dolomites', false);
    const customDemo = store.create(actor, 'My Custom Demo', true);
    const emptyDemo = store.create(actor, 'The Dolomites', true);
    const protectedMediaDemo = store.create(actor, 'The Dolomites', true);
    store.close();
    store = null;

    const state = legacyDemo();
    state.revision = 7;
    state.seq = 12;
    state.events[0].title = 'My lakeside correction';
    state.events[0].placeLabel = 'My corrected place';
    state.events[0].version = 1;
    state.events[0].sourceIds.push('m-custom');
    state.events.push({ id: 'e-custom', title: 'A personal memory', sourceIds: [], version: 0 });
    const customMedia = { id: 'm-custom', mime: 'image/webp', caption: 'Private photo', capturedAt: null, provenance: 'original', demoFile: 'private.webp', hash: 'private-hash' };
    state.media.push(customMedia);
    const customAnchor = { id: 'a-custom', eventId: 'e-lake', sourceIds: ['m-custom'], title: 'My waypoint', position: [2, 1, 0] };
    state.anchors.push(customAnchor);
    state.recollections.push({ id: 'r-custom', eventId: 'e-lake', text: 'My own recollection' });
    state.previews = { old: { kind: 'film', eventId: 'e-lake' } };
    state.visualProfile = 'vivid';
    state.history = [
      { revision: 6, label: 'Corrected Lago di Braies', eventId: 'e-lake', at: '2025-01-01T00:00:00.000Z' },
      { revision: 5, label: 'Applied vivid grade', eventId: 'e-trail', at: '2025-01-01T00:00:00.000Z' }
    ];
    state.changes = [
      { revision: 6, type: 'event.correct', targetId: 'e-lake', before: { title: 'Lago di Braies', placeLabel: 'South Tyrol, Italy' } },
      { revision: 5, type: 'profile.set', targetId: 'e-trail', profile: 'natural' }
    ];
    state.jobs = [{
      id: 'job-personal', eventId: 'e-lake', lens: 'all', status: 'ready', approved: true,
      inputHash: digest(eventDependencies(state, 'e-lake', 'all'))
    }, {
      id: 'job-seed', eventId: 'e-cabin', lens: 'all', status: 'ready', approved: true,
      inputHash: digest(eventDependencies(state, 'e-cabin', 'all'))
    }];
    const personalizedEvent = structuredClone(state.events[0]);
    const personalizedAnchors = structuredClone(state.anchors.filter(anchor => anchor.eventId === 'e-lake'));
    const originalChanges = structuredClone(state.changes);
    const originalHistory = structuredClone(state.history);
    const beforeRevision = state.revision;
    const beforeSeq = state.seq;

    const allUntouchedState = legacyDemo();
    const nonDemoState = legacyDemo();
    nonDemoState.demo = false;
    const customDemoState = createMemory('My Custom Demo', true);
    delete customDemoState.demoSampleVersion;
    customDemoState.events = [{ id: 'e-custom-demo', title: 'A custom demo memory', sourceIds: [], version: 3 }];
    customDemoState.media = [{ id: 'm-custom-demo', mime: 'image/webp', caption: 'Custom', demoFile: 'custom.webp', hash: 'custom-hash' }];
    customDemoState.anchors = [];
    const emptyDemoState = createMemory('The Dolomites', true);
    delete emptyDemoState.demoSampleVersion;
    emptyDemoState.events = [];
    emptyDemoState.media = [];
    emptyDemoState.anchors = [];
    emptyDemoState.session = { eventId: null, anchorId: null, view: 'explore', lens: 'all' };
    const protectedMediaState = legacyDemo();
    protectedMediaState.revision = 3;
    protectedMediaState.seq = 4;
    protectedMediaState.media[0].provenance = 'original';
    protectedMediaState.media[2].revoked = true;
    protectedMediaState.media[3].demoFile = 'my-custom-trail.webp';
    protectedMediaState.media[3].hash = 'custom-trail-hash';
    const protectedEvents = structuredClone(protectedMediaState.events);
    const protectedMedia = structuredClone(protectedMediaState.media);
    const protectedAnchors = structuredClone(protectedMediaState.anchors);
    const protectedRevision = protectedMediaState.revision;
    const protectedSeq = protectedMediaState.seq;
    const db = new DatabaseSync(join(dir, 'everwhere.sqlite'));
    const update = db.prepare('UPDATE projects SET title = ?, state = ? WHERE id = ? AND actor = ?');
    update.run('The Dolomites', JSON.stringify(state), demo.id, actor);
    update.run('The Dolomites', JSON.stringify(allUntouchedState), allUntouched.id, actor);
    update.run('The Dolomites', JSON.stringify(nonDemoState), nonDemo.id, actor);
    update.run('My Custom Demo', JSON.stringify(customDemoState), customDemo.id, actor);
    update.run('The Dolomites', JSON.stringify(emptyDemoState), emptyDemo.id, actor);
    update.run('The Dolomites', JSON.stringify(protectedMediaState), protectedMediaDemo.id, actor);
    db.close();

    store = createStore(dir);
    const migrated = store.read(actor, demo.id);
    assert.equal(migrated.title, 'Mont Tremblant');
    assert.equal(migrated.demoSampleVersion, 1);
    assert.equal(migrated.revision, beforeRevision + 1);
    assert.equal(migrated.seq, beforeSeq + 1);
    assert.deepEqual(migrated.events.find(event => event.id === 'e-lake'), personalizedEvent);
    assert.equal(migrated.events.find(event => event.id === 'e-custom').title, 'A personal memory');
    assert.equal(migrated.events.find(event => event.id === 'e-cabin').title, 'Après-ski in the village');
    assert.equal(migrated.events.find(event => event.id === 'e-trail').title, 'First tracks at Tremblant');
    assert.equal(migrated.events.find(event => event.id === 'e-trail').version, 1);
    assert.deepEqual(migrated.anchors.filter(anchor => anchor.eventId === 'e-lake'), personalizedAnchors);
    assert.equal(migrated.anchors.find(anchor => anchor.id === 'a-cabin').title, 'Après-ski');
    assert.equal(migrated.anchors.find(anchor => anchor.id === 'a-trail').title, 'First tracks');
    assert.equal(migrated.media.find(item => item.id === 'm-lake').demoFile, 'lake.webp');
    assert.equal(migrated.media.find(item => item.id === 'm-custom').demoFile, 'private.webp');
    assert.equal(migrated.media.find(item => item.id === 'm-cabin').demoFile, 'tremblant-apres.webp');
    assert.equal(migrated.media.find(item => item.id === 'm-trail').demoFile, 'tremblant-ski.webp');
    assert.equal(migrated.media.find(item => item.id === 'm-trail').hash, digest('tremblant-ski.webp'));
    assert.deepEqual(migrated.media.find(item => item.id === 'm-custom'), customMedia);
    assert.deepEqual(migrated.recollections, [{ id: 'r-custom', eventId: 'e-lake', text: 'My own recollection' }]);
    assert.deepEqual(migrated.previews, {});
    assert.equal(migrated.jobs.find(job => job.id === 'job-personal').status, 'ready');
    assert.equal(migrated.jobs.find(job => job.id === 'job-seed').status, 'stale');
    assert.equal(migrated.jobs.find(job => job.id === 'job-seed').approved, false);
    assert.deepEqual(migrated.changes, originalChanges);
    assert.ok(originalHistory.every(entry => migrated.history.some(item => item.revision === entry.revision && item.eventId === entry.eventId)));
    assert.equal(store.list(actor).find(project => project.id === demo.id).title, migrated.title);

    const allMigrated = store.read(actor, allUntouched.id);
    assert.equal(allMigrated.title, 'Mont Tremblant');
    assert.deepEqual(allMigrated.events.map(event => event.title), [
      'Place Saint-Bernard village', 'Après-ski in the village', 'First tracks at Tremblant'
    ]);
    assert.deepEqual(allMigrated.media.map(item => item.demoFile), [
      'tremblant-village.webp', 'tremblant-gondola.webp', 'tremblant-apres.webp', 'tremblant-ski.webp'
    ]);
    assert.equal(allMigrated.revision, 1);
    assert.equal(allMigrated.seq, 1);

    const preservedNonDemo = store.read(actor, nonDemo.id);
    assert.deepEqual(preservedNonDemo, nonDemoState);
    assert.equal(store.list(actor).find(project => project.id === nonDemo.id).title, 'The Dolomites');
    assert.deepEqual(store.read(actor, customDemo.id), customDemoState);
    assert.equal(store.list(actor).find(project => project.id === customDemo.id).title, 'My Custom Demo');
    assert.deepEqual(store.read(actor, emptyDemo.id), emptyDemoState);
    assert.equal(store.list(actor).find(project => project.id === emptyDemo.id).title, 'The Dolomites');
    const preservedMediaDemo = store.read(actor, protectedMediaDemo.id);
    assert.equal(preservedMediaDemo.demoSampleVersion, 1);
    assert.equal(preservedMediaDemo.title, 'The Dolomites');
    assert.equal(preservedMediaDemo.revision, protectedRevision);
    assert.equal(preservedMediaDemo.seq, protectedSeq);
    assert.deepEqual(preservedMediaDemo.events, protectedEvents);
    assert.deepEqual(preservedMediaDemo.media, protectedMedia);
    assert.deepEqual(preservedMediaDemo.anchors, protectedAnchors);

    const migratedCopy = structuredClone(migrated);
    store.close();
    store = createStore(dir);
    assert.deepEqual(store.read(actor, demo.id), migratedCopy);

    const undoState = store.read(actor, demo.id);
    assert.equal(undoState.changes[0].targetId, 'e-lake');
    applyCommand(undoState, { type: 'undo', targetId: 'e-lake', payload: { revisionToUndo: 6 } }, 'owner');
    assert.equal(undoState.events.find(event => event.id === 'e-lake').title, 'Lago di Braies');
    assert.equal(undoState.events.find(event => event.id === 'e-lake').placeLabel, 'South Tyrol, Italy');
    assert.equal(undoState.changes.some(change => change.targetId === 'e-lake'), false);
  } finally {
    store?.close();
    await rm(dir, { recursive: true, force: true });
  }
});
