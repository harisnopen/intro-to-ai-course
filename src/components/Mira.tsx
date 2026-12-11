import { useEffect, useRef, useState } from 'preact/hooks';
import type { ComponentChildren } from 'preact';
import type { MiraScene } from './mira-scene';

export interface MiraHandle { kick(amount?: number): void; level(v: number): void; hop(): void; setSpeaking(on: boolean): void }

/**
 * Mira on her stage. Shows a still picture at once, then swaps in the live 3D model.
 * If the device has no WebGL or the model fails to load, the picture stays.
 */
export function MiraStage(props: { handle?: (h: MiraHandle) => void; status?: string; children?: ComponentChildren; class?: string; closeup?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    let scene: MiraScene | undefined, gone = false;
    import('./mira-scene').then(({ MiraScene }) => {
      if (gone || !host.current || !canvas.current) return;
      try { scene = new MiraScene(host.current, canvas.current, props.closeup); } catch { return; }
      scene.ready.then(() => { if (!gone) setLive(true); }).catch(() => {});
      props.handle?.({ kick: (a) => scene!.kick(a), level: (v) => scene!.level(v), hop: () => scene!.hop(), setSpeaking: (on) => { scene!.speaking = on; if (!on) scene!.level(0); } });
    }).catch(() => {});
    return () => { gone = true; scene?.dispose(); };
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

export function MiraHead({ size = 48 }: { size?: number }) {
  return <span class="head" style={{ width: size, height: size }}><img src="/mira/mira-head.webp" alt="" /></span>;
}
