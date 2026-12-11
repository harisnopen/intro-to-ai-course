// Greek. Keys are the English text exactly as it appears in the app; a missing key falls back to English.
// Filled in by parts below so each area can be reviewed on its own.
import { UI } from './el.ui';
import { CONTENT } from './el.content';
import type { Lang } from './course';

export const EL: Record<string, string> = { ...UI, ...CONTENT };

/** Translate a whole string, filling {placeholders}. Used by the Worker and, through `t`, by the app. */
export function tr(lang: Lang, text: string, vars?: Record<string, string | number>): string {
  let out = lang === 'el' ? EL[text] ?? text : text;
  if (vars) for (const k in vars) out = out.split(`{${k}}`).join(String(vars[k]));
  return out;
}
