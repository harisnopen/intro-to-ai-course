# Intro to AI

A one-course learning platform: an introduction to AI for people with no technical background, guided by Mira, a 3D character. Companies buy access codes in bulk and gift them to their customers.

The full learner course is built: six modules, each with a lesson from Mira and a hands-on task, plus the prompt playground and a certificate.

| Screen | Path | What it does |
|---|---|---|
| Landing | `/` | Enter an access code; Mira says hello |
| Make it yours | `/welcome` | Name, situation, goal and pace; these pick the learner's examples |
| Home | `/home` | Next step, the six modules, badges, streak, certificate progress |
| Lesson | `/lesson/1` … `/lesson/6` | Mira presents eight lines with captions; Ask Mira answers typed or spoken questions |
| Task | `/task/1` … `/task/6` | AI or not, teach a tiny model, pick the better prompt, pick the right tool, fine or stop and check, final challenge |
| Playground | `/playground` | Build a prompt from ingredients or write your own; a real AI answers |
| Certificate | `/certificate` | Co-branded certificate, printable or saved as PDF |
| Admin | `/admin` | Sponsors, code batches, downloads |
| Sponsor dashboard | `/sponsor/<private link>` | One sponsor's numbers |

Beyond the six modules, learners also get:

- **Greek and English.** Learners switch language on the landing page or the course home. Interface texts are in `src/shared/el.ui.ts`, course texts in `src/shared/el.content.ts`, Mira's Greek lines in `src/shared/lessons.el.json`. The translation is a draft: have a native speaker read it. Pages for companies, sponsors and the admin stay in English.
- **Three short courses** (`/course/work`, `/course/parents`, `/course/business`): three modules each with a lesson, a task and their own certificate. Content is in `src/shared/course.ts` (`COURSES`) and the lesson files.
- **Sponsor sign-in by email** (`/sponsor`): the sponsor enters the address saved for them in `/admin` and receives a one-time link. Needs a Resend account with your own domain: `npm run email`.
- **Mira reacts.** Her eyes change with her mood (listening, thinking, happy, gentle, sleepy), her antenna light changes colour, and she cheers a right answer, shrugs kindly at a wrong one and celebrates with confetti when a module or the certificate is earned. Tap her and she giggles; tap her many times and she dances. On task, playground and certificate pages a small Mira stands in the bottom-left corner and can be hidden. People who ask their device for less motion keep the expressions but get no jumping or confetti. The code is in `src/components/mira-scene.ts` and `src/components/Mira.tsx`.
- **Mira teaches with her hands.** In the six main lessons she holds up a small 3D object for what she is talking about (a calculator, an envelope, a phone, a shield, a rocket and so on) or makes a gesture. What she does on each line is listed in `src/components/mira-cues.ts`; the objects are built in `src/components/mira-props.ts`. Each of a lesson's three ideas lights up once she has said it, and when the lesson ends she points at the next step, which pulses. The short courses have no objects yet.
- **Sponsor branding on Mira:** she wears the sponsor's logo as a round badge. The default sponsor (the one your test codes belong to) is set in `default-sponsor.json`; its logo file is in `public/sponsors/`.
- **Privacy, terms and cookies** (`/legal/privacy`, `/legal/terms`, `/legal/cookies`): draft texts in `src/shared/legal.ts`, English and Greek, describing what the site really stores. They are **not reviewed by a lawyer**; text in [SQUARE BRACKETS] is still to be decided. Set who runs the site with `npm run set -- legalName "..."`, `legalAddress` and `privacyEmail`. Learners can delete everything saved about them from the course menu, and are asked to agree before the first live voice conversation.
- **Code control** (`/admin`, Batches): give a batch a last day on which unused codes can be started, or withdraw its unused codes (and put them back). Codes already in use always keep working. One code stays signed in on at most `MAX_DEVICES` (3) devices.
- **Lost codes:** learners see their code in the course menu and on the welcome page, with copy and email-to-myself. Nobody can look a code up for them, since no names or emails are stored.
- **Sponsor reporting:** the dashboard shows how many learners reached every single step and finished each short course, and offers the numbers as a CSV file.
- **Greek for the company side:** the sales page, sponsor dashboard, report, poster and sign-in follow the language switch. The admin page stays in English.
- **Pass mark:** tasks with right and wrong answers count only when 60% are right (`PASS_SHARE` in `src/shared/course.ts`). Learners can retry without limit; the certificate needs every task passed.
- **Reminders:** "Add a reminder to my calendar" on the course home saves a repeating reminder to the learner's own calendar, matched to the pace they chose. No email or phone number is collected. The site can also be installed on a phone's home screen.
- **Help assistant** (the Help button on every page): a second ElevenLabs agent that answers questions about using the platform, by text or voice. Create it with `npm run support-agent`; what it knows is the text in `scripts/support-agent.mjs`. It is limited to `SUPPORT_DAILY_CAP` (200) conversations a day. Pointline (pointline.ai) can let it point at things on the visitor's page: the steps are printed by that command.
- **Alerts, health and backups:** `npm run alerts` sets a webhook (Slack, Discord, ntfy) that is told when the AI or the voice stops working or the site hits an error, at most once an hour per kind; `/admin` has a test button. A daily job checks the AI and tidies up. `/api/open/health` is for an uptime monitor. `npm run backup` saves the live database to `backups/`. `npm run set -- retentionDays 365` makes the daily job forget learners not seen for that long.
- **Accessibility:** every page passes the automated WCAG 2.2 AA checks of axe-core, has one main landmark, a skip link and visible keyboard focus. Automated checks do not replace testing with a screen reader and real users.
- **Link previews:** links shared in a chat or on LinkedIn show a title and picture (`public/og.png`); certificate links show the course, date and sponsor (`public/og-certificate.png`).
- **Short-course badges:** each short course has three badges in its own colour, shown on its page and its certificate.
- **Example certificate:** before it is earned, the certificate page shows an example with the steps left.
- **Sponsor options** (`/admin`, Edit): choose which short courses a sponsor's learners see, and the sponsor's own colour for buttons and highlights (it must be dark enough for white text).
- **Reminder notifications:** `npm run notifications` switches them on. Learners then see "Remind me on this device" on the course home. One notification a day at most (17:00 UTC), only on days they were not active, never after finishing, and not after three weeks away. On an iPhone they work only once the site is added to the home screen; the calendar reminder works everywhere.
- **Greek admin page:** `/admin` follows the language switch too.
- **Admin dashboard** (`/admin`): four screens. *Overview* has the totals, learners per week, what needs your attention and where learners stop. *Sponsors* has codes, branding and access for each company. *Inbox* has requests from companies (new, replied, became a sponsor) and what learners said. *System health* shows today's use, every check with what it found, the limits in force and recent events.
- **Admin sign-in protection:** five wrong admin passwords from one internet address lock that address out for 15 minutes, even with the right password. You get an alert and a line under Recent events.
- **Fonts:** Inter and Sora are part of the site (from the `@fontsource-variable` packages), so nothing is loaded from Google.
- **Whole-site daily limits:** besides the per-learner limits, the whole site stops at 1,000 AI answers, 500 spoken answers and 100 live conversations per day, so a busy day cannot run up the bill. Learners are told to come back tomorrow and you get an alert. Change them with `npm run set -- siteAiCap 2000` (also `siteVoiceCap`, `siteTalkCap`), then `npm run go-live`.
- **Tests** (`npm test`): quick checks of the course data and of the Greek translation (every text must have one), then tests of the API against a local copy of the site with a throwaway database: sign-in, the device limit, the pass mark, finishing and certificates, deleting data, code control, and what sponsors may see. `npm run go-live` runs them first and deploys nothing if one fails. GitHub runs them on every push.
- **Talk to Mira** (`/talk`): a spoken conversation. Learners chat with her about AI, or she plays a landlord, an interviewer or an unhappy customer and can step out of the role to give a tip. With an ElevenLabs agent (`npm run agent`) it is a live back-and-forth; without one, learners tap to talk (the browser turns speech into text) or type. Live conversations are billed by ElevenLabs per minute: each lasts at most five minutes and each learner may start `TALK_DAILY_CAP` (5) a day.
- **Daily challenge** (`/daily`): one small prompt task a day, which keeps the streak going.
- **Something to keep** (`/keep`): a recipe card, a poem or a personal AI cheat sheet, printable with the sponsor's name on it.
- **Privacy check** (`/privacy`): what is safe to paste into an AI.
- **Certificate sharing**: a public page at `/verify/<certificate number>` and a LinkedIn share button, plus a two-question feedback survey.

