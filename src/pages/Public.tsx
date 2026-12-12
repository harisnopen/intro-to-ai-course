// Pages anyone can open without a code: the page for companies and the certificate check.
import { lang, locale, t } from '../i18n';
import { useEffect, useRef, useState } from 'preact/hooks';
import { api } from '../api';
import { MiraHead, MiraStage, type MiraHandle } from '../components/Mira';
import { Badge, ReadyBadge } from '../components/Badge';
import { Faq, Footer, Head, Ic, LangToggle, Ticks, jump } from '../components/marketing';
import { speak, type Speaking } from '../components/speech';
import { Brand, Link } from '../components/ui';
import { COURSES, COURSE_IDS, MODULES } from '../shared/course';

const DEMO = t("Hello. I'm Mira. I guide your customers through six short modules, answer their questions, and cheer them on to their certificate.");

const SWATCHES: [string, string][] = [['Indigo', '#3D3AED'], ['Green', '#0B7A4B'], ['Orange', '#C2410C'], ['Blue', '#0B5ED7']];
// Made-up numbers for the dashboard picture. Marked as an example on the page.
const SAMPLE = { out: 500, used: 412, done: 268, steps: [412, 388, 351, 322, 297, 281, 268] };
const FAQ: [string, string][] = [
  ['How do our customers get their code?', 'However suits you: in an email, printed on a card, on a receipt or at an event. Each code is for one person, on their own devices.'],
  ['What data do you hold about our customers?', 'Almost none. Learners have no account and we never store their name. You see totals, never individuals.'],
  ['Do codes expire?', 'Only if you want them to. You can set a last day to start for a batch. Once someone has started, their code keeps working.'],
  ['Can we see who finished?', 'No, by design. You see how many people started and finished, and where they stopped. Learners can show you their certificate if they choose.'],
];

