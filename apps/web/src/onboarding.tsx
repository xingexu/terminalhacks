import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { View } from './model';
import './tour.css';

type Stop = {
  title: string;
  text: string;
  target: string;
  label: string;
  view?: View;
  viewer?: boolean;
  demoOnly?: boolean;
  action?: 'camera' | 'setup';
};

const stops: Stop[] = [
  { title: 'Start with your voice', text: 'Click Speak to start to use the browser microphone. If VoiceOS is already paired, use your Agent Mode shortcut. Try “Create a memory called Sunday morning.”', target: '.voice-caption', label: 'Speak to start', view: 'explore' },
  { title: 'Bring in your photos', text: 'Open Camera roll here or say “Open my camera roll” from Home. Use it to choose photos. If your browser offers folder access, connect a folder once to use its latest three photos. Review the photos before adding them to a memory.', target: '', label: 'Open Camera roll', action: 'camera', view: 'explore' },
  { title: 'Open your library', text: 'Click My Memories to see your own memories. While listening, you can also say “Open My Memories.”', target: 'nav:My Memories', label: 'My Memories' },
  { title: 'Build another memory', text: 'Click the plus tile at the end of the grid. It takes you back to Home, where you can name the memory by voice.', target: '.new-tile', label: 'New memory', view: 'remember' },
  { title: 'Browse with friends', text: 'Click Shared Memories. Each card shows who contributed to that moment.', target: 'nav:Shared Memories', label: 'Shared Memories' },
  { title: 'See the game from another seat', text: 'Click the Raptors memory at the start of the grid. You can also say “Open the NBA game.”', target: '.memory-grid .memory-tile:first-child', label: 'the Raptors memory', view: 'watch', demoOnly: true },
  { title: 'Switch perspectives', text: 'Click another thumbnail below the photo, or say “Next perspective.” To leave the viewer, say “Close memory.”', target: '.gallery-strip button[aria-pressed="false"]', label: 'a perspective thumbnail', view: 'watch', viewer: true, demoOnly: true },
  { title: 'Explore Community', text: 'Click Community to see the public collection. The wedding is the first memory. Say “Open the wedding” to see it from a guest’s seat.', target: 'nav:Community', label: 'Community' },
  { title: 'Connect VoiceOS on your Mac', text: 'Open VoiceOS setup here. Under “Pair this project,” click Create pairing token and copy the three fields into Everwhere’s configuration in VoiceOS. Use your Agent Mode shortcut to ask “What memory is open?”', target: '', label: 'Open VoiceOS setup', action: 'setup', view: 'explore' }
];

interface Props {
  finish: () => void;
  openCamera: () => void;
  openSetup: () => void;
  screen: View;
  navigate: (view: View) => void;
  dismissDialog: () => void;
  dialogKind?: string;
  demo: boolean;
}

function locate(selector: string): HTMLElement | null {
  if (selector.startsWith('nav:')) {
    const name = selector.slice(4);
    return Array.from(document.querySelectorAll<HTMLButtonElement>('.memory-space .menu button')).find(button => button.textContent?.trim() === name) ?? null;
  }
  return document.querySelector<HTMLElement>('.memory-space ' + selector);
}

