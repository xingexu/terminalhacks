import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, X } from 'lucide-react';
import { AsciiImage } from './ascii';
import type { View } from './model';

export type TourAction = 'capture' | 'voice';

// Follow the same photo, voice, personal, shared and community flow as the workspace.
const steps: { kicker: string; title: string; text: string; note?: string; view?: View; target?: string; action?: TourAction; label?: string; link?: { href: string; label: string } }[] = [
  { kicker: 'Welcome to Everwhere', title: 'Keep the moments that stay with you.',
    text: 'Revisit your own memories, discover your friends’ perspectives, and bring a moment back with photos and a few remembered details.',
    note: 'You can skip this tour and reopen it anytime with the help button in the menu bar.' },
  { kicker: 'My Memories', title: 'Your moments, all in one place.',
    text: 'Choose a moment from the timeline. Open its photos, read the story, or revisit the skiing memory from Mont Tremblant. Hover over the ASCII picture to reveal the photograph.',
    note: 'Albums, Stories and Films keep everything you create within My Memories.',
    view: 'explore', target: '.hero' },
  { kicker: 'Upload photos', title: 'Start with three photos.',
    text: 'Choose three photos from your library, upload them for review, then confirm which memory each photo belongs to. You can create a memory from the review inbox.',
    note: 'Close Upload memories to continue. Any number of photos works when you make your own memory.',
    view: 'explore', target: '.top-capture', action: 'capture', label: 'Upload photos' },
  { kicker: 'Optional · VoiceOS', title: 'Tell it in your own voice.',
    text: 'Type your memories, or use VoiceOS on Mac. Open VoiceOS from Applications, focus a text field here and hold Fn to dictate. Review the words before continuing.',
    note: 'Pair Apps → Custom → Everwhere to use commands such as “Open Shared Memories” or “Open Generate.”',
    view: 'generate', target: '.generation-workspace .memory-prompt', action: 'voice', label: 'Set up VoiceOS',
    link: { href: 'https://www.voiceos.com', label: 'Get VoiceOS' } },
  { kicker: 'Shared Memories', title: 'You were there together.',
    text: 'Open the Tremblant weekend and switch between your friends’ perspectives. Add a photo and your own recollection, then choose Create together to combine the group’s photos.',
    note: 'These collections use fictional contributors. Demo additions are cleared when you reload or switch projects.',
    view: 'shared', target: '.menu button:nth-child(2)' },
  { kicker: 'Community Memories', title: 'See the same place differently.',
    text: 'Explore sample memories from the mountain, village and gondola. Open a collection, choose a contributor, and discover the details they remembered.',
    view: 'community', target: '.menu button:nth-child(3)' },
  { kicker: 'Generate', title: 'Photos plus the details you remember.',
    text: 'Select your photos, dictate or type a prompt, then choose Generate memory. After ten seconds, a prepared photo preview opens with your words.',
    note: 'This demo previews your selected photos. The prepared immersive-world integration connects here.',
    view: 'generate', target: '.menu button:nth-child(4)' },
  { kicker: 'Make it yours', title: 'Start with a moment worth keeping.',
    text: 'You’re ready. Add your photos, revisit a memory, or explore a different perspective. Use the project picker to start a private collection.',
    note: 'The Everwhere logo takes you back to the landing page. This tour is always available from the help button.',
    view: 'explore' }
];

