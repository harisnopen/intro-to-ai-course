import { useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead, miraMood, miraReact } from '../components/Mira';
import { Link, StepTop } from '../components/ui';
import { MAX_PROMPT_CHARS, PART_LABELS, STRENGTH, TIPS, WORLDS } from '../shared/course';
import type { PageProps } from '../main';
import { t } from '../i18n';
import { NewBadge } from '../components/Badge';

export function Playground({ me, setMe }: PageProps) {
  const world = WORLDS[me.prefs.world ?? 'office'];
  const [on, setOn] = useState([false, false, false, false]);
  const [own, setOwn] = useState<string | null>(null);   // null: using the builder
  const [answer, setAnswer] = useState('');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const count = on.filter(Boolean).length;
  const built = [world.base, ...world.parts.filter((_, i) => on[i])].map((part) => t(part)).join(' ') + '.';
  const prompt = own ?? built;

  async function send() {
    if (!prompt.trim() || busy) return;
    setBusy(true); setError(''); miraMood('thinking');
    try {
      const r = await api.playground(prompt);
      miraReact('nod');
      setAnswer(r.answer); setSent(prompt);
      if (me.done.includes('m3.playground')) setMe({ ...me, aiLeftToday: r.aiLeftToday });
      else api.done('m3.playground').then(setMe).catch(() => setMe({ ...me, aiLeftToday: r.aiLeftToday }));
    } catch (e) { setError((e as Error).message); }
    setBusy(false); miraMood('idle');
  }

  return (
    <div class="page">
      <StepTop me={me} module={3} step="playground" eyebrow="Module 3 · Playground" title="Build a prompt, watch the answer change" back="/home" />
      <div class="row">
        <div class="card grow" style={{ gap: '20px' }}>
          <div class="col" style={{ gap: '4px' }}>
            <h2 style={{ fontSize: '20px' }}>1. Add ingredients</h2>
            <p class="muted" style={{ fontSize: '15px' }}>Start with the bare request, then switch on details one by one.</p>
          </div>
          <div class="col" style={{ gap: '10px' }}>
            {world.parts.map((text, i) => (
              <button class="toggle" aria-pressed={on[i]} disabled={own !== null} onClick={() => setOn(on.map((v, k) => (k === i ? !v : v)))}>
                <span class="sw" /><span><b>{PART_LABELS[i]}</b><small>{text}</small></span>
              </button>
            ))}
          </div>
          <div class="col" style={{ gap: '10px' }}>
            <label for="prompt"><h2 style={{ fontSize: '20px' }}>2. Your prompt</h2></label>
            <textarea id="prompt" class="field" value={prompt} maxLength={MAX_PROMPT_CHARS} onInput={(e) => setOwn((e.target as HTMLTextAreaElement).value)} />
            {own === null
              ? <div class="row" style={{ gap: '12px', alignItems: 'center', flexWrap: 'nowrap' }}>
                  <div class="meter" role="img" aria-label={t('Prompt strength: {level}', { level: t(STRENGTH[count]) })}>{[0, 1, 2, 3, 4].map((i) => <i class={i <= count ? 'on' : ''} />)}</div>
                  <b style={{ fontSize: '14px', flex: 'none' }}>{STRENGTH[count]}</b>
                </div>
              : <button class="btn ghost" style={{ alignSelf: 'flex-start', minHeight: '44px' }} onClick={() => setOwn(null)}>Back to the builder</button>}
          </div>
          <button class="btn block" onClick={send} disabled={busy || !prompt.trim() || me.aiLeftToday <= 0}>{busy ? 'The AI is writing' : 'Send to the AI'}</button>
          {error && <p class="error" role="alert">{error}</p>}
          <p class="muted" style={{ fontSize: '13px' }}>{me.aiLeftToday} AI answers left today. Please don't type private details such as passwords or bank numbers.</p>
        </div>

        <div class="col grow">
          <div class="card night" style={{ flex: 1, minHeight: '380px' }}>
            <h2 style={{ fontSize: '20px' }}>3. The AI's answer</h2>
            {answer
              ? <><div class="answer" aria-live="polite">{answer}</div>
                  <p class="muted" style={{ fontSize: '14px', marginTop: 'auto' }}>{sent !== prompt ? 'You changed the prompt. Send again to see the difference.' : 'AI can make mistakes. Check anything important.'}</p></>
              : <p class="muted" style={{ margin: 'auto', textAlign: 'center', maxWidth: '34ch' }}>Nothing sent yet. Press “Send to the AI”, then add an ingredient and send again to compare.</p>}
          </div>
          <div class="card" style={{ flexDirection: 'row', alignItems: 'flex-start', padding: '20px 22px' }}>
            <MiraHead size={52} />
            <div class="col" style={{ gap: '4px' }}>
              <b style={{ fontSize: '14px', color: 'var(--accent)' }}>Mira's tip</b>
              <span>{own !== null ? 'Your own words now. Say who it is for, what you want and how it should look.' : TIPS[count]}</span>
            </div>
          </div>
          {answer && me.done.includes('m3.playground') && me.done.includes('m3.task') && me.done.includes('m3.lesson') && <NewBadge n={3} />}
          {me.done.includes('m3.playground') && <Link to={me.done.includes('m4.lesson') ? '/home' : '/lesson/4'} class="btn">{me.done.includes('m4.lesson') ? 'Back to my course' : 'Next: Module 4'}</Link>}
        </div>
      </div>
    </div>
  );
}
