// Home, daily learning, sessions, course plan and single days.
import { h, fill, ar, arx, pct, plural, cap, dstr, toast, theme, niceDate, addDays } from '../util.js';
import { S, get, set, setting, setSetting } from '../db.js';
import { C, day, lesson, topic, word, WEEKS, weekDays, levelOf, levelDays, LEVEL_COUNT, LEVEL_POINTS } from '../content.js';
import * as E from '../engine.js';
import * as P from '../parts.js';
import { grammarItems, dailyQuiz } from '../items.js';
import { icon } from '../icons.js';
import { backupDue } from './settings.js';
import { runTest, weekTest } from './tests.js';

const go = to => { location.hash = to; };
const num = n => n.toLocaleString('en-US');
const CEFR = n => n <= 4 ? 'B1 to B2' : n <= 8 ? 'strong B2' : 'B2 to C1';
/** The twelve levels as bars that fill up point by point. */
export const route = (x = E.points()) => h('div.route', { role: 'img', 'aria-label': `Level ${x.lv} of ${LEVEL_COUNT}, ${x.into} of ${LEVEL_POINTS} points. ${num(x.left)} points left to C1.` },
  Array.from({ length: LEVEL_COUNT }, (_, i) => { const part = Math.max(0, Math.min(1, (x.at - i * LEVEL_POINTS) / LEVEL_POINTS)); return h('div', { class: part === 1 ? 'done' : i + 1 === x.lv ? 'cur' : '' }, h('i', {}, h('b', { style: `height:${100 * part}%` })), h('small', {}, i + 1)); }));
const toNext = x => x.left === 0 ? 'Every point is done. The last step is the level 12 test.' : x.lv === LEVEL_COUNT ? `${plural(x.next, 'point')} to the end of the last level` : `${plural(x.next, 'point')} to level ${x.lv + 1}`;
const PART = { words: ['10 new words', 'كلمات'], gram: ['Grammar', 'قواعد'], quiz: ['Mini quiz', 'اختبار صغير'], speak: ['Speaking', 'كلام'], write: ['Writing', 'كتابة'], listen: ['Listening', 'استماع'], read: ['Reading', 'قراءة'], biz: ['Business English', 'إنجليزي الشغل'] };

