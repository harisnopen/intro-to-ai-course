// Activities outside the six modules: role-play with Mira, the daily challenge and something to keep.
import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead, MiraStage, type MiraHandle } from '../components/Mira';
import { speak, type Speaking } from '../components/speech';
import { Back } from '../components/ui';
import { KEEPSAKES, MAX_PROMPT_CHARS, ROLEPLAYS, dailyFor, type KeepsakeId, type RoleplayId } from '../shared/course';
import type { PageProps } from '../main';

const Top = ({ eyebrow, title }: { eyebrow: string; title: string }) => (
  <div class="top no-print"><Back to="/home" label="Back to my course" /><div class="titles"><span class="eyebrow">{eyebrow}</span><h1>{title}</h1></div></div>
);
const today = () => new Date().toISOString().slice(0, 10);   // the same day the server uses

// ---- role-play ----
type Turn = { role: 'user' | 'assistant'; content: string };

export function Roleplay({ me, setMe }: PageProps) {
  const [id, setId] = useState<RoleplayId | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [tip, setTip] = useState('');
  const [error, setError] = useState('');
  const mira = useRef<MiraHandle>();
  const talking = useRef<Speaking>();
  useEffect(() => () => talking.current?.stop(), []);

  const scene = id ? ROLEPLAYS[id] : null;
  const say = (line: string) => {
    talking.current?.stop();
    mira.current?.setSpeaking(true);
    talking.current = speak(line, { live: true, onWord: () => mira.current?.kick(0.5), onLevel: (v) => mira.current?.level(v) });
    talking.current.done.then(() => mira.current?.setSpeaking(false));
  };
  function start(which: RoleplayId) { setId(which); setTurns([]); setTip(''); setError(''); say(ROLEPLAYS[which].opening); }

  async function send(e: Event) {
    e.preventDefault();
    const mine = text.trim();
    if (!mine || busy || !id) return;
    const next = [...turns, { role: 'user' as const, content: mine }];
    setTurns(next); setText(''); setBusy(true); setError(''); setTip('');
    try {
      const r = await api.roleplay(id, next);
      setTurns([...next, { role: 'assistant', content: r.answer }]); setMe({ ...me, aiLeftToday: r.aiLeftToday }); say(r.answer);
      if (next.filter((t) => t.role === 'user').length === 3 && !me.done.includes('bonus.roleplay')) api.done('bonus.roleplay').then(setMe).catch(() => {});
    } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  async function coach() {
    if (!id || busy) return;
    setBusy(true); setError('');
    try { const r = await api.roleplay(id, turns, true); setTip(r.answer); setMe({ ...me, aiLeftToday: r.aiLeftToday }); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  if (!scene) {
    return (
      <div class="page narrow">
        <Top eyebrow="Practise" title="Role-play with Mira" />
        <p class="muted" style={{ fontSize: '17px', maxWidth: '60ch' }}>Mira plays someone you need to talk to. You practise what to say, as many times as you like, and she can step out of the role to give you a tip.</p>
        <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))' }}>
          {(Object.keys(ROLEPLAYS) as RoleplayId[]).map((k) => (
            <button class="option" style={{ minHeight: '170px' }} onClick={() => start(k)}>
              <span class="k">MIRA PLAYS</span><span class="t">{ROLEPLAYS[k].label}</span>
              <span class="muted" style={{ fontSize: '15px' }}>{ROLEPLAYS[k].scene}</span>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const mineCount = turns.filter((t) => t.role === 'user').length;
  return (
    <div class="page">
      <Top eyebrow={`Role-play · Mira plays ${scene.label.toLowerCase()}`} title={`You are ${scene.you}`} />
      <div class="row">
        <MiraStage class="grow" handle={(h) => { mira.current = h; }} status={`Mira as ${scene.label.toLowerCase()}`}>
          <div class="over"><div class="caption"><p>{turns.length && turns[turns.length - 1].role === 'assistant' ? turns[turns.length - 1].content : turns.length ? '…' : scene.opening}</p></div></div>
        </MiraStage>
        <div class="card grow">
          <p class="muted" style={{ fontSize: '15px' }}><b style={{ color: 'var(--ink)' }}>The situation:</b> {scene.scene}</p>
          <div class="col" style={{ gap: '10px' }} aria-live="polite">
            <div class="bubble">{scene.opening}</div>
            {turns.map((t) => <div class={`bubble ${t.role === 'user' ? 'me' : ''}`}>{t.content}</div>)}
            {busy && <div class="bubble muted">…</div>}
          </div>
          {tip && <div class="card" style={{ background: 'var(--accent-tint)', borderColor: 'transparent', flexDirection: 'row', alignItems: 'flex-start', padding: '16px 18px' }}><MiraHead size={40} /><span><b>Mira's tip.</b> {tip}</span></div>}
          {error && <p class="error" role="alert">{error}</p>}
          <form class="row" style={{ gap: '10px', marginTop: 'auto', flexWrap: 'nowrap' }} onSubmit={send}>
            <label for="rp" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>What you say</label>
            <input id="rp" class="field" style={{ flex: 1, minWidth: 0 }} value={text} maxLength={400} placeholder="Type what you would say" onInput={(e) => setText((e.target as HTMLInputElement).value)} />
            <button class="btn" disabled={busy || !text.trim() || me.aiLeftToday <= 0}>Say it</button>
          </form>
          <div class="row" style={{ gap: '10px', alignItems: 'center' }}>
            <button class="btn ghost" style={{ minHeight: '44px' }} onClick={coach} disabled={busy || mineCount === 0}>Ask Mira for a tip</button>
            <button class="btn ghost" style={{ minHeight: '44px' }} onClick={() => { talking.current?.stop(); setId(null); }}>Choose another</button>
            <span class="muted" style={{ fontSize: '13px' }}>{me.aiLeftToday} AI answers left today</span>
          </div>
        </div>
      </div>
    </div>
  );
}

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
          <span class="muted" style={{ fontSize: '13px' }}>{me.streak >= 2 ? `${me.streak}-day streak. ` : ''}{me.aiLeftToday} AI answers left today.</span>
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
      const r = await api.playground(k.build(text.trim().slice(0, 200))); setCard(r.answer);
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
            {me.sponsor.logoUrl ? <img src={me.sponsor.logoUrl} alt={me.sponsor.name} style={{ height: '36px' }} /> : me.sponsor.name ? <span class="muted" style={{ fontSize: '14px' }}>with {me.sponsor.name}</span> : null}
          </div>
          <h2 style={{ fontSize: '26px' }}>{title.replace(/^[#*\s]+|[*\s]+$/g, '')}</h2>
          <div style={{ whiteSpace: 'pre-wrap', fontSize: '17px', lineHeight: 1.6, overflowWrap: 'anywhere' }}>{rest.join('\n').trim()}</div>
          <span class="muted" style={{ fontSize: '13px' }}>Made{me.name ? ` by ${me.name}` : ''} with Mira, {new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </div>
        <div class="row no-print" style={{ gap: '12px', alignItems: 'center' }}>
          <button class="btn" onClick={() => window.print()}>Print or save as PDF</button>
          <button class="btn ghost" onClick={() => navigator.clipboard.writeText(card).catch(() => {})}>Copy the text</button>
        </div>
      </>}
    </div>
  );
}
