import { Plus } from 'lucide-react';
import { useRef, useState } from 'react';
import { displayDate, sourceURL, type Snapshot } from './model';

export type GallerySection = 'remember' | 'watch' | 'create';
type GalleryPicture = {
  image: string;
  caption: string;
  credit?: { url: string; name: string };
};
export type GalleryCard = { title: string; image: string; detail: string; story?: string; pictures?: GalleryPicture[] };
const file = (name: string) => '/landing/gallery/' + name + '.jpg';
const landscape = (name: string) => '/landing/photos/' + name + '.webp';
const documentaryPhotos = new Set(["pov-camera", "pov-friends", "pov-crowd", "pov-hacking", "pov-eggs", "pov-noodles", "pov-snow", "wedding-dance", "event-potluck", "event-short-run", "event-cafe-repair", "event-maker", "event-jam", "event-market", "event-vegetables", "event-grill", "event-game-jam", "event-street-band", "event-boardgames", "event-bookshop"]);
export const montTremblant: GalleryCard = {
  title: 'Our ski trip to Mont-Tremblant', image: file('tremblant-slope'), detail: '', story: 'We kept pointing out our last run on the ride back up.',
  pictures: [
    { image: file('tremblant-slope'), caption: 'The south face' },
    { image: file('tremblant-gondola'), caption: 'Above the village on the Cabriolet' },
    { image: file('tremblant-autumn'), caption: 'Back for the fall colours' }
  ]
};
const nbaGame: GalleryCard = {
  title: 'Watching the Raptors with Jack', image: file('nba-upper-bowl'), detail: 'Jack · Jazz · Krish', story: 'Jack sent me his view from behind the basket at halftime.',
  pictures: [
    { image: file('nba-upper-bowl'), caption: 'From the upper bowl', credit: {url:'https://commons.wikimedia.org/wiki/File:Bucks_vs_Raptors_-_January_27th,_2006_(93455741).jpg', name:'Jeramey Jannene'} },
    { image: file('nba-behind-the-basket'), caption: 'Behind the basket', credit: {url:'https://commons.wikimedia.org/wiki/File:Bucks_vs_Raptors_-_January_27th,_2006_(93455397).jpg', name:'Jeramey Jannene'} },
    { image: file('nba-sideline'), caption: 'At the sideline', credit: {url:'https://commons.wikimedia.org/wiki/File:Bucks_vs_Raptors_-_January_27th,_2006_(93454392).jpg', name:'Jeramey Jannene'} }
  ]
};
const wedding: GalleryCard = {
  title: 'At Maya and Leo’s wedding', image: file('wedding-dance'), detail: 'The first dance', story: 'We could barely hear the music over everyone cheering for them.',
  pictures: [{ image: file('wedding-dance'), caption: 'The first dance from our table' }]
};
const personalSamples: GalleryCard[] = [
  { title: 'My first week at work', image: file('pov-desk'), detail: 'Nov 21', story: "I saved a photo of the screen the first time my code went live." },
  { title: 'Flying home for reading week', image: file('pov-boarding'), detail: 'Nov 17', story: "I had the window seat and watched for our neighbourhood on the way down." },
  { title: 'Breakfast at my usual diner', image: file('pov-eggs'), detail: 'Nov 15', story: "I always order the same thing when I get this table." },
  { title: 'Filling the last page of my notebook', image: file('pov-camera'), detail: 'Nov 14', story: "I took a picture of this page so I could read it on the way home." },
  { title: 'Hiking behind my friends', image: file('pov-climb'), detail: 'Oct 19', story: "I was a few steps behind when everyone stopped to check the trail." },
  { title: 'Getting our printer working', image: file('pov-hacking'), detail: 'Oct 10', story: "I took this when the little screen finally lit up." },
  { title: 'Waking up to snow at the cabin', image: file('pov-snow'), detail: 'Aug 12', story: "I took this on our last morning before we packed the car." },
  { title: 'Making pasta on Sunday', image: file('pasta'), detail: 'Jul 20', story: "There was enough left in the pan for one more bowl." },
  { title: 'Picking a book after class', image: file('event-bookshop'), detail: 'Jun 14', story: "I was meant to pick one book and ended up staying an hour." },
  { title: 'Waiting for my train', image: file('rail'), detail: 'May 11', story: "I stayed on the platform to watch it pull in." }
];
const sharedSamples: GalleryCard[] = [
  { title: 'Pulling an all-nighter at the hackathon', image: file('pov-hands'), detail: 'Krish · Tejass', story: "Our whole team ended up around the same laptop that night." },
  { title: 'Getting ramen after our demo', image: file('pov-noodles'), detail: 'Jack · Diana', story: "We were still talking about the demo when the bowls arrived." },
  { title: 'Playing Catan with Serena', image: file('pov-friends'), detail: 'Serena', story: "I kept asking Serena if she would trade me a brick." },
  { title: 'Practising our pitch with Krish', image: file('pov-build'), detail: 'Zinger · Krish', story: "Krish ran through the slides one last time while I timed him." },
  { title: 'Finding Jazz at the picnic', image: file('pov-crowd'), detail: 'Jazz · Diana', story: "I spotted Jazz through the crowd and walked over with my plate." },
  { title: 'Skating after school with Jack', image: file('pov-skate'), detail: 'Jack', story: "Jack handed me his phone so I could catch the next attempt." },
  { title: 'Seeing our favourite band live', image: file('concert'), detail: 'Jazz', story: "We squeezed in near the back just as our song started." },
  { title: "Grilling in Jack’s backyard", image: file('event-grill'), detail: 'Jack · Krish', story: "Jack made me watch the corn while he went looking for the tongs." },
  { title: "Having everyone over for a potluck", image: file('event-potluck'), detail: 'Diana', story: "We went around the table asking who had made each dish." },
  { title: "Going to the game jam with Krish", image: file('event-game-jam'), detail: 'Krish', story: "I took this while we were trying to explain the rules to each other." },
  { title: "Waiting for my turn at games night", image: file('event-boardgames'), detail: 'Serena · Tejass', story: "I hung around the end of the table until someone offered me a seat." },
  { title: 'Checking the beehives with Tejass', image: file('bees'), detail: 'Tejass', story: "I stayed a few steps back while Tejass lifted the lid." },
  { title: 'Taking Jack’s van on a road trip', image: file('snapshot-183'), detail: 'Jack · Krish', story: "We piled our bags in the back before anyone chose a seat." },
  { title: 'Walking through the night market', image: file('snapshot-195'), detail: 'Jazz', story: "Jazz wanted to walk that row again before the stalls closed." },
  { title: 'Picking grapes with Serena', image: file('snapshot-75'), detail: 'Diana · Serena', story: "Serena spotted a bunch we had both walked straight past." },
  { title: 'Seeing the classic cars with Zinger', image: file('snapshot-133'), detail: 'Zinger', story: "We argued about which one we would take home." },
  { title: 'Looking at boats with Jack', image: file('snapshot-211'), detail: 'Jack', story: "Jack tried to guess where each boat had come from." },
  { title: 'Climbing the ridge with Jack', image: file('snapshot-177'), detail: 'Tejass · Jack', story: "Jack waited where the path turned so I could catch up." },
  { title: 'Stopping to see the cows', image: file('snapshot-169'), detail: 'Zinger · Serena', story: "We pulled over because Serena wanted a closer look." },
];
const community: GalleryCard[] = [wedding,
  { title: "Going to our first networking event", image: file('pov-talk'), detail: '', story: "I met the people from my row during the break." },
  { title: "Giving my first lightning talk", image: file('pov-panel'), detail: '', story: "This was what I could see just before I started speaking." },
  { title: "Meeting everyone at the alumni dinner", image: file('pov-meeting'), detail: '', story: "We traded stories across the table until dessert came out." },
  { title: "Meeting the team at orientation", image: file('pov-room'), detail: '', story: "Someone made room for my laptop at the end of the table." },
  { title: "Cheering at the Saturday park run", image: file('event-short-run'), detail: '', story: "We found a place by the trees to cheer on the last few runners." },
  { title: "Fixing things at the repair café", image: file('event-cafe-repair'), detail: '', story: "I brought in a broken lamp and sat with the volunteers while they took it apart." },
  { title: "Going to our first maker meetup", image: file('event-maker'), detail: '', story: "We crowded around the table to see what everyone had built." },
  { title: "Watching the game jam demos", image: file('event-jam'), detail: '', story: "I grabbed a chair near the back just as the demos started." },
  { title: "Walking around the street fair", image: file('event-market'), detail: '', story: "We meant to go straight through and ended up stopping at every stall." },
  { title: "Helping in the community garden", image: file('event-vegetables'), detail: '', story: "I walked over after work to see what was ready to pick." },
  { title: "Having lunch at the neighbourhood festival", image: file('event-street-band'), detail: '', story: "We found two empty seats in the middle of the crowd." },
  { title: "Visiting the square after dark", image: file('square'), detail: '', story: "The square was still busy when we came out after dinner." },
  { title: "Looking at our film prints", image: file('snapshot-119'), detail: '', story: "We passed the prints around to see how each roll turned out." },
  { title: "Checking out the boats at the harbour", image: file('snapshot-164'), detail: '', story: "We followed the water until we got back to the bridge." },
  { title: "Walking around after the concert", image: file('street'), detail: '', story: "We took the long way back because the street was still lit up." }
];

