// Learning logic: progress, review queue, streak, adaptive difficulty, level evidence, recommendations.
import { S, get, set, put, setting } from './db.js';
import { C, day, lesson, word, LEVELS, STAGES, WEEKS, weekDays, textLevel, levelOf, LEVEL_POINTS, LEVEL_COUNT } from './content.js';
import { dstr, addDays, daysBetween, weekStart, pct, shuffle, plural } from './util.js';
import { newCard, next, status, isDue } from './srs.js';
import { sentence } from './answers.js';

// ---------- activity ----------
const blankDay = id => ({ id, sec: 0, items: 0, right: 0, rev: 0, neww: 0, pts: 0, sessions: [] });
export const today = () => S.activity.get(dstr()) || blankDay(dstr());
export function log(change) {
  const t = { ...today() };
  t.pts ??= t.neww; // days saved before points existed
  for (const [k, v] of Object.entries(change)) t[k] = k === 'sessions' ? [...t.sessions, v] : t[k] + v;
  return put('activity', t);
}
export const isActive = a => !!a && (a.sessions.length > 0 || a.items + a.rev + a.neww >= 10);
/** Streak of active days. One missed day in any seven is treated as a rest day and doesn't break it. */
export function streak() {
  let d = dstr(), n = 0, sinceRest = 7, best = 0;
  const on = x => isActive(S.activity.get(x));
  if (!on(d)) d = addDays(d, -1);
  for (;;) {
    if (on(d)) { n++; sinceRest++; d = addDays(d, -1); }
    else if (n && sinceRest >= 6 && on(addDays(d, -1))) { sinceRest = 0; d = addDays(d, -1); }
    else break;
  }
  best = Math.max(n, get('bestStreak', 0));
  if (best > get('bestStreak', 0)) set('bestStreak', best);
  return { n, best, total: [...S.activity.values()].filter(isActive).length, todayDone: on(dstr()) };
}
export function week(start = weekStart()) {
  const list = Array.from({ length: 7 }, (_, i) => S.activity.get(addDays(start, i)) || blankDay(addDays(start, i)));
  const sum = k => list.reduce((a, x) => a + x[k], 0);
  return { list, days: list.filter(isActive).length, words: sum('neww'), pts: list.reduce((a, x) => a + (x.pts ?? x.neww), 0), rev: sum('rev'), min: Math.round(sum('sec') / 60), items: sum('items'), right: sum('right') };
}

// ---------- course position ----------
export const dayRec = d => S.days.get(d) || { id: d, done: {} };
export const wordsLeft = d => day(d).words.filter(w => !S.cards.has(w));
/** The core of a day: its ten words, grammar, a short quiz, and one speaking or writing task. */
export function core(d) { const x = dayRec(d).done; return !!(wordsLeft(d).length === 0 && x.gram && x.quiz && (x.speak || x.write)); }
export const PARTS = ['words', 'gram', 'quiz', 'speak', 'write', 'listen', 'read', 'biz'];
export function dayParts(d) { const x = dayRec(d).done; return PARTS.filter(p => p !== 'biz' || day(d).biz).map(p => ({ p, ok: p === 'words' ? wordsLeft(d).length === 0 : !!x[p] })); }
export function mark(d, part, info = 1) {
  const r = dayRec(d);
  return put('days', { ...r, done: { ...r.done, [part]: r.done[part] && info === 1 ? r.done[part] : info }, date: dstr() });
}
export function currentDay() { for (let d = setting('startDay'); d <= 180; d++) if (!core(d)) return d; return 180; }
export const courseDone = () => { for (let d = setting('startDay'); d <= 180; d++) if (!core(d)) return false; return true; };
export const daysDone = () => C.days.filter(x => S.days.has(x.d) && core(x.d)).length;
export const stageOf = d => STAGES.find(s => d >= s.from && d <= s.to);

