import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AudioLines, Camera, Check, CheckCircle2, FolderOpen, Image, LoaderCircle, MapPin, Mic, RefreshCw, Square, Trash2, Upload, Video, X } from 'lucide-react';
import { api, displayDate, sourceURL, type Command, type Observation, type Proposal, type Snapshot, type Source } from './model';
import { CameraPanel, type CameraViewer } from './camera-action';
import './capture-library.css';

type CaptureProps = {
  state: Snapshot; base: string; items: Observation[];
  visible: boolean;
  cameraViewer?: CameraViewer | null; cameraNotice?: string;
  reload: () => Promise<void>;
  onNavigated: (message: string) => void;
  preview: (item: Observation, eventId: string, text?: string) => Promise<void>;
  renderMemoryForm: (onCreated: () => void) => ReactNode;
};

const emptyCredit = { title: '', creator: '', sourceUrl: '', license: '', licenseUrl: '', reportedDate: '', dateNote: '' };

export function Capture({ state, base, items, visible, cameraViewer = null, cameraNotice, reload, onNavigated, preview, renderMemoryForm }: CaptureProps) {
  const [consent, setConsent] = useState(false);
  const [keepLocation, setKeepLocation] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [publicReference, setPublicReference] = useState(false);
  const [imagined, setImagined] = useState(false);
  const [credit, setCredit] = useState(emptyCredit);
  const [queued, setQueued] = useState(false);
  const [recording, setRecording] = useState<'off' | 'requesting' | 'recording'>('off');
  const [note, setNote] = useState<Blob | null>(null);
  const [noteURL, setNoteURL] = useState('');
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  const [failures, setFailures] = useState<string[]>([]);
  const [creatingMemory, setCreatingMemory] = useState(false);
  const [place, setPlace] = useState('');
  const [finding, setFinding] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const mounted = useRef(false);
  const folder = useRef<HTMLInputElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!visible) content.current?.querySelectorAll('audio').forEach(audio => audio.pause());
  }, [visible]);
  useEffect(() => {
    mounted.current = true;
    folder.current?.setAttribute('webkitdirectory', '');
    return () => {
      mounted.current = false;
      window.clearTimeout(timer.current);
      if (recorder.current?.state === 'recording') recorder.current.stop();
      stream.current?.getTracks().forEach(track => track.stop());
    };
  }, []);
  useEffect(() => {
    if (!note) { setNoteURL(''); return; }
    const url = URL.createObjectURL(note);
    setNoteURL(url);
    return () => URL.revokeObjectURL(url);
  }, [note]);
  const busy = queued || recording !== 'off';
  function chooseFiles(selection: File[]) {
    setFiles(selection);
    setPublicReference(false);
    setImagined(false);
    setCredit(emptyCredit);
  }
  function stopRecording() {
    if (recorder.current?.state === 'recording') recorder.current.stop();
    stream.current?.getTracks().forEach(track => track.stop());
    window.clearTimeout(timer.current);
  }
  async function startRecording() {
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setError('Microphone recording is unavailable in this browser.');
      return;
    }
    let granted: MediaStream | null = null;
    try {
      setRecording('requesting');
      granted = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { granted.getTracks().forEach(track => track.stop()); return; }
      stream.current = granted;
      const instance = new MediaRecorder(granted);
      recorder.current = instance;
      const chunks: Blob[] = [];
      instance.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      instance.onstop = () => {
        if (!mounted.current) return;
        const blob = new Blob(chunks, { type: instance.mimeType.split(';')[0] });
        setRecording('off');
        if (blob.size) setNote(blob);
        else setError('The recording contains no audio. Try again.');
      };
      instance.onerror = () => { stopRecording(); if (mounted.current) setError('The recording was interrupted.'); };
      instance.start();
      setRecording('recording');
      timer.current = window.setTimeout(stopRecording, 115000);
    } catch (err) {
      granted?.getTracks().forEach(track => track.stop());
      if (mounted.current) {
        setRecording('off');
        setError((err as Error).name === 'NotAllowedError' ? 'Microphone permission was denied. You can still write a recollection.' : 'No microphone could be started.');
      }
    }
  }
  async function upload(selection: File[], kind: 'selected_file' | 'browser_audio') {
    if (!selection.length || !consent) return;
    const withCredit = kind === 'selected_file' && publicReference;
    if (withCredit && (selection.length !== 1 || !selection[0].type.startsWith('image/'))) {
      setError('Select one public reference photo at a time so its credits stay with the right image.');
      return;
    }
    if (withCredit && [credit.creator, credit.sourceUrl, credit.license, credit.licenseUrl].some(value => !value.trim())) {
      setError('Add the photo’s creator, source URL, license and license URL before uploading.');
      return;
    }
    setQueued(true);
    setError('');
    setFailures([]);
    let sessionId: string | null = null;
    let done = 0;
    let duplicates = 0;
    const messages: string[] = [];
    try {
      sessionId = (await api<{ id: string }>(base + '/capture/sessions', { source: kind, consent: true, keepLocation })).id;
      for (const [index, file] of selection.entries()) {
        setProgress('Reviewing file ' + (index + 1) + ' of ' + selection.length + '…');
        try {
          const form = new FormData();
          if (withCredit) form.append('attribution', JSON.stringify(credit));
          form.append('file', file);
          const result = await api<{ duplicate: boolean }>(base + '/capture/sessions/' + sessionId + '/files' +
            (kind === 'selected_file' && imagined ? '?provenance=imagined' : ''), form);
          if (result.duplicate) duplicates += 1;
          else done += 1;
        } catch (err) { messages.push(file.name + ' · ' + (err as Error).message); }
      }
      if (kind === 'browser_audio' && done + duplicates) setNote(null);
      if (kind === 'selected_file' && !messages.length) chooseFiles([]);
      setProgress(done + ' added to review' + (duplicates ? ' · ' + duplicates + ' duplicate' + (duplicates === 1 ? '' : 's') : '') + (messages.length ? ' · ' + messages.length + ' failed' : ''));
      setFailures(messages);
    } catch (err) { setError((err as Error).message); }
    finally {
      if (sessionId) await api(base + '/capture/sessions/' + sessionId + '/stop', {}).catch(() => {});
      await reload().catch(() => {});
      setQueued(false);
    }
  }
  async function findPlace() {
    setFinding(true);
    setPlaceError('');
    try {
      // The server matches the typed description against approved route stops; nothing is saved and no image is analysed.
      const result = await api<{ message?: string }>(base + '/navigate-anchor', { query: place.trim() });
      await reload().catch(() => {});
      if (mounted.current) onNavigated(result.message || 'Selected a reviewed stop. Arrival is not confirmed until the scene loads.');
    } catch (err) { if (mounted.current) setPlaceError((err as Error).message); }
    finally { if (mounted.current) setFinding(false); }
  }
  async function uploadFrame(frame: File, captureId: string) {
    if (!consent) throw new Error('Confirm you have permission to keep sources, then take the photo again.');
    setQueued(true);
    setError('');
    let sessionId: string | null = null;
    try {
      sessionId = (await api<{ id: string }>(base + '/capture/sessions', { source: 'selected_file', consent: true, keepLocation: false })).id;
      const form = new FormData();
      form.append('file', frame);
      // api() assigns a random capture ID; a camera frame must carry its request ID.
      const response = await fetch('/v1' + base + '/capture/sessions/' + sessionId + '/files', { method: 'POST', headers: { 'X-Capture-Id': captureId }, body: form });
      const json = await response.json();
      if (!response.ok || !json.ok) throw new Error(json.message || 'The photo could not be uploaded.');
      return json.data.duplicate ? null : json.data.observationId as string;
    } finally {
      if (sessionId) await api(base + '/capture/sessions/' + sessionId + '/stop', {}).catch(() => {});
      await reload().catch(() => {});
      if (mounted.current) setQueued(false);
    }
  }
  return <div className="capture-content" ref={content}>
    <div className="capture-voice-guide"><AudioLines size={23} /><div><strong>Start with a memory. Just ask VoiceOS.</strong>
      <p>“Create a memory of Mont-Tremblant and upload the photos from my connected folder.”</p>
      <small>Use your VoiceOS shortcut to speak. Review the photos before adding them to your memory.</small></div></div>
    <label className="check-row"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} disabled={busy} />
      <span>I have permission to keep these sources in this private project.</span></label>
    <LocalFolderPanel key={base} state={state} inbox={items} base={base} visible={visible} consent={consent} busy={busy} setBusy={setQueued} reload={reload} onComplete={onNavigated} />
    <details className="capture-other-inputs"><summary>Upload files or record a voice note</summary>
    <div className="capture-inputs">
      <div className="capture-choice"><Image size={20} /><strong>Photos &amp; clips</strong>
        <div className="button-row"><label className={'btn compact file-btn' + (busy ? ' disabled' : '')}><Upload size={15} /> Select files
          <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm" multiple disabled={busy} onChange={e => { chooseFiles(Array.from(e.target.files || [])); e.target.value = ''; }} /></label>
          <label className={'btn compact file-btn' + (busy ? ' disabled' : '')}><FolderOpen size={15} /> Folder
            <input ref={folder} type="file" multiple disabled={busy} onChange={e => { chooseFiles(Array.from(e.target.files || [])); e.target.value = ''; }} /></label></div>
        <label className="check-row"><input type="checkbox" checked={keepLocation} disabled={busy} onChange={e => setKeepLocation(e.target.checked)} />
          <span>Keep embedded photo locations</span></label>
        {files.length > 0 && <div className="file-stack"><p>{files.length} {files.length === 1 ? 'file' : 'files'} selected</p>
          <label className="check-row"><input type="checkbox" checked={imagined} disabled={busy || !files.every(file => file.type.startsWith('image/'))}
            onChange={e => setImagined(e.target.checked)} /><span>These images are AI-generated or imagined illustrations</span></label>
          <label className="check-row"><input type="checkbox" checked={publicReference} disabled={busy || files.length !== 1 || !files[0].type.startsWith('image/')} onChange={e => setPublicReference(e.target.checked)} />
            <span>Public reference photo — keep its creator and license credits</span></label>
          {files.length !== 1 && <small className="muted">Upload public reference photos individually to credit each one correctly.</small>}
          {publicReference && <fieldset className="form-stack" disabled={busy} style={{ minWidth: 0, width: '100%' }}>
            <legend>Credits for {files[0].name}</legend>
            <label>Photo title (optional)<input maxLength={180} value={credit.title} onChange={e => setCredit({ ...credit, title: e.target.value })} /></label>
            <label>Creator<input required maxLength={200} value={credit.creator} onChange={e => setCredit({ ...credit, creator: e.target.value })} /></label>
            <label>Original source URL<input required type="url" maxLength={2048} value={credit.sourceUrl} onChange={e => setCredit({ ...credit, sourceUrl: e.target.value })} /></label>
            <label>License<input required maxLength={100} placeholder="CC BY-SA 2.0" value={credit.license} onChange={e => setCredit({ ...credit, license: e.target.value })} /></label>
            <label>License URL<input required type="url" maxLength={2048} value={credit.licenseUrl} onChange={e => setCredit({ ...credit, licenseUrl: e.target.value })} /></label>
            <label>Source-reported date (optional)<input type="date" value={credit.reportedDate} onChange={e => setCredit({ ...credit, reportedDate: e.target.value })} /></label>
            <label>Date evidence and uncertainty<textarea rows={2} maxLength={1000} placeholder="Who reports this date? Note conflicting metadata or unknown time/timezone." value={credit.dateNote} onChange={e => setCredit({ ...credit, dateNote: e.target.value })} /></label>
            <p className="muted">A public reference is not a personal trip record. Dates entered here stay separate from embedded capture timestamps. Share the scene with its credits file and follow the source license, including ShareAlike when applicable.</p>
          </fieldset>}
          <button className="btn compact primary" disabled={!consent || busy} onClick={() => upload(files, 'selected_file')}><Upload size={14} /> Upload for review</button></div>}
      </div>
      <div className="capture-choice"><AudioLines size={20} /><strong>Voice note</strong>
        {recording === 'recording' ? <button className="btn compact record-stop" onClick={stopRecording}><Square size={14} fill="currentColor" /> Stop recording</button> :
          <button className="btn compact" disabled={!consent || busy} onClick={startRecording}><Mic size={15} /> {recording === 'requesting' ? 'Waiting for permission' : 'Start recording'}</button>}
        {note && <div className="file-stack"><audio controls src={noteURL} />
          <div className="button-row"><button className="btn compact primary" disabled={!consent || busy} onClick={() => upload([new File([note], note.type.includes('mp4') ? 'Voice note.mp4' : 'Voice note.webm', { type: note.type })], 'browser_audio')}><Check size={15} /> Keep for review</button>
            <button className="icon-btn" aria-label="Clear recording" onClick={() => setNote(null)}><X size={16} /></button></div></div>}
      </div>
    </div>
    </details>
    <CameraPanel base={base} viewer={cameraViewer} notice={cameraNotice} action={state.session.cameraAction} consent={consent} visible={visible} busy={busy} uploadFrame={uploadFrame} />
    <details className="capture-other-inputs"><summary>Find a place in this memory</summary>
    <form className="form-stack" onSubmit={e => { e.preventDefault(); void findPlace(); }}>
      <label>Which place do you remember?<input maxLength={500} value={place} disabled={finding} aria-describedby="place-hint"
        onChange={e => { setPlace(e.target.value); setPlaceError(''); }} placeholder="Describe the place in your own words" /></label>
      <small className="muted" id="place-hint">Matches your description to a reviewed route stop. Photos are not analysed and still need review before linking.</small>
      <div className="button-row"><button className="btn compact" type="submit" disabled={!place.trim() || finding}><MapPin size={15} /> {finding ? 'Finding…' : 'Find this place'}</button></div>
      {placeError && <p className="form-error" role="alert">{placeError}</p>}
    </form>
    </details>
    {progress && <p className="muted" role="status">{progress}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {!!failures.length && <ul className="form-error">{failures.map((item, i) => <li key={i}>{item}</li>)}</ul>}
    <div className="inbox-title"><h3>Review inbox</h3><span>{items.length} pending</span><button type="button" className="text-button" disabled={busy || creatingMemory} onClick={() => setCreatingMemory(true)}>New memory</button></div>
    {creatingMemory && <div className="surface">
      <div className="inbox-title"><h3>Create a memory</h3><button type="button" className="text-button" onClick={() => setCreatingMemory(false)}>Cancel new memory</button></div>
      {renderMemoryForm(() => setCreatingMemory(false))}
    </div>}
    {!state.events.length && <p className="empty-inbox">Create a memory before linking a source. <button type="button" className="text-button" disabled={busy || creatingMemory} onClick={() => setCreatingMemory(true)}>Add a memory</button></p>}
    {!items.length && <p className="empty-inbox">New photos, videos, and voice notes will appear here.</p>}
    {items.map(item => <InboxItem key={item.id} item={item} state={state} base={base} refresh={reload} preview={preview} captureBusy={busy} />)}
  </div>;
}

