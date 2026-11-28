import test from 'node:test';
import assert from 'node:assert/strict';
import { consumeBrowserAcknowledgement, observeNavigation } from '../apps/web/src/navigation-intent.ts';

const snapshot = (requestId = 'saved', overrides = {}) => ({
  projectId: 'p1', session: { anchorNavigationId: requestId, anchorId: 'a1', eventId: 'e1' },
  anchors: [{ id: 'a1', eventId: 'e1' }], ...overrides
});

test('hydrating a saved viewpoint does not request opening a viewer', () => {
  const result = observeNavigation(null, snapshot());
  assert.equal(result.request, null);
  assert.deepEqual(result.cursor, { projectId: 'p1', requestId: 'saved' });
});

test('fresh voice navigation opens, including a repeat to the same anchor', () => {
  const initial = observeNavigation(null, snapshot());
  const fresh = observeNavigation(initial.cursor, snapshot('voice-1'));
  assert.deepEqual(fresh.request, { id: 'voice-1', anchorId: 'a1', eventId: 'e1' });
  const repeat = observeNavigation(fresh.cursor, snapshot('voice-2'));
  assert.equal(repeat.request.id, 'voice-2');
});

test('render acknowledgments and unrelated updates cannot reopen a closed viewer', () => {
  const previous = { projectId: 'p1', requestId: 'voice-1' };
  assert.equal(observeNavigation(previous, snapshot('voice-1')).request, null);
  assert.equal(observeNavigation(previous, snapshot(null)).request, null);
});

test('switching projects creates a baseline and stale/missing anchors cannot open', () => {
  const previous = { projectId: 'p0', requestId: 'saved' };
  assert.equal(observeNavigation(previous, snapshot('different')).request, null);
  assert.equal(observeNavigation({ projectId: 'p1', requestId: 'saved' }, snapshot('fresh', { anchors: [] })).request, null);
});

test('a delayed browser anchor acknowledgement does not open the viewer after exit', () => {
  const pending = new Set(['a1']);
  const initial = observeNavigation(null, snapshot());
  const saved = observeNavigation(initial.cursor, snapshot('browser-save'));
  assert.ok(saved.request, 'server acknowledgement still has a new navigation ID');
  let viewerOpen = false; // User has already pressed Exit while the save was pending.
  if (!consumeBrowserAcknowledgement(saved.request, pending)) viewerOpen = true;
  assert.equal(viewerOpen, false);
  assert.equal(pending.size, 0);
  const voice = observeNavigation(saved.cursor, snapshot('later-voice'));
  assert.equal(consumeBrowserAcknowledgement(voice.request, pending), false, 'a later genuine voice command to the same anchor is not suppressed');
});

test('acknowledgement consumption does not swallow a different requested anchor', () => {
  const pending = new Set(['a1']);
  assert.equal(consumeBrowserAcknowledgement({ id: 'voice', anchorId: 'a2', eventId: 'e1' }, pending), false);
  assert.equal(pending.size, 0);
});

test('a coalesced browser acknowledgement cannot swallow a later voice request to its anchor', () => {
  const pending = new Set(['a1']);
  const initial = observeNavigation(null, snapshot());
  const different = observeNavigation(initial.cursor, snapshot('voice-b', {
    session: { anchorNavigationId: 'voice-b', anchorId: 'a2', eventId: 'e1' },
    anchors: [{ id: 'a1', eventId: 'e1' }, { id: 'a2', eventId: 'e1' }]
  }));
  assert.equal(consumeBrowserAcknowledgement(different.request, pending), false, 'voice B still opens');
  const returnToA = observeNavigation(different.cursor, snapshot('voice-a'));
  assert.equal(consumeBrowserAcknowledgement(returnToA.request, pending), false, 'later voice A opens after its old browser acknowledgement was coalesced away');
});

test('a matching acknowledgement also clears older coalesced pending anchors', () => {
  const pending = new Set(['a1', 'a2']);
  assert.equal(consumeBrowserAcknowledgement({ id: 'browser-b', anchorId: 'a2', eventId: 'e1' }, pending), true);
  assert.equal(pending.size, 0);
  assert.equal(consumeBrowserAcknowledgement({ id: 'voice-a', anchorId: 'a1', eventId: 'e1' }, pending), false);
});
