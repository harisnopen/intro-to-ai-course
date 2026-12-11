// Course content shared by the app and the Worker. Draft copy: replace with the real syllabus.

export type ModuleStatus = 'done' | 'current' | 'upcoming';

export const MODULES = [
  { id: 1, title: 'What AI actually is', meta: 'With Mira · Task: AI or not?', live: false },
  { id: 2, title: 'How machines learn', meta: 'With Mira · Task: teach a tiny model', live: false },
  { id: 3, title: 'Talking to AI: prompting', meta: 'With Mira · Task and playground', live: true },
  { id: 4, title: 'AI in everyday life', meta: 'With Mira · Task: pick the right tool', live: false },
  { id: 5, title: 'Staying safe and spotting fakes', meta: 'With Mira · Task: real or generated?', live: false },
  { id: 6, title: 'Your AI future', meta: 'With Mira · Final challenge and certificate', live: false },
] as const;

/** The three steps of a module, in order. Progress items are stored as `m<id>.<step>`. */
export const STEPS = ['lesson', 'task', 'playground'] as const;
export type Step = (typeof STEPS)[number];

export const LESSON_3 = {
  id: 'm3',
  title: 'Talking to AI: your first real prompt',
  // Each line is one caption and one audio file (public/audio/m3-<n>.mp3 once generated).
  lines: [
    "Hi, I'm Mira. Today you'll ask an AI for something yourself.",
    "What you type or say to an AI is called a prompt. It is simply your request.",
    "Watch this. If I ask, write a message, the AI has to guess almost everything.",
    "Now I ask, write a friendly message inviting my neighbours to a street party on Saturday.",
    "Same AI, two requests. The second one tells it who, what and when.",
    "That is the whole trick. Detail in, detail out.",
    "And if the answer misses, nothing breaks. You just ask again with a little more detail.",
    "Ready to try? Let's see if you can spot the stronger prompt.",
  ],
  ideas: ['A prompt is just your request', 'Detail in, detail out', 'You can always ask again'],
  suggested: ['What exactly is a prompt?', 'Does the AI understand me like a person does?', 'What if my prompt is bad?'],
  // Given to the model so Ask Mira stays on the lesson.
  summary:
    'Lesson: a prompt is the request a person gives an AI. Vague prompts get vague answers. Adding who it is for, useful details, the format wanted and the tone gets better answers. It is normal to ask again with more detail.',
};

export const TASK_3 = [
  { s: 'You want help with dinner tonight. Which one would you send?', a: 'Give me a recipe', b: 'Give me a 30-minute vegetarian dinner for two using rice, eggs and spinach', good: 1, why: 'Prompt B gives time, diet, people and ingredients, so the AI has no need to guess.' },
  { s: 'You need to email your landlord about a broken heater.', a: 'Write a polite, short email to my landlord: the heater has been broken for 3 days and I need a repair date', b: 'Write an email about a heater', good: 0, why: 'Prompt A names the reader, the tone, the facts and what you want to happen.' },
  { s: 'Your child asks why the sky is blue.', a: 'Explain why the sky is blue', b: 'Explain why the sky is blue to a 6-year-old in three sentences', good: 1, why: 'Prompt B sets the audience and the length. Same question, a far more useful answer.' },
];

/** "Make it yours" choices. The world picks the learner's examples and first challenge. */
export const WORLDS = {
  office: { label: 'I work in an office', about: 'emails, meetings and reports', base: 'Summarise a long email thread', parts: ['for my manager who has two minutes', 'covering decisions, open questions and deadlines', 'as three bullet points', 'in a neutral, professional tone'] },
  business: { label: 'I run a small business', about: 'customers, pricing and social posts', base: 'Write a reply to a customer complaint', parts: ['for a regular customer who got a late delivery', 'offering a refund of the delivery fee', 'as a short email with a clear subject line', 'warm and apologetic, not defensive'] },
  student: { label: 'I am studying', about: 'studying, essays and revision', base: 'Make quiz questions from my notes', parts: ['for a first-year biology student', 'about how cells make energy', 'as ten questions with answers at the end', 'clear and encouraging'] },
  parent: { label: 'I look after a family', about: 'meals, school and family plans', base: 'Plan a week of dinners', parts: ['for two adults and two picky children', 'each under 30 minutes and on a small budget', 'as a table with a shopping list', 'simple and practical'] },
  retired: { label: 'I am retired', about: 'hobbies, travel and staying in touch', base: 'Plan a three-day trip', parts: ['for two people in their seventies', 'by train, with little walking and one museum a day', 'as a day-by-day plan', 'relaxed and friendly'] },
  seeking: { label: 'I am looking for work', about: 'CVs, cover letters and interviews', base: 'Rewrite my CV summary', parts: ['for a customer service role at a bank', 'highlighting five years in retail and two languages', 'as four short lines', 'confident but not boastful'] },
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
  time: { label: 'Save time', focus: 'More practice in Module 4: AI in everyday life' },
  safe: { label: 'Stay safe online', focus: 'More practice in Module 5: staying safe and spotting fakes' },
  family: { label: 'Help my family', focus: 'Tips for using AI with children in every module' },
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
  name: string | null;
  prefs: Prefs;
  sponsor: { name: string; logoUrl: string | null };
  done: string[];
  aiLeftToday: number;
}

export const MAX_PROMPT_CHARS = 600;