export function home() {
  if (!get('welcomed')) return welcome();
  const d = E.currentDay(), x = day(d), pt = E.points(), t = E.today(), w = E.week(), n = E.counts(), e = E.estimate(), rec = E.recommend()[0], r = E.recovery();
  const parts = E.dayParts(d), got = parts.filter(p => p.ok).length;
  const listened = C.days.filter(x => S.days.get(x.d)?.done.listen).length;
  const sk = [['Grammar', E.grammarDone(), 60, '#/grammar', 'lessons'], ['Listening', listened, 180, '#/listening', 'lessons'], ['Speaking', S.speaking.size, 180, '#/speaking', 'tasks'], ['Words mastered', n.mastered, 1800, '#/vocabulary?status=mastered', 'words']];
  const lastWeek = E.results().filter(r => r.week).pop();
  return h('div.home', {},
    h('section.hero', {}, h('p.kicker', {}, `Level ${pt.lv} of ${LEVEL_COUNT} · ${CEFR(pt.lv)}`), h('h1.left', {}, num(pt.left), ' ', h('span', {}, pt.left === 1 ? 'point to C1' : 'points to C1')), h('p', {}, toNext(pt) + '. One word remembered is one point.'), P.bar(100 * pt.into / LEVEL_POINTS, `Level ${pt.lv}`), ar('كل كلمة تحفظها بتنقّص نقطة من الباقي لـ C1.'), route(pt), h('p.lesson', {}, h('b', {}, `Lesson ${d}: `), x.theme),
      h('div.row', {}, P.btn('10 minutes', () => go('#/session/quick'), setting('mode') === 'quick' ? 'primary' : 'ghost'), P.btn('30 to 45 minutes', () => go('#/session/full'), setting('mode') === 'full' ? 'primary' : 'ghost'))),
    r && h('section.notice', {}, h('h3', {}, `Welcome back. Step ${r.step} of 3 of a light restart`), h('p', {}, `You were away for ${plural(r.gap, 'day')}. Nothing was reset. For three days, the review list is split into small parts, so you can start again calmly.`), ar('كل اللي اتعلمته محفوظ. المراجعات متقسمة على ٣ أيام عشان ترجع براحتك.')),
    backupDue() && h('section.notice', {}, h('h3', {}, 'Save a backup'), h('p', {}, 'Your progress is stored only on this device. Export a copy, so a lost phone or cleared browser doesn\'t cost you anything.'), P.btn('Go to backup', () => go('#/settings'), 'ghost small')),
    h('section.level', {}, h('div', {}, h('small', {}, 'Your English now'), h('b', {}, e.assessed ? (e.lowest === 'A2' ? 'B1−' : e.level) : 'B1'), h('small.dim', {}, e.assessed ? (e.lowest === 'A2' ? 'B1 is not secure yet' : `${e.confidence} confidence`) : 'not tested yet')), h('span.arrow', { 'aria-hidden': 'true' }), h('div', {}, h('small', {}, 'Target'), h('b', {}, 'C1'), h('small.dim', {}, 'proven by tests')), h('a.link', { href: '#/progress' }, 'See the evidence')),
    h('dl.stats', {}, [[t.pts ?? t.neww, 'points today', '#/progress'], [pt.into, `of ${LEVEL_POINTS} in level ${pt.lv}`, '#/plan'], [n.due, 'words to review', '#/cards/due'], [`${pct(got, parts.length)}%`, 'of this lesson', '#/daily']].map(([v, l, to]) => h('a', { href: to }, h('dt', {}, l), h('dd', {}, v)))),
    h('section.next', {}, h('p.kicker', {}, 'Recommended next'), h('p', {}, rec.text), ar(rec.ar), P.btn(rec.label, () => go(rec.to), 'ghost')),
    h('section', {}, h('div.head', {}, h('h3', {}, 'This week'), h('span.dim', {}, `${w.pts} of ${setting('weekWords')} points`)),
      h('div.week', {}, w.list.map(a => h('div', { class: (E.isActive(a) ? 'on ' : '') + (a.id === dstr() ? 'now' : '') }, h('i'), h('small', {}, new Date(a.id + 'T12:00').toLocaleDateString('en-GB', { weekday: 'narrow' })))))),
    h('section', {}, h('h3', {}, 'Your skills'), sk.map(([l, a, b, to, u]) => h('a.meter', { href: to }, h('span', {}, l), P.bar(100 * a / b, l), h('span.dim', {}, `${a} / ${b} ${u}`)))),
    lastWeek && h('section', {}, h('div.head', {}, h('h3', {}, 'Your printable report'), h('a.link', { href: '#/report/' + lastWeek.week }, `Open report ${lastWeek.week}`))));
}
function welcome() {
  const start = to => { set('welcomed', dstr()); navigator.storage?.persist?.(); go(to); if (to === '#/') dispatchEvent(new HashChangeEvent('hashchange')); };
  return h('div.home', {}, h('section.hero', {}, h('p.kicker', {}, 'B1 to C1 · 12 levels'), h('h1', {}, 'English for the work you do'), h('p', {}, 'Ten minutes a day are enough to move forward. On good days, take forty.'), ar('عشر دقايق في اليوم كفاية عشان تتقدم. ولو عندك وقت، خليها أربعين.'), route()),
    h('section', {}, h('h3', {}, 'Start with a short test'), h('p', {}, 'About 25 minutes. It shows which skills are at B1, and which ones are already higher or need repair. You can stop and continue later.'), ar('حوالي ٢٥ دقيقة. بيوضح مستواك في كل مهارة. تقدر توقف وتكمل بعدين.'), h('div.row', {}, P.btn('Take the placement test', () => start('#/test/placement'), 'primary'), P.btn('Start with level 1', () => start('#/daily'), 'ghost'))),
    h('section', {}, h('h3', {}, 'Good to know'), h('ul', {}, h('li', {}, 'The course has 1,800 points, and one word is one point. The number goes down each time you remember a new word, and each level is 150 points.'), h('li', {}, 'Everything is stored on this device only. There is no account and no automatic sync between devices.'), h('li', {}, 'Reaching zero points does not prove C1 by itself. The app shows a level only when your test results support it.'), h('li', {}, 'On an iPhone: open this page in Safari, tap Share, then “Add to Home Screen”.')), P.btn('I have a backup file', () => start('#/settings'), 'ghost small')));
}

