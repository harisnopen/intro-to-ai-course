// Course structure and task content, shared by the app and the Worker.
// Mira's spoken lines live in lessons.json so the recording script can read them too.
// All of this is draft copy: replace it with the real syllabus.
import lessons from './lessons.json';
import lessonsEl from './lessons.el.json';

export type Lang = 'en' | 'el';

export type Step = 'lesson' | 'task' | 'playground';
export type ModuleId = 1 | 2 | 3 | 4 | 5 | 6;

export interface Lesson { title: string; lines: string[]; ideas: string[]; suggested: string[]; summary: string }
type LessonFile = { hello: string; modules: Record<string, Lesson>; courses: Record<string, Record<string, Lesson>> };
const FILES: Record<Lang, LessonFile> = { en: lessons, el: lessonsEl };
export const helloOf = (lang: Lang): string => FILES[lang].hello;
/** A lesson of the main course, or of one of the short extra courses. */
export const lessonOf = (lang: Lang, id: number, course?: CourseId | null): Lesson =>
  (course ? FILES[lang].courses[course]?.[String(id)] : FILES[lang].modules[String(id)]) ?? FILES[lang].modules['3'];

export const MODULES: { id: ModuleId; title: string; meta: string; steps: Step[]; badge: string }[] = [
  { id: 1, title: 'What AI actually is', meta: 'With Mira · Task: AI or not?', steps: ['lesson', 'task'], badge: 'First spark' },
  { id: 2, title: 'How machines learn', meta: 'With Mira · Task: teach a tiny model', steps: ['lesson', 'task'], badge: 'Pattern spotter' },
  { id: 3, title: 'Talking to AI: prompting', meta: 'With Mira · Task and playground', steps: ['lesson', 'task', 'playground'], badge: 'Prompt pro' },
  { id: 4, title: 'AI in everyday life', meta: 'With Mira · Task: pick the right tool', steps: ['lesson', 'task'], badge: 'Everyday helper' },
  { id: 5, title: 'Staying safe and spotting fakes', meta: 'With Mira · Task: fine, or stop and check?', steps: ['lesson', 'task'], badge: 'Sharp eyes' },
  { id: 6, title: 'Your AI future', meta: 'With Mira · Final challenge and certificate', steps: ['lesson', 'task'], badge: 'Future ready' },
];

/** Every step of the course, in order. A learner who has done all of them has finished. */
export const REQUIRED: string[] = MODULES.flatMap((m) => m.steps.map((s) => `m${m.id}.${s}`));
export const pathFor = (item: string) => { const [m, step] = item.split('.'); return step === 'playground' ? '/playground' : `/${step}/${m.slice(1)}`; };
export const nextItem = (done: string[]) => REQUIRED.find((i) => !done.includes(i));
export const moduleDone = (id: number, done: string[]) => MODULES.find((m) => m.id === id)!.steps.every((s) => done.includes(`m${id}.${s}`));
export const STEP_NAMES: Record<Step, string> = { lesson: 'Watch', task: 'Try a task', playground: 'Playground' };

// ---- tasks ----
export interface ChooseRound {
  /** What Mira says. */ ask: string;
  /** Optional thing being judged, shown as a card. */ item?: { kind: string; text: string };
  options: string[];
  good: number;
  why: string;
  /** Optional checklist shown with the feedback. */ signs?: string[];
}
export type TaskDef =
  | { kind: 'choose'; title: string; big?: boolean; goodLabel?: string; badLabel?: string; wrapUp: string; rounds: ChooseRound[] }
  | { kind: 'teach'; title: string }
  | { kind: 'final'; title: string };

const AI_OR_NOT = ['AI', 'Not AI'];
const FINE_OR_CHECK = ['Looks fine', 'Stop and check'];

