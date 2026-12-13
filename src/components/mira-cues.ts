// What Mira does on each line of each lesson: hold up an object, make a gesture, or simply talk (null).
// The lines are in src/shared/lessons.json; the list for a module has one entry per line, in order.
import type { PropName } from './mira-props';
import type { Reaction } from './mira-scene';

export type Cue = PropName | Reaction | null;
export const CUES: Record<number, Cue[]> = {
  1: ['wave', 'cards', 'calculator', 'envelope', 'phone', 'picture', 'oops', 'magnifier'],
  2: ['nod', null, 'cards', 'magnifier', 'star', 'warning', 'oops', 'envelope'],
  3: ['wave', 'bubble', 'oops', 'envelope', 'nod', 'bulb', 'wink', 'magnifier'],
  4: ['nod', 'bubble', 'globe', 'phone', 'picture', 'shield', 'bulb', 'cards'],
  5: ['shield', 'warning', 'lock', 'phone', 'warning', 'phone', 'picture', 'magnifier'],
  6: ['rocket', 'nod', 'phone', 'lock', 'magnifier', 'envelope', 'bubble', 'star'],
};
/** The line on which each of a lesson's three ideas has been said, so it can light up below her. */
export const IDEA_AT: Record<number, [number, number, number]> = {
  1: [1, 4, 6], 2: [2, 5, 6], 3: [1, 5, 6], 4: [4, 6, 6], 5: [1, 2, 4], 6: [2, 4, 5],
};
