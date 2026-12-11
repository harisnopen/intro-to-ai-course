// Sponsors sign in with their email: we send a link that opens their dashboard.
import { useEffect, useState } from 'preact/hooks';
import { api } from '../api';
import { go } from '../router';
import { Brand, LangSwitch, Link } from '../components/ui';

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
    <div class="page narrow">
      <div class="top" style={{ justifyContent: 'space-between' }}><Brand /><div class="row" style={{ gap: '16px', alignItems: 'center' }}><LangSwitch /><Link to="/companies" class="plain">For companies</Link></div></div>
      <form class="card" style={{ maxWidth: '560px' }} onSubmit={submit}>
        <h1 style={{ fontSize: '26px' }}>Sponsor sign-in</h1>
        {sent
          ? <p role="status" style={{ fontSize: '17px' }}>If that address belongs to a sponsor, a sign-in link is on its way. It works once and for 30 minutes. Check your spam folder too.</p>
          : <>
            <p class="muted">Enter the email address we have for your company and we will send you a link to your dashboard. No password needed.</p>
            <label for="se" style={{ fontWeight: 600 }}>Work email</label>
            <div class="row" style={{ gap: '12px' }}>
              <input id="se" class="field" style={{ flex: '1 1 260px' }} type="email" required maxLength={160} autocomplete="email" value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} />
              <button class="btn" disabled={busy}>{busy ? 'Sending' : 'Email me a link'}</button>
            </div>
            {error && <p class="error" role="alert">{error}</p>}
          </>}
      </form>
    </div>
  );
}

/** The page a sign-in link opens. It swaps the one-time link for the dashboard. */
export function SponsorEnter({ token }: { token: string }) {
  const [bad, setBad] = useState(false);
  useEffect(() => { api.sponsorEnter(token).then((r) => go(`/sponsor/${r.dashboard}`, true)).catch(() => setBad(true)); }, [token]);
  return (
    <div class="page narrow">
      <div class="top"><Brand /></div>
      {bad
        ? <div class="card"><h1 style={{ fontSize: '24px' }}>This link has expired</h1><p class="muted">Sign-in links work once and for 30 minutes.</p><Link to="/sponsor" class="btn" >Send me a new link</Link></div>
        : <div aria-busy="true" />}
    </div>
  );
}