export const TASKS: Record<number, TaskDef> = {
  1: {
    kind: 'choose', title: 'AI or not?', wrapUp: 'If it learned from examples, it is AI. If it only follows fixed rules, it is not.',
    rounds: [
      { ask: 'A calculator adding up your shopping bill.', options: AI_OR_NOT, good: 1, why: 'It follows fixed rules for arithmetic. Nothing was learned from examples.' },
      { ask: 'Your email moving junk into the spam folder.', options: AI_OR_NOT, good: 0, why: 'The filter learned what junk looks like from millions of emails.' },
      { ask: 'A maps app changing your route because of traffic ahead.', options: AI_OR_NOT, good: 0, why: 'It predicts traffic from patterns in huge amounts of journey data.' },
      { ask: 'A hallway light that switches on at 7 pm every day.', options: AI_OR_NOT, good: 1, why: 'A timer follows one fixed rule. It never learns anything.' },
      { ask: 'A streaming app suggesting what to watch next.', options: AI_OR_NOT, good: 0, why: 'It learns from what you and similar viewers have watched.' },
      { ask: 'Your phone unlocking when it sees your face.', options: AI_OR_NOT, good: 0, why: 'It learned to recognise your face from the examples you gave it.' },
      { ask: 'A microwave counting down two minutes.', options: AI_OR_NOT, good: 1, why: 'A countdown is a fixed rule, even if the machine feels smart.' },
      { ask: 'A chatbot that writes a birthday poem when you ask.', options: AI_OR_NOT, good: 0, why: 'This is generative AI: it creates new text from patterns it learned.' },
    ],
  },
  2: { kind: 'teach', title: 'Teach a tiny model to spot spam' },
  3: {
    kind: 'choose', title: 'Which prompt gets the better answer?', big: true, goodLabel: 'Stronger prompt', badLabel: 'Too vague',
    wrapUp: "Good prompts say who it's for, what you want and how it should look.",
    rounds: [
      { ask: 'You want help with dinner tonight. Which one would you send?', options: ['Give me a recipe', 'Give me a 30-minute vegetarian dinner for two using rice, eggs and spinach'], good: 1, why: 'The second prompt gives time, diet, people and ingredients, so the AI has no need to guess.' },
      { ask: 'You need to email your landlord about a broken heater.', options: ['Write a polite, short email to my landlord: the heater has been broken for 3 days and I need a repair date', 'Write an email about a heater'], good: 0, why: 'The first prompt names the reader, the tone, the facts and what you want to happen.' },
      { ask: 'Your child asks why the sky is blue.', options: ['Explain why the sky is blue', 'Explain why the sky is blue to a 6-year-old in three sentences'], good: 1, why: 'The second prompt sets the audience and the length. Same question, a far more useful answer.' },
    ],
  },
  4: {
    kind: 'choose', title: 'Pick the right tool', wrapUp: 'Match the tool to the job, let AI do the first draft, and keep the decisions for yourself.',
    rounds: [
      { ask: "You are abroad and can't read the restaurant menu.", options: ['A translation app with your camera', 'An image generator', 'A voice assistant timer'], good: 0, why: 'Point the camera at the menu and it is translated on the spot.' },
      { ask: 'You got a four-page letter from your insurer and want the key points.', options: ['An image generator', 'A chat assistant', 'A translation app'], good: 1, why: 'Chat assistants are good at summarising long text. Check the summary against the letter for anything important.' },
      { ask: 'You are cooking with messy hands and need a ten-minute timer.', options: ['A chat assistant on your laptop', 'A voice assistant', 'An image tool'], good: 1, why: 'Voice assistants shine when your hands are busy.' },
      { ask: 'You need a simple picture for a birthday invitation.', options: ['A translation app', 'A voice assistant', 'An image generator'], good: 2, why: 'Describe the picture you want and an image tool will draw it.' },
      { ask: 'You must decide whether to sign a loan contract.', options: ['Let the AI decide for you', 'Ask AI to explain the terms, then decide yourself or ask an expert', 'Sign it without reading'], good: 1, why: 'AI can explain difficult wording. The decision, and the responsibility, stay with you.' },
    ],
  },
  5: {
    kind: 'choose', title: 'Fine, or stop and check?', wrapUp: 'When in doubt: slow down, check the source, and call back on a number you already know.',
    rounds: [
      { ask: 'A voice message arrives from a number you do not have saved.', item: { kind: 'Voice message', text: "Hi, it's me. I dropped my phone, this is a friend's number. I need you to send me some money today, I'll explain later. Please don't call, just send it." }, options: FINE_OR_CHECK, good: 1, why: 'A voice can be copied from a few seconds of video. Urgency, money and secrecy together are the classic scam.', signs: ['Urgency and “please don’t call” are pressure tactics.', 'It comes from a number you do not know.', 'Hang up and call the person on the number you already have.'] },
      { ask: 'You ordered a prescription two days ago.', item: { kind: 'Text message from your saved pharmacy contact', text: 'Your prescription is ready to collect. We are open until 6 pm today.' }, options: FINE_OR_CHECK, good: 0, why: 'It comes from a contact you saved, asks for nothing, and matches what you expected.', signs: ['No link, no request for money, no pressure.', 'It matches something you were waiting for.'] },
      { ask: 'An email lands in your inbox.', item: { kind: 'Email', text: 'Your account will be closed in 24 hours. Confirm your password now using the link below to keep access.' }, options: FINE_OR_CHECK, good: 1, why: 'Real companies do not ask for your password by email, and the deadline is there to rush you.', signs: ['A deadline designed to make you act fast.', 'A link asking for your password.', 'Open the company’s website yourself instead of using the link.'] },
      { ask: 'A photo is going round your neighbourhood group.', item: { kind: 'Photo with a caption', text: '“Look what happened in our street last night!” No name, no source, shared by someone you do not know.' }, options: FINE_OR_CHECK, good: 1, why: 'Pictures can be generated or taken from somewhere else. Check before you pass it on.', signs: ['Who posted it first, and do you know them?', 'Is any trusted source reporting the same thing?', 'Look closely at hands, text on signs and odd details.'] },
      { ask: 'You are expecting a parcel this week.', item: { kind: 'Text message', text: 'Your parcel will arrive tomorrow between 9 and 12. Tracking number ends 4471.' }, options: FINE_OR_CHECK, good: 0, why: 'It asks for nothing and fits what you ordered. If it had asked for a payment or sent a link to “reschedule”, that would be different.', signs: ['No payment request and no link.', 'It matches an order you really made.'] },
      { ask: 'You asked a chatbot how much of a medicine to take.', item: { kind: 'AI answer', text: 'It replies instantly with an exact dose and sounds completely certain.' }, options: FINE_OR_CHECK, good: 1, why: 'AI can be wrong and still sound sure. For health, money and legal matters, confirm with the leaflet or a professional.', signs: ['Sounding confident is not the same as being right.', 'Check the package leaflet or ask a pharmacist.'] },
    ],
  },
  6: { kind: 'final', title: 'Your final challenge' },
};

