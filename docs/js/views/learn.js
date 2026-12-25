// Home, daily learning, sessions, course plan and single days.
import { h, fill, ar, arx, pct, plural, cap, dstr, toast, theme, niceDate, addDays } from '../util.js';
import { S, get, set, setting, setSetting } from '../db.js';
import { C, day, lesson, topic, word, STAGES, WEEKS, weekDays } from '../content.js';
import * as E from '../engine.js';
import * as P from '../parts.js';
import { grammarItems, dailyQuiz } from '../items.js';
import { icon } from '../icons.js';
import { backupDue } from './settings.js';
import { runTest, weekTest } from './tests.js';

const go = to => { location.hash = to; };
export const route = cur => h('div.route', { role: 'img', 'aria-label': `Day ${cur} of 180. ${E.daysDone()} days finished.` }, STAGES.map(s => h('div', {}, h('div.ticks', {}, C.days.slice(s.from - 1, s.to).map(x => h('i', { class: E.core(x.d) ? 'done' : x.d === cur ? 'cur' : '' }))), h('small', {}, `Stage ${s.n}`))));
const PART = { words: ['10 new words', 'كلمات'], gram: ['Grammar', 'قواعد'], quiz: ['Mini quiz', 'اختبار صغير'], speak: ['Speaking', 'كلام'], write: ['Writing', 'كتابة'], listen: ['Listening', 'استماع'], read: ['Reading', 'قراءة'], biz: ['Business English', 'إنجليزي الشغل'] };

