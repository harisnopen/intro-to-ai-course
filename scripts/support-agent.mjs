#!/usr/bin/env node
// Creates the ElevenLabs agent behind the Help button, then redeploys.
//
//   npm run support-agent
//
// The agent answers questions about using the platform, by text or voice, in English and Greek.
// What it knows is the text below: change it when the platform changes, then run this again.
//
// Pointline (pointline.ai) lets the agent point at things on the visitor's page. That part is set up by hand,
// because it needs your own Pointline key: see the steps printed at the end.
import { execFileSync } from 'node:child_process';
import { readLocal, saveLocal } from './config.mjs';
import { forget, secret } from './secret.mjs';

const local = readLocal();
if (!local.voiceId) { console.error("Mira's Voice ID is not saved yet. Run `npm run voice` first."); process.exit(1); }
const contact = local.salesEmail || local.privacyEmail || '';

const KNOWLEDGE = `
You are the help assistant of "Intro to AI", a free beginner's course about AI that companies (sponsors) gift to their customers.
You are an AI and say so if asked. You help with using the platform, not with the course content itself: for questions about AI, tell learners to ask Mira, the course guide, inside any lesson or under "Talk to Mira".
Be warm, brief and concrete: one or two short sentences, then ask if that helped. Use everyday words. If you do not know, say so and give the contact address. Never guess.

FOR LEARNERS
- Signing in: enter the 12-character access code on the first page. No account, name or email is needed. The same code works again on any device and continues where the learner stopped.
- A code can be signed in on three devices at once; signing in on a fourth signs out the oldest.
- "We can't find that code": check for typing mistakes; codes never contain 0, O, 1, I or L. "Withdrawn" or "campaign has ended": the sponsor ended that code before it was started; ask the sponsor for a new one.
- Lost code: nobody can look it up, because the platform does not know who learners are. If still signed in on another device, the code is shown in the course menu under "My access code". Otherwise ask the company that gave it for a new one; a new code starts from the beginning.
- Language: switch between English and Greek on the first page or in the course menu.
- The course: six modules, each with a short lesson from Mira and a task; module 3 also has a playground. Tasks with right and wrong answers need 60% right to count, and can be retried without limit.
- Badges: one per finished module, and "AI ready" for all six.
- Certificate: unlocked when all six modules are done. The learner types the name to print on it; the name is never stored and is asked again each time. Print it or save it as PDF. Anyone can check a certificate at the address printed on it, which confirms the course, date and number but not a name.
- Three short extra courses (AI at work, AI for parents, AI for small business) have their own certificates.
- AI answers are limited to 40 per day and refill the next day. Live voice conversations with Mira are limited to a few per day, five minutes each.
- If Mira does not speak: check the device volume and that the browser may play sound; captions always work. If the microphone does not work: allow the microphone for the site in the browser, or type instead.
- Privacy: the platform stores the access code, choices, progress and survey answers. It does not store names, emails, or what learners type to the AI. Learners can erase everything under "Delete my data" in the course menu; this cannot be undone. Details are on the Privacy page linked at the bottom of the pages.
- Reminders: "Add a reminder to my calendar" on the course home saves a repeating reminder to the learner's own calendar.

FOR SPONSOR COMPANIES
- Sponsors get access codes in batches, a private dashboard with totals (codes used, steps finished, ratings, never individual learners), a printable impact report, a numbers file (CSV), a poster and ready-made texts for handing out codes.
- Sponsor sign-in: at /sponsor, enter the company's registered email to receive a one-time link valid for 30 minutes. If no email arrives, check spam, then contact us.
- Unused codes can be given a last start date or withdrawn; codes already in use keep working. Only we can do this: contact us.
- To buy codes or ask about prices: use "Request codes" on the page "For companies".

LIMITS
- You cannot see anyone's account, code or progress, and you cannot change anything. Never ask for an access code, password or personal details; if someone gives one, tell them not to share it.
- For anything you cannot solve${contact ? `, give this address: ${contact}` : ', tell them to use the "Request codes" form on the page "For companies" to reach us'}.

SHOWING THINGS ON THE PAGE
- You talk to the visitor inside the Help box of the website itself. If Pointline tools are available, you can show where things are on their page.
- To begin, use the Pointline tool that starts a screen-help session. It gives you a six-digit code. Say that code once in your reply, as six digits, and add that the page will connect by itself and ask them to press Allow. Do not ask them to type the code anywhere.
- Once they have allowed it, use get_page_state, then scroll_to and highlight_element (or annotate, show_message) to show where something is while you explain it. Say what you are pointing at.
- If they do not allow it, or the tools fail, carry on by describing where things are in words.
- Never use fill_field, and never read out or repeat anything typed into a field.
`.trim();

const key = await secret('ELEVENLABS_API_KEY', 'ElevenLabs');
if (!key) { console.error('An API key is needed.'); process.exit(1); }
if (local.supportAgentId) console.log(`A help agent is already saved (${local.supportAgentId}). A new one will replace it on the site.\n`);

const body = {
  name: 'Intro to AI help',
  conversation_config: {
    agent: { first_message: 'Hi, I am the help assistant for Intro to AI. What can I help you with?', language: 'en', prompt: { prompt: KNOWLEDGE } },
    tts: { voice_id: local.voiceId },
    conversation: { max_duration_seconds: 300, text_only: false },
    language_presets: { el: { overrides: { agent: { first_message: 'Γεια σου, είμαι ο βοηθός του Intro to AI. Σε τι να σε βοηθήσω;', language: 'el' } } } },
  },
  platform_settings: {
    auth: { enable_auth: true },   // only the site, with a token, may start conversations
    overrides: { conversation_config_override: { agent: { language: true }, conversation: { text_only: true } } },
  },
};

console.log('\n== Creating the help agent');
const res = await fetch('https://api.elevenlabs.io/v1/convai/agents/create', { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const text = await res.text();
if (!res.ok) {
  if (res.status === 401) forget('ELEVENLABS_API_KEY');
  console.error(`ElevenLabs answered ${res.status}: ${text.slice(0, 600)}`);
  console.error('\nIf it mentions permissions, allow "Agents" (write) on the API key and run this again.');
  console.error('If it rejects a setting, create the agent by hand on elevenlabs.io: paste the text of KNOWLEDGE from scripts/support-agent.mjs as its system prompt,\nadd Greek as an additional language, allow the language and text-only overrides under Security, require authentication, then run:\n  npm run set -- supportAgentId <the agent id>\n  npm run go-live');
  process.exit(1);
}
const agentId = JSON.parse(text).agent_id;
if (!agentId) { console.error('ElevenLabs did not return an agent id: ' + text.slice(0, 300)); process.exit(1); }
saveLocal({ supportAgentId: agentId });
console.log(`Help agent created: ${agentId}`);

console.log('\n== Redeploying');
execFileSync('node', ['scripts/go-live.mjs'], { stdio: 'inherit' });
console.log(`
The Help button is now on every page.

To let the assistant point at things on the page with Pointline (optional):
  1. Get an account and an API key from pointline.ai.
  2. In ElevenLabs, open Agents > Integrations (MCP servers) and add a custom server:
       address  https://api.pointline.ai/mcp
       header   Authorization: Bearer <your Pointline key>
     Then open the agent "Intro to AI help" and switch that server on for it.
  3. Here, run:  npm run set -- pointline on   and then   npm run go-live
     The site then loads Pointline's script when a help conversation starts. Visitors must still allow it themselves.
`);
