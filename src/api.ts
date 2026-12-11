import type { Me, Prefs } from './shared/course';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${path}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, "Can't reach the course right now. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new ApiError(res.status, data.error ?? 'Something went wrong. Try again.');
  return data as T;
}

export const api = {
  me: () => call<Me>('GET', 'me'),
  redeem: (code: string) => call<Me>('POST', 'redeem', { code }),
  save: (patch: { name?: string; prefs?: Prefs }) => call<Me>('PUT', 'me', patch),
  done: (item: string, score?: number) => call<Me>('POST', 'progress', { item, score }),
  ask: (text: string, module: number) => call<{ answer: string; aiLeftToday: number }>('POST', 'ask', { text, module }),
  playground: (text: string) => call<{ answer: string; aiLeftToday: number }>('POST', 'playground', { text }),
  logout: () => call<{ ok: true }>('POST', 'logout'),
};