// ---------- daily ----------
export function daily() {
  const d = E.currentDay(), x = day(d), mode = setting('mode'), root = h('div'), left = E.wordsLeft(d).length, due = E.due().length;
  const seg = h('div.seg', { role: 'group', 'aria-label': 'Session length' }, [['quick', '10 minutes'], ['full', '30 to 45 minutes']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(mode === k), onclick: async () => { await setSetting('mode', k); dispatchEvent(new HashChangeEvent('hashchange')); } }, l)));
  const plan = sessionPlan(mode, d);
  fill(root, h('p.kicker', {}, `Level ${levelOf(d)} · Lesson ${d}`), h('h1', {}, theme(x.theme)), seg,
    mode === 'quick' ? h('p.dim', {}, 'Two short sessions finish one lesson. There is no deadline: go as fast or as slowly as you like.') : h('p.dim', {}, 'One full session finishes a lesson.'),
    mode === 'quick' ? ar('كل جلستين قصيرين = درس كامل. امشي بسرعتك، مفيش ميعاد.') : null,
    h('ol.plan', {}, plan.map(s => h('li', {}, h('span', {}, s.label), h('small', {}, s.min + ' min')))),
    h('div.foot', {}, P.btn('Start', () => go('#/session/' + mode), 'primary wide')),
    h('section', {}, h('h3', {}, 'Everything in this lesson'), partList(d)),
    h('p', {}, h('a.link', { href: '#/plan' }, 'See all 12 levels')),
    due > 0 && !left ? h('p.dim', {}, `${plural(due, 'word')} to review.`) : null);
  return root;
}
const partInfo = (d, p) => { const x = day(d); return { words: x.words.slice(0, 4).map(w => word(w).w).join(', ') + '…', gram: lesson(x.gram[0]).title, quiz: 'Words, sentences and grammar', speak: cap(x.speak.q), write: cap(x.write.q), listen: x.listen.title, read: x.read.title, biz: x.biz && topic(x.biz[0]).title }[p]; };
export const partList = d => h('ul.parts', {}, E.dayParts(d).map(({ p, ok }) => h('li', { class: ok ? 'ok' : '' }, h('a', { href: d % 7 === 0 && (p === 'listen' || p === 'read') ? `#/test/week/${d / 7}` : p === 'biz' ? `#/business/${day(d).biz.join('/')}` : `#/do/${d}/${p}` }, h('b', {}, PART[p][0]), ar(PART[p][1], 'small'), h('span.dim', {}, d % 7 === 0 && (p === 'listen' || p === 'read') ? 'Part of the test' : partInfo(d, p)), h('i', { 'aria-label': ok ? 'done' : 'open' }, ok ? '✓' : '')))));