// ---------- points ----------
// One course word is one point. It is earned the first time the word is remembered, and it is never taken away.
export const hasPoint = c => !!c && !!(c.pt || c.reps > 0);
/** Points left to C1, and the place inside the current level. Lessons skipped by the placement test don't count as left. */
export function points() {
  const from = setting('startDay'); let left = 0;
  for (const w of C.words) if (w.d >= from && !hasPoint(S.cards.get(w.id))) left++;
  const at = C.words.length - left, lv = Math.min(LEVEL_COUNT, Math.floor(at / LEVEL_POINTS) + 1), into = at - (lv - 1) * LEVEL_POINTS;
  return { left, at, lv, into, next: LEVEL_POINTS - into, total: C.words.length };
}
export function earn(id, card = S.cards.get(id)) {
  if (!card) return;
  const w = C.byId.get(id), fresh = w && !hasPoint(S.cards.get(id)); if (!fresh && card === S.cards.get(id)) return;
  put('cards', { ...card, pt: true });
  if (!fresh) return;
  log({ pts: 1 });
  if (w.d >= setting('startDay')) dispatchEvent(new CustomEvent('point', { detail: points() }));
}
/** Words learned before points existed keep their full value. Runs once, and after restoring an old backup. */
export async function startPoints() {
  if (get('points')) return;
  for (const c of S.cards.values()) if (!c.pt) await put('cards', { ...c, pt: true });
  await set('points', 1);
}

// ---------- words ----------
export function learn(id, known) {
  if (S.cards.has(id)) return;
  const c = newCard(id);
  // A word the student already knows is checked once in three weeks instead of being taught.
  log({ neww: 1 });
  if (known) earn(id, { ...c, reps: 3, ivl: 21, grade: 'easy', known: true, due: addDays(dstr(), 21) });
  else put('cards', { ...c, grade: null, due: dstr() });
}
export function grade(id, g) { const old = S.cards.get(id), c = next(old, g); if (g === 'again') put('cards', { ...c, pt: hasPoint(old) }); else earn(id, c); log({ rev: 1 }); return S.cards.get(id); }
export const cards = () => [...S.cards.values()].filter(c => word(c.id));
export function due() {
  const t = dstr();
  return cards().filter(c => isDue(c, t)).sort((a, b) => a.due < b.due ? -1 : a.due > b.due ? 1 : a.ef - b.ef).map(c => c.id);
}
export function counts() {
  const n = { new: 0, learning: 0, difficult: 0, forgotten: 0, mastered: 0 };
  for (const c of cards()) n[status(c)]++;
  n.new = C.words.length - C.words.filter(w => S.cards.has(w.id)).length;
  return { ...n, total: S.cards.size, due: due().length };
}

// ---------- adaptive difficulty ----------
/** -1 easier, 0 normal, 1 harder; from the last 40 answers. */
export function challenge() {
  const r = get('recent', ''); if (r.length < 15) return 0;
  const acc = [...r].filter(x => x === '1').length / r.length;
  return acc >= 0.88 ? 1 : acc < 0.6 ? -1 : 0;
}

// ---------- answers and mistakes ----------
export const CATEGORIES = ['Grammar', 'Vocabulary', 'Word choice', 'Sentence structure', 'Spelling', 'Pronunciation', 'Natural expression', 'Business communication', 'Comprehension'];
/** Record one answer: activity, difficulty, grammar statistics and the mistakes list. */
export function answer(item, ok, user, near) {
  log({ items: 1, right: ok ? 1 : 0 });
  set('recent', (get('recent', '') + (ok ? '1' : '0')).slice(-40));
  if (item.ref?.k === 'g') {
    const g = S.grammar.get(item.ref.id) || { id: item.ref.id, parts: {}, n: 0, ok: 0, last: '' };
    put('grammar', { ...g, n: g.n + 1, ok: g.ok + (ok ? 1 : 0), last: (g.last + (ok ? '1' : '0')).slice(-12) });
  }
  if (ok && item.ref?.k === 'w') earn(item.ref.id);
  if (item.mistake) return redo(item.mistake, ok);
  if (ok) return;
  if (item.ref?.k === 'w' && S.cards.has(item.ref.id)) { const c = S.cards.get(item.ref.id); put('cards', { ...c, due: dstr(), ef: Math.max(1.3, c.ef - 0.1) }); }
  const right = item.t === 'm' ? item.o[0] : item.a[0];
  const gap = (item.q || '').includes('___');
  const wrongS = !user ? '(no answer)' : item.t === 'm' && !gap ? user : sentence(item, user);
  addMistake({
    wrong: wrongS, right: item.t === 'm' && !gap ? right : sentence(item, right), why: item.why || '', q: (item.from ? item.from + ': ' : '') + (item.q || ''),
    cat: near ? 'Spelling' : item.cat || 'Grammar', item: item.cat === 'Comprehension' ? null : { ...item, mistake: undefined }, ref: item.ref || null
  });
}
export function addMistake(m) {
  const id = (m.cat + '|' + (m.q || '') + '|' + m.right).toLowerCase().slice(0, 300), old = S.mistakes.get(id), t = dstr();
  return put('mistakes', { id, first: t, ...old, ...m, id, first: old?.first || t, last: t, n: (old?.n || 0) + 1, ok: 0, status: 'open', due: addDays(t, 1) });
}
/** A mistake counts as fixed after three correct answers on different days (after 1, 3 and 7 days). */
function redo(id, ok) {
  const m = S.mistakes.get(id); if (!m) return;
  const t = dstr();
  if (!ok) return put('mistakes', { ...m, n: m.n + 1, last: t, ok: 0, status: 'open', due: addDays(t, 1) });
  if (m.okDate === t && m.ok) return;
  const k = m.ok + 1;
  return put('mistakes', { ...m, ok: k, okDate: t, status: k >= 3 ? 'fixed' : 'improving', due: addDays(t, [1, 3, 7][Math.min(k, 2)]) });
}
export const openMistakes = () => [...S.mistakes.values()].filter(m => m.status !== 'fixed');
export const dueMistakes = () => openMistakes().filter(m => m.due <= dstr() && m.item).sort((a, b) => b.n - a.n);

