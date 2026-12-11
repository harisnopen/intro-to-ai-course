import { api } from '../api';
import { Brand, LangSwitch, Link, Sponsor } from '../components/ui';
import { COURSES, COURSE_IDS, MODULES, REQUIRED, WORLDS, courseItems, lessonOf, moduleDone, nextItem, pathFor } from '../shared/course';
import type { PageProps } from '../main';
import { lang, t } from '../i18n';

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

  async function signOut() { await api.logout().catch(() => {}); location.assign('/'); }

  return (
    <div class="shell">
    <nav class="side" aria-label="Course"><div class="in">
      <Brand />
      <div class="links">
        <Link to="/home" class="on">My course</Link>
        <Link to="/talk">Talk to Mira</Link>
        <Link to="/playground">Playground</Link>
        <Link to="/daily">Daily challenge</Link>
        <a href="#courses">Short courses</a>
        <a href="#badges">Badges</a>
        <Link to="/certificate">Certificate</Link>
      </div>
      <div class="foot">
        <LangSwitch />
        {me.sponsor.name && <div class="by"><Sponsor me={me} /></div>}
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
              {MODULES.map((m) => { const won = moduleDone(m.id, me.done); return <div class={`badge ${won ? 'won' : ''}`}><i>{m.id}</i>{m.badge}<span style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>{won ? ', earned' : ', not yet earned'}</span></div>; })}
            </div>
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

      <div class="col">
        <h2 style={{ fontSize: '20px' }}>More to explore</h2>
        <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px' }}>
          {[
            ['/daily', 'Daily challenge', me.done.includes(`daily.${new Date().toISOString().slice(0, 10)}`) ? 'Done for today. A new one tomorrow.' : 'One small prompt, two minutes. Keeps your streak going.'],
            ['/talk', 'Talk to Mira', 'Speak with her out loud, or practise a real conversation: a landlord, an interviewer or a customer.'],
            ['/keep', 'Something to keep', 'Make a recipe card, a poem or your own AI cheat sheet to print.'],
            ['/privacy', 'Privacy check', me.done.includes('bonus.privacy') ? 'Done. Play again any time.' : 'What is safe to paste into an AI, and what is not?'],
          ].map(([to, title, text]) => <Link to={to} class="card extra"><b style={{ fontSize: '17px' }}>{title}</b><span class="muted" style={{ fontSize: '14px' }}>{text}</span></Link>)}
        </div>
      </div>

      <div class="col" id="courses">
        <h2 style={{ fontSize: '20px' }}>More short courses</h2>
        <div class="grid2" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '16px' }}>
          {COURSE_IDS.map((id) => {
            const steps = courseItems(id), n = steps.filter((i) => me.done.includes(i)).length;
            return (
              <Link to={`/course/${id}`} class="card extra">
                <span class="eyebrow">{n === steps.length ? 'Complete' : n > 0 ? t('{n} of {total} steps', { n, total: steps.length }) : 'Three short modules'}</span>
                <b style={{ fontSize: '18px' }}>{COURSES[id].title}</b>
                <span class="muted" style={{ fontSize: '14px' }}>{COURSES[id].blurb}</span>
              </Link>
            );
          })}
        </div>
      </div>

      <div class="row" style={{ gap: '12px', alignItems: 'center' }}>
        <Link to="/welcome" class="btn ghost">Change my choices</Link>
        <button class="btn ghost" onClick={signOut}>Sign out on this device</button>
        <span class="muted" style={{ fontSize: '14px' }}>Your progress is saved with your access code.</span>
      </div>
    </div>
    </div>
  );
}
