import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowRight, AudioLines, Check, ChevronLeft, ChevronRight, ImagePlus, MapPin, Plus, Sparkles, Users, X } from 'lucide-react';
import { sourceURL, sourcesFor, type Memory, type Snapshot } from './model';
import './collections.css';

export type Perspective = { id: string; name: string; angle: string; image: string; story: string };
export type GenerationSeed = { title: string; photos: Perspective[]; returnView: 'shared' | 'community' };
type Collection = { id: string; title: string; subtitle: string; photos: Perspective[] };
const village = '/media/tremblant-village.webp';
const gondola = '/media/tremblant-gondola.webp';
const apres = '/media/tremblant-apres.webp';
const ski = '/media/tremblant-ski.webp';
const perspectives: Perspective[] = [
  { id: 'village', name: 'Alex', angle: 'From the village', image: village, story: 'We stayed outside until the lights came on. Every rooftop had a fresh layer of snow.' },
  { id: 'gondola', name: 'Sam', angle: 'From the gondola', image: gondola, story: 'From our cabin, we could see the whole village disappearing between the trees.' },
  { id: 'ski', name: 'Jamie', angle: 'From the slopes', image: ski, story: 'The first run was the best. Fresh snow, quiet trails, and everyone waiting at the bottom.' },
  { id: 'apres', name: 'Robin', angle: 'At the café', image: apres, story: 'We warmed our hands around hot chocolate and watched the last skiers come down.' }
];
const shared: Collection[] = [
  { id: 'weekend', title: 'Our Tremblant weekend', subtitle: 'One trip. Everyone’s side of the story.', photos: perspectives },
  { id: 'first-tracks', title: 'First tracks, together', subtitle: 'The morning we got the mountain to ourselves.', photos: [perspectives[2], perspectives[1], perspectives[3]] },
  { id: 'after-hours', title: 'After the last run', subtitle: 'A little longer in the village.', photos: [perspectives[3], perspectives[0]] }
];
const community: Collection[] = [
  { id: 'mountain', title: 'A mountain of perspectives', subtitle: 'Discover Tremblant through different eyes.', photos: [perspectives[2], perspectives[1], perspectives[0]] },
  { id: 'village-lights', title: 'When the village lights up', subtitle: 'The same evening, seen from different places.', photos: [perspectives[0], perspectives[3], perspectives[1]] },
  { id: 'above-it-all', title: 'Above the treetops', subtitle: 'A window seat over the Laurentians.', photos: [perspectives[1], perspectives[2]] }
];

