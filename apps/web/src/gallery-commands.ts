import type { GalleryCard, GallerySection } from './memory-gallery';
import type { View } from './model';

export function spokenText(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/['’]/g, '').replace(/[^a-z0-9 ]+/g, ' ').trim().replace(/\s+/g, ' ');
}

const destinations: Record<string, View> = {
  home: 'explore', 'my memories': 'remember', 'personal memories': 'remember',
  'shared memories': 'watch', 'friends memories': 'watch', community: 'create', 'community memories': 'create'
};
const positions = ['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
const numbers = ['one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve'];

export function destination(query: string) {
  return Object.hasOwn(destinations,query) ? destinations[query] : undefined;
}

export function memoryIndex(query: string) {
  const term = query.replace(/^(?:the |my )/, '').replace(/\b(?:memory|tile|number)\b/g, '').trim();
  if (/^\d+(?:st|nd|rd|th)?$/.test(term)) return parseInt(term,10)-1;
  const index = positions.indexOf(term);
  return index >= 0 ? index : numbers.indexOf(term);
}

export type LocatedCard = {section: GallerySection; card: GalleryCard};
export function matchingCards(query: string, entries: LocatedCard[], screen: View) {
  const aliases: Record<string,string> = {'nba':'raptors','nba game':'raptors','basketball game':'raptors','basketball':'raptors','nba game night':'raptors','ski trip':'tremblant'};
  const cleaned = spokenText(query).replace(/^the /,'');
  const words=(Object.hasOwn(aliases,cleaned) ? aliases[cleaned] : cleaned).replace(/^the /,'').split(' ').filter(word=>!['the','my','memory','please'].includes(word));
  if (!words.length) return [];
  const matches=entries.map(entry=>{
    const title=spokenText(entry.card.title);
    const exact=title===spokenText(query)||title.replace(/^the /,'')===words.join(' ');
    const score=exact?2:words.every(word=>title.split(' ').includes(word))?1:0;
    return {entry,score};
  }).filter(item=>item.score>0);
  const best=Math.max(...matches.map(item=>item.score));
  const strongest=matches.filter(item=>item.score===best).map(item=>item.entry);
  const local=strongest.filter(item=>item.section===screen);
  return local.length ? local : strongest;
}
