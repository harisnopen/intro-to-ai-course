import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead, miraMood, miraReact } from '../components/Mira';
import { Back, Link, StepTop } from '../components/ui';
import { MAX_PROMPT_CHARS, MODULES, PRIVACY_TASK, TASKS, TEACH, WORLDS, passMark, type TaskDef } from '../shared/course';
import type { ComponentChildren } from 'preact';
import type { PageProps } from '../main';
import { t } from '../i18n';
import { NewBadge } from '../components/Badge';

type P = PageProps & { module: number };

/** Where the learner goes after this module's task. */
function next(module: number) {
  if (module === 3) return { to: '/playground', label: 'Open the playground' };
  if (module === 6) return { to: '/certificate', label: 'Get my certificate' };
  return { to: `/lesson/${module + 1}`, label: t('Next: Module {n}', { n: module + 1 }) };
}

const MiraSays = ({ children }: { children: string }) => (
  <div class="row" style={{ gap: '16px', alignItems: 'flex-start', flexWrap: 'nowrap' }}>
    <MiraHead size={56} />
    <div class="card" style={{ borderRadius: '4px 20px 20px 20px', padding: '18px 22px', fontSize: '18px', maxWidth: '720px' }}>{children}</div>
  </div>
);

/** `badge`: the module whose badge was just earned, shown under the result. */
function Finished({ module, title, text, again, to, badge }: { module: number; title: string; text: string; again?: () => void; to?: { to: string; label: string }; badge?: number }) {
  const n = to ?? next(module);
  return (
    <>
    <div class="card" style={{ alignItems: 'center', textAlign: 'center', padding: '56px 32px' }}>
      <MiraHead size={96} />
      <h2 style={{ fontSize: '30px' }}>{title}</h2>
      <p class="muted" style={{ fontSize: '17px', maxWidth: '54ch' }}>{text}</p>
      <div class="row" style={{ gap: '12px', justifyContent: 'center' }}>
        <Link to={n.to} class="btn">{n.label}</Link>
        {again && <button class="btn ghost" onClick={again}>Play again</button>}
      </div>
    </div>
    {badge && <NewBadge n={badge} />}
    </>
  );
}

