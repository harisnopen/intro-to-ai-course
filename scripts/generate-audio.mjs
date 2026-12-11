#!/usr/bin/env node
// Records Mira's lesson lines with ElevenLabs and writes them to public/audio/.
//
//   Normally run through `npm run voice`. Directly: ELEVENLABS_API_KEY=... ELEVENLABS_VOICE_ID=... node scripts/generate-audio.mjs
//
// Optional: ELEVENLABS_MODEL (default eleven_multilingual_v2).
// Each line becomes public/audio/<id>.mp3, and manifest.json records when every word starts,
// so captions and Mira's movement follow the voice. Without these files the app uses the browser's voice.
// English goes to public/audio/, Greek to public/audio/el/.
// Lines that already have a recording are skipped; delete public/audio/ to record everything again.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const key = process.env.ELEVENLABS_API_KEY, voice = process.env.ELEVENLABS_VOICE_ID;
const model = process.env.ELEVENLABS_MODEL ?? 'eleven_multilingual_v2';
if (!key || !voice) { console.error('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID first.'); process.exit(1); }

// The lines come from the same files the app uses, so the two never disagree.
const LANGS = [
  { name: 'English', file: 'src/shared/lessons.json', dir: 'public/audio', url: '/audio' },
  { name: 'Greek', file: 'src/shared/lessons.el.json', dir: 'public/audio/el', url: '/audio/el' },
];

for (const { name, file, dir, url } of LANGS) {
console.log(`\n${name}`);
const lessons = JSON.parse(readFileSync(file, 'utf8'));
const jobs = [
  ['hello', lessons.hello],
  ...Object.entries(lessons.modules).flatMap(([m, lesson]) => lesson.lines.map((t, i) => [`m${m}-${i + 1}`, t])),
  ...Object.entries(lessons.courses ?? {}).flatMap(([c, mods]) => Object.entries(mods).flatMap(([m, lesson]) => lesson.lines.map((t, i) => [`${c}-${m}-${i + 1}`, t]))),
];

mkdirSync(dir, { recursive: true });
const manifestPath = `${dir}/manifest.json`;
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : {};

for (const [id, text] of jobs) {
  if (manifest[id]?.text === text && existsSync(`${dir}/${id}.mp3`)) { console.log(`${id}: already recorded`); continue; }
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}/with-timestamps?output_format=mp3_44100_128`, {
    method: 'POST',
    headers: { 'xi-api-key': key, 'content-type': 'application/json' },
    body: JSON.stringify({ text, model_id: model }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`${id}: ElevenLabs answered ${res.status} ${body.slice(0, 400)}`);
    if (body.includes('missing_permissions')) console.error('\nThe API key is not allowed to do Text to Speech. Edit the key in ElevenLabs and give Text to Speech "Access", or create an unrestricted key.');
    process.exit(1);
  }
  const data = await res.json();
  writeFileSync(`${dir}/${id}.mp3`, Buffer.from(data.audio_base64, 'base64'));
  // Word start times: the start of the first character after each space.
  const chars = data.alignment?.characters ?? [], times = data.alignment?.character_start_times_seconds ?? [];
  const starts = [];
  for (let i = 0; i < chars.length; i++) if (chars[i] !== ' ' && (i === 0 || chars[i - 1] === ' ')) starts.push(Number(times[i].toFixed(3)));
  manifest[id] = { src: `${url}/${id}.mp3`, text, ...(starts.length === text.split(' ').length ? { starts } : {}) };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(`${id}: saved`);
}
}
console.log('Recording finished.');