export function VoicePrompt({ value, onChange, id, label = 'What do you remember?', disabled = false }: {
  value: string; onChange: (value: string) => void; id: string; label?: string; disabled?: boolean;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const [voice, setVoice] = useState(false);
  return <div className="memory-prompt">
    <label htmlFor={id}>{label}</label>
    <textarea id={id} ref={input} value={value} onChange={e => onChange(e.target.value)} disabled={disabled}
      rows={4} maxLength={4000} placeholder="The snow was still falling as we walked through the village. I remember the lights, the laughter, and the cold air…" />
    <div className="prompt-tools"><button className="btn compact" type="button" disabled={disabled} onClick={() => { setVoice(true); input.current?.focus(); }}>
      <AudioLines size={16} /> Use VoiceOS <kbd>Fn</kbd></button><span>or type your memory</span></div>
    {voice && <div className="dictation-guide" role="status"><AudioLines size={22} /><p>Open VoiceOS on your Mac. Keep this field focused, hold your configured Fn shortcut, speak, then release. Review your words before continuing.</p></div>}
  </div>;
}

export function Collections({ kind, onGenerate }: { kind: 'shared' | 'community'; onGenerate: (seed: GenerationSeed) => void }) {
  const collections = kind === 'shared' ? shared : community;
  const [selected, setSelected] = useState<string | null>(null);
  const [angle, setAngle] = useState(0);
  const [adding, setAdding] = useState(false);
  const [story, setStory] = useState('');
  const [upload, setUpload] = useState<{ image: string; name: string } | null>(null);
  const [contributions, setContributions] = useState<Record<string, Perspective[]>>({});
  const [error, setError] = useState('');
  const objectURLs = useRef<string[]>([]);
  const detail = useRef<HTMLHeadingElement>(null);
  const composer = useRef<HTMLFormElement>(null);
  useEffect(() => () => objectURLs.current.forEach(url => URL.revokeObjectURL(url)), []);
  useEffect(() => { if (selected) detail.current?.focus({ preventScroll: true }); }, [selected]);
  useEffect(() => { if (adding) composer.current?.scrollIntoView({ block: 'center', behavior: 'instant' }); }, [adding]);
  const collection = collections.find(item => item.id === selected);
  const photos = collection ? [...collection.photos, ...(contributions[collection.id] ?? [])] : [];
  const photo = photos[angle] ?? photos[0];
  function addPerspective(e: FormEvent) {
    e.preventDefault();
    if (!collection || !upload || !story.trim()) { setError('Add a photo and a few words about your perspective.'); return; }
    const next: Perspective = { id: crypto.randomUUID(), name: 'You', angle: 'Your perspective', image: upload.image, story: story.trim() };
    setContributions(previous => ({ ...previous, [collection.id]: [...(previous[collection.id] ?? []), next] }));
    setAngle(photos.length); setStory(''); setUpload(null); setAdding(false); setError('');
  }
  return <div className="collections-view" data-collection={kind}>
    {!collection ? <>
      <div className="collection-intro"><p>{kind === 'shared' ? 'The moments you made together. The details only they remember.' : 'One place, a thousand ways to remember it.'}</p>
        <span className="demo-label">Demo collections · generated imagery</span></div>
      <div className="collection-grid">{collections.map((item, index) => <button className={'collection-card' + (index === 0 ? ' collection-featured' : '')} key={item.id}
        onClick={() => { setSelected(item.id); setAngle(0); setAdding(false); setError(''); setStory(''); setUpload(null); }}>
        <img src={item.photos[0].image} alt={item.title} />
        <div className="collection-card-shade" /><span className="collection-location"><MapPin size={13} /> Mont Tremblant, Québec</span>
        <div className="collection-card-copy"><div className="avatar-stack" aria-label={item.photos.length + ' demo contributors'}>{item.photos.map(p => <span key={p.id}>{p.name[0]}</span>)}</div>
          <h2>{item.title}</h2><p>{item.subtitle}</p><span className="collection-enter">Explore {item.photos.length} perspectives <ArrowRight size={18} /></span></div>
      </button>)}</div>
      <div className="collection-footnote"><Users size={18} /><p>{kind === 'shared' ? 'Explore a sample trip, add your perspective, and bring the group’s memories together.' : 'Open a memory and switch viewpoints to see how the same place changes from person to person.'} Demo contributions are cleared when you reload or switch projects.</p></div>
    </> : <>
      <div className="collection-detail-head"><button className="text-button" onClick={() => { setSelected(null); setAdding(false); }}><ArrowLeft size={16} /> All {kind === 'shared' ? 'shared' : 'community'} memories</button><span className="demo-label">Demo collection</span></div>
      <div className="collection-title"><div><h2 ref={detail} tabIndex={-1}>{collection.title}</h2><p>Mont Tremblant, Québec · {photos.length} perspectives</p></div>
        <button className="btn" onClick={() => { setAdding(!adding); setError(''); }}><Plus size={17} /> Add your perspective</button></div>
      <div className="perspective-layout"><div className="perspective-photo"><img src={photo.image} alt={photo.angle} /><span>{photo.angle}</span></div>
        <aside className="perspective-panel"><span className="eyebrow">Through their eyes</span><div className="perspective-options" aria-label="Choose a perspective">
          {photos.map((item, index) => <button key={item.id} className={angle === index ? 'selected' : ''} aria-pressed={angle === index} onClick={() => setAngle(index)}>
            <img src={item.image} alt="" /><span><strong>{item.name}</strong><small>{item.angle}</small></span>{angle === index && <Check size={16} />}</button>)}
        </div><blockquote>“{photo.story}”</blockquote><button className="btn primary" onClick={() => onGenerate({ title: collection.title, photos, returnView: kind })}><Sparkles size={16} /> Create together <ArrowRight size={16} /></button></aside>
      </div>
      {adding && <form className="contribution-form" ref={composer} onSubmit={addPerspective}><div className="section-heading"><h3>Your side of the story</h3><button type="button" className="icon-btn" onClick={() => setAdding(false)} aria-label="Close contribution"><X size={18} /></button></div>
        <p className="muted">Add a photo, then tell us what you remember. This demo contribution is cleared when you reload or switch projects.</p>
        <label className="contribution-upload"><ImagePlus size={20} /><span>{upload?.name ?? 'Choose a photo'}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => {
          const file = e.target.files?.[0]; if (!file) return;
          if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20 * 1024 * 1024) { setError('Choose a JPG, PNG or WebP smaller than 20 MB.'); return; }
          const image = URL.createObjectURL(file); objectURLs.current.push(image); setUpload({ image, name: file.name }); setError('');
        }} /></label>
        {upload && <img className="contribution-preview" src={upload.image} alt="Your selected photo" />}
        <VoicePrompt id={kind + '-contribution'} value={story} onChange={setStory} />
        {error && <p className="form-error" role="alert">{error}</p>}
        <button className="btn primary self-start">Add to this memory <ArrowRight size={16} /></button>
      </form>}
    </>}
  </div>;
}

