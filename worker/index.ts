import { Hono, type Context } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { admin, sponsor } from './company';
import { COURSE_IDS, EXTRA_ITEM, PASS, GOALS, MAX_PROMPT_CHARS, PACES, REQUIRED, ROLEPLAYS, WORLDS, courseItems, isCourse, lessonOf, type CourseId, type Lang, type Me, type Prefs, type RoleplayId } from '../src/shared/course';
import { tr } from '../src/shared/el';
import { usableColor } from '../src/shared/util';
import { certificate, open } from './public';
import { runModel, type Turn } from './ai';
import { alert, daily } from './alerts';
import { pushReady, sendReminders } from './push';
import { siteCaps, siteUsage } from './insight';

export interface Env {
  DB: D1Database;
  AI: Ai;
  ASSETS: Fetcher;
  AI_MODEL: string;
  /** Used when the main model gives no answer. */
  AI_FALLBACK_MODEL?: string;
  AI_DAILY_CAP: string;
  /** ElevenLabs. The key is a secret (`npm run voice` sets it); without it Mira uses the browser's voice. */
  ELEVENLABS_API_KEY?: string;
  ELEVENLABS_VOICE_ID?: string;
  ELEVENLABS_MODEL?: string;
  VOICE_DAILY_CAP?: string;
  /** ElevenLabs agent for live voice conversations (`npm run agent` creates it). */
  ELEVENLABS_AGENT_ID?: string;
  /** Live voice conversations each learner may start per day. */
  TALK_DAILY_CAP?: string;
  /** Whole-site limits per day, across all learners, so a busy day cannot run up the bill. */
  SITE_AI_DAILY_CAP?: string;
  SITE_VOICE_DAILY_CAP?: string;
  SITE_TALK_DAILY_CAP?: string;
  /** Password for /admin. Set with `npx wrangler secret put ADMIN_TOKEN`; the admin area is off without it. */
  ADMIN_TOKEN?: string;
  /** Shown on the page for companies. */
  SALES_EMAIL?: string;
  PRICE_NOTE?: string;
  /** Email for sponsor sign-in links, sent through Resend (`npm run email` sets these). */
  RESEND_API_KEY?: string;
  MAIL_FROM?: string;
  /** Set to "1" in .dev.vars to get canned AI answers without a Cloudflare login. */
  MOCK_AI?: string;
  /** Code entries allowed per address per minute (default 10). The tests raise it. */
  REDEEMS_PER_MINUTE?: string;
  /** How many devices one access code can be signed in on at once. Signing in on one more signs out the oldest. */
  MAX_DEVICES?: string;
  /** The help assistant: a second ElevenLabs agent (`npm run support-agent`), its daily limit, and Pointline ("on" to let it point at the page). */
  SUPPORT_AGENT_ID?: string;
  SUPPORT_DAILY_CAP?: string;
  POINTLINE?: string;
  /** Reminder notifications (`npm run notifications`): public key, private key (a secret) and a contact address. */
  VAPID_PUBLIC?: string;
  VAPID_PRIVATE?: string;
  VAPID_SUBJECT?: string;
  /** Where problems are reported: a secret web address (`npm run alerts`) and/or an email address. */
  ALERT_WEBHOOK?: string;
  ALERT_EMAIL?: string;
  /** Forget learners not seen for this many days (30 or more). Empty: keep until they delete their data. */
  RETENTION_DAYS?: string;
  /** Who runs the site, shown on the privacy and terms pages. */
  LEGAL_NAME?: string;
  LEGAL_ADDRESS?: string;
  PRIVACY_EMAIL?: string;
}

type Learner = { id: string; code: string; prefs: string; sponsor_id: string };
type App = { Bindings: Env; Variables: { learner: Learner } };
const app = new Hono<App>();

const SESSION_DAYS = 60;
const REDEEMS_PER_MINUTE = 10;
const now = () => Math.floor(Date.now() / 1000);
const today = () => new Date().toISOString().slice(0, 10);
/** The app says which language the learner chose with every request. */
const langOf = (c: Context<App>): Lang => (c.req.header('x-lang') === 'el' ? 'el' : 'en');
/** Added to the AI's instructions so answers come back in the learner's language. */
const inLang = (lang: Lang) => (lang === 'el' ? '\nThe learner uses this course in Greek. Always answer in natural, everyday Greek, addressing them informally.' : '');

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** "sun4 f7k9-2qda" -> "SUN4-F7K9-2QDA". Codes are 12 letters and digits, shown in groups of four. */
export function normaliseCode(raw: string) {
  const s = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 12 ? `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8)}` : null;
}