For companies:

- **Page for companies** (`/companies`): what the course is, a live Mira demo, pricing, and a request form. Requests appear in the admin area.
- **Welcome message**: set per sponsor in the admin area; Mira shows it and reads it aloud after code entry.
- **Launch kit and impact report**: on each sponsor's dashboard, with a printable poster and a one-page report.

Set the contact address and pricing line shown on `/companies`:

```sh
npm run set -- salesEmail hello@yourcompany.com
npm run set -- priceNote "Your pricing sentence"
npm run go-live
```

All lesson and task wording is draft copy. Mira's lines are in `src/shared/lessons.json`; tasks, role-plays, daily challenges and module titles are in `src/shared/course.ts`.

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
npm run codes -- --sponsor "Demo Sponsor" --count 5   # prints the codes
npm run dev:offline                                # http://localhost:8787, canned AI answers; /admin password is local-admin
```

`npm run dev` does the same with real Workers AI answers; it needs `npx wrangler login` first.
`npm run dev:ui` adds hot reload on port 5173 while `wrangler dev` runs in another terminal.

## Put it online

```sh
npm install
npx wrangler login     # opens your browser; approve access to your Cloudflare account
npm run go-live
```

`go-live` finds or creates the `intro-to-ai` database, applies the schema, makes sure three test codes exist and prints them, builds the app and deploys it. Run it again after any change to redeploy.

Values that belong to your deployment (the database id, Mira's voice id) are kept in `.deploy.json`, which git ignores, so `git pull` never clashes with them.

## The company side

Set a password for the admin area once:

```sh
npm run admin-password
```

Then open `/admin` on your site. There you can:

- add a sponsor (name and an optional `https` logo address),
- create a batch of up to 2,000 codes at a time, which downloads as a CSV to hand over,
- download all of a sponsor's codes, with the date each was used,
- open or copy the sponsor's private dashboard link.

Each sponsor's dashboard (`/sponsor/<private link>`) shows codes issued and used, how far learners get, daily use over 30 days, and their batches. It shows no names or other personal details. Anyone with the link can see it, so share it only with that sponsor.

`npm run codes -- --sponsor "Company name" --count 500 --remote` still creates codes from the command line.

## Mira's voice

Until a voice is connected, Mira speaks with the browser's built-in voice, and stays silent with captions where there is none.

To connect an ElevenLabs voice:

```sh
npm run voice
```

It asks for your ElevenLabs API key and a Voice ID, then records the lesson lines into `public/audio/` (with word timings for the captions), stores the key as a Worker secret, and redeploys. After that:

- **Lessons** (all six modules, about fifty short lines) play the recorded files. They are paid for once and reused for every learner.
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

- Sponsor logins by email link (needs an email-sending service and a domain); sponsors use a private link for now.
- Greek and other languages.
- The extra courses: AI at work, AI for parents, AI for small business.
- Card payments. Companies ask for codes through the request form or by email.
- Automated tests.
