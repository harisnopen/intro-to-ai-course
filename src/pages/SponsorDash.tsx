import { useEffect, useState } from 'preact/hooks';
import { Brand } from '../components/ui';

export interface Stats {
  name: string; logoUrl: string | null; codes: number; redeemed: number; completed: number;
  steps: { item: string; learners: number }[];
  batches: { batch: string; codes: number; redeemed: number; created: string }[];
  daily: { d: string; n: number }[];
  feedback: { answers: number; rating: number | null; recommend: number | null };
  welcome: string | null;
}
/** Ready-made texts for handing out codes. */
const kit = (sponsor: string) => {
  const site = location.origin;
  return [
    { title: 'Email to your customers', text: `Subject: A gift from ${sponsor}: learn AI for free\n\nHello,\n\nAI is changing everyday life, and we would like you to feel at home with it. As a thank-you, ${sponsor} is giving you free access to Introduction to AI, a short beginner course with six lessons, hands-on practice and a certificate at the end. No experience is needed.\n\nYour personal access code: [CODE]\n\nStart here: ${site}\n\nEnter the code, and Mira, your AI guide, will take it from there. You can use the same code again on any device to continue where you stopped.\n\nWarm regards,\n${sponsor}` },
    { title: 'Social media post', text: `We want our customers to feel confident with AI. That is why ${sponsor} is gifting free places on Introduction to AI: six short lessons, real practice, and a certificate. No experience needed. Ask us for your access code and start at ${site}` },
    { title: 'Text message', text: `A gift from ${sponsor}: a free beginner course on AI. Your code: [CODE]. Start at ${site}` },
  ];
};

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '0%');

