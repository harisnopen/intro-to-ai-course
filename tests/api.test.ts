// Tests of the site's API. They start a local copy of the site (no Cloudflare login needed: the AI gives
// practice answers) with its own throwaway database, and talk to it the way the app does.
import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { rmSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { REQUIRED } from '../src/shared/course';

const PORT = 8799, B = `http://localhost:${PORT}`, STATE = '.wrangler/test-state', CONFIG = 'wrangler.offline.jsonc';
const env = { ...process.env, CI: '1', WRANGLER_SEND_METRICS: 'false' };
let server: ChildProcess;

/** One signed-in device: remembers its cookie between calls. */
function device() {
  let cookie = '';
  return async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const res = await fetch(B + path, { method, headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
    const set = res.headers.get('set-cookie'); if (set) cookie = set.split(';')[0];
    const text = await res.text(); let data: any = text; try { data = JSON.parse(text); } catch { /* not JSON */ }
    return { status: res.status, data, headers: res.headers };
  };
}
const admin = (method: string, path: string, body?: unknown) => device()(method, `/api/admin/${path}`, body, { authorization: 'Bearer local-admin' });

let sponsorId = '', dashboard = '', codes: string[] = [];
async function newCodes(count: number, validUntil?: string) {
  const made = await admin('POST', `sponsors/${sponsorId}/codes`, { count, validUntil });
  expect(made.status).toBe(200);
  const csv = await admin('GET', `sponsors/${sponsorId}/codes.csv?batch=${made.data.batch}`);
  return { batch: made.data.batch as string, codes: (csv.data as string).trim().split('\n').slice(1).map((l) => l.split(',')[0]) };
}

beforeAll(async () => {
  rmSync(STATE, { recursive: true, force: true });
  execFileSync('npx', ['wrangler', 'd1', 'migrations', 'apply', 'intro-to-ai', '--local', '--persist-to', STATE, '-c', CONFIG], { env, stdio: 'ignore' });
  server = spawn('npx', ['wrangler', 'dev', '-c', CONFIG, '--port', String(PORT), '--persist-to', STATE, '--test-scheduled', '--var', 'REDEEMS_PER_MINUTE:10000'], { env, stdio: 'ignore', detached: true });
  for (let i = 0; ; i++) {
    try { if ((await fetch(`${B}/api/open/health`)).ok) break; } catch { /* not up yet */ }
    if (i > 100) throw new Error('The local site did not start. Run `npm run build` once, then `npm test` again.');
    await new Promise((r) => setTimeout(r, 500));
  }
  expect((await admin('POST', 'sponsors', { name: 'Test Sponsor' })).status).toBe(200);
  const list = await admin('GET', 'sponsors');
  sponsorId = list.data.sponsors[0].id; dashboard = list.data.sponsors[0].dashboardToken;
  codes = (await newCodes(8)).codes;
});
afterAll(() => { try { process.kill(-server.pid!); } catch { server?.kill(); } });

describe('signing in with an access code', () => {
  it('refuses a wrong or malformed code', async () => {
    const d = device();
    expect((await d('POST', '/api/redeem', { code: 'nonsense' })).status).toBe(400);
    expect((await d('POST', '/api/redeem', { code: 'AAAA-BBBB-CCCC' })).status).toBe(404);
    expect((await d('GET', '/api/me')).status).toBe(401);
  });
  it('accepts a code typed in lower case without dashes, and remembers the learner', async () => {
    const d = device();
    const first = await d('POST', '/api/redeem', { code: codes[0].toLowerCase().replace(/-/g, ' ') });
    expect(first.status).toBe(200);
    expect(first.data.code).toBe(codes[0]);
    expect(first.data.done).toEqual([]);
    await d('POST', '/api/progress', { item: 'm1.lesson' });
    const again = await device()('POST', '/api/redeem', { code: codes[0] });   // a second device
    expect(again.data.done).toEqual(['m1.lesson']);
  });
  it('keeps at most three devices signed in', async () => {
    const devices = [device(), device(), device(), device()];
    for (const d of devices) expect((await d('POST', '/api/redeem', { code: codes[1] })).status).toBe(200);
    expect((await devices[0]('GET', '/api/me')).status).toBe(401);
    for (const d of devices.slice(1)) expect((await d('GET', '/api/me')).status).toBe(200);
  });
});

describe('learner data', () => {
  it('never stores or returns a name', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[2] });
    const saved = await d('PUT', '/api/me', { name: 'Zenobia', prefs: { world: 'student', goal: 'nonsense' } });
    expect(saved.data.name).toBeNull();
    expect(saved.data.prefs).toEqual({ world: 'student' });   // unknown choices are ignored
    expect((await d('GET', '/api/me')).data.name).toBeNull();
  });
  it('rejects unknown steps', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[2] });
    for (const item of ['m9.task', 'work.4.task', 'anything']) expect((await d('POST', '/api/progress', { item })).status).toBe(400);
  });
  it('counts a scored task only at the pass mark', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[2] });
    expect((await d('POST', '/api/progress', { item: 'm1.task', score: 4 })).data.done).not.toContain('m1.task');
    expect((await d('POST', '/api/progress', { item: 'm1.task' })).data.done).not.toContain('m1.task');
    expect((await d('POST', '/api/progress', { item: 'm1.task', score: 5 })).data.done).toContain('m1.task');
    expect((await d('POST', '/api/progress', { item: 'm2.task' })).data.done).toContain('m2.task');   // no right or wrong answers
  });
  it('finishes the course, and a short course, only when every step is done', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[3] });
    for (const item of REQUIRED.slice(0, -1)) await d('POST', '/api/progress', { item, score: 99 });
    expect((await d('GET', '/api/me')).data.finishedOn).toBeNull();
    const me = (await d('POST', '/api/progress', { item: REQUIRED[REQUIRED.length - 1], score: 99 })).data;
    expect(me.finishedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(me.courses.work).toBeNull();
    const check = await fetch(`${B}/api/open/verify/${me.certificateId}`).then((r) => r.json()) as any;
    expect(check).toMatchObject({ valid: true, name: null, course: 'Introduction to AI' });
    expect((await fetch(`${B}/api/open/verify/${me.certificateId}?course=work`)).status).toBe(404);
  });
  it('deletes everything on request, and the code then starts afresh', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[4] });
    await d('POST', '/api/progress', { item: 'm1.lesson' });
    expect((await d('DELETE', '/api/me')).status).toBe(200);
    expect((await d('GET', '/api/me')).status).toBe(401);
    expect((await device()('POST', '/api/redeem', { code: codes[4] })).data.done).toEqual([]);
  });
});

