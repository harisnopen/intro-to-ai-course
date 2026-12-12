// System health: how much is used today, every check with what it found, the limits in force and recent events.
import { useEffect, useState } from 'preact/hooks';
import { t } from '../../i18n';
import type { Ctx, Event, Health } from './api';
import { Bar, CHECK_INFO, Ic, StateChip, ago, dayTime, num, pct } from './parts';

/** One line of the log, in the reader's language. Alert texts come from the server as written. */
function sentence(e: Event, sponsorName: (id: string) => string): string {
  const v = e.vars;
  switch (e.kind) {
    case 'request': return t('New request from {company}.', { company: String(v.company ?? '') });
    case 'sponsor': return t('New sponsor: {sponsor}.', { sponsor: String(v.sponsor ?? '') });
    case 'codes': return t('{n} codes created for {sponsor}.', { n: num(Number(v.count ?? 0)), sponsor: sponsorName(String(v.sponsor ?? '')) });
    case 'daily': return v.ai ? t('Daily job ran: the AI check passed.') : t('Daily job ran: the AI check failed.');
    case 'reminders': return t('Reminders: {sent} sent, {removed} old devices removed.', { sent: Number(v.sent ?? 0), removed: Number(v.removed ?? 0) });
    case 'retention': return t('{n} learners removed after {days} days away.', { n: Number(v.removed ?? 0), days: Number(v.days ?? 0) });
    case 'check-bad': return t('{check}: the check started failing.', { check: t(CHECK_INFO[String(v.check)]?.name ?? String(v.check)) });
    case 'check-ok': return t('{check}: works again.', { check: t(CHECK_INFO[String(v.check)]?.name ?? String(v.check)) });
    case 'link-sent': return t('Sign-in link emailed to {sponsor}.', { sponsor: String(v.sponsor ?? '') });
    case 'link-new': return t('New private link made for {sponsor}.', { sponsor: String(v.sponsor ?? '') });
    case 'admin-lock': return t('Admin sign-in locked for {n} minutes after wrong passwords.', { n: Number(v.minutes ?? 15) });
    case 'alert': return t('Problem: {text}', { text: String(v.text ?? v.kind ?? '') });
    default: return e.kind;
  }
}