// ---- choose the right answer, round by round (modules 1, 3, 4, 5) ----
/** `bonus` runs the same task outside the six modules: the privacy check, and the tasks of the short extra courses. */
export function Choose({ me, setMe, module, task, bonus }: P & { task: Extract<TaskDef, { kind: 'choose' }>; bonus?: { item: string; label: string; back?: string; next?: { to: string; label: string }; earned?: ComponentChildren } }) {
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [score, setScore] = useState(0);
  const total = task.rounds.length, finished = round >= total;
  const r = task.rounds[Math.min(round, total - 1)];
  const answered = picked >= 0;
  // the privacy check is for fun; every other task needs most answers right to count
  const need = bonus?.item === 'bonus.privacy' ? 0 : passMark(total), passed = score >= need;

  function pick(i: number) { if (!answered) { setPicked(i); if (i === r.good) setScore(score + 1); miraReact(i === r.good ? 'cheer' : 'oops'); } }
  // at the end: a celebration for a pass, a kind look otherwise
  useEffect(() => { if (!finished) return; if (passed) miraReact('celebrate'); else { miraReact('oops'); miraMood('soft'); } return () => miraMood('idle'); }, [finished]);
  function forward() {
    if (round === total - 1) api.done(bonus?.item ?? `m${module}.task`, score).then(setMe).catch(() => {});
    setRound(round + 1); setPicked(-1);
  }

  return (
    <div class="page narrow">
      {bonus
        ? <div class="top"><Back to={bonus.back ?? '/home'} label="Back" /><div class="titles"><span class="eyebrow">{bonus.label} · {finished ? t('Complete') : t('Round {n} of {total}', { n: round + 1, total })}</span><h1>{task.title}</h1></div></div>
        : <StepTop me={me} module={module} step="task" eyebrow={finished ? t('Module {n} · Task complete', { n: module }) : t('Module {m} · Round {n} of {total}', { m: module, n: round + 1, total })} title={task.title} back={`/lesson/${module}`} />}
      {!finished && <>
        <MiraSays>{r.ask}</MiraSays>
        {r.item && <div class="item-card"><small>{r.item.kind}</small>{r.item.text}</div>}
        <div class={task.big ? 'grid2' : 'col'} style={task.big ? {} : { gap: '12px', maxWidth: '720px' }}>
          {r.options.map((text, i) => {
            const good = i === r.good, shown = answered && (good || i === picked);
            const verdict = shown ? (good ? task.goodLabel ?? 'Right answer' : task.badLabel ?? 'Not this one') : '';
            return task.big
              ? <button class={`option ${shown ? (good ? 'good' : 'bad') : ''}`} onClick={() => pick(i)} aria-pressed={picked === i}>
                  <span class="k">PROMPT {i === 0 ? 'A' : 'B'}</span><span class="t">“{text}”</span><span class="v">{verdict}</span>
                </button>
              : <button class={`pick ${shown ? (good ? 'good' : 'bad') : ''}`} onClick={() => pick(i)} aria-pressed={picked === i}><span>{text}</span><small>{verdict}</small></button>;
          })}
        </div>
        {answered
          ? <div class="card" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }} aria-live="polite">
              <div class="col" style={{ flex: '1 1 380px', gap: '6px' }}>
                <b style={{ fontSize: '17px' }}>{picked === r.good ? 'Exactly right.' : 'Not quite. Here is why.'}</b>
                <span style={{ color: '#333C52' }}>{r.why}</span>
                {r.signs && <ul style={{ margin: '6px 0 0', paddingLeft: '20px', color: '#333C52', fontSize: '15px' }}>{r.signs.map((s) => <li>{s}</li>)}</ul>}
              </div>
              <button class="btn" onClick={forward}>{round === total - 1 ? 'Finish' : 'Next'}</button>
            </div>
          : <p class="muted" style={{ fontSize: '15px' }}>{need ? t('Tap your answer. You need {need} of {total} right to pass, and you can always try again.', { need, total }) : "Tap your answer. You can't lose points here."}</p>}
      </>}
      {finished && passed && <Finished module={module} title={score === total ? 'A perfect round' : "You've got the idea"} text={`${t('You got {score} of {total} right.', { score, total })} ${t(task.wrapUp)}`} again={() => { setRound(0); setPicked(-1); setScore(0); }} to={bonus ? bonus.next ?? { to: '/home', label: 'Back to my course' } : undefined} badge={bonus || module === 3 ? undefined : module} />}
      {finished && passed && bonus?.earned}
      {finished && !passed && (
        <div class="card" style={{ alignItems: 'center', textAlign: 'center', padding: '56px 32px' }} role="status">
          <MiraHead size={96} />
          <h2 style={{ fontSize: '30px' }}>Almost there</h2>
          <p class="muted" style={{ fontSize: '17px', maxWidth: '54ch' }}>{t('You got {score} of {total} right. You need {need} to pass this task, and you can try as often as you like.', { score, total, need })} {t(task.wrapUp)}</p>
          <div class="row" style={{ gap: '12px', justifyContent: 'center' }}>
            <button class="btn" onClick={() => { setRound(0); setPicked(-1); setScore(0); }}>Try again</button>
            <Link to={bonus?.back ?? `/lesson/${module}`} class="btn ghost">Watch the lesson again</Link>
          </div>
        </div>
      )}
    </div>
  );
}

// ---- teach a tiny spam detector (module 2) ----
const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}]+/u).filter((w) => w.length >= 4);

