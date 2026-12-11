// Pages anyone can open without a code: the page for companies and the certificate check.
import { locale, t } from '../i18n';
import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MiraStage, type MiraHandle } from '../components/Mira';
import { speak, type Speaking } from '../components/speech';
import { Brand, LangSwitch, LegalLinks, Link } from '../components/ui';
import { MODULES } from '../shared/course';

const DEMO = t("Hello. I'm Mira. I guide your customers through six short modules, answer their questions, and cheer them on to their certificate.");

export function Companies() {
  const [contact, setContact] = useState<{ email: string | null; price: string | null }>({ email: null, price: null });
  const [form, setForm] = useState({ company: '', name: '', email: '', codes: '', message: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [word, setWord] = useState(-1);
  const mira = useRef<MiraHandle>();
  const talking = useRef<Speaking>();
  useEffect(() => { api.contact().then(setContact).catch(() => {}); return () => talking.current?.stop(); }, []);

  const set = (k: keyof typeof form) => (e: Event) => setForm({ ...form, [k]: (e.target as HTMLInputElement).value });
  async function submit(e: Event) {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.request({ ...form, codes: Number(form.codes) || undefined }); setSent(true); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }
  function demo() {
    talking.current?.stop(); mira.current?.setSpeaking(true);
    talking.current = speak(DEMO, { onWord: (i) => { setWord(i); mira.current?.kick(0.5); }, onLevel: (v) => mira.current?.level(v) });
    talking.current.done.then(() => mira.current?.setSpeaking(false));
  }

  return (
    <div class="page">
      <div class="top" style={{ justifyContent: 'space-between' }}><Brand /><div class="row" style={{ gap: '16px', alignItems: 'center' }}><LangSwitch /><Link to="/sponsor" class="plain">Sponsor sign-in</Link><Link to="/" class="btn ghost">I have a code</Link></div></div>

      <div class="row hero" style={{ alignItems: 'center', gap: '48px', padding: '24px 0' }}>
        <div class="col grow" style={{ gap: '20px' }}>
          <span class="eyebrow">For companies</span>
          <h1>Give your customers a head start with AI</h1>
          <p class="lede">A friendly, beginner-level course you gift to your customers as part of your social responsibility programme. You hand out access codes; they learn at their own pace with Mira, an AI guide who talks with them.</p>
          <div class="row" style={{ gap: '12px' }}>
            <a class="btn" href="#request">Request codes</a>
            <button class="btn ghost" onClick={demo}>Hear Mira</button>
          </div>
        </div>
        <MiraStage class="grow" handle={(h) => { mira.current = h; }} status="Mira, the course guide">
          <div class="over"><div class="caption"><p>{word < 0 ? 'Press “Hear Mira” to meet her.' : DEMO.split(' ').map((w, i) => <span class={`w ${i <= word ? 'on' : ''}`}>{w} </span>)}</p></div></div>
        </MiraStage>
      </div>

      <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {[
          ['1. You get codes', 'We create a batch of access codes for you, as many as you need, with your logo on the course.'],
          ['2. You hand them out', 'By email, on a card, at an event. A ready-made launch kit gives you the words and a poster.'],
          ['3. You see the impact', 'A private dashboard shows codes used, modules finished and learner feedback. No personal data.'],
        ].map(([t, d]) => <div class="card"><h2 style={{ fontSize: '19px' }}>{t}</h2><p class="muted" style={{ fontSize: '15px' }}>{d}</p></div>)}
      </div>

      <div class="row">
        <div class="card grow">
          <h2 style={{ fontSize: '22px' }}>What your customers learn</h2>
          <ol style={{ margin: 0, paddingLeft: '22px', display: 'flex', flexDirection: 'column', gap: '8px' }}>{MODULES.map((m) => <li><b>{m.title}</b></li>)}</ol>
          <p class="muted" style={{ fontSize: '15px' }}>Each module has a short lesson from Mira and a hands-on task. Learners practise with a real AI in a safe playground and finish with a certificate that carries your name.</p>
        </div>
        <div class="card grow">
          <h2 style={{ fontSize: '22px' }}>Pricing</h2>
          <p style={{ fontSize: '17px' }}><span data-keep>{contact.price || '[YOUR PRICE PER CODE AND VOLUME DISCOUNTS]'}</span></p>
          <p class="muted" style={{ fontSize: '15px' }}>Codes never expire for the learner once used. Every package includes your logo, a welcome message in your name, the launch kit and the impact report.</p>
          {contact.email && <p>Or write to us: <a href={`mailto:${contact.email}`}>{contact.email}</a></p>}
        </div>
      </div>

      <form id="request" class="card" onSubmit={submit}>
        <h2 style={{ fontSize: '22px' }}>Request codes</h2>
        {sent
          ? <p role="status" style={{ fontSize: '17px' }}>{contact.email ? t('Thank you. We have your request and will reply by email from {email}.', { email: contact.email }) : 'Thank you. We have your request and will reply by email.'}</p>
          : <>
            <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px' }}>
              <div class="col" style={{ gap: '6px' }}><label for="rc" style={{ fontSize: '14px', fontWeight: 600 }}>Company</label><input id="rc" class="field" required maxLength={120} autocomplete="organization" value={form.company} onInput={set('company')} /></div>
              <div class="col" style={{ gap: '6px' }}><label for="rn" style={{ fontSize: '14px', fontWeight: 600 }}>Your name</label><input id="rn" class="field" required maxLength={80} autocomplete="name" value={form.name} onInput={set('name')} /></div>
              <div class="col" style={{ gap: '6px' }}><label for="re" style={{ fontSize: '14px', fontWeight: 600 }}>Work email</label><input id="re" class="field" type="email" required maxLength={160} autocomplete="email" value={form.email} onInput={set('email')} /></div>
              <div class="col" style={{ gap: '6px' }}><label for="rq" style={{ fontSize: '14px', fontWeight: 600 }}>How many codes (roughly)</label><input id="rq" class="field" type="number" min={1} value={form.codes} onInput={set('codes')} /></div>
            </div>
            <div class="col" style={{ gap: '6px' }}><label for="rm" style={{ fontSize: '14px', fontWeight: 600 }}>Anything we should know (optional)</label><textarea id="rm" class="field" maxLength={1000} value={form.message} onInput={set('message')} /></div>
            {error && <p class="error" role="alert">{error}</p>}
            <button class="btn" style={{ alignSelf: 'flex-start' }} disabled={busy}>{busy ? 'Sending' : 'Send request'}</button>
          </>}
      </form>
      <LegalLinks />
    </div>
  );
}

const longDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });

