// Language of the interface: English or Greek.
//
// Two ways text gets translated:
//   1. Plain text in the pages is translated as it is drawn: every piece of text and every label
//      (placeholder, aria-label, title, alt) is looked up in the Greek list in shared/el.ts.
//   2. Text with a value inside it goes through t('You got {n} right', { n }).
// Anything without a Greek entry stays in English, so a missing line is visible, never broken.
import { options, type VNode } from 'preact';
import { EL, tr } from './shared/el';
import type { Lang } from './shared/course';

function read(): Lang {
  try {
    const saved = localStorage.getItem('lang');
    if (saved === 'el' || saved === 'en') return saved;
  } catch { /* private browsing: fall through */ }
  return (navigator.language || '').toLowerCase().startsWith('el') ? 'el' : 'en';
}

export const lang: Lang = read();
export const locale = lang === 'el' ? 'el-GR' : undefined;   // for dates; undefined means the browser's own
export const speechLocale = lang === 'el' ? 'el-GR' : navigator.language || 'en-US';

/** Switching reloads the page, so every screen and Mira's voice start again in the new language. */
export function setLang(next: Lang) {
  try { localStorage.setItem('lang', next); } catch { /* not saved; applies until the tab closes */ }
  location.reload();
}

export const t = (text: string, vars?: Record<string, string | number>) => tr(lang, text, vars);

/** Text that was drawn in Greek mode without a Greek entry. Read by the translation check. */
export const missing = new Set<string>();

function look(text: string): string {
  const exact = EL[text];
  if (exact !== undefined) return exact;
  const core = text.trim();
  if (!core) return text;
  const hit = EL[core];
  if (hit === undefined) { if (/[A-Za-z]{2}/.test(core) && missing.size < 400) missing.add(core); return text; }
  return text.replace(core, () => hit);
}

const LABELS = ['placeholder', 'aria-label', 'title', 'alt'];
const each = (child: unknown): unknown => (typeof child === 'string' ? look(child) : Array.isArray(child) ? child.map(each) : child);

if (lang === 'el') {
  document.documentElement.lang = 'el';
  (window as unknown as { __missing: Set<string> }).__missing = missing;
  const before = options.vnode;
  options.vnode = (vnode: VNode) => {
    if (typeof vnode.type === 'string') {
      const props = vnode.props as Record<string, unknown>;
      // user-typed text is never looked up: fields carry it in `value`, not as children
      if (props.children !== undefined && !props['data-keep']) props.children = each(props.children);
      for (const name of LABELS) if (typeof props[name] === 'string') props[name] = look(props[name] as string);
    }
    before?.(vnode);
  };
}
