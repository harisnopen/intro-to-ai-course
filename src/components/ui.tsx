import type { ComponentChildren } from 'preact';
import { MODULES, STEP_NAMES, type Me, type Step } from '../shared/course';
import { go } from '../router';

export const Back = ({ to, label }: { to: string; label: string }) => (
  <a class="round" href={to} aria-label={label} onClick={(e) => { e.preventDefault(); go(to); }}>
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3L5 9l6 6" /></svg>
  </a>
);

export const Link = (p: { to: string; class?: string; children: ComponentChildren }) => (
  <a class={p.class} href={p.to} onClick={(e) => { e.preventDefault(); go(p.to); }}>{p.children}</a>
);

export const Brand = () => <Link to="/" class="brand"><i />Intro to AI</Link>;

export function Sponsor({ me }: { me: Me }) {
  if (!me.sponsor.name) return null;
  return (
    <div class="sponsor">Brought to you by
      {me.sponsor.logoUrl ? <img src={me.sponsor.logoUrl} alt={me.sponsor.name} /> : <b>{me.sponsor.name}</b>}
    </div>
  );
}

/** Header for the steps of a module. */
export function StepTop(p: { me: Me; module: number; step: Step; eyebrow: string; title: string; back: string }) {
  const order = MODULES.find((m) => m.id === p.module)?.steps ?? ['lesson', 'task'];
  return (
    <div class="top">
      <Back to={p.back} label="Back" />
      <div class="titles"><span class="eyebrow">{p.eyebrow}</span><h1>{p.title}</h1></div>
      <div class="steps" style={{ gridTemplateColumns: `repeat(${order.length}, minmax(0, 1fr))`, flexBasis: `${order.length * 100}px` }}>
        {order.map((s) => <span class={s === p.step ? 'on' : p.me.done.includes(`m${p.module}.${s}`) ? 'done' : ''}>{STEP_NAMES[s]}</span>)}
      </div>
    </div>
  );
}
