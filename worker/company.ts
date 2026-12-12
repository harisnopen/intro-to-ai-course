// The company side: an admin area for the course owner and a read-only dashboard for each sponsor.
// Registered before the learner sign-in check, because neither uses a learner's access code.
import { voiceReport } from './voice';
import { insight } from './insight';
import { note } from './events';
import { diagnose } from './ai';
import { alert } from './alerts';
import { usableColor } from '../src/shared/util';
import { Hono, type Context } from 'hono';
import type { Env } from './index';
import { COURSES, COURSE_IDS, MODULES, REQUIRED, courseItems } from '../src/shared/course';

type C = Context<{ Bindings: Env }>;
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // no 0/O, 1/I/L: easy to read from a printed card
const MAX_CODES_PER_REQUEST = 2000;

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const token = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

export function makeCode() {
  let out = '';
  while (out.length < 12) {
    for (const b of crypto.getRandomValues(new Uint8Array(24))) {
      if (b < 248 && out.length < 12) out += ALPHABET[b % 31];   // 248 = 8 x 31, so every letter is equally likely
    }
  }
  return `${out.slice(0, 4)}-${out.slice(4, 8)}-${out.slice(8)}`;
}

const csvCell = (v: unknown) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const day = (unix: number | null) => (unix ? new Date(unix * 1000).toISOString().slice(0, 10) : '');
async function codesCsv(env: Env, sponsorId: string, batch?: string) {
  const rows = await env.DB.prepare(
    `SELECT code, batch, created_at, redeemed_at, expires_at, revoked_at FROM codes WHERE sponsor_id = ? ${batch ? 'AND batch = ?' : ''} ORDER BY created_at, code`,
  ).bind(...(batch ? [sponsorId, batch] : [sponsorId])).all<{ code: string; batch: string | null; created_at: number; redeemed_at: number | null; expires_at: number | null; revoked_at: number | null }>();
  const lines = ['code,batch,created,used_on,start_by,withdrawn_on', ...rows.results.map((r) => [r.code, r.batch, day(r.created_at), day(r.redeemed_at), day(r.expires_at), day(r.revoked_at)].map(csvCell).join(','))];
  return new Response(lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="codes-${sponsorId}${batch ? '-' + batch : ''}.csv"`, 'cache-control': 'no-store' } });
}

// Learners of one sponsor who have done every required step of the course.
const FINISHED_SQL = `SELECT count(*) AS n FROM (SELECT p.learner_id FROM progress p JOIN learners l ON l.id = p.learner_id WHERE p.item IN (${REQUIRED.map(() => '?').join(',')}) AND l.sponsor_id = ? GROUP BY p.learner_id HAVING count(*) = ${REQUIRED.length})`;

/** Numbers for one sponsor. Contains no learner names or anything else personal. */
async function sponsorStats(env: Env, s: { id: string; name: string; logo_url: string | null; welcome?: string | null }) {
  const since = Math.floor(Date.now() / 1000) - 30 * 86400;
  const [fb, totals, steps, completed, batches, daily, perStep, extras] = await Promise.all([
    env.DB.prepare('SELECT count(*) AS n, avg(f.rating) AS rating, avg(f.recommend) AS recommend FROM feedback f JOIN learners l ON l.id = f.learner_id WHERE l.sponsor_id = ?').bind(s.id).first<{ n: number; rating: number | null; recommend: number | null }>(),
    env.DB.prepare('SELECT count(*) AS codes, sum(redeemed_at IS NOT NULL) AS redeemed FROM codes WHERE sponsor_id = ?').bind(s.id).first<{ codes: number; redeemed: number | null }>(),
    // learners per module who finished every step of it
    env.DB.prepare(`SELECT m, sum(c >= need) AS n FROM (
        SELECT substr(p.item, 1, 2) AS m, count(*) AS c, CASE substr(p.item, 1, 2) ${MODULES.map((m) => `WHEN 'm${m.id}' THEN ${m.steps.length}`).join(' ')} ELSE 99 END AS need
        FROM progress p JOIN learners l ON l.id = p.learner_id WHERE l.sponsor_id = ? AND p.item IN (${REQUIRED.map(() => '?').join(',')}) GROUP BY m, p.learner_id
      ) GROUP BY m`).bind(s.id, ...REQUIRED).all<{ m: string; n: number }>(),
    env.DB.prepare(FINISHED_SQL).bind(...REQUIRED, s.id).first<{ n: number }>(),
    env.DB.prepare('SELECT batch, count(*) AS codes, sum(redeemed_at IS NOT NULL) AS redeemed, min(created_at) AS created, max(expires_at) AS expires, sum(revoked_at IS NOT NULL) AS revoked FROM codes WHERE sponsor_id = ? GROUP BY batch ORDER BY created DESC').bind(s.id).all<{ batch: string | null; codes: number; redeemed: number | null; created: number; expires: number | null; revoked: number | null }>(),
    env.DB.prepare(`SELECT date(redeemed_at, 'unixepoch') AS d, count(*) AS n FROM codes WHERE sponsor_id = ? AND redeemed_at >= ? GROUP BY d ORDER BY d`).bind(s.id, since).all<{ d: string; n: number }>(),
    // how many learners reached each single step: shows where people stop
    env.DB.prepare(`SELECT p.item, count(*) AS n FROM progress p JOIN learners l ON l.id = p.learner_id WHERE l.sponsor_id = ? AND p.item IN (${REQUIRED.map(() => '?').join(',')}) GROUP BY p.item`).bind(s.id, ...REQUIRED).all<{ item: string; n: number }>(),
    // learners who finished each short course
    Promise.all(COURSE_IDS.map((id) => { const items = courseItems(id); return env.DB.prepare(`SELECT count(*) AS n FROM (SELECT p.learner_id FROM progress p JOIN learners l ON l.id = p.learner_id WHERE l.sponsor_id = ? AND p.item IN (${items.map(() => '?').join(',')}) GROUP BY p.learner_id HAVING count(*) = ${items.length})`).bind(s.id, ...items).first<{ n: number }>(); })),
  ]);
  const reached = Object.fromEntries(perStep.results.map((r) => [r.item, r.n]));
  const byModule = Object.fromEntries(steps.results.map((r) => [r.m, r.n]));
  return {
    name: s.name, logoUrl: s.logo_url,
    codes: totals?.codes ?? 0, redeemed: totals?.redeemed ?? 0, completed: completed?.n ?? 0,
    steps: MODULES.map((m) => ({ item: `Module ${m.id}: ${m.title}`, learners: byModule[`m${m.id}`] ?? 0 })),
    batches: batches.results.map((b) => ({ batch: b.batch ?? '', codes: b.codes, redeemed: b.redeemed ?? 0, created: day(b.created), validUntil: day(b.expires), withdrawn: b.revoked ?? 0 })),
    funnel: REQUIRED.map((item) => ({ item, learners: reached[item] ?? 0 })),
    courses: COURSE_IDS.map((id, i) => ({ id, title: COURSES[id].title, completed: extras[i]?.n ?? 0 })),
    daily: daily.results,
    feedback: { answers: fb?.n ?? 0, rating: fb?.rating ? Math.round(fb.rating * 10) / 10 : null, recommend: fb?.n ? Math.round((fb.recommend ?? 0) * 100) : null },
    welcome: s.welcome ?? null,
  };
}

// ---- the sponsor's own dashboard: the unguessable link is the key ----
export const sponsor = new Hono<{ Bindings: Env }>();
const findByToken = (c: C) => c.env.DB.prepare('SELECT id, name, logo_url, welcome FROM sponsors WHERE dashboard_token = ?').bind(c.req.param('token')).first<{ id: string; name: string; logo_url: string | null; welcome: string | null }>();
sponsor.get('/:token', async (c) => {
  const s = await findByToken(c);
  return s ? c.json(await sponsorStats(c.env, s)) : c.json({ error: 'This dashboard link is not valid.' }, 404);
});
/** The numbers of the dashboard as a spreadsheet file, for the sponsor's own CSR reporting. */
sponsor.get('/:token/report.csv', async (c) => {
  const s = await findByToken(c);
  if (!s) return c.json({ error: 'This dashboard link is not valid.' }, 404);
  const d = await sponsorStats(c.env, s);
  const pct = (n: number, of: number) => (of ? `${Math.round((n / of) * 100)}%` : '');
  const rows: [string, string | number, string?][] = [
    ['Sponsor', d.name], ['Report date', new Date().toISOString().slice(0, 10)],
    ['Codes issued', d.codes], ['Codes used (learners started)', d.redeemed, pct(d.redeemed, d.codes)],
    ['Learners who finished the course', d.completed, pct(d.completed, d.redeemed)],
    ...d.steps.map((x): [string, number, string] => [`Finished ${x.item}`, x.learners, pct(x.learners, d.redeemed)]),
    ...d.funnel.map((x): [string, number, string] => { const [m, step] = x.item.split('.'); return [`Reached module ${m.slice(1)}, step: ${step}`, x.learners, pct(x.learners, d.redeemed)]; }),
    ...d.courses.map((x): [string, number, string] => [`Finished short course: ${x.title}`, x.completed, pct(x.completed, d.redeemed)]),
    ['Survey answers', d.feedback.answers], ['Average rating (1 to 5)', d.feedback.rating ?? ''], ['Would recommend', d.feedback.recommend == null ? '' : `${d.feedback.recommend}%`],
  ];
  const lines = ['measure,value,share of learners who started', ...rows.map((r) => r.map(csvCell).join(','))];
  return new Response('\uFEFF' + lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="report-${s.id}.csv"`, 'cache-control': 'no-store' } });
});

