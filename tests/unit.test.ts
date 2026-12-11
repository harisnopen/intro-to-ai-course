// Checks that need no running site: course data, translations, and small pieces of logic.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import * as course from '../src/shared/course';
import { EL, tr } from '../src/shared/el';
import { LEGAL } from '../src/shared/legal';
import { screenCode } from '../src/shared/util';
import lessons from '../src/shared/lessons.json';
import lessonsEl from '../src/shared/lessons.el.json';
import { runModel } from '../worker/ai';
import { vapidAuth } from '../worker/push';
import { normaliseCode } from '../worker/index';

const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

/** Every text of the course a learner can see (not the instructions written for the AI). */
function courseTexts() {
  const out = new Set<string>();
  const skipKey = new Set(['persona', 'you', 'build']), skipValue = new Set(['choose', 'teach', 'final', 'lesson', 'task', 'playground']);
  const walk = (v: unknown, key = '') => {
    if (typeof v === 'string') { if (!skipValue.has(v) && !skipKey.has(key)) out.add(v); }
    else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  const { MODULES, STEP_NAMES, TASKS, TEACH, WORLDS, PART_LABELS, STRENGTH, TIPS, GOALS, PACES, PRIVACY_TASK, ROLEPLAYS, DAILY, KEEPSAKES, COURSES } = course;
  walk({ MODULES, STEP_NAMES, TASKS, TEACH, WORLDS, PART_LABELS, STRENGTH, TIPS, GOALS, PACES, PRIVACY_TASK, ROLEPLAYS, DAILY, KEEPSAKES, COURSES });
  return [...out];
}

/** Every text passed to t('...') in the pages. */
function translatedCalls() {
  const found = new Set<string>();
  const scan = (dir: string) => {
    for (const f of readdirSync(dir, { withFileTypes: true })) {
      if (f.isDirectory()) scan(join(dir, f.name));
      else if (/\.tsx?$/.test(f.name)) {
        const src = readFileSync(join(dir, f.name), 'utf8');
        for (const m of src.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)) found.add(m[1].replace(/\\'/g, "'").replace(/\\n/g, '\n'));
        for (const m of src.matchAll(/\bt\(\s*"((?:[^"\\]|\\.)*)"/g)) found.add(m[1].replace(/\\"/g, '"'));
      }
    }
  };
  scan('src/pages'); scan('src/components');
  return [...found];
}

describe('Greek translation', () => {
  it('covers every text of the course', () => {
    expect(courseTexts().filter((s) => EL[s] === undefined)).toEqual([]);
  });
  it('covers every text passed to t() in the pages', () => {
    expect(translatedCalls().filter((s) => EL[s] === undefined)).toEqual([]);
  });
  it('keeps every {placeholder} of the English text', () => {
    expect(Object.entries(EL).filter(([en, el]) => holes(en) !== holes(el)).map(([en]) => en)).toEqual([]);
  });
  it('fills placeholders and falls back to English', () => {
    expect(tr('en', 'Module {n}', { n: 3 })).toBe('Module 3');
    expect(tr('el', 'Module {n}', { n: 3 })).toBe('Ενότητα 3');
    expect(tr('el', 'A text nobody translated')).toBe('A text nobody translated');
  });
});

describe('lessons', () => {
  const shape = (file: typeof lessons) => [
    ...Object.entries(file.modules).map(([k, l]) => [`m${k}`, l.lines.length, l.ideas.length, l.suggested.length]),
    ...Object.entries(file.courses).flatMap(([c, mods]) => Object.entries(mods).map(([k, l]) => [`${c}${k}`, l.lines.length, l.ideas.length, l.suggested.length])),
  ];
  it('have the same lines in English and Greek', () => { expect(shape(lessonsEl)).toEqual(shape(lessons)); });
  it('exist for all six modules and every short course module', () => {
    expect(Object.keys(lessons.modules)).toEqual(['1', '2', '3', '4', '5', '6']);
    for (const id of course.COURSE_IDS) expect(Object.keys((lessons.courses as Record<string, object>)[id])).toHaveLength(course.COURSES[id].modules.length);
  });
  it('have no empty line', () => {
    for (const file of [lessons, lessonsEl]) for (const l of Object.values(file.modules)) for (const line of l.lines) expect(line.trim().length).toBeGreaterThan(10);
  });
});

