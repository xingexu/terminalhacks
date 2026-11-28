import type { Snapshot } from './model';

export type NavigationCursor = { projectId: string; requestId: string | null };
export type NavigationRequest = { id: string; eventId: string; anchorId: string };

// Browser navigation is applied at the time of the click. Its later server
// acknowledgement must not act as a new command after the user has exited.
export function consumeBrowserAcknowledgement(request: NavigationRequest, pendingAnchors: Set<string>): boolean {
  const acknowledgement = pendingAnchors.has(request.anchorId);
  // Snapshots can coalesce earlier acknowledgements. Once a newer navigation is
  // observed, retaining their anchors would swallow a future voice request.
  pendingAnchors.clear();
  return acknowledgement;
}

// A saved viewpoint describes where to resume. Only a new request, observed after
// the initial snapshot, is an instruction to open the viewer.
export function observeNavigation(previous: NavigationCursor | null, state: Snapshot): {
  cursor: NavigationCursor; request: NavigationRequest | null;
} {
  const cursor = { projectId: state.projectId, requestId: state.session.anchorNavigationId ?? null };
  const anchor = state.anchors.find(item => item.id === state.session.anchorId && item.eventId === state.session.eventId);
  const fresh = previous?.projectId === cursor.projectId && cursor.requestId !== null && previous.requestId !== cursor.requestId;
  return { cursor, request: fresh && anchor ? { id: cursor.requestId!, eventId: anchor.eventId, anchorId: anchor.id } : null };
}