export function HealthPage({ ctx }: { ctx: Ctx }) {
  const [h, setH] = useState<Health | null>(null);
  const [all, setAll] = useState<Event[] | null>(null);
  const [running, setRunning] = useState('');
  useEffect(() => { ctx.api<Health>('GET', 'health').then(setH).catch(() => {}); }, []);
  if (!h) return <p class="muted">Loading…</p>;

  const run = (name?: string) => { setRunning(name ?? 'all'); return ctx.act(async () => { setH(await ctx.api<Health>('POST', 'checks', name ? { name } : {})); return name ? t('{check}: checked.', { check: t(CHECK_INFO[name].name) }) : t('All checks have run.'); }).finally(() => setRunning('')); };
  const fine = h.checks.filter((k) => k.state === 'ok').length, bad = h.checks.filter((k) => k.state === 'bad').length;
  const last = Math.max(0, ...h.checks.map((k) => k.at ?? 0));
  const sponsorName = (id: string) => ctx.sponsors.find((s) => s.id === id)?.name ?? id;
  const Use = ({ label, used, cap, note }: { label: string; used: number; cap: number; note: string }) => (
    <div class="ad-tile"><span>{label}</span><b>{num(used)}</b><Bar value={pct(used, cap)} tone={used >= cap ? 'red' : ''} /><small>{note}</small></div>
  );
  const capNote = (used: number, cap: number) => (used >= cap ? t('Today’s limit of {cap} is reached', { cap: num(cap) }) : t('{p}% of today’s limit of {cap}', { p: pct(used, cap), cap: num(cap) }));
  const events = all ?? h.events;

  return (
    <>
      <header class="ad-top">
        <div><h1>System health</h1><p class="muted">Is everything working, and how much is being used</p></div>
        <div class="ad-actions"><span class="muted small">{last ? t('Checked {when}', { when: ago(last) }) : 'Not checked yet'}</span><button class="ad-btn primary" disabled={ctx.busy} onClick={() => run()}><Ic d="refresh" size={16} />{running === 'all' ? 'Checking…' : 'Run all checks'}</button></div>
      </header>

      <section class="col" style={{ gap: '12px' }}>
        <h2>Used today</h2>
        <div class="ad-tiles four">
          <Use label="AI answers" used={h.usage.ai} cap={h.caps.ai} note={capNote(h.usage.ai, h.caps.ai)} />
          <Use label="Spoken answers" used={h.usage.voice} cap={h.caps.voice} note={capNote(h.usage.voice, h.caps.voice)} />
          <Use label="Live conversations" used={h.usage.talk} cap={h.caps.talk} note={capNote(h.usage.talk, h.caps.talk)} />
          <Use label="Learners active" used={h.usage.active} cap={Math.max(1, h.usage.learners)} note={t('of {n} with a code', { n: num(h.usage.learners) })} />
        </div>
      </section>

      <section class="ad-card flush">
        <div class="ad-h pad"><h2>Checks</h2><span class="muted small">{bad ? t('{n} failing · {m} fine', { n: bad, m: fine }) : last ? t('{m} of {all} are fine', { m: fine, all: h.checks.length }) : 'Press “Run all checks” to see how things are.'}</span></div>
        <div class="ad-scroll"><table class="ad-t">
          <thead><tr><th scope="col" style={{ width: '24%' }}>Check</th><th scope="col" style={{ width: '13%' }}>Status</th><th scope="col" style={{ width: '13%' }}>Last run</th><th scope="col" style={{ width: '39%' }}>What it found</th><th scope="col" style={{ width: '11%' }}><span class="sr">Run</span></th></tr></thead>
          <tbody>
            {h.checks.map((k) => { const info = CHECK_INFO[k.name]; return (
              <tr>
                <th scope="row">{info.name}<small>{info.what}</small></th>
                <td><StateChip state={k.state} /></td>
                <td class="muted nowrap">{k.at ? ago(k.at) : t('Never')}</td>
                <td class={`found ${k.state === 'bad' ? 'bad' : ''}`} data-keep>{k.detail}</td>
                <td class="n"><button class="ad-btn" disabled={ctx.busy} onClick={() => run(k.name)} aria-label={`${t(info.action)}: ${t(info.name)}`}>{running === k.name ? '…' : t(info.action)}</button></td>
              </tr>
            ); })}
          </tbody>
        </table></div>
      </section>

      <div class="ad-row top">
        <section class="ad-card">
          <h2>Limits in force</h2>
          <dl class="ad-limits">
            <div><dt>AI answers per learner, per day</dt><dd>{num(h.limits.ai)}</dd></div>
            <div><dt>Spoken answers per learner, per day</dt><dd>{num(h.limits.voice)}</dd></div>
            <div><dt>Live conversations per learner, per day</dt><dd>{num(h.limits.talk)}</dd></div>
            <div><dt>Devices per code</dt><dd>{num(h.limits.devices)}</dd></div>
            <div><dt>Whole-site AI answers per day</dt><dd>{num(h.caps.ai)}</dd></div>
            <div><dt>Whole-site spoken answers per day</dt><dd>{num(h.caps.voice)}</dd></div>
            <div><dt>Whole-site live conversations per day</dt><dd>{num(h.caps.talk)}</dd></div>
            <div><dt>Learner data kept for</dt><dd>{h.limits.retentionDays ? t('{n} days after the last visit', { n: h.limits.retentionDays }) : t('Until the learner deletes it')}</dd></div>
          </dl>
          <p class="muted small">Change these on your computer with “npm run set”, then “npm run go-live”.</p>
        </section>
        <section class="ad-card wide">
          <div class="ad-h"><h2>Recent events</h2>{!all && h.events.length >= 12 && <button class="ad-btn quiet" onClick={() => ctx.api<{ events: Event[] }>('GET', 'events').then((r) => setAll(r.events)).catch(() => {})}>See all</button>}</div>
          {events.length === 0 ? <p class="muted">Nothing has happened yet.</p> : (
            <ul class="ad-events">{events.map((e) => <li><i class={e.tone} /><time>{dayTime(e.at)}</time><span data-keep>{sentence(e, sponsorName)}</span></li>)}</ul>
          )}
        </section>
      </div>
    </>
  );
}
