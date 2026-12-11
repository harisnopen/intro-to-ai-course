import { useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead } from '../components/Mira';
import { Link, StepTop } from '../components/ui';
import { TASK_3 } from '../shared/course';
import type { PageProps } from '../main';

export function Task({ me, setMe }: PageProps) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [score, setScore] = useState(0);
  const finished = round >= TASK_3.length;
  const r = TASK_3[Math.min(round, TASK_3.length - 1)];
  const answered = picked >= 0;

  function pick(i: number) { if (!answered) { setPicked(i); if (i === r.good) setScore(score + 1); } }
  function next() {
    if (round === TASK_3.length - 1) api.done('m3.task', score).then(setMe).catch(() => {});
    setRound(round + 1); setPicked(-1);
  }

  return (
    <div class="page narrow">
      <StepTop me={me} step="task" eyebrow={finished ? 'Module 3 · Task complete' : `Module 3 · Round ${round + 1} of ${TASK_3.length}`} title="Which prompt gets the better answer?" back="/lesson" />

      {!finished && <>
        <div class="row" style={{ gap: '16px', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
          <MiraHead size={56} />
          <div class="card" style={{ borderRadius: '4px 20px 20px 20px', padding: '18px 22px', fontSize: '18px', maxWidth: '720px' }}>{r.s}</div>
        </div>
        <div class="grid2">
          {[r.a, r.b].map((text, i) => {
            const good = i === r.good, shown = answered && (good || i === picked);
            return (
              <button class={`option ${shown ? (good ? 'good' : 'bad') : ''}`} onClick={() => pick(i)} aria-pressed={picked === i}>
                <span class="k">PROMPT {i === 0 ? 'A' : 'B'}</span>
                <span class="t">“{text}”</span>
                <span class="v">{shown ? (good ? 'Stronger prompt' : 'Too vague') : ''}</span>
              </button>
            );
          })}
        </div>
        {answered
          ? <div class="card" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }} aria-live="polite">
              <div class="col" style={{ flex: '1 1 380px', gap: '4px' }}>
                <b style={{ fontSize: '17px' }}>{picked === r.good ? 'Exactly right.' : 'Close. Look at the other one.'}</b>
                <span style={{ color: '#333C52' }}>{r.why}</span>
              </div>
              <button class="btn" onClick={next}>{round === TASK_3.length - 1 ? 'Finish' : 'Next round'}</button>
            </div>
          : <p class="muted" style={{ fontSize: '15px' }}>Tap the prompt you think will work better. You can't lose points here.</p>}
      </>}

      {finished && (
        <div class="card" style={{ alignItems: 'center', textAlign: 'center', padding: '56px 32px' }}>
          <MiraHead size={96} />
          <h2 style={{ fontSize: '30px' }}>You've got the idea</h2>
          <p class="muted" style={{ fontSize: '17px', maxWidth: '52ch' }}>You picked the stronger prompt {score} out of {TASK_3.length} times. Good prompts say who it's for, what you want and how it should look. Now try it with a real AI.</p>
          <div class="row" style={{ gap: '12px', justifyContent: 'center' }}>
            <Link to="/playground" class="btn">Open the playground</Link>
            <button class="btn ghost" onClick={() => { setRound(0); setPicked(-1); setScore(0); }}>Play again</button>
          </div>
        </div>
      )}
    </div>
  );
}
