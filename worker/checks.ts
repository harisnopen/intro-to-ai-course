// The health checks on the admin's "System health" page. Each check is run on request (and the AI check daily),
// and its last result is kept so the page can show it without running anything.
import type { Env } from './index';
import { diagnose } from './ai';
import { alert } from './alerts';
import { note } from './events';
import { pushReady } from './push';
import { voiceReport } from './voice';

export type State = 'ok' | 'bad' | 'off';
export const CHECKS = ['ai', 'speech-en', 'speech-el', 'live', 'alerts', 'email', 'reminders', 'help'] as const;
export type CheckName = (typeof CHECKS)[number];
type Result = { state: State; detail: string };

const mailReady = (env: Env) => Boolean(env.RESEND_API_KEY && env.MAIL_FROM);
const alertsReady = (env: Env) => Boolean(env.ALERT_WEBHOOK || (env.ALERT_EMAIL && mailReady(env)));
const errorText = (e: unknown) => `Error: ${String((e as Error)?.message ?? e).slice(0, 240)}`;

async function ai(env: Env): Promise<Result> {
  const report = await diagnose(env);
  const good = report.find((r) => r.ok);
  return good ? { state: 'ok', detail: `${good.way} answered in ${(good.ms / 1000).toFixed(1)} s.` } : { state: 'bad', detail: report.map((r) => `${r.way}: ${r.detail}`).join(' | ').slice(0, 500) };
}

async function voice(env: Env): Promise<Partial<Record<CheckName, Result>>> {
  if (!env.ELEVENLABS_API_KEY || !env.ELEVENLABS_VOICE_ID) {
    const off = { state: 'off' as const, detail: "Mira's voice is not saved. Run npm run voice." };
    return { 'speech-en': off, 'speech-el': off, live: { state: 'off', detail: env.ELEVENLABS_AGENT_ID ? off.detail : 'No live agent is saved. Run npm run voice, then npm run agent.' } };
  }
  const report = await voiceReport(env);
  const line = (start: string) => report.filter((r) => r.way.startsWith(start));
  const one = (start: string): Result => { const r = line(start)[0]; return r ? { state: r.ok ? 'ok' : 'bad', detail: r.detail } : { state: 'bad', detail: 'The check did not run.' }; };
  const live = line('Live conversation');
  return {
    'speech-en': one('Spoken answers, English'), 'speech-el': one('Spoken answers, Greek'),
    live: !env.ELEVENLABS_AGENT_ID ? { state: 'off', detail: 'No live agent is saved. Run npm run agent. Typing and tap to talk work without it.' }
      : { state: live.length > 0 && live.every((r) => r.ok) ? 'ok' : 'bad', detail: live.map((r) => r.detail).join(' ').slice(0, 600) || 'The check did not run.' },
  };
}

/** `send` true sends a real test message; false only looks at whether an address is saved. */
async function alerts(env: Env, send: boolean): Promise<Result> {
  if (!alertsReady(env)) return { state: 'off', detail: 'No alert address is saved. Run npm run alerts, or set alertEmail after npm run email.' };
  const where = [env.ALERT_WEBHOOK ? 'a webhook' : '', env.ALERT_EMAIL && mailReady(env) ? env.ALERT_EMAIL : ''].filter(Boolean).join(' and ');
  if (!send) return { state: 'ok', detail: `Alerts go to ${where}. Press "Send test" to try it.` };
  const sent = await alert(env, 'test', 'this is a test alert. If you can read it, alerts are working.', true);
  return sent ? { state: 'ok', detail: `Test alert sent to ${where}. Check that it arrived.` } : { state: 'bad', detail: 'The test alert could not be sent.' };
}

async function email(env: Env, send: boolean): Promise<Result> {
  if (!mailReady(env)) return { state: 'off', detail: 'Email is not set up, so sponsors cannot sign in by email. Run npm run email.' };
  const to = env.ALERT_EMAIL || env.PRIVACY_EMAIL || env.SALES_EMAIL;
  if (!send) return { state: 'ok', detail: `Emails are sent from ${env.MAIL_FROM}. Press "Send test" to try it.` };
  if (!to) return { state: 'bad', detail: 'There is no address of yours to send a test to. Save one with npm run set -- alertEmail you@example.com.' };
  const res = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject: 'Intro to AI: test email', text: 'This is a test from the admin page. If you can read it, emails are working.' }) });
  return res.ok ? { state: 'ok', detail: `Test email accepted for ${to}. Check that it arrived.` } : { state: 'bad', detail: `The mail service answered ${res.status}: ${(await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 240)}` };
}

