// The owner's admin area: a menu on the left and four screens.
//   /admin            overview
//   /admin/sponsors   sponsors, with codes, branding and access for each
//   /admin/inbox      requests from companies and what learners said
//   /admin/health     is everything working, and how much is used
import { useEffect, useState } from 'preact/hooks';
import { go } from '../../router';
import { LangToggle } from '../../components/marketing';
import { Brand, Link } from '../../components/ui';
import { call, download, type Ctx, type Overview as OverviewData, type SponsorRow } from './api';
import { Ic, type IconName } from './parts';
import { Overview } from './Overview';
import { Sponsors } from './Sponsors';
import { InboxPage } from './Inbox';
import { HealthPage } from './Health';

const KEY = 'admin-token';
const saved = () => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } };

export function Admin({ path }: { path: string }) {
  const [token, setToken] = useState(saved());
  const [typed, setTyped] = useState('');
  const [open, setOpen] = useState(false);            // the password was accepted
  const [sponsors, setSponsors] = useState<SponsorRow[]>([]);
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [weeks, setWeeks] = useState(12);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function load(key = token, w = weeks) {
    try {
      const [s, o] = await Promise.all([call<{ sponsors: SponsorRow[] }>(key, 'GET', 'sponsors'), call<OverviewData>(key, 'GET', `overview?weeks=${w}`)]);
      setSponsors(s.sponsors); setOverview(o); setOpen(true); setError('');
      try { sessionStorage.setItem(KEY, key); } catch { /* private mode */ }
    } catch (e) {
      setError((e as Error).message);
      if ((e as { status?: number }).status === 401) { setOpen(false); setToken(''); try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
    }
  }
  useEffect(() => { if (token) load(); }, []);
  useEffect(() => { if (open) load(token, weeks); }, [weeks]);
  useEffect(() => { if (!note) return; const id = setTimeout(() => setNote(''), 6000); return () => clearTimeout(id); }, [note]);

  if (!token || !open) {
    return (
      <div class="page narrow">
        <div class="top" style={{ justifyContent: 'space-between' }}><Brand /><LangToggle /></div>
        <form class="card" style={{ maxWidth: '460px' }} onSubmit={(e) => { e.preventDefault(); setToken(typed); load(typed); }}>
          <h1 style={{ fontSize: '24px' }}>Admin</h1>
          <label for="pw" style={{ fontWeight: 600, fontSize: '15px' }}>Admin password</label>
          <input id="pw" class="field" type="password" autocomplete="current-password" value={typed} onInput={(e) => setTyped((e.target as HTMLInputElement).value)} required />
          {error && <p class="error" role="alert">{error}</p>}
          <button class="btn">Open the admin area</button>
        </form>
      </div>
    );
  }

  const ctx: Ctx = {
    api: (method, p, body) => call(token, method, p, body),
    file: (p, name) => download(token, p, name),
    act: async (run) => {
      setBusy(true); setError(''); setNote('');
      try { const msg = await run(); if (msg) setNote(msg); await load(); } catch (e) { setError((e as Error).message); }
      setBusy(false);
    },
    busy, sponsors, overview, weeks, setWeeks, reload: () => load(),
  };

  const [, , section = '', arg, sub] = path.split('/');
  const fresh = overview?.attention.requests?.count ?? 0, failing = overview?.attention.failing.length ?? 0;
  const items: { to: string; key: string; icon: IconName; name: string; badge?: string; alert?: boolean }[] = [
    { to: '/admin', key: '', icon: 'home', name: 'Overview' },
    { to: '/admin/sponsors', key: 'sponsors', icon: 'building', name: 'Sponsors', badge: String(sponsors.length) },
    { to: '/admin/inbox', key: 'inbox', icon: 'inbox', name: 'Inbox', badge: fresh ? String(fresh) : undefined },
    { to: '/admin/health', key: 'health', icon: 'pulse', name: 'System health', alert: failing > 0 },
  ];
  const lock = () => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setToken(''); setOpen(false); go('/admin'); };

  return (
    <div class="ad">
      <aside class="ad-side night">
        <div class="ad-brand"><Brand /><span class="ad-tag">Admin</span></div>
        <nav aria-label="Admin">
          {items.map((it) => (
            <Link to={it.to} class={`ad-nav ${section === it.key ? 'on' : ''}`}>
              <Ic d={it.icon} size={20} /><span class="name">{it.name}</span>
              {it.badge && <span class="count" data-keep>{it.badge}</span>}
              {it.alert && <span class="alarm" role="img" aria-label="A check is failing" />}
            </Link>
          ))}
        </nav>
        <div class="ad-foot"><LangToggle /><button class="ad-lock" onClick={lock}><Ic d="lock" size={20} />Lock</button></div>
      </aside>
      <div class="ad-main">
        {error && <p class="ad-flash bad" role="alert">{error}<button aria-label="Close" onClick={() => setError('')}>×</button></p>}
        {note && <p class="ad-flash" role="status">{note}</p>}
        {section === 'sponsors' ? <Sponsors ctx={ctx} selected={arg} view={sub} />
          : section === 'inbox' ? <InboxPage ctx={ctx} />
            : section === 'health' ? <HealthPage ctx={ctx} />
              : <Overview ctx={ctx} />}
      </div>
    </div>
  );
}