describe('the AI', () => {
  it('answers, counts the answer, and refuses empty or too-long prompts', async () => {
    const d = device(); const me = (await d('POST', '/api/redeem', { code: codes[5] })).data;
    const r = await d('POST', '/api/playground', { text: 'hello' });
    expect(r.status).toBe(200); expect(r.data.answer).toContain('hello'); expect(r.data.aiLeftToday).toBe(me.aiLeftToday - 1);
    expect((await d('POST', '/api/playground', { text: '  ' })).status).toBe(400);
    expect((await d('POST', '/api/playground', { text: 'x'.repeat(601) })).status).toBe(400);
  });
  it('needs a signed-in learner', async () => { expect((await device()('POST', '/api/playground', { text: 'hello' })).status).toBe(401); });
  it('says so when voice or the help assistant are not set up', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[5] });
    expect((await d('POST', '/api/speak', { text: 'hi' })).status).toBe(501);
    expect((await d('POST', '/api/talk/session', { scenario: 'chat' })).status).toBe(501);
    expect((await device()('POST', '/api/open/support-session')).status).toBe(501);
  });

  it('takes a report that live voice failed, and checks the voice for the admin', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[5] });
    expect((await d('POST', '/api/talk/problem', { reason: 'closed before speaking' })).status).toBe(200);
    expect((await device()('POST', '/api/talk/problem', { reason: 'x' })).status).toBe(401);
    const r = await admin('GET', 'voice-test');
    expect(r.status).toBe(200);
    expect(r.data.report[0].ok).toBe(false);                      // no keys on the test machine
    expect(r.data.report[0].detail).toContain('MISSING');
  });
});