export function Tour({ step, setStep, close, view, paused, ready, go, run }: {
  step: number; setStep: (step: number) => void; close: () => void; view: View; paused: boolean; ready: boolean;
  go: (view: View) => void; run: (action: TourAction) => void;
}) {
  const current = steps[step];
  const last = step === steps.length - 1;
  const [leaving, setLeaving] = useState(false);
  const panel = useRef<HTMLElement>(null);
  const closeTimer = useRef(0);
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      window.clearTimeout(closeTimer.current);
      if (opener?.isConnected) opener.focus({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    if (!paused) panel.current?.querySelector<HTMLElement>('#tour-title')?.focus({ preventScroll: true });
  }, [step, paused]);
  useEffect(() => { if (ready && current.view && current.view !== view) go(current.view); }, [step, ready]);
  // Steps that describe something on the page step aside and light it up, so the real thing can be seen and used.
  const [spot, setSpot] = useState<{ top: number; left: number; width: number; height: number } | null>(null);
  useEffect(() => {
    setSpot(null);
    if (paused || !current.target) return;
    let element: HTMLElement | null = null;
    let tries = 0;
    let timer = 0;
    const measure = () => {
      window.clearTimeout(timer);
      if (!element?.isConnected) element = document.querySelector<HTMLElement>(current.target!);
      if (!element) { if (tries++ < 15) timer = window.setTimeout(measure, 150); return; }
      const box = element.getBoundingClientRect();
      setSpot(old => old && old.top === box.top && old.left === box.left && old.width === box.width && old.height === box.height ? old :
        { top: box.top, left: box.left, width: box.width, height: box.height });
      timer = window.setTimeout(measure, 200);
    };
    const start = window.setTimeout(() => {
      document.querySelector<HTMLElement>(current.target!)?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      measure();
    }, 120);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => { window.clearTimeout(start); window.clearTimeout(timer); window.removeEventListener('scroll', measure); window.removeEventListener('resize', measure); };
  }, [step, view, paused]);
  const docked = !!current.target;
  const side = spot && spot.left + spot.width / 2 > window.innerWidth / 2 ? ' dock-left' : '';
  // Fade out before unmounting.
  const leave = () => {
    if (closeTimer.current) return;
    setLeaving(true);
    closeTimer.current = window.setTimeout(close, 220);
  };
  useEffect(() => {
    if (paused || leaving) return;
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); leave(); }
      if (event.key === 'Tab' && !docked) {
        const buttons = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href]') ?? []);
        const first = buttons[0];
        const end = buttons.at(-1);
        if (!buttons.includes(document.activeElement as HTMLElement) || document.activeElement === (event.shiftKey ? first : end)) {
          event.preventDefault();
          (event.shiftKey ? end : first)?.focus();
        }
      }
      if (!panel.current?.contains(event.target as Node)) return;
      if (event.key === 'ArrowRight' && !last) { event.preventDefault(); setStep(step + 1); }
      if (event.key === 'ArrowLeft' && step > 0) { event.preventDefault(); setStep(step - 1); }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [step, paused, last, docked, leaving]);
  return <div className={'tour-backdrop' + (leaving ? ' is-leaving' : '') + (docked ? ' is-docked' + side : '') + (current.target === '.timeline' ? ' dock-top' : '')} hidden={paused}>
    {docked && spot && <div className="tour-spot" aria-hidden="true" style={{ top: spot.top - 8, left: spot.left - 8, width: spot.width + 16, height: spot.height + 16 }} />}
    <section ref={panel} className="tour" role="dialog" aria-modal={!docked} aria-labelledby="tour-title" aria-describedby="tour-description">
      <div className="tour-head"><span className="tour-badge">Quick tour</span>
        <span className="tutorial-count" aria-label={`Step ${step + 1} of ${steps.length}`}>[{steps.map((item, index) => index <= step ? '#' : '.').join('')}] {step + 1}/{steps.length}</span>
        <button className="icon-btn" onClick={leave} aria-label="Close tutorial"><X size={18} /></button></div>
      {step === 0 && <div className="tutorial-image"><AsciiImage src="/media/tremblant-village.webp" /><img src="/media/tremblant-village.webp" alt="" /></div>}
      <div className="tour-body" key={step} aria-live="polite">
        <p className="eyebrow">{current.kicker}</p>
        <h3 id="tour-title" tabIndex={-1}>{current.title}</h3>
        <p id="tour-description">{current.text}</p>
        {current.note && <p className="tour-note">{current.note}</p>}
        {(current.action || current.link) && <div className="tour-do">
          {current.action && <button className="btn primary" onClick={() => run(current.action!)}>{current.label} <ArrowRight size={16} /></button>}
          {current.link && <a className="btn" href={current.link.href} target="_blank" rel="noreferrer">{current.link.label} <ExternalLink size={16} /></a>}
        </div>}
      </div>
      <div className="tour-actions">
        {step === 0 ? <button className="text-button" onClick={leave}>Skip tutorial</button> :
          <button className="text-button" onClick={() => setStep(step - 1)}><ArrowLeft size={15} /> Back</button>}
        <button className={'btn' + (current.action || current.link ? '' : ' primary')} onClick={() => last ? leave() : setStep(step + 1)}>{last ? 'Start exploring' : step === 0 ? 'Show me around' : 'Next'} <ArrowRight size={16} /></button>
      </div>
    </section>
  </div>;
}
