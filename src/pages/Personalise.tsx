import { useEffect, useRef, useState } from 'preact/hooks';
import { speak, type Speaking } from '../components/speech';
import { api } from '../api';
import { go } from '../router';
import { MiraHead } from '../components/Mira';
import { Brand, CodeCard, Sponsor } from '../components/ui';
import { GOALS, PACES, WORLDS, type GoalId, type PaceId, type WorldId } from '../shared/course';
import type { PageProps } from '../main';
import { t } from '../i18n';

function Choice<T extends string>(p: { title: string; options: Record<T, { label: string }>; value: T; onPick: (v: T) => void }) {
  return (
    <fieldset style={{ border: 0, padding: 0, margin: 0 }} class="col">
      <legend style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: '18px', padding: 0, marginBottom: '12px' }}>{p.title}</legend>
      <div class="row" style={{ gap: '10px' }}>
        {(Object.keys(p.options) as T[]).map((id) => (
          <button type="button" class="chip" aria-pressed={p.value === id} onClick={() => p.onPick(id)}>{p.options[id].label}</button>
        ))}
      </div>
    </fieldset>
  );
}

export function Personalise({ me, setMe }: PageProps) {
  const [name, setName] = useState(me.name ?? '');
  const [world, setWorld] = useState<WorldId>(me.prefs.world ?? 'office');
  const [goal, setGoal] = useState<GoalId>(me.prefs.goal ?? 'time');
  const [pace, setPace] = useState<PaceId>(me.prefs.pace ?? 'daily5');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const talking = useRef<Speaking>();
  useEffect(() => () => talking.current?.stop(), []);
  const welcome = me.sponsor.welcome;

  async function save() {
    setBusy(true); setError('');
    try { setMe(await api.save({ name, prefs: { world, goal, pace } })); go('/home'); }
    catch (e) { setError((e as Error).message); setBusy(false); }
  }

  const plan = [
    ['Your examples will be about', WORLDS[world].about],
    ['Your first playground challenge', WORLDS[world].base],
    ['Extra focus', GOALS[goal].focus],
    ['Your rhythm', PACES[pace].plan],
  ];

  return (
    <div class="page">
      <div class="top" style={{ justifyContent: 'space-between' }}><Brand /><Sponsor me={me} /></div>
      <div class="col" style={{ maxWidth: '720px', gap: '8px' }}>
        <span class="eyebrow">Before we start</span>
        <h1 style={{ fontSize: '34px' }}>Make it yours</h1>
        <p class="muted" style={{ fontSize: '17px' }}>A few quick choices. Mira uses them to pick your examples, your focus and your pace. You can change them any time.</p>
      </div>
      <CodeCard code={me.code} />
      <div class="row">
        <div class="card" style={{ flex: '3 1 480px', gap: '26px' }}>
          <div class="col" style={{ gap: '8px' }}>
            <label for="name" style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: '18px' }}>What should Mira call you?</label>
            <input id="name" class="field" style={{ maxWidth: '360px' }} value={name} maxLength={60} autocomplete="given-name"
              onInput={(e) => setName((e.target as HTMLInputElement).value)} placeholder="First name (optional)" aria-describedby="name-note" />
            <span id="name-note" class="muted" style={{ fontSize: '13px' }}>Stays on this device. We do not store your name.</span>
          </div>
          <Choice title="What best describes you?" options={WORLDS} value={world} onPick={setWorld} />
          <Choice title="What do you want most?" options={GOALS} value={goal} onPick={setGoal} />
          <Choice title="How much time do you have?" options={PACES} value={pace} onPick={setPace} />
        </div>
        <div class="card night" style={{ flex: '2 1 340px' }}>
          <div class="row" style={{ alignItems: 'center', gap: '14px' }}>
            <MiraHead size={72} />
            <div class="col" style={{ gap: '2px' }}>
              <span class="eyebrow">Your course, tuned</span>
              <h2 style={{ fontSize: '22px' }}>{name.trim() ? t('Nice to meet you, {name}.', { name: name.trim() }) : "Hi, I'm Mira."}</h2>
            </div>
          </div>
          {welcome && (
            <div style={{ background: 'var(--night-2)', borderRadius: '14px', padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div class="muted" style={{ fontSize: '13px', fontWeight: 600 }}>A message from {me.sponsor.name}</div>
              <div>“{welcome}”</div>
              <button type="button" class="btn ghost" style={{ alignSelf: 'flex-start', minHeight: '44px', padding: '0 14px', fontSize: '14px' }} onClick={() => { talking.current?.stop(); talking.current = speak(welcome, { live: true }); }}>Hear Mira read it</button>
            </div>
          )}
          <div class="col" style={{ gap: '10px' }} aria-live="polite">
            {plan.map(([k, v]) => (
              <div style={{ background: 'var(--night-2)', borderRadius: '14px', padding: '14px 16px' }}>
                <div class="muted" style={{ fontSize: '13px', fontWeight: 600 }}>{k}</div><div>{v}</div>
              </div>
            ))}
          </div>
          {error && <p class="error" role="alert" style={{ color: '#FFB4B4' }}>{error}</p>}
          <button class="btn light block" style={{ marginTop: 'auto' }} onClick={save} disabled={busy}>{busy ? 'Saving' : 'Start my course'}</button>
        </div>
      </div>
    </div>
  );
}