function Teach({ me, setMe, module, task }: P & { task: Extract<TaskDef, { kind: 'teach' }> }) {
  const [labels, setLabels] = useState<boolean[]>([]);   // true: the learner called it spam
  const [trained, setTrained] = useState(false);
  // the model learns from the messages in the learner's language
  const TRAIN = TEACH.train.map((m) => t(m)), TEST = TEACH.test.map((m) => t(m));
  const n = labels.length, all = n >= TRAIN.length;

  const weight: Record<string, number> = {};
  labels.forEach((spam, i) => wordsOf(TRAIN[i]).forEach((w) => { weight[w] = (weight[w] ?? 0) + (spam ? 1 : -1); }));
  const list = (sign: number) => Object.keys(weight).filter((w) => weight[w] * sign > 0).slice(0, 8);
  const tests = TEST.map((text) => {
    const hits = wordsOf(text).filter((w) => weight[w]);
    const score = hits.reduce((a, w) => a + weight[w], 0);
    return { text, guess: score > 0 ? 'Spam' : score < 0 ? 'Fine' : 'Not sure', why: hits.length ? t('Because it has seen: {words}', { words: hits.join(', ') }) : 'It has never seen these words, so it cannot tell.' };
  });

  function train() { setTrained(true); miraReact('celebrate'); api.done(`m${module}.task`).then(setMe).catch(() => {}); }
  const tip = trained
    ? 'See the last one? A locked-account message is a classic scam, but nobody showed the model one. AI only knows what its examples taught it.'
    : n === 0 ? 'There is no right answer built in. Whatever you label, the model will believe.' : 'Keep going. Notice you are not writing rules, only giving examples.';
  const nx = next(module);

  return (
    <div class="page">
      <StepTop me={me} module={module} step="task" eyebrow={trained ? t('Module {n} · Model trained', { n: module }) : t('Module {m} · {n} of {total} labelled', { m: module, n, total: TRAIN.length })} title={task.title} back={`/lesson/${module}`} />
      <div class="row">
        <div class="card grow" style={{ gap: '18px' }}>
          <div class="col" style={{ gap: '4px' }}>
            <h2 style={{ fontSize: '20px' }}>1. Show it examples</h2>
            <p class="muted" style={{ fontSize: '15px' }}>The model knows nothing yet. Label six messages and it will learn only from you.</p>
          </div>
          {!all && <>
            <div class="item-card" style={{ textAlign: 'center', fontSize: '20px', fontWeight: 500, padding: '28px 24px' }}>“{TRAIN[n]}”</div>
            <div class="grid2" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '12px' }}>
              <button class="pick bad" style={{ justifyContent: 'center' }} onClick={() => setLabels([...labels, true])}>Spam</button>
              <button class="pick good" style={{ justifyContent: 'center' }} onClick={() => setLabels([...labels, false])}>Fine</button>
            </div>
          </>}
          {all && !trained && <button class="btn block" onClick={train}>Train the model</button>}
          {trained && <button class="btn ghost block" onClick={() => { setLabels([]); setTrained(false); }}>Start over and teach it differently</button>}
          <div class="col" style={{ gap: '8px' }}>
            {labels.map((spam, i) => (
              <div class="row" style={{ justifyContent: 'space-between', gap: '12px', border: '1px solid var(--line)', borderRadius: '12px', padding: '10px 14px', fontSize: '14px', flexWrap: 'nowrap' }}>
                <span>{TRAIN[i]}</span><b style={{ color: spam ? 'var(--warn-ink)' : 'var(--good-ink)', flex: 'none' }}>{spam ? 'Spam' : 'Fine'}</b>
              </div>
            ))}
          </div>
        </div>

        <div class="col grow">
          <div class="card night" style={{ flex: 1, minHeight: '380px' }}>
            <h2 style={{ fontSize: '20px' }}>2. What it learned</h2>
            {!trained && <p class="muted" style={{ margin: 'auto', textAlign: 'center', maxWidth: '34ch' }}>Empty for now. Once you train it, you'll see the words it picked up and how it judges messages it has never seen.</p>}
            {trained && <div class="col" aria-live="polite">
              <span class="muted" style={{ fontSize: '13px', fontWeight: 600 }}>Words it now links with spam</span>
              <div class="row" style={{ gap: '6px' }}>{list(1).length ? list(1).map((w) => <span class="pill" style={{ background: '#4A2A14', color: '#FFD9BF' }}>{w}</span>) : <span class="muted">None</span>}</div>
              <span class="muted" style={{ fontSize: '13px', fontWeight: 600 }}>Words it links with normal messages</span>
              <div class="row" style={{ gap: '6px' }}>{list(-1).length ? list(-1).map((w) => <span class="pill" style={{ background: '#123D2B', color: '#BFF3D9' }}>{w}</span>) : <span class="muted">None</span>}</div>
              <h2 style={{ fontSize: '20px', marginTop: '8px' }}>3. Test it on new messages</h2>
              {tests.map((t) => (
                <div class="answer" style={{ display: 'flex', flexDirection: 'column', gap: '4px', padding: '14px 16px' }}>
                  <div class="row" style={{ justifyContent: 'space-between', gap: '12px', flexWrap: 'nowrap' }}><span>“{t.text}”</span><b style={{ flex: 'none' }}>{t.guess}</b></div>
                  <span class="muted" style={{ fontSize: '13px' }}>{t.why}</span>
                </div>
              ))}
            </div>}
          </div>
          <div class="card" style={{ flexDirection: 'row', alignItems: 'flex-start', padding: '20px 22px' }}>
            <MiraHead size={52} />
            <div class="col" style={{ gap: '4px' }}><b style={{ fontSize: '14px', color: 'var(--accent)' }}>Mira</b><span>{tip}</span></div>
          </div>
          {trained && <NewBadge n={module} />}
          {trained && <Link to={nx.to} class="btn">{nx.label}</Link>}
        </div>
      </div>
    </div>
  );
}

