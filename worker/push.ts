// Reminder notifications ("web push"): a learner can let this device be nudged when they have not been back.
//
// Each notification is sent without any content: the browser wakes the site's small background script
// (public/sw.js), which shows a fixed reminder. So nothing about the learner travels with it.
// Signing uses a key pair made by `npm run notifications` (VAPID): the public half goes to browsers,
// the private half is a secret on the Worker.
import { REQUIRED } from '../src/shared/course';
import type { Env } from './index';
import { note } from './events';

const b64url = (bytes: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(bytes as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = (s: string) => new TextEncoder().encode(s);

export const pushReady = (env: Env) => Boolean(env.VAPID_PUBLIC && env.VAPID_PRIVATE && env.VAPID_SUBJECT);

/** The signed pass that tells a push service this message really comes from this site. Valid for 12 hours. */
export async function vapidAuth(env: Pick<Env, 'VAPID_PUBLIC' | 'VAPID_PRIVATE' | 'VAPID_SUBJECT'>, endpoint: string, now = Math.floor(Date.now() / 1000)) {
  const key = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVATE!), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const head = b64url(text(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const body = b64url(text(JSON.stringify({ aud: new URL(endpoint).origin, exp: now + 12 * 3600, sub: env.VAPID_SUBJECT })));
  const signature = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, text(`${head}.${body}`));
  return `vapid t=${head}.${body}.${b64url(signature)}, k=${env.VAPID_PUBLIC}`;
}

/**
 * Once a day, in the early evening: nudge devices whose learner has not been active today, has not finished
 * the course, and was last here within three weeks (after that we stop, rather than nag).
 * Learners who chose "weekends only" are nudged on Saturday and Sunday.
 */
export async function sendReminders(env: Env) {
  if (!pushReady(env)) return { sent: 0, removed: 0 };
  const now = Math.floor(Date.now() / 1000), today = new Date().toISOString().slice(0, 10);
  const weekend = [0, 6].includes(new Date().getUTCDay());
  const rows = await env.DB.prepare(
    `SELECT s.endpoint FROM push_subs s JOIN learners l ON l.id = s.learner_id
     WHERE l.last_seen > ?
       AND NOT EXISTS (SELECT 1 FROM activity a WHERE a.learner_id = l.id AND a.day = ?)
       AND (SELECT count(*) FROM progress p WHERE p.learner_id = l.id AND p.item IN (${REQUIRED.map(() => '?').join(',')})) < ${REQUIRED.length}
       AND (? = 1 OR coalesce(json_extract(l.prefs, '$.pace'), '') <> 'weekend')
     LIMIT 1000`,
  ).bind(now - 21 * 86400, today, ...REQUIRED, weekend ? 1 : 0).all<{ endpoint: string }>();
  let sent = 0, removed = 0;
  for (const { endpoint } of rows.results) {
    try {
      const res = await fetch(endpoint, { method: 'POST', headers: { authorization: await vapidAuth(env, endpoint), ttl: '43200', urgency: 'normal', 'content-length': '0' } });
      if (res.status === 404 || res.status === 410) {   // the browser no longer accepts messages for this device
        await env.DB.prepare('DELETE FROM push_subs WHERE endpoint = ?').bind(endpoint).run(); removed++;
      } else if (res.ok) {
        await env.DB.prepare('UPDATE push_subs SET last_sent = ? WHERE endpoint = ?').bind(now, endpoint).run(); sent++;
      } else console.error('Push service answered', res.status, new URL(endpoint).host);
    } catch (e) { console.error('Push failed', e); }
  }
  if (rows.results.length) await note(env, 'reminders', 'info', { sent, removed });
  return { sent, removed };
}
