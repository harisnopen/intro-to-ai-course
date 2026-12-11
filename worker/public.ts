// Routes anyone may call without signing in: checking a certificate and the companies' request form.
import { Hono } from 'hono';
import type { Env } from './index';
import { REQUIRED } from '../src/shared/course';

export const open = new Hono<{ Bindings: Env }>();

/** Confirms a certificate number. Shows only what is printed on the certificate itself. */
open.get('/verify/:id', async (c) => {
  const id = c.req.param('id').toLowerCase().replace(/[^0-9a-f]/g, '');
  if (id.length !== 10) return c.json({ valid: false }, 404);
  // learner ids look like 972360f8-bb12-...: the certificate number is the first ten hex digits
  const prefix = `${id.slice(0, 8)}-${id.slice(8)}`;
  const l = await c.env.DB.prepare(
    `SELECT l.id, l.name, s.name AS sponsor,
       (SELECT count(*) FROM progress p WHERE p.learner_id = l.id AND p.item IN (${REQUIRED.map(() => '?').join(',')})) AS done,
       (SELECT max(done_at) FROM progress p WHERE p.learner_id = l.id AND p.item IN (${REQUIRED.map(() => '?').join(',')})) AS last
     FROM learners l JOIN sponsors s ON s.id = l.sponsor_id WHERE l.id LIKE ? LIMIT 1`,
  ).bind(...REQUIRED, ...REQUIRED, `${prefix}%`).first<{ id: string; name: string | null; sponsor: string; done: number; last: number | null }>();
  if (!l || l.done < REQUIRED.length || !l.last) return c.json({ valid: false }, 404);
  return c.json({ valid: true, name: l.name, sponsor: l.sponsor, course: 'Introduction to AI', finishedOn: new Date(l.last * 1000).toISOString().slice(0, 10), certificateId: id.toUpperCase() });
});

/** "Request codes" form on the page for companies. */
open.post('/request', async (c) => {
  // the same per-address limit as code entry, so the form cannot be flooded
  const ip = c.req.header('cf-connecting-ip') ?? 'local', minute = Math.floor(Date.now() / 60000);
  const tries = await c.env.DB.prepare('INSERT INTO redeem_attempts (ip, minute, count) VALUES (?, ?, 1) ON CONFLICT (ip, minute) DO UPDATE SET count = count + 1 RETURNING count').bind(`req:${ip}`, minute).first<{ count: number }>();
  if ((tries?.count ?? 0) > 3) return c.json({ error: 'Too many requests. Please try again in a minute.' }, 429);
  const b = await c.req.json<Record<string, unknown>>().catch(() => ({} as Record<string, unknown>));
  const text = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
  const company = text(b.company, 120), name = text(b.name, 80), email = text(b.email, 160), message = text(b.message, 1000);
  const codes = Number.isInteger(Number(b.codes)) && Number(b.codes) > 0 ? Math.min(Number(b.codes), 1000000) : null;
  if (!company || !name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: 'Please give your company, your name and a valid email address.' }, 400);
  await c.env.DB.prepare('INSERT INTO requests (company, name, email, codes, message) VALUES (?, ?, ?, ?, ?)').bind(company, name, email, codes, message || null).run();
  return c.json({ ok: true, contact: c.env.SALES_EMAIL || null });
});

open.get('/contact', (c) => c.json({ email: c.env.SALES_EMAIL || null, price: c.env.PRICE_NOTE || null }));