export function Companies() {
  const [contact, setContact] = useState<{ email: string | null; price: string | null }>({ email: null, price: null });
  const [form, setForm] = useState({ company: '', name: '', email: '', codes: '', message: '' });
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [word, setWord] = useState(-1);
  const [color, setColor] = useState(SWATCHES[0][1]);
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
    talking.current.done.then(() => { mira.current?.setSpeaking(false); setWord(-1); });
  }
  const stepNames = ['Entered a code', ...[1, 2, 3, 4, 5].map((n) => t('Module {n}', { n })), 'Certificate'];

  return (
    <div class="lp">
      <div class="lp-wrap lp-body">
        <nav class="lp-nav" aria-label="Page">
          <div class="row" style={{ gap: '12px', alignItems: 'center' }}><Link to="/" class="brand"><i />Intro to AI</Link><span class="lp-tag">For companies</span></div>
          <div class="lp-links">
            <a class="jump" href="#how" onClick={jump('how')}>How it works</a>
            <a class="jump" href="#brand" onClick={jump('brand')}>Your brand</a>
            <a class="jump" href="#impact" onClick={jump('impact')}>Impact</a>
            <a class="jump" href="#pricing" onClick={jump('pricing')}>Pricing</a>
            <LangToggle />
            <Link to="/sponsor" class="plain">Sponsor sign-in</Link>
            <a class="btn small" href="#request" onClick={jump('request')}>Request codes</a>
          </div>
        </nav>

        <div class="lp-top light">
          <div class="col lp-pitch">
            <h1>Give your customers a head start with AI</h1>
            <p class="lede">A friendly beginner course you gift as part of your social responsibility programme. You hand out access codes. Your customers learn at their own pace with Mira, an AI guide who talks with them.</p>
            <div class="row" style={{ gap: '12px' }}>
              <a class="btn" href="#request" onClick={jump('request')}>Request codes<Ic d="arrow" size={18} width={2} /></a>
              <button class="btn ghost" onClick={demo}><Ic d="play" size={18} width={2} />Hear Mira</button>
            </div>
            <Ticks items={['Your logo and colour on the course', 'No personal data to handle', 'English and Greek']} />
          </div>

          <div class={`lp-show ${word >= 0 ? 'talking' : ''}`}>
            <MiraStage greet="wave" handle={(h) => { mira.current = h; }}>
              <div class="lp-yours" aria-hidden="true"><span class="lp-slot">Your logo</span><span>brings you this course</span></div>
              <div class="over"><div class="caption" aria-live="polite"><p>{word >= 0 && DEMO.split(' ').map((w, i) => <span class={`w ${i <= word ? 'on' : ''}`}>{w} </span>)}</p></div></div>
            </MiraStage>
            <div class="lp-impact" aria-hidden="true">
              <div class="r between"><b>Your impact</b><span class="lp-tag grey">Example data</span></div>
              <div class="r" style={{ gap: '20px' }}><div class="col" style={{ gap: 0 }}><b class="big" data-keep>{SAMPLE.used}</b><small>codes used</small></div><div class="col" style={{ gap: 0 }}><b class="big good" data-keep>{SAMPLE.done}</b><small>finished the course</small></div></div>
              <div class="mini">{SAMPLE.steps.map((v) => <i style={{ height: `${(v / SAMPLE.used) * 100}%` }} />)}</div>
            </div>
            <div class="lp-ticket" aria-hidden="true" data-keep><small>{t('Access code')}</small><b>ABCD-EFGH-JKMN</b></div>
          </div>
        </div>

        <section id="how" class="lp-sec">
          <Head eyebrow="How it works" title="Three steps. No IT project." sub="Nothing to install and no customer list to share with us. You hand out codes; we do the rest." />
          <div class="lp-three">
            {([['card', 'You get codes', 'We create a batch of access codes for you, as many as you need, with your logo on the course.'],
              ['send', 'You hand them out', 'By email, on a card, at an event. A ready-made launch kit gives you the words and a printable poster.'],
              ['chart', 'You see the impact', 'A private dashboard shows codes used, modules finished and learner feedback. No personal data.']] as const)
              .map(([icon, h, p], i) => <div class="card"><div class="r between"><span class="lp-ico big"><Ic d={icon} size={26} /></span><b class="no" data-keep>{i + 1}</b></div><h3>{h}</h3><p class="muted">{p}</p></div>)}
          </div>
        </section>

        <section id="brand" class="lp-sec">
          <Head eyebrow="Your brand" title="It looks like your gift, because it is" sub="Your customers see your name from the first screen to the certificate." />
          <div class="card lp-brand">
            <div class="lp-preview" style={{ '--accent': color }} aria-hidden="true">
              <div class="r between"><small class="k">What your customer sees</small><span class="lp-slot">Your logo</span></div>
              <div class="card">
                <small class="k" style={{ color: 'var(--accent)' }}>{t('Module {n} of 6', { n: 3 })}</small>
                <b class="t">{MODULES[2].title}</b>
                <span class="bar"><i /></span>
                <div class="row" style={{ gap: '10px' }}><span class="fake">Continue with Mira</span><span class="fake line">Open the playground</span></div>
              </div>
              <div class="say"><MiraHead size={60} /><p>“Welcome! [YOUR COMPANY] is happy to offer you this course. Enjoy getting to know AI.”</p></div>
              <div class="card rowy"><div class="r"><ReadyBadge size={52} /><div class="col" style={{ gap: '2px' }}><small class="k">On every certificate</small><b>Made possible by</b></div></div><span class="lp-slot">Your logo</span></div>
            </div>
            <div class="col lp-opts">
              <div class="opt"><span class="lp-ico"><Ic d="spark" /></span><div class="col"><h3>Your logo</h3><p class="muted">On the course home, on a badge Mira wears, and on every certificate.</p></div></div>
              <div class="opt"><span class="lp-ico"><Ic d="hand" /></span><div class="col"><h3>Your colour</h3><p class="muted">Buttons and highlights follow your brand colour. Try one:</p>
                <div class="swatches" role="group" aria-label="Example colours">{SWATCHES.map(([name, c]) => <button type="button" aria-label={name} aria-pressed={color === c} style={{ background: c, color: c }} onClick={() => setColor(c)} />)}</div></div></div>
              <div class="opt"><span class="lp-ico"><Ic d="chat" /></span><div class="col"><h3>Your welcome</h3><p class="muted">Mira shows and reads your message the moment a customer enters the code.</p></div></div>
              <div class="opt"><span class="lp-ico"><Ic d="cal" /></span><div class="col"><h3>Your choice of short courses</h3><p class="muted">Switch on the follow-up courses that fit your audience.</p>
                <div class="toggles" aria-hidden="true">{COURSE_IDS.map((id, i) => <span class={i < 2 ? 'on' : ''}><i />{COURSES[id].title}</span>)}</div></div></div>
            </div>
          </div>
        </section>

        <section class="lp-sec">
          <Head eyebrow="The course" title="What your customers learn" sub="Beginner level, no jargon. Built for people who have never used an AI tool." />
          <div class="lp-two">
            <div class="card">
              <h3>Six modules</h3>
              <ul class="lp-list">{MODULES.map((m) => <li><Badge n={m.id} size={48} /><div class="col" style={{ gap: '2px' }}><b>{m.title}</b><small class="muted">{m.meta}</small></div></li>)}</ul>
            </div>
            <div class="col" style={{ gap: '20px' }}>
              <div class="card" style={{ flex: 1 }}>
                <h3>What each learner gets</h3>
                <Ticks items={['Short lessons presented by Mira, with the words on screen', 'Voice conversations with Mira, in English or Greek', 'A hands-on task in every module', 'A safe playground with a real AI', 'Badges, daily practice and optional reminders', 'A certificate that carries your name']} />
              </div>
              <div class="card night lp-fin"><ReadyBadge size={80} /><div class="col" style={{ gap: '6px' }}><b>They finish with a certificate</b><span class="muted">It names you as the sponsor and carries a link anyone can check.</span></div></div>
            </div>
          </div>
        </section>

        <section id="impact" class="lp-band night">
          <div class="col" style={{ gap: '24px', flex: '1 1 380px' }}>
            <Head eyebrow="Impact" title="See the impact, not the people" sub="A private dashboard, opened with a sign-in link sent to your email." />
            <Ticks items={['See where learners stop, module by module', 'Download the report as a spreadsheet', 'Set a last day to start for each batch of codes', 'Withdraw unused codes and put them back', 'Learners stay anonymous: no names, no emails']} />
          </div>
          <div class="lp-dash" aria-hidden="true">
            <div class="r between"><b>Your dashboard</b><span class="lp-tag dark">Example data</span></div>
            <div class="trio">{([['Handed out', SAMPLE.out], ['Used', SAMPLE.used], ['Finished', SAMPLE.done]] as const).map(([l, v]) => <div><small>{l}</small><b data-keep>{v}</b></div>)}</div>
            <div class="col" style={{ gap: '10px' }}>
              <small class="k">How far learners got</small>
              {SAMPLE.steps.map((v, i) => <div class="bar3"><span>{stepNames[i]}</span><span class="track"><i style={{ width: `${(v / SAMPLE.used) * 100}%` }} /></span><b data-keep>{v}</b></div>)}
            </div>
            <div class="r between"><span class="muted">{t('Learner rating: {n} out of 5', { n: lang === 'el' ? '4,6' : '4.6' })}</span><span class="dl"><Ic d="down" size={16} width={2} />Download report</span></div>
          </div>
        </section>

        <section id="pricing" class="lp-sec">
          <Head eyebrow="Pricing" title="One price per code. Everything included." />
          <div class="lp-price">
            <div class="card">
              <span class="eyebrow">Per access code</span>
              <p class="price"><span data-keep>{contact.price || '[YOUR PRICE PER CODE AND VOLUME DISCOUNTS]'}</span></p>
              <hr />
              <Ticks items={['Your logo, colour and welcome message', 'The launch kit: email text and a printable poster', 'The impact dashboard and report', 'English and Greek, on any device', 'Codes keep working once a learner has started']} />
              {contact.email && <p class="muted" style={{ marginTop: 'auto' }}>Or write to us: <a href={`mailto:${contact.email}`}>{contact.email}</a></p>}
            </div>
            <form id="request" class="card lp-request" onSubmit={submit}>
              <div class="col" style={{ gap: '6px' }}><h3>Request codes</h3><p class="muted">Tell us roughly what you need and we will reply by email.</p></div>
              {sent
                ? <p role="status" style={{ fontSize: '17px' }}>{contact.email ? t('Thank you. We have your request and will reply by email from {email}.', { email: contact.email }) : 'Thank you. We have your request and will reply by email.'}</p>
                : <>
                  <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 220px), 1fr))', gap: '14px' }}>
                    <div class="col" style={{ gap: '6px' }}><label for="rc">Company</label><input id="rc" class="field" required maxLength={120} autocomplete="organization" value={form.company} onInput={set('company')} /></div>
                    <div class="col" style={{ gap: '6px' }}><label for="rn">Your name</label><input id="rn" class="field" required maxLength={80} autocomplete="name" value={form.name} onInput={set('name')} /></div>
                    <div class="col" style={{ gap: '6px' }}><label for="re">Work email</label><input id="re" class="field" type="email" required maxLength={160} autocomplete="email" value={form.email} onInput={set('email')} /></div>
                    <div class="col" style={{ gap: '6px' }}><label for="rq">How many codes (roughly)</label><input id="rq" class="field" type="number" min={1} value={form.codes} onInput={set('codes')} /></div>
                  </div>
                  <div class="col" style={{ gap: '6px' }}><label for="rm">Anything we should know (optional)</label><textarea id="rm" class="field" maxLength={1000} value={form.message} onInput={set('message')} /></div>
                  {error && <p class="error" role="alert">{error}</p>}
                  <button class="btn" style={{ alignSelf: 'flex-start' }} disabled={busy}>{busy ? 'Sending' : 'Send request'}{!busy && <Ic d="arrow" size={18} width={2} />}</button>
                </>}
            </form>
          </div>
        </section>

        <section class="lp-sec">
          <Head eyebrow="Questions" title="What companies ask us" />
          <Faq items={FAQ} two />
        </section>

        <Footer company />
      </div>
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
