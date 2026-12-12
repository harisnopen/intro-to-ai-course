// Sponsors: the list on the left, one sponsor on the right with tabs for codes, branding and access.
import { useEffect, useState } from 'preact/hooks';
import { go } from '../../router';
import { t } from '../../i18n';
import { MiraHead } from '../../components/Mira';
import { COURSES, COURSE_IDS, MODULES } from '../../shared/course';
import { usableColor } from '../../shared/util';
import { SponsorDash } from '../SponsorDash';
import type { Batch, Ctx, SponsorRow } from './api';
import { Avatar, Bar, Chip, Ic, Search, fullDay, num, pct, shortDay } from './parts';

type Tab = 'codes' | 'brand' | 'access';

export function Sponsors({ ctx, selected, view }: { ctx: Ctx; selected?: string; view?: string }) {
  const [find, setFind] = useState('');
  const adding = selected === 'new';
  const sorted = [...ctx.sponsors].sort((a, b) => b.redeemed - a.redeemed || a.name.localeCompare(b.name));
  const shown = sorted.filter((s) => s.name.toLowerCase().includes(find.trim().toLowerCase()));
  const current = adding ? undefined : sorted.find((s) => s.id === selected) ?? sorted[0];

  // the sponsor's own dashboard, shown here inside the admin area
  if (view === 'dashboard' && current && current.id === selected) {
    const link = `${location.origin}/sponsor/${current.dashboardToken}`;
    return (
      <>
        <header class="ad-top">
          <div>
            <button class="ad-btn quiet back" onClick={() => go(`/admin/sponsors/${current.id}`)}><Ic d="back" size={16} />{t('Back to {name}', { name: current.name })}</button>
            <div class="who big"><Avatar s={current} size={44} /><div class="col" style={{ gap: '2px' }}><h1 data-keep>{current.name}</h1><p class="muted">Their dashboard, exactly as the sponsor sees it</p></div></div>
          </div>
          <div class="ad-actions">
            <button class="ad-btn" onClick={() => ctx.act(() => navigator.clipboard.writeText(link).then(() => t('Dashboard link for {name} copied.', { name: current.name }), () => { throw new Error(t('Could not copy. Open the dashboard and copy its address.')); }))}><Ic d="copy" size={16} />Copy dashboard link</button>
            <a class="ad-btn" href={`/sponsor/${current.dashboardToken}`} target="_blank" rel="noopener"><Ic d="out" size={16} />Open in a new tab</a>
          </div>
        </header>
        <SponsorDash key={current.dashboardToken} token={current.dashboardToken} embedded />
      </>
    );
  }

  return (
    <>
      <header class="ad-top">
        <div><h1>Sponsors</h1><p class="muted">Codes, branding and access for each company</p></div>
        <div class="ad-actions"><button class="ad-btn" disabled={ctx.busy} onClick={() => ctx.act(() => ctx.file('sponsors.csv', 'sponsors.csv'))}><Ic d="down" size={16} />Export all sponsors</button></div>
      </header>
      <div class="ad-split">
        <section class="ad-card ad-list">
          <Search label="Find a sponsor" value={find} onInput={setFind} />
          <button class="ad-btn primary" onClick={() => go('/admin/sponsors/new')}><Ic d="plus" size={16} />Add a sponsor</button>
          <div class="items">
            {shown.map((s) => (
              <button class="item" aria-pressed={s.id === current?.id} onClick={() => go(`/admin/sponsors/${s.id}`)}>
                <Avatar s={s} size={40} />
                <span class="col" style={{ gap: '6px', flex: 1 }}><span class="line"><b data-keep>{s.name}</b><i data-keep>{num(s.redeemed)}/{num(s.codes)}</i></span><Bar value={pct(s.redeemed, s.codes)} /></span>
              </button>
            ))}
            {shown.length === 0 && <p class="muted small">{ctx.sponsors.length ? 'No sponsor matches.' : 'No sponsors yet.'}</p>}
          </div>
          <p class="muted small">{ctx.sponsors.length === 1 ? t('1 sponsor') : t('{n} sponsors · sorted by codes used', { n: ctx.sponsors.length })}</p>
        </section>
        <div class="col" style={{ flex: '1 1 560px', gap: '20px' }}>
          {adding ? <NewSponsor ctx={ctx} /> : current ? <One key={current.id} ctx={ctx} s={current} /> : <section class="ad-card"><h2>No sponsors yet</h2><p class="muted">Add your first sponsor, then create access codes for them.</p></section>}
        </div>
      </div>
    </>
  );
}

