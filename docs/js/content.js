// Loads the packaged course content (plain JSON files, no network service).
import { S } from './db.js';

export const C = { words: [], byId: new Map(), days: [], grammar: [], topics: [], modules: [], exams: [] };
const CHUNKS = ['001-030', '031-060', '061-090', '091-120', '121-150', '151-180'];
const load = async f => { const r = await fetch(`data/${f}.json`); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); };

export async function loadContent() {
  const [words, grammar, biz, exams, ...days] = await Promise.all(
    [load('vocabulary'), load('grammar'), load('business'), load('exams'), ...CHUNKS.map(c => load('days-' + c))]);
  C.words = words; C.grammar = grammar; C.topics = biz.topics; C.modules = biz.modules; C.exams = exams; C.days = days.flat();
  C.byId = new Map(words.map(w => [w.id, w]));
}
export const day = d => C.days[d - 1];
export const lesson = id => C.grammar[id - 1];
export const topic = id => C.topics[id - 1];
export const exam = id => C.exams.find(e => e.id === id);
/** A course word, or one the student added (kept on its card). */
export const word = id => C.byId.get(id) || S.cards.get(id)?.own;
export const LEVELS = ['B1', 'B2', 'C1'];
export const STAGES = [
  { n: 1, from: 1, to: 60, name: 'B1 to B2', ar: 'من B1 لـ B2', lv: 'B2' },
  { n: 2, from: 61, to: 120, name: 'B2 development', ar: 'تقوية B2', lv: 'B2' },
  { n: 3, from: 121, to: 180, name: 'B2 to C1', ar: 'من B2 لـ C1', lv: 'C1' }];
/** Twelve levels of 15 lessons. A lesson teaches ten words, so a level is worth 150 points. */
export const LEVEL_LESSONS = 15, LEVEL_POINTS = 150, LEVEL_COUNT = 12;
export const levelOf = d => Math.ceil(d / LEVEL_LESSONS);
export const levelDays = n => Array.from({ length: LEVEL_LESSONS }, (_, i) => (n - 1) * LEVEL_LESSONS + i + 1);
export const CATS = { business: 'Business', everyday: 'Everyday', communication: 'Communication', technology: 'Technology' };
export const textLevel = d => d <= 40 ? 'B1' : d <= 115 ? 'B2' : 'C1';
export const WEEKS = Math.ceil(180 / 7);
export const weekDays = w => Array.from({ length: 7 }, (_, i) => (w - 1) * 7 + i + 1).filter(d => d <= 180);