/** Days in a row with activity, ending today or yesterday. `days` is newest first. */
function streakOf(days: string[]) {
  const dayMs = 86400000, at = (offset: number) => new Date(Date.now() - offset * dayMs).toISOString().slice(0, 10);
  const have = new Set(days);
  let offset = have.has(at(0)) ? 0 : have.has(at(1)) ? 1 : -1, n = 0;
  if (offset < 0) return 0;
  while (have.has(at(offset))) { n++; offset++; }
  return n;
}

/** The short courses a sponsor offers: all of them unless the sponsor chose some. */
export const offered = (list: string | null | undefined): CourseId[] => (list ? COURSE_IDS.filter((id) => list.split(',').includes(id)) : COURSE_IDS);

async function loadMe(env: Env, l: Learner): Promise<Me> {
  // Seeing the course counts as activity for the streak.
  await env.DB.prepare('INSERT OR IGNORE INTO activity (learner_id, day) VALUES (?, ?)').bind(l.id, today()).run();
  const [sponsor, done, usage, days, feedback] = await Promise.all([
    env.DB.prepare('SELECT name, logo_url, welcome, courses, color FROM sponsors WHERE id = ?').bind(l.sponsor_id).first<{ name: string; logo_url: string | null; welcome: string | null; courses: string | null; color: string | null }>(),
    env.DB.prepare('SELECT item, done_at FROM progress WHERE learner_id = ?').bind(l.id).all<{ item: string; done_at: number }>(),
    env.DB.prepare('SELECT count FROM ai_usage WHERE learner_id = ? AND day = ?').bind(l.id, today()).first<{ count: number }>(),
    env.DB.prepare('SELECT day FROM activity WHERE learner_id = ? ORDER BY day DESC LIMIT 400').bind(l.id).all<{ day: string }>(),
    env.DB.prepare('SELECT 1 AS x FROM feedback WHERE learner_id = ?').bind(l.id).first<{ x: number }>(),
  ]);
  const items = done.results.map((r) => r.item);
  const finished = REQUIRED.every((i) => items.includes(i));
  const lastDone = Math.max(0, ...done.results.filter((r) => REQUIRED.includes(r.item)).map((r) => r.done_at));
  const day = (seconds: number) => new Date(seconds * 1000).toISOString().slice(0, 10);
  // each short course is finished on the day its last step was done
  const courses = Object.fromEntries(COURSE_IDS.map((id) => {
    const steps = courseItems(id), last = Math.max(0, ...done.results.filter((r) => steps.includes(r.item)).map((r) => r.done_at));
    return [id, last && steps.every((i) => items.includes(i)) ? day(last) : null];
  })) as Record<CourseId, string | null>;
  return {
    code: l.code,
    name: null,   // names are never kept on the server; a first name, if given, stays in the learner's browser
    prefs: JSON.parse(l.prefs || '{}'),
    sponsor: { name: sponsor?.name ?? '', logoUrl: sponsor?.logo_url ?? null, welcome: sponsor?.welcome ?? null, courses: offered(sponsor?.courses), color: sponsor?.color && usableColor(sponsor.color) ? sponsor.color : null },
    done: items,
    aiLeftToday: Math.max(0, Number(env.AI_DAILY_CAP) - (usage?.count ?? 0)),
    streak: streakOf(days.results.map((d) => d.day)),
    finishedOn: finished && lastDone ? new Date(lastDone * 1000).toISOString().slice(0, 10) : null,
    certificateId: l.id.replace(/-/g, '').slice(0, 10).toUpperCase(),
    feedbackGiven: Boolean(feedback),
    courses,
  };
}

