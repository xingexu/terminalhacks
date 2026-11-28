import { readFileSync } from 'node:fs';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ingest, removeMedia } from '../../packages/media/local.mjs';
import { normalizeAttribution } from '../../packages/media/attribution.mjs';
import { storeTour } from '../../packages/media/tour.mjs';
import { digest, uid } from '../../packages/runtime/memory.mjs';

const publicDir = fileURLToPath(new URL('../web/public/', import.meta.url));
export const destinations = JSON.parse(readFileSync(join(publicDir, 'destinations/catalog.json'), 'utf8'));
const tremblant = JSON.parse(readFileSync(new URL('./data/tremblant.tour.json', import.meta.url), 'utf8'));
const normalize = value => typeof value === 'string' ? value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[-\u2010-\u2015]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase() : '';
const placePattern = names => new RegExp(`(?:^|[^\\p{L}\\p{N}_])(?:${names})(?=$|[^\\p{L}\\p{N}_])`, 'u');
const placePatterns = [
  ['tremblant', 'tremblant'], ['lake-louise', 'lake louise'], ['banff-springs', 'upper hot springs'],
  ['cave-basin', 'cave (?:and|&) basin'], ['bright-angel', 'bright angel'], ['grand-canyon', 'grand canyon'],
  ['athabasca-falls', 'athabasca falls'], ['yoho', 'takakkaw falls'], ['gros-morne', 'gros morne|western brook pond'],
  ['cape-spear', 'cape spear'], ['rideau-canal', 'rideau canal'], ['point-pelee', 'point pelee'],
  ['japan', 'kyoto|hanamikoji|gion']
].map(([key, names]) => [key, placePattern(names)]);

export function destinationFor(event) {
  if (event.sampleDestination) return destinations.find(item => item.key === event.sampleDestination);
  const label = normalize(event.placeLabel);
  // An explicit location is authoritative; a title can mention a different trip.
  const place = !label || label === 'unknown location' ? normalize(event.title) : label;
  const match = placePatterns.find(([, pattern]) => pattern.test(place));
  // AMPM is also a widespread store name. Only the Toronto venue is curated here.
  if (!match && placePattern('am ?/? ?pm').test(place) && placePattern('toronto').test(place)) {
    return destinations.find(item => item.key === 'ampm');
  }
  return destinations.find(item => item.key === match?.[0]);
}

function tourInput(state, eventId) {
  const event = state.events.find(item => item.id === eventId);
  if (!event) return null;
  const destination = destinationFor(event);
  const sourceIds = event.sourceIds.filter(id => state.media.some(source => source.id === id &&
    !source.pending && !source.revoked && source.mime?.startsWith('image/')));
  const inputHash = destination && destination.walkthrough !== false && sourceIds.length
    ? digest({ destination: destination.key, sourceIds }) : null;
  return { event, destination, sourceIds, inputHash };
}

function invalidateStaleTours(state, input) {
  if (!input) return;
  // A route keeps its original evidence and stable anchors when more photos are
  // added. Only losing evidence used by that route makes it stale.
  const stale = state.worlds.filter(world => world.eventId === input.event.id && world.format === 'tour' &&
    world.provider === 'Google Street View' && world.locationMatch && !world.revoked &&
    (!input.inputHash || world.locationMatch !== input.destination?.key || !world.sourceIds?.length ||
      world.sourceIds.some(id => !input.sourceIds.includes(id))));
  if (!stale.length) return;
  const ids = new Set(stale.map(world => world.id));
  const removedAnchors = new Set(state.anchors.filter(anchor => ids.has(anchor.worldId)).map(anchor => anchor.id));
  for (const world of stale) Object.assign(world, { revoked: true, approved: false });
  if (state.anchors.some(anchor => ids.has(anchor.worldId) && anchor.id === state.session.anchorId)) {
    state.session.anchorId = null;
    state.session.anchorNavigationId = null;
  }
  state.anchors = state.anchors.filter(anchor => !ids.has(anchor.worldId));
  for (const recollection of state.recollections) {
    if (removedAnchors.has(recollection.anchorId)) delete recollection.anchorId;
  }
  if (ids.has(state.session.activeWorldId)) {
    state.session.activeWorldId = null;
    delete state.session.activeViewerId;
  }
  for (const field of ['movement', 'movementReceipt', 'streetViewPlace', 'streetViewNavigation']) {
    if (ids.has(state.session[field]?.worldId)) delete state.session[field];
  }
}

