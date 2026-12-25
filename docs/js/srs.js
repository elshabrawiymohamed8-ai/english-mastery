// Spaced repetition, inspired by SM-2. Pure functions.
import { addDays, dstr, clamp } from './util.js';

export const newCard = (id, today = dstr()) => ({ id, ef: 2.5, ivl: 0, reps: 0, lapses: 0, due: today, added: today, last: null, grade: null, fav: false, cols: [], note: '' });

/** Next state of a card after a grade: again, hard, good or easy. */
export function next(card, grade, today = dstr()) {
  const c = { ...card, last: today, grade };
  if (grade === 'again') {
    c.lapses = card.lapses + (card.reps > 0 ? 1 : 0); c.reps = 0; c.ivl = 0; c.ef = clamp(card.ef - 0.2, 1.3, 3); c.due = today;
    return c;
  }
  c.reps = card.reps + 1;
  c.ef = clamp(card.ef + { hard: -0.15, good: 0, easy: 0.1 }[grade], 1.3, 3);
  let ivl;
  if (card.reps === 0) ivl = { hard: 1, good: 1, easy: 4 }[grade];
  else if (card.reps === 1) ivl = { hard: 2, good: 3, easy: 7 }[grade];
  else ivl = { hard: card.ivl * 1.2, good: card.ivl * c.ef, easy: card.ivl * c.ef * 1.3 }[grade];
  // Words that keep being forgotten come back sooner.
  if (card.reps >= 2 && c.lapses >= 3) ivl *= 0.7;
  c.ivl = clamp(Math.round(ivl), 1, 240);
  if (card.reps >= 2 && grade !== 'hard' && c.ivl <= card.ivl && c.lapses < 3) c.ivl = Math.min(240, card.ivl + 1);
  c.due = addDays(today, c.ivl);
  return c;
}
export function status(c) {
  if (!c) return 'new';
  if (c.grade === 'again') return 'forgotten';
  if (c.ivl >= 21) return 'mastered';
  if (c.lapses >= 2 || c.ef < 2.1 || c.grade === 'hard') return 'difficult';
  return 'learning';
}
export const isDue = (c, today = dstr()) => c.due <= today;
export const until = n => n <= 0 ? 'today' : n === 1 ? '1 day' : n < 30 ? `${n} days` : n < 60 ? '1 month' : `${Math.round(n / 30)} months`;