function NewSponsor({ ctx }: { ctx: Ctx }) {
  const [name, setName] = useState('');
  const [logo, setLogo] = useState('');
  return (
    <form class="ad-card" onSubmit={(e) => { e.preventDefault(); ctx.act(async () => { const made = await ctx.api<{ id: string }>('POST', 'sponsors', { name, logoUrl: logo }); go(`/admin/sponsors/${made.id}`); return 'Sponsor added.'; }); }}>
      <h2>Add a sponsor</h2>
      <p class="muted">You can add their colour, welcome message and sign-in email afterwards, under Branding and Access.</p>
      <div class="ad-fields">
        <div class="f"><label for="ns-name">Company name</label><input id="ns-name" class="ad-in" required maxLength={80} value={name} onInput={(e) => setName((e.target as HTMLInputElement).value)} /></div>
        <div class="f grow"><label for="ns-logo">Logo address (optional, https)</label><input id="ns-logo" class="ad-in" type="url" placeholder="https://…/logo.png" value={logo} onInput={(e) => setLogo((e.target as HTMLInputElement).value)} /></div>
      </div>
      <div class="ad-actions left"><button class="ad-btn primary tall" disabled={ctx.busy}>Add sponsor</button><button type="button" class="ad-btn tall" onClick={() => go('/admin/sponsors')}>Cancel</button></div>
    </form>
  );
}

function One({ ctx, s }: { ctx: Ctx; s: SponsorRow }) {
  const [tab, setTab] = useState<Tab>('codes');
  const [batches, setBatches] = useState<Batch[] | null>(null);
  const loadBatches = () => ctx.api<{ batches: Batch[] }>('GET', `sponsors/${s.id}/batches`).then((d) => setBatches(d.batches)).catch(() => setBatches([]));
  useEffect(() => { loadBatches(); }, [s.codes, s.withdrawn]);
  const unused = Math.max(0, s.codes - s.redeemed - s.withdrawn);
  const closing = (batches ?? []).filter((b) => b.validUntil && !b.withdrawn && b.codes > b.redeemed).sort((a, b) => a.validUntil.localeCompare(b.validUntil))[0];
  const link = `${location.origin}/sponsor/${s.dashboardToken}`;
  const copy = () => navigator.clipboard.writeText(link).then(() => t('Dashboard link for {name} copied.', { name: s.name }), () => { throw new Error(t('Could not copy. Open the dashboard and copy its address.')); });

  return (
    <>
      <section class="ad-card">
        <div class="ad-h">
          <div class="who big"><Avatar s={s} size={56} /><div class="col" style={{ gap: '4px' }}>
            <div class="ad-actions left"><h2 class="name" data-keep>{s.name}</h2>{s.codes > 0 ? <Chip tone="good" dot>Active</Chip> : <Chip dot>No codes yet</Chip>}</div>
            <span class="muted small" data-keep>{t('Sponsor since {date}', { date: fullDay(s.since) })}{s.email ? ` · ${t('signs in as {email}', { email: s.email })}` : ` · ${t('no sign-in email yet')}`}</span>
          </div></div>
          <div class="ad-actions">
            <button class="ad-btn" onClick={() => go(`/admin/sponsors/${s.id}/dashboard`)}><Ic d="arrow" size={16} />Open their dashboard</button>
            <button class="ad-btn" onClick={() => ctx.act(copy)}><Ic d="copy" size={16} />Copy dashboard link</button>
            <button class="ad-btn" disabled={ctx.busy || s.codes === 0} onClick={() => ctx.act(() => ctx.file(`sponsors/${s.id}/codes.csv`, `codes-${s.id}.csv`))}><Ic d="down" size={16} />All codes</button>
          </div>
        </div>
        <div class="ad-stats">
          <div><span>Codes issued</span><b>{num(s.codes)}</b><small>{s.batches === 1 ? t('1 batch') : t('{n} batches', { n: s.batches })}</small></div>
          <div><span>Used</span><b>{num(s.redeemed)}</b><small>{t('{p}% of issued', { p: pct(s.redeemed, s.codes) })}</small></div>
          <div><span>Finished</span><b>{num(s.completed)}</b><small>{t('{p}% of started', { p: pct(s.completed, s.redeemed) })}</small></div>
          <div><span>Rating</span><b>{s.rating ?? '–'}</b><small>{s.answers ? t('{n} answers', { n: s.answers }) : 'no answers yet'}</small></div>
          <div><span>Unused</span><b>{num(unused)}</b><small>{closing ? t('{n} close on {day}', { n: num(closing.codes - closing.redeemed), day: shortDay(closing.validUntil) }) : s.withdrawn ? t('{n} withdrawn', { n: s.withdrawn }) : 'no last day set'}</small></div>
        </div>
      </section>

      <section class="ad-card flush">
        <div class="ad-tabs" role="tablist" aria-label="Sponsor settings">
          {([['codes', 'Codes'], ['brand', 'Branding'], ['access', 'Access']] as const).map(([k, name]) => <button role="tab" id={`tab-${k}`} aria-selected={tab === k} aria-controls="tab-panel" onClick={() => setTab(k)}>{name}</button>)}
        </div>
        <div id="tab-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} class="ad-panel">
          {tab === 'codes' && <Codes ctx={ctx} s={s} batches={batches} reload={loadBatches} />}
          {tab === 'brand' && <Branding ctx={ctx} s={s} />}
          {tab === 'access' && <Access ctx={ctx} s={s} link={link} copy={copy} />}
        </div>
      </section>
    </>
  );
}