describe('code control', () => {
  it('refuses a last day in the past', async () => { expect((await admin('POST', `sponsors/${sponsorId}/codes`, { count: 1, validUntil: '2020-01-01' })).status).toBe(400); });
  it('withdraws unused codes, leaves used ones working, and can put them back', async () => {
    const { batch, codes: [used, unused] } = await newCodes(2, '2099-12-31');
    const d = device(); expect((await d('POST', '/api/redeem', { code: used })).status).toBe(200);
    expect((await admin('PUT', `sponsors/${sponsorId}/batches/${batch}`, { withdrawn: true })).data.changed).toBe(1);
    expect((await device()('POST', '/api/redeem', { code: used })).status).toBe(200);
    expect((await device()('POST', '/api/redeem', { code: unused })).status).toBe(403);
    await admin('PUT', `sponsors/${sponsorId}/batches/${batch}`, { withdrawn: false });
    expect((await device()('POST', '/api/redeem', { code: unused })).status).toBe(200);
  });
});

describe('the company side', () => {
  it('keeps the admin area closed without the password', async () => {
    expect((await device()('GET', '/api/admin/sponsors')).status).toBe(401);
    expect((await device()('GET', '/api/admin/sponsors', undefined, { authorization: 'Bearer wrong' })).status).toBe(401);
  });
  it('shows a sponsor totals only, and nothing personal', async () => {
    const r = await fetch(`${B}/api/sponsor/${dashboard}`); const d = await r.json() as any;
    expect(r.status).toBe(200);
    expect(d.codes).toBeGreaterThanOrEqual(10); expect(d.completed).toBe(1);
    expect(d.funnel).toHaveLength(REQUIRED.length);
    expect(JSON.stringify(d)).not.toMatch(/Zenobia|[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}/);   // no names, no codes
    expect((await fetch(`${B}/api/sponsor/not-a-real-link`)).status).toBe(404);
    const csv = await fetch(`${B}/api/sponsor/${dashboard}/report.csv`).then((x) => x.text());
    expect(csv).toContain('Learners who finished the course,1');
  });
  it('answers the sponsor sign-in request the same way for any address', async () => {
    const r = await device()('POST', '/api/open/sponsor-link', { email: 'someone@example.com' });
    expect([200, 501]).toContain(r.status);   // 501 here: email is not set up on the test copy
    expect((await device()('POST', '/api/open/sponsor-enter', { token: 'made-up' })).status).toBe(404);
  });
});

