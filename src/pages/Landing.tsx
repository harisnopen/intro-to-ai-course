import { useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { Brand } from '../components/ui';
import { MiraStage, type MiraHandle } from '../components/Mira';
import { speak, type Speaking } from '../components/speech';
import type { Me } from '../shared/course';

const HELLO = "Hi, I'm Mira. I'm an AI, and I'll be your guide. Enter your code and I'll show you around.";

export function Landing({ onIn }: { onIn: (me: Me) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [word, setWord] = useState(-1);
  const mira = useRef<MiraHandle>();
  const talking = useRef<Speaking>();

  async function submit(e: Event) {
    e.preventDefault();
    setBusy(true); setError('');
    try { talking.current?.stop(); onIn(await api.redeem(code)); }
    catch (err) { setError((err as Error).message); }
    finally { setBusy(false); }
  }

  function hello() {
    talking.current?.stop();
    mira.current?.setSpeaking(true);
    talking.current = speak(HELLO, { id: 'hello', onWord: (i) => { setWord(i); mira.current?.kick(0.5); }, onLevel: (v) => mira.current?.level(v) });
    talking.current.done.then(() => mira.current?.setSpeaking(false));
  }

  return (
    <div class="page">
      <div class="top" style={{ justifyContent: 'space-between' }}>
        <Brand />
        <a href="#companies" style={{ color: 'var(--ink)', textDecoration: 'none', padding: '12px 0' }}>For companies</a>
      </div>

      <div class="row hero" style={{ alignItems: 'center', gap: '48px', padding: '24px 0' }}>
        <div class="col grow" style={{ gap: '22px' }}>
          <span class="eyebrow">A free course, gifted by your sponsor</span>
          <h1>Meet AI.<br />No experience needed.</h1>
          <p class="lede">A friendly guide walks you through what AI is, how to talk to it, and how to use it safely. Short lessons, hands-on tasks, and a playground where you try it for real.</p>
          <form class="card" style={{ maxWidth: '520px' }} onSubmit={submit}>
            <label for="code" style={{ fontWeight: 600, fontSize: '15px' }}>Enter your access code</label>
            <div class="row" style={{ gap: '12px' }}>
              <input id="code" class="field code-input" style={{ flex: '1 1 220px' }} value={code} onInput={(e) => setCode((e.target as HTMLInputElement).value)}
                placeholder="ABCD-EFGH-JKMN" autocomplete="off" autocapitalize="characters" spellcheck={false} required aria-describedby="code-help" />
              <button class="btn" disabled={busy}>{busy ? 'Checking' : 'Unlock my course'}</button>
            </div>
            {error && <p class="error" role="alert">{error}</p>}
            <p id="code-help" class="muted" style={{ fontSize: '14px' }}>Your code came from the company that gifted you this course. No payment, no card. Use the same code to come back on any device.</p>
          </form>
        </div>

        <MiraStage class="grow" handle={(h) => { mira.current = h; }} status="Mira, your AI guide">
          <div class="over">
            <div class="card" style={{ flexDirection: 'row', alignItems: 'center', gap: '14px', padding: '16px 18px', color: 'var(--ink)' }}>
              <button class="play" style={{ background: 'var(--accent)' }} onClick={hello} aria-label="Play Mira's welcome">
                <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path d="M2 1.5v15l13-7.5z" fill="#fff" /></svg>
              </button>
              <p style={{ fontSize: '15px', lineHeight: 1.45 }}>
                {word < 0 ? '“Hi, I’m Mira. Press play and I’ll say hello.”' : HELLO.split(' ').map((w, i) => <span style={{ color: i <= word ? 'var(--ink)' : '#8C95A6' }}>{w} </span>)}
              </p>
            </div>
          </div>
        </MiraStage>
      </div>

      <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {[
          ['A guide who talks with you', 'Mira presents every lesson, and answers your questions as you go.'],
          ['Learn by doing', 'Every lesson ends with a small task. You get feedback on the spot.'],
          ['A safe playground', 'Write real prompts to a real AI and watch your answers improve as you add detail.'],
        ].map(([t, d]) => <div class="card"><h3 style={{ fontSize: '19px' }}>{t}</h3><p class="muted" style={{ fontSize: '15px' }}>{d}</p></div>)}
      </div>

      <div id="companies" class="card" style={{ background: 'var(--accent-tint)', borderColor: 'transparent', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
        <div class="col" style={{ flex: '1 1 380px', gap: '6px' }}>
          <h2 style={{ fontSize: '24px' }}>Gift AI skills to your customers</h2>
          <p style={{ color: '#333C52' }}>Buy access codes in bulk and hand them out as part of your CSR programme.</p>
        </div>
        <span class="muted" style={{ fontSize: '14px' }}>[YOUR SALES CONTACT]</span>
      </div>
    </div>
  );
}