export function home() {
  if (!get('welcomed')) return welcome();
  const d = E.currentDay(), x = day(d), st = E.stageOf(d), s = E.streak(), t = E.today(), w = E.week(), n = E.counts(), e = E.estimate(), rec = E.recommend()[0], r = E.recovery(), done = E.daysDone();
  const parts = E.dayParts(d), got = parts.filter(p => p.ok).length;
  const listened = C.days.filter(x => S.days.get(x.d)?.done.listen).length;
  const sk = [['Grammar', E.grammarDone(), 60, '#/grammar', 'lessons'], ['Listening', listened, 180, '#/listening', 'lessons'], ['Speaking', S.speaking.size, 180, '#/speaking', 'tasks'], ['Words mastered', n.mastered, 1800, '#/vocabulary?status=mastered', 'words']];
  const lastWeek = E.results().filter(r => r.week).pop();
  return h('div.home', {},
    h('section.hero', {}, h('p.kicker', {}, `Day ${d} of 180 · Stage ${st.n}, ${st.name}`), h('h1', {}, theme(x.theme)), h('p', {}, E.cheer()),
      h('div.row', {}, P.btn('10 minutes', () => go('#/session/quick'), setting('mode') === 'quick' ? 'primary' : 'ghost'), P.btn('30 to 45 minutes', () => go('#/session/full'), setting('mode') === 'full' ? 'primary' : 'ghost')), route(d)),
    r && h('section.notice', {}, h('h3', {}, `Welcome back. Day ${r.step} of a light restart`), h('p', {}, `You were away for ${plural(r.gap, 'day')}. Nothing was reset. For three days, the review list is split into small parts, so you can start again calmly.`), ar('كل اللي اتعلمته محفوظ. المراجعات متقسمة على ٣ أيام عشان ترجع براحتك.')),
    backupDue() && h('section.notice', {}, h('h3', {}, 'Save a backup'), h('p', {}, 'Your progress is stored only on this device. Export a copy, so a lost phone or cleared browser doesn\'t cost you anything.'), P.btn('Go to backup', () => go('#/settings'), 'ghost small')),
    h('section.level', {}, h('div', {}, h('small', {}, 'Current level'), h('b', {}, e.assessed ? (e.lowest === 'A2' ? 'B1−' : e.level) : 'B1'), h('small.dim', {}, e.assessed ? (e.lowest === 'A2' ? 'B1 is not secure yet' : `${e.confidence} confidence`) : 'not tested yet')), h('span.arrow', { 'aria-hidden': 'true' }), h('div', {}, h('small', {}, 'Target'), h('b', {}, 'C1'), h('small.dim', {}, 'proven by tests')), h('a.link', { href: '#/progress' }, 'See the evidence')),
    h('dl.stats', {}, [[s.n, s.n === 1 ? 'day streak' : 'days streak', '#/progress'], [t.neww, 'new words today', '#/vocabulary'], [n.due, 'words to review', '#/cards/due'], [`${pct(got, parts.length)}%`, 'of today\'s lesson', '#/daily']].map(([v, l, to]) => h('a', { href: to }, h('dt', {}, l), h('dd', {}, v)))),
    h('section.next', {}, h('p.kicker', {}, 'Recommended next'), h('p', {}, rec.text), ar(rec.ar), P.btn(rec.label, () => go(rec.to), 'ghost')),
    h('section', {}, h('div.head', {}, h('h3', {}, 'This week'), h('span.dim', {}, `${w.days} of ${setting('weekDays')} days · ${w.words} of ${setting('weekWords')} words`)),
      h('div.week', {}, w.list.map(a => h('div', { class: (E.isActive(a) ? 'on ' : '') + (a.id === dstr() ? 'now' : '') }, h('i'), h('small', {}, new Date(a.id + 'T12:00').toLocaleDateString('en-GB', { weekday: 'narrow' })))))),
    h('section', {}, h('h3', {}, 'Your skills'), sk.map(([l, a, b, to, u]) => h('a.meter', { href: to }, h('span', {}, l), P.bar(100 * a / b, l), h('span.dim', {}, `${a} / ${b} ${u}`)))),
    lastWeek && h('section', {}, h('div.head', {}, h('h3', {}, 'Your weekly report'), h('a.link', { href: '#/report/' + lastWeek.week }, `Open week ${lastWeek.week}`))),
    done > 0 && h('p.dim', {}, `${plural(done, 'day')} of the course finished, ${pct(done, 180)}%.`));
}
function welcome() {
  const start = to => { set('welcomed', dstr()); navigator.storage?.persist?.(); go(to); if (to === '#/') dispatchEvent(new HashChangeEvent('hashchange')); };
  return h('div.home', {}, h('section.hero', {}, h('p.kicker', {}, 'B1 to C1 · 180 days'), h('h1', {}, 'English for the work you do'), h('p', {}, 'Ten minutes a day are enough to move forward. On good days, take forty.'), ar('عشر دقايق في اليوم كفاية عشان تتقدم. ولو عندك وقت، خليها أربعين.'), route(1)),
    h('section', {}, h('h3', {}, 'Start with a short test'), h('p', {}, 'About 25 minutes. It shows which skills are at B1, and which ones are already higher or need repair. You can stop and continue later.'), ar('حوالي ٢٥ دقيقة. بيوضح مستواك في كل مهارة. تقدر توقف وتكمل بعدين.'), h('div.row', {}, P.btn('Take the placement test', () => start('#/test/placement'), 'primary'), P.btn('Start with day 1', () => start('#/daily'), 'ghost'))),
    h('section', {}, h('h3', {}, 'Good to know'), h('ul', {}, h('li', {}, 'Everything is stored on this device only. There is no account and no automatic sync between devices.'), h('li', {}, 'Finishing 180 days does not prove C1. The app shows a level only when your test results support it.'), h('li', {}, 'On an iPhone: open this page in Safari, tap Share, then “Add to Home Screen”.')), P.btn('I have a backup file', () => start('#/settings'), 'ghost small')));
}

