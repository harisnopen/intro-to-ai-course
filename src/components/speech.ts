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
const makeCtx = () => (ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)());

// Safari and phones only let a page make sound from inside a tap. An answer from the AI arrives a moment
// after the tap, so `prime()` is called in the tap itself: it wakes the sound system and one audio player,
// and the answer is then played through that same player.
const SILENCE = 'data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=';
let player: HTMLAudioElement | undefined, playerOwner: (() => void) | undefined;
const sources = new WeakMap<HTMLAudioElement, MediaElementAudioSourceNode>();
export function prime() {
  try { const c = makeCtx(); if (c.state === 'suspended') void c.resume(); } catch { /* no Web Audio */ }
  // the player may still carry the last answer's listeners: remove them, or loading the silent clip could set that answer off again
  try { player ??= new Audio(); if (player.paused) { player.ontimeupdate = player.onended = player.onerror = player.onplaying = null; player.src = SILENCE; void player.play().catch(() => {}); } } catch { /* no audio element */ }
  try { if ('speechSynthesis' in window && !speechSynthesis.speaking) speechSynthesis.speak(new SpeechSynthesisUtterance('')); } catch { /* no built-in voice */ }
}
function meter(audio: HTMLAudioElement, onLevel: (v: number) => void) {
  try {
    const ctx = makeCtx();
    if (ctx.state === 'suspended') void ctx.resume();
    // Sound sent through a sleeping context is never heard. Then play it directly; the mouth follows the words instead.
    if (ctx.state !== 'running' && !sources.has(audio)) return () => {};
    const source = sources.get(audio) ?? ctx.createMediaElementSource(audio), analyser = ctx.createAnalyser();
    sources.set(audio, source);
    try { source.disconnect(); } catch { /* was not connected */ }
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
    return () => { cancelAnimationFrame(raf); onLevel(0); try { source.disconnect(analyser); analyser.disconnect(); } catch { /* already apart */ } if (sources.has(audio)) try { source.connect(ctx.destination); } catch { /* fine */ } };
  } catch { return () => {}; }   // no Web Audio: the voice still plays, the mouth follows words instead
}

export function speak(text: string, opts: SpeakOptions = {}): Speaking {
  const words = text.split(' ');
  const onWord = opts.onWord ?? (() => {});
  let stopped = false, timer: ReturnType<typeof setInterval> | undefined, audio: HTMLAudioElement | undefined;
  let unmeter = () => {}, objectUrl = '', released = false, finished = false, finish!: () => void;
  const done = new Promise<void>((ok) => { finish = ok; });
  let mine: { time: unknown; ended: unknown; error: unknown } | undefined;   // the listeners this line put on its audio player
  const end = () => {
    finished = true;
    if (timer) clearInterval(timer); unmeter(); if (objectUrl) URL.revokeObjectURL(objectUrl);
    // let go of the player, unless a later line has already taken it over
    if (audio && mine && audio.onended === mine.ended) audio.ontimeupdate = audio.onended = audio.onerror = audio.onplaying = null;
    finish();
  };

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
    if (opts.live && player) {            // the player that was woken by the tap
      playerOwner?.(); audio = player; audio.ontimeupdate = audio.onended = audio.onerror = audio.onplaying = null; audio.pause(); audio.src = src;
      const mine = audio; playerOwner = () => { if (audio === mine && !released) { released = true; stopped = true; end(); } };
    } else audio = new Audio(src);
    let last = -1, failed = false;
    // the recording cannot be played: say it with the browser's voice instead. Never both, and never for a line that is over.
    const fallback = () => { if (failed || finished || stopped) return; failed = true; unmeter(); try { audio!.ontimeupdate = audio!.onended = audio!.onerror = audio!.onplaying = null; audio!.pause(); } catch { /* nothing playing */ } browserVoice(); };
    audio.ontimeupdate = () => {
      const t = audio!.currentTime, d = audio!.duration;
      const i = starts ? starts.filter((s) => s <= t).length - 1 : Number.isFinite(d) && d > 0 ? Math.min(words.length - 1, Math.floor((t / d) * words.length)) : -1;
      if (i > last) { last = i; onWord(i); }
    };
    audio.onended = () => { if (finished) return; onWord(words.length - 1); end(); };
    audio.onerror = fallback;
    mine = { time: audio.ontimeupdate, ended: audio.onended, error: audio.onerror };
    // one voice at a time: once her real voice is heard, any browser voice still talking stops
    audio.onplaying = () => { if (!failed) try { window.speechSynthesis?.cancel(); } catch { /* not available */ } };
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
      if (!released) audio?.pause();
      try { window.speechSynthesis?.cancel(); } catch { /* not available */ }
      end();
    },
  };
}