function Codes({ ctx, s, batches, reload }: { ctx: Ctx; s: SponsorRow; batches: Batch[] | null; reload: () => Promise<void> }) {
  const [count, setCount] = useState('100');
  const [until, setUntil] = useState('');
  const [editing, setEditing] = useState<{ batch: string; day: string } | null>(null);
  const change = (b: Batch, body: object, done: string) => ctx.act(async () => { await ctx.api('PUT', `sponsors/${s.id}/batches/${encodeURIComponent(b.batch)}`, body); await reload(); setEditing(null); return done; });
  const create = (e: Event) => {
    e.preventDefault();
    ctx.act(async () => {
      const res = await ctx.api<{ batch: string; count: number }>('POST', `sponsors/${s.id}/codes`, { count: Number(count), validUntil: until || undefined });
      await ctx.file(`sponsors/${s.id}/codes.csv?batch=${res.batch}`, `codes-${s.id}-${res.batch}.csv`);
      setUntil('');
      return t('{n} codes created for {name}. The file has been downloaded.', { n: res.count, name: s.name });
    });
  };
  return (
    <>
      <form class="ad-create" onSubmit={create}>
        <div class="col" style={{ gap: '4px', flex: '1 1 200px' }}><b>Create new codes</b><span>The file downloads straight away, ready to send to the sponsor.</span></div>
        <div class="f" style={{ width: '120px' }}><label for="cc-n">How many</label><input id="cc-n" class="ad-in" type="number" min={1} max={2000} required value={count} onInput={(e) => setCount((e.target as HTMLInputElement).value)} /></div>
        <div class="f" style={{ width: '200px' }}><label for="cc-d">Last day to start (optional)</label><input id="cc-d" class="ad-in" type="date" value={until} onInput={(e) => setUntil((e.target as HTMLInputElement).value)} /></div>
        <button class="ad-btn primary tall" disabled={ctx.busy}><Ic d="down" size={16} />Create and download</button>
      </form>
      <div class="ad-scroll framed"><table class="ad-t">
        <thead><tr><th scope="col" style={{ width: '19%' }}>Batch</th><th scope="col" style={{ width: '20%' }}>Used</th><th scope="col" style={{ width: '26%' }}>Last day to start</th><th scope="col" style={{ width: '27%' }}>Unused codes</th><th scope="col" style={{ width: '8%' }}><span class="sr">File</span></th></tr></thead>
        <tbody>
          {batches === null && <tr><td class="muted">Loading…</td><td /><td /><td /><td /></tr>}
          {batches?.length === 0 && <tr><td class="muted">No codes yet.</td><td /><td /><td /><td /></tr>}
          {batches?.map((b) => {
            const left = b.codes - b.redeemed, isEditing = editing?.batch === b.batch;
            return (
              <tr>
                <th scope="row"><span class="nowrap" data-keep>{b.batch || t('First batch')}</span><small>{t('created {date}', { date: shortDay(b.created) })}</small></th>
                <td><div class="col" style={{ gap: '6px' }}><span class="nowrap">{t('{used} of {all}', { used: num(b.redeemed), all: num(b.codes) })}</span><Bar value={pct(b.redeemed, b.codes)} /></div></td>
                <td>
                  {isEditing
                    ? <div class="ad-actions left tight"><input class="ad-in short" type="date" aria-label={t('Last day to start for batch {batch}', { batch: b.batch })} value={editing.day} onInput={(e) => setEditing({ batch: b.batch, day: (e.target as HTMLInputElement).value })} /><button class="ad-btn" disabled={ctx.busy} onClick={() => change(b, { validUntil: editing.day || null }, 'Last day saved.')}>Save</button><button class="ad-btn quiet" onClick={() => setEditing(null)}>Cancel</button></div>
                    : <div class="ad-actions left tight"><span class={b.validUntil ? 'nowrap' : 'nowrap muted'}>{b.validUntil ? fullDay(b.validUntil) : t('No last day')}</span><button class="ad-btn quiet" disabled={left === 0} onClick={() => setEditing({ batch: b.batch, day: b.validUntil })}>Change</button></div>}
                </td>
                <td>
                  {b.withdrawn > 0
                    ? <div class="ad-actions left tight"><Chip tone="warn">{t('{n} withdrawn', { n: b.withdrawn })}</Chip><button class="ad-btn" disabled={ctx.busy} onClick={() => change(b, { withdrawn: false }, 'Unused codes work again.')}>Put back</button></div>
                    : <div class="ad-actions left tight"><Chip>{t('{n} unused', { n: num(left) })}</Chip><button class="ad-btn danger" disabled={ctx.busy || left === 0} onClick={() => change(b, { withdrawn: true }, t('Unused codes of {batch} withdrawn. You can put them back.', { batch: b.batch }))}>Withdraw</button></div>}
                </td>
                <td class="n"><button class="ad-btn icon" aria-label={t('Download the codes of batch {batch}', { batch: b.batch })} onClick={() => ctx.act(() => ctx.file(`sponsors/${s.id}/codes.csv?batch=${b.batch}`, `codes-${s.id}-${b.batch}.csv`))}><Ic d="down" size={16} /></button></td>
              </tr>
            );
          })}
        </tbody>
      </table></div>
      <p class="muted small">A last day and withdrawing apply only to codes nobody has started. Codes already in use always keep working.</p>
    </>
  );
}

