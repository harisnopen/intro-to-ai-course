// The first admin screen: totals, the weekly chart, what needs attention, the sponsors and where learners stop.
import { useState } from 'preact/hooks';
import { go } from '../../router';
import { locale, t } from '../../i18n';
import type { Ctx } from './api';
import { WeekChart } from './Chart';
import { Avatar, Bar, CHECK_INFO, CHECK_SHORT, Chip, Ic, Search, Seg, ago, num, pct, shortDay, type IconName } from './parts';

const todayLine = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });

export function Overview({ ctx }: { ctx: Ctx }) {
  const [find, setFind] = useState('');
  const o = ctx.overview;
  if (!o) return <p class="muted">Loading…</p>;
  const { totals, rating, attention } = o;
  const rows = ctx.sponsors.filter((s) => s.name.toLowerCase().includes(find.trim().toLowerCase()));
  const startOf = o.funnel[0]?.learners ?? 0;
  const drops = o.funnel.slice(1).map((f, i) => ({ from: o.funnel[i].step, to: f.step, lost: o.funnel[i].learners - f.learners }));
  const worst = drops.reduce((a, b) => (b.lost > a.lost ? b : a), { from: '', to: '', lost: 0 });
  const stepName = (s: string) => (s === 'start' ? t('Entered a code') : s === 'certificate' ? t('Certificate') : t('Module {n}', { n: s.slice(1) }));
  const waiting = (attention.requests ? 1 : 0) + attention.closing.length + attention.failing.length;
  const lastCheck = Math.max(0, ...o.checks.map((k) => k.at ?? 0));

  const Todo = ({ icon, tone, title, text, action, to }: { icon: IconName; tone: string; title: string; text: string; action: string; to: string }) => (
    <li><span class={`ad-ico ${tone}`}><Ic d={icon} size={20} /></span><div class="col" style={{ gap: '3px', flex: 1 }}><b>{title}</b><span class="muted">{text}</span></div><button class="ad-btn" onClick={() => go(to)}>{action}</button></li>
  );

  return (
    <>
      <header class="ad-top">
        <div><h1>Overview</h1><p class="muted" data-keep>{todayLine.format(new Date())} · {t('everything across all sponsors')}</p></div>
        <div class="ad-actions"><Search label="Find a sponsor" value={find} onInput={setFind} /><button class="ad-btn" disabled={ctx.busy} onClick={() => ctx.act(() => ctx.file('sponsors.csv', 'sponsors.csv'))}><Ic d="down" size={16} />Export report</button></div>
      </header>

      <div class="ad-tiles">
        <div class="ad-tile"><span>Sponsors</span><b>{num(totals.sponsors)}</b><small>{t('{n} added this month', { n: totals.sponsorsMonth })}</small></div>
        <div class="ad-tile"><span>Codes issued</span><b>{num(totals.codes)}</b><small>{t('in {n} batches', { n: totals.batches })}</small></div>
        <div class="ad-tile"><span>Codes used{totals.redeemedWeek > 0 && <em>{t('+{n} this week', { n: num(totals.redeemedWeek) })}</em>}</span><b>{num(totals.redeemed)}</b><small>{t('{p}% of issued', { p: pct(totals.redeemed, totals.codes) })}</small></div>
        <div class="ad-tile"><span>Finished the course{totals.completedWeek > 0 && <em>{t('+{n} this week', { n: num(totals.completedWeek) })}</em>}</span><b>{num(totals.completed)}</b><small>{t('{p}% of those who started', { p: pct(totals.completed, totals.redeemed) })}</small></div>
        <div class="ad-tile"><span>Learner rating</span><b>{rating.rating ?? '–'}</b><small>{rating.answers ? t('{n} answers · {p}% would recommend', { n: rating.answers, p: rating.recommend ?? 0 }) : 'no answers yet'}</small></div>
      </div>

      <div class="ad-row">
        <section class="ad-card wide">
          <div class="ad-h"><h2>Learners per week</h2><Seg label="Period" value={ctx.weeks} options={[[4, t('4 weeks')], [12, t('12 weeks')], [0, t('All time')]]} onPick={ctx.setWeeks} /></div>
          <WeekChart series={o.series} />
        </section>
        <section class="ad-card">
          <div class="ad-h"><h2>Needs your attention</h2>{waiting > 0 && <Chip tone="accent">{waiting}</Chip>}</div>
          {waiting === 0 ? <p class="ad-calm"><Ic d="tick" size={20} />Nothing is waiting for you.</p> : (
            <ul class="ad-todo">
              {attention.requests && <Todo icon="inbox" tone="accent" to="/admin/inbox"
                title={attention.requests.count === 1 ? t('1 new request from a company') : t('{n} new requests from companies', { n: attention.requests.count })}
                text={attention.requests.codes ? t('Newest: {company} asked for about {n} codes, {when}.', { company: attention.requests.company ?? '', n: num(attention.requests.codes), when: ago(attention.requests.at) }) : t('Newest: {company}, {when}.', { company: attention.requests.company ?? '', when: ago(attention.requests.at) })} action={t('Open')} />}
              {attention.closing.map((b) => <Todo icon="cal" tone="warn" to={`/admin/sponsors/${b.sponsorId}`} title={t('A batch is about to close')}
                text={t('{sponsor}, batch {batch}: {n} unused codes, last day to start is {day}.', { sponsor: b.sponsor, batch: b.batch, n: num(b.unused), day: shortDay(b.lastDay) })} action={t('View')} />)}
              {attention.failing.map((k) => <Todo icon="warn" tone="bad" to="/admin/health" title={t('{check}: the check failed', { check: t(CHECK_INFO[k.name]?.name ?? k.name) })} text={`${ago(k.at)}. ${k.detail.slice(0, 140)}`} action={t('Check')} />)}
            </ul>
          )}
        </section>
      </div>

      <div class="ad-row">
        <section class="ad-card wide flush">
          <div class="ad-h pad"><h2>Sponsors</h2><button class="ad-btn primary" onClick={() => go('/admin/sponsors/new')}><Ic d="plus" size={16} />Add a sponsor</button></div>
          <div class="ad-scroll"><table class="ad-t">
            <thead><tr><th scope="col" style={{ width: '28%' }}>Sponsor</th><th scope="col" class="n" style={{ width: '10%' }}>Codes</th><th scope="col" style={{ width: '25%' }}>Used</th><th scope="col" style={{ width: '25%' }}>Finished</th><th scope="col" style={{ width: '12%' }}><span class="sr">Open</span></th></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td class="muted">{ctx.sponsors.length ? 'No sponsor matches.' : 'No sponsors yet. Add one to create codes.'}</td><td /><td /><td /><td /></tr>}
              {rows.map((s) => (
                <tr>
                  <th scope="row"><div class="who"><Avatar s={s} /><span data-keep>{s.name}</span></div></th>
                  <td class="n">{num(s.codes)}</td>
                  <td><div class="ad-meter"><span class="v">{num(s.redeemed)} <span class="p">· {pct(s.redeemed, s.codes)}%</span></span><Bar value={pct(s.redeemed, s.codes)} /></div></td>
                  <td><div class="ad-meter"><span class="v">{num(s.completed)} <span class="p">· {pct(s.completed, s.redeemed)}%</span></span><Bar value={pct(s.completed, s.redeemed)} tone="green" /></div></td>
                  <td class="n"><button class="ad-btn quiet" onClick={() => go(`/admin/sponsors/${s.id}`)} aria-label={t('Open {name}', { name: s.name })}><Ic d="arrow" size={16} />Open</button></td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
        <section class="ad-card">
          <h2>Where learners stop</h2>
          <div class="ad-funnel">{o.funnel.map((f) => <div><span>{stepName(f.step)}</span><Bar value={pct(f.learners, startOf)} thick /><b>{num(f.learners)}</b></div>)}</div>
          <p class="muted small">{startOf === 0 ? 'Nobody has started yet.' : worst.lost > 0 ? t('Biggest drop: between {from} and {to} ({n} learners).', { from: stepName(worst.from), to: stepName(worst.to), n: num(worst.lost) }) : 'Nobody has stopped along the way.'}</p>
        </section>
      </div>

      <section class="ad-strip">
        <div class="lights"><b>System</b>{o.checks.filter((k) => k.name !== 'speech-el').map((k) => <span class={`light ${k.state ?? 'none'}`} title={k.state === 'bad' ? t('Fails') : k.state === 'ok' ? t('Works') : k.state === 'off' ? t('Not set up') : t('Not checked yet')}><i />{CHECK_SHORT[k.name]}</span>)}</div>
        <div class="ad-actions"><span class="muted small">{lastCheck ? t('Checked {when}', { when: ago(lastCheck) }) : 'Not checked yet'}</span><button class="ad-btn" disabled={ctx.busy} onClick={() => ctx.act(async () => { await ctx.api('POST', 'checks', {}); return t('All checks have run.'); })}><Ic d="refresh" size={16} />Run checks</button></div>
      </section>
    </>
  );
}