// ---------- grammar ----------
export function finishGrammar(id, part, ok, n) {
  const g = S.grammar.get(id) || { id, parts: {}, n: 0, ok: 0, last: '' };
  const parts = { ...g.parts, [part]: Math.max(g.parts[part] || 0, pct(ok, n)) }, good = ok / n >= 0.75;
  const ivl = part === 2 || part === 'r' ? (good ? Math.min(90, Math.round((g.ivl || 3) * 2.3)) : 2) : g.ivl;
  return put('grammar', { ...g, parts, ivl, due: ivl ? addDays(dstr(), ivl) : g.due, quiz: part === 2 ? pct(ok, n) : g.quiz });
}
export const grammarDue = () => [...S.grammar.values()].filter(g => g.due && g.due <= dstr()).map(g => g.id);
export const grammarAcc = id => { const g = S.grammar.get(id); return g && g.last.length >= 4 ? [...g.last].filter(x => x === '1').length / g.last.length : null; };
export const weakGrammar = () => [...S.grammar.keys()].filter(id => { const a = grammarAcc(id); return a != null && a < 0.65; }).sort((a, b) => grammarAcc(a) - grammarAcc(b));
export const grammarDone = () => [...S.grammar.values()].filter(g => g.parts[2] != null).length;

// ---------- results and level evidence ----------
export function saveResult(r) { return put('results', { id: `${r.test}-${Date.now()}`, date: dstr(), ...r }); }
export const results = test => [...S.results.values()].filter(r => !test || r.test === test).sort((a, b) => a.id.split('-').pop() - b.id.split('-').pop());
export const SKILLS = ['vocabulary', 'grammar', 'reading', 'listening'];
const NEED = { vocabulary: 4, grammar: 6, reading: 3, listening: 3 };
/** Evidence per skill and level, from tests only. Lessons completed never count. */
export function evidence() {
  const out = {};
  for (const sk of SKILLS) {
    out[sk] = {};
    for (const lv of LEVELS) {
      let ok = 0, n = 0;
      const ev = results().filter(r => r.counts && r.date >= addDays(dstr(), -150)).flatMap(r => r.ev.filter(e => e.sk === sk && e.lv === lv)).reverse();
      for (const e of ev) { if (n >= 40) break; ok += e.ok; n += e.n; }
      out[sk][lv] = { ok, n, enough: n >= NEED[sk], pass: n >= NEED[sk] && ok / n >= 0.7 };
    }
  }
  return out;
}
/** Highest level shown in a skill: every level up to it needs at least 70%. Null when there is no evidence; "A2" when B1 is not met. */
export function skillLevel(ev) {
  let got = null;
  for (const lv of LEVELS) { const e = ev[lv]; if (!e.enough) { if (lv === 'B1') continue; break; } if (e.pass) got = lv; else return got || 'A2'; }
  return got;
}
export function estimate() {
  const ev = evidence(), per = Object.fromEntries(SKILLS.map(s => [s, skillLevel(ev[s])]));
  const order = ['A2', ...LEVELS], known = Object.values(per).filter(Boolean);
  const lowest = known.length === 4 ? order[Math.min(...known.map(x => order.indexOf(x)))] : null;
  const passed = id => results(id).some(r => r.counts && r.score >= 70 && prod(r));
  const prod = r => (r.self?.write ?? 0) >= 60 && (r.self?.speak ?? 0) >= 60;
  // B2 and C1 are only shown as reached when the matching stage test is passed as well.
  let level = lowest || 'B1', wait = null;
  if (level === 'C1' && !passed('m6')) { wait = 'C1'; level = 'B2'; }
  if (level === 'B2' && !passed('m4') && !passed('m6')) { wait = wait || 'B2'; level = 'B1'; }
  const n = SKILLS.reduce((a, s) => a + LEVELS.reduce((b, l) => b + ev[s][l].n, 0), 0);
  return { ev, per, level, lowest, wait, assessed: !!lowest, n, confidence: n < 60 ? 'low' : n < 180 ? 'medium' : 'good' };
}