// ---- certificate links: the page itself, with a title and picture for link previews ----
// When a certificate link is pasted into LinkedIn or a chat, that service reads these tags to draw its preview card.
async function withPreview(c: Context<App>) {
  const url = new URL(c.req.url), [, first, id = '', course] = url.pathname.split('/');
  const page = await c.env.ASSETS.fetch(new Request(new URL('/index.html', url), { headers: c.req.raw.headers }));
  const found = first === 'verify' ? await certificate(c.env, id, course).catch(() => null) : null;
  // preview services need full addresses, which the page file itself cannot know
  const tags: Record<string, string> = found
    ? {
        'og:title': `Certificate: ${found.course}`,
        'og:description': `Completed on ${found.finishedOn}${found.sponsor ? `, made possible by ${found.sponsor}` : ''}. Open the link to confirm it is genuine.`,
        'og:image': `${url.origin}/og-certificate.png`,
      }
    : { 'og:image': `${url.origin}/og.png` };
  return new HTMLRewriter()
    .on('meta[property]', { element(el) { const v = tags[el.getAttribute('property') ?? '']; if (v) el.setAttribute('content', v); } })
    .on('title', { element(el) { if (found) el.setInnerContent(tags['og:title']); } })
    .on('head', { element(el) { el.append(`<meta property="og:url" content="${url.href.replace(/"/g, '&quot;')}">`, { html: true }); } })
    .transform(page);
}
app.get('/', withPreview);
app.get('/companies', withPreview);
app.get('/verify/*', withPreview);

// ---- the company side (its own sign-in, see company.ts) ----
app.route('/api/admin', admin);
app.route('/api/sponsor', sponsor);
app.route('/api/open', open);   // public: certificate check and the companies' request form

// ---- sign-in with an access code ----
app.post('/api/redeem', async (c) => {
  const ip = c.req.header('cf-connecting-ip') ?? 'local';
  const minute = Math.floor(now() / 60);
  const tries = await c.env.DB.prepare(
    'INSERT INTO redeem_attempts (ip, minute, count) VALUES (?, ?, 1) ON CONFLICT (ip, minute) DO UPDATE SET count = count + 1 RETURNING count',
  ).bind(ip, minute).first<{ count: number }>();
  if ((tries?.count ?? 0) > (Number(c.env.REDEEMS_PER_MINUTE) || REDEEMS_PER_MINUTE)) return c.json({ error: 'Too many tries. Wait a minute and try again.' }, 429);

  // addresses are only needed for a minute to stop guessing: older rows are removed
  c.executionCtx.waitUntil(c.env.DB.prepare('DELETE FROM redeem_attempts WHERE minute < ?').bind(minute - 60).run());

  const body = await c.req.json<{ code?: string }>().catch(() => ({} as { code?: string }));
  const code = normaliseCode(String(body.code ?? ''));
  if (!code) return c.json({ error: 'A code has 12 letters and numbers. Check the card or email from your sponsor.' }, 400);

  const row = await c.env.DB.prepare('SELECT code, sponsor_id, expires_at, revoked_at FROM codes WHERE code = ?').bind(code).first<{ code: string; sponsor_id: string; expires_at: number | null; revoked_at: number | null }>();
  if (!row) return c.json({ error: "We can't find that code. Check it and try again." }, 404);

  // First use creates the learner; later uses on any device return to the same one.
  let learner = await c.env.DB.prepare('SELECT id, code, prefs, sponsor_id FROM learners WHERE code = ?').bind(code).first<Learner>();
  if (!learner) {
    // a code that was never started can be withdrawn or past its last day; one already in use keeps working
    if (row.revoked_at) return c.json({ error: 'This code has been withdrawn. Ask the company that gave it to you for a new one.' }, 403);
    if (row.expires_at && row.expires_at < now()) return c.json({ error: 'This code is no longer valid because its campaign has ended. Ask the company that gave it to you.' }, 403);
    learner = { id: crypto.randomUUID(), code, prefs: '{}', sponsor_id: row.sponsor_id };
    await c.env.DB.batch([
      c.env.DB.prepare('INSERT INTO learners (id, code, sponsor_id) VALUES (?, ?, ?)').bind(learner.id, code, row.sponsor_id),
      c.env.DB.prepare('UPDATE codes SET redeemed_at = ? WHERE code = ? AND redeemed_at IS NULL').bind(now(), code),
    ]);
  }

  const token = crypto.randomUUID() + crypto.randomUUID();
  await c.env.DB.prepare('INSERT INTO sessions (token_hash, learner_id, expires_at) VALUES (?, ?, ?)')
    .bind(await sha256(token), learner.id, now() + SESSION_DAYS * 86400).run();
  // One code is for one person: only the newest few devices stay signed in.
  const devices = Math.max(1, Number(c.env.MAX_DEVICES ?? '3') || 3);
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM sessions WHERE expires_at < ?').bind(now()),
    c.env.DB.prepare('DELETE FROM sessions WHERE learner_id = ? AND token_hash NOT IN (SELECT token_hash FROM sessions WHERE learner_id = ? ORDER BY expires_at DESC, rowid DESC LIMIT ?)').bind(learner.id, learner.id, devices),
  ]);
  setCookie(c, 'sid', token, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge: SESSION_DAYS * 86400 });
  return c.json(await loadMe(c.env, learner));
});

