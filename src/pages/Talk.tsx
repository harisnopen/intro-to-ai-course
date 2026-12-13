// Talk to Mira out loud: an open chat about AI, or a role-play where she plays someone you need to talk to.
//
// Three ways to hold the conversation, best first:
//   1. Live: an ElevenLabs agent. One tap starts a real back-and-forth; she hears you and you can interrupt.
//   2. Tap to talk: the browser turns your speech into text, our AI answers, and Mira speaks the answer.
//   3. Typing, which is always there.
import { useEffect, useRef, useState } from 'preact/hooks';
import { api, ApiError } from '../api';
import { MiraStage, type MiraHandle } from '../components/Mira';
import { prime, speak, type Speaking } from '../components/speech';
import { Back, Link } from '../components/ui';
import { ROLEPLAYS, type RoleplayId } from '../shared/course';
import type { PageProps } from '../main';
import { lang, speechLocale, t } from '../i18n';

type Scene = 'chat' | RoleplayId;
type Line = { me: boolean; text: string };
type Phase = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking';
type Live = { endSession(): Promise<void>; getOutputVolume(): number; sendUserMessage(text: string): void };
type Recognition = { lang: string; interimResults: boolean; onresult: (e: { results: { 0: { transcript: string } }[] }) => void; onend: () => void; onerror: () => void; start(): void; stop(): void };
const Recogniser = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
const canHear = () => Boolean(Recogniser.SpeechRecognition ?? Recogniser.webkitSpeechRecognition);

const CHAT_OPENING = "Hi, I'm Mira. Ask me anything about AI.";
const opening = (s: Scene) => t(s === 'chat' ? CHAT_OPENING : ROLEPLAYS[s].opening);