// ---------- missed days ----------
/** Called once per start. Sets up a lighter three-day plan after a break of three days or more. */
export function checkBreak() {
  const past = [...S.activity.values()].filter(a => isActive(a) && a.id < dstr()).map(a => a.id).sort().pop();
  const r = get('recovery', null);
  if (past && daysBetween(past, dstr()) >= 4 && (!r || r.from < past)) set('recovery', { from: dstr(), gap: daysBetween(past, dstr()) - 1 });
}
export function recovery() {
  const r = get('recovery', null); if (!r) return null;
  const n = [...S.activity.values()].filter(a => a.id >= r.from && a.id < dstr() && isActive(a)).length;
  return n >= 3 || daysBetween(r.from, dstr()) > 10 ? null : { ...r, step: n + 1 };
}
export function reviewCap(mode) {
  const r = recovery(), base = mode === 'quick' ? 12 : 30;
  return r ? Math.max(8, Math.min(base, Math.ceil(due().length / (4 - r.step)))) : base;
}

// ---------- recommendations ----------
export function recommend() {
  const out = [], push = (text, arText, to, label) => out.push({ text, ar: arText, to, label });
  const e = estimate(), c = counts(), d = currentDay(), w = Math.ceil(d / 7);
  if (!results('placement').length) push('Take the placement test, so the app knows your strong and weak skills.', 'ابدأ باختبار تحديد المستوى عشان التطبيق يعرف نقط قوتك وضعفك.', '#/test/placement', 'Placement test');
  if (c.due > 40) push(`${c.due} words are waiting. Clear 30 today before learning new ones.`, 'عندك مراجعات كتير. خلّص ٣٠ النهارده قبل الكلمات الجديدة.', '#/cards/due', 'Review words');
  const weak = weakGrammar()[0];
  if (weak) push(`"${lesson(weak).title}" is at ${Math.round(100 * grammarAcc(weak))}%. Read the second explanation and do the extra practice.`, `درس "${lesson(weak).ar_title}" محتاج شرح تاني وتمارين زيادة.`, `#/grammar/${weak}/extra`, 'Extra practice');
  if (dueMistakes().length >= 3) push(`${dueMistakes().length} of your own mistakes are ready to be corrected.`, 'أخطاءك جاهزة إنك تصلحها.', '#/mistakes/practice', 'Fix mistakes');
  for (const x of C.exams) if (x.day && d > x.day && !results(x.id).length) { push(`You've finished level ${levelOf(x.day)}. Take its test now.`, `خلصت المستوى ${levelOf(x.day)}. خد اختباره دلوقتي.`, `#/test/${x.id}`, 'Take the test'); break; }
  if (w > 1 && !results().some(r => r.week === w - 1)) push(`You finished lessons ${weekDays(w - 1)[0]} to ${weekDays(w - 1).pop()}. Take test ${w - 1} on them.`, `خلصت الدروس من ${weekDays(w - 1)[0]} لـ ${weekDays(w - 1).pop()}. خد اختبار ${w - 1} عليها.`, `#/test/week/${w - 1}`, 'Take the test');
  if (e.assessed) {
    const order = ['A2', ...LEVELS], low = [...SKILLS].sort((a, b) => order.indexOf(e.per[a]) - order.indexOf(e.per[b]))[0], hi = Math.max(...SKILLS.map(s => order.indexOf(e.per[s])));
    if (order.indexOf(e.per[low]) < hi) push(`${low[0].toUpperCase() + low.slice(1)} is your lowest skill at the moment. Add one ${low} lesson this week.`, 'دي أضعف مهارة عندك دلوقتي. زوّد فيها درس الأسبوع ده.', { vocabulary: '#/flashcards', grammar: '#/grammar', reading: '#/reading', listening: '#/listening' }[low], 'Practise ' + low);
  }
  const quiet = daysDone() >= 3 && ![...S.speaking.values()].some(x => x.date >= addDays(dstr(), -7));
  if (quiet) push('No speaking practice in the last seven days. Two minutes a day is enough.', 'بقالك أسبوع متكلمتش إنجليزي. دقيقتين في اليوم كفاية.', '#/speaking', 'Speak now');
  if (challenge() > 0) push('Your last answers were nearly all right, so exercises now ask you to type more and choose less.', 'إجاباتك ممتازة، فالتمارين بقت أصعب شوية.', '#/daily', 'Continue');
  if (challenge() < 0) push('The last exercises were hard. New ones start with easier formats, and a grammar review would help.', 'آخر تمارين كانت صعبة، فهنبدأ بالأسهل.', '#/grammar', 'Review grammar');
  if (!out.length) push(`Continue with lesson ${d}: ${day(d).theme}.`, 'كمّل الدرس اللي عليك.', '#/daily', 'Next lesson');
  return out;
}
/** One personal recommendation per calendar week, kept so that it can be read again. */
export function weekly() {
  const id = weekStart(), all = get('weekly', {});
  if (all[id]) return all[id];
  const lastW = week(addDays(id, -7)); if (!lastW.days) return null;
  const v = { id, days: lastW.days, words: lastW.words, min: lastW.min, acc: pct(lastW.right, lastW.items), items: lastW.items, tips: recommend().slice(0, 3) };
  set('weekly', { ...all, [id]: v });
  return v;
}

