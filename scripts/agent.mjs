#!/usr/bin/env node
// Creates the ElevenLabs agent that lets learners talk with Mira out loud, then redeploys.
//
//   npm run agent
//
// It asks for your ElevenLabs API key (the key needs permission for Agents), creates one agent
// that uses Mira's voice, remembers its id in .deploy.json and runs go-live.
// Run `npm run voice` first, so Mira's Voice ID is known and the key is stored on the Worker.
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { readLocal, saveLocal } from './config.mjs';

function askHidden(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(question); };
    rl.question(question, (answer) => { rl.close(); process.stdout.write('\n'); resolve(answer.trim()); });
  });
}

const local = readLocal();
if (!local.voiceId) { console.error("Mira's Voice ID is not saved yet. Run `npm run voice` first."); process.exit(1); }
if (local.agentId) console.log(`An agent is already saved (${local.agentId}). Creating a new one will replace it.\n`);
const key = process.env.ELEVENLABS_API_KEY || await askHidden('Paste your ElevenLabs API key (it will not be shown), then press Enter: ');
if (!key) { console.error('An API key is needed.'); process.exit(1); }

// The site sends the real prompt and opening line for each conversation, so the agent must allow those overrides.
const body = {
  name: 'Mira (Intro to AI)',
  conversation_config: {
    agent: {
      first_message: "Hi, I'm Mira. Ask me anything about AI.",
      language: 'en',
      prompt: { prompt: "You are Mira, a friendly guide in a beginners' course about AI. Speak in short, plain sentences." },
    },
    tts: { voice_id: local.voiceId },
    conversation: { max_duration_seconds: 300 },   // five minutes per conversation keeps costs predictable
    // Greek as a second language: the site asks for it when a learner uses the course in Greek
    language_presets: { el: { overrides: { agent: { first_message: 'Γεια σου, είμαι η Mira. Ρώτησέ με ό,τι θέλεις για το AI.', language: 'el' } } } },
  },
  platform_settings: {
    auth: { enable_auth: true },                    // only the site, with a token, may start conversations
    overrides: { conversation_config_override: { agent: { prompt: { prompt: true }, first_message: true, language: true } } },
  },
};

console.log('\n== Creating the agent');
const res = await fetch('https://api.elevenlabs.io/v1/convai/agents/create', { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body) });
const text = await res.text();
if (!res.ok) {
  console.error(`ElevenLabs answered ${res.status}: ${text.slice(0, 600)}`);
  console.error('\nIf this mentions permissions, edit the API key in ElevenLabs and allow "Agents" (write), then run this again.');
  console.error('If it rejects a setting instead, create the agent by hand on elevenlabs.io (Agents > New agent): choose Mira\'s voice, add Greek as an additional language,\nturn on the overrides for system prompt, first message and language under Security, and require authentication. Then run:\n  npm run set -- agentId <the agent id>\n  npm run go-live');
  process.exit(1);
}
const agentId = JSON.parse(text).agent_id;
if (!agentId) { console.error('ElevenLabs did not return an agent id: ' + text.slice(0, 300)); process.exit(1); }
saveLocal({ agentId });
console.log(`Agent created: ${agentId}`);

console.log('\n== Redeploying');
execFileSync('node', ['scripts/go-live.mjs'], { stdio: 'inherit' });
console.log('\nLive voice is on. Open "Talk to Mira" on the site and tap the microphone.');
