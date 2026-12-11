// Speaks a line and reports, as it goes, which word is being said and how loud the voice is,
// so captions and Mira's mouth stay in step.
//
// Order of preference:
//   1. A recorded ElevenLabs file listed in /audio/manifest.json (made by `npm run voice`).
//   2. Live ElevenLabs speech from /api/speak (for answers that are not known in advance).
//   3. The browser's built-in voice.
//   4. Silence, with captions timed by word count.

import { lang, speechLocale } from '../i18n';

interface Clip { src: string; starts?: number[] }   // starts: seconds at which each word begins
let manifest: Promise<Record<string, Clip>> | undefined;
const clips = () => (manifest ??= fetch(lang === 'el' ? '/audio/el/manifest.json' : '/audio/manifest.json')
  .then((r): Promise<Record<string, Clip>> | Record<string, Clip> => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : {}))
  .catch((): Record<string, Clip> => ({})));

export interface Speaking { stop(): void; done: Promise<void> }
export interface SpeakOptions {
  /** Id of a recorded clip, e.g. "m3-1". Leave out for text that has no recording. */
  id?: string;
  /** Ask the server for live ElevenLabs speech when there is no recording. Counts against the learner's daily voice allowance. */
  live?: boolean;
  onWord?: (index: number) => void;
  /** Loudness 0..1, called every frame while real audio plays. */
  onLevel?: (level: number) => void;
}

// One audio context for the page; browsers only allow it after a tap or click, which is when we speak.
let ctx: AudioContext | undefined;
function meter(audio: HTMLAudioElement, onLevel: (v: number) => void) {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    const source = ctx.createMediaElementSource(audio), analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser); analyser.connect(ctx.destination);
    const buf = new Uint8Array(analyser.fftSize);
    let raf = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(buf);
      let sum = 0;
      for (const b of buf) { const x = (b - 128) / 128; sum += x * x; }
      onLevel(Math.min(1, Math.sqrt(sum / buf.length) * 4.5));
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => { cancelAnimationFrame(raf); onLevel(0); source.disconnect(); analyser.disconnect(); };
  } catch { return () => {}; }   // no Web Audio: the voice still plays, the mouth follows words instead
}

export function speak(text: string, opts: SpeakOptions = {}): Speaking {
  const words = text.split(' ');
  const onWord = opts.onWord ?? (() => {});
  let stopped = false, timer: ReturnType<typeof setInterval> | undefined, audio: HTMLAudioElement | undefined;
  let unmeter = () => {}, objectUrl = '', finish!: () => void;
  const done = new Promise<void>((ok) => { finish = ok; });
  const end = () => { if (timer) clearInterval(timer); unmeter(); if (objectUrl) URL.revokeObjectURL(objectUrl); finish(); };

  const silent = (msPerWord = 330) => {
    let i = -1;
    timer = setInterval(() => { if (stopped) return; if (++i >= words.length) return end(); onWord(i); }, msPerWord);
  };

  const browserVoice = () => {
    if (stopped) return end();
    if (!('speechSynthesis' in window)) return silent();
    let heard = false;
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = 1.2; u.lang = speechLocale;
    u.onboundary = (ev) => { heard = true; if (timer) { clearInterval(timer); timer = undefined; } onWord(text.slice(0, ev.charIndex).split(' ').length - 1); };
    u.onend = () => { if (!stopped) onWord(words.length - 1); end(); };
    u.onerror = () => { if (!heard && !stopped && !timer) silent(); else end(); };
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { return silent(); }
    // Some browsers speak without reporting words and some stay quiet: keep captions moving.
    setTimeout(() => { if (!heard && !stopped && !timer) silent(); }, 800);
  };

  const playFile = (src: string, starts?: number[]) => {
    if (stopped) return end();
    audio = new Audio(src);
    let last = -1, failed = false;
    const fallback = () => { if (failed) return; failed = true; unmeter(); browserVoice(); };
    audio.ontimeupdate = () => {
      const t = audio!.currentTime, d = audio!.duration;
      const i = starts ? starts.filter((s) => s <= t).length - 1 : Number.isFinite(d) && d > 0 ? Math.min(words.length - 1, Math.floor((t / d) * words.length)) : -1;
      if (i > last) { last = i; onWord(i); }
    };
    audio.onended = () => { onWord(words.length - 1); end(); };
    audio.onerror = fallback;
    if (opts.onLevel) unmeter = meter(audio, opts.onLevel);
    audio.play().catch(fallback);
  };

  (async () => {
    const clip = opts.id ? (await clips())[opts.id] : undefined;
    if (stopped) return end();
    if (clip) return playFile(clip.src, clip.starts);
    if (opts.live) {
      try {
        const res = await fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json', 'x-lang': lang }, body: JSON.stringify({ text }), credentials: 'same-origin' });
        if (res.ok && (res.headers.get('content-type') ?? '').startsWith('audio/')) {
          objectUrl = URL.createObjectURL(await res.blob());
          return playFile(objectUrl);
        }
      } catch { /* fall through to the browser's voice */ }
    }
    browserVoice();
  })();

  return {
    done,
    stop() {
      stopped = true;
      if (timer) clearInterval(timer);
      audio?.pause();
      try { window.speechSynthesis?.cancel(); } catch { /* not available */ }
      end();
    },
  };
}
