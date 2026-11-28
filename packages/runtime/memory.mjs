import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import Ajv from 'ajv/dist/2020.js';
import formats from 'ajv-formats';

const ajv = new Ajv({ strict: false });
formats(ajv);
const schema = name => JSON.parse(readFileSync(new URL('../contracts/' + name + '.schema.json', import.meta.url)));
export const validateCommand = ajv.compile(schema('command-envelope'));
export const validateObservation = ajv.compile(schema('capture-observation'));
export const uid = () => randomUUID();
export const now = () => new Date().toISOString();
export const profiles = ['natural', 'nostalgic', 'documentary', 'vivid'];
export const views = ['universe', 'explore', 'shared', 'community', 'generate', 'watch', 'create', 'remember', 'archive'];
export const DEMO_SAMPLE_VERSION = 1;

export class Problem extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    Object.assign(this, { status, code, details });
  }
}

export function requireCondition(condition, status, code, message, details) {
  if (!condition) throw new Problem(status, code, message, details);
}

export function digest(value) {
  function canonical(item) {
    if (item === undefined) return null;
    if (item === null || typeof item !== 'object') return item;
    if (Array.isArray(item)) return item.map(canonical);
    return Object.fromEntries(Object.keys(item).sort().map(key => [key, canonical(item[key])]));
  }
  return createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
}

const legacyDemoTitle = 'The Dolomites';
const legacyDemoEvents = [
  { id: 'e-lake', title: 'Lago di Braies', placeLabel: 'South Tyrol, Italy', startAt: '2024-10-12T10:00:00+02:00', story: 'The lake was still that morning. From the old boathouse, the mountains seemed to go on forever below the waterline.', gps: [46.694, 12.085], sourceIds: ['m-lake', 'm-boats'], tags: 'lake water harbor rowboats dock dolomites autumn' },
  { id: 'e-cabin', title: 'The mountain refuge', placeLabel: 'South Tyrol, Italy', startAt: '2024-10-13T16:00:00+02:00', story: 'After a long climb, we found a little wooden refuge tucked against the mountain.', gps: [46.675, 12.113], sourceIds: ['m-cabin'], tags: 'cabin coffee refuge dinner wood afternoon dolomites' },
  { id: 'e-trail', title: 'Sunrise at Tre Cime', placeLabel: 'Belluno, Italy', startAt: '2024-10-14T07:00:00+02:00', story: 'We set out before sunrise and reached the ridge as the first light found the peaks.', gps: [46.618, 12.303], sourceIds: ['m-trail'], tags: 'sunrise hike trail mountain dawn peaks dolomites' }
];
const legacyDemoMedia = [
  { id: 'm-lake', caption: 'From the lakeshore', demoFile: 'lake.webp', hash: digest('lake') },
  { id: 'm-boats', caption: 'The old boathouse', demoFile: 'boats.webp', hash: digest('boats') },
  { id: 'm-cabin', caption: 'A refuge in the mountains', demoFile: 'cabin.webp', hash: digest('cabin') },
  { id: 'm-trail', caption: 'First light on the ridge', demoFile: 'trail.webp', hash: digest('trail') }
];
const legacyDemoAnchors = [
  { id: 'a-lake', eventId: 'e-lake', sourceIds: ['m-lake'], title: 'Lakeshore', position: [0, 0, 0], worldId: 'trail-e-lake' },
  { id: 'a-boats', eventId: 'e-lake', sourceIds: ['m-boats'], title: 'Boathouse', position: [1, 0, 0], worldId: 'trail-e-lake' },
  { id: 'a-cabin', eventId: 'e-cabin', sourceIds: ['m-cabin'], title: 'Refuge', position: [0, 0, 0], worldId: 'trail-e-cabin' },
  { id: 'a-trail', eventId: 'e-trail', sourceIds: ['m-trail'], title: 'Ridge', position: [0, 0, 0], worldId: 'trail-e-trail' }
];
const demoEvents = [
  { id: 'e-lake', title: 'Place Saint-Bernard village', placeLabel: 'Mont-Tremblant, Québec, Canada', startAt: '2025-01-18T15:00:00-05:00', story: 'We wandered through Place Saint-Bernard as snow settled over the village. The gondola rose above the rooftops, and the lights made the evening feel unhurried.', gps: [46.2142, -74.5859], sourceIds: ['m-lake', 'm-boats'], tags: 'Mont Tremblant Québec Place Saint-Bernard village snow gondola winter' },
  { id: 'e-cabin', title: 'Après-ski in the village', placeLabel: 'Mont-Tremblant, Québec, Canada', startAt: '2025-01-19T18:00:00-05:00', story: 'After skiing, we warmed up in the village and watched the snow gather outside while the last lifts went quiet.', gps: [46.2135, -74.5867], sourceIds: ['m-cabin'], tags: 'Mont Tremblant Québec après-ski village winter evening' },
  { id: 'e-trail', title: 'First tracks at Tremblant', placeLabel: 'Mont-Tremblant, Québec, Canada', startAt: '2025-01-20T07:30:00-05:00', story: 'We reached the lift early and carved the first tracks through fresh snow, with the Laurentians opening below us.', gps: [46.2332, -74.5557], sourceIds: ['m-trail'], tags: 'Mont Tremblant Québec skiing first tracks Laurentians snow winter' }
];
const demoMedia = [
  { id: 'm-lake', caption: 'Place Saint-Bernard village', demoFile: 'tremblant-village.webp' },
  { id: 'm-boats', caption: 'The gondola above the village', demoFile: 'tremblant-gondola.webp' },
  { id: 'm-cabin', caption: 'Après-ski in the village', demoFile: 'tremblant-apres.webp' },
  { id: 'm-trail', caption: 'First tracks at Tremblant', demoFile: 'tremblant-ski.webp' }
];
const demoAnchors = [
  { id: 'a-lake', eventId: 'e-lake', sourceIds: ['m-lake'], title: 'Saint-Bernard village', position: [0, 0, 0] },
  { id: 'a-boats', eventId: 'e-lake', sourceIds: ['m-boats'], title: 'Gondola', position: [1, 0, 0] },
  { id: 'a-cabin', eventId: 'e-cabin', sourceIds: ['m-cabin'], title: 'Après-ski', position: [0, 0, 0] },
  { id: 'a-trail', eventId: 'e-trail', sourceIds: ['m-trail'], title: 'First tracks', position: [0, 0, 0] }
];
const eventSampleFields = ['title', 'placeLabel', 'startAt', 'story', 'gps', 'sourceIds', 'tags'];
const eventRecognitionFields = ['title', 'placeLabel', 'startAt', 'story', 'gps', 'tags'];
const mediaSampleFields = ['caption', 'demoFile', 'hash'];
const anchorSampleFields = ['eventId', 'sourceIds', 'title', 'position', 'worldId'];

