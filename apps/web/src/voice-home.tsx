import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AudioLines, Link2 } from 'lucide-react';
import { paintVoiceWave } from './voice-wave';
import { api, type View } from './model';
import './voice-surface.css';

type Result = { [index: number]: { transcript: string }; isFinal: boolean };
type Recognizer = {
  start(): void;
  abort(): void;
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onresult: ((event: { resultIndex: number; results: ArrayLike<Result> }) => void) | null;
};

type VoiceProps = {
  home: boolean;
  section: View;
  exampleCommand?: string;
  galleryHost: HTMLElement | null;
  base: string;
  command: (words: string) => Promise<string>;
};

const examples: Partial<Record<View, string>> = {
  explore: 'Create a memory called Sunday morning',
  watch: 'Open the NBA game',
  remember: 'Open Mont-Tremblant',
  create: 'Open Mont-Tremblant'
};

export function VoiceHome({ home, section, exampleCommand, galleryHost, base, command }: VoiceProps) {
  const [mic, setMic] = useState<'off' | 'starting' | 'on'>('off');
  const [needsSetup, setNeedsSetup] = useState(false);
  const [paired, setPaired] = useState(false);
  const [status, say] = useState('');
  const [heard, setHeard] = useState('');
  const [interim, setInterim] = useState('');
  const [working, setWorking] = useState(false);
  const listening = mic === 'on';
  const canvas = useRef<HTMLCanvasElement>(null);
  const recognition = useRef<Recognizer | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const release = useRef<() => void>(() => {});
  const busy = useRef(false);
  const callback = useRef(command);
  callback.current = command;
  const onStage = home && !galleryHost;
  const example = exampleCommand ?? (galleryHost ? 'Close memory' : examples[section] ?? 'Go home');

  useEffect(() => {
    let disposed = false;
    async function syncPairing() {
      if (document.hidden) return;
      try {
        const result = await api<{active: boolean; lastSeen: number | null}>(base + '/pairing');
        if (!disposed) setPaired(result.active && result.lastSeen !== null);
      } catch { if (!disposed) setPaired(false); }
    }
    void syncPairing();
    const interval = window.setInterval(syncPairing, 20000);
    window.addEventListener('focus', syncPairing);
    return () => { disposed = true; clearInterval(interval); window.removeEventListener('focus', syncPairing); };
  }, [base]);
  function endSession() {
    const rec = recognition.current;
    recognition.current = null;
    if (rec) {
      rec.onresult = rec.onerror = rec.onstart = rec.onend = null;
      rec.abort();
    }
    release.current();
  }
  useEffect(() => endSession, []);

  function stop() {
    endSession();
    setMic('off');
    setInterim('');
    say('Microphone off.');
  }

  async function run(words: string) {
    const phrase = words.trim();
    if (!phrase) return;
    setHeard(phrase);
    setInterim('');
    if (/^(?:(?:voice\s?os|please)[,\s]+)?(?:stop listening|cancel listening|microphone off|mute microphone|stop voice session|cancel voice session)[.!?]*$/i.test(phrase)) {
      stop();
      return;
    }
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    say('');
    try {
      say(await callback.current(phrase));
    } catch (error) {
      say((error as Error).message);
    } finally {
      setWorking(false);
      busy.current = false;
    }
  }

  function toggle() {
    if (recognition.current) { stop(); return; }
    const browser = window as Window & { SpeechRecognition?: new() => Recognizer; webkitSpeechRecognition?: new() => Recognizer };
    const Speech = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    if (!Speech) {
      setNeedsSetup(true);
      say('Use your VoiceOS Agent Mode shortcut in this browser.');
      return;
    }
    const rec = new Speech();
    recognition.current = rec;
    rec.lang = navigator.language;
    rec.continuous = true;
    rec.interimResults = true;
    setHeard('');
    say('');
    setMic('starting');
    setNeedsSetup(false);
    rec.onstart = () => {
      setMic('on');
      void navigator.mediaDevices?.getUserMedia({ audio: true }).then(stream => {
        const stopTracks = () => stream.getTracks().forEach(track => track.stop());
        if (recognition.current !== rec) { stopTracks(); return; }
        release.current = stopTracks;
        const ctx = new AudioContext();
        release.current = () => { stopTracks(); void ctx.close(); analyser.current = null; release.current = () => {}; };
        const node = ctx.createAnalyser();
        node.fftSize = 1024;
        node.smoothingTimeConstant = .64;
        ctx.createMediaStreamSource(stream).connect(node);
        analyser.current = node;
      }).catch(() => {});
    };
    rec.onresult = event => {
      let phrase = '';
      let partial = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) phrase += result[0].transcript + ' ';
        else partial += result[0].transcript;
      }
      setInterim(partial);
      if (phrase.trim()) void run(phrase);
    };
    rec.onerror = event => {
      if (event.error === 'no-speech') { say('No speech heard. You can start again.'); return; }
      setNeedsSetup(true);
      say(event.error === 'not-allowed' ? 'Browser microphone access is off. You can use the VoiceOS shortcut.' : 'Voice input stopped. Try again or use the VoiceOS shortcut.');
    };
    rec.onend = () => {
      recognition.current = null;
      release.current();
      setMic('off');
      setInterim('');
    };
    try { rec.start(); }
    catch { endSession(); setMic('off'); setNeedsSetup(true); say('Use your VoiceOS Agent Mode shortcut in this browser.'); }
  }
  useEffect(() => {
    const el = canvas.current;
    if (!onStage || !el) return;
    const ctx = el.getContext('2d');
    if (!ctx) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const samples = new Uint8Array(128);
    let frame = 0, energy = 0;

    function draw(now: number) {
      if (!el || !ctx || document.hidden) return;
      const width = el.clientWidth, height = el.clientHeight;
      const ratio = Math.min(devicePixelRatio, 2);
      if (el.width !== Math.round(width * ratio) || el.height !== Math.round(height * ratio)) {
        el.width = Math.round(width * ratio);
        el.height = Math.round(height * ratio);
      }
      const meter = analyser.current;
      let volume = 0;
      if (meter && !motion.matches) {
        meter.getByteTimeDomainData(samples);
        for (const sample of samples) volume += ((sample - 128) / 128) ** 2;
        volume = Math.min(1, 4 * Math.sqrt(volume / samples.length));
      }
      energy += (volume - energy) * (volume > energy ? .35 : .12);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      ctx.clearRect(0, 0, width, height);
      if (width && height) paintVoiceWave(ctx, width, height, motion.matches ? 0 : now / 2300, energy);
      if (!motion.matches) frame = requestAnimationFrame(draw);
    }
    function restart() {
      cancelAnimationFrame(frame);
      if (motion.matches) energy = 0;
      if (!document.hidden) frame = requestAnimationFrame(draw);
    }
    const resize = new ResizeObserver(restart);
    resize.observe(el);
    document.addEventListener('visibilitychange', restart);
    motion.addEventListener('change', restart);
    restart();
    return () => {
      resize.disconnect();
      document.removeEventListener('visibilitychange', restart);
      motion.removeEventListener('change', restart);
      cancelAnimationFrame(frame);
    };
  }, [onStage]);
  const micLabel = mic === 'off' ? 'Speak to start' : 'Stop listening';
  const voiceState = working ? 'Working…' : mic === 'starting' ? 'Opening microphone…' : listening ? 'Listening' : 'Speak to start';
  const setupAction = <button type="button" className="voice-pair-link" onClick={() => {
    if (recognition.current) stop();
    void command('Connect VoiceOS').catch(error => say((error as Error).message));
  }}><Link2 size={14} aria-hidden="true" />{paired ? 'VoiceOS connected' : 'Connect VoiceOS'}</button>;
  const feedback = <div className="voice-feedback">
    {(interim || heard) && <span className="voice-transcript" dir="auto">“{interim || heard}”</span>}
    <span role="status">{status}</span>
  </div>;
  if (!onStage) {
    const dock = <section className="voice-dock" data-mic={mic} aria-label="Browser dictation">
      <div className="voice-dock-row">
        <button type="button" className="voice-dock-mic" aria-label={micLabel} aria-pressed={mic !== 'off'} onClick={toggle}>
          <AudioLines size={19} aria-hidden="true" /><span>{voiceState}</span>
        </button>
        <span className="voice-example">Say “{example}”</span>
        {(needsSetup || paired) && setupAction}
      </div>
      {feedback}
    </section>;
    return galleryHost ? createPortal(dock, galleryHost) : dock;
  }
  return <section className="voice-home" data-mic={mic} aria-label="Browser dictation">
    <h1>Build a memory</h1>
    <button type="button" className="voice-wave" aria-label={micLabel} aria-pressed={mic !== 'off'} onClick={toggle}><canvas ref={canvas} /></button>
    <button type="button" className="voice-caption" aria-label={micLabel} aria-pressed={mic !== 'off'} onClick={toggle}>
      <AudioLines size={18} aria-hidden="true" />{voiceState}
    </button>
    <span className="voice-byline">Browser dictation · VoiceOS uses your Mac shortcut</span>
    {feedback}
  </section>;
}
