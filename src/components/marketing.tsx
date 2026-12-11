// Pieces shared by the two pages people see before they have a code: the landing page and the page for companies.
import type { ComponentChildren } from 'preact';
import { lang, setLang } from '../i18n';
import { ReadyBadge } from './Badge';
import { LegalLinks, Link } from './ui';

export const ICONS = {
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5.5 11.5a6.5 6.5 0 0013 0M12 18v3M8.5 21h7',
  play: 'M7 4.5v15l12-7.5z',
  chat: 'M5 4h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H5a2 2 0 01-2-2V6a2 2 0 012-2z',
  hand: 'M4 6h7v7H4zM13 13h7v7h-7zM16.5 4v6M13.5 7h6M4 17.5h7',
  spark: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM18.5 16.5l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z',
  card: 'M3 7a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2zM3 10h18M7 15h4',
  send: 'M4 12l16-8-6 16-3-6.5z',
  chart: 'M4 20V10M10 20V4M16 20v-8M21 20H3',
  down: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14',
  cal: 'M5 6h14v14H5zM5 10h14M9 3.5v4M15 3.5v4',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  tick: 'M5 12.5l4.5 4.5L19 6.5',
} as const;

export const Ic = ({ d, size = 24, width = 1.8 }: { d: keyof typeof ICONS; size?: number; width?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width={width} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d={ICONS[d]} /></svg>
);

/** English / Greek, as two buttons. Each is written in its own language. */
export const LangToggle = () => (
  <div class="langtoggle" role="group" aria-label="Language" data-keep>
    <button type="button" lang="en" aria-pressed={lang === 'en'} aria-label="English" onClick={() => lang !== 'en' && setLang('en')}>EN</button>
    <button type="button" lang="el" aria-pressed={lang === 'el'} aria-label="Ελληνικά" onClick={() => lang !== 'el' && setLang('el')}>ΕΛ</button>
  </div>
);

/** Scrolls to a part of the same page and moves keyboard focus there. */
export function jump(id: string) {
  return (e: Event) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
    const field = el.querySelector<HTMLElement>('input') ?? el;
    if (field === el) el.setAttribute('tabindex', '-1');
    field.focus({ preventScroll: true });
  };
}

export const Head = ({ eyebrow, title, sub }: { eyebrow: string; title: ComponentChildren; sub?: string }) => (
  <div class="lp-head"><span class="eyebrow">{eyebrow}</span><h2>{title}</h2>{sub && <p>{sub}</p>}</div>
);

export const Ticks = ({ items }: { items: string[] }) => (
  <ul class="lp-ticks">{items.map((x) => <li><Ic d="tick" size={18} width={2.2} /><span>{x}</span></li>)}</ul>
);

export const Feature = ({ icon, title, text, children, wide }: { icon: keyof typeof ICONS; title: string; text: string; children?: ComponentChildren; wide?: boolean }) => (
  <div class={`card lp-feature ${wide ? 'wide' : ''}`}>
    <div class="col" style={{ gap: '8px' }}>
      <div class="lp-ftitle"><span class="lp-ico"><Ic d={icon} /></span><h3>{title}</h3></div>
      <p class="muted">{text}</p>
    </div>
    {children}
  </div>
);

export const Faq = ({ items, two }: { items: [string, string][]; two?: boolean }) => (
  <div class={`lp-faq ${two ? 'two' : ''}`}>
    {items.map(([q, a]) => (
      <details>
        <summary><span>{q}</span><svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="2" stroke-linecap="round" /></svg></summary>
        <p>{a}</p>
      </details>
    ))}
  </div>
);

/** A small picture of the certificate, marked as an example. */
export const MiniCert = () => (
  <div class="lp-cert" aria-hidden="true">
    <div class="r"><span class="brand small"><i />Intro to AI</span><span class="lp-tag">Example</span></div>
    <div class="col" style={{ gap: '8px' }}>
      <span class="eyebrow">Certificate of completion</span>
      <b class="name">Your name here</b>
      <span class="muted">Introduction to AI: six modules, with a task in each.</span>
    </div>
    <div class="r end"><div class="col" style={{ gap: '6px' }}><span class="muted small">Made possible by</span><span class="lp-slot">Sponsor logo</span></div><ReadyBadge size={72} /></div>
  </div>
);

export const Footer = ({ company }: { company?: boolean }) => (
  <footer class="lp-foot">
    <Link to="/" class="brand"><i />Intro to AI</Link>
    <div class="row" style={{ gap: '4px 22px', alignItems: 'center' }}>
      {company ? <Link to="/" class="plain">I have a code</Link> : <Link to="/companies" class="plain">For companies</Link>}
      <Link to="/sponsor" class="plain">Sponsor sign-in</Link>
      <LegalLinks />
    </div>
  </footer>
);