// ---- final challenge: a real prompt of the learner's own, then a better one (module 6) ----
function Final({ me, setMe, module, task }: P & { task: Extract<TaskDef, { kind: 'final' }> }) {
  const [text, setText] = useState('');
  const [tries, setTries] = useState<{ prompt: string; answer: string }[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const hint = me.prefs.world ? WORLDS[me.prefs.world].final : 'something you need this week';
  const done = tries.length >= 2;

  async function send() {
    if (!text.trim() || busy) return;
    setBusy(true); setError(''); miraMood('thinking');
    try {
      const r = await api.playground(text);
      const all = [...tries, { prompt: text, answer: r.answer }];
      setTries(all); setMe({ ...me, aiLeftToday: r.aiLeftToday });
      miraReact(all.length === 2 ? 'celebrate' : 'cheer');
      if (all.length === 2) api.done(`m${module}.task`).then(setMe).catch(() => {});
    } catch (e) { setError((e as Error).message); }
    setBusy(false); miraMood('idle');
  }

  return (
    <div class="page narrow">
      <StepTop me={me} module={module} step="task" eyebrow={t('Module {n} · Final challenge', { n: module })} title={task.title} back={`/lesson/${module}`} />
      <MiraSays>{tries.length === 0
        ? t('Think of {hint}. Write a prompt for it, in your own words, and send it.', { hint: t(hint) })
        : tries.length === 1 ? 'Good start. Now make it better: add who it is for, a useful detail, or how the answer should look. Then send again.'
        : 'Look at the two answers side by side. That difference is your new skill.'}</MiraSays>

      {!done && <div class="card">
        <label for="final" style={{ fontWeight: 600 }}>{tries.length === 0 ? 'Your prompt' : 'Your improved prompt'}</label>
        <textarea id="final" class="field" value={text} maxLength={MAX_PROMPT_CHARS} placeholder="Write what you want the AI to do" onInput={(e) => setText((e.target as HTMLTextAreaElement).value)} />
        {error && <p class="error" role="alert">{error}</p>}
        <div class="row" style={{ alignItems: 'center', gap: '12px' }}>
          <button class="btn" onClick={send} disabled={busy || !text.trim() || me.aiLeftToday <= 0}>{busy ? 'The AI is writing' : 'Send to the AI'}</button>
          <span class="muted" style={{ fontSize: '13px' }}>{me.aiLeftToday} AI answers left today. No private details, please.</span>
        </div>
      </div>}

      {tries.length > 0 && <div class="grid2" aria-live="polite">
        {tries.map((t, i) => (
          <div class="card night">
            <span class="eyebrow">{i === 0 ? 'First try' : 'Improved'}</span>
            <p style={{ fontWeight: 600 }}>“{t.prompt}”</p>
            <div class="answer">{t.answer}</div>
          </div>
        ))}
      </div>}

      {done && <Finished module={module} badge={module} title="Course complete" text="You asked for something real, improved your prompt, and got a better answer. That is exactly how to use AI well." />}
    </div>
  );
}

export function Task(p: P) {
  const task = TASKS[p.module] ?? TASKS[3];
  if (!MODULES.some((m) => m.id === p.module)) return null;
  // key: a fresh task when moving from one module's task to another
  if (task.kind === 'teach') return <Teach key={p.module} {...p} task={task} />;
  if (task.kind === 'final') return <Final key={p.module} {...p} task={task} />;
  return <Choose key={p.module} {...p} task={task} />;
}

/** Bonus activity: what is safe to paste into an AI. */
export const PrivacyCheck = (p: PageProps) => <Choose {...p} module={5} task={PRIVACY_TASK} bonus={{ item: 'bonus.privacy', label: 'Bonus' }} />;
