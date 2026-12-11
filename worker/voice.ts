// Checks every part of Mira's voice and reports what each one answered, for the admin page.
// Nothing here is shown to learners.
import type { Env } from './index';

type Line = { way: string; ok: boolean; ms: number; detail: string };
const EL = 'https://api.elevenlabs.io/v1';

async function timed(way: string, run: () => Promise<{ ok: boolean; detail: string }>): Promise<Line> {
  const started = Date.now();
  try { return { way, ...(await run()), ms: Date.now() - started }; }
  catch (e) { return { way, ok: false, ms: Date.now() - started, detail: `Error: ${String((e as Error)?.message ?? e).slice(0, 300)}` }; }
}
const short = async (res: Response) => (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300);

export async function voiceReport(env: Env): Promise<Line[]> {
  const key = env.ELEVENLABS_API_KEY, voice = env.ELEVENLABS_VOICE_ID, agent = env.ELEVENLABS_AGENT_ID;
  const report: Line[] = [];
  report.push({ way: 'Saved settings', ok: Boolean(key && voice && agent), ms: 0, detail: `API key: ${key ? 'saved' : 'MISSING (run npm run voice)'}. Voice: ${voice ? 'saved' : 'MISSING (run npm run voice)'}. Live agent: ${agent ? 'saved' : 'MISSING (run npm run agent)'}.` });
  if (!key) return report;
  const headers = { 'xi-api-key': key, 'content-type': 'application/json' };

  if (voice) {
    const model = env.ELEVENLABS_MODEL || 'eleven_flash_v2_5';
    for (const [name, text, extra] of [['English', 'Hello, this is a test.', {}], ['Greek', 'Γεια σου, αυτό είναι μια δοκιμή.', model.includes('v2_5') ? { language_code: 'el' } : {}]] as const) {
      report.push(await timed(`Spoken answers, ${name} (typing and tap to talk)`, async () => {
        const res = await fetch(`${EL}/text-to-speech/${encodeURIComponent(voice)}/stream?output_format=mp3_44100_128`, { method: 'POST', headers, body: JSON.stringify({ text, model_id: model, ...extra }) });
        if (!res.ok) return { ok: false, detail: `ElevenLabs answered ${res.status}: ${await short(res)}` };
        const bytes = (await res.arrayBuffer()).byteLength;
        return { ok: bytes > 1000, detail: `Got ${bytes} bytes of sound with ${model}.` };
      }));
    }
  }

  if (agent) {
    report.push(await timed('Live conversation: permission to start', async () => {
      const res = await fetch(`${EL}/convai/conversation/token?agent_id=${encodeURIComponent(agent)}`, { headers });
      if (!res.ok) return { ok: false, detail: `ElevenLabs answered ${res.status}: ${await short(res)}` };
      const data = (await res.json().catch(() => ({}))) as { token?: string };
      return { ok: Boolean(data.token), detail: data.token ? 'ElevenLabs gave a conversation token.' : 'The reply had no token.' };
    }));
    report.push(await timed('Live conversation: agent settings', async () => {
      const res = await fetch(`${EL}/convai/agents/${encodeURIComponent(agent)}`, { headers });
      if (!res.ok) return { ok: false, detail: `Could not read the agent (${res.status}): ${await short(res)}. If this is a permissions message, the API key needs "Agents" read access; the conversation itself may still work.` };
      const a = (await res.json().catch(() => ({}))) as Record<string, any>;
      const cc = a.conversation_config ?? {}, over = a.platform_settings?.overrides?.conversation_config_override?.agent ?? {};
      const presets = Object.keys(cc.language_presets ?? {});
      const allow = { 'system prompt': over.prompt?.prompt === true, 'first message': over.first_message === true, language: over.language === true };
      const refused = Object.entries(allow).filter(([, yes]) => !yes).map(([name]) => name);
      const problems = [
        ...(refused.length ? [`the site is not allowed to set: ${refused.join(', ')} (turn these overrides on under Security, or run npm run agent again)`] : []),
        ...(presets.includes('el') || cc.agent?.language === 'el' ? [] : ['Greek is not among the agent\'s languages']),
        ...(cc.tts?.voice_id ? [] : ['no voice is chosen']),
        ...(voice && cc.tts?.voice_id && cc.tts.voice_id !== voice ? ['the agent uses a different voice from the saved one'] : []),
      ];
      return { ok: problems.length === 0, detail: `Main language: ${cc.agent?.language ?? '?'}. Other languages: ${presets.join(', ') || 'none'}. Voice model: ${cc.tts?.model_id ?? '?'}. ${problems.length ? 'Problems: ' + problems.join('; ') + '.' : 'Overrides and languages look right.'}` };
    }));
  }
  return report;
}
