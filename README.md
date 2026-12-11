# Intro to AI

A one-course learning platform: an introduction to AI for people with no technical background, guided by Mira, a 3D character. Companies buy access codes in bulk and gift them to their customers.

This is the first working slice: the full learner flow for Module 3 (prompting).

| Screen | Path | What works |
|---|---|---|
| Landing | `/` | Enter an access code; Mira says hello |
| Make it yours | `/welcome` | Name, situation, goal and pace; these pick the learner's examples |
| Home | `/home` | Next step, module list, sponsor credit |
| Lesson | `/lesson` | Mira presents eight lines with captions; Ask Mira answers questions |
| Task | `/task` | Three rounds of "which prompt is better?" |
| Playground | `/playground` | Build a prompt from ingredients or write your own; a real AI answers |

## How it is built

- **One Cloudflare Worker** (`worker/index.ts`, Hono) serves the API under `/api/*` and the built app as static assets.
- **D1** holds sponsors, codes, learners, sessions, progress and the daily AI allowance (`migrations/`).
- **Workers AI** answers the playground and Ask Mira. The model is the `AI_MODEL` variable in `wrangler.jsonc`.
- **The app** is Preact + TypeScript, built with Vite (`src/`). Course text lives in `src/shared/course.ts`.
- **Mira** is a three.js scene (`src/components/mira-scene.ts`) loaded on demand. Her files in `public/mira/` are baked from `assets-src/mira.glb` by `scripts/bake-mira.py`. Devices without WebGL see a still picture.

Sign-in is the access code alone. Entering the same code on another device returns to the same progress. No email or password is collected.

## Run it on your computer

```sh
npm install
npm run db:local                                   # create the local database
npm run codes -- --sponsor "Demo Sponsor" --count 5   # prints where the codes were saved
npm run dev:offline                                # http://localhost:8787, canned AI answers
```

`npm run dev` does the same with real Workers AI answers; it needs `npx wrangler login` first.
`npm run dev:ui` adds hot reload on port 5173 while `wrangler dev` runs in another terminal.

## Put it online

The `intro-to-ai` database already exists in the Sirens Cloudflare account, with the schema applied; its id is in `wrangler.jsonc`.

Either connect this repository in the Cloudflare dashboard (Workers & Pages, Create, Import a repository; build command `npm run build`, deploy command `npx wrangler deploy`), so every push to `main` deploys, or deploy from your computer:

```sh
npx wrangler login
npm run deploy
```

New codes for a sponsor:

```sh
npm run codes -- --sponsor "Company name" --count 500 --logo https://… --remote
```

This writes a CSV of codes to hand to the sponsor. The logo URL is optional; without it the sponsor's name is shown.
Later schema changes go in `migrations/` and are applied with `npm run db:remote`.

## Mira's voice

Until audio files exist, Mira speaks with the browser's built-in voice, and stays silent with captions where there is none.

To record her lines with ElevenLabs:

```sh
ELEVENLABS_API_KEY=… ELEVENLABS_VOICE_ID=… npm run audio
```

This writes `public/audio/*.mp3` and a `manifest.json` with word timings. It has not been run against a live ElevenLabs account yet, so listen to the first file before recording the rest.

## Costs and limits

- Each learner gets `AI_DAILY_CAP` AI answers a day (40 by default), shared by the playground and Ask Mira.
- Prompts are capped at 600 characters; answers at a few hundred tokens.
- Code entry is limited to 10 tries a minute per address.
- Lessons, tasks and Mira herself run in the browser and cost nothing per learner.

## Not built yet

- Modules 1, 2, 4, 5 and 6 (listed as "Coming soon").
- The company side: buying codes, sponsor dashboard, completion numbers. Codes are made with the script for now.
- Certificate, badges and streaks from the mockup.
- Voice questions to Mira, other languages, and the extra guide characters.
- Automated tests.
