import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowDownToLine, ArrowRight, AudioLines, BookOpen, Box, Camera, ChevronDown, ChevronRight,
  CircleHelp, Compass, Feather, Film, Fingerprint, Images, LockKeyhole, MapPin, Mic, Plus, Settings, X
} from 'lucide-react';
import '@fontsource-variable/dm-sans';
import '@fontsource/instrument-serif/400.css';
import '@fontsource/instrument-serif/400-italic.css';
import './style.css';
import './experience.css';
import './ascii.css';
import './memories.css';
import { DemoProfile, demoProfileKey, readDemoProfile } from './memories';
import { consumeBrowserAcknowledgement, observeNavigation, type NavigationCursor, type NavigationRequest } from './navigation-intent';
import { Tutorial } from './onboarding';
import { AccountControl, type AccountMode, type AccountAction, type Account } from './account';
import { NotificationBell, type Notification } from './notifications';
import { GalleryDetail, MemoryGallery, galleryCards, type GalleryCard, type GallerySection } from './memory-gallery';
import { destination, matchingCards, memoryIndex, spokenText } from './gallery-commands';
import { VoiceHome } from './voice-home';
import './memory-space.css';
import './glass-panels.css';
import './ui-motion.css';
import { VoicePanel } from './voice';
import { Generation } from './generation';
import { Capture } from './capture';
import { ClubFilm, useClubFilmAvailable } from './club-film';
import { art, AsciiArt, AsciiSpinner } from './ascii';
import { ackCamera, ackFailed, claimCameraAction, isOwnCameraAction, useCameraViewer } from './camera-action';
import { AtlasMark, Create, Explore, NarrationPreview, Remember, Watch, type ViewActions } from './views';
import {
  api, ApiError, displayDate, isVisual, localDateTime, sourcesFor, sourceURL, storyboardBasis, type Command, type Lens, type Memory, type Observation, type Project, type Proposal,
  type GalleryNavigation, type Session, type Snapshot, type Source, type View
} from './model';

const nav = [
  { id: 'explore', name: 'Home' },
  { id: 'remember', name: 'My Memories' },
  { id: 'watch', name: 'Shared Memories' }
] as const;
const memoryPanels = [
  { id: 'explore', name: 'Explore' },
  { id: 'remember', name: 'Journal' },
  { id: 'watch', name: 'Film' },
  { id: 'create', name: 'Studio' }
] as const;
type MemoryPanel = typeof memoryPanels[number]['id'];

type Dialog =
  { kind: 'gallery'; card: GalleryCard; index?: number } |
  { kind: 'library' | 'settings' | 'voice' | 'capture' | 'memory' | 'recollection' | 'correction' | 'help' | 'world' | 'generation' | 'club-film' } |
  { kind: 'source'; sourceId: string } |
  { kind: 'confirm'; proposal: Proposal; revision: number; command?: Command; film?: boolean; fromCapture?: string };

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (opener?.isConnected) opener.focus();
    };
  }, []);
  useEffect(() => { ref.current?.querySelector<HTMLElement>('#dialog-title')?.focus(); }, [title]);
  return <dialog ref={ref} className={'modal' + (wide ? ' modal-wide' : '')} aria-labelledby="dialog-title"
    onCancel={e => { e.preventDefault(); onClose(); }} onPointerDown={e => {
      if (e.target !== ref.current) return;
      const bounds = e.currentTarget.getBoundingClientRect();
      if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) onClose();
    }}>
    <div className="modal-inner"><div className="modal-head"><h2 id="dialog-title" tabIndex={-1}>{title}</h2>
      <button className="icon-btn" onClick={onClose} aria-label="Close dialog"><X size={21} /></button></div>{children}</div>
  </dialog>;
}