export function SponsorDash({ token }: { token: string }) {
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

  if (error) return <div class="page narrow"><div class="top"><Brand /></div><div class="card"><h1 style={{ fontSize: '22px' }}>Dashboard not available</h1><p class="muted">{error}</p></div></div>;
  if (!s) return <div class="page" aria-busy="true" />;

  // The journey: learners who finished each module, as a share of the codes that were used.
  const funnel = [{ label: 'Codes used', n: s.redeemed }, ...s.steps.map((x) => ({ label: x.item, n: x.learners })), { label: 'Finished the whole course', n: s.completed }];
  const top = Math.max(1, s.redeemed, ...funnel.map((f) => f.n));

  // Last 30 days, one bar per day, including days with nothing.
  const byDay = new Map(s.daily.map((d) => [d.d, d.n]));
  const days = Array.from({ length: 30 }, (_, i) => { const d = new Date(Date.now() - (29 - i) * 86400000).toISOString().slice(0, 10); return { d, n: byDay.get(d) ?? 0 }; });
  const peak = Math.max(1, ...days.map((d) => d.n));
  const total30 = days.reduce((t, d) => t + d.n, 0);

  return (
    <div class="page">
      <div class="top" style={{ justifyContent: 'space-between' }}>
        <Brand />
        {s.logoUrl ? <img src={s.logoUrl} alt={s.name} style={{ height: '36px' }} /> : null}
      </div>
      <div class="col" style={{ gap: '4px' }}>
        <span class="eyebrow">Sponsor dashboard</span>
        <h1 style={{ fontSize: '30px' }}>{s.name}</h1>
        <p class="muted">How your gifted access codes are being used. No personal details of learners are shown or stored here.</p>
      </div>

      <div class="tiles">
        <div class="tile"><span>Codes issued</span><b>{s.codes}</b></div>
        <div class="tile"><span>Codes used</span><b>{s.redeemed}</b><small>{pct(s.redeemed, s.codes)} of issued</small></div>
        <div class="tile"><span>Finished the course</span><b>{s.completed}</b><small>{pct(s.completed, s.redeemed)} of those who started</small></div>
        <div class="tile"><span>Learner rating</span><b>{s.feedback.rating ?? '–'}</b><small>{s.feedback.answers ? `out of 5 · ${s.feedback.recommend}% would recommend` : 'no answers yet'}</small></div>
      </div>

      <div class="row">
        <div class="card grow">
          <h2 style={{ fontSize: '19px' }}>How far learners get</h2>
          <div class="col" style={{ gap: '12px' }} role="list">
            {funnel.map((f) => (
              <div class="hbar" role="listitem" title={`${f.label}: ${f.n} learners, ${pct(f.n, s.redeemed)} of codes used`}>
                <span class="l">{f.label}</span>
                <span class="track"><i style={{ width: `${(f.n / top) * 100}%` }} /></span>
                <span class="v">{f.n}<small> · {pct(f.n, s.redeemed)}</small></span>
              </div>
            ))}
          </div>
        </div>

        <div class="card grow">
          <h2 style={{ fontSize: '19px' }}>Codes used per day, last 30 days</h2>
          <div class="days" role="img" aria-label={`${total30} codes used in the last 30 days; busiest day ${peak}`}>
            {days.map((d) => <span title={`${d.d}: ${d.n} ${d.n === 1 ? 'code' : 'codes'} used`}><i style={{ height: `${(d.n / peak) * 100}%` }} /></span>)}
          </div>
          <div class="row muted" style={{ justifyContent: 'space-between', fontSize: '13px', gap: '8px' }}><span>{days[0].d}</span><span>{total30} in total · busiest day {total30 ? peak : 0}</span><span>{days[29].d}</span></div>
        </div>
      </div>

      <div class="card">
        <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h2 style={{ fontSize: '19px' }}>Impact report</h2>
          <a class="btn" style={{ minHeight: '44px', padding: '0 16px' }} href={`/sponsor/${token}/report`}>Open the one-page report</a>
        </div>
        <p class="muted" style={{ fontSize: '15px' }}>A printable summary of these numbers for a CSR report or a board slide. {s.codes - s.redeemed} of your codes are still unused.</p>
      </div>

      <div class="card">
        <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}>
          <h2 style={{ fontSize: '19px' }}>Launch kit</h2>
          <a class="btn ghost" style={{ minHeight: '44px', padding: '0 16px' }} href={`/sponsor/${token}/poster`}>Open the printable poster</a>
        </div>
        <p class="muted" style={{ fontSize: '15px' }}>Ready-made words for handing out your codes. Replace the code placeholder with each person's own code.</p>
        {kit(s.name).map((k) => (
          <div class="col" style={{ gap: '8px' }}>
            <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '12px' }}><b>{k.title}</b>
              <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px', fontSize: '14px' }} onClick={() => navigator.clipboard.writeText(k.text).then(() => setCopied(k.title), () => {})}>{copied === k.title ? 'Copied' : 'Copy'}</button></div>
            <div class="kit">{k.text}</div>
          </div>
        ))}
      </div>

      <div class="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div class="row" style={{ padding: '20px 24px 8px', justifyContent: 'space-between', alignItems: 'center' }}>
          <h2 style={{ fontSize: '19px' }}>Your code batches</h2>
          <a class="btn ghost" style={{ minHeight: '44px', padding: '0 16px' }} href={`/api/sponsor/${encodeURIComponent(token)}/codes.csv`} download>Download all codes</a>
        </div>
        <div class="scroll">
          <table class="grid">
            <thead><tr><th>Batch</th><th>Created</th><th class="num">Codes</th><th class="num">Used</th><th class="num">Share used</th></tr></thead>
            <tbody>
              {s.batches.length === 0 && <tr><td colSpan={5} class="muted">No codes yet.</td></tr>}
              {s.batches.map((b) => <tr><td>{b.batch || 'First batch'}</td><td>{b.created}</td><td class="num">{b.codes}</td><td class="num">{b.redeemed}</td><td class="num">{pct(b.redeemed, b.codes)}</td></tr>)}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