export function sessionPlan(mode, d) {
  const x = day(d), rec = E.dayRec(d).done, left = E.wordsLeft(d), out = [], due = E.due().length, cap_ = E.reviewCap(mode), week = d % 7 === 0 && !E.results().some(r => r.week === d / 7);
  const one = rec.speak && !rec.write ? 'write' : rec.write && !rec.speak ? 'speak' : null;
  if (mode === 'quick') {
    if (left.length) out.push({ k: 'words', ids: left.slice(0, 5), label: `${Math.min(5, left.length)} new words`, min: 4 });
    if (due || left.length) out.push({ k: 'review', n: cap_, label: 'Review earlier words', min: 3 });
    out.push(!rec.gram ? { k: 'gram', label: `Grammar: ${lesson(x.gram[0]).title}`, min: 2 } : { k: 'quiz', label: 'Sentence building and mini quiz', min: 2 });
    out.push({ k: one || (d % 2 ? 'speak' : 'write'), short: true, label: (one || (d % 2 ? 'speak' : 'write')) === 'speak' ? 'One speaking question' : 'One writing question', min: 1 });
    return out;
  }
  if (left.length) out.push({ k: 'words', ids: left, label: `${left.length} new words`, min: 10 });
  if (!rec.gram) out.push({ k: 'gram', label: `Grammar: ${lesson(x.gram[0]).title}`, min: 10 });
  if (week) out.push({ k: 'week', label: `Test ${d / 7}: words, grammar, reading, listening`, min: 20 });
  else { if (!rec.listen && d % 7) out.push({ k: 'listen', label: `Listening: ${x.listen.title}`, min: 10 }); if (!rec.quiz) out.push({ k: 'quiz', label: 'Mini quiz', min: 2 }); }
  const main = one || (d % 2 ? 'speak' : 'write'); if (!(rec.speak && rec.write)) out.push({ k: main, label: main === 'speak' ? 'Speaking' : 'Writing', min: 10 });
  if (due || left.length) out.push({ k: 'review', n: cap_, label: 'Review words', min: 5 });
  if (!out.length) out.push({ k: 'quiz', label: 'Mini quiz', min: 2 });
  return out;
}
/** The element for one part of a day. Calls onDone when it is finished. */
function partView(d, step, onDone) {
  const x = day(d), k = step.k, fin = info => { E.mark(d, k, info); onDone(); };
  if (k === 'words') { const ids = step.ids || E.wordsLeft(d); return ids.length ? P.learnWords(ids, onDone) : h('div', {}, h('p.kicker', {}, `Lesson ${d}`), h('h2', {}, 'The words of this lesson'), h('ul.phr', {}, x.words.map(id => h('li', {}, P.sayBtn(word(id).w), h('a', { href: '#/word/' + id }, h('b', {}, word(id).w)), arx(word(id).ar)))), h('div.foot', {}, P.btn('Continue', onDone, 'primary'))); }
  if (k === 'review') { const ids = E.due().slice(0, step.n); return ids.length ? P.flashcards(ids, { onDone }) : h('div.result', {}, h('p', {}, 'Nothing is due right now.'), P.btn('Continue', onDone, 'primary')); }
  if (k === 'gram') return P.grammarStep(...x.gram, grammarItems(...x.gram), fin);
  if (k === 'quiz') return h('div', {}, h('p.kicker', {}, `Lesson ${d} · Mini quiz`), P.quiz(dailyQuiz(d, E.challenge()), { onDone: r => { E.saveResult({ test: 'daily', day: d, title: `Lesson ${d} quiz`, score: pct(r.ok, r.n), ok: r.ok, n: r.n, ev: [], counts: false }); fin(r); } }));
  if (k === 'week') return runTest(weekTest(d / 7), onDone);
  const task = P.dayTask(d, k);
  return { speak: P.speaking, write: P.writing, listen: P.listening, read: P.reading }[k](task, fin);
}
export function session(mode) {
  mode = mode === 'full' ? 'full' : 'quick';
  const d = E.currentDay(), plan = sessionPlan(mode, d), root = h('div.session'), t0 = Date.now(), before = E.today(), pt0 = E.points(); let i = 0;
  const show = () => {
    if (i >= plan.length) return end();
    fill(root, h('div.sbar', {}, h('button.link', { type: 'button', onclick: () => go('#/daily') }, icon('back'), 'Leave'), h('ol', { 'aria-label': `Step ${i + 1} of ${plan.length}` }, plan.map((s, k) => h('li', { class: k < i ? 'ok' : k === i ? 'on' : '' }))), h('span.dim', {}, `${i + 1} / ${plan.length}`)), partView(d, plan[i], () => { i++; show(); })); scrollTo(0, 0);
  };
  const end = async () => {
    await E.log({ sessions: mode }); const a = E.today(), fresh = E.awards(), pt = E.points(), finished = E.core(d);
    fill(root, h('div.result', {}, h('p.kicker', {}, 'Session complete'), h('p.big', {}, finished ? `Lesson ${d} finished` : 'Well done'), pt.lv > pt0.lv && h('p.award', {}, icon('star'), h('b', {}, `You reached level ${pt.lv}`)),
      h('p', {}, pt0.left > pt.left ? `${plural(pt0.left - pt.left, 'point')} closer to C1: from ${num(pt0.left)} to ${num(pt.left)}.` : `${num(pt.left)} points to C1. Points come from new words you remember.`), P.bar(100 * pt.into / LEVEL_POINTS, `Level ${pt.lv}`), h('p.dim', {}, toNext(pt) + '.'), route(pt),
      h('dl.stats', {}, [[a.neww - before.neww, 'new words'], [a.rev - before.rev, 'reviews'], [`${pct(a.right - before.right, a.items - before.items)}%`, 'answers right'], [Math.max(1, Math.round((Date.now() - t0) / 60000)), 'minutes']].map(([v, l]) => h('div', {}, h('dt', {}, l), h('dd', {}, v)))),
      fresh.map(b => h('p.award', {}, icon('star'), h('b', {}, b[1]), ' ', b[2])),
      day(d).tip && h('aside.tip', {}, h('h3', {}, 'One pronunciation tip'), arx(day(d).tip.title, 'b'), arx(day(d).tip.text, 'p'), h('p', {}, day(d).tip.practice, ' ', P.sayBtn(day(d).tip.practice.replace(/[|/·]/g, ', ')))),
      h('div.row', {}, P.btn(finished ? 'Go to the next lesson' : 'Do the second half now', () => { go('#/daily'); }, 'primary'), P.btn('Finish for today', () => go('#/'), 'ghost')))); scrollTo(0, 0);
  };
  show(); return root;
}
export function doPart(d, k) {
  d = +d; if (!(d >= 1 && d <= 180) || !PART[k]) return null;
  if (d % 7 === 0 && (k === 'listen' || k === 'read')) { location.replace(`#/test/week/${d / 7}`); return h('div'); }
  return partView(d, { k }, () => { E.awards(); toast('Saved.'); go('#/day/' + d); });
}
export function dayPage(d) {
  d = +d; const x = day(d); if (!x) return null;
  return h('div', {}, h('p.kicker', {}, `Level ${levelOf(d)} · Lesson ${d}`), h('h1', {}, theme(x.theme)), partList(d),
    h('aside.tip', {}, h('h3', {}, 'Pronunciation tip'), arx(x.tip.title, 'b'), arx(x.tip.text, 'p'), h('p', {}, x.tip.practice, ' ', P.sayBtn(x.tip.practice.replace(/[|/·]/g, ', ')))),
    h('div.row.between', {}, d > 1 ? h('a.link', { href: '#/day/' + (d - 1) }, `Lesson ${d - 1}`) : h('span'), h('a.link', { href: '#/plan' }, 'All levels'), d < 180 ? h('a.link', { href: '#/day/' + (d + 1) }, `Lesson ${d + 1}`) : h('span')));
}
export function plan() {
  const cur = E.currentDay(), pt = E.points(), row = (to, n, title, note, mark) => h('li', {}, h('a', { href: to }, h('span.num', {}, n), h('span', {}, h('b', {}, title), note && h('small.dim', {}, note)), h('i', {}, mark)));
  return h('div', {}, h('p.kicker', {}, `${num(pt.left)} points to C1`), h('h1', {}, 'Your 12 levels'), h('p', {}, 'Each level is 150 words, so 150 points. You can open any lesson. The course continues from the first one that isn\'t finished.'), ar('كل مستوى ١٥٠ كلمة = ١٥٠ نقطة.'), route(pt),
    Array.from({ length: LEVEL_COUNT }, (_, i) => i + 1).map(n => {
      const ds = levelDays(n), words = ds.flatMap(d => day(d).words), got = words.filter(w => E.hasPoint(S.cards.get(w))).length;
      return h('details', { open: levelOf(cur) === n }, h('summary', {}, `Level ${n} `, h('span.dim', {}, `${CEFR(n)} · ${got} of ${words.length} points`)), h('ul.list', {}, ds.flatMap(d => [row('#/day/' + d, d, day(d).theme, lesson(day(d).gram[0]).title, E.core(d) ? '✓' : d === cur ? 'now' : ''),
        ...(d % 7 === 0 || d === 180 ? [row('#/test/week/' + Math.ceil(d / 7), '•', `Test ${Math.ceil(d / 7)}`, `Lessons ${weekDays(Math.ceil(d / 7))[0]} to ${d}`), row('#/report/' + Math.ceil(d / 7), '•', `Printable report ${Math.ceil(d / 7)}`)] : []),
        ...C.exams.filter(e => e.day === d).map(e => row('#/test/' + e.id, '★', e.title, '', E.results(e.id).length ? E.results(e.id).pop().score + '%' : ''))])));
    }));
}