// ---- everything below needs a signed-in learner ----
app.use('/api/*', async (c, next) => {
  const token = getCookie(c, 'sid');
  const learner = token
    ? await c.env.DB.prepare(
        'SELECT l.id, l.code, l.prefs, l.sponsor_id FROM sessions s JOIN learners l ON l.id = s.learner_id WHERE s.token_hash = ? AND s.expires_at > ?',
      ).bind(await sha256(token), now()).first<Learner>()
    : null;
  if (!learner) return c.json({ error: 'Please enter your access code.' }, 401);
  c.set('learner', learner);
  await next();
});

app.get('/api/me', async (c) => {
  const l = c.get('learner');
  c.executionCtx.waitUntil(c.env.DB.prepare('UPDATE learners SET last_seen = ? WHERE id = ?').bind(now(), l.id).run());
  return c.json(await loadMe(c.env, l));
});

app.put('/api/me', async (c) => {
  const l = c.get('learner');
  const body = await c.req.json<{ name?: string; prefs?: Prefs }>().catch(() => ({} as { name?: string; prefs?: Prefs }));
  const p = body.prefs ?? {};
  const prefs: Prefs = { ...JSON.parse(l.prefs || '{}') };
  if (p.world && p.world in WORLDS) prefs.world = p.world;
  if (p.goal && p.goal in GOALS) prefs.goal = p.goal;
  if (p.pace && p.pace in PACES) prefs.pace = p.pace;
  // only the three choices are saved; a name sent by an older copy of the app is ignored
  await c.env.DB.prepare('UPDATE learners SET prefs = ? WHERE id = ?').bind(JSON.stringify(prefs), l.id).run();
  return c.json(await loadMe(c.env, { ...l, prefs: JSON.stringify(prefs) }));
});

/** "Delete my data": removes the learner and everything saved about them. The code can then be started afresh. */
app.delete('/api/me', async (c) => {
  const l = c.get('learner');
  await c.env.DB.batch([
    c.env.DB.prepare('DELETE FROM progress WHERE learner_id = ?').bind(l.id),
    c.env.DB.prepare('DELETE FROM activity WHERE learner_id = ?').bind(l.id),
    c.env.DB.prepare('DELETE FROM ai_usage WHERE learner_id = ?').bind(l.id),
    c.env.DB.prepare('DELETE FROM feedback WHERE learner_id = ?').bind(l.id),
    c.env.DB.prepare('DELETE FROM sessions WHERE learner_id = ?').bind(l.id),
    c.env.DB.prepare('DELETE FROM push_subs WHERE learner_id = ?').bind(l.id),
    c.env.DB.prepare('DELETE FROM learners WHERE id = ?').bind(l.id),
  ]);
  deleteCookie(c, 'sid', { path: '/' });
  return c.json({ ok: true });
});

app.post('/api/progress', async (c) => {
  const l = c.get('learner');
  const body = await c.req.json<{ item?: string; score?: number }>().catch(() => ({} as { item?: string; score?: number }));
  if (!/^m[1-6]\.(lesson|task|playground)$/.test(body.item ?? '') && !EXTRA_ITEM.test(body.item ?? '')) return c.json({ error: 'Unknown step.' }, 400);
  // steps of a short course count only if the learner's sponsor offers that course
  const courseOfItem = body.item!.split('.')[0];
  if (isCourse(courseOfItem)) {
    const s = await c.env.DB.prepare('SELECT courses FROM sponsors WHERE id = ?').bind(l.sponsor_id).first<{ courses: string | null }>();
    if (!offered(s?.courses).includes(courseOfItem)) return c.json({ error: 'Unknown step.' }, 400);
  }
  const score = Number.isInteger(body.score) ? body.score! : null;
  // a task with right and wrong answers counts only once the pass mark is reached; the learner can try again
  const need = PASS[body.item!];
  if (need !== undefined && (score === null || score < need)) return c.json(await loadMe(c.env, l));
  await c.env.DB.prepare(
    'INSERT INTO progress (learner_id, item, score) VALUES (?, ?, ?) ON CONFLICT (learner_id, item) DO UPDATE SET score = MAX(COALESCE(score, 0), COALESCE(excluded.score, 0))',
  ).bind(l.id, body.item, score).run();
  return c.json(await loadMe(c.env, l));
});

