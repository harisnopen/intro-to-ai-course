// A short log of what happened on the site, for the admin's "Recent events". Kept for 90 days.
// Events carry a kind and a few details; the admin page turns them into a sentence in the reader's language.
import type { Env } from './index';

export type Tone = 'ok' | 'info' | 'bad';

export async function note(env: Env, kind: string, tone: Tone, vars: Record<string, string | number> = {}) {
  try {
    await env.DB.prepare('INSERT INTO events (kind, tone, vars) VALUES (?, ?, ?)').bind(kind, tone, JSON.stringify(vars).slice(0, 1200)).run();
  } catch (e) { console.error('Could not record an event', e); }   // the log must never break the thing it describes
}

export async function recentEvents(env: Env, limit = 12) {
  const rows = await env.DB.prepare('SELECT id, at, kind, tone, vars FROM events ORDER BY at DESC, id DESC LIMIT ?').bind(limit).all<{ id: number; at: number; kind: string; tone: Tone; vars: string }>();
  return rows.results.map((r) => { let vars = {}; try { vars = JSON.parse(r.vars); } catch { /* keep empty */ } return { id: r.id, at: r.at, kind: r.kind, tone: r.tone, vars }; });
}

export const pruneEvents = (env: Env) => env.DB.prepare('DELETE FROM events WHERE at < ?').bind(Math.floor(Date.now() / 1000) - 90 * 86400);
