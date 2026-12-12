// Routes anyone may call without signing in: checking a certificate and the companies' request form.
import { Hono } from 'hono';
import type { Env } from './index';
import { COURSES, REQUIRED, courseItems, isCourse } from '../src/shared/course';
import { tr } from '../src/shared/el';
import { note } from './events';

const MAIN = { title: 'Introduction to AI', about: 'Six modules covering what AI is, how it learns, how to write prompts, everyday uses, and how to stay safe.' };
const sha256 = async (text: string) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('');
const LINK_MINUTES = 30;

export const open = new Hono<{ Bindings: Env }>();

/** Looks up a certificate number: the course, the date and the sponsor, or null. The learner's name is not known to us. */
export async function certificate(env: Env, rawId: string, asked: string | undefined, lang: 'en' | 'el' = 'en') {
  const id = rawId.toLowerCase().replace(/[^0-9a-f]/g, '');
  if (id.length !== 10) return null;
  // learner ids look like 972360f8-bb12-...: the certificate number is the first ten hex digits
  const prefix = `${id.slice(0, 8)}-${id.slice(8)}`;
  // a course name after the number checks one of the short courses instead of the main one
  if (asked && !isCourse(asked)) return null;
  const steps = isCourse(asked) ? courseItems(asked) : REQUIRED, what = isCourse(asked) ? COURSES[asked] : MAIN;
  const l = await env.DB.prepare(
    `SELECT l.id, s.name AS sponsor,
       (SELECT count(*) FROM progress p WHERE p.learner_id = l.id AND p.item IN (${steps.map(() => '?').join(',')})) AS done,
       (SELECT max(done_at) FROM progress p WHERE p.learner_id = l.id AND p.item IN (${steps.map(() => '?').join(',')})) AS last
     FROM learners l JOIN sponsors s ON s.id = l.sponsor_id WHERE l.id LIKE ? LIMIT 1`,
  ).bind(...steps, ...steps, `${prefix}%`).first<{ id: string; sponsor: string; done: number; last: number | null }>();
  if (!l || l.done < steps.length || !l.last) return null;
  return { valid: true, name: null, sponsor: l.sponsor, course: what.title, about: tr(lang, what.about), finishedOn: new Date(l.last * 1000).toISOString().slice(0, 10), certificateId: id.toUpperCase() };
}

open.get('/verify/:id', async (c) => {
  const found = await certificate(c.env, c.req.param('id'), c.req.query('course'), c.req.header('x-lang') === 'el' ? 'el' : 'en');
  return found ? c.json(found) : c.json({ valid: false }, 404);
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
  c.executionCtx.waitUntil(note(c.env, 'request', 'info', { company, codes: codes ?? 0 }));
  return c.json({ ok: true, contact: c.env.SALES_EMAIL || null });
});

/** For uptime monitors: answers 200 when the site and its database work. */
open.get('/health', async (c) => {
  try { await c.env.DB.prepare('SELECT 1').first(); return c.json({ ok: true }); } catch { return c.json({ ok: false }, 503); }
});

open.get('/contact', (c) => c.json({ email: c.env.SALES_EMAIL || null, price: c.env.PRICE_NOTE || null, legalName: c.env.LEGAL_NAME || null, legalAddress: c.env.LEGAL_ADDRESS || null, privacyEmail: c.env.PRIVACY_EMAIL || c.env.SALES_EMAIL || null,
  support: Boolean(c.env.ELEVENLABS_API_KEY && c.env.SUPPORT_AGENT_ID), pointline: c.env.POINTLINE === 'on' }));

/**
 * Starts a conversation with the help assistant. Open to everyone, because people who cannot sign in need help most,
 * so it is limited twice: a few starts per address per hour, and a total per day.
 */