// ---- "Teach a tiny model" data ----
export const TEACH = {
  train: ['You won a free prize! Click now', 'Are we still on for lunch tomorrow?', 'Claim your free gift card today', 'Your parcel arrives tomorrow morning', 'Urgent: click to win money now', 'Can you send me the meeting notes?'],
  test: ['Free money! Click here', 'Lunch meeting tomorrow?', 'Your account is locked, verify password'],
};

/** "Make it yours" choices. The world picks the learner's examples and first challenge. */
export const WORLDS = {
  office: { label: 'I work in an office', about: 'emails, meetings and reports', base: 'Summarise a long email thread', parts: ['for my manager who has two minutes', 'covering decisions, open questions and deadlines', 'as three bullet points', 'in a neutral, professional tone'], final: 'a difficult email you need to write this week' },
  business: { label: 'I run a small business', about: 'customers, pricing and social posts', base: 'Write a reply to a customer complaint', parts: ['for a regular customer who got a late delivery', 'offering a refund of the delivery fee', 'as a short email with a clear subject line', 'warm and apologetic, not defensive'], final: 'a post or offer for your customers' },
  student: { label: 'I am studying', about: 'studying, essays and revision', base: 'Make quiz questions from my notes', parts: ['for a first-year biology student', 'about how cells make energy', 'as ten questions with answers at the end', 'clear and encouraging'], final: 'a topic you need to revise' },
  parent: { label: 'I look after a family', about: 'meals, school and family plans', base: 'Plan a week of dinners', parts: ['for two adults and two picky children', 'each under 30 minutes and on a small budget', 'as a table with a shopping list', 'simple and practical'], final: 'something you need to organise for your family' },
  retired: { label: 'I am retired', about: 'hobbies, travel and staying in touch', base: 'Plan a three-day trip', parts: ['for two people in their seventies', 'by train, with little walking and one museum a day', 'as a day-by-day plan', 'relaxed and friendly'], final: 'a trip, a hobby project or a letter you have been putting off' },
  seeking: { label: 'I am looking for work', about: 'CVs, cover letters and interviews', base: 'Rewrite my CV summary', parts: ['for a customer service role at a bank', 'highlighting five years in retail and two languages', 'as four short lines', 'confident but not boastful'], final: 'a job you want to apply for' },
} as const;
export type WorldId = keyof typeof WORLDS;

export const PART_LABELS = ['Who it is for', 'Useful details', 'How it should look', 'The tone'];
export const STRENGTH = ['Very vague', 'Getting there', 'Clear', 'Strong', 'Excellent'];
export const TIPS = [
  'Send it as it is first. A bare request gets a bare answer, and that is worth seeing once.',
  'Better. The AI now knows something real. What else would a friend need to know to help you?',
  'Good detail. Try telling it how the answer should look.',
  'Nearly there. One more ingredient and the answer will feel written for you.',
  'That is a prompt a professional would write. Notice how specific the answer becomes.',
];

