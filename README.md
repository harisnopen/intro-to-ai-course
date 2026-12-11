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

```sh
npm install
npx wrangler login     # opens your browser; approve access to your Cloudflare account
npm run go-live
```

`go-live` finds or creates the `intro-to-ai` database, writes its id into `wrangler.jsonc`, applies the schema, adds five demo codes the first time (saved to `codes-demo.csv`), builds the app and deploys it. Run it again after any change to redeploy.

New codes for a sponsor:

```sh
npm run codes -- --sponsor "Company name" --count 500 --logo https://… --remote
```

This writes a CSV of codes to hand to the sponsor. The logo URL is optional; without it the sponsor's name is shown.

## Mira's voice

Until a voice is connected, Mira speaks with the browser's built-in voice, and stays silent with captions where there is none.

To connect an ElevenLabs voice:

```sh
npm run voice
```

It asks for your ElevenLabs API key and a Voice ID, then records the lesson lines into `public/audio/` (with word timings for the captions), stores the key as a Worker secret, and redeploys. After that:

- **Lessons** play the recorded files. They are paid for once and reused for every learner.
- **Ask Mira answers** are spoken live through `/api/speak`, up to `VOICE_DAILY_CAP` per learner per day (15 by default). Past the cap, the browser's voice takes over.
- **Mira's mouth** follows the loudness of the audio.

Change a lesson line in `src/shared/course.ts` and run `npm run voice` again: only changed lines are re-recorded.

## Costs and limits

- Each learner gets `AI_DAILY_CAP` AI answers a day (40 by default), shared by the playground and Ask Mira.
- Prompts are capped at 600 characters; answers at a few hundred tokens.
- Code entry is limited to 10 tries a minute per address.
- Spoken Ask Mira answers cost ElevenLabs characters each; `VOICE_DAILY_CAP` limits them per learner.
- Lessons, tasks and Mira herself run in the browser and cost nothing per learner.

## Not built yet

- Modules 1, 2, 4, 5 and 6 (listed as "Coming soon").
- The company side: buying codes, sponsor dashboard, completion numbers. Codes are made with the script for now.
- Certificate, badges and streaks from the mockup.
- Voice questions to Mira (speaking to her), other languages, and the extra guide characters.
- Automated tests.
