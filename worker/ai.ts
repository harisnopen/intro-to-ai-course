// Talks to the AI model on Workers AI.
//
// The default model can "think" before it answers. With a small answer length that thinking can use
// up the whole allowance and leave no answer at all, so each request is tried in up to three ways:
//   1. the main model with thinking switched off;
//   2. the main model as it is, with plenty of room to think;
//   3. a second, plain model.
// The first way that returns text wins. `diagnose` reports what each way returned, for the admin page.
import type { Env } from './index';

export type Turn = { role: 'user' | 'assistant'; content: string };
type Message = { role: 'system' | 'user' | 'assistant'; content: string };
type Output = { response?: unknown; choices?: { message?: { content?: unknown }; finish_reason?: string }[]; result?: { response?: unknown } };

const FALLBACK = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

/** The answer text from any of the shapes Workers AI models reply in, without any thinking notes. */
function textOf(out: Output | string | null | undefined): string {
  if (typeof out === 'string') return clean(out);
  const raw = out?.response ?? out?.choices?.[0]?.message?.content ?? out?.result?.response ?? '';
  // some models return the content as a list of parts
  const text = Array.isArray(raw) ? raw.map((p) => (typeof p === 'string' ? p : (p as { text?: string })?.text ?? '')).join('') : typeof raw === 'string' ? raw : '';
  return clean(text);
}
const clean = (text: string) => text.replace(/<think>[\s\S]*?<\/think>/g, '').replace(/^[\s\S]*<\/think>/, '').trim();

function attempts(env: Env, maxTokens: number) {
  const main = env.AI_MODEL, second = env.AI_FALLBACK_MODEL || FALLBACK;
  return [
    { name: 'main model, thinking off', model: main, extra: { max_tokens: maxTokens + 200, chat_template_kwargs: { enable_thinking: false } } },
    { name: 'main model, room to think', model: main, extra: { max_tokens: maxTokens + 2500 } },
    ...(second && second !== main ? [{ name: 'second model', model: second, extra: { max_tokens: maxTokens } }] : []),
  ];
}

async function ask(env: Env, model: string, messages: Message[], extra: Record<string, unknown>) {
  return (await env.AI.run(model as keyof AiModels, { messages, temperature: 0.6, ...extra } as never)) as Output | string;
}

export async function runModel(env: Env, system: string, user: string | Turn[], maxTokens: number): Promise<string> {
  const turns: Turn[] = typeof user === 'string' ? [{ role: 'user', content: user }] : user;
  if (env.MOCK_AI === '1') return `(Practice answer, AI is switched off on this machine.) You said: “${turns[turns.length - 1].content.slice(0, 120)}”`;
  const messages: Message[] = [{ role: 'system', content: system }, ...turns];
  const problems: string[] = [];
  for (const a of attempts(env, maxTokens)) {
    try {
      const text = textOf(await ask(env, a.model, messages, a.extra));
      if (text) return text;
      problems.push(`${a.name}: empty answer`);
    } catch (e) {
      problems.push(`${a.name}: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
    }
  }
  throw new Error(problems.join(' | '));
}

/** Runs one tiny question each way and says what came back. Shown on the admin page. */
export async function diagnose(env: Env) {
  if (env.MOCK_AI === '1') return [{ way: 'practice mode', ok: true, ms: 0, detail: 'AI is switched off on this machine (MOCK_AI).' }];
  const messages: Message[] = [{ role: 'system', content: 'Answer in one short sentence.' }, { role: 'user', content: 'Say hello and name one fruit.' }];
  const report = [];
  for (const a of attempts(env, 120)) {
    const started = Date.now();
    try {
      const out = await ask(env, a.model, messages, a.extra);
      const text = textOf(out), choice = typeof out === 'string' ? undefined : out?.choices?.[0];
      report.push({
        way: `${a.name} (${a.model})`, ok: Boolean(text), ms: Date.now() - started,
        detail: text ? `Answer: ${text.slice(0, 160)}` : `No answer text. Reply had: ${typeof out === 'string' ? 'plain text' : Object.keys(out ?? {}).join(', ')}${choice ? `; message had: ${Object.keys(choice.message ?? {}).join(', ')}; finish: ${choice.finish_reason ?? '?'}` : ''}`,
      });
    } catch (e) {
      report.push({ way: `${a.name} (${a.model})`, ok: false, ms: Date.now() - started, detail: `Error: ${String((e as Error)?.message ?? e).slice(0, 300)}` });
    }
  }
  return report;
}