export function Talk({ me, setMe }: PageProps) {
  const [scene, setScene] = useState<Scene>('chat');
  const [lines, setLines] = useState<Line[]>([]);
  const [phase, setPhase] = useState<Phase>('idle');
  const [liveOn, setLiveOn] = useState(false);
  const [liveOff, setLiveOff] = useState('');    // why live voice is not available, once we know
  const [text, setText] = useState('');
  const [tip, setTip] = useState('');
  const [error, setError] = useState('');
  const mira = useRef<MiraHandle>();
  const live = useRef<Live>();
  const talking = useRef<Speaking>();
  const ear = useRef<Recognition>();
  const meter = useRef(0);
  const ending = useRef(false);   // we are closing the live conversation ourselves
  const linesRef = useRef<Line[]>([]); linesRef.current = lines;
  const sceneRef = useRef<Scene>(scene); sceneRef.current = scene;
  const log = useRef<HTMLDivElement>(null);

  const add = (line: Line) => setLines((l) => [...l, line]);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines, tip]);

  function quiet() {
    cancelAnimationFrame(meter.current);
    talking.current?.stop(); ear.current?.stop();
    const session = live.current; live.current = undefined; if (session) ending.current = true;
    session?.endSession().catch(() => {});
    setLiveOn(false); setPhase('idle'); mira.current?.setSpeaking(false);
  }
  useEffect(() => quiet, []);
  // she looks up while thinking, leans in while listening
  useEffect(() => { mira.current?.mood(phase === 'listening' ? 'listening' : phase === 'thinking' || phase === 'connecting' ? 'thinking' : 'idle'); }, [phase]);

  function choose(next: Scene) { quiet(); setScene(next); setLines([]); setTip(''); setError(''); }

  // ---- 1. live conversation ----
  async function startLive(): Promise<boolean> {
    talking.current?.stop(); mira.current?.setSpeaking(false);   // a typed answer she is still saying must not run into the live voice
    setPhase('connecting'); setError('');
    let session: { token: string; prompt: string; firstMessage: string };
    try {
      session = await api.talk(scene);
    } catch (e) {
      // not set up (501), today's allowance used (429) or ElevenLabs is down: fall back quietly
      setLiveOff(e instanceof ApiError && e.status === 429 ? e.message : 'live');
      setPhase('idle');
      return false;
    }
    try {
      const { Conversation } = await import('@elevenlabs/client');
      let heard = false, told = false, why = '';     // has Mira made a sound yet; have we reported a problem; the last error from ElevenLabs
      ending.current = false;
      const report = (reason: string) => { if (!told) { told = true; api.talkProblem(`${reason}${why ? ` (${why})` : ''}; language ${lang}; scene ${scene}`).catch(() => {}); } };
      const conv = await Conversation.startSession({
        conversationToken: session.token,
        connectionType: 'webrtc',
        overrides: { agent: { prompt: { prompt: session.prompt }, firstMessage: session.firstMessage, ...(lang === 'el' ? { language: 'el' as const } : {}) } },
        onMessage: (m) => { if (m.message?.trim()) add({ me: (m.role ?? m.source) === 'user', text: m.message.trim() }); },
        onModeChange: ({ mode }) => { const speaking = mode === 'speaking'; if (speaking) heard = true; setPhase(speaking ? 'speaking' : 'listening'); mira.current?.setSpeaking(speaking); },
        onDisconnect: (details) => {
          if (live.current) { live.current = undefined; cancelAnimationFrame(meter.current); setLiveOn(false); setPhase('idle'); mira.current?.setSpeaking(false); }
          if (heard || ending.current) return;
          // closed before Mira made a sound: it never really started. Carry on with tap to talk and typing.
          const d = details as { reason?: string; message?: string } | undefined;
          report(`closed before speaking: ${String(d?.message ?? d?.reason ?? 'no reason')}`);
          setLiveOff('live');
          setError('Live voice did not start this time. Tap the microphone to speak, or type below: Mira will still answer out loud.');
        },
        onError: (message) => { why = String(message).slice(0, 160); console.error('Live voice error', message); },
      });
      talking.current?.stop();   // and nothing that started while connecting
      live.current = conv as unknown as Live;
      setLiveOn(true); setPhase('listening');
      try { (conv as unknown as { setVolume?: (o: { volume: number }) => void }).setVolume?.({ volume: 1 }); } catch { /* older versions */ }
      // connected, yet no sound after a while: tell the learner what to do, and tell the owner
      setTimeout(() => {
        if (live.current !== (conv as unknown as Live) || heard) return;
        report('connected but no sound for 10 seconds');
        setError('If you cannot hear Mira, check that your sound is on. You can also tap the button to end, then type below.');
      }, 10000);
      const tick = () => { if (!live.current) return; try { const v = live.current.getOutputVolume(); if (v > 0.02) heard = true; mira.current?.level(v); } catch { /* not ready yet */ } meter.current = requestAnimationFrame(tick); };
      tick();
      return true;
    } catch (e) {
      // most often: the microphone was refused
      console.error(e);
      setError('Mira could not use your microphone. Allow it in your browser, or type instead.');
      setPhase('idle');
      return false;
    }
  }

  // ---- 2 and 3. one turn at a time, by voice or by typing ----
  async function turn(said: string) {
    const mine = said.trim();
    if (!mine) { setPhase('idle'); return; }
    if (live.current) { live.current.sendUserMessage(mine); add({ me: true, text: mine }); return; }
    talking.current?.stop(); mira.current?.setSpeaking(false);   // a new message cuts off the answer she was still saying
    const history = [...linesRef.current, { me: true, text: mine }];
    setLines(history); setPhase('thinking'); setError(''); setTip('');
    try {
      const r = await api.roleplay(sceneRef.current, history.map((l) => ({ role: l.me ? 'user' as const : 'assistant' as const, content: l.text })));
      add({ me: false, text: r.answer }); setMe({ ...me, aiLeftToday: r.aiLeftToday });
      setPhase('speaking'); mira.current?.setSpeaking(true);
      talking.current = speak(r.answer, { live: true, onWord: () => mira.current?.kick(0.5), onLevel: (v) => mira.current?.level(v) });
      const now = talking.current;
      now.done.then(() => { if (talking.current !== now) return; mira.current?.setSpeaking(false); setPhase((p) => (p === 'speaking' ? 'idle' : p)); });
    } catch (e) { setError((e as Error).message); setPhase('idle'); }
  }

  function hearOnce() {
    const Make = Recogniser.SpeechRecognition ?? Recogniser.webkitSpeechRecognition;
    if (!Make) return;
    talking.current?.stop(); mira.current?.setSpeaking(false);
    const r = new Make();
    r.lang = speechLocale; r.interimResults = false;
    let heard = '';
    r.onresult = (e) => { heard = e.results[0][0].transcript; };
    r.onend = () => { ear.current = undefined; if (heard) turn(heard); else setPhase('idle'); };
    r.onerror = () => { ear.current = undefined; setPhase('idle'); };
    ear.current = r; setPhase('listening');
    try { r.start(); } catch { setPhase('idle'); }
  }

  const [asking, setAsking] = useState(false);   // the agreement to send the microphone sound to ElevenLabs
  const agreed = () => { try { return localStorage.getItem('voiceOk') === '1'; } catch { return false; } };
  function agree(yes: boolean) {
    setAsking(false);
    if (yes) { try { localStorage.setItem('voiceOk', '1'); } catch { /* asked again next time */ } void mic(true); }
    else { setLiveOff('live'); if (canHear()) hearOnce(); }
  }

  async function mic(ok = false) {
    prime();   // inside the tap, so a spoken answer may be played a moment later
    if (liveOn) { quiet(); return; }                       // tap again to end a live conversation
    if (phase === 'listening') { ear.current?.stop(); return; }
    if (phase === 'connecting' || phase === 'thinking') return;
    if (!liveOff && !ok && !agreed()) { setAsking(true); return; }
    if (!liveOff && await startLive()) return;
    if (canHear()) hearOnce(); else setError('Speaking is not supported in this browser. Type your message below, or try Chrome or Safari.');
  }

  async function coach() {
    setError('');
    try {
      const r = await api.roleplay(scene, lines.map((l) => ({ role: l.me ? 'user' as const : 'assistant' as const, content: l.text })), true);
      setTip(r.answer); setMe({ ...me, aiLeftToday: r.aiLeftToday });
    } catch (e) { setError((e as Error).message); }
  }

  // three learner turns in a role-play count as having done the activity
  const mineCount = lines.filter((l) => l.me).length;
  useEffect(() => { if (scene !== 'chat' && mineCount === 3 && !me.done.includes('bonus.roleplay')) api.done('bonus.roleplay').then(setMe).catch(() => {}); }, [mineCount]);

  const role = scene === 'chat' ? null : ROLEPLAYS[scene];
  const status = { idle: role ? role.as : 'Mira is ready', connecting: 'Connecting', listening: 'Mira is listening', thinking: 'Mira is thinking', speaking: 'Mira is speaking' }[phase];
  const hint = liveOn ? 'Just talk. Tap to end.' : { idle: 'Tap to talk', connecting: 'One moment', listening: 'Listening… tap when done', thinking: 'One moment', speaking: 'Tap to reply' }[phase];

  return (
    <div class="page">
      <div class="top"><Back to="/home" label="Back to my course" />
        <div class="titles"><span class="eyebrow">Talk to Mira</span><h1>{role ? role.youAre : 'Ask out loud'}</h1></div>
      </div>
      <div class="row">
        <MiraStage greet="wave" class="grow" closeup handle={(h) => { mira.current = h; }} status={status}>
          <div class="talkbar">
            <button class={`mic ${liveOn || phase === 'listening' ? 'live' : ''} ${phase === 'connecting' || phase === 'thinking' ? 'busy' : ''}`} onClick={() => mic()}
              aria-label={liveOn ? 'End the conversation' : phase === 'listening' ? 'Stop listening' : 'Start talking'} aria-pressed={liveOn || phase === 'listening'}>
              {liveOn
                ? <svg width="30" height="30" viewBox="0 0 20 20" aria-hidden="true"><rect x="5" y="5" width="10" height="10" rx="2" fill="currentColor" /></svg>
                : <svg width="36" height="36" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><rect x="7" y="2" width="6" height="10" rx="3" /><path d="M4 10a6 6 0 0012 0M10 16v2" /></svg>}
            </button>
            <span class="hint" aria-live="polite">{hint}</span>
          </div>
        </MiraStage>

        <div class="col" style={{ flex: '2 1 340px' }}>
          <div class="card" style={{ flex: 1 }}>
            <h2 style={{ fontSize: '19px' }}>Conversation</h2>
            {role && <p class="muted" style={{ fontSize: '15px' }}><b style={{ color: 'var(--ink)' }}>The situation:</b> {role.scene}</p>}
            <div class="chatlog" ref={log} aria-live="polite">
              <div class="bubble">{opening(scene)} {lines.length === 0 && scene === 'chat' ? 'Tap the microphone and talk to me, or type below.' : ''}</div>
              {lines.map((l) => <div class={`bubble ${l.me ? 'me' : ''}`}>{l.text}</div>)}
              {phase === 'thinking' && <div class="bubble muted">…</div>}
              {tip && <div class="bubble" style={{ background: 'var(--accent-tint)', maxWidth: '100%' }}><b>Mira's tip.</b> {tip}</div>}
            </div>
            {asking && (
              <div class="privacy" role="alertdialog" aria-label="Live voice" style={{ flexDirection: 'column' }}>
                <span><b>Before you talk to Mira live.</b> Your microphone sound is sent to our voice provider, ElevenLabs, during the conversation, and it may keep a recording. Do not say private details. You can also type or tap to talk without this. <Link to="/legal/privacy">Privacy policy</Link></span>
                <div class="row" style={{ gap: '8px' }}><button class="btn" onClick={() => agree(true)}>I agree, start talking</button><button class="btn ghost" onClick={() => agree(false)}>No thanks</button></div>
              </div>
            )}
            {error && <p class="error" role="alert">{error}</p>}
            {liveOff && liveOff !== 'live' && <p class="muted" style={{ fontSize: '14px' }}>{liveOff}</p>}
            <form class="row" style={{ gap: '10px', marginTop: 'auto', flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); prime(); const t = text; setText(''); turn(t); }}>
              <label for="say" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>Type what you would say</label>
              <input id="say" class="field" style={{ flex: 1, minWidth: 0 }} value={text} maxLength={400} placeholder="Or type here" onInput={(e) => setText((e.target as HTMLInputElement).value)} />
              <button class="btn" disabled={!text.trim() || phase === 'thinking' || phase === 'connecting'}>Send</button>
            </form>
            {role && <div class="row" style={{ gap: '10px', alignItems: 'center' }}>
              <button class="btn ghost" style={{ minHeight: '44px' }} onClick={coach} disabled={mineCount === 0}>Ask Mira for a tip</button>
              <span class="muted" style={{ fontSize: '13px' }}>{me.aiLeftToday} AI answers left today</span>
            </div>}
          </div>

          <div class="card">
            <h2 style={{ fontSize: '17px' }}>Or practise a real situation</h2>
            <div class="col" style={{ gap: '8px' }}>
              {(Object.keys(ROLEPLAYS) as RoleplayId[]).map((k) => <button class="scene" aria-pressed={scene === k} onClick={() => choose(k)}>{ROLEPLAYS[k].plays}</button>)}
              <button class="scene" aria-pressed={scene === 'chat'} onClick={() => choose('chat')}>Just chat with Mira about AI</button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