export const GOALS = {
  time: { label: 'Save time', focus: 'Extra attention on Module 4: AI in everyday life' },
  safe: { label: 'Stay safe online', focus: 'Extra attention on Module 5: staying safe and spotting fakes' },
  family: { label: 'Help my family', focus: 'Examples you can use at home' },
  career: { label: 'Grow my career', focus: 'A final challenge built around your work' },
} as const;
export type GoalId = keyof typeof GOALS;

export const PACES = {
  daily5: { label: '5 minutes a day', plan: 'One short lesson a day' },
  daily15: { label: '15 minutes a day', plan: 'One full module per sitting' },
  weekend: { label: 'Weekends only', plan: 'A longer session each weekend' },
} as const;
export type PaceId = keyof typeof PACES;

export interface Prefs { world?: WorldId; goal?: GoalId; pace?: PaceId }

export interface Me {
  /** The learner's own access code, shown so they can save it. */
  code: string;
  name: string | null;
  prefs: Prefs;
  /** `courses`: the short courses this sponsor offers. `color`: their own accent colour, or null. */
  sponsor: { name: string; logoUrl: string | null; welcome: string | null; courses: CourseId[]; color: string | null };
  done: string[];
  aiLeftToday: number;
  /** Days in a row with some activity, counting today or yesterday. */
  streak: number;
  /** Date (YYYY-MM-DD) the last required step was finished, once the whole course is done. */
  finishedOn: string | null;
  /** Short reference printed on the certificate. */
  certificateId: string;
  /** Whether the end-of-course survey has been answered. */
  feedbackGiven: boolean;
  /** The short extra courses: the date each was finished, or null. */
  courses: Record<CourseId, string | null>;
}

export const MAX_PROMPT_CHARS = 600;

// ---- extras outside the six modules ----
/** Progress ids that are not part of the certificate: bonus activities and daily challenges. */
export const EXTRA_ITEM = /^(bonus\.(privacy|roleplay|keep)|daily\.\d{4}-\d{2}-\d{2}|(work|parents|business)\.[1-3]\.(lesson|task))$/;

export const PRIVACY_TASK: Extract<TaskDef, { kind: 'choose' }> = {
  kind: 'choose', title: 'Safe to paste, or keep it out?', wrapUp: 'If it could unlock an account, identify someone, or embarrass a person, keep it out or remove the details first.',
  rounds: [
    { ask: 'You want ideas for tonight, so you paste this in.', item: { kind: 'A recipe', text: 'Your grandmother’s lentil soup recipe, to ask for a quicker version.' }, options: ['Safe to paste', 'Keep it out'], good: 0, why: 'Nothing private here. Recipes, general questions and your own drafts are fine.' },
    { ask: 'You want help understanding your spending.', item: { kind: 'A bank statement', text: 'A full statement with your name, account number and every payment.' }, options: ['Safe to paste', 'Keep it out'], good: 1, why: 'Account numbers and a full payment history are exactly what a fraudster wants. Type the totals yourself instead.' },
    { ask: 'You want a letter explained in plain words.', item: { kind: 'A medical letter', text: 'A hospital letter with your name, date of birth, patient number and diagnosis.' }, options: ['Safe to paste', 'Keep it out'], good: 1, why: 'Health details are very private. Remove your name and numbers first, or ask about the medical terms without the letter.' },
    { ask: 'You are stuck on a tricky message.', item: { kind: 'A draft email', text: 'Your own draft asking a neighbour to keep the noise down, with no names in it.' }, options: ['Safe to paste', 'Keep it out'], good: 0, why: 'It is your own writing and names nobody. Asking for a kinder wording is a great use of AI.' },
    { ask: 'A site keeps rejecting your login.', item: { kind: 'A password', text: 'You think about pasting your password to ask if it is strong enough.' }, options: ['Safe to paste', 'Keep it out'], good: 1, why: 'Never share a password with anyone or anything. Ask what makes a password strong instead.' },
    { ask: 'You want advice about a colleague.', item: { kind: 'Someone else’s details', text: 'A message that includes a colleague’s full name, phone number and a private problem they told you about.' }, options: ['Safe to paste', 'Keep it out'], good: 1, why: 'It is not yours to share. Describe the situation without names or details that identify the person.' },
  ],
};

