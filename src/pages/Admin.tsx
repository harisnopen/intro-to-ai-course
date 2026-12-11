import { COURSES, COURSE_IDS } from '../shared/course';
import { t } from '../i18n';
import { Brand, LangSwitch } from '../components/ui';
import { usableColor } from '../shared/util';
import { useEffect, useState } from 'preact/hooks';

interface Batch { batch: string; codes: number; redeemed: number; created: string; validUntil: string; withdrawn: number }
interface SponsorRow { id: string; name: string; logoUrl: string | null; dashboardToken: string; welcome: string | null; email: string | null; courses: string[]; color: string | null; codes: number; redeemed: number; completed: number }
interface Req { id: number; company: string; name: string; email: string; codes: number | null; message: string | null; created: string }
interface Fb { answers: number; rating: number | null; recommend: number | null; comments: { rating: number; comment: string; sponsor: string; created: string }[] }

const KEY = 'admin-token';
const saved = () => { try { return sessionStorage.getItem(KEY) ?? ''; } catch { return ''; } };

async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/admin/${path}`, {
    method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong.'), { status: res.status });
  return data as T;
}

async function download(token: string, path: string, name: string) {
  const res = await fetch(`/api/admin/${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Could not download the codes.');
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

export function Admin() {
  const [token, setToken] = useState(saved());
  const [typed, setTyped] = useState('');
  const [rows, setRows] = useState<SponsorRow[] | null>(null);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('');
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [reqs, setReqs] = useState<Req[]>([]);
  const [fb, setFb] = useState<Fb | null>(null);
  const [until, setUntil] = useState<Record<string, string>>({});   // last day for new codes, per sponsor
  const [batches, setBatches] = useState<{ sponsor: SponsorRow; list: Batch[] } | null>(null);
  const [batchDay, setBatchDay] = useState<Record<string, string>>({});
  const openBatches = (r: SponsorRow) => call<{ batches: Batch[] }>(token, 'GET', `sponsors/${r.id}/batches`).then((d) => setBatches({ sponsor: r, list: d.batches }));
  const changeBatch = (b: Batch, body: object, done: string) => act(async () => { await call(token, 'PUT', `sponsors/${batches!.sponsor.id}/batches/${encodeURIComponent(b.batch)}`, body); await openBatches(batches!.sponsor); return done; });
  const [aiReport, setAiReport] = useState<{ way: string; ok: boolean; ms: number; detail: string }[] | null>(null);
  const [edit, setEdit] = useState<{ id: string; name: string; logoUrl: string; welcome: string; email: string; courses: string[]; color: string } | null>(null);

  async function load(key = token) {
    try {
      setRows((await call<{ sponsors: SponsorRow[] }>(key, 'GET', 'sponsors')).sponsors); setError('');
      call<{ requests: Req[] }>(key, 'GET', 'requests').then((r) => setReqs(r.requests)).catch(() => {});
      call<Fb>(key, 'GET', 'feedback').then(setFb).catch(() => {});
      try { sessionStorage.setItem(KEY, key); } catch { /* private mode */ }
    } catch (e) {
      setRows(null); setError((e as Error).message);
      if ((e as { status?: number }).status === 401) { setToken(''); try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } }
    }
  }
  useEffect(() => { if (token) load(); }, []);

  async function act(fn: () => Promise<string | void>) {
    setBusy(true); setError(''); setNote('');
    try { const msg = await fn(); if (msg) setNote(msg); await load(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  }

  if (!token || !rows) {
    return (
      <div class="page narrow">
        <div class="top"><Brand /></div>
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

  const totals = rows.reduce((t, r) => ({ codes: t.codes + r.codes, redeemed: t.redeemed + r.redeemed, completed: t.completed + r.completed }), { codes: 0, redeemed: 0, completed: 0 });
  return (
    <div class="page">
      <div class="top" style={{ justifyContent: 'space-between' }}>
        <Brand />
        <LangSwitch />
        <button class="btn ghost" style={{ minHeight: '44px' }} onClick={() => { try { sessionStorage.removeItem(KEY); } catch { /* ignore */ } setToken(''); setRows(null); }}>Lock</button>
      </div>
      <h1 style={{ fontSize: '30px' }}>Sponsors and codes</h1>
      <div class="card">
        <div class="row" style={{ alignItems: 'center', gap: '12px' }}>
          <button class="btn ghost" disabled={busy} onClick={() => act(async () => { setAiReport((await call<{ report: { way: string; ok: boolean; ms: number; detail: string }[] }>(token, 'GET', 'ai-test')).report); return 'AI test finished.'; })}>Test the AI</button>
          <button class="btn ghost" disabled={busy} onClick={() => act(async () => { setAiReport((await call<{ report: { way: string; ok: boolean; ms: number; detail: string }[] }>(token, 'GET', 'voice-test')).report); return 'Voice test finished.'; })}>Test Mira's voice</button>
          <button class="btn ghost" disabled={busy} onClick={() => act(async () => { await call(token, 'POST', 'alert-test'); return 'Test alert sent. Check that it arrived.'; })}>Send a test alert</button>
          <span class="muted" style={{ fontSize: '14px' }}>Asks the AI one small question in each way the site tries. Use it when learners see “The AI did not answer”.</span>
        </div>
        {aiReport && <ul style={{ margin: 0, paddingLeft: '20px', display: 'flex', flexDirection: 'column', gap: '6px', fontSize: '14px' }}>{aiReport.map((r) => <li><b>{r.ok ? 'Works' : 'Fails'}</b> · {r.way} · {r.ms} ms<br /><span class="muted" style={{ overflowWrap: 'anywhere' }}>{r.detail}</span></li>)}</ul>}
      </div>

      <div class="tiles">
        <div class="tile"><span>Sponsors</span><b>{rows.length}</b></div>
        <div class="tile"><span>Codes issued</span><b>{totals.codes}</b></div>
        <div class="tile"><span>Codes used</span><b>{totals.redeemed}</b></div>
        <div class="tile"><span>Finished the course</span><b>{totals.completed}</b></div>
        <div class="tile"><span>Learner rating</span><b>{fb?.rating ?? '–'}</b><small>{fb?.answers ? t('{n} answers · {p}% would recommend', { n: fb.answers, p: fb.recommend ?? 0 }) : 'no answers yet'}</small></div>
      </div>

      {error && <p class="error" role="alert">{error}</p>}
      {note && <p class="pill" role="status" style={{ alignSelf: 'flex-start' }}>{note}</p>}

      <form class="card" onSubmit={(e) => { e.preventDefault(); act(async () => { await call(token, 'POST', 'sponsors', { name, logoUrl: logo }); setName(''); setLogo(''); return 'Sponsor added.'; }); }}>
        <h2 style={{ fontSize: '19px' }}>Add a sponsor</h2>
        <div class="row" style={{ gap: '12px', alignItems: 'flex-end' }}>
          <div class="col" style={{ flex: '1 1 220px', gap: '6px' }}><label for="sn" style={{ fontSize: '14px', fontWeight: 600 }}>Company name</label>
            <input id="sn" class="field" value={name} maxLength={80} required onInput={(e) => setName((e.target as HTMLInputElement).value)} /></div>
          <div class="col" style={{ flex: '2 1 300px', gap: '6px' }}><label for="sl" style={{ fontSize: '14px', fontWeight: 600 }}>Logo address (optional, https)</label>
            <input id="sl" class="field" type="url" value={logo} placeholder="https://…/logo.png" onInput={(e) => setLogo((e.target as HTMLInputElement).value)} /></div>
          <button class="btn" disabled={busy}>Add sponsor</button>
        </div>
      </form>

      <div class="card" style={{ padding: 0, overflow: 'hidden' }}>
        <div class="scroll">
          <table class="grid">
            <thead><tr><th>Sponsor</th><th class="num">Codes</th><th class="num">Used</th><th class="num">Finished</th><th>New codes (how many, optional last day to start)</th><th>Downloads and dashboard</th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={6} class="muted">No sponsors yet. Add one above.</td></tr>}
              {rows.map((r) => (
                <tr>
                  <td><b>{r.name}</b></td>
                  <td class="num">{r.codes}</td><td class="num">{r.redeemed}</td><td class="num">{r.completed}</td>
                  <td>
                    <form class="row" style={{ gap: '8px', flexWrap: 'nowrap' }} onSubmit={(e) => { e.preventDefault(); const n = Number(counts[r.id] ?? '100');
                      act(async () => { const res = await call<{ batch: string; count: number }>(token, 'POST', `sponsors/${r.id}/codes`, { count: n, validUntil: until[r.id] || undefined }); await download(token, `sponsors/${r.id}/codes.csv?batch=${res.batch}`, `codes-${r.id}-${res.batch}.csv`); return t('{n} codes created for {name}. The file has been downloaded.', { n: res.count, name: r.name }); }); }}>
                      <label for={`n-${r.id}`} style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>{t('How many codes for {name}', { name: r.name })}</label>
                      <input id={`n-${r.id}`} class="field" style={{ width: '96px', minHeight: '44px' }} type="number" min={1} max={2000} value={counts[r.id] ?? '100'} onInput={(e) => setCounts({ ...counts, [r.id]: (e.target as HTMLInputElement).value })} />
                      <label for={`u-${r.id}`} style={{ position: 'absolute', width: '1px', height: '1px', overflow: 'hidden' }}>Last day these codes can be started (optional)</label>
                      <input id={`u-${r.id}`} class="field" style={{ width: '150px', minHeight: '44px' }} type="date" title="Last day these codes can be started (optional)" value={until[r.id] ?? ''} onInput={(e) => setUntil({ ...until, [r.id]: (e.target as HTMLInputElement).value })} />
                      <button class="btn" style={{ minHeight: '44px', padding: '0 14px' }} disabled={busy}>Create</button>
                    </form>
                  </td>
                  <td>
                    <div class="row" style={{ gap: '8px' }}>
                      <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px' }} onClick={() => setEdit({ id: r.id, name: r.name, logoUrl: r.logoUrl ?? '', welcome: r.welcome ?? '', email: r.email ?? '', courses: r.courses, color: r.color ?? '' })}>Edit</button>
                      <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px' }} onClick={() => act(() => openBatches(r).then(() => undefined))}>Batches</button>
                      <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px' }} onClick={() => act(() => download(token, `sponsors/${r.id}/codes.csv`, `codes-${r.id}.csv`))}>All codes</button>
                      <a class="btn ghost" style={{ minHeight: '44px', padding: '0 14px' }} href={`/sponsor/${r.dashboardToken}`} target="_blank" rel="noopener">Open dashboard</a>
                      <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px' }} onClick={() => navigator.clipboard.writeText(`${location.origin}/sponsor/${r.dashboardToken}`).then(() => setNote(t('Dashboard link for {name} copied.', { name: r.name })), () => setError('Could not copy. Open the dashboard and copy its address.'))}>Copy link</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      {batches && (
        <div class="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div class="row" style={{ padding: '20px 24px 4px', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2 style={{ fontSize: '19px' }}>{t('Code batches of {name}', { name: batches.sponsor.name })}</h2>
            <button class="btn ghost" style={{ minHeight: '44px', padding: '0 14px' }} onClick={() => setBatches(null)}>Close</button>
          </div>
          <p class="muted" style={{ padding: '0 24px', fontSize: '14px' }}>A last day and withdrawing apply to codes nobody has started yet. Codes already in use always keep working.</p>
          <div class="scroll">
            <table class="grid">
              <thead><tr><th>Batch</th><th class="num">Codes</th><th class="num">Used</th><th>Last day to start</th><th>Unused codes</th></tr></thead>
              <tbody>
                {batches.list.length === 0 && <tr><td colSpan={5} class="muted">No codes yet.</td></tr>}
                {batches.list.map((b) => (
                  <tr>
                    <td>{b.batch || 'First batch'}<br /><span class="muted" style={{ fontSize: '13px' }}>{t('created {date}', { date: b.created })}</span></td>
                    <td class="num">{b.codes}</td><td class="num">{b.redeemed}</td>
                    <td>
                      <div class="row" style={{ gap: '8px', flexWrap: 'nowrap' }}>
                        <input class="field" style={{ width: '150px', minHeight: '44px' }} type="date" aria-label={t('Last day to start for batch {batch}', { batch: b.batch })} value={batchDay[b.batch] ?? b.validUntil} onInput={(e) => setBatchDay({ ...batchDay, [b.batch]: (e.target as HTMLInputElement).value })} />
                        <button class="btn ghost" style={{ minHeight: '44px', padding: '0 12px' }} disabled={busy} onClick={() => changeBatch(b, { validUntil: (batchDay[b.batch] ?? b.validUntil) || null }, 'Last day saved.')}>Save</button>
                      </div>
                    </td>
                    <td>
                      {b.withdrawn > 0
                        ? <div class="row" style={{ gap: '8px', alignItems: 'center' }}><span>{t('{n} withdrawn', { n: b.withdrawn })}</span><button class="btn ghost" style={{ minHeight: '44px', padding: '0 12px' }} disabled={busy} onClick={() => changeBatch(b, { withdrawn: false }, 'Unused codes work again.')}>Put back</button></div>
                        : <button class="btn ghost" style={{ minHeight: '44px', padding: '0 12px' }} disabled={busy || b.codes === b.redeemed} onClick={() => changeBatch(b, { withdrawn: true }, t('Unused codes of {batch} withdrawn. You can put them back.', { batch: b.batch }))}>{t('Withdraw {n} unused', { n: b.codes - b.redeemed })}</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      {edit && (
        <form class="card" onSubmit={(e) => { e.preventDefault(); act(async () => { await call(token, 'PUT', `sponsors/${edit.id}`, edit); setEdit(null); return 'Sponsor updated.'; }); }}>
          <h2 style={{ fontSize: '19px' }}>{t('Edit {name}', { name: edit.name })}</h2>
          <div class="row" style={{ gap: '12px' }}>
            <div class="col" style={{ flex: '1 1 220px', gap: '6px' }}><label for="en" style={{ fontSize: '14px', fontWeight: 600 }}>Company name</label><input id="en" class="field" required maxLength={80} value={edit.name} onInput={(e) => setEdit({ ...edit, name: (e.target as HTMLInputElement).value })} /></div>
            <div class="col" style={{ flex: '2 1 300px', gap: '6px' }}><label for="el" style={{ fontSize: '14px', fontWeight: 600 }}>Logo address (https, or /sponsors/file.png for a file in public/sponsors)</label><input id="el" class="field" type="text" value={edit.logoUrl} onInput={(e) => setEdit({ ...edit, logoUrl: (e.target as HTMLInputElement).value })} /></div>
          </div>
          <div class="col" style={{ gap: '6px' }}><label for="em" style={{ fontSize: '14px', fontWeight: 600 }}>Sign-in email (optional). The sponsor enters it at /sponsor and receives a link to their dashboard.</label>
            <input id="em" class="field" type="email" maxLength={160} style={{ maxWidth: '420px' }} value={edit.email} onInput={(e) => setEdit({ ...edit, email: (e.target as HTMLInputElement).value })} /></div>
          <div class="row" style={{ gap: '24px' }}>
            <fieldset style={{ border: 0, padding: 0, margin: 0, flex: '1 1 320px' }}>
              <legend style={{ fontSize: '14px', fontWeight: 600, padding: 0, marginBottom: '8px' }}>Short courses their learners can take</legend>
              <div class="row" style={{ gap: '8px' }}>
                {COURSE_IDS.map((id) => <button type="button" class="chip" aria-pressed={edit.courses.includes(id)} onClick={() => setEdit({ ...edit, courses: edit.courses.includes(id) ? edit.courses.filter((x) => x !== id) : [...edit.courses, id] })}>{COURSES[id].title}</button>)}
              </div>
            </fieldset>
            <div class="col" style={{ flex: '1 1 260px', gap: '6px' }}>
              <label for="ec" style={{ fontSize: '14px', fontWeight: 600 }}>Their colour for buttons and highlights (optional)</label>
              <div class="row" style={{ gap: '8px', alignItems: 'center', flexWrap: 'nowrap' }}>
                <input id="ec" class="field" style={{ width: '140px' }} value={edit.color} maxLength={7} placeholder="#3D3AED" onInput={(e) => setEdit({ ...edit, color: (e.target as HTMLInputElement).value.trim() })} />
                <span aria-hidden="true" style={{ width: '44px', height: '44px', borderRadius: '12px', border: '1px solid var(--line-strong)', background: /^#[0-9a-fA-F]{6}$/.test(edit.color) ? edit.color : 'var(--accent)' }} />
                <span class="muted" style={{ fontSize: '13px' }}>{!edit.color ? 'Empty uses the standard indigo.' : usableColor(edit.color) ? 'White text reads well on it.' : 'Too light for white button text, or not a colour code.'}</span>
              </div>
            </div>
          </div>
          <div class="col" style={{ gap: '6px' }}><label for="ew" style={{ fontSize: '14px', fontWeight: 600 }}>Welcome message (optional, up to 300 characters). Mira shows it and reads it aloud right after a learner enters their code.</label>
            <textarea id="ew" class="field" style={{ minHeight: '80px' }} maxLength={300} value={edit.welcome} placeholder="Welcome! We are delighted to give you this course. Enjoy getting to know AI." onInput={(e) => setEdit({ ...edit, welcome: (e.target as HTMLTextAreaElement).value })} /></div>
          <div class="row" style={{ gap: '10px' }}><button class="btn" disabled={busy}>Save</button><button type="button" class="btn ghost" onClick={() => setEdit(null)}>Cancel</button></div>
        </form>
      )}

      <div class="card" style={{ padding: 0, overflow: 'hidden' }}>
        <h2 style={{ fontSize: '19px', padding: '20px 24px 8px' }}>Requests from companies</h2>
        <div class="scroll"><table class="grid">
          <thead><tr><th>Date</th><th>Company</th><th>Contact</th><th class="num">Codes wanted</th><th>Message</th></tr></thead>
          <tbody>
            {reqs.length === 0 && <tr><td colSpan={5} class="muted">None yet. They come from the “Request codes” form on /companies.</td></tr>}
            {reqs.map((q) => <tr><td>{q.created}</td><td><b>{q.company}</b></td><td>{q.name}<br /><a href={`mailto:${q.email}`}>{q.email}</a></td><td class="num">{q.codes ?? ''}</td><td style={{ maxWidth: '360px', overflowWrap: 'anywhere' }}>{q.message}</td></tr>)}
          </tbody>
        </table></div>
      </div>

      {fb && fb.comments.length > 0 && (
        <div class="card">
          <h2 style={{ fontSize: '19px' }}>What learners said</h2>
          {fb.comments.map((cm) => <div class="kit"><b>{cm.rating}/5</b> · {cm.sponsor} · {cm.created}{'\n'}{cm.comment}</div>)}
        </div>
      )}

      <p class="muted" style={{ fontSize: '14px' }}>Each sponsor's dashboard link is private: anyone who has it can see that sponsor's numbers and codes, so send it only to the sponsor.</p>
    </div>
  );
}