type LocalFile = { id: string; name: string; mime: string; size: number };
type LocalLibrary = { connected: boolean; name: string | null; items: LocalFile[]; count: number; importLimit?: number; message?: string };
type LocalImport = { status: 'completed' | 'partial' | 'failed'; eventId: string; uploadedCount: number; duplicateCount: number;
  updatedAt?: string; linkedCount?: number;
  items: { localId: string; name: string; media: Source; observationId: string | null; duplicate: boolean; linked?: boolean }[];
  failures: { localId: string; name: string; message: string }[] };

function LocalFolderPanel({ state, inbox, base, visible, consent, busy, setBusy, reload, onComplete }: {
  state: Snapshot; inbox: Observation[]; base: string; visible: boolean; consent: boolean; busy: boolean;
  setBusy: (busy: boolean) => void; reload: () => Promise<void>; onComplete: (message: string) => void;
}) {
  const [library, setLibrary] = useState<LocalLibrary | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [stage, setStage] = useState<'idle' | 'uploading' | 'linking'>('idle');
  const [error, setError] = useState('');
  const [browserResult, setResult] = useState<LocalImport | null>(null);
  const [linkMessage, setLinkMessage] = useState('');
  const alive = useRef(true);
  const loadVersion = useRef(0);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  async function loadLibrary() {
    const version = ++loadVersion.current;
    setLoading(true);
    setError('');
    try {
      const value = await api<LocalLibrary>(base + '/local-library');
      if (!alive.current || version !== loadVersion.current) return;
      setLibrary(value);
      setSelected(value.items.slice(0, value.importLimit || 12).map(item => item.id));
    } catch (err) {
      if (alive.current && version === loadVersion.current) setError((err as Error).message);
    } finally {
      if (alive.current && version === loadVersion.current) setLoading(false);
    }
  }
  useEffect(() => { if (visible) void loadLibrary(); }, [visible, base]);

  const activeMemory = state.events.find(event => event.id === state.session.eventId);
  // This receipt is published for both browser and native VoiceOS imports. The
  // snapshot/inbox below remain authoritative for each source's current state.
  const remoteResult = (state.capture as Snapshot['capture'] & { localImport?: LocalImport | null }).localImport;
  const result = remoteResult?.eventId === activeMemory?.id ? remoteResult :
    browserResult?.eventId === activeMemory?.id ? browserResult : null;
  const targetMemory = state.events.find(event => event.id === result?.eventId);
  const importedSources = result?.items.flatMap(item => {
    const observation = inbox.find(entry => entry.media?.id === item.media.id);
    const source = state.media.find(source => source.id === item.media.id) ?? observation?.media;
    // A discarded or withdrawn file must not remain actionable in an old receipt.
    return source ? [{ ...item, media: source, observationId: observation?.id ?? null }] : [];
  }).filter((item, index, all) => all.findIndex(other => other.media.id === item.media.id) === index) ?? [];
  const unlinked = importedSources.filter(item => !targetMemory?.sourceIds.includes(item.media.id));
  const linkedCount = importedSources.length - unlinked.length;
  useEffect(() => { setLinkMessage(''); setError(''); }, [activeMemory?.id]);
  const limit = library?.importLimit || 12;
  const allSelected = Boolean(library?.items.length && selected.length === Math.min(library.items.length, limit));
  const toggle = (id: string) => setSelected(current => current.includes(id) ? current.filter(item => item !== id) :
    current.length < limit ? [...current, id] : current);

  async function uploadSelected() {
    if (!consent || !selected.length || !activeMemory) return;
    setBusy(true);
    setStage('uploading');
    setError('');
    setLinkMessage('');
    try {
      const completed = await api<LocalImport>(base + '/local-library/import', { ids: selected, eventId: activeMemory.id, consent: true });
      if (alive.current) {
        setResult(completed);
        setSelected(completed.failures.map(item => item.localId));
      }
      await reload();
    } catch (err) { if (alive.current) setError((err as Error).message); }
    finally { if (alive.current) { setStage('idle'); setBusy(false); } }
  }

  async function addReviewedPhotos() {
    if (!result || !consent || !unlinked.length) return;
    const toLink = [...unlinked];
    setBusy(true);
    setStage('linking');
    setError('');
    let added = 0;
    try {
      for (const item of toLink) {
        // The user reviews the thumbnails below and explicitly confirms the
        // destination. Each exact link still receives a fresh revision-bound
        // server preview and commit, including previously imported duplicates.
        const latest = await api<Snapshot>(base + '/snapshot');
        const destination = latest.events.find(event => event.id === result.eventId);
        if (!destination) throw new Error('This memory is no longer available. Select another memory.');
        if (destination.sourceIds.includes(item.media.id)) continue;
        const reviewedSource = latest.media.some(source => source.id === item.media.id);
        const relation = item.media.attribution ? 'reference' : 'depicts';
        const command: Command = { type: 'event.media.link', targetId: result.eventId,
          expectedRevision: latest.revision, payload: { mediaId: item.media.id, relation } };
        const proposal = item.observationId && !reviewedSource ?
          await api<Proposal>(base + '/capture/observations/' + item.observationId + '/preview',
            { eventId: result.eventId, expectedRevision: latest.revision, relation }) :
          await api<Proposal>(base + '/previews', command);
        await api(base + '/commands', { ...(proposal.command || command), previewToken: proposal.previewToken, requestId: crypto.randomUUID() });
        added += 1;
        if (alive.current) setLinkMessage(`${added} of ${toLink.length} added to ${destination.title}.`);
      }
      if (alive.current) setLinkMessage(`Photos added to ${targetMemory?.title || 'your memory'}. You can now return to Explore.`);
    } catch (err) {
      if (alive.current) setError(`${added ? `${added} added. ` : ''}${(err as Error).message} The remaining photos are ready to review.`);
    } finally {
      await reload().catch(() => {});
      if (alive.current) { setStage('idle'); setBusy(false); }
    }
  }

  async function openMemory() {
    if (!result || !targetMemory) return;
    setBusy(true);
    setError('');
    try {
      await api(base + '/session', { eventId: result.eventId, view: 'explore' });
      await reload();
      onComplete('Your photos are ready in ' + targetMemory.title + '.');
    } catch (err) { if (alive.current) setError((err as Error).message); }
    finally { if (alive.current) setBusy(false); }
  }

  return <section className="capture-local-library" aria-label="Connected photo library" aria-busy={loading || stage !== 'idle'}>
    <header className="capture-library-heading"><span className="capture-folder-icon"><FolderOpen size={22} /></span>
      <div><span className="capture-library-eyebrow">PHOTO LIBRARY</span><h3>{library?.name || 'Your connected folder'}</h3></div>
      {library?.connected && <span className="capture-connected"><span />Connected</span>}
      <button type="button" className="icon-btn" aria-label="Refresh connected photo library" disabled={busy || loading} onClick={() => void loadLibrary()}><RefreshCw size={17} /></button>
    </header>
    {loading && !library && <p className="capture-library-status" role="status"><LoaderCircle size={16} className="capture-library-spinner" /> Opening your connected photo folder…</p>}
    {library?.connected && <>
      <p className="capture-library-intro">{library.count} {library.count === 1 ? 'file' : 'files'} available. Ask VoiceOS to upload your photos, or select them here.</p>
      {!!library.items.length && <>
        <div className="capture-library-select"><label className="check-row"><input type="checkbox" checked={allSelected} disabled={busy || loading}
          onChange={() => setSelected(allSelected ? [] : library.items.slice(0, limit).map(item => item.id))} /><span>{library.items.length > limit ? `Select first ${limit}` : 'Select all'}</span></label>
          <span>{selected.length} selected</span></div>
        <div className="capture-local-files">{library.items.map(file => <label key={file.id} className={'capture-local-file' + (selected.includes(file.id) ? ' is-selected' : '')}>
          <input type="checkbox" checked={selected.includes(file.id)} disabled={busy || loading || (!selected.includes(file.id) && selected.length >= limit)} onChange={() => toggle(file.id)} />
          <span className="capture-file-icon">{file.mime.startsWith('video/') ? <Video size={19} /> : <Image size={19} />}</span>
          <span className="capture-file-name"><strong>{file.name}</strong><small>{file.mime.startsWith('video/') ? 'Video' : 'Photo'} · {file.size < 1024 * 1024 ? `${Math.max(1, Math.round(file.size / 1024))} KB` : `${(file.size / 1024 / 1024).toFixed(1)} MB`}</small></span>
          {selected.includes(file.id) && <Check size={16} className="capture-selected-check" />}
        </label>)}</div>
        <div className="capture-library-actions"><button type="button" className="btn primary" disabled={!consent || busy || loading || !selected.length || !activeMemory} onClick={() => void uploadSelected()}>
          {stage === 'uploading' ? <LoaderCircle size={17} className="capture-library-spinner" /> : <Upload size={17} />}
          {stage === 'uploading' ? 'Uploading selected photos…' : `Upload ${selected.length || ''} selected ${selected.length === 1 ? 'file' : 'files'}`}</button>
          <small>{activeMemory ? `For ${activeMemory.title}` : 'Create a memory first to add photos.'}</small></div>
        {!consent && <small className="muted">Check the permission box above to upload.</small>}
      </>}
      {!library.items.length && <p className="muted">No supported photos or clips are in this folder yet. Add JPEG, PNG, WebP, MP4 or WebM files, then refresh.</p>}
    </>}
    {library && !library.connected && <p className="muted">{library.message || 'No photo folder is connected yet.'} You can still select photos below.</p>}
    {result && <div className="capture-import-result">
      <p className="capture-library-status" role="status">{result.items.length > 0 && <CheckCircle2 size={18} />}
        <span>{result.uploadedCount} uploaded{result.duplicateCount ? ` · ${result.duplicateCount} already in your library` : ''}{linkedCount ? ` · ${linkedCount} added to this memory` : ''}{result.failures.length ? ` · ${result.failures.length} could not be uploaded` : ''}</span></p>
      {!!importedSources.length && <>
        <div className="capture-import-thumbnails">{importedSources.map(item => <figure key={item.localId}>
          <img src={sourceURL(state.projectId, item.media.id, '?variant=thumb')} alt={item.media.caption || item.name} />
          <figcaption>{item.media.caption || item.name}<span><br />{targetMemory?.sourceIds.includes(item.media.id) ? '✓ Added to this memory' : 'Ready to review'}</span>{item.media.attribution && <span><br />
            <a href={item.media.attribution.sourceUrl} target="_blank" rel="noopener noreferrer">{item.media.attribution.creator}</a> · {item.media.attribution.license}</span>}</figcaption>
        </figure>)}</div>
        {unlinked.length > 0 ? <><p className="muted">Review these photos before adding them to <strong>{targetMemory?.title || 'this memory'}</strong>.</p>
          <button type="button" className="btn primary" disabled={busy || !consent || !targetMemory} onClick={() => void addReviewedPhotos()}>
            {stage === 'linking' ? <LoaderCircle size={17} className="capture-library-spinner" /> : <Check size={17} />}
            {stage === 'linking' ? 'Adding reviewed photos…' : `Add ${unlinked.length} ${unlinked.length === 1 ? 'photo' : 'photos'} to this memory`}</button></> :
          <><p className="capture-library-status"><CheckCircle2 size={17} /> Added to {targetMemory?.title || 'your memory'}</p>
            <button type="button" className="btn primary" disabled={busy || !targetMemory} onClick={() => void openMemory()}>
              Continue to memory</button></>}
      </>}
      {result.failures.length > 0 && <ul className="form-error">{result.failures.map(item => <li key={item.localId}>{item.name}: {item.message}</li>)}</ul>}
    </div>}
    {linkMessage && <p className="capture-library-status" role="status">{linkMessage}</p>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </section>;
}

function InboxItem({ item, state, base, refresh, preview, captureBusy }: {
  item: Observation; state: Snapshot; base: string; refresh: () => Promise<void>; preview: CaptureProps['preview']; captureBusy: boolean;
}) {
  const [eventId, setEventId] = useState(item.candidates[0]?.id ?? state.session.eventId ?? '');
  const [text, setText] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const audio = item.media?.mime.startsWith('audio/');
  const matching = item.candidates.find(candidate => candidate.id === eventId);
  async function discard() {
    setBusy(true);
    try { await api(base + '/capture/observations/' + item.id + '/discard', {}); await refresh(); }
    catch (err) { setError((err as Error).message); setBusy(false); }
  }
  return <article className="inbox-item">
    <div className="inbox-item-heading">{item.media && !audio && <img src={sourceURL(state.projectId, item.media.id, '?variant=thumb')} alt="" />}
      {audio && <AudioLines size={26} />}<div><strong>{item.caption}</strong><small>{displayDate(item.media?.capturedAt)}</small></div>
      <button className="icon-btn" title="Discard capture" aria-label="Discard capture" onClick={() => setConfirm(!confirm)}><Trash2 size={16} /></button></div>
    {item.media?.attribution && <p className="muted">Public reference · {item.media.attribution.creator} · <a href={item.media.attribution.sourceUrl} target="_blank" rel="noopener noreferrer">Source</a> · <a href={item.media.attribution.licenseUrl} target="_blank" rel="noopener noreferrer">{item.media.attribution.license}</a><br />
      Source-reported date: {item.media.attribution.reportedDate || 'unknown'} · {item.media.attribution.dateNote}</p>}
    {confirm ? <div className="button-row"><span className="muted">Remove this unreviewed source?</span><button className="btn compact danger" onClick={discard} disabled={busy}>Discard</button></div> : <>
      {audio && item.media && <><audio controls src={sourceURL(state.projectId, item.media.id)} />
        <label>Recollection<textarea rows={2} maxLength={4000} value={text} onChange={e => setText(e.target.value)} placeholder="Write the account that goes with this recording" /></label></>}
      <label>Link to memory<select value={eventId} onChange={e => setEventId(e.target.value)}><option value="">Select a memory</option>
        {state.events.map(event => <option key={event.id} value={event.id}>{event.title}</option>)}</select></label>
      {matching && <small className="muted">{matching.reason}</small>}
      <button className="btn compact primary" disabled={!eventId || (!!audio && !text.trim()) || busy || captureBusy} onClick={() => {
        setBusy(true);
        preview(item, eventId, text || undefined).catch(err => setError((err as Error).message)).finally(() => setBusy(false));
      }}>Review {audio ? 'recollection' : 'link'}</button></>}
    {error && <p className="form-error" role="alert">{error}</p>}
  </article>;
}
