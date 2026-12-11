// Printable pages for a sponsor: the one-page impact report and the poster from the launch kit.
import { useEffect, useState } from 'preact/hooks';
import { moduleLabel, type Stats } from './SponsorDash';
import { locale, t } from '../i18n';

const pct = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : '0%');
// The certificate prints landscape; these two print upright.
const Portrait = () => <style>{'@media print { @page { size: A4 portrait; margin: 14mm; } }'}</style>;

function useStats(token: string) {
  const [s, setS] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    fetch(`/api/sponsor/${encodeURIComponent(token)}`).then(async (r) => { const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error((d as { error?: string }).error ?? 'Could not load.'); setS(d as Stats); }).catch((e) => setError(e.message));
  }, [token]);
  return { s, error };
}

const Header = ({ s }: { s: Stats }) => (
  <div class="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: '16px' }}>
    <span class="brand"><i />Intro to AI</span>
    {s.logoUrl ? <img src={s.logoUrl} alt={s.name} style={{ height: '44px' }} /> : <b style={{ fontSize: '18px' }}>{s.name}</b>}
  </div>
);

export function Report({ token }: { token: string }) {
  const { s, error } = useStats(token);
  if (error) return <div class="page narrow"><p class="error">{error}</p></div>;
  if (!s) return <div class="page" aria-busy="true" />;
  const top = Math.max(1, s.redeemed, ...s.steps.map((x) => x.learners));
  const today = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div class="page narrow">
      <Portrait />
      <div class="row no-print" style={{ paddingTop: '20px', gap: '12px', alignItems: 'center' }}>
        <button class="btn" onClick={() => window.print()}>Print or save as PDF</button>
        <a class="btn ghost" href={`/sponsor/${token}`}>Back to the dashboard</a>
      </div>
      <div class="poster" style={{ gap: '22px' }}>
        <Header s={s} />
        <div class="col" style={{ gap: '6px' }}>
          <span class="eyebrow">{t('Impact report · {date}', { date: today })}</span>
          <h1 style={{ fontSize: '34px', lineHeight: 1.15, letterSpacing: 0 }}>{t(s.redeemed === 1 ? '{name} gave one person a start with AI' : '{name} gave {n} people a start with AI', { name: s.name, n: s.redeemed })}</h1>
        </div>
        <div class="tiles" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div class="tile"><span>Codes issued</span><b>{s.codes}</b></div>
          <div class="tile"><span>Codes used</span><b>{s.redeemed}</b><small>{pct(s.redeemed, s.codes)}</small></div>
          <div class="tile"><span>Finished the course</span><b>{s.completed}</b><small>{t('{p} of starters', { p: pct(s.completed, s.redeemed) })}</small></div>
          <div class="tile"><span>Learner rating</span><b>{s.feedback.rating ?? '–'}</b><small>{s.feedback.answers ? t('out of 5, from {n} answers', { n: s.feedback.answers }) : 'no answers yet'}</small></div>
        </div>
        <div class="col" style={{ gap: '10px' }}>
          <h2 style={{ fontSize: '18px' }}>Learners who finished each module</h2>
          {s.steps.map((f) => (
            <div class="hbar"><span class="l">{moduleLabel(f.item)}</span><span class="track"><i style={{ width: `${(f.learners / top) * 100}%`, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' }} /></span><span class="v">{f.learners}<small> · {pct(f.learners, s.redeemed)}</small></span></div>
          ))}
        </div>
        {s.feedback.recommend !== null && <p style={{ fontSize: '17px' }}><b>{s.feedback.recommend}%</b> of learners who answered would recommend the course to a friend.</p>}
        <p class="muted" style={{ fontSize: '13px' }}>Introduction to AI is a six-module beginner course covering what AI is, how it learns, writing prompts, everyday uses and staying safe. Figures count access codes and course steps only; no personal details of learners are collected for this report.</p>
      </div>
    </div>
  );
}

export function Poster({ token }: { token: string }) {
  const { s, error } = useStats(token);
  if (error) return <div class="page narrow"><p class="error">{error}</p></div>;
  if (!s) return <div class="page" aria-busy="true" />;
  return (
    <div class="page narrow">
      <Portrait />
      <div class="row no-print" style={{ paddingTop: '20px', gap: '12px', alignItems: 'center' }}>
        <button class="btn" onClick={() => window.print()}>Print the poster</button>
        <a class="btn ghost" href={`/sponsor/${token}`}>Back to the dashboard</a>
      </div>
      <div class="poster">
        <Header s={s} />
        <span class="eyebrow" style={{ fontSize: '16px' }}>A free course, a gift from {s.name}</span>
        <h1>Meet AI.<br />No experience needed.</h1>
        <p style={{ fontSize: '22px', lineHeight: 1.45, color: '#333C52', maxWidth: '30ch' }}>Six short lessons with Mira, your AI guide. Learn what AI is, how to use it, and how to stay safe.</p>
        <img src="/mira/mira-bust.webp" alt="" style={{ width: '46%', alignSelf: 'center' }} />
        <div class="col" style={{ gap: '10px' }}>
          <span style={{ fontSize: '18px' }}>1. Go to</span>
          <span class="url">{location.host}</span>
          <span style={{ fontSize: '18px' }}>2. Enter your access code</span>
          <div class="codebox">Your code:</div>
        </div>
      </div>
    </div>
  );
}