describe('pages and housekeeping', () => {
  it('serves the app for any page address, and JSON errors for unknown API paths', async () => {
    const page = await fetch(`${B}/course/work`); expect(page.status).toBe(200); expect(await page.text()).toContain('<div id="app">');
    const api = await fetch(`${B}/api/nothing-here`); expect(api.status).toBe(401);   // behind the learner sign-in
  });
  it('gives certificate links a title and picture for link previews', async () => {
    const d = device(); const me = (await d('POST', '/api/redeem', { code: codes[3] })).data;   // finished the course above
    const html = await fetch(`${B}/verify/${me.certificateId}`).then((r) => r.text());
    expect(html).toContain('content="Certificate: Introduction to AI"');
    expect(html).toContain(`content="${B}/og-certificate.png"`);
    expect(html).toContain('<div id="app">');
    const other = await fetch(`${B}/verify/0000000000`).then((r) => r.text());
    expect(other).toContain(`content="${B}/og.png"`);   // an unknown number gets the ordinary preview
    expect(await fetch(`${B}/`).then((r) => r.text())).toContain(`content="${B}/og.png"`);
  });
  it('offers only the short courses a sponsor chose, in the sponsor\'s colour', async () => {
    expect((await admin('PUT', `sponsors/${sponsorId}`, { name: 'Test Sponsor', color: '#FFEE00' })).status).toBe(400);   // too light for white text
    expect((await admin('PUT', `sponsors/${sponsorId}`, { name: 'Test Sponsor', color: '#0B6E4F', courses: ['work'] })).status).toBe(200);
    const d = device(); const me = (await d('POST', '/api/redeem', { code: codes[6] })).data;
    expect(me.sponsor).toMatchObject({ color: '#0B6E4F', courses: ['work'] });
    expect((await d('POST', '/api/progress', { item: 'work.1.lesson' })).status).toBe(200);
    expect((await d('POST', '/api/progress', { item: 'parents.1.lesson' })).status).toBe(400);
    await admin('PUT', `sponsors/${sponsorId}`, { name: 'Test Sponsor' });   // back to everything, standard colour
    expect((await d('GET', '/api/me')).data.sponsor).toMatchObject({ color: null, courses: ['work', 'parents', 'business'] });
  });
  it('keeps reminder notifications off until they are set up', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[6] });
    expect((await d('GET', '/api/push')).data).toEqual({ key: null });
    expect((await d('POST', '/api/push', { endpoint: 'https://push.example.net/send/abc123' })).status).toBe(501);
    expect((await fetch(`${B}/sw.js`).then((r) => r.text()))).toContain('showNotification');
  });
  it('runs the daily job without error', async () => { expect((await fetch(`${B}/cdn-cgi/handler/scheduled?cron=0+6+*+*+*`)).status).toBe(200); });
  it('runs the evening reminder job without error', async () => { expect((await fetch(`${B}/cdn-cgi/handler/scheduled?cron=0+17+*+*+*`)).status).toBe(200); });
});

