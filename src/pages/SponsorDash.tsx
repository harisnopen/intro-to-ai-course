import { useEffect, useState } from 'preact/hooks';
import { Brand, LegalLinks } from '../components/ui';
import { LangToggle, jump } from '../components/marketing';
import { Bar, Chip, Ic, fullDay, num, shortDay } from './admin/parts';
import { t } from '../i18n';
import { STEP_NAMES, type Step } from '../shared/course';

export interface Stats {
  name: string; logoUrl: string | null; codes: number; redeemed: number; completed: number;
  steps: { item: string; learners: number }[];
  batches: { batch: string; codes: number; redeemed: number; created: string; validUntil: string; withdrawn: number }[];
  funnel: { item: string; learners: number }[];
  courses: { id: string; title: string; completed: number }[];
  daily: { d: string; n: number }[];
  feedback: { answers: number; rating: number | null; recommend: number | null };
  welcome: string | null;
}
/** Ready-made texts for handing out codes, in the language the sponsor is reading in. */
const KIT = [
  { title: 'Email to your customers', text: 'Subject: A gift from {sponsor}: learn AI for free\n\nHello,\n\nAI is changing everyday life, and we would like you to feel at home with it. As a thank-you, {sponsor} is giving you free access to Introduction to AI, a short beginner course with six lessons, hands-on practice and a certificate at the end. No experience is needed.\n\nYour personal access code: [CODE]\n\nStart here: {site}\n\nEnter the code, and Mira, your AI guide, will take it from there. You can use the same code again on any device to continue where you stopped.\n\nWarm regards,\n{sponsor}' },
  { title: 'Social media post', text: 'We want our customers to feel confident with AI. That is why {sponsor} is gifting free places on Introduction to AI: six short lessons, real practice, and a certificate. No experience needed. Ask us for your access code and start at {site}' },
  { title: 'Text message', text: 'A gift from {sponsor}: a free beginner course on AI. Your code: [CODE]. Start at {site}' },
];
const kit = (sponsor: string) => KIT.map((k) => ({ title: k.title, text: t(k.text, { sponsor, site: location.origin }) }));
/** "Module 3: Talking to AI: prompting", as the server sends it, in the reader's language. */
export const moduleLabel = (item: string) => { const [head, ...rest] = item.split(': '); return `${t('Module {n}', { n: head.replace('Module ', '') })}: ${t(rest.join(': '))}`; };

const share = (part: number, whole: number) => (whole ? Math.round((part / whole) * 100) : 0);

/** One bar per day for the last 30 days, with the exact number on hover or focus, and the same numbers as a table. */
function DayBars({ days }: { days: { d: string; n: number }[] }) {
  const [at, setAt] = useState<number | null>(null);
  const peak = Math.max(1, ...days.map((d) => d.n)), total = days.reduce((sum, d) => sum + d.n, 0);
  const p = at === null ? null : days[at];
  return (
    <div class="sd-days">
      <div class="plot" role="img" aria-label={t('{n} codes used in the last 30 days; busiest day {peak}', { n: total, peak: total ? peak : 0 })} onPointerLeave={() => setAt(null)}>
        <span class="top" aria-hidden="true">{num(peak)}</span>
        {days.map((d, i) => <span class={`day ${at === i ? 'on' : ''}`} onPointerEnter={() => setAt(i)}><i style={{ height: `${(d.n / peak) * 100}%` }} /></span>)}
        {p && at !== null && <div class="tip" style={{ left: `${((at + 0.5) / days.length) * 100}%`, transform: `translateX(${at > days.length / 2 ? 'calc(-100% - 10px)' : '10px'})` }} aria-hidden="true"><b>{fullDay(p.d)}</b><span>{p.n === 1 ? t('1 code used') : t('{n} codes used', { n: num(p.n) })}</span></div>}
      </div>
      <div class="axis"><span>{shortDay(days[0].d)}</span><span>{t('{n} in total · busiest day {peak}', { n: total, peak: total ? peak : 0 })}</span><span>{shortDay(days[days.length - 1].d)}</span></div>
      <details>
        <summary>Show as a table</summary>
        <div class="ad-scroll" tabIndex={0}><table class="ad-t"><thead><tr><th scope="col">Day</th><th scope="col" class="n">Codes used</th></tr></thead>
          <tbody>{days.filter((d) => d.n > 0).map((d) => <tr><th scope="row">{fullDay(d.d)}</th><td class="n">{num(d.n)}</td></tr>)}{total === 0 && <tr><td class="muted">No codes were used in these 30 days.</td><td /></tr>}</tbody></table></div>
      </details>
    </div>
  );
}