// ---------- daily ----------
export function daily() {
  const d = E.currentDay(), x = day(d), mode = setting('mode'), root = h('div'), left = E.wordsLeft(d).length, due = E.due().length;
  const seg = h('div.seg', { role: 'group', 'aria-label': 'Session length' }, [['quick', '10 minutes'], ['full', '30 to 45 minutes']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(mode === k), onclick: async () => { await setSetting('mode', k); dispatchEvent(new HashChangeEvent('hashchange')); } }, l)));
  const plan = sessionPlan(mode, d);
  fill(root, h('p.kicker', {}, `Day ${d} · Week ${Math.ceil(d / 7)}`), h('h1', {}, theme(x.theme)), seg,
    mode === 'quick' ? h('p.dim', {}, 'Two short sessions finish one course day. Do both today to keep the 180-day pace, or one a day if that is what your week allows.') : h('p.dim', {}, 'One full session finishes a course day.'),
    mode === 'quick' ? ar('كل جلستين قصيرين = يوم من الخطة. اعملهم في نفس اليوم أو على يومين، مفيش حاجة بتضيع.') : null,
    h('ol.plan', {}, plan.map(s => h('li', {}, h('span', {}, s.label), h('small', {}, s.min + ' min')))),
    h('div.foot', {}, P.btn('Start', () => go('#/session/' + mode), 'primary wide')),
    h('section', {}, h('h3', {}, 'Everything in this day'), partList(d)),
    h('p', {}, h('a.link', { href: '#/plan' }, 'See the whole 180-day course')),
    due > 0 && !left ? h('p.dim', {}, `${plural(due, 'word')} to review.`) : null);
  return root;
}
const partInfo = (d, p) => { const x = day(d); return { words: x.words.slice(0, 4).map(w => word(w).w).join(', ') + '…', gram: lesson(x.gram[0]).title, quiz: 'Words, sentences and grammar', speak: cap(x.speak.q), write: cap(x.write.q), listen: x.listen.title, read: x.read.title, biz: x.biz && topic(x.biz[0]).title }[p]; };
export const partList = d => h('ul.parts', {}, E.dayParts(d).map(({ p, ok }) => h('li', { class: ok ? 'ok' : '' }, h('a', { href: d % 7 === 0 && (p === 'listen' || p === 'read') ? `#/test/week/${d / 7}` : p === 'biz' ? `#/business/${day(d).biz.join('/')}` : `#/do/${d}/${p}` }, h('b', {}, PART[p][0]), ar(PART[p][1], 'small'), h('span.dim', {}, d % 7 === 0 && (p === 'listen' || p === 'read') ? 'Part of the weekly test' : partInfo(d, p)), h('i', { 'aria-label': ok ? 'done' : 'open' }, ok ? '✓' : '')))));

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
  if (week) out.push({ k: 'week', label: `Weekly test ${d / 7}: words, grammar, reading, listening`, min: 20 });
  else { if (!rec.listen && d % 7) out.push({ k: 'listen', label: `Listening: ${x.listen.title}`, min: 10 }); if (!rec.quiz) out.push({ k: 'quiz', label: 'Mini quiz', min: 2 }); }
  const main = one || (d % 2 ? 'speak' : 'write'); if (!(rec.speak && rec.write)) out.push({ k: main, label: main === 'speak' ? 'Speaking' : 'Writing', min: 10 });
  if (due || left.length) out.push({ k: 'review', n: cap_, label: 'Review words', min: 5 });
  if (!out.length) out.push({ k: 'quiz', label: 'Mini quiz', min: 2 });
  return out;
}
/** The element for one part of a day. Calls onDone when it is finished. */
function partView(d, step, onDone) {
  const x = day(d), k = step.k, fin = info => { E.mark(d, k, info); onDone(); };
  if (k === 'words') { const ids = step.ids || E.wordsLeft(d); return ids.length ? P.learnWords(ids, onDone) : h('div', {}, h('p.kicker', {}, `Day ${d}`), h('h2', {}, 'The words of this day'), h('ul.phr', {}, x.words.map(id => h('li', {}, P.sayBtn(word(id).w), h('a', { href: '#/word/' + id }, h('b', {}, word(id).w)), arx(word(id).ar)))), h('div.foot', {}, P.btn('Continue', onDone, 'primary'))); }
  if (k === 'review') { const ids = E.due().slice(0, step.n); return ids.length ? P.flashcards(ids, { onDone }) : h('div.result', {}, h('p', {}, 'Nothing is due right now.'), P.btn('Continue', onDone, 'primary')); }
  if (k === 'gram') return P.grammarStep(...x.gram, grammarItems(...x.gram), fin);
  if (k === 'quiz') return h('div', {}, h('p.kicker', {}, `Day ${d} · Mini quiz`), P.quiz(dailyQuiz(d, E.challenge()), { onDone: r => { E.saveResult({ test: 'daily', day: d, title: `Day ${d} quiz`, score: pct(r.ok, r.n), ok: r.ok, n: r.n, ev: [], counts: false }); fin(r); } }));
  if (k === 'week') return runTest(weekTest(d / 7), onDone);
  const task = P.dayTask(d, k);
  return { speak: P.speaking, write: P.writing, listen: P.listening, read: P.reading }[k](task, fin);
}
export function session(mode) {
  mode = mode === 'full' ? 'full' : 'quick';
  const d = E.currentDay(), plan = sessionPlan(mode, d), root = h('div.session'), t0 = Date.now(), before = E.today(); let i = 0;
  const show = () => {
    if (i >= plan.length) return end();
    fill(root, h('div.sbar', {}, h('button.link', { type: 'button', onclick: () => go('#/daily') }, icon('back'), 'Leave'), h('ol', { 'aria-label': `Step ${i + 1} of ${plan.length}` }, plan.map((s, k) => h('li', { class: k < i ? 'ok' : k === i ? 'on' : '' }))), h('span.dim', {}, `${i + 1} / ${plan.length}`)), partView(d, plan[i], () => { i++; show(); })); scrollTo(0, 0);
  };
  const end = async () => {
    await E.log({ sessions: mode }); const a = E.today(), fresh = E.awards(), s = E.streak(), finished = E.core(d);
    fill(root, h('div.result', {}, h('p.kicker', {}, 'Session complete'), h('p.big', {}, finished ? `Day ${d} finished` : 'Well done'), h('p', {}, E.cheer()),
      h('dl.stats', {}, [[a.neww - before.neww, 'new words'], [a.rev - before.rev, 'reviews'], [`${pct(a.right - before.right, a.items - before.items)}%`, 'answers right'], [Math.max(1, Math.round((Date.now() - t0) / 60000)), 'minutes']].map(([v, l]) => h('div', {}, h('dt', {}, l), h('dd', {}, v)))),
      h('p', {}, `${plural(s.n, 'day')} in a row, ${plural(s.total, 'active day')} in total.`), fresh.map(b => h('p.award', {}, icon('star'), h('b', {}, b[1]), ' ', b[2])),
      day(d).tip && h('aside.tip', {}, h('h3', {}, 'One pronunciation tip'), arx(day(d).tip.title, 'b'), arx(day(d).tip.text, 'p'), h('p', {}, day(d).tip.practice, ' ', P.sayBtn(day(d).tip.practice.replace(/[|/·]/g, ', ')))),
      h('div.row', {}, P.btn(finished ? 'Go to the next day' : 'Do the second half now', () => { go('#/daily'); }, 'primary'), P.btn('Finish for today', () => go('#/'), 'ghost')))); scrollTo(0, 0);
  };
  show(); return root;
}
export function doPart(d, k) {
  d = +d; if (!(d >= 1 && d <= 180) || !PART[k]) return null;
  if (d % 7 === 0 && (k === 'listen' || k === 'read')) { location.replace(`#/test/week/${d / 7}`); return h('div'); }
  return partView(d, { k }, () => { E.awards(); toast('Saved.'); go('#/day/' + d); });
}
export function dayPage(d) {
  d = +d; const x = day(d); if (!x) return null; const st = E.stageOf(d);
  return h('div', {}, h('p.kicker', {}, `Stage ${st.n} · Week ${Math.ceil(d / 7)} · Day ${d}`), h('h1', {}, theme(x.theme)), partList(d),
    h('aside.tip', {}, h('h3', {}, 'Pronunciation tip'), arx(x.tip.title, 'b'), arx(x.tip.text, 'p'), h('p', {}, x.tip.practice, ' ', P.sayBtn(x.tip.practice.replace(/[|/·]/g, ', ')))),
    h('div.row.between', {}, d > 1 ? h('a.link', { href: '#/day/' + (d - 1) }, `Day ${d - 1}`) : h('span'), h('a.link', { href: '#/plan' }, 'All days'), d < 180 ? h('a.link', { href: '#/day/' + (d + 1) }, `Day ${d + 1}`) : h('span')));
}
export function plan() {
  const cur = E.currentDay();
  return h('div', {}, h('p.kicker', {}, 'Course'), h('h1', {}, '180 days, three stages'), h('p', {}, 'You can open any day. The course continues from the first day that isn\'t finished.'), route(cur),
    STAGES.map(s => h('section', {}, h('h2', {}, `Stage ${s.n}: ${s.name}`), Array.from({ length: WEEKS }, (_, i) => i + 1).filter(w => { const f = weekDays(w)[0]; return f >= s.from && f <= s.to; }).map(w => h('details', { open: Math.ceil(cur / 7) === w }, h('summary', {}, `Week ${w} `, h('span.dim', {}, `${weekDays(w).filter(E.core).length} of ${weekDays(w).length} days`)),
      h('ul.list', {}, weekDays(w).map(d => h('li', {}, h('a', { href: '#/day/' + d }, h('span.num', {}, d), h('span', {}, h('b', {}, day(d).theme), h('small.dim', {}, lesson(day(d).gram[0]).title)), h('i', {}, E.core(d) ? '✓' : d === cur ? 'now' : '')))), h('li', {}, h('a', { href: '#/test/week/' + w }, h('span.num', {}, '•'), h('span', {}, h('b', {}, `Weekly test ${w}`)))), h('li', {}, h('a', { href: '#/report/' + w }, h('span.num', {}, '•'), h('span', {}, h('b', {}, 'Printable report'))))))))));
}
