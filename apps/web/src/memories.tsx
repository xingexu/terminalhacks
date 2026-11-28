import { useState, type FormEvent } from 'react';
import { ArrowRight, AudioLines, Compass, Image, MapPin, Plus } from 'lucide-react';
import { displayDate, isVisual, sourceURL, sourcesFor, type Memory, type Snapshot } from './model';

export const demoProfileKey = 'everwhere-demo-profile';

export function readDemoProfile(): string {
  try { return localStorage.getItem(demoProfileKey)?.trim().slice(0, 60) ?? ''; }
  catch { return ''; }
}

export function DemoProfile({ onContinue }: { onContinue: (name: string) => void }) {
  const [error, setError] = useState('');
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get('name') ?? '').trim();
    if (!name) { setError('Enter a name to start your demo.'); return; }
    onContinue(name.slice(0, 60));
  };
  return <main className="profile-page">
    <a className="profile-brand" href="/" aria-label="Everwhere home">everwhere</a>
    <div className="profile-layout">
      <div className="profile-intro"><span className="eyebrow">A place for your memories</span>
        <h1>Some places<br />stay with you.</h1>
        <p>Bring a photograph. Tell the story. Find your way back.</p>
        <div className="profile-caption"><Compass size={18} aria-hidden="true" /><span>Your photos. Your places. Your perspective.</span></div>
      </div>
      <form className="profile-form" onSubmit={submit}>
        <span className="eyebrow">Step inside</span><h2>Make yourself at home.</h2>
        <p>What should we call you?</p>
        <label htmlFor="profile-name">Your name</label>
        <input id="profile-name" name="name" autoComplete="given-name" maxLength={60} placeholder="e.g. Tejass…" required aria-describedby={error ? 'profile-error' : 'profile-note'} onChange={() => setError('')} />
        {error && <p id="profile-error" role="alert">{error}</p>}
        <button className="btn primary" type="submit">Continue to My Memories <ArrowRight size={17} aria-hidden="true" /></button>
        <small id="profile-note">This is a demo profile saved in this browser. No account or password is created.</small>
      </form>
    </div>
  </main>;
}

export function MemoryGallery({ state, open, create }: {
  state: Snapshot; open: (memory: Memory) => Promise<void>; create: () => void;
}) {
  const [opening, setOpening] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLocaleLowerCase();
  const memories = state.events.filter(memory => (memory.title + ' ' + memory.placeLabel).toLocaleLowerCase().includes(query));
  return <section className="memory-library" aria-label="My Memories library">
    <div className="memory-library-toolbar"><div><h2>Your photo library</h2><p>Choose a moment and step back into the place.</p></div>
      <label className="memory-search"><span className="sr-only">Search memories</span><input type="search" name="memory-search" autoComplete="off" value={filter} onChange={event => setFilter(event.target.value)} placeholder="Find a place or memory…" /></label>
    </div>
    <div className="memory-grid">
      {!query && <button className="memory-new" onClick={create}><span className="memory-new-icon"><Plus size={24} aria-hidden="true" /></span>
        <strong>New Project</strong><span>Start with a photo. <br />Let your voice take you there.</span><span className="memory-new-link">Add a memory <ArrowRight size={16} aria-hidden="true" /></span>
      </button>}
      {memories.map((memory, index) => {
        const photos = sourcesFor(state, memory.sourceIds).filter(isVisual);
        const cover = photos.find(source => source.mime.startsWith('image/'));
        const walkable = state.worlds.some(world => world.eventId === memory.id && world.approved && world.status !== 'stale' && world.format === 'tour' && world.tour?.liveStreetView && world.sourceIds.every(id => memory.sourceIds.includes(id)));
        return <button key={memory.id} className="memory-card" aria-label={'Open ' + memory.title} disabled={opening !== null}
          onClick={async () => { setOpening(memory.id); try { await open(memory); } finally { setOpening(null); } }}>
          <span className="memory-card-photo">
            {cover ? <img src={sourceURL(state.projectId, cover.id, '?variant=thumb')} alt="" width="640" height="440" loading={index < 2 ? 'eager' : 'lazy'} /> : <span className="memory-no-photo"><Image size={30} aria-hidden="true" /><span>Add your first photo</span></span>}
            {walkable && <span className="memory-card-badge"><Compass size={13} aria-hidden="true" /> Explore the place</span>}
            <span className="memory-card-arrow" aria-hidden="true"><ArrowRight size={20} /></span>
          </span>
          <span className="memory-card-copy"><span className="memory-card-meta">{cover?.provenance === 'imagined' ? 'Imagined sample' : memory.startAt ? displayDate(memory.startAt) : cover?.attribution ? 'Sample memory' : 'Your memory'}<span>{photos.length} {photos.length === 1 ? 'photo' : 'photos'}</span></span>
            <strong>{memory.title}</strong><span className="memory-card-place"><MapPin size={13} aria-hidden="true" />{memory.placeLabel || 'A place to remember'}</span>
            {opening === memory.id && <span role="status">Opening memory…</span>}
          </span>
        </button>;
      })}
    </div>
    {!memories.length && query && <p className="memory-search-empty" role="status">No memories match “{filter}”. Try another place or title.</p>}
    <div className="memory-library-note"><AudioLines size={18} aria-hidden="true" /><p>Try saying to VoiceOS: <q>Take me back to Mont-Tremblant.</q></p></div>
  </section>;
}
