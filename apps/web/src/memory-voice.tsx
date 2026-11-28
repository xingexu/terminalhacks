import { useEffect, useRef, useState } from 'react';
import { AudioLines, ArrowRight } from 'lucide-react';
import { api, sourcesFor, type SearchResult, type Snapshot } from './model';

type Recognition = {
  lang: string; start(): void; stop(): void; abort(): void;
  onresult: ((e: { results: { transcript: string }[][] }) => void) | null;
  onerror: (() => void) | null; onend: (() => void) | null;
};

export function MemoryVoice({ state, open }: { state: Snapshot; open: (id: string) => void }) {
  const [query, setQuery] = useState('');
  const [reply, setReply] = useState('');
  const [match, setMatch] = useState('');
  const [listening, listen] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = useRef<Recognition | null>(null);
  const browser = window as Window & { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
  const memory = state.events.find(e => e.id === state.session.eventId) ?? state.events[0];
  useEffect(() => () => { if (active.current) { active.current.onend = active.current.onerror = active.current.onresult = null; active.current.abort(); } }, []);
  async function ask(raw: string) {
    const question = raw.trim();
    if (!question || busy) return;
    setQuery(question); setBusy(true); setMatch(''); setReply('');
    try {
      const named = state.events.find(e => question.toLowerCase().includes(e.title.toLowerCase()));
      let found = named;
      if (!found && /this|current|these|open memory/i.test(question)) found = memory;
      if (!found) {
        const hits = await api<SearchResult[]>('/projects/' + state.projectId + '/search?q=' + encodeURIComponent(question));
        found = state.events.find(e => e.id === hits[0]?.eventId);
      }
      if (!found) { setReply('No matching memory yet. Try a place, memory title, or photo caption.'); return; }
      const photos = sourcesFor(state,found.sourceIds).filter(s => s.mime.startsWith('image/'));
      setReply(found.title + ' · ' + found.placeLabel + '. ' + (photos.length ? 'Photos in this memory: ' + photos.map(s => s.caption).join(', ') + '.' : 'There are no confirmed photos in this memory yet.'));
      setMatch(found.id);
    } catch { setReply('Couldn’t search this project. Please try again.'); }
    finally { setBusy(false); }
  }
  function record() {
    if (listening) { active.current?.stop(); return; }
    if (!Speech) return;
    const recognition = new Speech(); active.current = recognition;
    recognition.lang = navigator.language;
    recognition.onresult = event => { void ask(event.results[0][0].transcript); };
    recognition.onerror = () => { listen(false); setReply('Voice input is unavailable. Type a question below or use VoiceOS dictation.'); };
    recognition.onend = () => listen(false);
    try { recognition.start(); listen(true); setReply(''); } catch { listen(false); setReply('Couldn’t start the microphone. You can type your question.'); }
  }
  return <section className="surface voice-query"><h3>Ask about your photos</h3>
    <form className="search-bar" onSubmit={e => { e.preventDefault(); void ask(query); }}><input aria-label="Memory question" value={query} onChange={e => setQuery(e.target.value)} placeholder="What photos are in this memory?" maxLength={500}/>
      <button className="btn compact" disabled={busy || listening || !query.trim()}>Ask</button></form>
    <div className="button-row">{Speech && <button className="btn compact" disabled={busy} onClick={record}><AudioLines size={16}/>{listening ? 'Stop listening' : 'Use microphone'}</button>}
      <button className="text-button" disabled={busy || listening} onClick={() => void ask('What photos are in this memory?')}>Describe this memory</button></div>
    <div role="status">{listening ? <span className="listening-bars"><i/><i/><i/> Listening…</span> : busy ? 'Searching your memories…' : reply}</div>
    {match && <button className="btn self-start" onClick={() => open(match)}>Open memory <ArrowRight size={16}/></button>}
  </section>;
}
