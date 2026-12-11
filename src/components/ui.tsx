import type { ComponentChildren } from 'preact';
import { MODULES, STEP_NAMES, type CourseId, type Me, type Step } from '../shared/course';
import { lang, setLang } from '../i18n';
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

/** Switches between English and Greek. Each button is written in its own language. */
export const LangSwitch = () => (
  <button class="plain" data-keep lang={lang === 'el' ? 'en' : 'el'} onClick={() => setLang(lang === 'el' ? 'en' : 'el')}>{lang === 'el' ? 'English' : 'Ελληνικά'}</button>
);

/** Header for the steps of a module, in the main course or one of the short extra courses. */
export function StepTop(p: { me: Me; module: number; step: Step; eyebrow: string; title: string; back: string; course?: CourseId }) {
  const order: Step[] = p.course ? ['lesson', 'task'] : MODULES.find((m) => m.id === p.module)?.steps ?? ['lesson', 'task'];
  const item = (s: Step) => (p.course ? `${p.course}.${p.module}.${s}` : `m${p.module}.${s}`);
  return (
    <div class="top">
      <Back to={p.back} label="Back" />
      <div class="titles"><span class="eyebrow">{p.eyebrow}</span><h1>{p.title}</h1></div>
      <div class="steps" style={{ gridTemplateColumns: `repeat(${order.length}, minmax(0, 1fr))`, flexBasis: `${order.length * 100}px` }}>
        {order.map((s) => <span class={s === p.step ? 'on' : p.me.done.includes(item(s)) ? 'done' : ''}>{STEP_NAMES[s]}</span>)}
      </div>
    </div>
  );
}