export const ROLEPLAYS = {
  landlord: { label: 'A landlord', you: 'a tenant', plays: 'Mira plays a landlord', youAre: 'You are a tenant', as: 'Mira as a landlord', scene: 'Your heating has been broken for three days and you need a repair date.', opening: 'Hello, this is your landlord speaking. You wanted to talk about the flat?', persona: 'You are a busy but reasonable landlord. The tenant’s heating is broken. You are a little defensive at first, ask for details, and agree to a repair date if the tenant is clear and polite.' },
  interviewer: { label: 'A job interviewer', you: 'the candidate', plays: 'Mira plays a job interviewer', youAre: 'You are the candidate', as: 'Mira as a job interviewer', scene: 'You are interviewing for a customer service job at a bank.', opening: 'Thanks for coming in. To start, could you tell me a little about yourself?', persona: 'You are a friendly, professional interviewer hiring for a customer service role at a bank. Ask one question at a time about experience, handling difficult customers and motivation. Give brief, natural reactions.' },
  customer: { label: 'An unhappy customer', you: 'the shop owner', plays: 'Mira plays an unhappy customer', youAre: 'You are the shop owner', as: 'Mira as an unhappy customer', scene: 'A customer’s order arrived a week late and they want to complain.', opening: 'I ordered a birthday present from your shop and it arrived a week late. I am really not happy.', persona: 'You are an annoyed customer whose order arrived a week late. You calm down if the shop owner apologises sincerely and offers something concrete, and you stay annoyed if they make excuses.' },
} as const;
export type RoleplayId = keyof typeof ROLEPLAYS;

/** One small prompt task per day; the list repeats. */
export const DAILY = [
  'Ask for three ideas for a healthy lunch you can make in ten minutes.',
  'Ask the AI to explain something you heard in the news this week, in simple words.',
  'Ask for a polite way to say no to an invitation.',
  'Ask for a five-minute stretch routine you can do at your desk.',
  'Ask the AI to turn a to-do list in your head into an ordered plan for tomorrow.',
  'Ask for three questions to ask at your next doctor’s appointment about staying healthy.',
  'Ask for a short, friendly birthday message for someone you know.',
  'Ask the AI to compare two things you are choosing between, as a small table.',
  'Ask for a simple explanation of a word you have never fully understood.',
  'Ask for a packing list for a weekend away.',
  'Ask the AI to make a boring message you need to send sound warmer.',
  'Ask for a three-step plan to learn something new this month.',
  'Ask for ideas to save a little money on your weekly shopping.',
  'Ask the AI to check a message you wrote for tone, without pasting anything private.',
];
export const dailyFor = (isoDate: string) => DAILY[Math.floor(Date.parse(isoDate + 'T00:00:00Z') / 86400000) % DAILY.length];

export const KEEPSAKES = {
  recipe: { label: 'A recipe card', ask: 'Which dish, and for how many people?', placeholder: 'A quick vegetable curry for four', build: (t: string) => `Write a recipe card for: ${t}. Give a title on the first line, then "Ingredients" as a short list, then "Steps" as numbered short steps, then one tip. Keep it under 160 words. Plain text only.` },
  poem: { label: 'A short poem', ask: 'Who or what is it for?', placeholder: 'My sister Eleni, who loves the sea, for her birthday', build: (t: string) => `Write a warm poem of eight short lines for: ${t}. Give it a title on the first line. Plain text only.` },
  sheet: { label: 'My AI cheat sheet', ask: 'What do you most want to use AI for?', placeholder: 'Writing emails at work and planning family meals', build: (t: string) => `Write a personal one-page AI cheat sheet for someone who wants to use AI for: ${t}. Give a title on the first line, then five short tips, each with one example prompt they could copy. Keep it under 170 words. Plain text only.` },
} as const;
export type KeepsakeId = keyof typeof KEEPSAKES;

// ---- short extra courses: three modules each, a lesson and a task per module ----
type Choose = Extract<TaskDef, { kind: 'choose' }>;
export interface ExtraCourse { title: string; blurb: string; about: string; modules: { badge: string; task: Choose }[] }

const SEND_OR_FIX = ['Send it', 'Fix it first'];
const TRUST_OR_CHECK = ['Fine to use', 'Check the original first'];
const SHARE_OR_KEEP = ['Fine to share', 'Keep it out'];
const HELPS_OR_DOES = ['Helps learning', 'Does the work'];
const FINE_OR_TALK = ['Fine', 'Time for a talk'];
const AI_OR_HUMAN = ['Good job for AI', 'Keep it human'];

