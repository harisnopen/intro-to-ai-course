// Speaks one line and reports each word as it is said, so captions and Mira's movement stay in step.
//
// Order of preference:
//   1. A recorded ElevenLabs file listed in /audio/manifest.json (made by `npm run audio`).
//   2. The browser's built-in voice.
//   3. Silence, with captions timed by word count.

interface Clip { src: string; starts?: number[] }   // starts: seconds at which each word begins
let manifest: Promise<Record<string, Clip>> | undefined;
const clips = () => (manifest ??= fetch('/audio/manifest.json')
  .then((r): Promise<Record<string, Clip>> | Record<string, Clip> => (r.ok && (r.headers.get('content-type') ?? '').includes('json') ? r.json() : {}))
  .catch((): Record<string, Clip> => ({})));

export interface Speaking { stop(): void; done: Promise<void> }

export function speak(id: string, text: string, onWord: (index: number) => void): Speaking {
  const words = text.split(' ');
  let stopped = false, timer: ReturnType<typeof setInterval> | undefined, audio: HTMLAudioElement | undefined, finish!: () => void;
  const done = new Promise<void>((ok) => { finish = ok; });
  const end = () => { if (timer) clearInterval(timer); finish(); };

  const silent = (msPerWord = 330, from = 0) => {
    let i = from - 1;
    timer = setInterval(() => { if (stopped) return; if (++i >= words.length) return end(); onWord(i); }, msPerWord);
  };

  const browserVoice = () => {
    if (!('speechSynthesis' in window)) return silent();
    let heard = false;
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = 1.2;
    u.onboundary = (ev) => { heard = true; if (timer) { clearInterval(timer); timer = undefined; } onWord(text.slice(0, ev.charIndex).split(' ').length - 1); };
    u.onend = () => { if (!stopped) onWord(words.length - 1); end(); };
    u.onerror = () => { if (!heard && !stopped && !timer) silent(); else end(); };
    try { speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { return silent(); }
    // Some browsers speak without reporting words and some stay quiet: keep captions moving.
    setTimeout(() => { if (!heard && !stopped && !timer) silent(); }, 800);
  };

  clips().then((all) => {
    if (stopped) return end();
    const clip = all[id];
    if (!clip) return browserVoice();
    audio = new Audio(clip.src);
    let last = -1;
    audio.ontimeupdate = () => {
      const t = audio!.currentTime, d = audio!.duration || 1;
      const i = clip.starts ? clip.starts.filter((s) => s <= t).length - 1 : Math.min(words.length - 1, Math.floor((t / d) * words.length));
      if (i > last) { last = i; onWord(i); }
    };
    audio.onended = () => end();
    audio.onerror = () => browserVoice();
    audio.play().catch(() => browserVoice());
  });

  return {
    done,
    stop() {
      stopped = true;
      if (timer) clearInterval(timer);
      audio?.pause();
      try { window.speechSynthesis?.cancel(); } catch { /* not available */ }
      finish();
    },
  };
}
