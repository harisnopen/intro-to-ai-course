// The Help button on every page: a support assistant (an ElevenLabs agent) that answers questions about
// using the platform, by typing or by voice. If Pointline is switched on, the assistant can also point at
// things on the page, but only after the visitor allows it in Pointline's own prompt.
import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { lang, t } from '../i18n';
import { Link } from './ui';

type Line = { me: boolean; text: string };
type Session = { endSession(): Promise<void>; sendUserMessage(text: string): void; sendContextualUpdate(text: string): void };

// ---- Pointline: lets the help assistant see the layout of the page and point at things ----
// There is one Help widget, ours. Pointline's script is loaded without its own floating button
// ("data-manual") when a help conversation starts, and only its consent prompts and highlights are shown.
// The assistant gets a six-digit code from Pointline (through MCP) and says it; the page joins with that
// code by itself, and the visitor still has to press Allow in Pointline's prompt.
type Screen = { join(code: string): unknown; stop?(): unknown; unmount?(): unknown };
type PointlineSdk = { mount(options: Record<string, unknown>): Screen };
let screen: Promise<Screen | null> | undefined;

/** Pointline draws inside its own box on the page; its launcher button is hidden there, everything else stays. */
function hideLauncher() {
  const root = document.querySelector('[data-browsemcp-root]')?.shadowRoot;
  if (!root) return;
  const hide = () => root.querySelectorAll<HTMLElement>('[data-browsemcp="launcher"], [data-browsemcp="join"]').forEach((el) => { el.style.display = 'none'; });
  hide();
  new MutationObserver(hide).observe(root, { childList: true, subtree: true });
}

function loadPointline(): Promise<Screen | null> {
  return (screen ??= new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = 'https://app.pointline.ai/sdk.js'; s.async = true;
    s.setAttribute('data-manual', ''); s.setAttribute('data-locale', lang);
    s.onerror = () => resolve(null);
    s.onload = () => {
      try {
        const sdk = (window as unknown as { BrowseMCP?: PointlineSdk }).BrowseMCP;
        const handle = sdk?.mount({ locale: lang, onError: (e: unknown) => console.error('Pointline', e) }) ?? null;
        hideLauncher();
        resolve(handle);
      } catch (e) { console.error('Pointline could not start', e); resolve(null); }
    };
    document.head.appendChild(s);
  }));
}

/** "Your code is 4 8 2 - 9 1 3" -> "482913". Only a run of exactly six digits counts. */
export function screenCode(text: string): string | null {
  const m = text.replace(/(\d)[\s.\-–,]+(?=\d)/g, '$1').match(/(?<!\d)\d{6}(?!\d)/);
  return m ? m[0] : null;
}

