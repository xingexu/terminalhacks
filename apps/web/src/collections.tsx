import { useState } from 'react';
import { AudioLines, Camera, ChevronRight, Layers, Plus } from 'lucide-react';
import { displayDate, sourcesFor, sourceURL, type Memory, type Snapshot } from './model';
import { Timeline, type ViewActions } from './views';

const stories = [
  { title: 'First tracks', place: 'The alpine ridge', image: 'lake', voices: [
    ['From the chairlift', 'Above the trees, the tracks made long white ribbons across the slope.'],
    ['At the trailhead', 'I remember waiting by the blue marker and hearing the skis before I saw anyone.']] },
  { title: 'The last set', place: 'Pacific coast', image: 'ocean', voices: [
    ['From the headland', 'From up high we could see three sets roll in behind the surfers.'],
    ['At the waterline', 'The spray caught the light just before the last wave broke.']] },
  { title: 'The sky after midnight', place: 'Mountain overlook', image: 'stars', voices: [
    ['From the lookout', 'The ridgeline disappeared first. Then the stars filled the whole valley.'],
    ['From the campsite', 'We turned off the lantern and watched one bright streak cross the tent.']] }
];

export function Community({ generate, memory }: { generate: (prompt: string) => void; memory?: Memory }) {
  const [index, pick] = useState(0);
  const [angle, setAngle] = useState(0);
  const story = stories[index];
  return <div className="collection-layout"><div className="collection-list" aria-label="Community stories">
    {stories.map((item, i) => <button key={item.title} aria-pressed={index === i} onClick={() => { pick(i); setAngle(0); }}>
      <img src={'/landing/photos/' + item.image + '.webp'} alt="" /><span><small>{item.place}</small><strong>{item.title}</strong></span><ChevronRight size={16}/></button>)}
  </div><article className="collection-feature"><img className="collection-cover" src={'/landing/photos/' + story.image + '.webp'} alt={story.place} style={{objectPosition: angle ? '65% 75%' : '35% 30%'}}/>
    <div className="collection-body"><small>Illustrated community example</small><h2>{story.title}</h2>
    <div className="tab-set" aria-label="Viewpoints">{story.voices.map(([label], i) => <button key={label} aria-pressed={angle === i} className={angle === i ? 'selected' : ''} onClick={() => setAngle(i)}>{label}</button>)}</div>
    <blockquote>{story.voices[angle][1]}</blockquote>
    {memory && <><p className="muted">Combine both viewpoints in a scene draft for {memory.title}. Choose your own reference photo before generating.</p>
    <button className="btn" onClick={() => generate(story.voices.map(([label, text]) => label + ' — ' + text).join('\n'))}><Layers size={16}/> Draft a scene together</button></>}
    </div></article></div>;
}

export function Shared({ state, actions, generate }: { state: Snapshot; actions: ViewActions; generate: (id: string, prompt: string) => void }) {
  const sampleEvent = state.demo ? state.events[0] : undefined;
  const examples = sampleEvent ? [
    {id:'demo-shore',eventId:sampleEvent.id,contributor:'Mia · sample perspective',text:'From the shore, the reflection looked almost perfectly still.',audioMediaId:undefined},
    {id:'demo-boat',eventId:sampleEvent.id,contributor:'Leo · sample perspective',text:'From the boat, the ripples kept breaking the outline of the peaks.',audioMediaId:undefined}
  ] : [];
  const accounts = [...state.recollections, ...examples];
  const memories = state.events.filter(m => accounts.some(r => r.eventId === m.id));
  const [id, setId] = useState('');
  const event = memories.find(m => m.id === id) ?? memories[0];
  if (!event) return <section className="surface"><h2>Collect another perspective</h2><p>Confirmed recollections from this project appear here with their contributor’s name.</p>
    <button className="btn" onClick={state.events.length ? actions.openRecollection : actions.openMemory}><Plus size={16}/>{state.events.length ? 'Add a recollection' : 'Create a memory'}</button></section>;
  const voices = accounts.filter(r => r.eventId === event.id);
  return <div className="collection-layout"><div className="collection-list">{memories.map(m => <button key={m.id} aria-pressed={event.id === m.id} onClick={() => setId(m.id)}>
    <span><small>{m.placeLabel}</small><strong>{m.title}</strong></span><ChevronRight size={16}/></button>)}</div>
    <article className="surface collection-body"><small>{displayDate(event.startAt)}</small><h2>{event.title}</h2>
    <div className="collection-photos">{sourcesFor(state,event.sourceIds).filter(s => s.mime.startsWith('image/')).map(s => <button key={s.id} onClick={() => actions.openSource(s)}><img src={sourceURL(state.projectId,s.id,'?variant=thumb')} alt={s.caption}/></button>)}</div>
    {voices.map(v => <blockquote key={v.id}>{v.text}<cite>{v.contributor}</cite>{v.audioMediaId && <audio controls src={sourceURL(state.projectId,v.audioMediaId)}/>}</blockquote>)}
    <button className="btn self-start" onClick={() => generate(event.id,voices.map(v => v.contributor + ' — ' + v.text).join('\n'))}><Layers size={16}/> Generate from these perspectives</button>
    </article></div>;
}

export function PersonalTools({ state, event, actions, voice }: { state: Snapshot; event?: Memory; actions: ViewActions; voice: () => void }) {
  return <><div className="memory-tools"><button className="btn primary" onClick={actions.openMemory}><Plus size={16}/>New memory</button>
    <button className="btn" onClick={actions.openCapture}><Camera size={16}/>Upload photos</button>
    <button className="btn" onClick={voice}><AudioLines size={16}/>Open VoiceOS</button>
    {event && <button className="btn" onClick={actions.openGeneration}><Layers size={16}/>Generate scene</button>}</div>
    <Timeline state={state} event={event} actions={actions}/></>;
}