/** `embedded`: shown inside the admin area, which has its own header, so the page's own header, title and footer are left out. */
export function SponsorDash({ token, embedded }: { token: string; embedded?: boolean }) {
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState('');
  useEffect(() => {
    fetch(`/api/sponsor/${encodeURIComponent(token)}`).then(async (r) => {
      const data = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error((data as { error?: string }).error ?? 'Could not load this dashboard.');
      setS(data as Stats);
    }).catch((e) => setError(e.message));
  }, [token]);

  // plain functions, not components: a component declared here would be rebuilt, and its children reset, on every redraw
  const frame = (children: preact.ComponentChildren, logo?: preact.ComponentChildren) => embedded ? <div class="sd embedded">{children}</div> : (
    <div class="sd">
      <header class="sd-bar"><div class="in"><div class="ad-actions left"><Brand /><span class="lp-tag">Sponsor dashboard</span></div><div class="ad-actions">{logo}<LangToggle /></div></div></header>
      <div class="ad-main sd-main">{children}<LegalLinks /></div>
    </div>
  );
  if (error) return frame(<section class="ad-card"><h1>Dashboard not available</h1><p class="muted">{error}</p></section>);
  if (!s) return frame(<p class="muted" aria-busy="true">Loading…</p>);

  // The journey: learners who finished each module, as a share of the codes that were used.
  const funnel = [{ label: t('Codes used'), n: s.redeemed }, ...s.steps.map((x) => ({ label: moduleLabel(x.item), n: x.learners })), { label: t('Finished the whole course'), n: s.completed }];
  // Last 30 days, one bar per day, including days with nothing.
  const byDay = new Map(s.daily.map((d) => [d.d, d.n]));
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10); return { d, n: byDay.get(d) ?? 0 }; });
  const withdrawn = s.batches.reduce((n, b) => n + b.withdrawn, 0), unused = Math.max(0, s.codes - s.redeemed - withdrawn);
  const closing = s.batches.filter((b) => b.validUntil && !b.withdrawn && b.codes > b.redeemed).sort((a, b) => a.validUntil.localeCompare(b.validUntil))[0];
  const blank = embedded ? { target: '_blank', rel: 'noopener' } : {};
  const row = (label: string, n: number) => <div><span data-keep>{label}</span><Bar value={share(n, s.redeemed)} thick /><b>{num(n)} <small>· {share(n, s.redeemed)}%</small></b></div>;

  return frame(<>
      <header class="ad-top">
        {!embedded && <div><h1 data-keep>{s.name}</h1><p class="muted">How your gifted access codes are being used. No personal details of learners are shown or stored here.</p></div>}
        <div class="ad-actions">
          <a class="ad-btn" href={`/api/sponsor/${encodeURIComponent(token)}/report.csv`} download><Ic d="down" size={16} />Download the numbers (CSV)</a>
          <a class="ad-btn primary" href={`/sponsor/${token}/report`} {...blank}><Ic d="out" size={16} />Open the one-page report</a>
        </div>
      </header>
      {!embedded && <nav class="ad-pills sd-jump" aria-label="Page">
        {([['sd-numbers', 'Numbers'], ['sd-journey', 'Where learners stop'], ['sd-kit', 'Launch kit'], ['sd-codes', 'Your code batches']] as const).map(([id, name]) => <a href={`#${id}`} onClick={jump(id)}>{name}</a>)}
      </nav>}

      <div id="sd-numbers" class="ad-tiles">
        <div class="ad-tile"><span>Codes issued</span><b>{num(s.codes)}</b><small>{s.batches.length === 1 ? t('1 batch') : t('{n} batches', { n: s.batches.length })}</small></div>
        <div class="ad-tile"><span>Codes used</span><b>{num(s.redeemed)}</b><Bar value={share(s.redeemed, s.codes)} /><small>{t('{p}% of issued', { p: share(s.redeemed, s.codes) })}</small></div>
        <div class="ad-tile"><span>Finished the course</span><b>{num(s.completed)}</b><Bar value={share(s.completed, s.redeemed)} tone="green" /><small>{t('{p}% of those who started', { p: share(s.completed, s.redeemed) })}</small></div>
        <div class="ad-tile"><span>Learner rating</span><b>{s.feedback.rating ?? '–'}</b><small>{s.feedback.answers ? t('out of 5 · {p}% would recommend', { p: s.feedback.recommend ?? 0 }) : 'no answers yet'}</small></div>
        <div class="ad-tile"><span>Unused codes</span><b>{num(unused)}</b><small>{closing ? t('{n} close on {day}', { n: num(closing.codes - closing.redeemed), day: shortDay(closing.validUntil) }) : withdrawn ? t('{n} withdrawn', { n: withdrawn }) : 'ready to hand out'}</small></div>
      </div>

      <div class="ad-row">
        <section class="ad-card wide"><h2>Codes used per day, last 30 days</h2><DayBars days={days} /></section>
        <section class="ad-card"><h2>How far learners get</h2><div class="ad-funnel sd-funnel">{funnel.map((f) => row(f.label, f.n))}</div></section>
      </div>

      <div id="sd-journey" class="ad-row">
        <section class="ad-card wide">
          <h2>Step by step: where learners stop</h2>
          <p class="muted small">Each bar is the number of learners who finished that step. A sharp drop between two bars shows where people leave.</p>
          <div class="ad-funnel sd-funnel">{s.funnel.map((f) => { const [m, step] = f.item.split('.'); return row(`${t('Module {n}', { n: m.slice(1) })} · ${t(STEP_NAMES[step as Step])}`, f.learners); })}</div>
        </section>
        <section class="ad-card">
          <h2>Short courses finished</h2>
          <p class="muted small">Learners who also completed one of the three extra courses.</p>
          <div class="ad-funnel sd-funnel">{s.courses.map((c) => row(t(c.title), c.completed))}</div>
        </section>
      </div>

      <section id="sd-kit" class="col" style={{ gap: '14px' }}>
        <div class="ad-h"><div class="col" style={{ gap: '4px' }}><h2 class="big">Launch kit</h2><p class="muted">Ready-made words for handing out your codes. Replace the code placeholder with each person's own code.</p></div>
          <a class="ad-btn" href={`/sponsor/${token}/poster`} {...blank}><Ic d="out" size={16} />Open the printable poster</a></div>
        <div class="sd-kit">
          {kit(s.name).map((k) => (
            <article class="ad-card">
              <div class="ad-h"><h3>{k.title}</h3><button class="ad-btn" onClick={() => navigator.clipboard.writeText(k.text).then(() => setCopied(k.title), () => {})}><Ic d={copied === k.title ? 'tick' : 'copy'} size={16} />{copied === k.title ? 'Copied' : 'Copy'}</button></div>
              <div class="text" data-keep tabIndex={0}>{k.text}</div>
            </article>
          ))}
        </div>
      </section>

      <section id="sd-codes" class="ad-card flush">
        <div class="ad-h pad"><div class="col" style={{ gap: '4px' }}><h2>Your code batches</h2><p class="muted small">{t('{n} of your codes are still unused.', { n: num(unused) })}</p></div>
          <a class="ad-btn" href={`/api/sponsor/${encodeURIComponent(token)}/codes.csv`} download><Ic d="down" size={16} />Download all codes</a></div>
        <div class="ad-scroll" tabIndex={0}><table class="ad-t">
          <thead><tr><th scope="col" style={{ width: '24%' }}>Batch</th><th scope="col" style={{ width: '16%' }}>Created</th><th scope="col" style={{ width: '24%' }}>Used</th><th scope="col" style={{ width: '18%' }}>Last day to start</th><th scope="col" style={{ width: '18%' }}>Status</th></tr></thead>
          <tbody>
            {s.batches.length === 0 && <tr><td class="muted">No codes yet.</td><td /><td /><td /><td /></tr>}
            {s.batches.map((b) => (
              <tr>
                <th scope="row"><span class="nowrap" data-keep>{b.batch || t('First batch')}</span></th>
                <td class="nowrap">{fullDay(b.created)}</td>
                <td><div class="col" style={{ gap: '6px' }}><span class="nowrap">{t('{used} of {all}', { used: num(b.redeemed), all: num(b.codes) })} <span class="muted">· {share(b.redeemed, b.codes)}%</span></span><Bar value={share(b.redeemed, b.codes)} /></div></td>
                <td class="nowrap">{b.validUntil ? fullDay(b.validUntil) : <span class="muted">No end date</span>}</td>
                <td>{b.withdrawn ? <Chip tone="warn">{t('{n} withdrawn', { n: b.withdrawn })}</Chip> : b.codes === b.redeemed ? <Chip tone="good">All used</Chip> : <Chip tone="accent">{t('{n} unused', { n: num(b.codes - b.redeemed) })}</Chip>}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </section>
  </>, s.logoUrl ? <img class="sd-logo" src={s.logoUrl} alt={s.name} /> : null);
}
