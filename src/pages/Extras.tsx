// Activities outside the six modules: the daily challenge and something to keep. Talking to Mira is in Talk.tsx.
import { useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead } from '../components/Mira';
import { Back } from '../components/ui';
import { KEEPSAKES, MAX_PROMPT_CHARS, dailyFor, type KeepsakeId } from '../shared/course';
import type { PageProps } from '../main';
import { lang, locale, t } from '../i18n';

const Top = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div class="top no-print"><Back to="/home" label="Back to my course" /><div class="titles"><span class="eyebrow">{eyebrow}</span><h1>{title}</h1></div></div>
);
const today = () => new Date().toISOString().slice(0, 10);   // the same day the server uses

// ---- daily challenge ----
export function Daily({ me, setMe }: PageProps) {
  const day = today(), item = `daily.${day}`, challenge = dailyFor(day);
  const [text, setText] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const doneToday = me.done.includes(item);

  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const r = await api.playground(text); setAnswer(r.answer);
      if (doneToday) setMe({ ...me, aiLeftToday: r.aiLeftToday }); else api.done(item).then(setMe).catch(() => setMe({ ...me, aiLeftToday: r.aiLeftToday }));
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  return (
    <div class="page narrow">
      <Top eyebrow={doneToday ? 'Daily challenge · Done for today' : 'Daily challenge · Two minutes'} title="Today's prompt" />
      <div class="row" style={{ gap: '16px', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
        <MiraHead size={56} />
        <div class="card" style={{ borderRadius: '4px 20px 20px 20px', padding: '18px 22px', fontSize: '18px' }}>{challenge} Write it your own way, with enough detail to get a useful answer.</div>
      </div>
      <div class="card">
        <label for="daily" style={{ fontWeight: 600 }}>Your prompt</label>
        <textarea id="daily" class="field" value={text} maxLength={MAX_PROMPT_CHARS} placeholder="Write what you want the AI to do" onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        {error && <p class="error" role="alert">{error}</p>}
        <div class="row" style={{ alignItems: 'center', gap: '12px' }}>
          <button class="btn" onClick={send} disabled={busy || !text.trim() || me.aiLeftToday <= 0}>{busy ? 'The AI is writing' : 'Send to the AI'}</button>
          <span class="muted" style={{ fontSize: '13px' }}>{me.streak >= 2 ? t('{n}-day streak.', { n: me.streak }) + ' ' : ''}{me.aiLeftToday} AI answers left today.</span>
        </div>
      </div>
      {answer && <div class="card night" aria-live="polite"><h2 style={{ fontSize: '19px' }}>The AI's answer</h2><div class="answer">{answer}</div><p class="muted" style={{ fontSize: '14px' }}>Done for today. Come back tomorrow for a new one.</p></div>}
    </div>
  );
}

// ---- something to keep ----
export function Keep({ me, setMe }: PageProps) {
  const [kind, setKind] = useState<KeepsakeId>('recipe');
  const [text, setText] = useState('');
  const [card, setCard] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const k = KEEPSAKES[kind];

  async function make(e: Event) {
    e.preventDefault();
    if (!text.trim() || busy) return;
    setBusy(true); setError('');
    try {
      const r = await api.playground(k.build(text.trim().slice(0, 200)) + (lang === 'el' ? ' Write everything in Greek.' : '')); setCard(r.answer);
      if (me.done.includes('bonus.keep')) setMe({ ...me, aiLeftToday: r.aiLeftToday }); else api.done('bonus.keep').then(setMe).catch(() => setMe({ ...me, aiLeftToday: r.aiLeftToday }));
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  const [title, ...rest] = card.split('\n');

  return (
    <div class="page narrow">
      <Top eyebrow="Create" title="Something to keep" />
      <form class="card no-print" onSubmit={make}>
        <div class="row" style={{ gap: '10px' }} role="group" aria-label="What to make">
          {(Object.keys(KEEPSAKES) as KeepsakeId[]).map((id) => <button type="button" class="chip" aria-pressed={kind === id} onClick={() => { setKind(id); setCard(''); }}>{KEEPSAKES[id].label}</button>)}
        </div>
        <label for="keep" style={{ fontWeight: 600 }}>{k.ask}</label>
        <div class="row" style={{ gap: '12px' }}>
          <input id="keep" class="field" style={{ flex: '1 1 280px' }} value={text} maxLength={200} placeholder={k.placeholder} onInput={(e) => setText((e.target as HTMLInputElement).value)} />
          <button class="btn" disabled={busy || !text.trim() || me.aiLeftToday <= 0}>{busy ? 'Making it' : card ? 'Make another' : 'Make it'}</button>
        </div>
        {error && <p class="error" role="alert">{error}</p>}
        <p class="muted" style={{ fontSize: '13px' }}>An AI writes this, so read it through before you rely on it. {me.aiLeftToday} AI answers left today.</p>
      </form>

      {card && <>
        <div class="cert" style={{ alignItems: 'stretch', textAlign: 'left', gap: '14px' }} aria-live="polite">
          <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
            <span class="brand"><i />Intro to AI</span>
            {me.sponsor.logoUrl ? <img src={me.sponsor.logoUrl} alt={me.sponsor.name} style={{ height: '36px' }} /> : me.sponsor.name ? <span class="muted" style={{ fontSize: '14px' }}>{t('with {name}', { name: me.sponsor.name })}</span> : null}
          </div>
          <h2 style={{ fontSize: '26px' }}>{title.replace(/^[#*\s]+|[*\s]+$/g, '')}</h2>
          <div style={{ whiteSpace: 'pre-wrap', fontSize: '17px', lineHeight: 1.6, overflowWrap: 'anywhere' }}>{rest.join('\n').trim()}</div>
          <span class="muted" style={{ fontSize: '13px' }}>{t(me.name ? 'Made by {name} with Mira, {date}' : 'Made with Mira, {date}', { name: me.name ?? '', date: new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' }) })}</span>
        </div>
        <div class="row no-print" style={{ gap: '12px', alignItems: 'center' }}>
          <button class="btn" onClick={() => window.print()}>Print or save as PDF</button>
          <button class="btn ghost" onClick={() => navigator.clipboard.writeText(card).catch(() => {})}>Copy the text</button>
        </div>
      </>}
    </div>
  );
}