export function Verify({ id, course }: { id: string; course?: string }) {
  const [state, setState] = useState<'loading' | 'bad' | Awaited<ReturnType<typeof api.verify>>>('loading');
  useEffect(() => { api.verify(id, course).then(setState).catch(() => setState('bad')); }, [id, course]);
  return (
    <div class="page narrow">
      <div class="top"><Brand /></div>
      {state === 'loading' ? <div aria-busy="true" /> : state === 'bad'
        ? <div class="card"><h1 style={{ fontSize: '24px' }}>We can't confirm this certificate</h1><p class="muted">{t('The number {id} does not match a completed course. Check the number printed on the certificate.', { id: id.toUpperCase() })}</p></div>
        : <div class="card" style={{ gap: '10px' }}>
            <span class="pill" style={{ alignSelf: 'flex-start', background: '#D7F5E6', color: 'var(--good-ink)', fontWeight: 600 }}>Certificate confirmed</span>
            <h1 style={{ fontSize: '28px' }}>{t('This certificate is genuine: {course}', { course: t(state.course) })}</h1>
            <p class="muted">Learners' names are not stored, so check that the number on the certificate matches the one below.</p>
            <p class="muted">{t('Completed on {date}', { date: longDate(state.finishedOn) })}{state.sponsor ? `, ${t('made possible by {name}', { name: state.sponsor })}` : ''}. {t('Certificate {id}', { id: state.certificateId })}.</p>
            <p style={{ color: '#333C52' }}>{state.about}</p>
          </div>}
    </div>
  );
}
