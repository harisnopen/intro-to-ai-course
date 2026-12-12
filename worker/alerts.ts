// Tells the owner when something is wrong: the AI stops answering, the voice provider fails, or the site hits an error.
//
// Where the message goes (set either or both, see README):
//   ALERT_WEBHOOK  a secret web address that accepts a posted message: a Slack or Discord "incoming webhook", ntfy, and similar
//   ALERT_EMAIL    an address to email, sent through Resend (needs `npm run email` first)
// The same kind of alert is sent at most once an hour. Messages never contain what learners typed.
import type { Env } from './index';
import { diagnose } from './ai';
import { note, pruneEvents } from './events';
import { saveChecks } from './checks';

const HOUR = 3600;

export async function alert(env: Env, kind: string, text: string, force = false): Promise<boolean> {
  // the admin's log gets every problem once an hour per kind, whether or not an alert address is saved
  if (kind !== 'test') {
    try {
      const seen = await env.DB.prepare("SELECT 1 FROM events WHERE kind = 'alert' AND at > ? AND json_extract(vars, '$.kind') = ?").bind(Math.floor(Date.now() / 1000) - HOUR, kind).first();
      if (!seen) await note(env, 'alert', 'bad', { kind, text: text.slice(0, 300) });
    } catch { /* the log is optional */ }
  }
  if (!env.ALERT_WEBHOOK && !(env.ALERT_EMAIL && env.RESEND_API_KEY && env.MAIL_FROM)) return false;
  const now = Math.floor(Date.now() / 1000);
  try {
    if (!force) {
      const row = await env.DB.prepare('INSERT INTO alerts (kind, sent_at) VALUES (?, ?) ON CONFLICT (kind) DO UPDATE SET sent_at = excluded.sent_at WHERE alerts.sent_at < ? RETURNING sent_at').bind(kind, now, now - HOUR).first();
      if (!row) return false;   // already sent within the hour
    }
    const message = `Intro to AI: ${text}`.slice(0, 900);
    const jobs: Promise<unknown>[] = [];
    // `text` is what Slack reads, `content` what Discord reads; services that take plain JSON see both
    if (env.ALERT_WEBHOOK) jobs.push(fetch(env.ALERT_WEBHOOK, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: message, content: message }) }));
    if (env.ALERT_EMAIL && env.RESEND_API_KEY && env.MAIL_FROM) {
      jobs.push(fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: env.MAIL_FROM, to: [env.ALERT_EMAIL], subject: `Intro to AI alert: ${kind}`, text: message }) }));
    }
    await Promise.allSettled(jobs);
    return true;
  } catch (e) {
    console.error('Could not send an alert', e);
    return false;
  }
}

/** Runs once a day (see "triggers" in wrangler.jsonc): a health check and housekeeping. */
export async function daily(env: Env) {
  const now = Math.floor(Date.now() / 1000);
  // 1. Does the AI still answer?
  let aiOk = false;
  try {
    const report = await diagnose(env);
    const good = report.find((r) => r.ok);
    aiOk = Boolean(good);
    await saveChecks(env, { ai: good ? { state: 'ok', detail: `${good.way} answered in ${(good.ms / 1000).toFixed(1)} s.` } : { state: 'bad', detail: report.map((r) => `${r.way}: ${r.detail}`).join(' | ').slice(0, 500) } });
    if (!good) await alert(env, 'ai-check', `the daily AI check failed. ${report.map((r) => `${r.way}: ${r.detail}`).join(' | ')}`);
  } catch (e) {
    await alert(env, 'ai-check', `the daily AI check could not run: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
  }
  // 2. Housekeeping: things that are only useful for a short time.
  const old = new Date((now - 60 * 86400) * 1000).toISOString().slice(0, 10);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM sponsor_logins WHERE expires_at < ?').bind(now),
    env.DB.prepare('DELETE FROM redeem_attempts WHERE minute < ?').bind(Math.floor(now / 60) - 60),
    env.DB.prepare("DELETE FROM ai_usage WHERE replace(replace(day, 'talk:', ''), 'voice:', '') < ?").bind(old),
    pruneEvents(env),
  ]);
  // 3. Optional: forget learners who have not been back for RETENTION_DAYS (off unless you set it).
  const days = Number(env.RETENTION_DAYS ?? '');
  if (Number.isFinite(days) && days >= 30) {
    const gone = 'SELECT id FROM learners WHERE last_seen < ?', before = now - days * 86400;
    const results = await env.DB.batch([
      ...['progress', 'activity', 'ai_usage', 'feedback', 'sessions', 'push_subs'].map((table) => env.DB.prepare(`DELETE FROM ${table} WHERE learner_id IN (${gone})`).bind(before)),
      env.DB.prepare('DELETE FROM learners WHERE last_seen < ?').bind(before),
    ]);
    const removed = results[results.length - 1].meta.changes ?? 0;
    if (removed) await note(env, 'retention', 'info', { removed, days });
    if (removed) console.log(`Retention: removed ${removed} learners not seen for ${days} days.`);
  }
  await note(env, 'daily', aiOk ? 'ok' : 'bad', { ai: aiOk ? 1 : 0 });
}
