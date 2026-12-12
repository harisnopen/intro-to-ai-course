// The admin dashboard's numbers and actions: the overview, the inbox of requests and feedback, system health, and exports.
// Mounted inside the admin area, so every route here needs the admin password. Nothing here returns a learner's name or code.
import { Hono } from 'hono';
import type { Env } from './index';
import { COURSE_IDS, MODULES, REQUIRED } from '../src/shared/course';
import { CHECKS, runChecks, storedChecks, type CheckName } from './checks';
import { note, recentEvents } from './events';
import { sendSponsorLink } from './public';

export const insight = new Hono<{ Bindings: Env }>();

const WEEK = 7 * 86400;
const day = (unix: number | null) => (unix ? new Date(unix * 1000).toISOString().slice(0, 10) : '');
const csvCell = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (name: string, lines: unknown[][]) => new Response('﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
const token = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const marks = REQUIRED.map(() => '?').join(',');

/** When each learner finished the course: the moment of their last required step. */
const finishTimes = (env: Env) => env.DB.prepare(`SELECT max(done_at) AS at FROM progress WHERE item IN (${marks}) GROUP BY learner_id HAVING count(*) = ${REQUIRED.length}`).bind(...REQUIRED).all<{ at: number }>();

/** Site-wide use today, against the whole-site caps. Shared with the learner routes that spend it. */
export const siteCaps = (env: Env) => ({ ai: Number(env.SITE_AI_DAILY_CAP ?? '1000') || 1000, voice: Number(env.SITE_VOICE_DAILY_CAP ?? '500') || 500, talk: Number(env.SITE_TALK_DAILY_CAP ?? '100') || 100 });
export async function siteUsage(env: Env) {
  const d = new Date().toISOString().slice(0, 10);
  const rows = await env.DB.prepare('SELECT day, sum(count) AS n FROM ai_usage WHERE day IN (?, ?, ?) GROUP BY day').bind(d, `voice:${d}`, `talk:${d}`).all<{ day: string; n: number }>();
  const by = Object.fromEntries(rows.results.map((r) => [r.day, r.n]));
  return { ai: by[d] ?? 0, voice: by[`voice:${d}`] ?? 0, talk: by[`talk:${d}`] ?? 0 };
}

// ---- overview ----
insight.get('/overview', async (c) => {
  const env = c.env, now = Math.floor(Date.now() / 1000);
  const asked = Number(c.req.query('weeks') ?? '12');
  const first = await env.DB.prepare('SELECT min(redeemed_at) AS at FROM codes WHERE redeemed_at IS NOT NULL').first<{ at: number | null }>();
  const sinceFirst = first?.at ? Math.ceil((now - first.at) / WEEK) : 1;
  const weeks = Math.max(2, Math.min(52, asked > 0 ? asked : sinceFirst));
  const start = now - weeks * WEEK;

  const [totals, started, finished, fb, byModule, newReqs, closing, checks, monthNew] = await Promise.all([
    env.DB.prepare(`SELECT (SELECT count(*) FROM sponsors) AS sponsors, (SELECT count(*) FROM codes) AS codes, (SELECT count(*) FROM codes WHERE redeemed_at IS NOT NULL) AS redeemed,
      (SELECT count(*) FROM codes WHERE redeemed_at >= ?) AS redeemedWeek, (SELECT count(*) FROM (SELECT 1 FROM codes GROUP BY sponsor_id, batch)) AS batches`).bind(now - WEEK).first<{ sponsors: number; codes: number; redeemed: number; redeemedWeek: number; batches: number }>(),
    env.DB.prepare('SELECT cast((redeemed_at - ?) / ? AS INTEGER) AS w, count(*) AS n FROM codes WHERE redeemed_at >= ? GROUP BY w').bind(start, WEEK, start).all<{ w: number; n: number }>(),
    finishTimes(env),
    env.DB.prepare('SELECT count(*) AS n, avg(rating) AS rating, avg(recommend) AS recommend FROM feedback').first<{ n: number; rating: number | null; recommend: number | null }>(),
    env.DB.prepare(`SELECT m, sum(c >= need) AS n FROM (
        SELECT substr(item, 1, 2) AS m, count(*) AS c, CASE substr(item, 1, 2) ${MODULES.map((m) => `WHEN 'm${m.id}' THEN ${m.steps.length}`).join(' ')} ELSE 99 END AS need
        FROM progress WHERE item IN (${marks}) GROUP BY m, learner_id) GROUP BY m`).bind(...REQUIRED).all<{ m: string; n: number }>(),
    env.DB.prepare("SELECT count(*) AS n, (SELECT company FROM requests WHERE status = 'new' ORDER BY created_at DESC LIMIT 1) AS company, (SELECT codes FROM requests WHERE status = 'new' ORDER BY created_at DESC LIMIT 1) AS codes, max(created_at) AS at FROM requests WHERE status = 'new'").first<{ n: number; company: string | null; codes: number | null; at: number | null }>(),
    env.DB.prepare(`SELECT s.id, s.name, c.batch, count(*) AS unused, max(c.expires_at) AS expires FROM codes c JOIN sponsors s ON s.id = c.sponsor_id
      WHERE c.redeemed_at IS NULL AND c.revoked_at IS NULL AND c.expires_at BETWEEN ? AND ? GROUP BY s.id, c.batch ORDER BY expires LIMIT 5`).bind(now, now + WEEK).all<{ id: string; name: string; batch: string | null; unused: number; expires: number }>(),
    storedChecks(env),
    env.DB.prepare('SELECT count(*) AS n FROM sponsors WHERE created_at >= ?').bind(now - 30 * 86400).first<{ n: number }>(),
  ]);

  const series = Array.from({ length: weeks }, (_, i) => ({ week: day(start + i * WEEK), started: 0, finished: 0 }));
  // something that happened this very second belongs to the last week, not to a week that has not begun
  for (const r of started.results) { const w = Math.min(weeks - 1, r.w); if (series[w]) series[w].started += r.n; }
  let finishedWeek = 0;
  for (const r of finished.results) {
    if (r.at >= now - WEEK) finishedWeek++;
    const w = Math.min(weeks - 1, Math.floor((r.at - start) / WEEK));
    if (w >= 0 && series[w]) series[w].finished++;
  }
  const done = Object.fromEntries(byModule.results.map((r) => [r.m, r.n]));
  const redeemed = totals?.redeemed ?? 0, completed = finished.results.length;
  return c.json({
    totals: { sponsors: totals?.sponsors ?? 0, sponsorsMonth: monthNew?.n ?? 0, codes: totals?.codes ?? 0, batches: totals?.batches ?? 0, redeemed, redeemedWeek: totals?.redeemedWeek ?? 0, completed, completedWeek: finishedWeek },
    rating: { answers: fb?.n ?? 0, rating: fb?.rating ? Math.round(fb.rating * 10) / 10 : null, recommend: fb?.n ? Math.round((fb.recommend ?? 0) * 100) : null },
    weeks, series,
    funnel: [{ step: 'start', learners: redeemed }, ...MODULES.slice(0, 5).map((m) => ({ step: `m${m.id}`, learners: done[`m${m.id}`] ?? 0 })), { step: 'certificate', learners: completed }],
    attention: {
      requests: newReqs?.n ? { count: newReqs.n, company: newReqs.company, codes: newReqs.codes, at: newReqs.at } : null,
      closing: closing.results.map((r) => ({ sponsorId: r.id, sponsor: r.name, batch: r.batch ?? '', unused: r.unused, lastDay: day(r.expires) })),
      failing: checks.filter((k) => k.state === 'bad').map((k) => ({ name: k.name, detail: k.detail, at: k.at })),
    },
    checks: checks.map((k) => ({ name: k.name, state: k.state, at: k.at })),
  });
});

// ---- sponsors: extra actions ----
const findSponsor = (env: Env, id: string) => env.DB.prepare('SELECT id, name, email FROM sponsors WHERE id = ?').bind(id).first<{ id: string; name: string; email: string | null }>();

/** Emails the sponsor a fresh sign-in link, at the address saved for them. */
insight.post('/sponsors/:id/send-link', async (c) => {
  const s = await findSponsor(c.env, c.req.param('id'));
  if (!s) return c.json({ error: 'Sponsor not found.' }, 404);
  if (!s.email) return c.json({ error: 'Save a sign-in email for this sponsor first.' }, 400);
  if (!c.env.RESEND_API_KEY || !c.env.MAIL_FROM) return c.json({ error: 'Email is not set up yet. Run `npm run email`, then try again.' }, 501);
  const sent = await sendSponsorLink(c.env, new URL(c.req.url).origin, s, s.email);
  if (!sent) return c.json({ error: 'The email could not be sent. Check "Sign-in emails" under System health.' }, 502);
  await note(c.env, 'link-sent', 'info', { sponsor: s.name });
  return c.json({ ok: true, email: s.email });
});

/** Replaces the private dashboard link. The old link stops working at once. */
insight.post('/sponsors/:id/new-link', async (c) => {
  const s = await findSponsor(c.env, c.req.param('id'));
  if (!s) return c.json({ error: 'Sponsor not found.' }, 404);
  const fresh = token();
  await c.env.DB.prepare('UPDATE sponsors SET dashboard_token = ? WHERE id = ?').bind(fresh, s.id).run();
  await note(c.env, 'link-new', 'info', { sponsor: s.name });
  return c.json({ dashboardToken: fresh });
});

insight.get('/sponsors.csv', async (c) => {
  const [rows, finished] = await Promise.all([
    c.env.DB.prepare(`SELECT s.id, s.name, s.email, s.created_at,
       (SELECT count(*) FROM codes k WHERE k.sponsor_id = s.id) AS codes,
       (SELECT count(*) FROM codes k WHERE k.sponsor_id = s.id AND k.redeemed_at IS NOT NULL) AS redeemed,
       (SELECT count(*) FROM codes k WHERE k.sponsor_id = s.id AND k.revoked_at IS NOT NULL) AS withdrawn,
       (SELECT count(*) FROM feedback f JOIN learners l ON l.id = f.learner_id WHERE l.sponsor_id = s.id) AS answers,
       (SELECT avg(f.rating) FROM feedback f JOIN learners l ON l.id = f.learner_id WHERE l.sponsor_id = s.id) AS rating
     FROM sponsors s ORDER BY s.name`).all<{ id: string; name: string; email: string | null; created_at: number; codes: number; redeemed: number; withdrawn: number; answers: number; rating: number | null }>(),
    c.env.DB.prepare(`SELECT l.sponsor_id AS id, count(*) AS n FROM (SELECT learner_id FROM progress WHERE item IN (${marks}) GROUP BY learner_id HAVING count(*) = ${REQUIRED.length}) d JOIN learners l ON l.id = d.learner_id GROUP BY l.sponsor_id`).bind(...REQUIRED).all<{ id: string; n: number }>(),
  ]);
  const done = Object.fromEntries(finished.results.map((r) => [r.id, r.n]));
  return csv(`sponsors-${day(Date.now() / 1000)}.csv`, [
    ['sponsor', 'since', 'sign_in_email', 'codes_issued', 'codes_used', 'finished', 'codes_withdrawn', 'survey_answers', 'average_rating'],
    ...rows.results.map((r) => [r.name, day(r.created_at), r.email ?? '', r.codes, r.redeemed, done[r.id] ?? 0, r.withdrawn, r.answers, r.rating ? Math.round(r.rating * 10) / 10 : '']),
  ]);
});

// ---- inbox: requests from companies ----
insight.get('/inbox', async (c) => {
  const [reqs, sum, dist, comments] = await Promise.all([
    c.env.DB.prepare('SELECT id, company, name, email, codes, message, created_at, status, sponsor_id FROM requests ORDER BY created_at DESC LIMIT 200').all<{ id: number; company: string; name: string; email: string; codes: number | null; message: string | null; created_at: number; status: string; sponsor_id: string | null }>(),
    c.env.DB.prepare('SELECT count(*) AS n, avg(rating) AS rating, avg(recommend) AS recommend FROM feedback').first<{ n: number; rating: number | null; recommend: number | null }>(),
    c.env.DB.prepare('SELECT rating, count(*) AS n FROM feedback GROUP BY rating').all<{ rating: number; n: number }>(),
    c.env.DB.prepare(`SELECT f.rating, f.comment, f.created_at, s.id AS sponsor_id, s.name AS sponsor FROM feedback f JOIN learners l ON l.id = f.learner_id JOIN sponsors s ON s.id = l.sponsor_id WHERE f.comment IS NOT NULL ORDER BY f.created_at DESC LIMIT 200`).all<{ rating: number; comment: string; created_at: number; sponsor_id: string; sponsor: string }>(),
  ]);
  const by = Object.fromEntries(dist.results.map((r) => [r.rating, r.n]));
  return c.json({
    requests: reqs.results.map((r) => ({ id: r.id, company: r.company, name: r.name, email: r.email, codes: r.codes, message: r.message, at: r.created_at, status: r.status, sponsorId: r.sponsor_id })),
    feedback: {
      answers: sum?.n ?? 0, rating: sum?.rating ? Math.round(sum.rating * 10) / 10 : null, recommend: sum?.n ? Math.round((sum.recommend ?? 0) * 100) : null,
      stars: [5, 4, 3, 2, 1].map((s) => ({ stars: s, n: by[s] ?? 0 })),
      comments: comments.results.map((r) => ({ rating: r.rating, comment: r.comment, at: r.created_at, sponsorId: r.sponsor_id, sponsor: r.sponsor })),
    },
  });
});

insight.put('/requests/:id', async (c) => {
  const body = await c.req.json<{ status?: string }>().catch(() => ({} as { status?: string }));
  if (body.status !== 'new' && body.status !== 'replied') return c.json({ error: 'A request can be marked as new or as replied.' }, 400);
  const r = await c.env.DB.prepare("UPDATE requests SET status = ? WHERE id = ? AND status <> 'sponsor'").bind(body.status, Number(c.req.param('id'))).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'Request not found, or it already became a sponsor.' }, 404);
});