function Branding({ ctx, s }: { ctx: Ctx; s: SponsorRow }) {
  const start = { name: s.name, logoUrl: s.logoUrl ?? '', color: s.color ?? '', welcome: s.welcome ?? '', courses: s.courses };
  const [f, setF] = useState(start);
  const okColor = !f.color || usableColor(f.color);
  const shade = f.color && usableColor(f.color) ? f.color : 'var(--accent)';
  const save = (e: Event) => { e.preventDefault(); ctx.act(async () => { await ctx.api('PUT', `sponsors/${s.id}`, { ...f, email: s.email ?? '' }); return 'Sponsor updated.'; }); };
  const toggle = (id: string) => setF({ ...f, courses: f.courses.includes(id) ? f.courses.filter((x) => x !== id) : [...f.courses, id] });
  const sample = f.welcome.trim() || t('Welcome! We are delighted to give you this course. Enjoy getting to know AI.');
  return (
    <form class="ad-brandform" onSubmit={save}>
      <div class="col" style={{ flex: '1 1 340px', gap: '18px' }}>
        <div class="f"><label for="br-n">Company name</label><input id="br-n" class="ad-in" required maxLength={80} value={f.name} onInput={(e) => setF({ ...f, name: (e.target as HTMLInputElement).value })} /></div>
        <div class="f"><label for="br-l">Logo address</label><input id="br-l" class="ad-in" value={f.logoUrl} onInput={(e) => setF({ ...f, logoUrl: (e.target as HTMLInputElement).value })} /><small>An https address, or /sponsors/file.png for a file in the project.</small></div>
        <div class="f"><label for="br-c">Colour for buttons and highlights</label>
          <div class="ad-actions left"><span class="swatch" style={{ background: shade }} aria-hidden="true" /><input id="br-c" class="ad-in" style={{ width: '130px' }} maxLength={7} placeholder="#3D3AED" value={f.color} onInput={(e) => setF({ ...f, color: (e.target as HTMLInputElement).value.trim() })} />
            {!f.color ? <Chip>Empty uses the standard indigo</Chip> : okColor ? <Chip tone="good">White text reads well on it</Chip> : <Chip tone="bad">Too light for white text, or not a colour code</Chip>}</div></div>
        <div class="f"><label for="br-w">Welcome message</label><textarea id="br-w" class="ad-in" rows={3} maxLength={300} value={f.welcome} onInput={(e) => setF({ ...f, welcome: (e.target as HTMLTextAreaElement).value })} />
          <small>{t('{n} of 300 characters. Mira shows it and reads it aloud after the code is entered.', { n: f.welcome.length })}</small></div>
        <fieldset class="f"><legend>Short courses their learners can take</legend>
          <div class="ad-switches">{COURSE_IDS.map((id) => <button type="button" role="switch" aria-checked={f.courses.includes(id)} onClick={() => toggle(id)}><i />{COURSES[id].title}</button>)}</div></fieldset>
        <div class="ad-actions left"><button class="ad-btn primary tall" disabled={ctx.busy || !okColor}>Save changes</button><button type="button" class="ad-btn tall" onClick={() => setF(start)}>Cancel</button></div>
      </div>
      <div class="ad-preview" style={{ '--accent': shade }} aria-hidden="true">
        <div class="ad-h"><span class="k">What their learners see</span>{f.logoUrl ? <img class="logo" src={f.logoUrl} alt="" /> : <span class="slot">Sponsor logo</span>}</div>
        <div class="box"><span class="k tint">{t('Module {n} of 6', { n: 3 })}</span><b>{MODULES[2].title}</b><Bar value={42} tone="brand" /><span class="fake">Continue with Mira</span></div>
        <div class="say"><MiraHead size={48} /><p data-keep>“{sample}”</p></div>
      </div>
    </form>
  );
}

