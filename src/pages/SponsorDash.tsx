import { useEffect, useState } from 'preact/hooks';
import { Brand, LangSwitch, LegalLinks } from '../components/ui';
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

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '0%');

/** `embedded`: shown inside the admin area, which has its own header, so the page's own header and footer are left out. */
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

  if (error) return <div class={embedded ? 'page embedded' : 'page narrow'}>{!embedded && <div class="top"><Brand /></div>}<div class="card"><h1 style={{ fontSize: '22px' }}>Dashboard not available</h1><p class="muted">{error}</p></div></div>;
  if (!s) return <div class={embedded ? 'page embedded' : 'page'} aria-busy="true" />;

  // The journey: learners who finished each module, as a share of the codes that were used.
  const funnel = [{ label: 'Codes used', n: s.redeemed }, ...s.steps.map((x) => ({ label: moduleLabel(x.item), n: x.learners })), { label: 'Finished the whole course', n: s.completed }];
  const top = Math.max(1, s.redeemed, ...funnel.map((f) => f.n));

  // Last 30 days, one bar per day, including days with nothing.
  const byDay = new Map(s.daily.map((d) => [d.d, d.n]));
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10); return { d, n: byDay.get(d) ?? 0 }; });
  const peak = Math.max(1, ...days.map((d) => d.n));
  const total30 = days.reduce((t, d) => t + d.n, 0);

  return (
    <div class={embedded ? 'page embedded' : 'page'}>
      <div class="top" style={{ justifyContent: 'space-between', display: embedded ? 'none' : undefined }}>
        <Brand />
        <div class="row" style={{ gap: '16px', alignItems: 'center' }}><LangSwitch />{s.logoUrl ? <img src={s.logoUrl} alt={s.name} style={{ height: '36px' }} /> : null}</div>
      </div>
      <div class="col" style={{ gap: '4px', display: embedded ? 'none' : undefined }}>
        <span class="eyebrow">Sponsor dashboard</span>
        <h1 style={{ fontSize: '30px' }}>{s.name}</h1>
        <p class="muted">How your gifted access codes are being used. No personal details of learners are shown or stored here.</p>
      </div>

      <div class="tiles">
        <div class="tile"><span>Codes issued</span><b>{s.codes}</b></div>
        <div class="tile"><span>Codes used</span><b>{s.redeemed}</b><small>{t('{p} of issued', { p: pct(s.redeemed, s.codes) })}</small></div>
        <div class="tile"><span>Finished the course</span><b>{s.completed}</b><small>{t('{p} of those who started', { p: pct(s.completed, s.redeemed) })}</small></div>
        <div class="tile"><span>Learner rating</span><b>{s.feedback.rating ?? '–'}</b><small>{s.feedback.answers ? t('out of 5 · {p}% would recommend', { p: s.feedback.recommend ?? 0 }) : 'no answers yet'}</small></div>
      </div>

      <div class="row">
        <div class="card grow">
          <h2 style={{ fontSize: '19px' }}>How far learners get</h2>
          <div class="col" style={{ gap: '12px' }} role="list">
            {funnel.map((f) => (
              <div class="hbar" role="listitem" title={`${t(f.label)}: ${f.n}`}>
                <span class="l">{f.label}</span>
                <span class="track"><i style={{ width: `${(f.n / top) * 100}%` }} /></span>
                <span class="v">{f.n}<small> · {pct(f.n, s.redeemed)}</small></span>
              </div>
            ))}
          </div>
        </div>

        <div class="card grow">
          <h2 style={{ fontSize: '19px' }}>Codes used per day, last 30 days</h2>
          <div class="days" role="img" aria-label={t('{n} codes used in the last 30 days; busiest day {peak}', { n: total30, peak })}>
            {days.map((d) => <span title={`${d.d}: ${d.n}`}><i style={{ height: `${(d.n / peak) * 100}%` }} /></span>)}
          </div>
          <div class="row muted" style={{ justifyContent: 'space-between', fontSize: '13px', gap: '8px' }}><span>{days[0].d}</span><span>{t('{n} in total · busiest day {peak}', { n: total30, peak: total30 ? peak : 0 })}</span><span>{days[29].d}</span></div>
        </div>
      </div>

      <div class="row">
        <div class="card grow">
          <h2 style={{ fontSize: '19px' }}>Step by step: where learners stop</h2>
          <p class="muted" style={{ fontSize: '14px' }}>Each bar is the number of learners who finished that step. A sharp drop between two bars shows where people leave.</p>
          <div class="col" style={{ gap: '8px' }} role="list">
            {s.funnel.map((f) => { const [m, step] = f.item.split('.'); const label = `${t('Module {n}', { n: m.slice(1) })} · ${t(STEP_NAMES[step as Step])}`; return (
              <div class="hbar" role="listitem" title={`${label}: ${f.learners}`}>
                <span class="l" data-keep>{label}</span>
                <span class="track"><i style={{ width: `${(f.learners / top) * 100}%` }} /></span>
                <span class="v">{f.learners}<small> · {pct(f.learners, s.redeemed)}</small></span>
              </div>
            ); })}
          </div>
        </div>
        <div class="card grow">
          <h2 style={{ fontSize: '19px' }}>Short courses finished</h2>
          <p class="muted" style={{ fontSize: '14px' }}>Learners who also completed one of the three extra courses.</p>
          <div class="col" style={{ gap: '12px' }} role="list">
            {s.courses.map((c) => (
              <div class="hbar" role="listitem">
                <span class="l">{c.title}</span>
                <span class="track"><i style={{ width: `${(c.completed / top) * 100}%` }} /></span>
                <span class="v">{c.completed}<small> · {pct(c.completed, s.redeemed)}</small></span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div class="card">
        <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h2 style={{ fontSize: '19px' }}>Impact report</h2>
          <div class="row" style={{ gap: '8px' }}>
            <a class="btn ghost" style={{ minHeight: '44px', padding: '0 16px' }} href={`/api/sponsor/${encodeURIComponent(token)}/report.csv`} download>Download the numbers (CSV)</a>
            <a class="btn" style={{ minHeight: '44px', padding: '0 16px' }} href={`/sponsor/${token}/report`} target={embedded ? '_blank' : undefined} rel={embedded ? 'noopener' : undefined}>Open the one-page report</a>
          </div>
        </div>
        <p class="muted" style={{ fontSize: '15px' }}>A printable summary of these numbers for a CSR report or a board slide. {t('{n} of your codes are still unused.', { n: s.codes - s.redeemed })}</p>
      </div>

      <div class="card">
        <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h2 style={{ fontSize: '19px' }}>Launch kit</h2>
          <a class="btn ghost" style={{ minHeight: '44px', padding: '0 16px' }} href={`/sponsor/${token}/poster`} target={embedded ? '_blank' : undefined} rel={embedded ? 'noopener' : undefined}>Open the printable poster</a>
        </div>
        <p class="muted" style={{ fontSize: '15px' }}>Ready-made words for handing out your codes. Replace the code placeholder with each person's own code.</p>
        {kit(s.name).map((k) => (
          <div class="col" style={{ gap: '8px' }}>
            <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}><b>{k.title}</b>
              <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px', fontSize: '14px' }} onClick={() => navigator.clipboard.writeText(k.text).then(() => setCopied(k.title), () => {})}>{copied === k.title ? 'Copied' : 'Copy'}</button></div>
            <div class="kit" data-keep>{k.text}</div>
          </div>
        ))}
      </div>

      <div class="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div class="row" style={{ padding: '20px 24px 8px', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '19px' }}>Your code batches</h2>
          <a class="btn ghost" style={{ minHeight: '44px', padding: '0 16px' }} href={`/api/sponsor/${encodeURIComponent(token)}/codes.csv`} download>Download all codes</a>
        </div>
        <div class="scroll" tabIndex={0}>
          <table class="grid">
            <thead><tr><th>Batch</th><th>Created</th><th>Last day to start</th><th class="num">Codes</th><th class="num">Used</th><th class="num">Share used</th></tr></thead>
            <tbody>
              {s.batches.length === 0 && <tr><td colSpan={6} class="muted">No codes yet.</td></tr>}
              {s.batches.map((b) => <tr><td>{b.batch || 'First batch'}</td><td>{b.created}</td><td>{b.validUntil || 'No end date'}{b.withdrawn ? ` · ${t('{n} withdrawn', { n: b.withdrawn })}` : ''}</td><td class="num">{b.codes}</td><td class="num">{b.redeemed}</td><td class="num">{pct(b.redeemed, b.codes)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
      {!embedded && <LegalLinks />}
    </div>
  );
}
