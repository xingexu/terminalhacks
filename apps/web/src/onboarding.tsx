import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, X } from 'lucide-react';
import { AsciiImage } from './ascii';
import type { View } from './model';

export type TourAction = 'capture' | 'memory' | 'voice';

const steps: { kicker: string; title: string; text: string; note?: string; view?: View; target?: string; action?: TourAction; label?: string; link?: { href: string; label: string } }[] = [
  { kicker: 'Welcome', title: 'Keep the moments that stay with you.',
    text: 'Bring your photographs, places and stories together. Browse your memories, then let your voice help you return to a place.',
    note: 'You can close this tour anytime and reopen it with the help button.' },
  { kicker: 'Your library', title: 'Every memory has a place.',
    text: 'My Memories brings your photo collections together. Search by title or place, or open a card to explore. The sample memories let you try the experience first.',
    view: 'explore', target: '.memory-library-toolbar' },
  { kicker: 'VoiceOS', title: 'Let your voice take you there.',
    text: 'Connect the VoiceOS app on your Mac once. Then use Agent Mode to ask Everwhere to select memories, import photos and move around a place.',
    note: 'Keep Everwhere open while using voice commands. Use the shortcut configured in your VoiceOS app.',
    view: 'explore', target: '.menu-voice', action: 'voice', label: 'Open VoiceOS setup',
    link: { href: 'https://www.voiceos.com', label: 'Get VoiceOS' } },
  { kicker: 'New Project', title: 'Start with what you remember.',
    text: 'Give the memory a title and a place, then continue to photos. It stays in this library, with the same VoiceOS connection.',
    view: 'explore', target: '.top-capture', action: 'memory', label: 'Start a new memory' },
  { kicker: 'Your photos', title: 'Bring the photographs with you.',
    text: 'Ask VoiceOS to find photos in your connected local folder and add them to this memory. Confirm the selected files and memory when asked. Capture shows the actual upload and linked-photo result.',
    note: 'You can also choose files or use the camera in Capture. Only the connected folder is available to the local photo import.',
    view: 'explore', target: '.memory-new', action: 'capture', label: 'Open photos and capture' },
  { kicker: 'Return to a place', title: 'Step back into the surroundings.',
    text: 'Open a memory marked Explore the place. Ask VoiceOS to take you to a known stop, such as “Le Shack entrance,” then walk forward, turn or stop.',
    note: 'Street View shows available photographs of the place. It is not a reconstruction of the moment in your photo.',
    view: 'explore', target: '.memory-card-photo' },
  { kicker: 'Remember', title: 'Keep the story, too.',
    text: 'Add a recollection in your own words or with VoiceOS. Review it before saving, so the memory stays yours.',
    view: 'remember', target: '.menu button:nth-child(2)' },
  { kicker: 'Watch and Create', title: 'Make something from your memories.',
    text: 'Watch holds your films. Create brings your photos into an album and journal. Both use the memory you selected.',
    view: 'create', target: '.menu button:nth-child(4)' },
  { kicker: 'Ready', title: 'Where would you like to go?',
    text: 'Choose a memory, or say to VoiceOS: “Take me back to Mont-Tremblant.” You can always return here with Explore.',
    view: 'explore', target: '.memory-library-note' }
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
  // Re-entering Explore also returns from an open memory to the gallery targets.
  useEffect(() => { if (ready && current.view) go(current.view); }, [step, ready]);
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
      const target = document.querySelector<HTMLElement>(current.target!);
      target?.scrollIntoView({ block: 'center', behavior: 'instant' });
      if (target && panel.current && window.innerWidth <= 600 && !target.closest('.menubar')) {
        // Keep the highlighted control above the bottom-docked mobile card.
        const available = window.innerHeight - panel.current.offsetHeight - 44;
        const top = Math.max(16, (available - target.offsetHeight) / 2);
        window.scrollBy({ top: target.getBoundingClientRect().top - top, behavior: 'instant' });
      }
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
  return <div className={'tour-backdrop' + (leaving ? ' is-leaving' : '') + (docked ? ' is-docked' + side : '')} hidden={paused}>
    {docked && spot && <div className="tour-spot" aria-hidden="true" style={{ top: spot.top - 8, left: spot.left - 8, width: spot.width + 16, height: spot.height + 16 }} />}
    <section ref={panel} className="tour" role="dialog" aria-modal={!docked} aria-labelledby="tour-title" aria-describedby="tour-description">
      <div className="tour-head"><span className="tour-badge">Quick tour</span>
        <span className="tutorial-count" aria-label={`Step ${step + 1} of ${steps.length}`}>[{steps.map((item, index) => index <= step ? '#' : '.').join('')}] {step + 1}/{steps.length}</span>
        <button className="icon-btn" onClick={leave} aria-label="Close tutorial"><X size={18} /></button></div>
      {step === 0 && <div className="tutorial-image"><AsciiImage src="/landing/photos/lake.webp" /><img src="/landing/photos/lake.webp" alt="" /></div>}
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
