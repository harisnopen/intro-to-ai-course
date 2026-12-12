// Small pieces shared by the admin screens.
import type { ComponentChildren } from 'preact';
import { locale, t } from '../../i18n';
import type { CheckState, SponsorRow } from './api';

const PATHS = {
  home: 'M4 11l8-7 8 7M6 10v10h4v-6h4v6h4V10', building: 'M4 20V6l8-3v17M12 9l8 2v9M3 20h18M7.5 8.5h1M7.5 12h1M7.5 15.5h1M15.5 13.5h1M15.5 16.5h1',
  inbox: 'M4 13l2.5-8h11L20 13v6H4zM4 13h4.5l1 2.5h5l1-2.5H20', pulse: 'M3 12h4l2.5-6 4 12 2.5-6h5', search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L20 20',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 017 0v3', copy: 'M9 9h10v11H9zM5 15V4h10', out: 'M14 5h5v5M19 5l-8 8M11 6H5v13h13v-6', plus: 'M12 5v14M5 12h14',
  warn: 'M12 4l9 16H3zM12 10v4.5M12 17.5h.01', down: 'M12 4v11M7.5 11l4.5 4.5 4.5-4.5M5 20h14', send: 'M4 12l16-8-6 16-3-6.5z', arrow: 'M5 12h14M13 6l6 6-6 6',
  cal: 'M5 6h14v14H5zM5 10h14M9 3.5v4M15 3.5v4', mail: 'M4 6h16v12H4zM4 7l8 6 8-6', key: 'M14.5 4a5.5 5.5 0 00-5.3 7L3 17.2V21h3.8l.7-2.5 2.5-.7.7-2.5 1.3-.3A5.5 5.5 0 1014.5 4zM16 8h.01',
  back: 'M19 12H5M11 6l-6 6 6 6',
  refresh: 'M19 12a7 7 0 01-12.5 4.3M5 12a7 7 0 0112.5-4.3M17.5 4v4h-4M6.5 20v-4h4', tick: 'M5 12.5l4.5 4.5L19 6.5',
} as const;
export type IconName = keyof typeof PATHS;
export const Ic = ({ d, size = 18 }: { d: IconName; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style={{ flex: 'none' }}><path d={PATHS[d]} /></svg>
);

export const num = (n: number) => n.toLocaleString(locale);
export const pct = (n: number, of: number) => (of > 0 ? Math.round((n / of) * 100) : 0);
const dayFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
const fullFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric' });
const timeFmt = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** "2026-12-17" or a unix time -> "17 Dec". */
export const shortDay = (v: string | number) => dayFmt.format(typeof v === 'number' ? new Date(v * 1000) : new Date(`${v}T12:00:00`));
export const fullDay = (v: string | number) => fullFmt.format(typeof v === 'number' ? new Date(v * 1000) : new Date(`${v}T12:00:00`));
export const dayTime = (unix: number) => timeFmt.format(new Date(unix * 1000));
const rel = new Intl.RelativeTimeFormat(locale ?? 'en', { numeric: 'auto' });
/** "2 hours ago", in the reader's language. */
export function ago(unix: number | null) {
  if (!unix) return t('Never');
  const s = unix - Date.now() / 1000;
  if (s > -90) return t('just now');
  if (s > -3600) return rel.format(Math.round(s / 60), 'minute');
  if (s > -86400) return rel.format(Math.round(s / 3600), 'hour');
  if (s > -14 * 86400) return rel.format(Math.round(s / 86400), 'day');
  return shortDay(unix);
}

export const Chip = ({ tone = 'grey', dot, children }: { tone?: 'good' | 'warn' | 'bad' | 'grey' | 'accent'; dot?: boolean; children: ComponentChildren }) => (
  <span class={`ad-chip ${tone}`}>{dot && <i />}{children}</span>
);
export const StateChip = ({ state }: { state: CheckState }) => (
  state === 'ok' ? <Chip tone="good" dot>Works</Chip> : state === 'bad' ? <Chip tone="bad" dot>Fails</Chip> : state === 'off' ? <Chip dot>Not set up</Chip> : <Chip>Not checked yet</Chip>
);
export const Bar = ({ value, tone = '', thick }: { value: number; tone?: string; thick?: boolean }) => (
  <span class={`ad-bar ${tone} ${thick ? 'thick' : ''}`}><i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></span>
);

const HUES = ['#0B5ED7', '#C2410C', '#0B7A4B', '#7A3FE0', '#B4236E', '#0E7490'];
const hue = (id: string) => HUES[[...id].reduce((n, ch) => (n * 31 + ch.charCodeAt(0)) % 997, 7) % HUES.length];
/** The sponsor's logo when there is one, otherwise their initials on their colour. */
export function Avatar({ s, size = 36 }: { s: Pick<SponsorRow, 'id' | 'name' | 'logoUrl' | 'color'>; size?: number }) {
  const box = { width: `${size}px`, height: `${size}px`, borderRadius: `${Math.round(size / 3.2)}px`, fontSize: `${Math.round(size * 0.36)}px` };
  if (s.logoUrl) return <span class="ad-avatar logo" style={box} aria-hidden="true"><img src={s.logoUrl} alt="" /></span>;
  return <span class="ad-avatar" style={{ ...box, background: s.color ?? hue(s.id) }} aria-hidden="true" data-keep>{s.name.split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>;
}

export const Seg = <T extends string | number>({ label, value, options, onPick }: { label: string; value: T; options: [T, string][]; onPick: (v: T) => void }) => (
  <div class="ad-seg" role="group" aria-label={label}>{options.map(([v, name]) => <button type="button" aria-pressed={v === value} onClick={() => onPick(v)}>{name}</button>)}</div>
);

export const Search = ({ label, value, onInput }: { label: string; value: string; onInput: (v: string) => void }) => (
  <label class="ad-search"><Ic d="search" /><input type="search" aria-label={label} placeholder={label} value={value} onInput={(e) => onInput((e.target as HTMLInputElement).value)} /></label>
);

/** The names and one-line explanations of the health checks. */
export const CHECK_INFO: Record<string, { name: string; what: string; action: string }> = {
  ai: { name: 'AI answers', what: 'Questions to Mira, the playground, tips', action: 'Run' },
  'speech-en': { name: 'Spoken answers, English', what: 'Mira reading an answer aloud', action: 'Run' },
  'speech-el': { name: 'Spoken answers, Greek', what: 'The same, in Greek', action: 'Run' },
  live: { name: 'Live voice conversation', what: 'Talk to Mira with the microphone', action: 'Run' },
  alerts: { name: 'Alerts to you', what: 'Where problems are reported', action: 'Send test' },
  email: { name: 'Sign-in emails for sponsors', what: 'The link sent from /sponsor', action: 'Send test' },
  reminders: { name: 'Reminder notifications', what: 'The daily nudge to learners', action: 'Run' },
  help: { name: 'Help agent', what: 'The help button on every page', action: 'Run' },
};
export const CHECK_SHORT: Record<string, string> = { ai: 'AI', 'speech-en': 'Speech', 'speech-el': 'Speech, Greek', live: 'Live voice', alerts: 'Alerts', email: 'Emails', reminders: 'Reminders', help: 'Help agent' };