export function Support() {
  const [on, setOn] = useState<{ support: boolean; pointline: boolean } | null>(null);
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<'' | 'text' | 'voice'>('');
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const session = useRef<Session>();
  const joined = useRef(new Set<string>());   // screen-help codes already used in this conversation
  const log = useRef<HTMLDivElement>(null);

  useEffect(() => { api.contact().then((c) => setOn({ support: c.support, pointline: c.pointline })).catch(() => {}); return () => { void session.current?.endSession().catch(() => {}); }; }, []);
  useEffect(() => { log.current?.scrollTo({ top: log.current.scrollHeight }); }, [lines]);

  async function start(kind: 'text' | 'voice') {
    setBusy(true); setError('');
    try {
      const { token } = await api.supportSession();
      if (on?.pointline) void loadPointline();
      const { Conversation } = await import('@elevenlabs/client');
      const conv = await Conversation.startSession({
        conversationToken: token,
        connectionType: 'webrtc',
        textOnly: kind === 'text',
        overrides: lang === 'el' ? { agent: { language: 'el' } } : undefined,
        onMessage: (m) => {
          if (!m.message?.trim()) return;
          const mine = (m.role ?? m.source) === 'user';
          setLines((l) => [...l, { me: mine, text: m.message.trim() }]);
          // when the assistant gives a screen-help code, connect this page with it straight away
          const code = !mine && on?.pointline ? screenCode(m.message) : null;
          if (code && !joined.current.has(code)) { joined.current.add(code); void loadPointline().then((p) => { try { p?.join(code); } catch (e) { console.error('Pointline join failed', e); } }); }
        },
        onDisconnect: () => { session.current = undefined; setMode(''); },
        onError: (message) => console.error('Support assistant error', message),
      } as Parameters<typeof Conversation.startSession>[0]);
      session.current = conv as unknown as Session;
      // tell the assistant where the visitor is, so "this page" means something; nothing personal is sent
      session.current.sendContextualUpdate(`The visitor is on the page "${location.pathname.replace(/[0-9a-f]{16,}/gi, '…')}" and uses the site in ${lang === 'el' ? 'Greek' : 'English'}.`);
      setMode(kind);
    } catch (e) {
      console.error(e);
      setError((e as { status?: number }).status ? (e as Error).message : kind === 'voice' ? 'The assistant could not use your microphone. Allow it in your browser, or chat by typing.' : 'The assistant is not available right now. Please try again later.');
    }
    setBusy(false);
  }
  function stop() {
    const s = session.current; session.current = undefined; void s?.endSession().catch(() => {}); setMode('');
    // ending the conversation also ends screen help
    joined.current.clear(); void screen?.then((p) => { try { p?.stop?.(); } catch { /* already stopped */ } });
  }
  function send(e: Event) {
    e.preventDefault();
    const mine = text.trim();
    if (!mine || !session.current) return;
    session.current.sendUserMessage(mine); setLines((l) => [...l, { me: true, text: mine }]); setText('');
  }

  if (!on?.support) return null;
  return (
    <div class="support no-print">
      {open && (
        <div class="panel" role="dialog" aria-label={t('Help')}>
          <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'nowrap' }}>
            <b style={{ fontFamily: 'var(--display)', fontSize: '18px' }}>Help</b>
            <button class="plain" onClick={() => { stop(); setOpen(false); }}>Close</button>
          </div>
          {!mode && (
            <div class="col" style={{ gap: '12px' }}>
              <p style={{ margin: 0 }}>Ask our help assistant about access codes, the course, certificates or your sponsor dashboard. It is an AI, not a person.</p>
              <p class="muted" style={{ margin: 0, fontSize: '13px' }}>What you type or say goes to our provider, ElevenLabs, to answer you, and may be kept there. Do not share your access code or private details.{on.pointline ? ` ${t('If you allow it when asked, the assistant can also see the layout of this page and point at things on it.')}` : ''} <Link to="/legal/privacy">Privacy policy</Link></p>
              <div class="row" style={{ gap: '8px' }}>
                <button class="btn" disabled={busy} onClick={() => start('text')}>Chat by typing</button>
                <button class="btn ghost" disabled={busy} onClick={() => start('voice')}>Talk instead</button>
              </div>
            </div>
          )}
          {mode && (
            <>
              <div class="chatlog" ref={log} aria-live="polite" style={{ maxHeight: '300px', minHeight: '120px' }}>
                {lines.length === 0 && <div class="bubble muted">{mode === 'voice' ? 'Listening. Just say what you need.' : 'Type your question below.'}</div>}
                {lines.map((l) => <div class={`bubble ${l.me ? 'me' : ''}`} data-keep>{l.text}</div>)}
              </div>
              <form class="row" style={{ gap: '8px', flexWrap: 'nowrap' }} onSubmit={send}>
                <label for="sup" style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>Your question</label>
                <input id="sup" class="field" style={{ flex: 1, minWidth: 0 }} value={text} maxLength={400} placeholder="Your question" onInput={(e) => setText((e.target as HTMLInputElement).value)} />
                <button class="btn" disabled={!text.trim()}>Send</button>
              </form>
              <button class="plain" style={{ alignSelf: 'flex-start' }} onClick={stop}>End this conversation</button>
            </>
          )}
          {error && <p class="error" role="alert">{error}</p>}
        </div>
      )}
      <button class="fab" onClick={() => setOpen(!open)} aria-expanded={open}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 114 2c-.8.6-1.5 1.1-1.5 2.2M12 17h.01" /></svg>
        Help
      </button>
    </div>
  );
}