function Access({ ctx, s, link, copy }: { ctx: Ctx; s: SponsorRow; link: string; copy: () => Promise<string> }) {
  const [email, setEmail] = useState(s.email ?? '');
  const [sure, setSure] = useState(false);
  const saveEmail = (e: Event) => { e.preventDefault(); ctx.act(async () => { await ctx.api('PUT', `sponsors/${s.id}`, { name: s.name, logoUrl: s.logoUrl ?? '', welcome: s.welcome ?? '', courses: s.courses, color: s.color ?? '', email }); return 'Sign-in email saved.'; }); };
  return (
    <div class="ad-access">
      <div class="line">
        <span class="ad-ico accent"><Ic d="mail" size={22} /></span>
        <div class="col" style={{ gap: '3px', flex: '1 1 260px' }}><b>Sign-in email</b><span class="muted">The sponsor types this address at /sponsor and receives a link to their dashboard. The link works once, for 30 minutes.</span></div>
        <form class="ad-actions" onSubmit={saveEmail}><input class="ad-in" style={{ width: '250px' }} type="email" maxLength={160} aria-label="Sign-in email" value={email} onInput={(e) => setEmail((e.target as HTMLInputElement).value)} /><button class="ad-btn" disabled={ctx.busy || email === (s.email ?? '')}>Save</button></form>
      </div>
      <div class="line">
        <span class="ad-ico accent"><Ic d="send" size={22} /></span>
        <div class="col" style={{ gap: '3px', flex: '1 1 260px' }}><b>Send them a sign-in link now</b><span class="muted">Emails a fresh link to the address above. Useful when you onboard a new contact.</span></div>
        <button class="ad-btn" disabled={ctx.busy || !s.email} onClick={() => ctx.act(async () => { const r = await ctx.api<{ email: string }>('POST', `sponsors/${s.id}/send-link`); return t('Sign-in link sent to {email}.', { email: r.email }); })}><Ic d="send" size={16} />Send link</button>
      </div>
      <div class="line">
        <span class="ad-ico accent"><Ic d="key" size={22} /></span>
        <div class="col" style={{ gap: '3px', flex: '1 1 260px' }}><b>Private dashboard link</b><span class="muted">Anyone who has this link sees this sponsor's numbers and codes. Send it only to the sponsor.</span><code data-keep>{link}</code></div>
        <div class="ad-actions">
          <button class="ad-btn" onClick={() => ctx.act(copy)}><Ic d="copy" size={16} />Copy link</button>
          {sure
            ? <><button class="ad-btn danger solid" disabled={ctx.busy} onClick={() => ctx.act(async () => { await ctx.api('POST', `sponsors/${s.id}/new-link`); setSure(false); return 'New link made. The old link no longer works.'; })}>Yes, switch the old link off</button><button class="ad-btn quiet" onClick={() => setSure(false)}>Cancel</button></>
            : <button class="ad-btn danger" onClick={() => setSure(true)}><Ic d="refresh" size={16} />Make a new link</button>}
        </div>
      </div>
      <p class="muted small">Making a new link switches the old one off straight away.</p>
    </div>
  );
}
