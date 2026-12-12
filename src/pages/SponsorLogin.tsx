// Sponsors sign in with their email: we send a link that opens their dashboard.
import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { go } from '../router';
import { MiraHead } from '../components/Mira';
import { Ic, LangToggle, Ticks } from '../components/marketing';
import { Brand, LegalLinks, Link } from '../components/ui';

/** The dark panel beside the form: what the dashboard is for. */
const Side = () => (
  <aside class="sl-side night">
    <Brand />
    <div class="col" style={{ gap: '20px' }}>
      <MiraHead size={72} />
      <h2>Your impact, in one place</h2>
      <Ticks items={['See how many codes were used and how many people finished', 'Find where learners stop, step by step', 'Download a report for your CSR pages', 'No names, no emails: learners stay anonymous']} />
    </div>
    <p class="muted small">Not a sponsor yet? <Link to="/companies">See how it works</Link></p>
  </aside>
);

const Shell = ({ children }: { children: preact.ComponentChildren }) => (
  <div class="sl">
    <Side />
    <div class="sl-main">
      <div class="sl-top"><Link to="/companies" class="plain">For companies</Link><LangToggle /></div>
      <div class="sl-box">{children}</div>
      <LegalLinks />
    </div>
  </div>
);

export function SponsorLogin() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e: Event) {
    e.preventDefault(); setBusy(true); setError('');
    try { await api.sponsorLink(email); setSent(true); } catch (err) { setError((err as Error).message); }
    setBusy(false);
  }

  return (
    <Shell>
      {sent ? (
        <div class="col" style={{ gap: '16px' }} role="status">
          <span class="sl-ok"><Ic d="tick" size={28} width={2.4} /></span>
          <h1>Check your email</h1>
          <p class="lede">If that address belongs to a sponsor, a sign-in link is on its way. It works once and for 30 minutes. Check your spam folder too.</p>
          <button class="btn ghost" style={{ alignSelf: 'flex-start' }} onClick={() => setSent(false)}>Use a different address</button>
        </div>
      ) : (
        <form class="col" style={{ gap: '16px' }} onSubmit={submit}>
          <span class="eyebrow">Sponsor sign-in</span>
          <h1>Open your dashboard</h1>
          <p class="lede">Enter the email address we have for your company and we will send you a link to your dashboard. No password needed.</p>
          <div class="col" style={{ gap: '8px' }}>
            <label for="se">Work email</label>
            <input id="se" class="field" type="email" required maxLength={160} autocomplete="email" placeholder="name@company.com" value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
          </div>
          {error && <p class="error" role="alert">{error}</p>}
          <button class="btn" disabled={busy}>{busy ? 'Sending' : 'Email me a link'}{!busy && <Ic d="arrow" size={18} width={2} />}</button>
          <p class="muted small">The link works once and for 30 minutes. We never ask sponsors for a password.</p>
        </form>
      )}
    </Shell>
  );
}

/** The page a sign-in link opens. It swaps the one-time link for the dashboard. */
export function SponsorEnter({ token }: { token: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { api.sponsorEnter(token).then((r) => go(`/sponsor/${r.dashboard}`, true)).catch(() => setBad(true)); }, [token]);
  return (
    <Shell>
      {bad
        ? <div class="col" style={{ gap: '16px' }}><h1>This link has expired</h1><p class="lede">Sign-in links work once and for 30 minutes.</p><Link to="/sponsor" class="btn">Send me a new link</Link></div>
        : <div class="col" style={{ gap: '12px' }} aria-busy="true"><h1>Opening your dashboard…</h1><p class="lede">One moment.</p></div>}
    </Shell>
  );
}