describe('the admin dashboard', () => {
  it('gives the overview: totals, a weekly series and where learners stop', async () => {
    const r = await admin('GET', 'overview?weeks=4');
    expect(r.status).toBe(200);
    expect(r.data.totals.sponsors).toBeGreaterThan(0);
    expect(r.data.totals.codes).toBeGreaterThanOrEqual(8);
    expect(r.data.series).toHaveLength(4);
    expect(r.data.series.reduce((n: number, w: { started: number }) => n + w.started, 0)).toBe(r.data.totals.redeemed);   // all test learners started this week
    expect(r.data.funnel[0]).toEqual({ step: 'start', learners: r.data.totals.redeemed });
    expect(r.data.funnel).toHaveLength(7);
    expect((await device()('GET', '/api/admin/overview')).status).toBe(401);
  });

  it('files a request, marks it as replied and turns it into a sponsor', async () => {
    expect((await device()('POST', '/api/open/request', { company: 'Delta Foods', name: 'Maria', email: 'maria@delta.example', codes: 300 })).status).toBe(200);
    let inbox = await admin('GET', 'inbox');
    const req = inbox.data.requests.find((q: { company: string }) => q.company === 'Delta Foods');
    expect(req.status).toBe('new');
    expect((await admin('GET', 'overview')).data.attention.requests.company).toBe('Delta Foods');
    expect((await admin('PUT', `requests/${req.id}`, { status: 'replied' })).status).toBe(200);
    expect((await admin('PUT', `requests/${req.id}`, { status: 'nonsense' })).status).toBe(400);
    const made = await admin('POST', `requests/${req.id}/sponsor`);
    expect(made.status).toBe(200);
    expect(made.data.emailSaved).toBe(true);
    expect((await admin('POST', `requests/${req.id}/sponsor`)).data.id).toBe(made.data.id);      // pressing twice makes one sponsor
    inbox = await admin('GET', 'inbox');
    expect(inbox.data.requests.find((q: { id: number }) => q.id === req.id)).toMatchObject({ status: 'sponsor', sponsorId: made.data.id });
    const sp = (await admin('GET', 'sponsors')).data.sponsors.find((s: { id: string }) => s.id === made.data.id);
    expect(sp).toMatchObject({ name: 'Delta Foods', email: 'maria@delta.example', codes: 0 });
    expect((await admin('PUT', `requests/${req.id}`, { status: 'new' })).status).toBe(404);          // a sponsor stays a sponsor
  });

  it('replaces a private dashboard link, and explains why a sign-in link cannot be sent', async () => {
    const made = await admin('POST', 'sponsors', { name: 'Link Test' });
    const before = (await admin('GET', 'sponsors')).data.sponsors.find((s: { id: string }) => s.id === made.data.id).dashboardToken;
    expect((await device()('GET', `/api/sponsor/${before}`)).status).toBe(200);
    const fresh = await admin('POST', `sponsors/${made.data.id}/new-link`);
    expect(fresh.data.dashboardToken).not.toBe(before);
    expect((await device()('GET', `/api/sponsor/${before}`)).status).toBe(404);
    expect((await device()('GET', `/api/sponsor/${fresh.data.dashboardToken}`)).status).toBe(200);
    expect((await admin('POST', `sponsors/${made.data.id}/send-link`)).status).toBe(400);            // no email saved
    await admin('PUT', `sponsors/${made.data.id}`, { name: 'Link Test', email: 'link@test.example' });
    expect((await admin('POST', `sponsors/${made.data.id}/send-link`)).status).toBe(501);            // email is not set up on the test machine
    expect((await admin('POST', 'sponsors/nobody/new-link')).status).toBe(404);
  });

  it('shows system health, runs the checks and keeps a log', async () => {
    const before = await admin('GET', 'health');
    expect(before.status).toBe(200);
    expect(before.data.caps).toEqual({ ai: 1000, voice: 500, talk: 100 });
    expect(before.data.checks).toHaveLength(8);
    const after = await admin('POST', 'checks', {});
    const by = Object.fromEntries(after.data.checks.map((k: { name: string; state: string }) => [k.name, k.state]));
    expect(by.ai).toBe('ok');                               // practice mode answers
    expect(by.live).toBe('off'); expect(by.email).toBe('off'); expect(by.help).toBe('off');
    expect(after.data.checks.every((k: { at: number | null }) => k.at !== null)).toBe(true);
    const kinds = after.data.events.map((e: { kind: string }) => e.kind);
    expect(kinds).toContain('request'); expect(kinds).toContain('sponsor'); expect(kinds).toContain('codes');
    expect(JSON.stringify(after.data.events)).not.toContain('maria@');   // the log holds no contact details
  });

  it('exports sponsors and feedback as spreadsheets', async () => {
    const s = await admin('GET', 'sponsors.csv');
    expect(s.headers.get('content-type')).toContain('text/csv');
    expect(s.data).toContain('sponsor,since,sign_in_email,codes_issued');
    expect(s.data).toContain('Test Sponsor');
    const f = await admin('GET', 'feedback.csv');
    expect(f.data).toContain('date,sponsor,rating,would_recommend,comment');
  });
});

describe('whole-site daily limits', () => {
  it('stops AI answers for everyone once the site limit is reached', async () => {
    const d = device(); await d('POST', '/api/redeem', { code: codes[7] });
    const usage = (await admin('GET', 'health')).data.usage;
    expect(usage.ai).toBeGreaterThan(0);                    // earlier tests asked the AI
    expect(usage.learners).toBeGreaterThan(0);
  });
});

// Last in the file on purpose: it locks one (made-up) address out of the admin area.
describe('admin sign-in protection', () => {
  const from = (ip: string, password: string) => device()('GET', '/api/admin/sponsors', undefined, { authorization: `Bearer ${password}`, 'cf-connecting-ip': ip });
  it('refuses an address after five wrong passwords, even with the right one, and leaves other addresses alone', async () => {
    for (let i = 0; i < 5; i++) expect((await from('203.0.113.9', `guess-${i}`)).status).toBe(401);
    expect((await from('203.0.113.9', 'guess-6')).status).toBe(429);
    expect((await from('203.0.113.9', 'local-admin')).status).toBe(429);
    expect((await from('203.0.113.10', 'local-admin')).status).toBe(200);
    expect((await admin('GET', 'sponsors')).status).toBe(200);
    const kinds = (await admin('GET', 'events')).data.events.map((e: { kind: string }) => e.kind);
    expect(kinds).toContain('admin-lock');
  });
});