sponsor.get('/:token/codes.csv', async (c) => {
  const s = await findByToken(c);
  return s ? codesCsv(c.env, s.id) : c.json({ error: 'This dashboard link is not valid.' }, 404);
});

// ---- the owner's admin area: protected by the ADMIN_TOKEN secret ----
export const admin = new Hono<{ Bindings: Env }>();
// Wrong passwords are counted per internet address: after five in a quarter of an hour, that address is refused
// (even with the right password) until the quarter is over, and the owner is told.
const LOCK_MINUTES = 15, MAX_WRONG = 5;
admin.use('*', async (c, next) => {
  if (!c.env.ADMIN_TOKEN) return c.json({ error: 'The admin area is switched off. Set a password with: npx wrangler secret put ADMIN_TOKEN' }, 503);
  const key = `admin:${c.req.header('cf-connecting-ip') ?? 'local'}`, slot = Math.floor(Date.now() / 60000 / LOCK_MINUTES) * LOCK_MINUTES;
  const wrong = await c.env.DB.prepare('SELECT count FROM redeem_attempts WHERE ip = ? AND minute = ?').bind(key, slot).first<{ count: number }>();
  if ((wrong?.count ?? 0) >= MAX_WRONG) return c.json({ error: 'Too many wrong passwords from this address. Try again in 15 minutes.' }, 429);
  const given = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!given || (await sha256(given)) !== (await sha256(c.env.ADMIN_TOKEN))) {
    if (given) {
      const now = await c.env.DB.prepare('INSERT INTO redeem_attempts (ip, minute, count) VALUES (?, ?, 1) ON CONFLICT (ip, minute) DO UPDATE SET count = count + 1 RETURNING count').bind(key, slot).first<{ count: number }>();
      if (now?.count === MAX_WRONG) {
        await note(c.env, 'admin-lock', 'bad', { minutes: LOCK_MINUTES });
        c.executionCtx.waitUntil(alert(c.env, 'admin-lock', `someone typed ${MAX_WRONG} wrong admin passwords from one address. That address is refused for ${LOCK_MINUTES} minutes. If it was not you, choose a longer admin password.`));
      }
    }
    return c.json({ error: 'Wrong admin password.' }, 401);
  }
  await next();
});