/** Turns a request into a sponsor: the company name, and the contact's address as the sign-in email when it is free. */
insight.post('/requests/:id/sponsor', async (c) => {
  const env = c.env, req = await env.DB.prepare('SELECT id, company, email, status, sponsor_id FROM requests WHERE id = ?').bind(Number(c.req.param('id'))).first<{ id: number; company: string; email: string; status: string; sponsor_id: string | null }>();
  if (!req) return c.json({ error: 'Request not found.' }, 404);
  if (req.status === 'sponsor' && req.sponsor_id) return c.json({ id: req.sponsor_id });
  const name = req.company.trim().slice(0, 80);
  let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sponsor';
  if (await env.DB.prepare('SELECT 1 FROM sponsors WHERE id = ?').bind(id).first()) id += '-' + token().slice(0, 4);
  const email = req.email.trim().toLowerCase();
  const free = !(await env.DB.prepare('SELECT 1 FROM sponsors WHERE email = ?').bind(email).first());
  await env.DB.batch([
    env.DB.prepare('INSERT INTO sponsors (id, name, dashboard_token, email) VALUES (?, ?, ?, ?)').bind(id, name, token(), free ? email : null),
    env.DB.prepare("UPDATE requests SET status = 'sponsor', sponsor_id = ? WHERE id = ?").bind(id, req.id),
  ]);
  await note(env, 'sponsor', 'info', { sponsor: name });
  return c.json({ id, emailSaved: free });
});