function matchesSeedFields(record, seed, fields) {
  return fields.every(field => Object.hasOwn(record, field) && digest(record[field]) === digest(seed[field]));
}

function profileSetHistory(item) {
  return profiles.some(profile => item.label === 'Applied ' + profile + ' grade');
}

function hasMaterialEventHistory(state, eventId) {
  return (state.history ?? []).some(item => item.eventId === eventId && !profileSetHistory(item)) ||
    (state.changes ?? []).some(item => item.targetId === eventId && item.type !== 'profile.set');
}

function hasSeedAnchors(state, eventId) {
  const expected = legacyDemoAnchors.filter(anchor => anchor.eventId === eventId);
  const actual = (state.anchors ?? []).filter(anchor => anchor.eventId === eventId);
  return actual.length === expected.length && expected.every(seed => {
    const anchor = actual.find(item => item.id === seed.id);
    return anchor && matchesSeedFields(anchor, seed, anchorSampleFields);
  });
}

function canMigrateDemoEvent(state, seed) {
  const event = (state.events ?? []).find(item => item.id === seed.id);
  if (!event || event.version !== 0 || !matchesSeedFields(event, seed, eventSampleFields)) return false;
  if ((state.recollections ?? []).some(item => item.eventId === seed.id) || hasMaterialEventHistory(state, seed.id)) return false;
  if ((state.worlds ?? []).some(item => item.eventId === seed.id) ||
      (state.sceneJobs ?? []).some(item => item.eventId === seed.id)) return false;
  if ((state.events ?? []).some(item => item.id !== seed.id && item.sourceIds?.some(id => seed.sourceIds.includes(id)))) return false;

  const sourceSeeds = legacyDemoMedia.filter(item => seed.sourceIds.includes(item.id));
  if (sourceSeeds.length !== seed.sourceIds.length || !sourceSeeds.every(mediaSeed => {
    const item = (state.media ?? []).find(entry => entry.id === mediaSeed.id);
    return item && item.provenance === 'imagined' && !item.revoked && matchesSeedFields(item, mediaSeed, mediaSampleFields);
  })) return false;
  return hasSeedAnchors(state, seed.id);
}

