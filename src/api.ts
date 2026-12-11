import { lang } from './i18n';
import type { Me, Prefs } from './shared/course';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

// What Mira calls the learner. It never leaves this device: the server does not store names.
const NAME_KEY = 'firstName';
function rememberName(name: string) { try { const n = name.trim().slice(0, 60); if (n) localStorage.setItem(NAME_KEY, n); else localStorage.removeItem(NAME_KEY); } catch { /* private browsing */ } }
function named(me: Me): Me { try { return { ...me, name: localStorage.getItem(NAME_KEY) }; } catch { return me; } }

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: { 'x-lang': lang, ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
      signal: 'timeout' in AbortSignal ? AbortSignal.timeout(40_000) : undefined,   // never leave the learner waiting forever
    });
  } catch (e) {
    if ((e as Error)?.name === 'TimeoutError') throw new ApiError(0, 'That took too long. Please try again.');
    throw new ApiError(0, "Can't reach the course right now. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

export const api = {
  me: () => call<Me>('GET', 'me').then(named),
  redeem: (code: string) => call<Me>('POST', 'redeem', { code }).then(named),
  /** The first name is kept in this browser only; just the choices go to the server. */
  save: (patch: { name?: string; prefs?: Prefs }) => { if (patch.name !== undefined) rememberName(patch.name); return call<Me>('PUT', 'me', { prefs: patch.prefs }).then(named); },
  done: (item: string, score?: number) => call<Me>('POST', 'progress', { item, score }).then(named),
  ask: (text: string, module: number, course?: string) => call<{ answer: string; aiLeftToday: number }>('POST', 'ask', { text, module, course }),
  playground: (text: string) => call<{ answer: string; aiLeftToday: number }>('POST', 'playground', { text }),
  roleplay: (scenario: string, messages: { role: 'user' | 'assistant'; content: string }[], coach = false) =>
    call<{ answer: string; aiLeftToday: number }>('POST', 'roleplay', { scenario, messages, coach }),
  talk: (scenario: string) => call<{ token: string; prompt: string; firstMessage: string }>('POST', 'talk/session', { scenario }),
  talkProblem: (reason: string) => call<{ ok: true }>('POST', 'talk/problem', { reason }),
  feedback: (rating: number, recommend: boolean, comment: string) => call<Me>('POST', 'feedback', { rating, recommend, comment }).then(named),
  logout: () => call<{ ok: true }>('POST', 'logout'),
  // public
  verify: (id: string, course?: string) => call<{ valid: boolean; name: string | null; sponsor: string; course: string; about: string; finishedOn: string; certificateId: string }>('GET', `open/verify/${encodeURIComponent(id)}${course ? `?course=${encodeURIComponent(course)}` : ''}`),
  sponsorLink: (email: string) => call<{ ok: true }>('POST', 'open/sponsor-link', { email }),
  sponsorEnter: (token: string) => call<{ dashboard: string }>('POST', 'open/sponsor-enter', { token }),
  request: (form: Record<string, unknown>) => call<{ ok: true; contact: string | null }>('POST', 'open/request', form),
  contact: () => call<{ email: string | null; price: string | null; legalName: string | null; legalAddress: string | null; privacyEmail: string | null; support: boolean; pointline: boolean }>('GET', 'open/contact'),
  /** Starts a conversation with the help assistant. */
  supportSession: () => call<{ token: string }>('POST', 'open/support-session'),
  /** Reminder notifications: the site's public key (null when not set up), and turning them on or off for a device. */
  pushKey: () => call<{ key: string | null }>('GET', 'push'),
  pushOn: (endpoint: string) => call<{ ok: true }>('POST', 'push', { endpoint }),
  pushOff: (endpoint: string) => call<{ ok: true }>('DELETE', 'push', { endpoint }),
  /** Deletes the learner and everything saved about them. */
  deleteMe: () => call<{ ok: true }>('DELETE', 'me'),
};