admin.route('/', insight);

admin.get('/sponsors', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT s.id, s.name, s.logo_url, s.dashboard_token, s.welcome, s.email, s.courses, s.color, s.created_at,
       (SELECT count(*) FROM codes c WHERE c.sponsor_id = s.id AND c.revoked_at IS NOT NULL AND c.redeemed_at IS NULL) AS withdrawn,
       (SELECT count(*) FROM (SELECT 1 FROM codes c WHERE c.sponsor_id = s.id GROUP BY c.batch)) AS batches,
       (SELECT count(*) FROM feedback f JOIN learners l ON l.id = f.learner_id WHERE l.sponsor_id = s.id) AS answers,
       (SELECT avg(f.rating) FROM feedback f JOIN learners l ON l.id = f.learner_id WHERE l.sponsor_id = s.id) AS rating,
       (SELECT count(*) FROM codes c WHERE c.sponsor_id = s.id) AS codes,
       (SELECT count(*) FROM codes c WHERE c.sponsor_id = s.id AND c.redeemed_at IS NOT NULL) AS redeemed,
       (SELECT count(*) FROM (SELECT p.learner_id FROM progress p JOIN learners l ON l.id = p.learner_id WHERE l.sponsor_id = s.id AND p.item IN (${REQUIRED.map((i) => `'${i}'`).join(',')}) GROUP BY p.learner_id HAVING count(*) = ${REQUIRED.length})) AS completed
     FROM sponsors s ORDER BY s.created_at DESC`,
  ).all<{ id: string; name: string; logo_url: string | null; dashboard_token: string; welcome: string | null; email: string | null; courses: string | null; color: string | null; created_at: number; withdrawn: number; batches: number; answers: number; rating: number | null; codes: number; redeemed: number; completed: number }>();
  return c.json({ sponsors: rows.results.map((r) => ({ id: r.id, name: r.name, logoUrl: r.logo_url, dashboardToken: r.dashboard_token, welcome: r.welcome, email: r.email, courses: r.courses ? r.courses.split(',') : [...COURSE_IDS], color: r.color, codes: r.codes, redeemed: r.redeemed, completed: r.completed, since: day(r.created_at), withdrawn: r.withdrawn, batches: r.batches, answers: r.answers, rating: r.rating ? Math.round(r.rating * 10) / 10 : null })) });
});

/** "2027-03-31" -> the last second of that day (UTC). null for no date, undefined when the date is wrong or already past. */
function lastSecondOf(date: string | null | undefined): number | null | undefined {
  if (!date) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return undefined;
  const t = Math.floor(Date.parse(`${date}T23:59:59Z`) / 1000);
  return Number.isFinite(t) && t > Date.now() / 1000 ? t : undefined;
}

const cleanLogo = (v: unknown) => { const s = String(v ?? '').trim(); return /^https:\/\/\S{4,500}$/.test(s) || /^\/sponsors\/[\w.-]{1,80}$/.test(s) ? s : null; };

admin.post('/sponsors', async (c) => {
  const body = await c.req.json<{ name?: string; logoUrl?: string }>().catch(() => ({} as { name?: string; logoUrl?: string }));
  const name = String(body.name ?? '').trim().slice(0, 80);
  if (!name) return c.json({ error: 'Give the sponsor a name.' }, 400);
  let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sponsor';
  if (await c.env.DB.prepare('SELECT 1 FROM sponsors WHERE id = ?').bind(id).first()) id += '-' + token().slice(0, 4);
  await c.env.DB.prepare('INSERT INTO sponsors (id, name, logo_url, dashboard_token) VALUES (?, ?, ?, ?)').bind(id, name, cleanLogo(body.logoUrl), token()).run();
  await note(c.env, 'sponsor', 'info', { sponsor: name });
  return c.json({ id });
});

admin.put('/sponsors/:id', async (c) => {
  type SponsorEdit = { name?: string; logoUrl?: string; welcome?: string; email?: string; courses?: string[]; color?: string };
  const body = await c.req.json<SponsorEdit>().catch(() => ({} as SponsorEdit));
  const name = String(body.name ?? '').trim().slice(0, 80);
  if (!name) return c.json({ error: 'Give the sponsor a name.' }, 400);
  const welcome = String(body.welcome ?? '').trim().slice(0, 300) || null;   // short: Mira says it out loud
  // the address their sign-in link is sent to; one sponsor per address
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 160) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: 'That email address does not look right.' }, 400);
  if (email && await c.env.DB.prepare('SELECT 1 FROM sponsors WHERE email = ? AND id <> ?').bind(email, c.req.param('id')).first()) return c.json({ error: 'Another sponsor already uses that email address.' }, 400);
  // which short courses their learners see: all three is stored as empty; 'none' when every box is unticked
  const picked = Array.isArray(body.courses) ? COURSE_IDS.filter((id) => body.courses!.includes(id)) : [...COURSE_IDS];
  const courses = picked.length === COURSE_IDS.length ? null : picked.join(',') || 'none';
  const color = String(body.color ?? '').trim() || null;
  if (color && !usableColor(color)) return c.json({ error: 'The colour must look like #1A6B4F and be dark enough for white button text. Try a darker shade.' }, 400);
  const r = await c.env.DB.prepare('UPDATE sponsors SET name = ?, logo_url = ?, welcome = ?, email = ?, courses = ?, color = ? WHERE id = ?').bind(name, cleanLogo(body.logoUrl), welcome, email, courses, color?.toUpperCase() ?? null, c.req.param('id')).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'Sponsor not found.' }, 404);
});

admin.post('/sponsors/:id/codes', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json<{ count?: number; validUntil?: string }>().catch(() => ({} as { count?: number; validUntil?: string }));
  const count = Number(body.count);
  const expires = lastSecondOf(body.validUntil);
  if (expires === undefined) return c.json({ error: 'The last day must be a date in the future.' }, 400);
  if (!Number.isInteger(count) || count < 1 || count > MAX_CODES_PER_REQUEST) return c.json({ error: `Choose between 1 and ${MAX_CODES_PER_REQUEST} codes at a time.` }, 400);
  if (!(await c.env.DB.prepare('SELECT 1 FROM sponsors WHERE id = ?').bind(id).first())) return c.json({ error: 'Sponsor not found.' }, 404);
  const batch = `${new Date().toISOString().slice(0, 10)}-${token().slice(0, 4)}`;
  const codes = new Set<string>();
  while (codes.size < count) codes.add(makeCode());
  const list = [...codes], statements = [];
  for (let i = 0; i < list.length; i += 24) {   // 24 rows x 4 values stays under D1's limit of 100 values per statement
    const chunk = list.slice(i, i + 24);
    statements.push(c.env.DB.prepare(`INSERT INTO codes (code, sponsor_id, batch, expires_at) VALUES ${chunk.map(() => '(?, ?, ?, ?)').join(', ')}`).bind(...chunk.flatMap((code) => [code, id, batch, expires])));
  }
  await c.env.DB.batch(statements);
  await note(c.env, 'codes', 'info', { count, sponsor: id });
  return c.json({ batch, count });
});

/** One sponsor's batches, with how many codes are used, their last day and how many were withdrawn. */
admin.get('/sponsors/:id/batches', async (c) => {
  const rows = await c.env.DB.prepare('SELECT batch, count(*) AS codes, sum(redeemed_at IS NOT NULL) AS redeemed, min(created_at) AS created, max(expires_at) AS expires, sum(revoked_at IS NOT NULL) AS revoked FROM codes WHERE sponsor_id = ? GROUP BY batch ORDER BY created DESC')
    .bind(c.req.param('id')).all<{ batch: string | null; codes: number; redeemed: number | null; created: number; expires: number | null; revoked: number | null }>();
  return c.json({ batches: rows.results.map((b) => ({ batch: b.batch ?? '', codes: b.codes, redeemed: b.redeemed ?? 0, created: day(b.created), validUntil: day(b.expires), withdrawn: b.revoked ?? 0 })) });
});

/**
 * Changes a batch: `validUntil` sets or clears the last day unused codes can be started;
 * `withdrawn` true withdraws every unused code, false puts them back. Codes already in use are never touched.
 */
admin.put('/sponsors/:id/batches/:batch', async (c) => {
  const body = await c.req.json<{ validUntil?: string | null; withdrawn?: boolean }>().catch(() => ({} as { validUntil?: string | null; withdrawn?: boolean }));
  const where = 'sponsor_id = ? AND batch = ? AND redeemed_at IS NULL', keys = [c.req.param('id'), c.req.param('batch')];
  let changed = 0;
  if (body.validUntil !== undefined) {
    const expires = body.validUntil ? lastSecondOf(body.validUntil) : null;
    if (expires === undefined) return c.json({ error: 'The last day must be a date in the future.' }, 400);
    changed += (await c.env.DB.prepare(`UPDATE codes SET expires_at = ? WHERE ${where}`).bind(expires, ...keys).run()).meta.changes ?? 0;
  }
  if (typeof body.withdrawn === 'boolean') {
    changed += (await c.env.DB.prepare(`UPDATE codes SET revoked_at = ? WHERE ${where}`).bind(body.withdrawn ? Math.floor(Date.now() / 1000) : null, ...keys).run()).meta.changes ?? 0;
  }
  return c.json({ ok: true, changed });
});

admin.get('/requests', async (c) => {
  const rows = await c.env.DB.prepare('SELECT id, company, name, email, codes, message, created_at FROM requests ORDER BY created_at DESC LIMIT 200').all<{ id: number; company: string; name: string; email: string; codes: number | null; message: string | null; created_at: number }>();
  return c.json({ requests: rows.results.map((r) => ({ ...r, created: day(r.created_at) })) });
});

/** Asks the AI one tiny question in each of the ways the site tries, and reports what came back. */
admin.get('/ai-test', async (c) => c.json({ report: await diagnose(c.env) }));

/** Checks Mira's voice: spoken answers and the live conversation agent. */
admin.get('/voice-test', async (c) => c.json({ report: await voiceReport(c.env) }));

/** Sends a test message to wherever alerts go, so the owner can see that it arrives. */
admin.post('/alert-test', async (c) => {
  const sent = await alert(c.env, 'test', 'this is a test alert. If you can read it, alerts are working.', true);
  return sent ? c.json({ ok: true }) : c.json({ error: 'No alert address is set yet. Run `npm run alerts`, or set alertEmail after `npm run email`.' }, 400);
});

admin.get('/feedback', async (c) => {
  const [sum, comments] = await Promise.all([
    c.env.DB.prepare('SELECT count(*) AS n, avg(rating) AS rating, avg(recommend) AS recommend FROM feedback').first<{ n: number; rating: number | null; recommend: number | null }>(),
    c.env.DB.prepare(`SELECT f.rating, f.comment, f.created_at, s.name AS sponsor FROM feedback f JOIN learners l ON l.id = f.learner_id JOIN sponsors s ON s.id = l.sponsor_id WHERE f.comment IS NOT NULL ORDER BY f.created_at DESC LIMIT 50`).all<{ rating: number; comment: string; created_at: number; sponsor: string }>(),
  ]);
  return c.json({ answers: sum?.n ?? 0, rating: sum?.rating ? Math.round(sum.rating * 10) / 10 : null, recommend: sum?.n ? Math.round((sum.recommend ?? 0) * 100) : null, comments: comments.results.map((r) => ({ rating: r.rating, comment: r.comment, sponsor: r.sponsor, created: day(r.created_at) })) });
});

admin.get('/sponsors/:id/codes.csv', (c) => codesCsv(c.env, c.req.param('id'), c.req.query('batch') || undefined));