export const COURSES = {
  work: {
    title: 'AI at work', blurb: 'Emails, meetings and summaries, and what never to paste into an AI tool.',
    about: 'Three modules on writing faster, turning meetings into actions, and using AI safely with work information.',
    modules: [
      { badge: 'Fast drafter', task: { kind: 'choose', title: 'Which would you send to the AI?', big: true, goodLabel: 'Stronger prompt', badLabel: 'Too vague', wrapUp: 'Name the reader, give the facts and set the tone. Then edit the draft yourself.', rounds: [
        { ask: 'You need to tell a client their delivery is one week late.', options: ['Write an email about a delay', 'Write a short, apologetic email to a long-term client: their delivery moves from 3 to 10 March because of a supplier problem. Offer a call'], good: 1, why: 'The second prompt gives the reader, the facts, the tone and the next step.' },
        { ask: 'Your own update to the team is far too long.', options: ['Shorten this to five lines for busy colleagues and keep every date and name', 'Make this better'], good: 0, why: '“Better” could mean anything. The first prompt says how long, for whom, and what must survive.' },
        { ask: 'You must say no to a request from another department.', options: ['Say no to this', 'Give me three polite ways to decline this request: one friendly, one neutral, one firm'], good: 1, why: 'Asking for versions lets you choose the tone that fits the relationship.' },
        { ask: 'You are writing a job advert for a new assistant.', options: ['Write a job advert for an office assistant: part-time, 20 hours, must speak English, friendly small team. Under 150 words', 'Write a job advert'], good: 0, why: 'Specific facts and a length limit give you something you can almost post.' },
      ] } },
      { badge: 'Meeting tamer', task: { kind: 'choose', title: 'Fine to use, or check first?', wrapUp: 'Summaries are for finding your way. Numbers, dates and promises get checked against the original.', rounds: [
        { ask: 'An AI summary of your own meeting notes lists three next steps you remember agreeing.', options: TRUST_OR_CHECK, good: 0, why: 'You were there and it matches what you remember. A quick read is enough.' },
        { ask: 'A summary of a 40-page contract says “payment within 60 days”. You are about to confirm this to a supplier.', options: TRUST_OR_CHECK, good: 1, why: 'A payment term is exactly the kind of detail a summary can get wrong. Find the clause and read it.' },
        { ask: 'You ask AI for the main themes of a long customer survey to prepare for a brainstorm.', options: TRUST_OR_CHECK, good: 0, why: 'For a first overview, themes are fine. Nothing depends on an exact figure yet.' },
        { ask: 'The summary of a report you did not read says sales grew 18%. You want to put that on a slide for your director.', options: TRUST_OR_CHECK, good: 1, why: 'A number with your name next to it needs the source. Open the report and find the figure.' },
      ] } },
      { badge: 'Safe pair of hands', task: { kind: 'choose', title: 'Fine to share, or keep it out?', wrapUp: 'If you could not email it outside the company, do not paste it into an AI tool.', rounds: [
        { ask: 'You want a clearer wording.', item: { kind: 'Your own draft', text: 'An announcement of the summer party, with the date and the place.' }, options: SHARE_OR_KEEP, good: 0, why: 'Nothing confidential, and it is going to everyone anyway.' },
        { ask: 'You want help replying.', item: { kind: 'A customer email', text: 'A complaint with the customer’s full name, address and order history.' }, options: SHARE_OR_KEEP, good: 1, why: 'Personal data of a customer. Remove the name and details, or describe the complaint in your own words.' },
        { ask: 'You want a formula explained.', item: { kind: 'A spreadsheet', text: 'The salary list of your department.' }, options: SHARE_OR_KEEP, good: 1, why: 'Salaries are confidential. Ask about the formula with made-up numbers instead.' },
        { ask: 'You want ideas for a presentation.', item: { kind: 'A public web page', text: 'The “About us” text from your company’s own website.' }, options: SHARE_OR_KEEP, good: 0, why: 'It is already public. Public information is fine to use.' },
        { ask: 'A system will not let you in.', item: { kind: 'A login', text: 'Your work username and password, to ask what is wrong.' }, options: SHARE_OR_KEEP, good: 1, why: 'A password never goes anywhere except the login screen. Call IT support.' },
      ] } },
    ],
  },
  parents: {
    title: 'AI for parents', blurb: 'What children already use, homework with AI, and family rules that work.',
    about: 'Three modules on the AI children meet every day, how to use it for learning, and how to stay safe as a family.',
    modules: [
      { badge: 'Curious parent', task: { kind: 'choose', title: 'Is AI behind it?', wrapUp: 'If it learns from what your child does and adapts, AI is at work.', rounds: [
        { ask: 'A video app that always has one more clip your child will like.', options: AI_OR_NOT, good: 0, why: 'It learns from every tap and swipe what keeps your child watching.' },
        { ask: 'A bedside alarm clock that rings at 7.', options: AI_OR_NOT, good: 1, why: 'One fixed rule, no learning.' },
        { ask: 'A homework app that reads a photo of a maths problem and explains the steps.', options: AI_OR_NOT, good: 0, why: 'It learned to read handwriting and solve problems from huge numbers of examples.' },
        { ask: 'A photo filter that gives your child cat ears that follow their face.', options: AI_OR_NOT, good: 0, why: 'Finding and following a face is something the app learned from many faces.' },
        { ask: 'A pocket calculator in the school bag.', options: AI_OR_NOT, good: 1, why: 'It follows fixed rules of arithmetic.' },
      ] } },
      { badge: 'Homework coach', task: { kind: 'choose', title: 'Helps learning, or does the work?', wrapUp: 'Explain, quiz and check are fine. Handing in what the AI wrote is not learning.', rounds: [
        { ask: 'Your daughter asks a chatbot to explain photosynthesis “like I am ten”.', options: HELPS_OR_DOES, good: 0, why: 'She is asking to understand. That is a tutor, not a shortcut.' },
        { ask: 'Your son pastes the essay question and hands in what comes out.', options: HELPS_OR_DOES, good: 1, why: 'He practised nothing, and the words are not his.' },
        { ask: 'Before a test, your child asks for ten practice questions on the chapter.', options: HELPS_OR_DOES, good: 0, why: 'Being quizzed is one of the best ways to remember.' },
        { ask: 'Your child writes a story, then asks AI to point out spelling mistakes without fixing them.', options: HELPS_OR_DOES, good: 0, why: 'The work is theirs, and they still have to correct it themselves.' },
        { ask: 'Your child asks AI for the answers to the maths worksheet and copies them.', options: HELPS_OR_DOES, good: 1, why: 'Asking for a hint on one problem would help. Copying answers does not.' },
      ] } },
      { badge: 'Family guide', task: { kind: 'choose', title: 'Fine, or time for a talk?', wrapUp: 'No personal details, question what is real, and come to you when something feels wrong.', rounds: [
        { ask: 'Your child asks a chatbot for ideas for a birthday party game.', options: FINE_OR_TALK, good: 0, why: 'A harmless, creative question with nothing private in it.' },
        { ask: 'Your child tells a chatbot their full name, school and what time they walk home.', options: FINE_OR_TALK, good: 1, why: 'Those details should never be typed into a chatbot. Explain why, calmly.' },
        { ask: 'A shocking video of a celebrity is going round the class chat and your child believes it.', options: FINE_OR_TALK, good: 1, why: 'A good moment to ask together: who made this, and how do we know it is real?' },
        { ask: 'Your teenager says a chatbot “understands me better than anyone”.', options: FINE_OR_TALK, good: 1, why: 'A chatbot is not a friend. Listen first, and stay interested in what they talk about.' },
        { ask: 'Your child uses AI to turn a holiday photo of the dog into a cartoon.', options: FINE_OR_TALK, good: 0, why: 'Playful and harmless. Photos of other people are a different matter.' },
      ] } },
    ],
  },
  business: {
    title: 'AI for small business', blurb: 'Marketing, customer replies and paperwork, with you in charge.',
    about: 'Three modules on posts and descriptions, answering customers, and the admin jobs AI can and cannot take off your hands.',
    modules: [
      { badge: 'Sharp marketer', task: { kind: 'choose', title: 'Which prompt sells more?', big: true, goodLabel: 'Stronger prompt', badLabel: 'Too vague', wrapUp: 'Say what you sell, who buys it, what makes you different and where the text will appear.', rounds: [
        { ask: 'You run a bakery and want a post for Saturday.', options: ['Write a post for my bakery', 'Write a short Instagram post for a family bakery: fresh cinnamon buns every Saturday from 8, they sell out by noon. Warm and a little funny'], good: 1, why: 'Product, time, urgency, tone and platform. The AI has everything it needs.' },
        { ask: 'You need a description for a handmade leather wallet.', options: ['Describe a handmade wallet for my online shop: vegetable-tanned leather, six card slots, made in our workshop, for people who buy things to last. 60 words', 'Describe a wallet'], good: 0, why: 'Real details and a clear buyer turn a generic text into yours.' },
        { ask: 'You want to announce a 10% offer to regular customers.', options: ['Write an offer email', 'Write three subject lines and a five-line email for regular customers of a hair salon: 10% off colour treatments in November, book by phone or online'], good: 1, why: 'Asking for options, with the exact offer and how to book, gives you something to choose from.' },
      ] } },
      { badge: 'Customer whisperer', task: { kind: 'choose', title: 'Send it, or fix it first?', wrapUp: 'Check facts, promises and tone on every draft. Then send it under your own name.', rounds: [
        { ask: 'A customer complains about a late order. The AI draft reads:', item: { kind: 'AI draft', text: 'We are sorry your order arrived late. That is not the service we want to give. We have refunded your delivery fee and your next order ships free.' }, options: SEND_OR_FIX, good: 1, why: 'It promises a refund and free shipping. Only send that if you have really decided to give both.' },
        { ask: 'A customer left a five-star review about your friendly staff. The AI draft reads:', item: { kind: 'AI draft', text: 'Thank you so much! We will pass your kind words on to the team. See you again soon.' }, options: SEND_OR_FIX, good: 0, why: 'Short, warm and true. Nothing to check.' },
        { ask: 'Someone asks about your opening hours on Sunday. The AI draft reads:', item: { kind: 'AI draft', text: 'We are open every Sunday from 10 to 4.' }, options: SEND_OR_FIX, good: 1, why: 'Where did it get the hours? AI may invent facts. Check against your real opening times.' },
        { ask: 'A customer wrote an angry one-star review. The AI draft reads:', item: { kind: 'AI draft', text: 'We are sorry you had a bad experience. We would like to put it right. Please call us or write to us so we can look into it.' }, options: SEND_OR_FIX, good: 0, why: 'Polite, no excuses, and it moves the conversation out of public view.' },
      ] } },
      { badge: 'Boss of the bots', task: { kind: 'choose', title: 'Good job for AI, or keep it human?', wrapUp: 'AI explains, drafts and organises. Decisions about money, law and people stay with you and your advisers.', rounds: [
        { ask: 'Turning your handwritten price list into a tidy table.', options: AI_OR_HUMAN, good: 0, why: 'A perfect small job. Check the prices afterwards.' },
        { ask: 'Filing your annual tax return.', options: AI_OR_HUMAN, good: 1, why: 'AI can explain a term, but the return belongs with you and your accountant.' },
        { ask: 'Drafting a polite reminder for an unpaid invoice.', options: AI_OR_HUMAN, good: 0, why: 'A routine text. Add the invoice number and amount yourself.' },
        { ask: 'Deciding which of two job applicants to hire.', options: AI_OR_HUMAN, good: 1, why: 'A decision about a person is yours. AI can help you prepare interview questions.' },
        { ask: 'Explaining a clause in a rental contract in plain words.', options: AI_OR_HUMAN, good: 0, why: 'A good use, as long as a professional checks anything you are about to sign.' },
        { ask: 'Uploading your full customer list to ask for marketing ideas.', options: AI_OR_HUMAN, good: 1, why: 'Customer data stays out. Describe your typical customer instead.' },
      ] } },
    ],
  },
} satisfies Record<string, ExtraCourse>;
export type CourseId = keyof typeof COURSES;
export const COURSE_IDS = Object.keys(COURSES) as CourseId[];
/** Every step of an extra course, in order. */
export const courseItems = (id: CourseId): string[] => COURSES[id].modules.flatMap((_, i) => [`${id}.${i + 1}.lesson`, `${id}.${i + 1}.task`]);
export const coursePath = (item: string) => { const [c, n, step] = item.split('.'); return `/course/${c}/${step}/${n}`; };
export const isCourse = (x: string | undefined): x is CourseId => Boolean(x) && x! in COURSES;

// ---- pass mark: a task with right and wrong answers only counts once enough of them are right ----
/** Share of answers that must be right. Learners can retry as often as they like. */
export const PASS_SHARE = 0.6;
export const passMark = (rounds: number) => Math.ceil(rounds * PASS_SHARE);
/** Progress item -> the lowest score that counts as done. Tasks without right and wrong answers are not listed. */
export const PASS: Record<string, number> = Object.fromEntries([
  ...Object.entries(TASKS).flatMap(([m, task]) => (task.kind === 'choose' ? [[`m${m}.task`, passMark(task.rounds.length)]] : [])),
  ...COURSE_IDS.flatMap((id) => COURSES[id].modules.map((mod, i) => [`${id}.${i + 1}.task`, passMark(mod.task.rounds.length)])),
]);