export function galleryCards(section: GallerySection, state: Snapshot): GalleryCard[] {
  if (section === 'create') return community;
  const memories = state.events.filter(e => !state.demo || !['e-lake','e-cabin','e-trail'].includes(e.id));
  const originals = memories.map(e => {
    const pictures = state.media.filter(s => e.sourceIds.includes(s.id) && s.mime.startsWith('image/')).map(s=>({image:sourceURL(state.projectId,s.id),caption:s.caption}));
    return {title:e.title, story:e.story?.trim(), detail:e.startAt ? displayDate(e.startAt,true) : '', image:pictures[0]?.image || landscape('stars'),pictures};
  });
  const shared = originals.flatMap((card,i) => {
    const memory = memories[i];
    const names = [...new Set(state.recollections.filter(r=>r.eventId === memory.id).map(r=>r.contributor))];
    return names.length ? [{...card,detail:names.join(' · ')}] : [];
  });
  if (section === 'remember') {
    if (!state.demo) return originals;
    return [montTremblant, ...originals, ...personalSamples.slice(0,Math.max(0,10-originals.length))];
  }
  return state.demo ? [nbaGame, ...shared, ...sharedSamples] : shared;
}

export function MemoryGallery({section,state,open,add}: {section:GallerySection;state:Snapshot;open:(card:GalleryCard)=>void;add:()=>void}) {
  const cards = galleryCards(section, state);
  return <section className="memory-gallery"><h1>{{remember:'My Memories',watch:'Shared Memories',create:'Community'}[section]}</h1>
    {section === 'watch' && !cards.length && <p className="gallery-empty">Memories with contributions will appear here.</p>}
    <div className="memory-grid">{cards.map((card,i) => {
      const body = <><img src={card.image} alt="" loading={i < 6 ? 'eager' : 'lazy'}/><span className="tile-caption">{section !== 'create' && card.detail && <small>{card.detail}</small>}<strong>{card.title}</strong>{card.story && <span className="tile-story">{card.story}</span>}</span></>;
      return <button className="memory-tile" key={i} onClick={()=>open(card)}>{body}</button>;
    })}
    {section === 'remember' && <button className="memory-tile new-tile" onClick={add} aria-label="Build a new memory"><Plus size={32}/><span>New memory</span></button>}</div></section>;
}