export function migrateDemoSample(state, storedTitle = state.title) {
  if (state.demo !== true || Number(state.demoSampleVersion ?? 0) >= DEMO_SAMPLE_VERSION) return false;
  const events = state.events ?? [];
  const media = state.media ?? [];
  const anchors = state.anchors ?? [];
  const hasLegacySample = legacyDemoEvents.some(seed => {
    const event = events.find(item => item.id === seed.id);
    return event && eventRecognitionFields.some(field => Object.hasOwn(event, field) &&
      digest(event[field]) === digest(seed[field]));
  }) || legacyDemoMedia.some(seed => {
    const item = media.find(entry => entry.id === seed.id);
    return item?.provenance === 'imagined' && !item.revoked && matchesSeedFields(item, seed, mediaSampleFields);
  }) || legacyDemoAnchors.some(seed => {
    const anchor = anchors.find(item => item.id === seed.id);
    return anchor && matchesSeedFields(anchor, seed, anchorSampleFields);
  });
  if (!hasLegacySample) return false;

  const migrated = legacyDemoEvents.filter(seed => canMigrateDemoEvent(state, seed));
  for (const legacy of migrated) {
    const event = events.find(item => item.id === legacy.id);
    const replacement = demoEvents.find(item => item.id === legacy.id);
    for (const field of eventSampleFields) event[field] = structuredClone(replacement[field]);
    event.version += 1;

    for (const mediaSeed of legacyDemoMedia.filter(item => legacy.sourceIds.includes(item.id))) {
      const item = media.find(entry => entry.id === mediaSeed.id);
      const next = demoMedia.find(entry => entry.id === mediaSeed.id);
      item.caption = next.caption;
      item.demoFile = next.demoFile;
      item.hash = digest(next.demoFile);
    }
    for (const anchorSeed of legacyDemoAnchors.filter(item => item.eventId === legacy.id)) {
      anchors.find(item => item.id === anchorSeed.id).title = demoAnchors.find(item => item.id === anchorSeed.id).title;
    }
  }

  state.demoSampleVersion = DEMO_SAMPLE_VERSION;
  if (migrated.length) {
    if (state.title === legacyDemoTitle) {
      state.title = storedTitle === legacyDemoTitle ? 'Mont Tremblant' : storedTitle;
    }
    state.previews = {};
    appendChange(state, 'Updated Mont Tremblant demo sample', null);
    state.seq += 1;
  }
  return true;
}

export function createMemory(title, demo = false) {
  const events = demo ? demoEvents.map(event => ({ ...structuredClone(event), version: 0 })) : [];
  const media = demo ? demoMedia.map(item => ({
    ...structuredClone(item), mime: 'image/webp', capturedAt: null, provenance: 'imagined',
    hash: digest(item.demoFile)
  })) : [];
  const anchors = demo ? demoAnchors.map(anchor => ({ ...structuredClone(anchor), worldId: 'trail-' + anchor.eventId })) : [];
  return {
    title, demo, ...(demo && { demoSampleVersion: DEMO_SAMPLE_VERSION }), revision: 0, seq: 0, visualProfile: 'natural', events, media, anchors,
    session: { eventId: events[0]?.id ?? null, anchorId: anchors[0]?.id ?? null, view: 'explore', lens: demo ? 'all' : 'originals' },
    recollections: [], history: [], changes: [], requests: {}, previews: {}, jobs: [], worlds: [],
    capture: { sessions: [], observations: [] }
  };
}

export const eventById = (state, id) => state.events.find(event => event.id === id);
export const mediaById = (state, id) => state.media.find(item => item.id === id && !item.revoked);
export const isOriginal = item => item?.provenance === 'original';
export const lensAllows = (item, lens) => Boolean(item && !item.revoked && (lens === 'all' || isOriginal(item)));

export function eventDependencies(state, eventId, lens) {
  const event = eventById(state, eventId);
  if (!event) return null;
  const material = event.sourceIds.map(id => mediaById(state, id)).filter(item => lensAllows(item, lens));
  const recollections = state.recollections.filter(item => item.eventId === eventId && (!item.audioMediaId || mediaById(state, item.audioMediaId)));
  return {
    event, profile: state.visualProfile, lens,
    media: material.filter(item => item.mime.startsWith('image/') || item.mime.startsWith('video/')),
    anchors: state.anchors.filter(anchor => anchor.eventId === eventId),
    recollections,
    narration: recollections.map(item => mediaById(state, item.audioMediaId)).find(item => item && lensAllows(item, lens)) ?? null
  };
}