export function MemoryGenerator({ state, event, seed, onUpload, onVoiceSetup, onReturn }: {
  state: Snapshot; event?: Memory; seed: GenerationSeed | null; onUpload: () => void; onVoiceSetup: () => void; onReturn: () => void;
}) {
  const photos: Perspective[] = seed?.photos ?? (event ? sourcesFor(state, event.sourceIds).filter(item => item.mime.startsWith('image/')).map(item => ({
    id: item.id, name: 'You', angle: item.caption, image: sourceURL(state.projectId, item.id, '?variant=thumb'), story: event.story
  })) : []);
  const title = seed?.title ?? event?.title ?? 'Your next memory';
  const [selected, setSelected] = useState(() => photos.map(photo => photo.id));
  const previousPhotos = useRef(photos.map(photo => photo.id));
  const photoIds = photos.map(photo => photo.id).join(',');
  useEffect(() => {
    const nextIds = photoIds ? photoIds.split(',') : [];
    const added = nextIds.filter(id => !previousPhotos.current.includes(id));
    setSelected(previous => [...previous.filter(id => nextIds.includes(id)), ...added]);
    previousPhotos.current = nextIds;
  }, [photoIds]);
  const [prompt, setPrompt] = useState(() => seed ? seed.photos.map(photo => photo.name + ' remembers ' + photo.story).join('\n\n') : '');
  const [phase, setPhase] = useState<'editing' | 'preparing' | 'preview'>('editing');
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');
  const [frame, setFrame] = useState(0);
  const submitted = useRef<{ prompt: string; photos: Perspective[] }>({ prompt: '', photos: [] });
  const previewHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { if (phase === 'preview') previewHeading.current?.focus(); }, [phase]);
  useEffect(() => {
    if (phase !== 'preparing') return;
    let cancelled = false;
    let loaded = false;
    const started = performance.now();
    const images = submitted.current.photos.map(photo => {
      const image = new Image();
      const ready = new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('A photo could not load. Return to the editor and choose another photo.')); });
      image.src = photo.image;
      return { image, ready };
    });
    void Promise.all(images.map(item => item.ready)).then(() => { loaded = true; }).catch(err => {
      if (!cancelled) { setError(err.message); setPhase('editing'); }
    });
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - started;
      setProgress(Math.min(99, elapsed / 100));
      if (elapsed >= 10_000 && loaded) { setProgress(100); setFrame(0); setPhase('preview'); }
    }, 100);
    return () => { cancelled = true; window.clearInterval(timer); images.forEach(({ image }) => { image.onload = null; image.onerror = null; }); };
  }, [phase]);
  function prepare(e: FormEvent) {
    e.preventDefault();
    const chosen = photos.filter(photo => selected.includes(photo.id));
    if (!prompt.trim() || !chosen.length) { setError('Choose at least one photo and describe your memory.'); return; }
    submitted.current = { prompt: prompt.trim(), photos: chosen };
    setError(''); setProgress(0); setPhase('preparing');
  }
  if (phase === 'preview') {
    const photo = submitted.current.photos[frame];
    return <section className="generated-preview"><div className="section-heading"><div><span className="eyebrow">Prepared photo preview · Demo</span><h2 ref={previewHeading} tabIndex={-1}>{title}</h2></div>
      <button className="btn compact" onClick={() => setPhase('editing')}><ArrowLeft size={16} /> Edit prompt</button></div>
      <div className="preview-stage"><img src={photo.image} alt={photo.angle} /><div className="preview-caption"><span>{photo.name} · {photo.angle}</span><p>{submitted.current.prompt}</p></div>
        {submitted.current.photos.length > 1 && <div className="preview-controls"><button className="glass-icon" aria-label="Previous perspective" onClick={() => setFrame((frame + submitted.current.photos.length - 1) % submitted.current.photos.length)}><ChevronLeft /></button>
          <span>{frame + 1} / {submitted.current.photos.length}</span><button className="glass-icon" aria-label="Next perspective" onClick={() => setFrame((frame + 1) % submitted.current.photos.length)}><ChevronRight /></button></div>}
      </div><div className="preview-footer"><p>Photo preview with your remembered details. The prepared immersive world connects here.</p><button className="btn" onClick={onReturn}>Return to {seed ? 'collection' : 'My Memories'} <ArrowRight size={16} /></button></div>
    </section>;
  }
  return <div className="generation-workspace">
    <form className="generation-editor" onSubmit={prepare}>
      <span className="eyebrow">{seed ? 'Create together' : 'From a photo to a place'}</span><h2>{seed ? 'Every perspective belongs.' : 'Bring the moment back.'}</h2>
      <p className="generation-lead">{seed ? 'Bring everyone’s photos and remembered details into one memory.' : 'Choose your photos. Add the details only you remember.'}</p>
      <div className="section-heading"><h3>{seed ? 'Everyone’s photos' : 'Your photos'}</h3>{!seed && <button type="button" className="text-button" disabled={phase === 'preparing'} onClick={onUpload}><Plus size={15} /> Upload photos</button>}</div>
      <div className="generation-photo-grid">{photos.map(photo => <button type="button" key={photo.id} disabled={phase === 'preparing'} aria-pressed={selected.includes(photo.id)} aria-label={'Select ' + photo.angle}
        className={selected.includes(photo.id) ? 'selected' : ''} onClick={() => setSelected(previous => previous.includes(photo.id) ? previous.filter(id => id !== photo.id) : [...previous, photo.id])}>
        <img src={photo.image} alt={photo.angle} /><span>{photo.name}</span>{selected.includes(photo.id) && <Check size={16} />}</button>)}</div>
      {!photos.length && <p className="notice">Upload and confirm photos in your memory to get started.</p>}
      <VoicePrompt value={prompt} onChange={setPrompt} id="generation-memory" disabled={phase === 'preparing'} label="Tell the story behind the photos" />
      <button type="button" className="text-button voice-setup-link" onClick={onVoiceSetup}>Set up VoiceOS <ArrowRight size={13} /></button>
      {error && <p className="form-error" role="alert">{error}</p>}
      {phase === 'preparing' ? <div className="generation-loading" role="status"><div className="section-heading"><strong>{progress < 60 ? 'Gathering your perspectives…' : 'Preparing your memory…'}</strong><button type="button" className="text-button" onClick={() => setPhase('editing')}>Cancel</button></div>
        <progress value={progress} max={100} aria-label="Preparing memory preview" /><small>Opening your preview in a moment</small></div> :
        <button className="btn primary generate-submit" disabled={!photos.length}><Sparkles size={17} /> {seed ? 'Generate together' : 'Generate memory'} <ArrowRight size={17} /></button>}
      <p className="generation-disclosure">Demo · 10-second preparation using the selected photos.</p>
    </form>
    <aside className="generation-cover">{photos.length ? <img src={(photos.find(photo => selected.includes(photo.id)) ?? photos[0]).image} alt={title} /> : <span className="generation-empty"><ImagePlus size={64} /></span>}<div><span className="eyebrow">{seed ? 'A shared memory' : 'Your selected memory'}</span><h2>{title}</h2>{(seed || event?.placeLabel) && <p><MapPin size={14} /> {seed ? 'Mont Tremblant, Québec' : event?.placeLabel}</p>}</div></aside>
  </div>;
}