export function Tutorial({ finish, openCamera, openSetup, screen, navigate, dismissDialog, dialogKind, demo }: Props) {
  const steps = stops.filter(step => !step.demoOnly || demo);
  const [index, setIndex] = useState(0);
  const [showing, setShowing] = useState(false);
  const [tried, setTried] = useState(false);
  const [dockTop, setDockTop] = useState(false);
  const [dialogHost, setDialogHost] = useState<HTMLElement | null>(null);
  const guide = useRef<HTMLElement>(null);
  const step = steps[Math.min(index, steps.length - 1)];
  const last = index >= steps.length - 1;
  const latest = useRef({finish, navigate, dismissDialog});
  latest.current = {finish, navigate, dismissDialog};

  useEffect(() => {
    // Native dialogs are in the browser's top layer. Keep the guide reachable there too.
    const sync = () => setDialogHost(document.querySelector<HTMLElement>('.memory-space dialog[open]'));
    const observer = new MutationObserver(sync);
    observer.observe(document.body, {subtree:true, childList:true, attributes:true, attributeFilter:['open']});
    sync();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (showing) return;
    // Prepare only the screen or read-only viewer needed to demonstrate this step.
    if (!step.viewer && dialogKind) { latest.current.dismissDialog(); return; }
    if (step.view && screen !== step.view) { latest.current.navigate(step.view); return; }
    if (step.viewer && dialogKind !== 'gallery') {
      locate('.memory-grid .memory-tile:first-child')?.click();
    }
  }, [step, screen, dialogKind, showing]);

  useEffect(() => {
    if (!showing) {guide.current?.focus({preventScroll:true});return;}
    if (tried) return;
    let target: HTMLElement | null = null;
    function refreshTarget() {
      const found = locate(step.target);
      if (!found || target === found) return;
      target?.removeAttribute('data-tour-highlight');
      target = found;
      target.setAttribute('data-tour-highlight','true');
      target.scrollIntoView({block:'nearest', inline:'nearest', behavior:'instant'});
      target.focus({preventScroll:true});
      const rect = target.getBoundingClientRect();
      setDockTop(rect.bottom > window.innerHeight * .68);
    }
    function inspectClick(e: MouseEvent) {
      if (target && e.target instanceof Node && target.contains(e.target)) setTried(true);
    }
    const observer = new MutationObserver(refreshTarget);
    observer.observe(document.body, {childList:true,subtree:true});
    document.addEventListener('click', inspectClick, true);
    refreshTarget();
    return () => {observer.disconnect();document.removeEventListener('click',inspectClick,true);target?.removeAttribute('data-tour-highlight');};
  }, [step, showing, tried, dialogHost]);

  useEffect(() => {
    const escape = (event: KeyboardEvent) => {
      if(event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation(); latest.current.finish();
      }
    };
    window.addEventListener('keydown',escape,true);
    return () => window.removeEventListener('keydown',escape,true);
  }, []);

  function move(to: number) { setShowing(false); setTried(false); setIndex(to); }
  function advance() { if(last)finish(); else move(index+1); }

  const panel = <div className={'ever-tour-layer ' + (showing ? 'is-guiding' + (dockTop ? ' is-top':'') : '')}>
    <section ref={guide} tabIndex={-1} className="ever-tour-card" role={showing?'region':'dialog'} aria-modal={showing?undefined:true} aria-labelledby="ever-tour-title" onKeyDown={event=>{
      if(showing || event.key!=='Tab')return;
      const controls=event.currentTarget.querySelectorAll<HTMLButtonElement>('button');
      const first=controls[0], last=controls[controls.length-1];
      if(event.shiftKey && (document.activeElement===first || document.activeElement===guide.current)) {event.preventDefault();last?.focus();}
      else if(!event.shiftKey && document.activeElement===last) {event.preventDefault();first?.focus();}
    }}>
      <header><span>Quick tour · {index + 1} of {steps.length}</span><button className="ever-tour-exit" onClick={finish} aria-label="Close quick tour">×</button></header>
      <h2 id="ever-tour-title" aria-live="polite">{showing && !tried ? 'Click '+step.label : step.title}</h2>
      {!showing && <p>{step.text}</p>}
      <footer>
        {!showing && index>0 && <button onClick={()=>move(index-1)}>Back</button>}
        {showing && !tried && <button onClick={()=>setShowing(false)}>Instructions</button>}
        {!showing && <button className="ever-tour-action" onClick={()=>{ if(step.action){finish(); if(step.action==='camera')openCamera();else openSetup();}else setShowing(true); }}>{step.action ? step.label : 'Show me'}</button>}
        <button className={showing && tried ? 'ever-tour-action' : ''} onClick={advance}>{last?'Finish tour':showing && tried?'Continue tour':'Next'}</button>
      </footer>
    </section>
  </div>;
  return createPortal(panel, dialogHost ?? document.body);
}
