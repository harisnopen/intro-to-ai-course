import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead, MiraStage, type MiraHandle } from '../components/Mira';
import { speak, type Speaking } from '../components/speech';
import { Link, StepTop } from '../components/ui';
import { LESSON_3, MAX_PROMPT_CHARS } from '../shared/course';
import type { PageProps } from '../main';

const L = LESSON_3;

export function Lesson({ me, setMe }: PageProps) {
  const [line, setLine] = useState(0);
  const [word, setWord] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(me.done.includes('m3.lesson'));
  const mira = useRef<MiraHandle>();
  const talking = useRef<Speaking>();
  const run = useRef(0);   // increases on every play or pause, so an old loop stops itself

  async function play(from: number) {
    const mine = ++run.current;
    setPlaying(true); mira.current?.setSpeaking(true);
    for (let i = from; i < L.lines.length; i++) {
      setLine(i); setWord(-1);
      talking.current = speak(L.lines[i], { id: `m3-${i + 1}`, onWord: (w) => { setWord(w); mira.current?.kick(0.5); }, onLevel: (v) => mira.current?.level(v) });
      await talking.current.done;
      if (mine !== run.current) return;
      await new Promise((r) => setTimeout(r, 450));
      if (mine !== run.current) return;
    }
    setPlaying(false); mira.current?.setSpeaking(false); setEnded(true); mira.current?.hop();
    api.done('m3.lesson').then(setMe).catch(() => {});
  }
  function pause() { run.current++; talking.current?.stop(); setPlaying(false); mira.current?.setSpeaking(false); }
  useEffect(() => () => { run.current++; talking.current?.stop(); }, []);

  // Ask Mira
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  async function ask(text: string) {
    const q = text.trim();
    if (!q || asking) return;
    if (playing) pause();
    setQuestion(''); setAsking(true);
    setChat((c) => [...c, { me: true, text: q }]);
    try {
      const r = await api.ask(q);
      setChat((c) => [...c, { me: false, text: r.answer }]); setMe({ ...me, aiLeftToday: r.aiLeftToday });
      if (voiceOn) {   // Mira says her answer out loud
        const mine = ++run.current;
        mira.current?.setSpeaking(true);
        talking.current = speak(r.answer, { live: true, onWord: () => mira.current?.kick(0.5), onLevel: (v) => mira.current?.level(v) });
        talking.current.done.then(() => { if (mine === run.current) mira.current?.setSpeaking(false); });
      }
    } catch (e) { setChat((c) => [...c, { me: false, text: (e as Error).message }]); }
    setAsking(false);
  }

  const words = L.lines[line].split(' ');
  return (
    <div class="page">
      <StepTop me={me} step="lesson" eyebrow="Module 3 · Lesson" title={L.title} back="/home" />
      <div class="row">
        <div class="col" style={{ flex: '2 1 520px' }}>
          <MiraStage handle={(h) => { mira.current = h; }} status={playing ? 'Mira is speaking' : 'Mira'}>
            <div class="over">
              <div class="caption" aria-live="off">
                <p>{word < 0 && !playing && line === 0 ? 'Press play to start the lesson.' : words.map((w, i) => <span class={`w ${i <= word ? 'on' : ''}`}>{w} </span>)}</p>
              </div>
              <div class="controls">
                <button class="play" onClick={() => (playing ? pause() : play(ended && line === L.lines.length - 1 ? 0 : line))} aria-label={playing ? 'Pause' : 'Play'}>
                  {playing
                    ? <svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><rect x="1" y="1" width="4" height="14" rx="1" fill="#0F1728" /><rect x="9" y="1" width="4" height="14" rx="1" fill="#0F1728" /></svg>
                    : <svg width="16" height="18" viewBox="0 0 16 18" aria-hidden="true"><path d="M2 1.5v15l13-7.5z" fill="#0F1728" /></svg>}
                </button>
                <div class="bar" role="progressbar" aria-label="Lesson progress" aria-valuemin={0} aria-valuemax={L.lines.length} aria-valuenow={line + 1}><i style={{ width: `${((line + (playing || word >= 0 ? 1 : 0)) / L.lines.length) * 100}%` }} /></div>
                <span style={{ fontSize: '13px', color: 'var(--night-ink)' }}>{line + 1} of {L.lines.length}</span>
              </div>
            </div>
          </MiraStage>
          <div class="card" style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
            <div class="col" style={{ flex: '1 1 300px', gap: '10px' }}>
              <b style={{ fontSize: '15px' }}>Three ideas from this lesson</b>
              <div class="row" style={{ gap: '8px' }}>{L.ideas.map((t) => <span class="pill">{t}</span>)}</div>
            </div>
            {ended ? <Link to="/task" class="btn">Next: try it yourself</Link> : <Link to="/task" class="btn ghost">Skip to the task</Link>}
          </div>
        </div>

        <div class="card" style={{ flex: '1 1 320px' }}>
          <div class="row" style={{ alignItems: 'center', gap: '12px' }}>
            <MiraHead size={44} />
            <div style={{ flex: 1, minWidth: 0 }}><h2 style={{ fontSize: '19px' }}>Ask Mira</h2><span class="muted" style={{ fontSize: '13px' }}>She answers about this lesson. {me.aiLeftToday} answers left today.</span></div>
            <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px', fontSize: '14px' }} aria-pressed={voiceOn}
              onClick={() => { if (voiceOn) { run.current++; talking.current?.stop(); mira.current?.setSpeaking(false); } setVoiceOn(!voiceOn); }}>{voiceOn ? 'Voice on' : 'Voice off'}</button>
          </div>
          <div class="col" style={{ gap: '10px' }} aria-live="polite">
            {chat.length === 0 && <div class="bubble">Anything unclear so far? Tap a question, or type your own. There are no silly questions here.</div>}
            {chat.map((m) => <div class={`bubble ${m.me ? 'me' : ''}`}>{m.text}</div>)}
            {asking && <div class="bubble muted">Mira is thinking</div>}
          </div>
          <div class="col" style={{ gap: '8px' }}>
            <span class="muted" style={{ fontSize: '13px', fontWeight: 600 }}>People often ask</span>
            {L.suggested.map((q) => <button class="suggest" onClick={() => ask(q)} disabled={asking}>{q}</button>)}
          </div>
          <form class="row" style={{ gap: '10px', marginTop: 'auto' }} onSubmit={(e) => { e.preventDefault(); ask(question); }}>
            <label for="ask" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>Your question for Mira</label>
            <input id="ask" class="field" style={{ flex: 1, minWidth: 0 }} value={question} maxLength={MAX_PROMPT_CHARS} placeholder="Type your question"
              onInput={(e) => setQuestion((e.target as HTMLInputElement).value)} />
            <button class="btn" disabled={asking || !question.trim()}>Ask</button>
          </form>
        </div>
      </div>
    </div>
  );
}