open.post('/support-session', async (c) => {
  const env = c.env;
  if (!env.ELEVENLABS_API_KEY || !env.SUPPORT_AGENT_ID) return c.json({ error: 'Help is not set up.' }, 501);
  const ip = c.req.header('cf-connecting-ip') ?? 'local', hour = Math.floor(Date.now() / 3600000);
  // stored in the per-minute table with the hour as its number; the daily tidy-up removes it
  const mine = await env.DB.prepare('INSERT INTO redeem_attempts (ip, minute, count) VALUES (?, ?, 1) ON CONFLICT (ip, minute) DO UPDATE SET count = count + 1 RETURNING count').bind(`help:${ip}`, hour * 60).first<{ count: number }>();
  if ((mine?.count ?? 0) > 5) return c.json({ error: 'You have started several help conversations. Please try again in an hour.' }, 429);
  const all = await env.DB.prepare('INSERT INTO ai_usage (learner_id, day, count) VALUES (?, ?, 1) ON CONFLICT (learner_id, day) DO UPDATE SET count = count + 1 RETURNING count').bind('support', new Date().toISOString().slice(0, 10)).first<{ count: number }>();
  if ((all?.count ?? 0) > Number(env.SUPPORT_DAILY_CAP ?? '200')) return c.json({ error: 'The help assistant is busy today. Please try again tomorrow.' }, 429);
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(env.SUPPORT_AGENT_ID)}`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } });
  const data = (await res.json().catch(() => ({}))) as { token?: string };
  if (!res.ok || !data.token) { console.error('ElevenLabs support token answered', res.status); return c.json({ error: 'The assistant is not available right now. Please try again later.' }, 502); }
  return c.json({ token: data.token });
});

/**
 * Sponsor sign-in: emails a one-time link to the address saved for a sponsor.
 * The answer is the same whether or not the address is known, so nobody can test which companies are customers.
 */
/** Emails a one-time sign-in link for a sponsor's dashboard. Returns false when the mail service refused. */
export async function sendSponsorLink(env: Env, origin: string, sponsor: { id: string; name: string }, email: string) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  const now = Math.floor(Date.now() / 1000);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sponsor_logins WHERE expires_at < ?').bind(now),
    env.DB.prepare('INSERT INTO sponsor_logins (token_hash, sponsor_id, expires_at) VALUES (?, ?, ?)').bind(await sha256(token), sponsor.id, now + LINK_MINUTES * 60),
  ]);
  const link = `${origin}/sponsor/enter/${token}`;
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      from: env.MAIL_FROM, to: [email], subject: 'Your sign-in link for Intro to AI',
      text: `Hello,\n\nOpen this link to see the dashboard for ${sponsor.name}:\n\n${link}\n\nIt works once and for ${LINK_MINUTES} minutes. If you did not ask for it, you can ignore this email.\n\nIntro to AI`,
    }),
  });
  if (!res.ok) console.error('Resend answered', res.status, (await res.text().catch(() => '')).slice(0, 300));
  return res.ok;
}

open.post('/sponsor-link', async (c) => {
  const ip = c.req.header('cf-connecting-ip') ?? 'local', minute = Math.floor(Date.now() / 60000);
  const tries = await c.env.DB.prepare('INSERT INTO redeem_attempts (ip, minute, count) VALUES (?, ?, 1) ON CONFLICT (ip, minute) DO UPDATE SET count = count + 1 RETURNING count').bind(`login:${ip}`, minute).first<{ count: number }>();
  if ((tries?.count ?? 0) > 3) return c.json({ error: 'Too many requests. Please try again in a minute.' }, 429);
  if (!c.env.RESEND_API_KEY || !c.env.MAIL_FROM) return c.json({ error: 'Email sign-in is not switched on yet. Please ask your contact for your dashboard link.' }, 501);
  const body = await c.req.json<{ email?: string }>().catch(() => ({} as { email?: string }));
  const email = String(body.email ?? '').trim().toLowerCase().slice(0, 160);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return c.json({ error: 'Please enter a valid email address.' }, 400);

  const sponsor = await c.env.DB.prepare('SELECT id, name FROM sponsors WHERE email = ?').bind(email).first<{ id: string; name: string }>();
  if (sponsor && !(await sendSponsorLink(c.env, new URL(c.req.url).origin, sponsor, email))) return c.json({ error: 'We could not send the email. Please try again in a moment.' }, 502);
  return c.json({ ok: true });
});

/** Swaps a one-time sign-in link for the sponsor's dashboard address. */
open.post('/sponsor-enter', async (c) => {
  const body = await c.req.json<{ token?: string }>().catch(() => ({} as { token?: string }));
  const hash = await sha256(String(body.token ?? ''));
  const row = await c.env.DB.prepare('DELETE FROM sponsor_logins WHERE token_hash = ? AND expires_at > ? RETURNING sponsor_id').bind(hash, Math.floor(Date.now() / 1000)).first<{ sponsor_id: string }>();
  const sponsor = row && await c.env.DB.prepare('SELECT dashboard_token FROM sponsors WHERE id = ?').bind(row.sponsor_id).first<{ dashboard_token: string }>();
  if (!sponsor) return c.json({ error: 'This link has expired.' }, 404);
  return c.json({ dashboard: sponsor.dashboard_token });
});
