import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead, MiraStage, type MiraHandle } from '../components/Mira';
import { prime, speak, type Speaking } from '../components/speech';
import { CUES, IDEA_AT } from '../components/mira-cues';
import { PROPS, type PropName } from '../components/mira-props';
import type { Reaction } from '../components/Mira';
import { Link, StepTop } from '../components/ui';
import { MAX_PROMPT_CHARS, lessonOf, type CourseId } from '../shared/course';
import { lang, speechLocale, t } from '../i18n';
import type { PageProps } from '../main';

// Speaking a question to Mira uses the browser's own speech recognition, where it exists.
type Recognition = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void };
const Recogniser = (window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition });
const canListen = () => Boolean(Recogniser.SpeechRecognition ?? Recogniser.webkitSpeechRecognition);

export function Lesson({ me, setMe, module, course }: PageProps & { module: number; course?: CourseId }) {
  const L = lessonOf(lang, module, course), item = course ? `${course}.${module}.lesson` : `m${module}.lesson`;
  const clip = course ? `${course}-${module}` : `m${module}`, base = course ? `/course/${course}` : '';
  const [line, setLine] = useState(0);
  const [word, setWord] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(me.done.includes(item));
  const mira = useRef<MiraHandle>();
  const talking = useRef<Speaking>();
  const run = useRef(0);   // increases on every play or pause, so an old loop stops itself
  const [nudge, setNudge] = useState(false);   // the lesson has just ended: Mira points at the next step and it pulses
  const cues = course ? undefined : CUES[module], ideaAt = course ? undefined : IDEA_AT[module];
  /** What Mira does while she says a line: hold up an object, or make a gesture with empty hands. */
  function act(i: number) {
    const cue = cues?.[i] ?? null, prop = (PROPS as readonly string[]).includes(cue ?? '');
    mira.current?.show(prop ? (cue as PropName) : null);
    if (cue && !prop) mira.current?.react(cue as Reaction);
  }

  async function play(from: number) {
    const mine = ++run.current;
    talking.current?.stop();   // whatever she was saying, a spoken answer included, gives way to the lesson
    setPlaying(true); mira.current?.setSpeaking(true);
    for (let i = from; i < L.lines.length; i++) {
      setLine(i); setWord(-1); act(i);
      talking.current = speak(L.lines[i], { id: `${clip}-${i + 1}`, onWord: (w) => { setWord(w); mira.current?.kick(0.5); }, onLevel: (v) => mira.current?.level(v) });
      await talking.current.done;
      if (mine !== run.current) return;
      await new Promise((r) => setTimeout(r, 450));
      if (mine !== run.current) return;
    }
    setPlaying(false); mira.current?.setSpeaking(false); setEnded(true); mira.current?.show(null); mira.current?.react('cheer');
    setTimeout(() => { if (mine === run.current) { mira.current?.react('point'); setNudge(true); } }, 1300);
    api.done(item).then(setMe).catch(() => {});
  }
  function pause() { run.current++; talking.current?.stop(); setPlaying(false); mira.current?.setSpeaking(false); mira.current?.show(null); }
  useEffect(() => () => { run.current++; talking.current?.stop(); }, []);

  // Ask Mira
  const [chat, setChat] = useState<{ me: boolean; text: string }[]>([]);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [voiceOn, setVoiceOn] = useState(true);
  const [listening, setListening] = useState(false);
  useEffect(() => { mira.current?.mood(listening ? 'listening' : asking ? 'thinking' : 'idle'); }, [listening, asking]);
  const ear = useRef<Recognition>();

  async function ask(text: string) {
    prime();   // inside the tap, so the spoken answer may be played when it arrives
    const q = text.trim();
    if (!q || asking) return;
    if (playing) pause(); else { run.current++; talking.current?.stop(); mira.current?.setSpeaking(false); }   // a new question cuts off the answer she was still saying
    setQuestion(''); setAsking(true);
    const asked = run.current;   // if the learner presses play while waiting, the answer is shown but not spoken over the lesson
    setChat((c) => [...c, { me: true, text: q }]);
    try {
      const r = await api.ask(q, module, course);
      setChat((c) => [...c, { me: false, text: r.answer }]); setMe({ ...me, aiLeftToday: r.aiLeftToday });
      if (voiceOn && asked === run.current) {   // Mira says her answer out loud
        const mine = ++run.current;
        mira.current?.setSpeaking(true);
        talking.current = speak(r.answer, { live: true, onWord: () => mira.current?.kick(0.5), onLevel: (v) => mira.current?.level(v) });
        talking.current.done.then(() => { if (mine === run.current) mira.current?.setSpeaking(false); });
      }
    } catch (e) { setChat((c) => [...c, { me: false, text: (e as Error).message }]); }
    setAsking(false);
  }

  function listen() {
    if (listening) { ear.current?.stop(); return; }
    const Make = Recogniser.SpeechRecognition ?? Recogniser.webkitSpeechRecognition;
    if (!Make) return;
    if (playing) pause(); else { run.current++; talking.current?.stop(); mira.current?.setSpeaking(false); }
    const r = new Make();
    r.lang = speechLocale; r.interimResults = false;
    let heard = '';
    r.onresult = (e) => { heard = e.results[0][0].transcript; };
    r.onend = () => { setListening(false); if (heard) ask(heard); };
    r.onerror = () => setListening(false);
    ear.current = r; setListening(true);
    try { r.start(); } catch { setListening(false); }
  }

  const words = L.lines[line].split(' ');
  const reached = ended ? 99 : playing || word >= 0 ? line : -1;   // how far the lesson has got, for lighting up its ideas
  return (
    <div class="page">
      <StepTop me={me} module={module} course={course} step="lesson" eyebrow={t('Module {n} · Lesson', { n: module })} title={L.title} back={course ? base : '/home'} />
      <div class="row">
        <div class="col" style={{ flex: '2 1 520px' }}>
          <MiraStage handle={(h) => { mira.current = h; }} status={listening ? 'Mira is listening' : playing ? 'Mira is speaking' : 'Mira'}>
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
              <div class="row" style={{ gap: '8px' }}>{L.ideas.map((t, i) => <span class={`pill ${ideaAt && ideaAt[i] <= reached ? 'lit' : ''}`}>{t}</span>)}</div>
            </div>
            {ended ? <Link to={`${base}/task/${module}`} class={`btn ${nudge ? 'nudge' : ''}`}>Next: try it yourself</Link> : <Link to={`${base}/task/${module}`} class="btn ghost">Skip to the task</Link>}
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
            {chat.length === 0 && <div class="bubble">Anything unclear so far? Tap a question, type your own{canListen() ? ', or press the microphone and ask out loud' : ''}. There are no silly questions here.</div>}
            {chat.map((m) => <div class={`bubble ${m.me ? 'me' : ''}`}>{m.text}</div>)}
            {asking && <div class="bubble muted">Mira is thinking</div>}
          </div>
          <div class="col" style={{ gap: '8px' }}>
            <span class="muted" style={{ fontSize: '13px', fontWeight: 600 }}>People often ask</span>
            {L.suggested.map((q) => <button class="suggest" onClick={() => ask(q)} disabled={asking}>{q}</button>)}
          </div>
          <form class="row" style={{ gap: '10px', marginTop: 'auto', flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); ask(question); }}>
            <label for="ask" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>Your question for Mira</label>
            <input id="ask" class="field" style={{ flex: 1, minWidth: 0 }} value={question} maxLength={MAX_PROMPT_CHARS} placeholder={listening ? 'Listening…' : 'Type your question'}
              onInput={(e) => setQuestion((e.target as HTMLInputElement).value)} />
            {canListen() && (
              <button type="button" class="round" style={{ width: '52px', height: '52px', borderRadius: '12px', ...(listening ? { background: 'var(--accent)', color: '#fff', borderColor: 'var(--accent)' } : {}) }} onClick={listen} aria-pressed={listening} aria-label={listening ? 'Stop listening' : 'Ask with your voice'}>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2" width="6" height="10" rx="3" /><path d="M4 10a6 6 0 0012 0M10 16v2" /></svg>
              </button>
            )}
            <button class="btn" disabled={asking || !question.trim()}>Ask</button>
          </form>
        </div>
      </div>
    </div>
  );
}
