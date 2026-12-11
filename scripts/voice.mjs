#!/usr/bin/env node
// Connects Mira to an ElevenLabs voice, in one go:
//
//   npm run voice
//
// It asks for your ElevenLabs API key and the Voice ID, then
//   1. records the lesson lines to public/audio/ (paid once, reused for every learner),
//   2. stores the key as a secret on the Worker, for spoken Ask Mira answers,
//   3. writes the Voice ID into the wrangler config,
//   4. rebuilds and redeploys the site.
// The key is only held in memory while this runs; it is never written to a file.
import readline from 'node:readline';
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

function ask(question, { hidden = false } = {}) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((resolve) => {
    if (hidden) rl._writeToOutput = (s) => { if (s.includes(question)) process.stdout.write(question); };   // do not echo the key
    rl.question(question, (answer) => { rl.close(); if (hidden) process.stdout.write('\n'); resolve(answer.trim()); });
  });
}
const step = (text) => console.log(`\n== ${text}`);

const key = process.env.ELEVENLABS_API_KEY || await ask('Paste your ElevenLabs API key (it will not be shown), then press Enter: ', { hidden: true });
const voice = process.env.ELEVENLABS_VOICE_ID || await ask('Paste the Voice ID, then press Enter: ');
if (!key || !/^[A-Za-z0-9]{10,40}$/.test(voice)) { console.error('Both an API key and a Voice ID (letters and numbers) are needed.'); process.exit(1); }

console.log(`Key received: ${key.length} characters${key.startsWith('sk_') ? ', starts with sk_' : ', does NOT start with sk_ (ElevenLabs keys normally do)'}.`);

step('Checking the key and voice with ElevenLabs');
const check = await fetch(`https://api.elevenlabs.io/v1/voices/${voice}`, { headers: { 'xi-api-key': key } });
if (check.ok) {
  console.log(`Voice found: ${(await check.json()).name ?? voice}`);
} else {
  const body = await check.json().catch(() => ({}));
  const reason = body?.detail?.status ?? '', message = body?.detail?.message ?? '';
  console.log(`ElevenLabs answered ${check.status}${reason ? ` (${reason})` : ''}${message ? `: ${message}` : ''}`);
  if (reason === 'missing_permissions') {
    // A restricted key may be allowed to speak but not to look up voices. The recording step is the real test.
    console.log('This key cannot look up voices, which is fine if it is allowed to do Text to Speech. Carrying on.');
  } else if (check.status === 401) {
    console.error('\nElevenLabs did not accept the key. Create a new key in ElevenLabs (API Keys), copy it with the copy button,\nand run `npm run voice` again. Paste once, then press Enter.');
    process.exit(1);
  } else {
    console.error('\nCheck the Voice ID, and that the voice is in your ElevenLabs library (My Voices).');
    process.exit(1);
  }
}

step('Recording the lesson lines');
execFileSync('node', ['scripts/generate-audio.mjs'], { stdio: 'inherit', env: { ...process.env, ELEVENLABS_API_KEY: key, ELEVENLABS_VOICE_ID: voice } });

step('Saving the Voice ID in the project settings');
for (const file of ['wrangler.jsonc', 'wrangler.offline.jsonc']) {
  writeFileSync(file, readFileSync(file, 'utf8').replace(/("ELEVENLABS_VOICE_ID":\s*")[^"]*(")/, `$1${voice}$2`));
}

step('Storing the API key as a secret on the Worker');
const put = spawnSync('npx', ['wrangler', 'secret', 'put', 'ELEVENLABS_API_KEY'], { input: key + '\n', stdio: ['pipe', 'inherit', 'inherit'], encoding: 'utf8' });
if (put.status !== 0) { console.error('\nCould not store the secret. Run `npx wrangler login`, then `npm run voice` again.'); process.exit(1); }

step('Rebuilding and redeploying');
execFileSync('node', ['scripts/go-live.mjs'], { stdio: 'inherit' });

console.log('\nMira now speaks with your ElevenLabs voice. Open the site and press play on the lesson.');