export function sceneDependencies(state, eventId, sourceId) {
  const event = eventById(state, eventId);
  const source = event?.sourceIds.includes(sourceId) ? mediaById(state, sourceId) : undefined;
  return { eventId, sourceId, hash: source?.hash ?? null, provenance: source?.provenance ?? null };
}

export function invalidateJobs(state) {
  for (const job of state.sceneJobs ?? []) {
    if (['queued', 'interpreting', 'building', 'ready'].includes(job.status) && job.inputHash !== digest(sceneDependencies(state, job.eventId, job.sourceId))) {
      job.status = 'stale';
      job.error = 'The source memory changed. Generate a scene from its current version.';
    }
  }
  for (const world of state.worlds ?? []) {
    if (world.generation && world.generation.dependenciesHash !== digest(sceneDependencies(state, world.eventId, world.sourceIds[0]))) {
      world.status = 'stale';
      world.approved = false;
    }
  }
  for (const job of state.jobs ?? []) {
    if (!['queued', 'running', 'ready'].includes(job.status)) continue;
    if (job.inputHash !== digest(eventDependencies(state, job.eventId, job.lens))) {
      job.status = 'stale';
      job.approved = false;
    }
  }
}

export function appendChange(state, label, eventId, inverse = null) {
  state.revision += 1;
  state.history.unshift({ revision: state.revision, label, eventId, at: now() });
  if (inverse) state.changes.unshift({ revision: state.revision, ...inverse });
  invalidateJobs(state);
}

export function applyCommand(state, command, actor, observationId) {
  const { targetId, payload, type } = command;
  const event = eventById(state, targetId);
  requireCondition(event, 404, 'EVENT_NOT_FOUND', 'That memory is unavailable.');
  let inverse;
  let label;
  let data;
  switch (type) {
    case 'event.correct': {
      const { position, ...patch } = payload.patch;
      const anchor = state.anchors.find(item => item.id === state.session.anchorId && item.eventId === event.id);
      requireCondition(!position || anchor, 400, 'ANCHOR_REQUIRED', 'Select a waypoint before editing its position.');
      const before = Object.fromEntries(Object.keys(patch).map(key => [key, event[key]]));
      inverse = { type, targetId, before, ...(position && { anchorId: anchor.id, position: anchor.position }) };
      Object.assign(event, patch);
      if (position) anchor.position = position;
      event.version += 1;
      label = 'Corrected ' + event.title;
      data = { before, after: patch };
      break;
    }
    case 'event.media.link': {
      const source = mediaById(state, payload.mediaId);
      requireCondition(source && source.mime !== 'audio/webm' && source.mime !== 'audio/mp4', 404, 'SOURCE_NOT_FOUND', 'That visual source is unavailable.');
      requireCondition(!source.pending || state.capture.observations.some(item =>
        item.id === observationId && item.status === 'pending' && item.mediaId === source.id),
        409, 'REVIEW_REQUIRED', 'Review this source through the Capture inbox.');
      requireCondition(!event.sourceIds.includes(source.id), 409, 'ALREADY_LINKED', 'This source is already linked to the memory.');
      event.sourceIds.push(source.id);
      event.relations = { ...event.relations, [source.id]: payload.relation };
      event.version += 1;
      inverse = { type, targetId, mediaId: source.id };
      label = 'Linked ' + source.caption;
      data = { mediaId: source.id, caption: source.caption, relation: payload.relation };
      break;
    }
    case 'recollection.add': {
      const anchor = state.anchors.find(item => item.id === payload.anchorId && item.eventId === targetId);
      const audio = mediaById(state, payload.audioMediaId);
      requireCondition(!payload.anchorId || anchor, 404, 'ANCHOR_NOT_FOUND', 'That waypoint is unavailable.');
      requireCondition(!payload.audioMediaId || audio?.mime.startsWith('audio/'), 404, 'SOURCE_NOT_FOUND', 'That voice recording is unavailable.');
      requireCondition(!audio?.pending || state.capture.observations.some(item =>
        item.id === observationId && item.status === 'pending' && item.mediaId === audio.id),
        409, 'REVIEW_REQUIRED', 'Review this voice note through the Capture inbox.');
      const item = { ...payload, id: uid(), eventId: event.id, actor, provenance: 'recollected', at: now() };
      state.recollections.push(item);
      inverse = { type, targetId, id: item.id };
      label = 'Added a recollection to ' + event.title;
      data = { text: item.text };
      break;
    }
    case 'anchor.add': {
      const world = state.worlds?.find(item => item.id === payload.worldId && item.eventId === event.id && item.approved && !item.revoked);
      requireCondition(world || payload.worldId === 'trail-' + event.id, 404, 'WORLD_NOT_FOUND', 'That scene is unavailable.');
      requireCondition(payload.sourceIds.every(id => event.sourceIds.includes(id) && mediaById(state, id)), 404, 'SOURCE_NOT_FOUND', 'A waypoint source is unavailable.');
      const anchor = { ...payload, id: uid(), eventId: event.id, title: 'Waypoint ' + (state.anchors.filter(item => item.eventId === event.id).length + 1) };
      state.anchors.push(anchor);
      inverse = { type, targetId, id: anchor.id };
      label = 'Added ' + anchor.title;
      data = { title: anchor.title, position: anchor.position };
      break;
    }
    case 'profile.set':
      inverse = { type, targetId, profile: state.visualProfile };
      data = { before: state.visualProfile, after: payload.preset };
      state.visualProfile = payload.preset;
      label = 'Applied ' + payload.preset + ' grade';
      break;
    case 'artifact.approve': {
      const job = state.jobs.find(item => item.id === payload.artifactId && item.eventId === targetId);
      const world = state.worlds?.find(item => item.id === payload.artifactId && item.eventId === targetId && !item.revoked);
      const asset = world || job;
      requireCondition(asset?.status === 'ready' && asset.inputHash === payload.dependencyHash && asset.contentHash,
        409, 'ARTIFACT_CHANGED', 'This export is no longer ready for approval.');
      asset.approved = true;
      inverse = { type, targetId, id: asset.id };
      label = world ? 'Approved a reconstructed scene' : 'Approved a film export';
      data = { artifactId: asset.id, contentHash: asset.contentHash };
      break;
    }
    case 'undo': {
      const change = state.changes[0];
      requireCondition(change?.revision === payload.revisionToUndo && change.targetId === targetId, 409, 'UNDO_UNAVAILABLE', 'That change can no longer be undone.');
      undoChange(state, event, change);
      state.changes.shift();
      label = 'Undid revision ' + change.revision;
      data = { revisionToUndo: change.revision };
      break;
    }
  }
  appendChange(state, label, event.id, inverse);
  return { label, ...data };
}