describe('course data', () => {
  it('has 13 required steps and a path for each', () => {
    expect(course.REQUIRED).toHaveLength(13);
    expect(course.pathFor('m3.playground')).toBe('/playground');
    expect(course.pathFor('m4.task')).toBe('/task/4');
  });
  it('marks a correct answer that exists in every round', () => {
    const tasks = [...Object.values(course.TASKS), course.PRIVACY_TASK, ...course.COURSE_IDS.flatMap((id) => course.COURSES[id].modules.map((m) => m.task))];
    for (const task of tasks) if (task.kind === 'choose') for (const r of task.rounds) { expect(r.good).toBeGreaterThanOrEqual(0); expect(r.good).toBeLessThan(r.options.length); }
  });
  it('sets a pass mark that can be reached for every scored task', () => {
    expect(course.PASS['m1.task']).toBe(5);          // 8 rounds, 60%
    expect(course.PASS['m2.task']).toBeUndefined();  // teaching the model has no wrong answers
    for (const [item, need] of Object.entries(course.PASS)) { expect(need, item).toBeGreaterThan(0); expect(course.EXTRA_ITEM.test(item) || /^m[1-6]\.task$/.test(item), item).toBe(true); }
  });
  it('accepts only known extra steps', () => {
    for (const ok of ['bonus.privacy', 'daily.2026-12-11', 'work.3.task', 'parents.1.lesson']) expect(course.EXTRA_ITEM.test(ok), ok).toBe(true);
    for (const bad of ['work.4.task', 'cooking.1.lesson', 'work.1.playground', 'daily.tomorrow', 'm7.task']) expect(course.EXTRA_ITEM.test(bad), bad).toBe(false);
  });
  it('gives the same daily challenge for the same day', () => { expect(course.dailyFor('2026-12-11')).toBe(course.dailyFor('2026-12-11')); expect(course.DAILY).toContain(course.dailyFor('2027-01-01')); });
});

describe('legal pages', () => {
  it('have the same sections in both languages', () => {
    for (const page of ['privacy', 'terms', 'cookies'] as const) {
      expect(LEGAL.el[page].sections.map((s) => s.p.length)).toEqual(LEGAL.en[page].sections.map((s) => s.p.length));
    }
  });
});

describe('small helpers', () => {
  it('reads access codes however they are typed', () => {
    expect(normaliseCode('sun4 f7k9-2qda')).toBe('SUN4-F7K9-2QDA');
    expect(normaliseCode('SUN4-F7K9-2QDA')).toBe('SUN4-F7K9-2QDA');
    expect(normaliseCode('SUN4-F7K9-2QD')).toBeNull();   // one character short
    expect(normaliseCode('too short')).toBeNull();
  });
  it('finds a six-digit screen-help code and nothing else', () => {
    expect(screenCode('Your code is 482913.')).toBe('482913');
    expect(screenCode('Ο κωδικός είναι 4 8 2 - 9 1 3')).toBe('482913');
    expect(screenCode('You have 40 answers a day on 3 devices')).toBeNull();
    expect(screenCode('Call 2310 555 1234 5')).toBeNull();
  });
});

describe('reminder notifications', () => {
  it('signs a pass that the matching public key accepts', async () => {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const env = { VAPID_PUBLIC: 'public-key', VAPID_PRIVATE: JSON.stringify(await crypto.subtle.exportKey('jwk', pair.privateKey)), VAPID_SUBJECT: 'mailto:someone@example.com' };
    const header = await vapidAuth(env, 'https://push.example.net/send/abc123', 1_800_000_000);
    const [, jwt, k] = header.match(/^vapid t=([\w.-]+), k=(.+)$/)!;
    expect(k).toBe('public-key');
    const [head, body, sig] = jwt.split('.');
    const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    expect(JSON.parse(new TextDecoder().decode(bytes(body)))).toEqual({ aud: 'https://push.example.net', exp: 1_800_000_000 + 43200, sub: 'mailto:someone@example.com' });
    expect(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pair.publicKey, bytes(sig), new TextEncoder().encode(`${head}.${body}`))).toBe(true);
  });
});

describe('AI answers', () => {
  const env = (plan: (() => unknown)[]) => { let i = 0; const used: string[] = []; return { used, env: { AI_MODEL: 'main', AI_FALLBACK_MODEL: 'second', AI: { run: async (model: string) => { used.push(model); return plan[i++](); } } } as never }; };
  const empty = () => ({ choices: [{ message: { content: null }, finish_reason: 'length' }] });
  const fail = () => { throw new Error('model unavailable'); };
  it('uses the first way that returns text', async () => {
    const t = env([() => ({ choices: [{ message: { content: 'hello' } }] })]);
    expect(await runModel(t.env, 's', 'hi', 100)).toBe('hello'); expect(t.used).toEqual(['main']);
  });
  it('drops thinking notes and moves on to the second model when needed', async () => {
    const t = env([empty, fail, () => ({ response: '<think>hmm</think>from the second model' })]);
    expect(await runModel(t.env, 's', 'hi', 100)).toBe('from the second model'); expect(t.used).toEqual(['main', 'main', 'second']);
  });
  it('reports every failed way when nothing answers', async () => {
    await expect(runModel(env([empty, fail, empty]).env, 's', 'hi', 100)).rejects.toThrow(/thinking off.*room to think.*second model/s);
  });
});
