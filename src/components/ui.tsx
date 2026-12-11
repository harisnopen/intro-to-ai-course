import type { ComponentChildren } from 'preact';
import { MODULES, STEP_NAMES, type CourseId, type Me, type Step } from '../shared/course';
import { useState } from 'preact/hooks';
import { lang, setLang, t } from '../i18n';
import { go } from '../router';

export const Back = ({ to, label }: { to: string; label: string }) => (
  <a class="round" href={to} aria-label={label} onClick={(e) => { e.preventDefault(); go(to); }}>
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 3L5 9l6 6" /></svg>
  </a>
);

export const Link = (p: { to: string; class?: string; title?: string; children: ComponentChildren }) => (
  <a class={p.class} title={p.title} href={p.to} onClick={(e) => { e.preventDefault(); go(p.to); }}>{p.children}</a>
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

/** The learner's own code with ways to keep it: it is the only way back to their progress. */
export function CodeCard({ code, compact = false }: { code: string; compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const mail = `mailto:?subject=${encodeURIComponent(t('My access code for Intro to AI'))}&body=${encodeURIComponent(`${t('My access code')}: ${code}\n${location.origin}`)}`;
  return (
    <div class={`codecard ${compact ? 'compact' : ''}`}>
      <div class="col" style={{ gap: '4px', flex: '1 1 260px' }}>
        <b>{compact ? 'My access code' : 'Save your access code'}</b>
        {!compact && <span class="muted">It is the only way back to your progress on another device. We cannot look it up for you, because we do not know who you are.</span>}
        <code data-keep>{code}</code>
      </div>
      <div class="row" style={{ gap: '8px' }}>
        <button type="button" class="btn ghost" onClick={() => navigator.clipboard.writeText(code).then(() => setCopied(true), () => {})}>{copied ? 'Copied' : 'Copy'}</button>
        <a class="btn ghost" href={mail}>Email it to myself</a>
      </div>
    </div>
  );
}

/** Links to the privacy policy, terms and cookie notice. */
export const LegalLinks = () => (
  <nav class="legal-links" aria-label="Legal">
    <Link to="/legal/privacy">Privacy</Link><Link to="/legal/terms">Terms</Link><Link to="/legal/cookies">Cookies</Link>
  </nav>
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
