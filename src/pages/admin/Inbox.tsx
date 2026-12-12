// Requests from companies, and what learners said in the survey.
import { useEffect, useState } from 'preact/hooks';
import { go } from '../../router';
import { t } from '../../i18n';
import type { Ctx, Inbox, Req } from './api';
import { Bar, Chip, Ic, Search, ago, num, pct, shortDay } from './parts';

type Filter = 'all' | Req['status'];

export function InboxPage({ ctx }: { ctx: Ctx }) {
  const [data, setData] = useState<Inbox | null>(null);
  const [find, setFind] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [only, setOnly] = useState<'all' | 'low'>('all');
  const [sponsor, setSponsor] = useState('');
  const [more, setMore] = useState(6);
  const load = () => ctx.api<Inbox>('GET', 'inbox').then(setData);
  useEffect(() => { load().catch(() => {}); }, []);
  if (!data) return <p class="muted">Loading…</p>;

  const count = (s: Filter) => (s === 'all' ? data.requests.length : data.requests.filter((r) => r.status === s).length);
  const q = find.trim().toLowerCase();
  const reqs = data.requests.filter((r) => (filter === 'all' || r.status === filter) && (!q || r.company.toLowerCase().includes(q) || r.email.toLowerCase().includes(q)));
  const run = (work: () => Promise<string | void>) => ctx.act(async () => { const msg = await work(); await load(); return msg; });
  const mark = (r: Req, status: 'new' | 'replied') => run(async () => { await ctx.api('PUT', `requests/${r.id}`, { status }); return status === 'replied' ? t('Marked as replied.') : t('Marked as new.'); });
  const promote = (r: Req) => run(async () => {
    const made = await ctx.api<{ id: string; emailSaved?: boolean }>('POST', `requests/${r.id}/sponsor`);
    go(`/admin/sponsors/${made.id}`);
    return t('{company} is now a sponsor. Create their first codes below.', { company: r.company });
  });
  const mailto = (r: Req) => `mailto:${r.email}?subject=${encodeURIComponent(t('Your request for Intro to AI codes'))}`;

  const fb = data.feedback, most = Math.max(1, ...fb.stars.map((s) => s.n));
  const names = [...new Map(fb.comments.map((c) => [c.sponsorId, c.sponsor])).entries()];
  const comments = fb.comments.filter((c) => (only === 'all' || c.rating <= 3) && (!sponsor || c.sponsorId === sponsor));

  return (
    <>
      <header class="ad-top">
        <div><h1>Requests and feedback</h1><p class="muted">What companies ask for, and what learners tell us</p></div>
        <div class="ad-actions"><Search label="Find a company" value={find} onInput={setFind} /></div>
      </header>
      <div class="ad-row top">
        <section class="col" style={{ flex: '3 1 520px', gap: '14px' }}>
          <div class="ad-h"><h2 class="big">Requests from companies</h2>
            <div class="ad-pills" role="group" aria-label="Show">
              {([['all', 'All'], ['new', 'New'], ['replied', 'Replied'], ['sponsor', 'Sponsors']] as const).map(([k, name]) => <button aria-pressed={filter === k} onClick={() => setFilter(k)}>{t(name)} · {count(k)}</button>)}
            </div>
          </div>
          {reqs.length === 0 && <div class="ad-card"><p class="muted">{data.requests.length ? 'No request matches.' : 'None yet. They come from the “Request codes” form on /companies.'}</p></div>}
          {reqs.map((r) => (
            <article class={`ad-req ${r.status}`}>
              <div class="ad-h"><div class="ad-actions left"><b class="co" data-keep>{r.company}</b>{r.status === 'new' ? <Chip tone="accent" dot>New</Chip> : r.status === 'replied' ? <Chip dot>Replied</Chip> : <Chip tone="good" dot>Became a sponsor</Chip>}</div><span class="muted small">{ago(r.at)}</span></div>
              <div class="meta"><span data-keep>{r.name} · <a href={`mailto:${r.email}`}>{r.email}</a></span>{r.codes && <span class="muted">{t('Wants about {n} codes', { n: num(r.codes) })}</span>}</div>
              {r.message && <p class="msg" data-keep>{r.message}</p>}
              <div class="ad-actions left">
                {r.status === 'new' && <><a class="ad-btn primary" href={mailto(r)}><Ic d="mail" size={16} />Reply by email</a><button class="ad-btn" disabled={ctx.busy} onClick={() => promote(r)}><Ic d="plus" size={16} />Make them a sponsor</button><button class="ad-btn quiet" disabled={ctx.busy} onClick={() => mark(r, 'replied')}>Mark as replied</button></>}
                {r.status === 'replied' && <><button class="ad-btn" disabled={ctx.busy} onClick={() => promote(r)}><Ic d="plus" size={16} />Make them a sponsor</button><a class="ad-btn quiet" href={mailto(r)}><Ic d="mail" size={16} />Reply again</a><button class="ad-btn quiet" disabled={ctx.busy} onClick={() => mark(r, 'new')}>Mark as new</button></>}
                {r.status === 'sponsor' && r.sponsorId && <button class="ad-btn quiet" onClick={() => go(`/admin/sponsors/${r.sponsorId}`)}><Ic d="arrow" size={16} />Open sponsor</button>}
              </div>
            </article>
          ))}
        </section>

        <div class="col" style={{ flex: '2 1 380px', gap: '20px' }}>
          <section class="ad-card">
            <div class="ad-h"><h2>What learners said</h2><button class="ad-btn quiet" disabled={ctx.busy || !fb.answers} onClick={() => ctx.act(() => ctx.file('feedback.csv', 'feedback.csv'))}><Ic d="down" size={16} />Export</button></div>
            {fb.answers === 0 ? <p class="muted">No answers yet. Learners are asked after they finish the course.</p> : <>
              <div class="ad-score"><div class="col" style={{ gap: '2px' }}><b>{fb.rating}</b><span class="muted small">{t('out of 5 · {n} answers', { n: num(fb.answers) })}</span></div>
                <div class="stars">{fb.stars.map((s) => <div><span>{s.stars === 1 ? t('1 star') : t('{n} stars', { n: s.stars })}</span><Bar value={pct(s.n, most)} thick /><b>{num(s.n)}</b></div>)}</div></div>
              <p class="ad-good"><Ic d="tick" size={18} />{t('{p}% would recommend the course to a friend', { p: fb.recommend ?? 0 })}</p>
            </>}
          </section>
          <section class="ad-card">
            <div class="ad-h"><h2>Comments</h2>
              <div class="ad-actions"><div class="ad-pills" role="group" aria-label="Show comments"><button aria-pressed={only === 'all'} onClick={() => setOnly('all')}>All</button><button aria-pressed={only === 'low'} onClick={() => setOnly('low')}>3 or lower</button></div>
                {names.length > 1 && <select class="ad-in short" aria-label="Sponsor" value={sponsor} onChange={(e) => setSponsor((e.target as HTMLSelectElement).value)}><option value="">{t('All sponsors')}</option>{names.map(([id, name]) => <option value={id}>{name}</option>)}</select>}</div>
            </div>
            {comments.length === 0 ? <p class="muted">{fb.comments.length ? 'No comment matches.' : 'No comments yet.'}</p> : (
              <ul class="ad-comments">{comments.slice(0, more).map((c) => <li><div class="ad-actions left"><Chip tone={c.rating >= 4 ? 'good' : c.rating === 3 ? 'warn' : 'bad'}>{t('{n} of 5', { n: c.rating })}</Chip><span class="muted small" data-keep>{c.sponsor} · {shortDay(c.at)}</span></div><p data-keep>{c.comment}</p></li>)}</ul>
            )}
            {comments.length > more && <div><button class="ad-btn" onClick={() => setMore(more + 10)}>Show more comments</button></div>}
          </section>
        </div>
      </div>
    </>
  );
}
