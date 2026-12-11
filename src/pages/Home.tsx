import { api } from '../api';
import { useEffect, useState } from 'preact/hooks';
import { Brand, CodeCard, LegalLinks, Link, Sponsor } from '../components/ui';
import { Badge, COURSE_LOOK, ReadyBadge } from '../components/Badge';
import { COURSES, MODULES, REQUIRED, WORLDS, courseItems, coursePath, dailyFor, lessonOf, moduleDone, nextItem, pathFor } from '../shared/course';
import type { PageProps } from '../main';
import { lang, locale, setLang, t } from '../i18n';

/** A small line icon for the menu. */
const ico = (d: string) => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={d} /></svg>;

/**
 * A calendar file with a repeating reminder that fits the learner's chosen pace.
 * It is made in the browser and saved to their own calendar: we never learn an email address or phone number.
 */
function reminderFile(pace: string | undefined) {
  const weekend = pace === 'weekend', long = pace === 'daily15';
  const first = new Date(Date.now() + 86400000);
  if (weekend) while (first.getDay() !== 6) first.setDate(first.getDate() + 1);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${first.getFullYear()}${pad(first.getMonth() + 1)}${pad(first.getDate())}`, hour = weekend ? '10' : '19';
  const title = t(weekend ? 'Intro to AI with Mira: this weekend\'s session' : long ? 'Intro to AI with Mira: 15 minutes' : 'Intro to AI with Mira: 5 minutes');
  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Intro to AI//Reminder//EN', 'BEGIN:VEVENT',
    `UID:reminder-${Date.now()}@${location.host}`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').slice(0, 15)}Z`,
    `DTSTART:${day}T${hour}0000`, `DURATION:PT${weekend ? 30 : long ? 15 : 5}M`,
    `RRULE:${weekend ? 'FREQ=WEEKLY;COUNT=8' : 'FREQ=DAILY;COUNT=30'}`,
    `SUMMARY:${title}`, `DESCRIPTION:${t('Continue your course')}: ${location.origin}`, `URL:${location.origin}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${title}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR',
  ];
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/calendar' }));
  link.download = 'intro-to-ai-reminder.ics';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 5000);
}

/**
 * "Remind me on this device": real notifications, where the browser supports them and the site has them set up.
 * (On an iPhone they work only after the site is added to the home screen; the calendar reminder always works.)
 */
function Reminders() {
  const [key, setKey] = useState<string | null>(null);
  const [on, setOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const able = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  useEffect(() => {
    if (!able) return;
    api.pushKey().then((r) => setKey(r.key)).catch(() => {});
    navigator.serviceWorker.getRegistration('/').then((reg) => reg?.pushManager.getSubscription()).then((sub) => setOn(Boolean(sub))).catch(() => {});
  }, []);
  if (!able || !key) return null;

  async function toggle() {
    setBusy(true); setNote('');
    try {
      if (on) {
        const reg = await navigator.serviceWorker.getRegistration('/'), sub = await reg?.pushManager.getSubscription();
        if (sub) { await api.pushOff(sub.endpoint).catch(() => {}); await sub.unsubscribe(); }
        setOn(false);
      } else {
        if ((await Notification.requestPermission()) !== 'granted') { setNote(t('Notifications are blocked for this site in your browser settings.')); setBusy(false); return; }
        const reg = await navigator.serviceWorker.register(`/sw.js?lang=${lang}`);
        await navigator.serviceWorker.ready;
        const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key! });
        await api.pushOn(sub.endpoint);
        setOn(true);
      }
    } catch (e) { console.error(e); setNote(t('Reminders could not be switched on here. The calendar reminder still works.')); }
    setBusy(false);
  }
  return (
    <>
      <button class="remind" onClick={toggle} disabled={busy} aria-pressed={on} title="At most one notification a day, and only on days you have not been here.">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 0112 0v5l2 2H4zM10 21h4" /></svg>
        {on ? 'Reminders are on. Turn off' : 'Remind me on this device'}
      </button>
      {note && <span class="muted" style={{ fontSize: '13px', flexBasis: '100%' }} role="status" data-keep>{note}</span>}
    </>
  );
}

/** Monday to Sunday of this week (the server's days), with the daily challenges done. */
function weekOf(done: string[]) {
  const now = new Date(), today = now.toISOString().slice(0, 10);
  const monday = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - ((now.getUTCDay() + 6) % 7) * 86400000;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday + i * 86400000), iso = d.toISOString().slice(0, 10);
    return { name: d.toLocaleDateString(locale ?? 'en-GB', { weekday: 'short', timeZone: 'UTC' }), done: done.includes(`daily.${iso}`), today: iso === today };
  });
}

const CTA = { lesson: 'Start the lesson', task: 'Try the task', playground: 'Open the playground' } as const;
const LINE = {
  lesson: 'Ready for the next one? It takes a few minutes, and I do most of the talking.',
  task: 'You have watched the lesson. Now try it yourself: it is quick and you get feedback straight away.',
  playground: 'Time to try it for real. Build a prompt and watch the answer change.',
} as const;

export function Home({ me }: PageProps) {
  const next = nextItem(me.done);
  const finished = !next;
  const nextModule = next ? Number(next.slice(1, 2)) : 0;
  const step = next ? (next.split('.')[1] as keyof typeof CTA) : 'lesson';
  const doneCount = REQUIRED.filter((i) => me.done.includes(i)).length;
  const about = me.prefs.world ? WORLDS[me.prefs.world].about : null;

  const today = new Date().toISOString().slice(0, 10), doneToday = me.done.includes(`daily.${today}`), week = weekOf(me.done);

  const [panel, setPanel] = useState<'' | 'code' | 'delete'>('');
  // the menu starts folded down to its icons; opening it is remembered on this device
  const [mini, setMini] = useState(() => { try { return localStorage.getItem('menu') !== 'full'; } catch { return true; } });   // folded unless the learner opened it
  function toggleMenu() { const next = !mini; setMini(next); setPanel(''); try { localStorage.setItem('menu', next ? 'mini' : 'full'); } catch { /* not remembered */ } }
  const [busy, setBusy] = useState(false);
  async function removeAll() {
    setBusy(true);
    try { await api.deleteMe(); try { localStorage.removeItem('firstName'); } catch { /* nothing saved */ } location.assign('/'); } catch { setBusy(false); }
  }
  async function signOut() { await api.logout().catch(() => {}); try { localStorage.removeItem('firstName'); } catch { /* nothing saved */ } location.assign('/'); }

  return (
    <div class="shell">
    <nav class={`side ${mini ? 'mini' : ''}`} aria-label="Course"><div class="in">
      <div class="side-top">
        <Brand />
        <button class="fold" onClick={toggleMenu} aria-expanded={!mini} aria-label={mini ? 'Show the menu' : 'Hide the menu'} title={mini ? 'Show the menu' : 'Hide the menu'}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><path d="M9 4v16" /><path d={mini ? 'M13.5 9.5L16 12l-2.5 2.5' : 'M16 9.5L13.5 12l2.5 2.5'} /></svg>
        </button>
      </div>
      <div class="links">
        <Link to="/home" class="on" title="My course">{ico('M3.5 11.5L12 4l8.5 7.5M6 10v10h12V10')}My course</Link>
        <Link to="/talk" title="Talk to Mira">{ico('M9 6a3 3 0 016 0v5a3 3 0 01-6 0zM5 11a7 7 0 0014 0M12 18v3')}Talk to Mira</Link>
        <Link to="/playground" title="Playground">{ico('M5 4h14a2 2 0 012 2v8a2 2 0 01-2 2h-7l-5 4v-4H5a2 2 0 01-2-2V6a2 2 0 012-2zM8 8l2.5 2L8 12M13 12h3')}Playground</Link>
        <Link to="/daily" title="Daily challenge">{ico('M5 5h14a2 2 0 012 2v12a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2zM3 10h18M8 3v4M16 3v4')}Daily challenge</Link>
        {me.sponsor.courses.length > 0 && <a href="#courses" title="Short courses">{ico('M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 21V5M9 7h6')}Short courses</a>}
        <a href="#badges" title="Badges">{ico('M12 3a6 6 0 100 12 6 6 0 000-12zM8.5 14l-1.5 7 5-3 5 3-1.5-7')}Badges</a>
        <Link to="/certificate" title="Certificate">{ico('M5 4h14v12H5zM8 8h8M8 11h5M9 16v4l3-2 3 2v-4')}Certificate</Link>
      </div>
      <div class="foot">
        <div class="links small" role="group" aria-label={t('My account')}>
          <span class="label">My account</span>
          <Link to="/welcome" title="My choices">{ico('M4 7h10M18 7h2M4 12h4M12 12h8M4 17h12M19 17h1M16 5v4M10 10v4M17.5 15v4')}My choices</Link>
          <button onClick={() => { if (mini) toggleMenu(); setPanel(panel === 'code' ? '' : 'code'); }} aria-expanded={panel === 'code'}>{ico('M14 10a4 4 0 10-3.5 3.97L8 16.5V19h2.5v-2H13v-2.5l1.03-1.03A4 4 0 0014 10zM15.5 8.5h.01')}My access code</button>
          <button onClick={signOut} title="Sign out">{ico('M10 4H6a2 2 0 00-2 2v12a2 2 0 002 2h4M15 8l4 4-4 4M19 12H9')}Sign out</button>
          <button class="danger" onClick={() => { if (mini) toggleMenu(); setPanel(panel === 'delete' ? '' : 'delete'); }} aria-expanded={panel === 'delete'}>{ico('M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6')}Delete my data</button>
        </div>
        <div class="langs" role="group" aria-label={t('Language')} data-keep>
          <button aria-pressed={lang === 'en'} lang="en" onClick={() => lang !== 'en' && setLang('en')}>English</button>
          <button aria-pressed={lang === 'el'} lang="el" onClick={() => lang !== 'el' && setLang('el')}>Ελληνικά</button>
        </div>
        {panel === 'code' && <CodeCard code={me.code} compact />}
        {panel === 'delete' && (
          <div class="codecard compact" role="alertdialog" aria-label="Delete my data">
            <span style={{ fontSize: '14px' }}><b>Delete everything saved about you?</b> Your progress, badges and certificate will be gone for good. This cannot be undone.</span>
            <div class="row" style={{ gap: '8px' }}>
              <button class="btn danger" disabled={busy} onClick={removeAll}>Yes, delete it all</button>
              <button class="btn ghost" onClick={() => setPanel('')}>Keep my data</button>
            </div>
          </div>
        )}
        {me.sponsor.name && <div class="by"><Sponsor me={me} /></div>}
        <LegalLinks />
      </div>
    </div></nav>
    <div class="page">

      <div class="row" style={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px' }}>
        <div class="col" style={{ gap: '4px' }}>
          <h1 style={{ fontSize: '32px', paddingTop: '32px' }}>{me.name ? t('Welcome back, {name}', { name: me.name }) : 'Welcome'}</h1>
          <p class="muted">{finished ? 'You finished the whole course.' : t('{n} of {total} modules done.', { n: MODULES.filter((m) => moduleDone(m.id, me.done)).length, total: MODULES.length })}</p>
        </div>
        {me.streak >= 2 && <span class="pill" style={{ background: '#D7F5E6', color: 'var(--good-ink)', fontWeight: 500 }}>{t('{n}-day learning streak', { n: me.streak })}</span>}
      </div>

      <div class="hero-next night">
        <div class="pic"><img src="/mira/mira-bust.webp" alt="" /></div>
        <div class="col" style={{ flex: '1 1 380px', gap: '14px', padding: '34px 38px', justifyContent: 'center' }}>
          <span class="eyebrow">{finished ? 'Course complete' : t('Up next with Mira · Module {n}', { n: nextModule })}</span>
          <h2 style={{ fontSize: '28px', lineHeight: 1.2 }}>{finished ? 'Your certificate is ready' : lessonOf(lang, nextModule).title}</h2>
          <p class="muted" style={{ maxWidth: '54ch' }}>“{finished ? 'Nicely done. Collect your certificate, and come back to the playground whenever you like.' : LINE[step]}”</p>
          <div class="row" style={{ gap: '16px', alignItems: 'center' }}>
            {finished
              ? <><Link to="/certificate" class="btn light">See my certificate</Link><Link to="/playground" class="btn" >Practise in the playground</Link></>
              : <Link to={pathFor(next!)} class="btn light">{CTA[step]}</Link>}
            {about && !finished && <span class="muted" style={{ fontSize: '14px' }}>Your examples: {about}</span>}
          </div>
        </div>
      </div>

      <div class="row" style={{ alignItems: 'flex-start' }}>
        <div class="col" style={{ flex: '2 1 480px' }}>
          <h2 style={{ fontSize: '20px' }}>Your path</h2>
          {MODULES.map((m) => {
            const done = moduleDone(m.id, me.done), isNext = m.id === nextModule;
            const started = m.steps.some((s) => me.done.includes(`m${m.id}.${s}`));
            const to = isNext ? pathFor(next!) : `/lesson/${m.id}`;
            return (
              <Link to={to} class={`module ${done ? 'done' : isNext || started ? 'live' : ''} ${isNext ? 'next' : ''}`}>
                <span class="n">{done ? <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" /></svg> : m.id}</span>
                <div class="col" style={{ gap: '2px' }}><b style={{ fontSize: '17px' }}>{m.title}</b><span class="muted" style={{ fontSize: '14px' }}>{m.meta}</span></div>
                <span class="s">{done ? 'Done' : isNext ? 'Up next' : started ? 'In progress' : 'Open'}</span>
              </Link>
            );
          })}
        </div>

        <div class="col" style={{ flex: '1 1 280px' }}>
          <div class="card" id="badges">
            <h2 style={{ fontSize: '18px' }}>Badges</h2>
            <div class="badges">
              {MODULES.map((m) => { const won = moduleDone(m.id, me.done); return <div class={`badge ${won ? 'won' : ''}`}><Badge n={m.id} earned={won} />{m.badge}<span style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>{won ? ', earned' : ', not yet earned'}</span></div>; })}
            </div>
            {finished && <Link to="/certificate" class="ready"><ReadyBadge size={64} /><div class="col" style={{ gap: '2px' }}><b>AI ready</b><span class="muted" style={{ fontSize: '13px' }}>All six earned. It is printed on your certificate.</span></div></Link>}
          </div>
          <div class="card">
            <h2 style={{ fontSize: '18px' }}>Your certificate</h2>
            <div class="mini-cert">
              <span>Certificate of completion</span>
              <b>Introduction to AI</b>
              <small>{me.name ? t('Awarded to {name}', { name: me.name }) : 'Awarded to you'}{me.sponsor.name ? `, ${t('with {name}', { name: me.sponsor.name })}` : ''}</small>
            </div>
            <div style={{ height: '8px', borderRadius: '999px', background: '#EEF0F4', overflow: 'hidden' }}><div style={{ width: `${(doneCount / REQUIRED.length) * 100}%`, height: '100%', background: 'var(--accent)' }} /></div>
            <p class="muted" style={{ fontSize: '14px' }}>{finished ? 'Earned. You can print it or save it as a PDF.' : t('{n} of {total} steps done. Finish all six modules to earn it.', { n: doneCount, total: REQUIRED.length })}</p>
            {finished && <Link to="/certificate" class="btn">Open certificate</Link>}
          </div>
        </div>
      </div>

      <section class="col">
        <div class="sec-head"><h2>Practise today</h2><span class="muted">Small things that keep the habit going</span></div>
        <div class="row" style={{ gap: '20px' }}>
          <div class="daily night">
            <div class="row" style={{ alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
              <span class="eyebrow">Daily challenge · 2 minutes</span>
              {me.streak >= 2 && <span class="pill mint">{t('{n}-day streak', { n: me.streak })}</span>}
            </div>
            <h3>{dailyFor(today)}</h3>
            <div class="week" role="img" aria-label={t('This week: {n} of 7 daily challenges done', { n: week.filter((d) => d.done).length })}>
              {week.map((d) => (
                <div class={d.done ? 'done' : d.today ? 'today' : ''}>
                  <i>{d.done && <svg width="16" height="16" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" /></svg>}</i>
                  <span data-keep>{d.name}</span>
                </div>
              ))}
            </div>
            <div class="row" style={{ alignItems: 'center', gap: '18px', marginTop: 'auto' }}>
              <Link to="/daily" class="btn light">{doneToday ? 'Do it again' : "Start today's challenge"}</Link>
              <span class="muted" style={{ fontSize: '14px' }}>{doneToday ? 'Done for today. A new one tomorrow.' : 'A new prompt every day'}</span>
            </div>
<div class="row" style={{ gap: '6px 20px' }}>
              <Reminders />
              <button class="remind" onClick={() => reminderFile(me.prefs.pace)} title="Saves a repeating reminder to your own calendar. We do not need your email or phone number.">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
              Add a reminder to my calendar
            </button>
            </div>
          </div>

          <div class="col acts">
            <Link to="/talk" class="act">
              <i style={{ background: 'var(--accent-tint)', color: 'var(--accent)' }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></svg></i>
              <div><b>Talk to Mira</b><span>Speak out loud, or rehearse a real conversation</span></div>
              <em style={{ background: 'var(--accent-tint)', color: 'var(--accent-ink)' }}>Voice</em>
            </Link>
            <Link to="/keep" class="act">
              <i style={{ background: '#FFE9D2', color: '#8A4B08' }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z" /><path d="M9 11h7M9 15h7M9 7h3" /></svg></i>
              <div><b>Something to keep</b><span>A recipe card, a poem or your own AI cheat sheet</span></div>
              <em style={{ background: '#FFE9D2', color: '#8A4B08' }}>Print it</em>
            </Link>
            <Link to="/privacy" class="act">
              <i style={{ background: '#D7F5E6', color: 'var(--good-ink)' }}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.500-3 8-7 10-4-2-7-5.500-7-10V6z" /><path d="M9 12l2 2 4-4" /></svg></i>
              <div><b>Privacy check</b><span>What is safe to paste into an AI, and what is not?</span></div>
              <em style={{ background: '#D7F5E6', color: 'var(--good-ink)' }}>{me.done.includes('bonus.privacy') ? 'Done' : '2 minutes'}</em>
            </Link>
          </div>
        </div>
      </section>

      {me.sponsor.courses.length > 0 && <section class="col" id="courses">
        <div class="sec-head"><h2>Short courses</h2><span class="muted">Three modules each, about 15 minutes, with their own certificate</span></div>
        <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
          {me.sponsor.courses.map((id) => {
            const c = COURSES[id], look = COURSE_LOOK[id], steps = courseItems(id);
            const n = steps.filter((i) => me.done.includes(i)).length, complete = n === steps.length;
            const next = steps.find((i) => !me.done.includes(i));
            return (
              <article class="course">
                <div class="band" style={{ background: look.tint }}>
                  <i style={{ color: look.ink }}>{look.icon}</i>
                  <em style={{ color: look.ink }}>{complete ? 'Certificate earned' : n > 0 ? 'In progress' : 'New'}</em>
                </div>
                <div class="body">
                  <h3>{c.title}</h3>
                  <p class="muted">{c.blurb}</p>
                  <ol>
                    {c.modules.map((_, i) => {
                      const done = me.done.includes(`${id}.${i + 1}.lesson`) && me.done.includes(`${id}.${i + 1}.task`);
                      return <li class={done ? 'done' : ''}><i>{done ? <svg width="11" height="11" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" /></svg> : i + 1}</i>{lessonOf(lang, i + 1, id).title}</li>;
                    })}
                  </ol>
                  <div class="col" style={{ gap: '8px', marginTop: 'auto' }}>
                    <div class="bar"><div style={{ width: `${(n / steps.length) * 100}%` }} /></div>
                    <span class="muted" style={{ fontSize: '13px' }}>{n === 0 ? 'Not started yet' : t('{n} of {total} steps done', { n, total: steps.length })}</span>
                  </div>
                  {complete
                    ? <Link to={`/course/${id}/certificate`} class="btn ghost">See my certificate</Link>
                    : <Link to={n === 0 ? `/course/${id}` : coursePath(next!)} class="btn">{n === 0 ? 'Start the course' : 'Continue'}</Link>}
                </div>
              </article>
            );
          })}
        </div>
      </section>}

    </div>
    </div>
  );
}