function ArenaView({picture}: {picture: GalleryPicture}) {
  const [position, setPosition] = useState(50);
  const drag = useRef<{x:number;position:number}|null>(null);
  const setPan = (value:number) => setPosition(Math.max(0, Math.min(100,value)));
  return <div className="game-stands" role="slider" tabIndex={0} aria-label="Pan the arena photograph" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(position)}
    onKeyDown={e=>{
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault();setPan(position+(e.key === 'ArrowLeft'?-10:10));
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();setPan(e.key === 'Home'?0:100);
      }
    }}
    onPointerDown={e=>{drag.current={x:e.clientX,position};e.currentTarget.setPointerCapture(e.pointerId);}}
    onPointerMove={e=>{if(drag.current)setPan(drag.current.position-100*(e.clientX-drag.current.x)/Math.max(1,e.currentTarget.clientWidth*.35));}}
    onLostPointerCapture={()=>{drag.current=null;}}
    style={{height:'clamp(170px,40svh,410px)',overflow:'hidden',borderRadius:10,touchAction:'pan-y',cursor:'ew-resize',background:'#111'}}>
    <img src={picture.image} alt={picture.caption} draggable={false} style={{width:'135%',maxWidth:'none',height:'100%',display:'block',objectFit:'cover',transform:'translateX('+(-position*.35/1.35)+'%)',userSelect:'none'}}/>
  </div>;
}

export function GalleryDetail({card,index:controlledIndex,onIndexChange}: {card:GalleryCard;index?:number;onIndexChange?:(index:number)=>void}) {
  const [localIndex,setLocalIndex]=useState(0);
  const pictures=card.pictures?.length ? card.pictures : [{image:card.image,caption:card.detail}];
  const index=Math.max(0,Math.min(controlledIndex ?? localIndex,pictures.length-1));
  const picture: GalleryPicture = pictures[index];
  const photoKey = picture.image.split('/').at(-1)?.replace(/\.jpg$/, '') ?? '';
  const selectPicture = (next:number) => {setLocalIndex(next);onIndexChange?.(next);};
  return <div className="gallery-detail">
    {card === nbaGame ? <ArenaView key={index} picture={picture}/> : <img src={picture.image} alt={picture.caption || card.title}/>}
    {card.story && <p className="detail-story">{card.story}</p>}
    <p className="pov-caption" aria-live="polite">{picture.caption}</p>
    {pictures.length > 1 && <div className="gallery-strip" role="group" aria-label="Perspectives">{pictures.map((p,i)=><button key={p.image} aria-label={p.caption} title={p.caption} aria-pressed={index===i} onClick={()=>selectPicture(i)}><img src={p.image} alt=""/></button>)}</div>}
    {card === nbaGame && <small>Photo preview · Drag to look around</small>}
    {documentaryPhotos.has(photoKey) && <small><a href={'/landing/gallery/photo-credits.html#'+photoKey} target="_blank" rel="noreferrer">Photographer and licence</a></small>}
    {picture.credit && <small><a href={picture.credit.url} target="_blank" rel="noreferrer">Photo by {picture.credit.name}</a><a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a></small>}
    {card === montTremblant && <small><a href={'https://commons.wikimedia.org/wiki/File:'+['Mont-Tremblant_ski_hill_South_Face.jpg','Mont-Tremblant_Resort_village_from_the_Cabriolet_gondola.jpg','Fall_Colors_of_Mont_Tremblant.jpg'][index]} target="_blank" rel="noreferrer">Photo credits · Wikimedia Commons</a></small>}
  </div>;
}