// ---------- milestones ----------
export const BADGES = [
  ['first', 'First session', 'Finish one session', () => [...S.activity.values()].some(a => a.sessions.length)],
  ['s7', 'One steady week', '7 active days in a row', () => streak().best >= 7],
  ['s30', 'One steady month', '30 active days in a row', () => streak().best >= 30],
  ['a100', 'A hundred days', '100 active days in total', () => streak().total >= 100],
  ['w100', '100 words', 'Meet 100 words', () => S.cards.size >= 100],
  ['w500', '500 words', 'Meet 500 words', () => S.cards.size >= 500],
  ['w1000', '1,000 words', 'Meet 1,000 words', () => S.cards.size >= 1000],
  ['m100', '100 mastered', 'Remember 100 words for three weeks or longer', () => cards().filter(c => status(c) === 'mastered' && !c.known).length >= 100],
  ['g20', 'B1 grammar', 'Finish the 20 B1 lessons', () => [...S.grammar.values()].filter(g => g.id <= 20 && g.parts[2] != null).length >= 20],
  ['g40', 'B2 grammar', 'Finish the 20 B2 lessons', () => [...S.grammar.values()].filter(g => g.id > 20 && g.id <= 40 && g.parts[2] != null).length >= 20],
  ['g60', 'C1 grammar', 'Finish the 20 C1 lessons', () => [...S.grammar.values()].filter(g => g.id > 40 && g.parts[2] != null).length >= 20],
  ['sp25', 'Out loud', '25 speaking tasks', () => S.speaking.size >= 25],
  ['wr25', 'In writing', '25 texts written', () => S.writings.size >= 25],
  ['fix20', 'Corrected', 'Fix 20 of your own mistakes', () => [...S.mistakes.values()].filter(m => m.status === 'fixed').length >= 20],
  ['st1', 'Level 4 test passed', '70% in the level 4 test', () => results('m2').some(r => r.score >= 70)],
  ['st2', 'Level 8 test passed', '70% in the level 8 test', () => results('m4').some(r => r.score >= 70)],
  ['st3', 'Level 12 test passed', '70% in the level 12 test', () => results('m6').some(r => r.score >= 70)]];
/** Store the date of newly reached milestones and return the new ones. */
export function awards() {
  const got = get('badges', {}), fresh = BADGES.filter(([id, , , test]) => !got[id] && test());
  if (fresh.length) set('badges', { ...got, ...Object.fromEntries(fresh.map(b => [b[0], dstr()])) });
  return fresh;
}
export function cheer() {
  const s = streak(), a = today();
  const done = ['That was real practice, not just reading.', 'Ten honest minutes beat one perfect plan.', 'You used English today. That is how fluency is built.', 'Good work. The words you found hard will come back at the right time.'];
  if (a.sessions.length) return done[(s.total + a.sessions.length) % done.length];
  if (s.total) return 'Every word you remember brings C1 one point closer.';
  return 'Ten minutes are enough to begin.';
}
export { WEEKS, weekDays, textLevel, shuffle };
