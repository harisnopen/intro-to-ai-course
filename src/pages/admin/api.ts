// Calls to the admin part of the server, and the shapes it answers with.
export interface SponsorRow {
  id: string; name: string; logoUrl: string | null; dashboardToken: string; welcome: string | null; email: string | null; courses: string[]; color: string | null;
  codes: number; redeemed: number; completed: number; since: string; withdrawn: number; batches: number; answers: number; rating: number | null;
}
export interface Batch { batch: string; codes: number; redeemed: number; created: string; validUntil: string; withdrawn: number }
export type CheckState = 'ok' | 'bad' | 'off' | null;
export interface Check { name: string; state: CheckState; at: number | null; detail: string }
export interface Overview {
  totals: { sponsors: number; sponsorsMonth: number; codes: number; batches: number; redeemed: number; redeemedWeek: number; completed: number; completedWeek: number };
  rating: { answers: number; rating: number | null; recommend: number | null };
  weeks: number; series: { week: string; started: number; finished: number }[];
  funnel: { step: string; learners: number }[];
  attention: {
    requests: { count: number; company: string | null; codes: number | null; at: number | null } | null;
    closing: { sponsorId: string; sponsor: string; batch: string; unused: number; lastDay: string }[];
    failing: { name: string; detail: string; at: number | null }[];
  };
  checks: { name: string; state: CheckState; at: number | null }[];
}
export interface Req { id: number; company: string; name: string; email: string; codes: number | null; message: string | null; at: number; status: 'new' | 'replied' | 'sponsor'; sponsorId: string | null }
export interface Inbox {
  requests: Req[];
  feedback: { answers: number; rating: number | null; recommend: number | null; stars: { stars: number; n: number }[]; comments: { rating: number; comment: string; at: number; sponsorId: string; sponsor: string }[] };
}
export interface Event { id: number; at: number; kind: string; tone: 'ok' | 'info' | 'bad'; vars: Record<string, string | number> }
export interface Health {
  usage: { ai: number; voice: number; talk: number; active: number; learners: number }; caps: { ai: number; voice: number; talk: number };
  limits: { ai: number; voice: number; talk: number; devices: number; retentionDays: number | null };
  checks: Check[]; events: Event[];
}

export async function call<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`/api/admin/${path}`, {
    method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? 'Something went wrong.'), { status: res.status });
  return data as T;
}

export async function download(token: string, path: string, name: string) {
  const res = await fetch(`/api/admin/${path}`, { headers: { authorization: `Bearer ${token}` } });
  if (!res.ok) throw new Error('Could not download the file.');
  const url = URL.createObjectURL(await res.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}

/** What every admin screen is given: the server, the shared lists, and a way to run an action and report how it went. */
export interface Ctx {
  api: <T>(method: string, path: string, body?: unknown) => Promise<T>;
  file: (path: string, name: string) => Promise<void>;
  /** Runs an action; shows its message (or its error) and reloads the shared numbers. */
  act: (run: () => Promise<string | void>) => Promise<void>;
  busy: boolean;
  sponsors: SponsorRow[];
  overview: Overview | null;
  weeks: number; setWeeks: (n: number) => void;
  reload: () => Promise<void>;
}