function routeFor(destination, sourceIds) {
  if (destination.key === 'tremblant') {
    const route = structuredClone(tremblant);
    route.nodes.forEach(node => { node.sourceIds = sourceIds; });
    route.nodes.find(node => node.id === 'entrance').description = 'Le Shack, a restaurant and cafe stop in the pedestrian village. Its doorway is beside the terrace. Enter using the named destination.';
    return route;
  }
  const { title, lat, lng, placeLabel, panorama } = destination;
  return { version: 'everwhere-tour-1', title: placeLabel, startNodeId: 'arrival', nodes: [{
    id: 'arrival', title, description: 'A live photographic view of ' + placeLabel + '. Move along the available Street View connections.',
    projection: 'streetview', streetView: { lat, lng, heading: 0, pitch: 0, ...panorama }, sourceIds, links: [],
    streetViewUrl: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`
  }] };
}

// Photos identify the memory; these curated place routes do not reconstruct its past.
export async function ensureMemoryTour(store, actor, project, dataDir, eventId) {
  // Reconcile before returning a cached route, including when the new location
  // is unsupported. Never leave the old place available under a renamed memory.
  const { state: before, data: input } = store.update(actor, project, 'world.changed', state => {
    const current = tourInput(state, eventId || state.session.eventId);
    invalidateStaleTours(state, current);
    return current;
  });
  if (!input?.inputHash) return null;
  const { event, destination, sourceIds, inputHash } = input;
  const existing = before.worlds.find(world => world.eventId === event.id && world.format === 'tour' && !world.revoked && world.status === 'ready');
  if (existing) return existing;
  const document = routeFor(destination, sourceIds);
  const asset = await storeTour(Buffer.from(JSON.stringify(document)), destination.key + '.tour.json', join(dataDir, 'projects', project));
  let retained = false;
  try {
    return store.update(actor, project, 'world.changed', state => {
      const current = tourInput(state, event.id);
      invalidateStaleTours(state, current);
      if (current?.inputHash !== inputHash) return null;
      const prior = state.worlds.find(world => world.eventId === event.id && world.format === 'tour' && !world.revoked && world.status === 'ready');
      if (prior) return prior;
      const world = { ...asset, eventId: event.id, title: destination.placeLabel, status: 'ready', approved: true,
        approval: 'approved', provenance: 'reconstructed', provider: 'Google Street View', sourceIds, inputHash, locationMatch: destination.key };
      state.worlds.push(world);
      state.anchors.push(...document.nodes.map(node => ({ id: uid(), eventId: event.id, worldId: asset.id, nodeId: node.id,
        title: node.title, sourceIds, position: [0, 0, 0] })));
      retained = true;
      return world;
    }).data;
  } finally { if (!retained) await rm(asset.storage, { force: true }); }
}

export async function seedMemoryLibrary(store, actor, project, dataDir) {
  const empty = store.read(actor, project).events.length === 0;
  for (const destination of destinations) {
    if (store.read(actor, project).events.some(event => event.sampleDestination === destination.key)) continue;
    const media = await ingest(await readFile(join(publicDir, destination.file)), {
      name: destination.key + '.jpg', dir: join(dataDir, 'projects', project)
    });
    media.caption = destination.imagined ? 'Imagined sample · fictional adult, Toronto night out' : destination.attribution.title;
    if (destination.imagined) media.provenance = 'imagined';
    else media.attribution = normalizeAttribution(destination.attribution);
    // Sample captions are editorial, never fabricated capture dates or travel history.
    media.capturedAt = null;
    let retained = false;
    let eventId;
    try {
      eventId = store.update(actor, project, 'library.changed', state => {
        if (state.events.some(event => event.sampleDestination === destination.key)) return null;
        const id = uid();
        state.media.push(media);
        state.events.push({ id, title: destination.title, placeLabel: destination.placeLabel, startAt: null,
          gps: [destination.lat, destination.lng], sourceIds: [media.id], version: 0, sampleDestination: destination.key,
          story: destination.imagined ? 'Imagined sample: AI-generated fictional adult in Toronto nightlife. Not a photograph of a real attendee or the venue interior. The live map shows the real exterior separately.' : 'Sample memory using a credited public photograph. The live place view is separate from the photograph and does not reproduce its date.' });
        state.session.eventId ??= id;
        retained = true;
        return id;
      }).data;
    } finally { if (!retained) await removeMedia(media); }
    if (eventId) await ensureMemoryTour(store, actor, project, dataDir, eventId);
  }
  if (empty) store.update(actor, project, 'session.changed', state => { state.session.lens = 'all'; });
}