async function reminders(env: Env): Promise<Result> {
  if (!pushReady(env)) return { state: 'off', detail: 'Reminder notifications are not switched on. Run npm run notifications.' };
  const [devices, last] = await Promise.all([
    env.DB.prepare('SELECT count(*) AS n FROM push_subs').first<{ n: number }>(),
    env.DB.prepare("SELECT at, vars FROM events WHERE kind = 'reminders' ORDER BY at DESC LIMIT 1").first<{ at: number; vars: string }>(),
  ]);
  let sent = ''; try { const v = JSON.parse(last?.vars ?? '{}') as { sent?: number; removed?: number }; if (last) sent = ` Last run: ${v.sent ?? 0} sent, ${v.removed ?? 0} old devices removed.`; } catch { /* no details */ }
  return { state: 'ok', detail: `Switched on. ${devices?.n ?? 0} devices asked for reminders.${sent}` };
}

async function help(env: Env): Promise<Result> {
  if (!env.ELEVENLABS_API_KEY || !env.SUPPORT_AGENT_ID) return { state: 'off', detail: 'No help agent is saved. Run npm run support-agent to switch it on.' };
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(env.SUPPORT_AGENT_ID)}`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } });
  return res.ok ? { state: 'ok', detail: 'ElevenLabs lets a help conversation start.' } : { state: 'bad', detail: `ElevenLabs answered ${res.status}: ${(await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 240)}` };
}

const safe = async (run: () => Promise<Result>): Promise<Result> => { try { return await run(); } catch (e) { return { state: 'bad', detail: errorText(e) }; } };

/** Runs one check, or all of them, stores the results and returns every stored result. */
export async function runChecks(env: Env, which: CheckName | 'all') {
  const found: Partial<Record<CheckName, Result>> = {};
  const all = which === 'all';
  const jobs: Promise<void>[] = [];
  if (all || which === 'ai') jobs.push(safe(() => ai(env)).then((r) => { found.ai = r; }));
  if (all || which === 'speech-en' || which === 'speech-el' || which === 'live') {
    jobs.push(voice(env).then((r) => { Object.assign(found, r); }, (e) => { for (const k of ['speech-en', 'speech-el', 'live'] as const) found[k] = { state: 'bad', detail: errorText(e) }; }));
  }
  if (all || which === 'alerts') jobs.push(safe(() => alerts(env, !all)).then((r) => { found.alerts = r; }));
  if (all || which === 'email') jobs.push(safe(() => email(env, !all)).then((r) => { found.email = r; }));
  if (all || which === 'reminders') jobs.push(safe(() => reminders(env)).then((r) => { found.reminders = r; }));
  if (all || which === 'help') jobs.push(safe(() => help(env)).then((r) => { found.help = r; }));
  await Promise.all(jobs);
  await saveChecks(env, found);
  return storedChecks(env);
}

export async function saveChecks(env: Env, found: Partial<Record<CheckName, Result>>) {
  const now = Math.floor(Date.now() / 1000), entries = Object.entries(found) as [CheckName, Result][];
  if (!entries.length) return;
  const before = await env.DB.prepare('SELECT name, state FROM checks').all<{ name: string; state: State }>();
  const was = Object.fromEntries(before.results.map((r) => [r.name, r.state]));
  await env.DB.batch(entries.map(([name, r]) => env.DB.prepare('INSERT INTO checks (name, state, at, detail) VALUES (?, ?, ?, ?) ON CONFLICT (name) DO UPDATE SET state = excluded.state, at = excluded.at, detail = excluded.detail').bind(name, r.state, now, r.detail.slice(0, 800))));
  // one line in the log when a check starts failing or recovers
  for (const [name, r] of entries) {
    if (r.state === 'bad' && was[name] !== 'bad') await note(env, 'check-bad', 'bad', { check: name, detail: r.detail.slice(0, 200) });
    if (r.state === 'ok' && was[name] === 'bad') await note(env, 'check-ok', 'ok', { check: name });
  }
}

export async function storedChecks(env: Env) {
  const rows = await env.DB.prepare('SELECT name, state, at, detail FROM checks').all<{ name: CheckName; state: State; at: number; detail: string }>();
  const by = Object.fromEntries(rows.results.map((r) => [r.name, r]));
  return CHECKS.map((name) => by[name] ?? { name, state: null, at: null, detail: '' });
}
