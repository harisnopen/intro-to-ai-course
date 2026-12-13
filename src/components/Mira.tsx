import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { MiraScene, Mood, PropName, Reaction } from './mira-scene';
export type { Mood, PropName, Reaction } from './mira-scene';

// The sponsor's logo, worn by every Mira on the page. Set once the learner is known.
let badge: string | null = null;
const scenes = new Set<MiraScene>();
(window as unknown as { __mira?: Set<MiraScene> }).__mira = scenes;   // lets the poses be tried from the browser's console
export function setMiraBadge(url: string | null) { if (url === badge) return; badge = url; scenes.forEach((s) => void s.setBadge(url)); }

export interface MiraHandle { kick(amount?: number): void; level(v: number): void; hop(): void; setSpeaking(on: boolean): void; mood(m: Mood): void; react(r: Reaction): void; show(p: PropName | null): void }

/** Every Mira on the page does this once: `miraReact('celebrate')` when a task is passed, and so on. */
export function miraReact(r: Reaction) { scenes.forEach((s) => s.react(r)); if ((r === 'celebrate' || r === 'dance') && scenes.size === 0) confetti(); }
/** How every Mira on the page feels until told otherwise. */
export function miraMood(m: Mood) { scenes.forEach((s) => s.setMood(m)); }

/** A short shower of paper over the whole page. Skipped for people who asked for less motion. */
let falling = false;
export function confetti() {
  if (falling || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas'), g = c.getContext('2d');
  if (!g) return;
  falling = true;
  const ratio = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight;
  c.width = w * ratio; c.height = h * ratio; c.setAttribute('aria-hidden', 'true');
  c.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:60';
  document.body.appendChild(c); g.scale(ratio, ratio);
  const colours = ['#3D3AED', '#6EE7B0', '#FFCB6B', '#7A3FE0', '#2F7FD6', '#FF8FA3'];
  const bits = Array.from({ length: Math.min(140, Math.round(w / 7)) }, (_, i) => ({
    x: w / 2 + (Math.random() - 0.5) * w * 0.3, y: h * 0.55, vx: (Math.random() - 0.5) * w * 0.9, vy: -(0.55 + Math.random() * 0.75) * h,
    size: 6 + Math.random() * 7, spin: Math.random() * 6, turn: (Math.random() - 0.5) * 12, colour: colours[i % colours.length], round: i % 4 === 0,
  }));
  const start = performance.now(); let last = start;
  const draw = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000), age = (now - start) / 1000; last = now;
    g.clearRect(0, 0, w, h); g.globalAlpha = Math.max(0, Math.min(1, (2.8 - age) / 0.6));
    for (const b of bits) {
      b.vy += h * 1.5 * dt; b.vx *= 1 - dt * 0.9; b.x += b.vx * dt; b.y += b.vy * dt; b.spin += b.turn * dt;
      g.save(); g.translate(b.x, b.y); g.rotate(b.spin); g.fillStyle = b.colour;
      if (b.round) { g.beginPath(); g.arc(0, 0, b.size / 2, 0, Math.PI * 2); g.fill(); } else g.fillRect(-b.size / 2, -b.size / 4, b.size, b.size / 2 * Math.abs(Math.cos(b.spin * 1.7)) + 1);
      g.restore();
    }
    if (age < 2.8) requestAnimationFrame(draw); else { c.remove(); falling = false; }
  };
  requestAnimationFrame(draw);
}

/**
 * Mira on her stage. Shows a still picture at once, then swaps in the live 3D model.
 * If the device has no WebGL or the model fails to load, the picture stays.
 */
export function MiraStage(props: { handle?: (h: MiraHandle) => void; status?: string; children?: ComponentChildren; class?: string; closeup?: boolean; greet?: Reaction }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let scene: MiraScene | undefined, gone = false;
    import('./mira-scene').then(({ MiraScene }) => {
      if (gone || !host.current || !canvas.current) return;
      try { scene = new MiraScene(host.current, canvas.current, props.closeup, Boolean(props.class?.includes('mini'))); } catch { return; }
      scenes.add(scene); if (badge) void scene.setBadge(badge);
      scene.onParty = confetti;
      scene.ready.then(() => { if (gone) return; setLive(true); if (props.greet) setTimeout(() => { if (!gone) scene!.react(props.greet!); }, 500); }).catch(() => {});
      props.handle?.({ kick: (a) => scene!.kick(a), level: (v) => scene!.level(v), hop: () => scene!.hop(), setSpeaking: (on) => { scene!.speaking = on; if (!on) scene!.level(0); }, mood: (m) => scene!.setMood(m), react: (r) => scene!.react(r), show: (p) => scene!.show(p) });
    }).catch(() => {});
    return () => { gone = true; if (scene) scenes.delete(scene); scene?.dispose(); };
  }, []);

  return (
    <div class={`stage ${props.closeup ? 'closeup' : ''} ${props.class ?? ''}`} ref={host}>
      {props.closeup && <><span class="halo" /><span class="halo small" /></>}
      <img class="poster" src="/mira/mira-bust.webp" alt="Mira, a small indigo felt robot with a glowing visor" style={{ opacity: live ? 0 : 1 }} />
      <canvas ref={canvas} aria-hidden="true" />
      {props.status && <div class="tag" aria-live="polite"><i />{props.status}</div>}
      {props.children}
    </div>
  );
}

/**
 * A small live Mira in the corner of pages that have no stage of their own (tasks, the playground, the certificate),
 * so she can cheer, console and celebrate there too. The learner can send her away for the rest of the visit.
 */
export function MiraBuddy() {
  const [away, setAway] = useState(() => { try { return sessionStorage.getItem('buddy') === 'off'; } catch { return false; } });
  // hidden: her face stays as a small round button in the same corner, and a tap brings her back
  if (away) return (
    <button class="buddy-back" aria-label="Show Mira" title="Show Mira" onClick={() => { try { sessionStorage.removeItem('buddy'); } catch { /* nothing was kept */ } setAway(false); }}>
      <img src="/mira/mira-head.webp" alt="" />
    </button>
  );
  return (
    <div class="buddy">
      <MiraStage closeup class="mini" greet="wave" />
      <button aria-label="Hide Mira" title="Hide Mira" onClick={() => { try { sessionStorage.setItem('buddy', 'off'); } catch { /* she comes back next page */ } setAway(true); }}>×</button>
    </div>
  );
}

export function MiraHead({ size = 48 }: { size?: number }) {
  return <span class="head" style={{ width: size, height: size }}><img src="/mira/mira-head.webp" alt="" /></span>;
}