function EventForm({ event, name, onSubmit }: { event?: Memory; name: string; onSubmit: (body: Record<string, unknown>) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [coordinateError, setCoordinateError] = useState('');
  const [detailsOpen, setDetailsOpen] = useState(Boolean(event));
  const coordinateErrorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => { if (coordinateError) { setDetailsOpen(true); coordinateErrorRef.current?.focus(); } }, [coordinateError]);
  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const title = String(form.get('title')).trim();
    const place = String(form.get('place') || '').trim();
    const date = String(form.get('date') || '');
    const story = String(form.get('story') || '').trim();
    const lat = String(form.get('lat') || '').trim();
    const lon = String(form.get('lon') || '').trim();
    setError('');
    setCoordinateError('');
    if (Boolean(lat) !== Boolean(lon)) {
      setCoordinateError('Enter both latitude and longitude, or leave both blank to remove the coordinates.');
      return;
    }
    const gps: [number, number] | null = lat && lon ? [Number(lat), Number(lon)] : null;
    if (gps && (!gps.every(Number.isFinite) || Math.abs(gps[0]) > 90 || Math.abs(gps[1]) > 180)) {
      setCoordinateError('Use a latitude from −90 to 90 and a longitude from −180 to 180. Both must be finite numbers.');
      return;
    }
    setBusy(true);
    try {
      const originalClock = localDateTime(event?.startAt);
      const startAt = date === originalClock && event ? event.startAt : date ? new Date(date).toISOString() : null;
      if (event) {
        const values = { title, ...(place && { placeLabel: place }), startAt, ...(story && { story }), gps };
        const patch = Object.fromEntries(Object.entries(values).filter(([key, value]) => key === 'gps'
          ? JSON.stringify(event.gps ?? null) !== JSON.stringify(value) : event[key as keyof Memory] !== value));
        if (!Object.keys(patch).length) throw new Error('Change a field before previewing the correction.');
        await onSubmit({ patch });
      } else {
        await onSubmit({ title, placeLabel: place || undefined, startAt, gps });
      }
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  return <form className="form-stack" onSubmit={submit}>
    <label>Memory title<input name="title" autoComplete="off" required maxLength={180} defaultValue={event?.title} placeholder="e.g. Winter in Mont-Tremblant…" /></label>
    <label>Place<input name="place" autoComplete="off" maxLength={180} defaultValue={event?.placeLabel} placeholder="e.g. Mont-Tremblant pedestrian village…" /></label>
    <details className="memory-form-details" open={detailsOpen} onToggle={toggle => setDetailsOpen(toggle.currentTarget.open)}>
      <summary>Date and precise location <span>Optional</span></summary>
      <div className="form-stack">
      <label>Date and time<input type="datetime-local" name="date" defaultValue={localDateTime(event?.startAt)} /></label>
      <p className="muted" id="coordinates-help">{event ? 'Leave both coordinate fields blank to remove the saved coordinates.' : 'Add coordinates only if you know them. A place name is enough to start.'}</p>
      <div className="form-columns">
      <label>Latitude<input name="lat" type="number" step="any" min="-90" max="90" defaultValue={event?.gps?.[0] ?? ''}
        aria-describedby={'coordinates-help' + (coordinateError ? ' coordinates-error' : '')} aria-invalid={!!coordinateError}
        onChange={() => setCoordinateError('')} onInvalid={e => { e.preventDefault(); setCoordinateError('Enter a finite latitude from −90 to 90.'); }} /></label>
      <label>Longitude<input name="lon" type="number" step="any" min="-180" max="180" defaultValue={event?.gps?.[1] ?? ''}
        aria-describedby={'coordinates-help' + (coordinateError ? ' coordinates-error' : '')} aria-invalid={!!coordinateError}
        onChange={() => setCoordinateError('')} onInvalid={e => { e.preventDefault(); setCoordinateError('Enter a finite longitude from −180 to 180.'); }} /></label>
      </div></div>
    </details>
    {coordinateError && <p className="form-error" role="alert" id="coordinates-error" tabIndex={-1} ref={coordinateErrorRef}>{coordinateError}</p>}
    {event && <label>Story<textarea name="story" rows={4} maxLength={4000} defaultValue={event.story} /></label>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="btn primary self-start" disabled={busy}>{busy ? 'Saving memory…' : name} <ArrowRight size={16} aria-hidden="true" /></button>
  </form>;
}

function NativeVoiceJourney() {
  return <details className="memory-voice-journey">
    <summary>Try a memory from start to finish with VoiceOS</summary>
    <p>Open VoiceOS Agent Mode on your Mac and use your configured speaking shortcut. The listening indicator belongs to VoiceOS; this page shows the results of its actions.</p>
    <ol>
      <li><strong>Create a memory.</strong> Say “In Everwhere, create a memory called Winter in Mont-Tremblant.” Skip this if you already used New Project.</li>
      <li><strong>Choose the photos.</strong> Say “List the photos in my connected folder.” Then ask it to upload the three photos you want, using their filenames.</li>
      <li><strong>Review and keep them.</strong> Ask VoiceOS to preview adding the uploaded photos to this memory, review the proposed links, then confirm. Uploading alone leaves them in the review inbox.</li>
      <li><strong>Find the place.</strong> Say “Show all views. What places can I explore?” Choose an available place, then say “Take me to Le Shack in Mont-Tremblant,” or name another listed stop.</li>
      <li><strong>Look around.</strong> Try “Turn a little to the right,” “Walk forward,” and “Stop.” Movement follows available Street View connections.</li>
    </ol>
    <p>Connect the local folder once in Capture memory. Photos stay linked to your selected memory; the place view uses available Google Street View imagery, not a 3D reconstruction of those photos.</p>
  </details>;
}

function NameForm({ handle }: { handle: (title: string) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return <form className="form-stack new-project" onSubmit={async e => {
    e.preventDefault();
    const title = String(new FormData(e.currentTarget).get('title')).trim();
    setBusy(true); setError('');
    try { await handle(title); } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }}><label>New project<input name="title" placeholder="Give your project a name" maxLength={120} required /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <button className="btn primary self-start" disabled={busy}><Plus size={17} /> Create private project</button></form>;
}

function RecollectionForm({ onSubmit, onCapture, anchor }: { onSubmit: (text: string) => Promise<void>; onCapture: () => void; anchor?: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  return <form className="form-stack" onSubmit={async e => {
    e.preventDefault();
    const text = String(new FormData(e.currentTarget).get('text')).trim();
    if (!text) return;
    setBusy(true); setError('');
    try { await onSubmit(text); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }}><p className="muted">Your account is stored with attribution{anchor ? ' at ' + anchor : ''}.</p>
    <label>What do you remember?<textarea rows={5} maxLength={4000} name="text" required placeholder="In your own words…" /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="button-row"><button className="btn primary" disabled={busy}>Preview recollection <ArrowRight size={16} /></button>
      <button className="btn" type="button" onClick={onCapture}><Mic size={16} /> Record a voice note</button></div>
  </form>;
}

function Confirmation({ value, projectId, worldTitle, commit, back }: { value: Extract<Dialog, { kind: 'confirm' }>; projectId: string; worldTitle?: string; commit: (requestId: string) => Promise<void>; back: () => void }) {
  const requestId = useRef(crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const diff = value.proposal.diff;
  const showValue = (field: unknown) => {
    if (typeof field === 'object' && field !== null) return Object.entries(field).map(([key, value]) =>
      <span key={key}><strong>{{ placeLabel: 'Place', startAt: 'Date', title: 'Title', story: 'Story', gps: 'Coordinates' }[key] || key}</strong> {key === 'gps' ? Array.isArray(value) ? value.join(', ') : 'Not set' : String(value ?? 'Unknown')}</span>);
    return <span>{String(field ?? 'Unknown')}</span>;
  };
  return <div className="form-stack">
    <div className="notice"><Fingerprint size={20} /><div><strong>{diff.label}</strong><p>Based on revision {value.revision}</p></div></div>
    {diff.before !== undefined && <div className="diff"><div><small>Previous</small>{showValue(diff.before)}</div><div><small>Proposed</small>{showValue(diff.after)}</div></div>}
    {diff.text && <blockquote>{diff.text}</blockquote>}
    {diff.caption && <p>Source: {diff.caption}</p>}
    {value.film && <>
      <p>{diff.sources} visual {diff.sources === 1 ? 'source' : 'sources'} · {diff.storyboard?.durationSeconds ?? '30–60'} seconds · local photo/video montage{diff.narration ? ' · includes a confirmed voice note' : ''}{diff.containsImagined ? ' · includes labeled imagined demo imagery' : ''}</p>
      {diff.storyboard && <>
        <p>{storyboardBasis[diff.storyboard.basis]} This film does not record the 3D walk.</p>
        {worldTitle && <p>Based on world: <strong>{worldTitle}</strong></p>}
        <ol className="form-stack" aria-label="Film storyboard">{diff.storyboard.frames.map(item => <li key={item.sourceId} style={{ overflowWrap: 'anywhere' }}>
          <strong>{item.caption}</strong> · {item.seconds}s · {item.provenance === 'imagined' ? 'Imagined demo' : 'Original source'} · {displayDate(item.capturedAt, true)}
          {item.recollection && <blockquote>{item.recollection.text}<br /><small>{item.recollection.contributor} · Recollection{item.recollection.excerpt ? ' excerpt' : ''}</small></blockquote>}
        </li>)}</ol>
        {diff.storyboard.narration && <NarrationPreview projectId={projectId} narration={diff.storyboard.narration} />}
        {!!diff.storyboard.excludedSourceIds.length && <p>{diff.storyboard.excludedSourceIds.length} additional visual {diff.storyboard.excludedSourceIds.length === 1 ? 'source remains' : 'sources remain'} in your album and journal, outside this cut.</p>}
        {!!diff.storyboard.omittedRecollections && <p>{diff.storyboard.omittedRecollections} additional {diff.storyboard.omittedRecollections === 1 ? 'recollection remains' : 'recollections remain'} in your journal, outside this cut.</p>}
      </>}
    </>}
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="button-row"><button className="btn primary" disabled={busy} onClick={async () => {
      setBusy(true); setError('');
      try { await commit(requestId.current); } catch (err) { setError((err as Error).message); }
      finally { setBusy(false); }
    }}>{value.film ? 'Start render' : 'Confirm change'} <ArrowRight size={16} /></button>
      <button className="btn" onClick={back}>Cancel</button></div>
  </div>;
}

function WorldForm({ state, event, base, done }: { state: Snapshot; event: Memory; base: string; done: () => Promise<void> }) {
  const [consent, setConsent] = useState(false);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [provenance, setProvenance] = useState<'imagined' | 'reconstructed'>('imagined');
  const [tourFile, setTourFile] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const errorRef = useRef<HTMLParagraphElement>(null);
  const sceneInput = useRef<HTMLInputElement>(null);
  useEffect(() => { if (error) errorRef.current?.focus(); }, [error]);
  const sources = state.media.filter(item => event.sourceIds.includes(item.id) && item.mime.startsWith('image/') && (provenance === 'imagined' || item.provenance === 'original'));
  const selectedSources = sourceIds.filter(id => sources.some(item => item.id === id));
  useEffect(() => {
    if (!sourceIds.some(id => !sources.some(item => item.id === id))) return;
    setSourceIds([]); setConsent(false);
    if (sceneInput.current) sceneInput.current.value = '';
    setError('A selected source is no longer available. Select the current sources and a scene made without withdrawn content, then confirm again.');
  }, [sourceIds, state.media, event.sourceIds]);
  return <form className="form-stack" aria-busy={busy} onSubmit={async e => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const file = form.get('scene');
    if (busy || !(file instanceof File) || !file.size || !consent || !selectedSources.length || selectedSources.length !== sourceIds.length) return;
    setBusy(true); setError('');
    try {
      const upload = new FormData(); upload.append('file', file);
      const query = new URLSearchParams({ sourceIds: JSON.stringify(selectedSources), provenance,
        consent: '1', expectedRevision: String(state.revision) });
      for (const key of ['provider', 'title']) {
        const value = String(form.get(key) || '').trim();
        if (value) query.set(key, value);
      }
      await api(base + '/memories/' + event.id + '/worlds?' + query, upload);
      await done();
    } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }}><p className="muted">Import a photo walkthrough, a walkable GLB scene, or an SPZ scan. Review and approve it before entering your memory.</p>
    <label>Memory scene<input ref={sceneInput} type="file" name="scene" accept=".spz,.glb,.tour.json" required disabled={busy} onChange={e => {
      const isTour = /\.tour\.json$/i.test(e.target.files?.[0]?.name || '');
      setTourFile(isTour); setSourceIds([]); setConsent(false);
      if (isTour) setProvenance('imagined');
    }} /></label>
    <label>How was this scene made?<select name="provenance" value={provenance} disabled={busy || tourFile} onChange={e => { setProvenance(e.target.value as 'imagined' | 'reconstructed'); setSourceIds([]); setConsent(false); }}>
      <option value="imagined">Generated or authored interpretation</option>
      <option value="reconstructed">Reconstructed from a scan or photogrammetry</option>
    </select></label>
    <p className="muted">{provenance === 'imagined' ? 'Generated or invented surroundings remain labeled as imagined, even when they look realistic.' : 'Choose reconstruction only for geometry derived from measurements or overlapping photographs of this place.'}</p>
    <label>Creator or provider (optional)<input name="provider" maxLength={120} disabled={busy} placeholder="Who made the scene?" /></label>
    <label>Scene title (optional)<input name="title" maxLength={120} disabled={busy} placeholder="Uses the file name if left blank" /></label>
    <div className="form-stack" role="group" aria-labelledby="world-source-title" aria-describedby="world-source-help">
      <strong id="world-source-title">{provenance === 'imagined' ? 'Linked images' : 'Original source photos'}</strong>
      <p className="muted" id="world-source-help">Select every image used to create or document this scene. Withdrawing a selected source will also make this scene unavailable.</p>
      {sources.map(item => <label className="check-row" key={item.id} style={{ minHeight: 44 }}><input type="checkbox" name="source" value={item.id}
        checked={selectedSources.includes(item.id)} disabled={busy || (selectedSources.length >= 100 && !selectedSources.includes(item.id))}
        onChange={e => setSourceIds(ids => e.target.checked ? [...ids, item.id] : ids.filter(id => id !== item.id))} />
        <span>{item.caption || 'Untitled photo'} · {item.provenance === 'imagined' ? 'Imagined image' : displayDate(item.capturedAt)}</span></label>)}
      {!sources.length && <p className="notice">Link {tourFile ? 'an image' : 'an original photo'} to this memory through Capture before importing a scene.</p>}
      {selectedSources.length >= 100 && <p className="muted" role="status">100 photos selected. Each import supports up to 100 source photos.</p>}
    </div>
    <p className="muted">{tourFile ? 'Photo walkthroughs use a self-contained .tour.json file with up to eight linked viewpoints.' : 'GLB exports need embedded textures, meter units, Y-up orientation, and at most 250,000 triangles.'} Upload limit 48 MB.</p>
    <label className="check-row" style={{ minHeight: 44 }}><input type="checkbox" checked={consent} disabled={busy} onChange={e => setConsent(e.target.checked)} />
      <span>I have permission to keep this scene in this project, and I have selected all of its source photos.</span></label>
    {error && <p className="form-error" ref={errorRef} tabIndex={-1} role="alert">{error}</p>}
    {busy && <p className="muted" role="status">Uploading and validating the scene…</p>}
    <button className="btn primary self-start" disabled={!consent || busy || !selectedSources.length}><Box size={16} aria-hidden="true" /> {busy ? 'Uploading…' : 'Import scene for review'}</button>
  </form>;
}

function SettingsPanel({ base, state, reload, deleteProject }: { base: string; state: Snapshot; reload: () => void; deleteProject: () => Promise<void> }) {
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const perform = async (task: () => Promise<unknown>, after = reload) => {
    setBusy(true); setError('');
    try { await task(); after(); setConfirm(''); } catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  };
  return <div className="form-stack"><div className="notice"><LockKeyhole size={20} /><div><strong>Private project</strong><p>Project access is tied to this browser session. Photos and saved recollections are stored on the Everwhere server. Browser dictation uses your browser’s speech service. VoiceOS uses its own configured service. Opted-in place queries and rounded coordinates are sent to Wikipedia.</p></div></div>
    <h3>Capture permissions</h3>
    {!state.capture.sessions.length && <p className="muted">No capture sessions have been started.</p>}
    {state.capture.sessions.filter(item => item.status !== 'revoked').map(item => <div className="result-row" key={item.id}>
      <strong>{item.source === 'browser_audio' ? 'Voice note' : item.source === 'voiceos_text' ? 'VoiceOS text' : 'Selected files'} · {item.status}</strong>
      <button className="btn compact" disabled={busy} onClick={() => setConfirm(item.grantId)}>Revoke</button>
      {confirm === item.grantId && <div className="permission-confirm"><p>Withdraw the sources captured in this session and make dependent worlds and films unavailable?</p>
        <button className="btn compact danger" onClick={() => perform(() => api(base + '/capture/grants/' + item.grantId + '/revoke', {}))} disabled={busy}>Withdraw sources</button></div>}
    </div>)}
    <hr />
    {confirm === 'delete' ? <div className="form-stack"><p>Delete this project, its private sources, and all hosted exports?</p>
      <button className="btn danger self-start" disabled={busy} onClick={() => perform(deleteProject, () => {})}>Permanently delete project</button></div> :
      <button className="btn danger self-start" onClick={() => setConfirm('delete')}>Delete project</button>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </div>;
}

export function WorkspaceApp({ covered = false }: { covered?: boolean }) {
  const [experienceOpen, setExperienceOpen] = useState(false);
  const [memoryPanel, setMemoryPanel] = useState<MemoryPanel>('explore');
  const [galleryHost, setGalleryHost] = useState<HTMLDivElement | null>(null);
  const nativeGallery = useRef<(intent: GalleryNavigation) => void>(() => {});
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [accountEntry] = useState<AccountMode | undefined>(() => { const value = new URLSearchParams(location.search).get("account"); return value === "login" || value === "register" ? value : undefined; });
  const [profile, setProfile] = useState(readDemoProfile);
  const [navigationRequest, setNavigationRequest] = useState<NavigationRequest | null>(null);
  const navigationCursor = useRef<NavigationCursor | null>(null);
  const pendingBrowserAnchors = useRef(new Set<string>());
  const [galleryRequest, setGalleryRequest] = useState(0);
  const [projects, setProjects] = useState<Project[]>([]);
  const [project, setProject] = useState('');
  const [state, setState] = useState<Snapshot | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [items, setItems] = useState<Observation[]>([]);
  const [notice, setNotice] = useState('');
  const [startupError, setStartupError] = useState('');
  const [syncError, setSyncError] = useState('');
  const [loading, setLoading] = useState(true);
  const [tour, setTour] = useState<number | null>(null);
  const ref = useRef('');
  const refreshGeneration = useRef(0);
  const appliedRefresh = useRef(0);
  const committing = useRef<Dialog | null>(null);
  const earlyRoute = useRef<View | null>(null);
  const tabs = useRef<HTMLElement>(null);
  const base = '/projects/' + project;
  const current = state?.events.find(item => item.id === state.session.eventId) ?? state?.events[0];
  const clubFilmAvailable = useClubFilmAvailable(Boolean(state?.events.some(item => item.sampleDestination === 'ampm')));
  const source = dialog?.kind === 'source' ? state?.media.find(item => item.id === dialog.sourceId) : undefined;
  const staleConfirmation = !!state && dialog?.kind === 'confirm' && (state.revision !== dialog.revision ||
    (!!dialog.fromCapture && !items.some(item => item.id === dialog.fromCapture)) ||
    (!!dialog.film && dialog.proposal.diff.storyboard?.id !== state.storyboards[current?.id || '']?.id));
  const activeContext = useRef({ dialog, project, eventId: current?.id, revision: state?.revision, lens: state?.session.lens, syncError, items, staleConfirmation });
  activeContext.current = { dialog, project, eventId: current?.id, revision: state?.revision, lens: state?.session.lens, syncError, items, staleConfirmation };

  const loadProjects = useCallback(async () => {
    const list = await api<Project[]>('/bootstrap');
    setProjects(list);
    return list;
  }, []);
  const chooseProject = useCallback((id: string) => {
    ref.current = id;
    appliedRefresh.current = ++refreshGeneration.current;
    committing.current = null;
    setExperienceOpen(false);
    setMemoryPanel('explore');
    setProject(id);
    setState(null);
    setItems([]);
    setDialog(null);
    setStartupError('');
    setSyncError('');
    navigationCursor.current = null;
    setNavigationRequest(null);
    document.title = 'Everwhere';
    if (id) localStorage.setItem('everwhere-project', id);
    else {
      history.replaceState(null, '', '/app' + location.search);
    }
  }, []);
  useEffect(() => {
    loadProjects().then(list => {
      const [, p, id, view] = location.pathname.split('/');
      const requested = p === 'p' && list.some(item => item.id === id) ? id : '';
      if (requested && memoryPanels.some(item => item.id === view)) earlyRoute.current = view as View;
      else earlyRoute.current = 'explore';
      const last = localStorage.getItem('everwhere-project');
      chooseProject(requested || list.find(item => item.id === last)?.id || list[0]?.id || '');
      // Keep entry focused on the gallery. The guided tour is available on request.
      if (new URLSearchParams(location.search).get('tour') === '1') setTour(0);
    }).catch(err => setStartupError((err as Error).message)).finally(() => setLoading(false));
  }, [chooseProject, loadProjects]);

  const unavailable = useCallback(async (id: string) => {
    if (ref.current !== id) return;
    chooseProject('');
    setProjects(list => list.filter(item => item.id !== id));
    setNotice('This project is no longer available.');
    try {
      const list = await loadProjects();
      if (!ref.current) chooseProject(list[0]?.id || '');
    } catch (err) { if (!ref.current) setStartupError((err as Error).message); }
  }, [chooseProject, loadProjects]);

  const refresh = useCallback(async () => {
    if (!project) return;
    const generation = ++refreshGeneration.current;
    try {
      const [fresh, inbox] = await Promise.all([api<Snapshot>(base + '/snapshot'), api<Observation[]>(base + '/capture/inbox')]);
      if (ref.current !== project || generation < appliedRefresh.current) return;
      appliedRefresh.current = generation;
      setState(old => old && old.projectId === project && old.seq > fresh.seq ? old : fresh);
      setItems(inbox);
      setSyncError('');
      setStartupError('');
    } catch (err) {
      if (ref.current !== project || generation < appliedRefresh.current) return;
      appliedRefresh.current = generation;
      if (err instanceof ApiError && err.code === 'PROJECT_NOT_FOUND') await unavailable(project);
      else {
        setSyncError('Connection interrupted. Showing the last loaded memory; reconnecting…');
        throw err;
      }
    }
  }, [base, project, unavailable]);

  useEffect(() => {
    if (!project || covered) return;
    let cancelled = false;
    const load = async () => {
      try {
        const view = earlyRoute.current;
        earlyRoute.current = null;
        if (view) await api(base + '/session', { view });
        await refresh();
      } catch (err) {
        if (cancelled || ref.current !== project) return;
        if (err instanceof ApiError && err.code === 'PROJECT_NOT_FOUND') await unavailable(project);
        else setStartupError((err as Error).message);
      }
    };
    void load();
    const events = new EventSource('/v1' + base + '/events');
    events.onmessage = event => {
      const update = JSON.parse(event.data);
      if (update.kind === 'gallery.navigate') nativeGallery.current(update.data);
      else if (update.kind === 'project.deleted') void unavailable(project);
      else void refresh().catch(() => {});
    };
    events.onerror = () => { void refresh().catch(() => {}); };
    const timer = window.setInterval(() => { if (events.readyState !== EventSource.OPEN || activeContext.current.syncError) void refresh().catch(() => {}); }, 4000);
    return () => { cancelled = true; events.close(); window.clearInterval(timer); };
  }, [covered, project, base, refresh, unavailable]);

  useEffect(() => {
    if (!state || covered) return;
    const observed = observeNavigation(navigationCursor.current, state);
    navigationCursor.current = observed.cursor;
    if (observed.request && !consumeBrowserAcknowledgement(observed.request, pendingBrowserAnchors.current)) {
      setNavigationRequest(observed.request);
      setExperienceOpen(true);
      setMemoryPanel('explore');
      setTour(null);
      setDialog(current => current && ['capture', 'voice', 'source', 'club-film', 'gallery'].includes(current.kind) ? null : current);
    }
  }, [covered, state]);

  const consumeNavigation = useCallback((id: string) => {
    setNavigationRequest(request => request?.id === id ? null : request);
  }, []);

  useEffect(() => {
    if (state && dialog?.kind === 'source' && !source) {
      setDialog(null);
      setNotice('This source is no longer available.');
    }
  }, [state, dialog, source]);

  useEffect(() => {
    if (covered || !state || state.projectId !== project) return;
    // Sessions saved before Universe and Archive were removed fall back to Explore.
    const target = '/p/' + project + '/' + (memoryPanels.find(item => item.id === state.session.view) ?? nav[0]).id;
    if (location.pathname !== target) history.replaceState(null, '', target);
    document.title = 'Everwhere · ' + state.title;
  }, [covered, project, state]);
  // On a phone the menu scrolls sideways; keep the current one in sight without moving the page.
  const activeView = state?.session.view;
  useEffect(() => {
    const bar = tabs.current;
    const active = bar?.querySelector<HTMLElement>('.active');
    if (!bar || !active) return;
    const align = () => {
      bar.style.setProperty('--pill-x', active.offsetLeft + 'px');
      bar.style.setProperty('--pill-w', active.offsetWidth + 'px');
      if (active.offsetLeft < bar.scrollLeft) bar.scrollLeft = active.offsetLeft - 8;
      else if (active.offsetLeft + active.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = active.offsetLeft + active.offsetWidth - bar.clientWidth + 8;
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(bar);
    observer.observe(active);
    return () => observer.disconnect();
  }, [activeView, profile]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 5500);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    if (staleConfirmation && committing.current !== dialog) {
      setDialog(dialog?.kind === 'confirm' && dialog.fromCapture ? { kind: 'capture' } : null);
      setNotice('The memory or source changed. Review the current evidence before confirming.');
    }
  }, [staleConfirmation, dialog]);

  const { viewer: cameraViewer, notice: cameraNotice } = useCameraViewer(base, !covered && !!profile && !!project && !!state, state?.session.cameraViewerId);
  const cameraAction = state?.session.cameraAction;
  const captureShown = dialog?.kind === 'capture';
  useEffect(() => {
    // While Capture is visible its camera panel executes requests; here we only open it or answer for a closed one.
    if (captureShown || !isOwnCameraAction(cameraAction, cameraViewer)) return;
    if (cameraAction.action === 'open') { committing.current = null; setDialog({ kind: 'capture' }); }
    else if (claimCameraAction(cameraAction, cameraViewer)) void (cameraAction.action === 'close' ? ackCamera(base, cameraAction, 'closed') :
      ackCamera(base, cameraAction, 'blocked', { reason: 'The camera preview is not open. Open the camera first.' }))
      .then(sent => { if (!sent) setNotice(ackFailed); });
  }, [cameraAction?.id, cameraViewer?.id, captureShown, base]);

  const show = (kind: Exclude<Dialog['kind'], 'source' | 'confirm' | 'gallery'>) => setDialog({ kind });
  const dismiss = () => {
    committing.current = null;
    setDialog(null);
  };
  const guarded = (work: () => Promise<unknown>) => { void work().catch(err => setNotice((err as Error).message)); };
  const select = async (input: Partial<Session>) => {
    try { await api(base + '/session', input); await refresh(); return true; }
    catch (err) { setNotice((err as Error).message); return false; }
  };
  const openView = (view: View) => {
    setExperienceOpen(false); setMemoryPanel('explore'); setDialog(null);
    setGalleryRequest(value => value + 1); setNavigationRequest(null);
    select({ view });
    window.scrollTo(0, 0);
  };
  const preview = async (type: string, payload: Record<string, unknown>, target = current?.id) => {
    if (!state || !target) throw new Error('Select a memory to continue.');
    const context = activeContext.current;
    const command = { type, targetId: target, expectedRevision: state.revision, payload };
    const proposal = await api<Proposal>(base + '/previews', command);
    const latest = activeContext.current;
    if (ref.current !== context.project || latest.dialog !== context.dialog) return;
    if (latest.revision !== context.revision || latest.eventId !== context.eventId || latest.lens !== context.lens)
      throw new Error('The memory changed. Preview again.');
    setDialog({ kind: 'confirm', proposal, command, revision: state.revision });
  };
  const actions: ViewActions = {
    select: async input => {
      const selected = await select(input);
      if (selected && input.view === 'explore') { setMemoryPanel('explore'); setExperienceOpen(true); }
      return selected;
    },
    openSource: source => setDialog({ kind: 'source', sourceId: source.id }),
    openCapture: () => show('capture'),
    openMemory: () => show('memory'),
    openCorrection: () => show('correction'),
    openRecollection: () => show('recollection'),
    addWaypoint: (position, sourceId, worldId) => guarded(() => preview('anchor.add', { position, worldId: worldId ?? 'trail-' + current?.id, sourceIds: sourceId ? [sourceId] : [] })),
    render: () => guarded(async () => {
      const context = activeContext.current;
      const proposal = await api<Proposal>(base + '/film-preview', { eventId: current?.id, expectedRevision: state?.revision });
      const latest = activeContext.current;
      if (latest.dialog !== context.dialog || ref.current !== context.project || latest.eventId !== context.eventId ||
        latest.revision !== context.revision || latest.lens !== context.lens) return;
      setDialog({ kind: 'confirm', proposal, film: true, revision: state!.revision });
    }),
    approve: job => guarded(() => preview('artifact.approve', { artifactId: job.id, dependencyHash: job.inputHash })),
    setGrade: preset => guarded(() => preview('profile.set', { preset })),
    openWorld: () => show('world'),
    openGeneration: () => show('generation')
  };

  const currentNav = nav.find(item => item.id === state?.session.view) ?? nav[0];
  const screen = state?.session.view === 'create' ? 'create' : currentNav.id;
  const memoryOpen = screen === 'create' || (screen === 'explore' && experienceOpen);
  const activeMemoryPanel = screen === 'create' ? 'create' : memoryPanel;
  const openMemoryPanel = async (panel: MemoryPanel) => {
    if (!await select({ view: 'explore' })) return;
    dismiss(); setExperienceOpen(true); setMemoryPanel(panel);
  };
  const currentAnchor = state?.anchors.find(item => item.id === state.session.anchorId && item.eventId === current?.id);
  const hasMedia = state && !!project;
  const captureOpen = dialog?.kind === 'capture' || (dialog?.kind === 'confirm' && !!dialog.fromCapture);
  // VoiceOS can enable this filter; keep a visible way to leave it in every view.
  const memoryPictures = state && current ? state.media.filter(item => current.sourceIds.includes(item.id) && isVisual(item)) : [];
  const hiddenByLens = state?.session.lens === 'originals' ? memoryPictures.filter(item => item.provenance !== 'original').length : 0;
  const dateLabel = current?.startAt ? displayDate(current.startAt) : '';
  const openGalleryCard = async (card: GalleryCard) => {
    if (card.eventId) {
      if (!await select({ eventId: card.eventId, view: 'explore', lens: 'all' })) return;
      dismiss(); setExperienceOpen(true); setMemoryPanel('explore');
    } else setDialog({ kind: 'gallery', card, index: 0 });
  };
  const accountChanged = (_account: Account | null, action: AccountAction) => {
    localStorage.setItem('everwhere-auth-change', crypto.randomUUID());
    location.replace(action === 'logout' ? '/' : '/app');
  };
  async function navigateGallery(intent: GalleryNavigation): Promise<string | undefined> {
    if (!state || covered) return;
    if (intent.action === 'camera_roll') {
      dismiss();
      if(screen !== 'explore') {await api(base+'/session',{view:'explore'}); await refresh();}
      show('capture');
      return 'Camera roll is open.';
    }
    if (intent.action !== 'open') {
      if (dialog?.kind !== 'gallery') return 'Open a memory first.';
      if (intent.action === 'close') { dismiss(); return 'Closed.'; }
      const pictures=dialog.card.pictures ?? [];
      if (pictures.length < 2) return 'There is one photo in this memory.';
      const oldIndex=dialog.index ?? 0;
      const nextIndex=Math.min(pictures.length-1,Math.max(0,oldIndex+(intent.action==='next'?1:-1)));
      if(nextIndex===oldIndex) return nextIndex===0?'This is the first perspective.':'This is the last perspective.';
      setDialog({...dialog,index:nextIndex}); return pictures[nextIndex].caption;
    }
    const sections: GallerySection[]=intent.section ? [intent.section] : ['remember','watch'];
    const candidates=sections.flatMap(section=>galleryCards(section,state).map(card=>({section,card})));
    const entries=candidates.filter((entry,index) => !entry.card.eventId || candidates.findIndex(other => other.card.eventId === entry.card.eventId) === index);
    const relevant=intent.section ?? screen;
    const choices=intent.position!==undefined
      ? entries.filter(e=>e.section===relevant).slice(intent.position-1,intent.position)
      : matchingCards(intent.title,entries,relevant);
    if(!choices.length) return;
    if(choices.length>1) return 'Which memory? Try “Open '+choices[0].card.title+'” or “Open '+choices[1].card.title+'”.';
    const {section,card}=choices[0];
    if(screen!==section){await api(base+'/session',{view:section});await refresh();}
    await openGalleryCard(card);
    return card.title+' is open.';
  }
  nativeGallery.current=intent=>{
    if(!covered) void navigateGallery(intent).then(result=>setNotice(result ?? 'That memory could not be found.')).catch(err=>setNotice((err as Error).message));
  };

  async function voiceCommand(words: string) {
    if (!state) return 'Open a project first.';
    const normalized = spokenText(words).replace(/^please /,'').replace(/ please$/,'');
    const query = normalized.replace(/^(?:(?:can|could) you )?(?:open|show|take me to|go to|go|view|find|switch to|browse|visit|enter|play|select|return to)(?: me)? (?:the )?/,'');
    const view = destination(query);
    if (view && nav.some(item => item.id === view)) {
      dismiss(); setExperienceOpen(false);
      await api(base + '/session',{view}); await refresh();
      window.scrollTo(0,0);
      return nav.find(item=>item.id===view)!.name + ' is open.';
    }
    if (/^(?:connect|pair|set up) voice ?os$/.test(normalized)) { show('voice'); return 'VoiceOS setup is open.'; }
    if (/^(?:tutorial|quick tour|help|how to use)$/.test(query)) { setTour(0); return 'Quick tour is open.'; }
    if (/^(?:close|close (?:this|dialog|memory|viewer)|go back|back)$/.test(normalized) && dialog) {
      dismiss(); return 'Closed.';
    }
    if (/^(?:my )?notifications$/.test(query)) {
      dismiss();
      document.querySelector<HTMLButtonElement>('.notification-trigger[aria-expanded="false"]')?.click();
      return 'Notifications are open.';
    }
    if (/^(?:(?:open|show|use|check|import)(?: photos from)? )?(?:my |the )?(?:camera roll|latest photos)$/.test(query)) {
      dismiss();
      if(screen!=='explore'){await api(base+'/session',{view:'explore'});await refresh();}
      show('capture');return 'Opening your camera roll.';
    }
    if (/^(?:photos for review|review photos)$/.test(query)) { show('capture'); return 'Photo capture and review are open.'; }
    if (dialog?.kind==='gallery') {
      const pictures=dialog.card.pictures || [];
      if (/^(?:next|forward)(?: (?:photo|view|picture|perspective|seat))?$/.test(normalized))
        return (await navigateGallery({action:'next'})) ?? '';
      if (/^(?:previous|backward)(?: (?:photo|view|picture|perspective|seat))?$/.test(normalized))
        return (await navigateGallery({action:'previous'})) ?? '';
      const index=pictures.findIndex(p=>spokenText(p.caption)===query);
      if(index>=0) {setDialog({...dialog,index});return pictures[index].caption;}
    }
    if(!normalized) return 'Say a memory title or a section name.';
    const ordinal=memoryIndex(query);
    const galleryResult=await navigateGallery(ordinal>=0?{action:'open',position:ordinal+1}:{action:'open',title:query});
    if (galleryResult) return galleryResult;
    if (dialog) return 'Close this view before starting another task.';
    if (/^(generate|build a scene)/.test(normalized) && current && !dialog) { show('generation'); return 'Scene setup is open.'; }
    const create = words.trim().match(/^(?:please )?(?:create|save|build|make|add)(?: a| my)?(?: new)? memory\b(?: called| named| about| of)?\s*(.*)$/i);
    if (!create) return 'Try “Open My Memories” or say the title of a memory.';
    const title = create[1].trim().replace(/[.!?]$/,'');
    if (!title) return 'Say “Create a memory called” followed by its name.';
    const created = await api<Memory>(base + '/memories',{title:title.slice(0,180),expectedRevision:state.revision});
    await refresh();
    show('capture');
    return 'Saved “' + created.title + '” to My Memories.';
  }
  const sectionTitles: Record<Dialog['kind'], string> = {
    gallery: dialog?.kind === 'gallery' ? dialog.card.title : 'Memory', library: 'Projects', settings: 'Project settings', voice: 'Connect VoiceOS', capture: 'Capture memory',
    memory: 'New Project', recollection: 'Add a recollection', correction: 'Correct memory',
    help: 'Welcome to Everwhere', source: 'Source evidence', confirm: 'Review change', world: 'Import memory scene', generation: 'Generate memory world', 'club-film': 'Club walkthrough'
  };
  if (!covered && !profile) return <DemoProfile onContinue={name => {
    try { localStorage.setItem(demoProfileKey, name); } catch { /* A session-only profile still works when storage is unavailable. */ }
    setProfile(name);
  }} />;
  return <div className="app-frame memory-space">
    <a className="skip-link" href="#experience">Skip to experience</a>
    <header className="menubar">
      <a className="brand" href="/" aria-label="Everwhere home"><img className="brand-logo" src="/landing/everwhere-logo.webp" alt="Everwhere" width="480" height="174" /></a>
      <nav className="menu" aria-label="Views" ref={tabs}>{nav.map(({ id, name }) =>
        <button key={id} className={screen === id ? 'active' : ''} aria-current={screen === id ? 'page' : undefined}
          onClick={() => openView(id)} disabled={!state}>{name}</button>)}</nav>
      <div className="menu-actions">
        <button className="btn compact subtle" onClick={() => show('voice')} disabled={!state} aria-label="Connect VoiceOS"><AudioLines size={17} /></button>
        <button className="btn compact" onClick={() => show('memory')} disabled={!state}><Plus size={16} /> New Project</button>
        <NotificationBell notifications={notifications.filter(item => item.projectId === project)} markRead={() => setNotifications(items => items.map(item => ({ ...item, read: true })))} />
        {!covered && <AccountControl initialMode={accountEntry} onTour={() => setTour(0)} onVoiceSetup={() => show('voice')} onSessionChange={accountChanged} />}
      </div>
    </header>
    <main className={'main screen-' + screen} id="experience" tabIndex={-1}>
      {startupError && <div className="notice main-notice" role="alert">{startupError}<button className="btn compact" onClick={() => location.reload()}>Retry</button></div>}
      {syncError && !startupError && <div className="notice main-notice" role="alert">{syncError}<button className="btn compact" onClick={() => guarded(refresh)}>Retry</button></div>}
      {!startupError && (loading || (!state && project)) && <div className="load-state" role="status"><AsciiSpinner /> Opening your memories…</div>}
      {!loading && !state && !project && <div className="load-state"><AsciiArt art={art.universe} /><h1>Every life is a world.</h1><button className="btn primary" onClick={() => show('library')}><Plus size={17} /> Create a project</button></div>}
      {state && <>
        <VoiceHome key={project} home={screen === 'explore' && !experienceOpen} section={screen} galleryHost={galleryHost} base={base} command={voiceCommand} />
        {screen === 'explore' && !experienceOpen && <div className="workspace-quick-actions"><button className="btn" onClick={() => show('capture')}><Camera size={17} /> Photo library</button><button className="btn" onClick={() => openView('remember')}><Images size={17} /> My Memories</button></div>}
        {!covered && memoryOpen && <div className="view-stack">
          <div className="studio-toolbar">
            {activeMemoryPanel !== 'explore' && <button className="btn compact subtle" onClick={() => openView('remember')}>All memories</button>}
            <div className="tab-set" role="group" aria-label="Memory tools">{memoryPanels.map(panel => <button key={panel.id}
              className={activeMemoryPanel === panel.id ? 'selected' : ''} aria-pressed={activeMemoryPanel === panel.id}
              onClick={() => guarded(() => openMemoryPanel(panel.id))}>{panel.name}</button>)}</div>
          </div>
          {activeMemoryPanel === 'explore' && <Explore state={state} event={current} actions={actions} navigationRequest={navigationRequest} consumeNavigation={consumeNavigation} galleryRequest={galleryRequest} memoryId={current?.id} pendingBrowserAnchors={pendingBrowserAnchors.current} onBack={() => openView('remember')}
            openClubFilm={clubFilmAvailable ? () => show('club-film') : undefined} />}
          {activeMemoryPanel === 'remember' && <Remember state={state} event={current} actions={actions} />}
          {activeMemoryPanel === 'watch' && <Watch state={state} event={current} actions={actions} />}
          {activeMemoryPanel === 'create' && <Create state={state} event={current} actions={actions} />}
        </div>}
        {(screen === 'remember' || screen === 'watch') && <MemoryGallery section={screen} state={state} open={card => guarded(() => openGalleryCard(card))} add={() => show('memory')} />}
      </>}

    </main>
    {tour !== null && state && !covered && <Tutorial finish={() => setTour(null)} screen={screen} navigate={openView} dismissDialog={dismiss} dialogKind={dialog?.kind} demo={state.demo} openCamera={() => show('capture')} openSetup={() => show('voice')} />}
    {notice && <aside className="toast" role="status">{notice}<button className="icon-btn" onClick={() => setNotice('')} aria-label="Dismiss message"><X size={17} /></button></aside>}
    {dialog && (dialog.kind !== 'source' || source) && <Modal key={captureOpen ? 'capture' : dialog.kind} title={sectionTitles[dialog.kind]} onClose={dismiss} wide={captureOpen || dialog.kind === 'source' || dialog.kind === 'generation' || dialog.kind === 'club-film'}>
      {dialog.kind === 'gallery' && <><GalleryDetail card={dialog.card} index={dialog.index ?? 0} onIndexChange={index => setDialog({ ...dialog, index })} /><div ref={setGalleryHost} /></>}
      {dialog.kind === 'club-film' && clubFilmAvailable && <ClubFilm />}
      {dialog.kind === 'library' && <><p className="muted">Open a project or start a private collection.</p>
        <div className="library-list">{projects.map(item => <button className="workspace-project" key={item.id} onClick={() => { if (item.id !== project) chooseProject(item.id); dismiss(); }}>
          <span className="project-icon"><Images size={17} /></span><span><strong>{item.title}</strong><small>{item.demo ? 'Sample project' : 'Private project'}</small></span><ChevronRight size={17} /></button>)}</div>
        {state && <button className="btn compact subtle self-start library-settings" onClick={() => show('settings')}><Settings size={15} /> Settings for {state.title}</button>}
        <NameForm handle={async title => { const created = await api<Project>('/projects', { title }); await loadProjects(); chooseProject(created.id); dismiss(); }} /></>}
      {hasMedia && state && dialog.kind === 'settings' && <SettingsPanel state={state} base={base} reload={() => void refresh().catch(() => {})} deleteProject={async () => {
        await api(base, { confirm: true }, 'DELETE'); await unavailable(project);
      }} />}
      {hasMedia && state && dialog.kind === 'voice' && <><NativeVoiceJourney /><VoicePanel base={base} state={state} /></>}
      {state && current && dialog.kind === 'generation' && <Generation key={project + current.id} state={state} event={current} base={base} onCorrect={() => show('correction')} onRefresh={refresh}
        onGenerated={async () => {
          // Object identity distinguishes a reopened dialog, even for the same memory.
          const isCurrentDialog = () => activeContext.current.dialog === dialog &&
            activeContext.current.project === project && activeContext.current.eventId === current.id;
          if (!isCurrentDialog()) return;
          await api(base + '/session', { eventId: current.id, view: 'explore', lens: 'all' });
          if (!isCurrentDialog()) return;
          await refresh();
          if (!isCurrentDialog()) return;
          dismiss(); setNotice('Imagined world generated. Select Approve imagined world to review it before entering.');
        }} />}
      {state && current && dialog.kind === 'world' && <WorldForm key={project + current.id} state={state} event={current} base={base}
        done={async () => {
          const isCurrentDialog = () => activeContext.current.dialog === dialog &&
            activeContext.current.project === project && activeContext.current.eventId === current.id;
          if (!isCurrentDialog()) return;
          await refresh();
          if (!isCurrentDialog()) return;
          dismiss(); setNotice('Scene imported for approval.');
        }} />}
      {hasMedia && state && captureOpen && <div hidden={dialog.kind === 'confirm'}><Capture state={state} base={base} items={items} visible={dialog.kind === 'capture'} cameraViewer={cameraViewer} cameraNotice={cameraNotice} reload={refresh}
        onNavigated={message => { setDialog(open => open?.kind === 'capture' ? null : open); setNotice(message); }}
        renderMemoryForm={done => <EventForm name="Create memory" onSubmit={async body => {
          await api(base + '/memories', { ...body, expectedRevision: state.revision }); await refresh(); done();
        }} />}
        preview={async (item, eventId, text) => {
          const context = activeContext.current;
          const proposal = await api<Proposal>(base + '/capture/observations/' + item.id + '/preview', {
            eventId, expectedRevision: state.revision, text, ...(item.media?.attribution && { relation: 'reference' }),
            ...(eventId === current?.id && currentAnchor && { anchorId: currentAnchor.id })
          });
          const latest = activeContext.current;
          if (ref.current !== context.project || latest.dialog !== context.dialog || !latest.items.some(observation => observation.id === item.id)) return;
          if (latest.revision !== context.revision) throw new Error('The memory changed. Preview again.');
          setDialog({ kind: 'confirm', revision: state.revision, proposal, command: proposal.command, fromCapture: item.id });
        }} /></div>}
      {state && dialog.kind === 'memory' && <><p className="muted">Give this memory a name. Next, connect your photo folder or ask VoiceOS to bring in your photos.</p><EventForm name="Continue to photos" onSubmit={async body => {
        const created = await api<Memory>(base + '/memories', { ...body, expectedRevision: state.revision });
        await api(base + '/session', { eventId: created.id, view: 'explore', lens: 'all' });
        await refresh(); setGalleryRequest(value => value + 1); show('capture');
      }} /></>}
      {current && dialog.kind === 'correction' && <EventForm name="Preview correction" event={current} onSubmit={payload => preview('event.correct', payload)} />}
      {current && dialog.kind === 'recollection' && <RecollectionForm anchor={currentAnchor?.title} onCapture={() => show('capture')}
        onSubmit={text => preview('recollection.add', { text, ...(currentAnchor && { anchorId: currentAnchor.id }) })} />}
      {source && dialog.kind === 'source' && <div className="source-detail"><span className="eyebrow">{source.attribution ? 'PUBLIC REFERENCE PHOTO' : source.provenance === 'imagined' ? 'IMAGINED DEMO IMAGE' : 'ORIGINAL SOURCE'}</span>
        <h3>{source.caption}</h3>
        {source.mime.startsWith('image/') ? <img src={sourceURL(project, source.id)} alt={source.caption} /> :
          source.mime.startsWith('video/') ? <video controls playsInline src={sourceURL(project, source.id)} /> :
            <audio controls src={sourceURL(project, source.id)} />}
        <p className="muted">{source.attribution && 'Embedded capture: '}{!source.capturedAt && source.capturedLocal ? source.capturedLocal.replace('T', ' · ') + ' · Timezone unknown' : displayDate(source.capturedAt)}</p>
        {source.attribution && <div>
          <p>{source.attribution.title || source.caption} · {source.attribution.creator}</p>
          <p><a href={source.attribution.sourceUrl} target="_blank" rel="noopener noreferrer">Original source</a> · <a href={source.attribution.licenseUrl} target="_blank" rel="noopener noreferrer">{source.attribution.license}</a></p>
          <p>Source-reported date: {source.attribution.reportedDate || 'unknown'}. {source.attribution.dateNote}</p>
          <p className="muted">Public reference imagery, not a personal trip record. This date is separate from the embedded capture timestamp. Keep these credits with shared copies and follow the linked license.</p>
        </div>}
        {source.gps && <p className="muted">Embedded coordinates: {source.gps.map(value => value.toFixed(5)).join(', ')}</p>}
        {source.provenance === 'original' && <a className="btn self-start" href={sourceURL(project, source.id, '?download=1&variant=original')}><ArrowDownToLine size={16} /> Download original</a>}</div>}
      {staleConfirmation && <p role="status">Refreshing the review…</p>}
      {state && dialog.kind === 'confirm' && !staleConfirmation && <Confirmation key={dialog.proposal.previewToken} value={dialog} projectId={project}
        worldTitle={state.worlds.find(world => world.id === dialog.proposal.diff.storyboard?.worldId)?.title}
        back={() => dialog.fromCapture ? show('capture') : dismiss()} commit={async requestId => {
        committing.current = dialog;
        try {
          const common = { requestId, previewToken: dialog.proposal.previewToken };
          if (dialog.film) await api(base + '/jobs', common);
          else if (dialog.command) await api(base + '/commands', { ...dialog.command, ...common });
          else throw new Error('This preview does not contain a change.');
          await refresh();
          const latest = activeContext.current;
          if (ref.current !== project || committing.current !== dialog || latest.dialog !== dialog) return;
          setNotice(dialog.film ? 'Film rendering started.' : dialog.fromCapture ? 'Captured evidence linked.' : 'Change confirmed.');
          if (dialog.fromCapture) show('capture');
          else dismiss();
        } catch (err) {
          if (ref.current === project && committing.current === dialog && activeContext.current.staleConfirmation) {
            setDialog(dialog.fromCapture ? { kind: 'capture' } : null);
            setNotice((err as Error).message);
          }
          throw err;
        } finally { if (committing.current === dialog) committing.current = null; }
      }} />}
    </Modal>}
  </div>;
}