// The sponsor's logo, passed through this site so it can be drawn on Mira's badge
// (pictures from other sites cannot be used inside the 3D view directly).
app.get('/api/sponsor-logo', async (c) => {
  const row = await c.env.DB.prepare('SELECT logo_url FROM sponsors WHERE id = ?').bind(c.get('learner').sponsor_id).first<{ logo_url: string | null }>();
  if (!row?.logo_url || !/^https:\/\//.test(row.logo_url)) return c.json({ error: 'No logo.' }, 404);
  const res = await fetch(row.logo_url, { redirect: 'follow' }).catch(() => null);
  const type = res?.headers.get('content-type') ?? '';
  if (!res?.ok || !type.startsWith('image/')) return c.json({ error: 'No logo.' }, 404);
  const bytes = await res.arrayBuffer();
  if (bytes.byteLength > 2_000_000) return c.json({ error: 'No logo.' }, 404);
  // served as a picture only: an SVG logo must never be able to run anything on this site
  return new Response(bytes, { headers: { 'content-type': type, 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" } });
});

// ---- reminder notifications for this device ----
app.get('/api/push', (c) => c.json({ key: pushReady(c.env) ? c.env.VAPID_PUBLIC : null }));
app.post('/api/push', async (c) => {
  if (!pushReady(c.env)) return c.json({ error: 'Notifications are not set up.' }, 501);
  const body = await c.req.json<{ endpoint?: string }>().catch(() => ({} as { endpoint?: string }));
  const endpoint = String(body.endpoint ?? '');
  if (!/^https:\/\/[^\s]{10,1000}$/.test(endpoint)) return c.json({ error: 'That is not a notification address.' }, 400);
  const l = c.get('learner');
  // at most five devices per learner; the newest replaces the oldest
  await c.env.DB.batch([
    c.env.DB.prepare('INSERT INTO push_subs (endpoint, learner_id, lang) VALUES (?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET learner_id = excluded.learner_id, lang = excluded.lang').bind(endpoint, l.id, langOf(c)),
    c.env.DB.prepare('DELETE FROM push_subs WHERE learner_id = ? AND endpoint NOT IN (SELECT endpoint FROM push_subs WHERE learner_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 5)').bind(l.id, l.id),
  ]);
  return c.json({ ok: true });
});
app.delete('/api/push', async (c) => {
  const body = await c.req.json<{ endpoint?: string }>().catch(() => ({} as { endpoint?: string }));
  await c.env.DB.prepare('DELETE FROM push_subs WHERE learner_id = ? AND (endpoint = ? OR ? = \'\')').bind(c.get('learner').id, String(body.endpoint ?? ''), String(body.endpoint ?? '')).run();
  return c.json({ ok: true });
});

app.post('/api/logout', async (c) => {
  const token = getCookie(c, 'sid');
  if (token) await c.env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256(token)).run();
  deleteCookie(c, 'sid', { path: '/' });
  return c.json({ ok: true });
});

// ---- AI: playground and Ask Mira ----
const MIRA = `You are Mira, a friendly guide in a beginners' course called Introduction to AI. Learners are adults with no technical background.
Answer in plain, warm language, in the language the learner writes in. Keep answers under 120 words. No jargon, no markdown headings.
You are an AI and say so if asked. If asked for medical, legal or financial decisions, give general information and suggest a professional.
Never ask for personal details. Politely decline anything harmful or unrelated to learning about AI and bring the learner back to the lesson.`;

const PLAYGROUND = `You are the AI in a practice playground inside a beginners' course about AI. Do exactly what the learner's prompt asks, as a helpful assistant would.
Match the detail of the request: a vague prompt gets a short, general answer; a detailed prompt gets a specific one. Keep answers under 180 words.
Use plain text with short lines or simple dashes for lists. Decline harmful requests in one sentence. Never ask for personal details.`;

const SITE_FULL = "The course's AI has reached its limit for today. It is back tomorrow.";
/** True when the whole site has used today's allowance of this kind. Tells the owner the first time it happens. */
async function siteFull(env: Env, kind: 'ai' | 'voice' | 'talk') {
  const used = await siteUsage(env), caps = siteCaps(env);
  if (used[kind] < caps[kind]) return false;
  await alert(env, `site-cap-${kind}`, `the whole-site daily limit for ${kind === 'ai' ? 'AI answers' : kind === 'voice' ? 'spoken answers' : 'live conversations'} (${caps[kind]}) has been reached. Learners are told to come back tomorrow. Raise it with npm run set if this is expected.`);
  return true;
}

async function spendAi(env: Env, learnerId: string) {
  if (await siteFull(env, 'ai')) return { allowed: false, left: 0, site: true };
  const row = await env.DB.prepare(
    'INSERT INTO ai_usage (learner_id, day, count) VALUES (?, ?, 1) ON CONFLICT (learner_id, day) DO UPDATE SET count = count + 1 RETURNING count',
  ).bind(learnerId, today()).first<{ count: number }>();
  const cap = Number(env.AI_DAILY_CAP);
  return { allowed: (row?.count ?? 1) <= cap, left: Math.max(0, cap - (row?.count ?? 1)), site: false };
}

function aiRoute(system: (module: number, lang: Lang, course: CourseId | null) => string, maxTokens: number) {
  return async (c: Context<App>) => {
    const l = c.get('learner');
    const body = await c.req.json<{ text?: string; module?: number; course?: string }>().catch(() => ({} as { text?: string; module?: number; course?: string }));
    const lang = langOf(c);
    const text = String(body.text ?? '').trim();
    if (!text) return c.json({ error: 'Type something first.' }, 400);
    if (text.length > MAX_PROMPT_CHARS) return c.json({ error: `Keep it under ${MAX_PROMPT_CHARS} characters.` }, 400);
    const budget = await spendAi(c.env, l.id);
    if (!budget.allowed) return c.json({ error: budget.site ? SITE_FULL : "You've used today's AI answers. They refill tomorrow.", aiLeftToday: 0 }, 429);
    try {
      return c.json({ answer: await runModel(c.env, system(Number(body.module) || 3, lang, isCourse(body.course) ? body.course : null) + inLang(lang), text, maxTokens), aiLeftToday: budget.left });
    } catch (e) {
      console.error('AI call failed', e);
      c.executionCtx.waitUntil(alert(c.env, 'ai', `the AI did not answer a learner. ${String((e as Error)?.message ?? e).slice(0, 400)}`));
      return c.json({ error: 'The AI did not answer. Try again in a moment.', aiLeftToday: budget.left }, 502);
    }
  };
}

app.post('/api/ask', aiRoute((module, lang, course) => `${MIRA}\n\n${lessonOf(lang, module, course).summary}`, 300));
app.post('/api/playground', aiRoute(() => PLAYGROUND, 450));

// ---- talk to Mira: a live voice conversation through an ElevenLabs agent ----
const SPOKEN = 'You are speaking out loud in a live voice conversation, so use short, natural sentences, no lists and no symbols. Keep each turn under 45 words and stop to let the learner speak.';
/** What Mira is told for a conversation: herself, or a character from the role-plays. */
function talkScript(scenario: string, lang: Lang) {
  const scene = ROLEPLAYS[scenario as RoleplayId];
  if (!scene) return { prompt: `${MIRA}\n\n${SPOKEN}${inLang(lang)}`, firstMessage: tr(lang, "Hi, I'm Mira. Ask me anything about AI.") };
  return {
    prompt: `This is a practice role-play inside a beginners' course. ${scene.persona}\nSituation: ${scene.scene} The learner plays ${scene.you}. Stay in character. Never ask for real personal details. If the learner says something harmful or off-topic, gently bring the conversation back to the situation.\n\n${SPOKEN}${inLang(lang)}`,
    firstMessage: tr(lang, scene.opening),
  };
}

app.post('/api/talk/session', async (c) => {
  const env = c.env, l = c.get('learner');
  if (!env.ELEVENLABS_API_KEY || !env.ELEVENLABS_AGENT_ID) return c.json({ error: 'Live voice is not set up.' }, 501);
  const body = await c.req.json<{ scenario?: string }>().catch(() => ({} as { scenario?: string }));
  if (await siteFull(env, 'talk')) return c.json({ error: 'Live conversations have reached their limit for today. You can keep going by tapping to talk or typing.' }, 429);
  // Each conversation is paid for by the minute, so learners get a few per day.
  const cap = Number(env.TALK_DAILY_CAP ?? '5');
  const used = await env.DB.prepare(
    'INSERT INTO ai_usage (learner_id, day, count) VALUES (?, ?, 1) ON CONFLICT (learner_id, day) DO UPDATE SET count = count + 1 RETURNING count',
  ).bind(l.id, `talk:${today()}`).first<{ count: number }>();
  if ((used?.count ?? 1) > cap) return c.json({ error: "You've had today's live conversations. You can keep going by tapping to talk or typing." }, 429);
  const res = await fetch(`https://api.elevenlabs.io/v1/convai/conversation/token?agent_id=${encodeURIComponent(env.ELEVENLABS_AGENT_ID)}`, { headers: { 'xi-api-key': env.ELEVENLABS_API_KEY } });
  const data = (await res.json().catch(() => ({}))) as { token?: string };
  if (!res.ok || !data.token) {
    console.error('ElevenLabs token request answered', res.status, JSON.stringify(data).slice(0, 300));
    c.executionCtx.waitUntil(alert(c.env, 'voice', `ElevenLabs refused to start a live conversation (status ${res.status}).`));
    return c.json({ error: 'Live voice is unavailable right now.' }, 502);
  }
  return c.json({ token: data.token, ...talkScript(String(body.scenario ?? ''), langOf(c)) });
});

// The page tells us when a live conversation would not start or stayed silent, so the owner hears about it.
app.post('/api/talk/problem', async (c) => {
  const body = await c.req.json<{ reason?: string }>().catch(() => ({} as { reason?: string }));
  const reason = String(body.reason ?? '').replace(/\s+/g, ' ').slice(0, 300) || 'no reason given';
  console.error('Live voice problem reported by the page:', reason);
  c.executionCtx.waitUntil(alert(c.env, 'voice', `a live conversation with Mira did not work in a learner's browser: ${reason}`));
  return c.json({ ok: true });
});

// ---- role-play: Mira plays a character, or steps out of it to coach ----
const MAX_TURNS = 16, MAX_TURN_CHARS = 400;
app.post('/api/roleplay', async (c) => {
  const l = c.get('learner');
  const body = await c.req.json<{ scenario?: string; messages?: Turn[]; coach?: boolean }>().catch(() => ({} as { scenario?: string; messages?: Turn[]; coach?: boolean }));
  const chat = body.scenario === 'chat';   // Mira as herself
  const scene = ROLEPLAYS[body.scenario as RoleplayId] ?? (chat ? { you: 'a learner', scene: 'An open conversation about AI.', opening: "Hi, I'm Mira. Ask me anything about AI.", persona: '' } : undefined);
  const turns = (Array.isArray(body.messages) ? body.messages : [])
    .filter((m) => (m?.role === 'user' || m?.role === 'assistant') && typeof m.content === 'string' && m.content.trim())
    .slice(-MAX_TURNS).map((m) => ({ role: m.role, content: m.content.trim().slice(0, MAX_TURN_CHARS) }));
  // In character, Mira replies to the learner's latest line; coaching needs at least one line from them.
  const ready = body.coach ? turns.some((t) => t.role === 'user') : turns.length > 0 && turns[turns.length - 1].role === 'user';
  if (!scene || !ready) return c.json({ error: 'Say something first.' }, 400);
  const budget = await spendAi(c.env, l.id);
  if (!budget.allowed) return c.json({ error: budget.site ? SITE_FULL : "You've used today's AI answers. They refill tomorrow.", aiLeftToday: 0 }, 429);
  const system = body.coach
    ? `You are Mira, a friendly coach in a beginners' course about AI. The learner is practising a conversation as ${scene.you}. Situation: ${scene.scene}
Read the conversation and give the learner feedback on THEIR messages only: one thing they did well and one specific thing to try next, with an example sentence they could say. Under 80 words, warm and plain. Do not continue the role-play.`
    : chat ? `${MIRA}\nKeep every reply under 60 words.` : `This is a practice role-play inside a beginners' course. ${scene.persona}
Situation: ${scene.scene} The learner plays ${scene.you}. Stay in character, speak naturally, and keep every reply under 60 words. Never ask for real personal details. If the learner writes something harmful or off-topic, gently bring the conversation back to the situation.`;
  const lang = langOf(c);
  const convo: Turn[] = body.coach ? [{ role: 'user', content: turns.map((t) => `${t.role === 'user' ? 'Learner' : 'Other person'}: ${t.content}`).join('\n') }] : [{ role: 'assistant', content: tr(lang, scene.opening) }, ...turns];
  try {
    return c.json({ answer: await runModel(c.env, system + inLang(lang), convo, 220), aiLeftToday: budget.left });
  } catch (e) {
    console.error('AI call failed', e);
    return c.json({ error: 'The AI did not answer. Try again in a moment.', aiLeftToday: budget.left }, 502);
  }
});

// ---- end-of-course survey ----
app.post('/api/feedback', async (c) => {
  const l = c.get('learner');
  const body = await c.req.json<{ rating?: number; recommend?: boolean; comment?: string }>().catch(() => ({} as { rating?: number; recommend?: boolean; comment?: string }));
  const rating = Number(body.rating);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5 || typeof body.recommend !== 'boolean') return c.json({ error: 'Please answer both questions.' }, 400);
  const comment = String(body.comment ?? '').trim().slice(0, 500) || null;
  await c.env.DB.prepare('INSERT INTO feedback (learner_id, rating, recommend, comment) VALUES (?, ?, ?, ?) ON CONFLICT (learner_id) DO UPDATE SET rating = excluded.rating, recommend = excluded.recommend, comment = excluded.comment')
    .bind(l.id, rating, body.recommend ? 1 : 0, comment).run();
  return c.json(await loadMe(c.env, l));
});

// ---- Mira's live voice: turns an answer into ElevenLabs speech ----
const MAX_SPEAK_CHARS = 900;
app.post('/api/speak', async (c) => {
  const env = c.env, l = c.get('learner');
  if (!env.ELEVENLABS_API_KEY || !env.ELEVENLABS_VOICE_ID) return c.json({ error: 'Voice is not set up.' }, 501);
  const body = await c.req.json<{ text?: string }>().catch(() => ({} as { text?: string }));
  const text = String(body.text ?? '').trim().slice(0, MAX_SPEAK_CHARS);
  if (!text) return c.json({ error: 'Nothing to say.' }, 400);

  if (await siteFull(env, 'voice')) return c.json({ error: 'Voice allowance used for today.' }, 429);
  // Spoken answers have their own daily allowance, since each one is paid for by the character.
  const cap = Number(env.VOICE_DAILY_CAP ?? '15');
  const used = await env.DB.prepare(
    'INSERT INTO ai_usage (learner_id, day, count) VALUES (?, ?, 1) ON CONFLICT (learner_id, day) DO UPDATE SET count = count + 1 RETURNING count',
  ).bind(l.id, `voice:${today()}`).first<{ count: number }>();
  if ((used?.count ?? 1) > cap) return c.json({ error: 'Voice allowance used for today.' }, 429);

  const model = env.ELEVENLABS_MODEL || 'eleven_flash_v2_5';
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(env.ELEVENLABS_VOICE_ID)}/stream?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': env.ELEVENLABS_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: model, ...(langOf(c) === 'el' && model.includes('v2_5') ? { language_code: 'el' } : {}) }),
  });
  if (!res.ok || !res.body) {
    console.error('ElevenLabs answered', res.status, (await res.text().catch(() => '')).slice(0, 300));
    c.executionCtx.waitUntil(alert(c.env, 'voice', `ElevenLabs did not produce speech (status ${res.status}).`));
    return c.json({ error: 'Voice is unavailable right now.' }, 502);
  }
  return new Response(res.body, { headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store' } });
});

app.all('/api/*', (c) => c.json({ error: 'Not found.' }, 404));

// Anything unexpected: tell the owner, and give the visitor a plain message.
app.onError((err, c) => {
  console.error('Unhandled error', err);
  c.executionCtx.waitUntil(alert(c.env, 'error', `an error on ${new URL(c.req.url).pathname}: ${String(err?.message ?? err).slice(0, 300)}`));
  return c.json({ error: 'Something went wrong. Try again.' }, 500);
});

export default {
  fetch: app.fetch,
  /** Once a day: check the AI, tidy up, and apply the retention period if one is set. */
  /** In the evening (17:00 UTC): reminder notifications. */
  scheduled: (event: ScheduledController, env: Env, ctx: ExecutionContext) => ctx.waitUntil(event.cron.startsWith('0 17') ? sendReminders(env) : daily(env)),
};
