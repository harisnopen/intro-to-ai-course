// The company side: an admin area for the course owner and a read-only dashboard for each sponsor.
// Registered before the learner sign-in check, because neither uses a learner's access code.
import { diagnose } from './ai';
import { Hono, type Context } from 'hono';
import type { Env } from './index';
import { MODULES, REQUIRED } from '../src/shared/course';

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
    `SELECT code, batch, created_at, redeemed_at FROM codes WHERE sponsor_id = ? ${batch ? 'AND batch = ?' : ''} ORDER BY created_at, code`,
  ).bind(...(batch ? [sponsorId, batch] : [sponsorId])).all<{ code: string; batch: string | null; created_at: number; redeemed_at: number | null }>();
  const lines = ['code,batch,created,used_on', ...rows.results.map((r) => [r.code, r.batch, day(r.created_at), day(r.redeemed_at)].map(csvCell).join(','))];
  return new Response(lines.join('\n') + '\n', { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': `attachment; filename="codes-${sponsorId}${batch ? '-' + batch : ''}.csv"`, 'cache-control': 'no-store' } });
}

// Learners of one sponsor who have done every required step of the course.
const FINISHED_SQL = `SELECT count(*) AS n FROM (SELECT p.learner_id FROM progress p JOIN learners l ON l.id = p.learner_id WHERE p.item IN (${REQUIRED.map(() => '?').join(',')}) AND l.sponsor_id = ? GROUP BY p.learner_id HAVING count(*) = ${REQUIRED.length})`;

/** Numbers for one sponsor. Contains no learner names or anything else personal. */
async function sponsorStats(env: Env, s: { id: string; name: string; logo_url: string | null; welcome?: string | null }) {
  const since = Math.floor(Date.now() / 1000) - 30 * 86400;
  const [fb, totals, steps, completed, batches, daily] = await Promise.all([
    env.DB.prepare('SELECT count(*) AS n, avg(f.rating) AS rating, avg(f.recommend) AS recommend FROM feedback f JOIN learners l ON l.id = f.learner_id WHERE l.sponsor_id = ?').bind(s.id).first<{ n: number; rating: number | null; recommend: number | null }>(),
    env.DB.prepare('SELECT count(*) AS codes, sum(redeemed_at IS NOT NULL) AS redeemed FROM codes WHERE sponsor_id = ?').bind(s.id).first<{ codes: number; redeemed: number | null }>(),
    // learners per module who finished every step of it
    env.DB.prepare(`SELECT m, sum(c >= need) AS n FROM (
        SELECT substr(p.item, 1, 2) AS m, count(*) AS c, CASE substr(p.item, 1, 2) ${MODULES.map((m) => `WHEN 'm${m.id}' THEN ${m.steps.length}`).join(' ')} ELSE 99 END AS need
        FROM progress p JOIN learners l ON l.id = p.learner_id WHERE l.sponsor_id = ? AND p.item IN (${REQUIRED.map(() => '?').join(',')}) GROUP BY m, p.learner_id
      ) GROUP BY m`).bind(s.id, ...REQUIRED).all<{ m: string; n: number }>(),
    env.DB.prepare(FINISHED_SQL).bind(...REQUIRED, s.id).first<{ n: number }>(),
    env.DB.prepare('SELECT batch, count(*) AS codes, sum(redeemed_at IS NOT NULL) AS redeemed, min(created_at) AS created FROM codes WHERE sponsor_id = ? GROUP BY batch ORDER BY created DESC').bind(s.id).all<{ batch: string | null; codes: number; redeemed: number | null; created: number }>(),
    env.DB.prepare(`SELECT date(redeemed_at, 'unixepoch') AS d, count(*) AS n FROM codes WHERE sponsor_id = ? AND redeemed_at >= ? GROUP BY d ORDER BY d`).bind(s.id, since).all<{ d: string; n: number }>(),
  ]);
  const byModule = Object.fromEntries(steps.results.map((r) => [r.m, r.n]));
  return {
    name: s.name, logoUrl: s.logo_url,
    codes: totals?.codes ?? 0, redeemed: totals?.redeemed ?? 0, completed: completed?.n ?? 0,
    steps: MODULES.map((m) => ({ item: `Module ${m.id}: ${m.title}`, learners: byModule[`m${m.id}`] ?? 0 })),
    batches: batches.results.map((b) => ({ batch: b.batch ?? '', codes: b.codes, redeemed: b.redeemed ?? 0, created: day(b.created) })),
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
sponsor.get('/:token/codes.csv', async (c) => {
  const s = await findByToken(c);
  return s ? codesCsv(c.env, s.id) : c.json({ error: 'This dashboard link is not valid.' }, 404);
});

// ---- the owner's admin area: protected by the ADMIN_TOKEN secret ----
export const admin = new Hono<{ Bindings: Env }>();
admin.use('*', async (c, next) => {
  if (!c.env.ADMIN_TOKEN) return c.json({ error: 'The admin area is switched off. Set a password with: npx wrangler secret put ADMIN_TOKEN' }, 503);
  const given = (c.req.header('authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!given || (await sha256(given)) !== (await sha256(c.env.ADMIN_TOKEN))) return c.json({ error: 'Wrong admin password.' }, 401);
  await next();
});

admin.get('/sponsors', async (c) => {
  const rows = await c.env.DB.prepare(
    `SELECT s.id, s.name, s.logo_url, s.dashboard_token, s.welcome, s.email,
       (SELECT count(*) FROM codes c WHERE c.sponsor_id = s.id) AS codes,
       (SELECT count(*) FROM codes c WHERE c.sponsor_id = s.id AND c.redeemed_at IS NOT NULL) AS redeemed,
       (SELECT count(*) FROM (SELECT p.learner_id FROM progress p JOIN learners l ON l.id = p.learner_id WHERE l.sponsor_id = s.id AND p.item IN (${REQUIRED.map((i) => `'${i}'`).join(',')}) GROUP BY p.learner_id HAVING count(*) = ${REQUIRED.length})) AS completed
     FROM sponsors s ORDER BY s.created_at DESC`,
  ).all<{ id: string; name: string; logo_url: string | null; dashboard_token: string; welcome: string | null; email: string | null; codes: number; redeemed: number; completed: number }>();
  return c.json({ sponsors: rows.results.map((r) => ({ id: r.id, name: r.name, logoUrl: r.logo_url, dashboardToken: r.dashboard_token, welcome: r.welcome, email: r.email, codes: r.codes, redeemed: r.redeemed, completed: r.completed })) });
});

const cleanLogo = (v: unknown) => { const s = String(v ?? '').trim(); return /^https:\/\/\S{4,500}$/.test(s) || /^\/sponsors\/[\w.-]{1,80}$/.test(s) ? s : null; };

admin.post('/sponsors', async (c) => {
  const body = await c.req.json<{ name?: string; logoUrl?: string }>().catch(() => ({} as { name?: string; logoUrl?: string }));
  const name = String(body.name ?? '').trim().slice(0, 80);
  if (!name) return c.json({ error: 'Give the sponsor a name.' }, 400);
  let id = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'sponsor';
  if (await c.env.DB.prepare('SELECT 1 FROM sponsors WHERE id = ?').bind(id).first()) id += '-' + token().slice(0, 4);
  await c.env.DB.prepare('INSERT INTO sponsors (id, name, logo_url, dashboard_token) VALUES (?, ?, ?, ?)').bind(id, name, cleanLogo(body.logoUrl), token()).run();
  return c.json({ id });
});

admin.put('/sponsors/:id', async (c) => {
  const body = await c.req.json<{ name?: string; logoUrl?: string; welcome?: string; email?: string }>().catch(() => ({} as { name?: string; logoUrl?: string; welcome?: string; email?: string }));
  const name = String(body.name ?? '').trim().slice(0, 80);
  if (!name) return c.json({ error: 'Give the sponsor a name.' }, 400);
  const welcome = String(body.welcome ?? '').trim().slice(0, 300) || null;   // short: Mira says it out loud
  // the address their sign-in link is sent to; one sponsor per address
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 160) || null;
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: 'That email address does not look right.' }, 400);
  if (email && await c.env.DB.prepare('SELECT 1 FROM sponsors WHERE email = ? AND id <> ?').bind(email, c.req.param('id')).first()) return c.json({ error: 'Another sponsor already uses that email address.' }, 400);
  const r = await c.env.DB.prepare('UPDATE sponsors SET name = ?, logo_url = ?, welcome = ?, email = ? WHERE id = ?').bind(name, cleanLogo(body.logoUrl), welcome, email, c.req.param('id')).run();
  return r.meta.changes ? c.json({ ok: true }) : c.json({ error: 'Sponsor not found.' }, 404);
});

admin.post('/sponsors/:id/codes', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json<{ count?: number }>().catch(() => ({} as { count?: number }));
  const count = Number(body.count);
  if (!Number.isInteger(count) || count < 1 || count > MAX_CODES_PER_REQUEST) return c.json({ error: `Choose between 1 and ${MAX_CODES_PER_REQUEST} codes at a time.` }, 400);
  if (!(await c.env.DB.prepare('SELECT 1 FROM sponsors WHERE id = ?').bind(id).first())) return c.json({ error: 'Sponsor not found.' }, 404);
  const batch = `${new Date().toISOString().slice(0, 10)}-${token().slice(0, 4)}`;
  const codes = new Set<string>();
  while (codes.size < count) codes.add(makeCode());
  const list = [...codes], statements = [];
  for (let i = 0; i < list.length; i += 30) {   // 30 rows x 3 values stays under D1's limit of 100 values per statement
    const chunk = list.slice(i, i + 30);
    statements.push(c.env.DB.prepare(`INSERT INTO codes (code, sponsor_id, batch) VALUES ${chunk.map(() => '(?, ?, ?)').join(', ')}`).bind(...chunk.flatMap((code) => [code, id, batch])));
  }
  await c.env.DB.batch(statements);
  return c.json({ batch, count });
});

admin.get('/requests', async (c) => {
  const rows = await c.env.DB.prepare('SELECT id, company, name, email, codes, message, created_at FROM requests ORDER BY created_at DESC LIMIT 200').all<{ id: number; company: string; name: string; email: string; codes: number | null; message: string | null; created_at: number }>();
  return c.json({ requests: rows.results.map((r) => ({ ...r, created: day(r.created_at) })) });
});

/** Asks the AI one tiny question in each of the ways the site tries, and reports what came back. */
admin.get('/ai-test', async (c) => c.json({ report: await diagnose(c.env) }));

admin.get('/feedback', async (c) => {
  const [sum, comments] = await Promise.all([
    c.env.DB.prepare('SELECT count(*) AS n, avg(rating) AS rating, avg(recommend) AS recommend FROM feedback').first<{ n: number; rating: number | null; recommend: number | null }>(),
    c.env.DB.prepare(`SELECT f.rating, f.comment, f.created_at, s.name AS sponsor FROM feedback f JOIN learners l ON l.id = f.learner_id JOIN sponsors s ON s.id = l.sponsor_id WHERE f.comment IS NOT NULL ORDER BY f.created_at DESC LIMIT 50`).all<{ rating: number; comment: string; created_at: number; sponsor: string }>(),
  ]);
  return c.json({ answers: sum?.n ?? 0, rating: sum?.rating ? Math.round(sum.rating * 10) / 10 : null, recommend: sum?.n ? Math.round((sum.recommend ?? 0) * 100) : null, comments: comments.results.map((r) => ({ rating: r.rating, comment: r.comment, sponsor: r.sponsor, created: day(r.created_at) })) });
});

admin.get('/sponsors/:id/codes.csv', (c) => codesCsv(c.env, c.req.param('id'), c.req.query('batch') || undefined));