insight.get('/feedback.csv', async (c) => {
  const rows = await c.env.DB.prepare(`SELECT f.rating, f.recommend, f.comment, f.created_at, s.name AS sponsor FROM feedback f JOIN learners l ON l.id = f.learner_id JOIN sponsors s ON s.id = l.sponsor_id ORDER BY f.created_at DESC LIMIT 5000`).all<{ rating: number; recommend: number; comment: string | null; created_at: number; sponsor: string }>();
  return csv(`feedback-${day(Date.now() / 1000)}.csv`, [['date', 'sponsor', 'rating', 'would_recommend', 'comment'], ...rows.results.map((r) => [day(r.created_at), r.sponsor, r.rating, r.recommend ? 'yes' : 'no', r.comment ?? ''])]);
});

// ---- system health ----
async function health(env: Env) {
  const d = new Date().toISOString().slice(0, 10);
  const [usage, active, learners, checks, events] = await Promise.all([
    siteUsage(env),
    env.DB.prepare('SELECT count(*) AS n FROM activity WHERE day = ?').bind(d).first<{ n: number }>(),
    env.DB.prepare('SELECT count(*) AS n FROM learners').first<{ n: number }>(),
    storedChecks(env), recentEvents(env, 12),
  ]);
  const days = Number(env.RETENTION_DAYS ?? '');
  return {
    usage: { ...usage, active: active?.n ?? 0, learners: learners?.n ?? 0 }, caps: siteCaps(env),
    limits: { ai: Number(env.AI_DAILY_CAP) || 0, voice: Number(env.VOICE_DAILY_CAP ?? '15'), talk: Number(env.TALK_DAILY_CAP ?? '5'), devices: Math.max(1, Number(env.MAX_DEVICES ?? '3') || 3), retentionDays: Number.isFinite(days) && days >= 30 ? days : null },
    checks, events,
  };
}
insight.get('/health', async (c) => c.json(await health(c.env)));

/** Runs one check by name, or all of them, and returns the health page's data again. */
insight.post('/checks', async (c) => {
  const body = await c.req.json<{ name?: string }>().catch(() => ({} as { name?: string }));
  const which = body.name && (CHECKS as readonly string[]).includes(body.name) ? (body.name as CheckName) : 'all';
  await runChecks(c.env, which);
  return c.json(await health(c.env));
});

insight.get('/events', async (c) => c.json({ events: await recentEvents(c.env, 100) }));

// kept so that nothing unused is imported
void COURSE_IDS;