function undoChange(state, event, change) {
  switch (change.type) {
    case 'event.correct': {
      Object.assign(event, change.before);
      const anchor = state.anchors.find(item => item.id === change.anchorId);
      if (anchor) anchor.position = change.position;
      event.version += 1;
      break;
    }
    case 'event.media.link':
      event.sourceIds = event.sourceIds.filter(id => id !== change.mediaId);
      delete event.relations?.[change.mediaId];
      event.version += 1;
      break;
    case 'recollection.add':
      state.recollections = state.recollections.filter(item => item.id !== change.id);
      break;
    case 'anchor.add':
      state.anchors = state.anchors.filter(item => item.id !== change.id);
      state.recollections = state.recollections.map(item => item.anchorId === change.id ? { ...item, anchorId: undefined } : item);
      if (state.session.anchorId === change.id) state.session.anchorId = null;
      break;
    case 'profile.set':
      state.visualProfile = change.profile;
      break;
    case 'artifact.approve': {
      const asset = state.jobs.find(item => item.id === change.id) || state.worlds?.find(item => item.id === change.id);
      if (asset) asset.approved = false;
      break;
    }
  }
}

export function rank(state, query, eventId = null) {
  const tokens = [...new Set(query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [])];
  const matches = value => tokens.filter(word => word.length > 1 && value.toLowerCase().includes(word)).length;
  return state.media.filter(item => !item.pending && lensAllows(item, state.session.lens)).flatMap(item => {
    const events = state.events.filter(event => event.sourceIds.includes(item.id));
    if (eventId && !events.some(event => event.id === eventId)) return [];
    const caption = matches(item.caption);
    const eventMatch = events.map(event => ({ event, score: matches([event.title, event.placeLabel, event.tags, event.story].join(' ')) }))
      .sort((a, b) => b.score - a.score)[0];
    const score = caption * 3 + (eventMatch?.score ?? 0);
    return score ? [{ mediaId: item.id, caption: item.caption, eventId: eventMatch?.event.id ?? null, score, reason: caption ? 'Source caption match' : 'Linked memory match' }] : [];
  }).sort((a, b) => b.score - a.score || a.mediaId.localeCompare(b.mediaId)).slice(0, 5);
}
