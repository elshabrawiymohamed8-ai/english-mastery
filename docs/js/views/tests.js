// Placement, weekly, monthly and stage tests. Answers are checked at the end, not one by one.
import { h, fill, ar, arx, pct, plural, sample, shuffle, niceDate, dstr, addDays, confirmBox, toast, cap } from '../util.js';
import { S, get, set, del, put, setSetting } from '../db.js';
import { C, exam, day, word, WEEKS, weekDays, textLevel, lesson, levelOf } from '../content.js';
import * as E from '../engine.js';
import * as P from '../parts.js';
import * as A from '../audio.js';
import { wordQuiz, grammarItems, comp } from '../items.js';

const go = to => { location.hash = to; };
const KINDS = { vocabulary: 'Vocabulary', grammar: 'Grammar', reading: 'Reading', listening: 'Listening' };
/** A weekly test, or one of its four parts. */
export function weekTest(w, only) {
  const days = weekDays(w), last = day(days[days.length - 1]), lv = textLevel(last.d), sec = [];
  const words = days.flatMap(d => day(d).words), rand = Math.random;
  const g = new Map(); for (const d of days) { const [id, p] = day(d).gram; g.set(id, [...(g.get(id) || []), ...grammarItems(id, p)]); }
  if (!only || only === 'vocabulary') sec.push({ k: 'items', title: 'Vocabulary', items: wordQuiz(sample(words, 20, rand), { kinds: ['meaning', 'recall', 'gap', 'def', 'usage'] }) });
  if (!only || only === 'grammar') sec.push({ k: 'items', title: 'Grammar', items: sample([...g.values()].flat(), 10) });
  if (!only || only === 'reading') sec.push({ k: 'read', title: last.read.title, body: last.read.body, items: comp(last.read.q, 'reading', lv).map(q => ({ ...q, from: last.read.title })) });
  if (!only || only === 'listening') sec.push({ k: 'listen', title: last.listen.title, lines: last.listen.lines, items: comp(last.listen.q, 'listening', lv).map(q => ({ ...q, from: last.listen.title })) });
  return { id: `week-${w}${only ? '-' + only : ''}`, test: 'week' + w + (only || ''), week: w, title: `Test ${w}${only ? ': ' + only : ''}`, sections: sec, day: last.d };
}
export function examTest(id) {
  const x = exam(id); if (!x) return null;
  return { id, test: id, title: x.title, sections: [{ k: 'items', title: 'Grammar and vocabulary', items: x.g.map(i => ({ t: 'm', ...i, cat: i.sk === 'grammar' ? 'Grammar' : 'Vocabulary' })) },
    ...x.read.map(r => ({ k: 'read', title: r.title, body: r.body, items: comp(r.q, 'reading', r.lv).map(q => ({ ...q, from: r.title })) })), ...x.listen.map(r => ({ k: 'listen', title: r.title, lines: r.lines, items: comp(r.q, 'listening', r.lv).map(q => ({ ...q, from: r.title })) })),
    { k: 'write', title: 'Writing', task: { id: 'exam-' + id, q: x.write.q, model: x.write.model, words: [], title: x.title, kind: 'test' } }, { k: 'speak', title: 'Speaking', task: { id: 'exam-' + id, q: x.speak, lvl: id === 'placement' || id === 'm1' ? 1 : id === 'm6' || id === 'm5' ? 3 : 2, words: [], phrases: [] } }] };
}
/** Run a test. The state is saved after every answer, so it can be closed and continued. */
export function runTest(test, onDone) {
  const key = 'test:' + test.id, saved = get(key), st = saved || { sections: test.sections, pos: 0, ans: [], self: {} }; const root = h('div.exam');
  const steps = st.sections.flatMap((s, i) => s.items ? s.items.map((it, j) => ({ s: i, it, j })) : [{ s: i }]), save = () => set(key, st);
  let ctx = -1, area = null, retry = false;
  const show = () => {
    A.stop();
    if (st.pos >= steps.length) return finish();
    const x = steps[st.pos], s = st.sections[x.s], bar = h('div.qhead', {}, h('span', {}, `${s.title} · ${st.pos + 1} of ${steps.length}`), P.bar(100 * st.pos / steps.length));
    const nxt = () => { st.pos++; save(); show(); };
    if (!s.items) { const f = score => { st.self[s.k] = score; nxt(); }; ctx = x.s; fill(root, bar, (s.k === 'write' ? P.writing : P.speaking)(s.task, f, { exam: true }), h('p', {}, h('button.link', { type: 'button', onclick: async () => { if (await confirmBox('Skip this part?', 'The test result is saved without it. A new CEFR level is only confirmed when both writing and speaking are done.', 'Skip')) nxt(); } }, 'Skip this part'))); return scrollTo(0, 0); }
    if (ctx !== x.s) {
      ctx = x.s; area = h('div'); const noAudio = s.k === 'listen' && !A.canSpeak(); if (noAudio) st.noAudio = true;
      fill(root, h('div.barslot', {}, bar), h('p.kicker', {}, test.title), h('h2', {}, s.title), s.k === 'read' ? h('div.read', {}, s.body.map(p => h('p', {}, p))) : s.k === 'listen' ? [h('p', {}, 'Listen up to two times. The transcript appears in the results.'), P.player(s.lines), noAudio ? h('div.script', {}, s.lines.map(([n, t]) => h('div.ln', {}, h('b', {}, n), h('p', {}, t)))) : null] : null, area);
      scrollTo(0, 0);
    } else fill(root.querySelector('.barslot'), bar);
    fill(area, P.question(x.it, r => { st.ans[st.pos] = { ok: r.ok, u: r.user }; E.answer(x.it, r.ok, r.user, r.near); }, nxt, { quiet: true }));
  };
  const finish = async () => {
    const groups = {}, detail = [], prev = E.results(test.test).some(r => r.counts && r.date > addDays(dstr(), -30));
    steps.forEach((x, i) => { if (!x.it) return; const a = st.ans[i] || { ok: false, u: '' }, k = x.it.sk + '|' + x.it.lv, s = st.sections[x.s]; detail.push({ q: x.it.ask || x.it.q || 'Put the words in order', from: x.it.from, u: a.u, right: x.it.t === 'm' ? x.it.o[0] : x.it.a[0], ok: a.ok, sk: x.it.sk, why: x.it.why });
      if (s.k === 'listen' && st.noAudio) return; (groups[k] ||= { sk: x.it.sk, lv: x.it.lv, ok: 0, n: 0 }).n++; if (a.ok) groups[k].ok++; });
    const ok = detail.filter(d => d.ok).length;
    const r = { test: test.test, title: test.title, week: test.week && !/-/.test(test.id.slice(5).replace(/^\d+/, '')) ? test.week : undefined, part: test.week, score: pct(ok, detail.length), ok, n: detail.length, ev: Object.values(groups), counts: !prev, self: st.self, detail, listen: st.sections.filter(s => s.k === 'listen').map(s => ({ title: s.title, lines: s.lines })) };
    await E.saveResult(r); await del('kv', key);
    if (test.week && !test.id.includes('-', 5)) for (const k of ['quiz', 'read', 'listen']) await E.mark(test.day, k);
    await E.log({ sessions: 'test' }); E.awards();
    const full = E.results(test.test).pop(); if (onDone) fill(root, resultView(full), h('div.foot', {}, P.btn('Continue', onDone, 'primary'))); else go('#/result/' + full.id); scrollTo(0, 0);
  };
  show(); return root;
}
function advice(r) {
  if (r.test !== 'placement') return null;
  const at = lv => { const l = r.ev.filter(e => e.lv === lv); return pct(l.reduce((a, e) => a + e.ok, 0), l.reduce((a, e) => a + e.n, 0)); }, b1 = at('B1'), b2 = at('B2'), c1 = at('C1');
  const gap = r.ev.filter(e => e.lv === 'B1' && e.ok / e.n < 0.7).map(e => e.sk);
  const start = b1 >= 80 && b2 >= 80 && c1 >= 70 ? 121 : b1 >= 80 && b2 >= 75 ? 61 : 1;
  const text = b1 < 60 ? 'Several B1 skills are not secure yet. Start with level 1, and take the first three grammar lessons slowly, because they repair the past tense.' : start === 1 ? 'You are in the right place: start with level 1.' : `You already show ${start === 61 ? 'B2' : 'strong B2'} ability. You can begin at level ${levelOf(start)}, or start from level 1 to close gaps.`;
  const arT = b1 < 60 ? 'في مهارات من B1 محتاجة تثبيت. ابدأ من المستوى ١ وخد أول ٣ دروس قواعد براحتك، لأنها بتصلّح الماضي.' : start === 1 ? 'أنت في المكان الصح: ابدأ من المستوى ١.' : `مستواك أعلى من البداية. تقدر تبدأ من المستوى ${levelOf(start)}.`;
  const choose = d => async () => { await setSetting('startDay', d); go('#/daily'); };
  return h('section.next', {}, h('h3', {}, 'Where to start'), h('p', {}, `B1 questions ${b1}% · B2 ${b2}% · C1 ${c1}%`), h('p', {}, text), ar(arT), gap.length ? h('p', {}, `Weak at B1: ${gap.join(', ')}.`) : null, h('div.row', {}, P.btn(`Start at level ${levelOf(start)}`, choose(start), 'primary'), start > 1 && P.btn('Start at level 1', choose(1), 'ghost')));
}
export function resultView(r) {
  const by = {}; for (const e of r.ev || []) { const b = by[e.sk] ||= { ok: 0, n: 0, l: [] }; b.ok += e.ok; b.n += e.n; b.l.push(`${e.lv} ${e.ok}/${e.n}`); }
  const wrong = (r.detail || []).filter(d => !d.ok);
  return h('div', {}, h('p.kicker', {}, niceDate(r.date)), h('h1', {}, r.title), h('p.big', {}, `${r.score}%`), h('p', {}, `${r.ok} of ${r.n} right.`, r.counts === false && r.test !== 'daily' ? ' This repeat within 30 days does not change your level estimate.' : ''), advice(r),
    Object.keys(by).length ? h('section', {}, h('h3', {}, 'By skill'), Object.entries(by).map(([k, b]) => h('div.meter', {}, h('span', {}, KINDS[k]), P.bar(pct(b.ok, b.n), k), h('span.dim', {}, b.l.join(' · '))))) : null,
    r.self && (r.self.write != null || r.self.speak != null) ? h('p.dim', {}, `Own rating: writing ${r.self.write ?? '–'}%, speaking ${r.self.speak ?? '–'}%. These are your own judgements and are kept apart from the test score.`) : null,
    h('section', {}, h('h3', {}, wrong.length ? 'What to look at again' : 'Everything was right'), h('ul.finds', {}, wrong.map(d => h('li', {}, d.from && h('small.dim', {}, d.from), h('p', {}, /^[\u0600-\u06FF]/.test(d.q) ? arx(d.q) : d.q), h('s', {}, d.u || 'no answer'), ' → ', h('b', {}, d.right), d.why && h('p.dim', {}, d.why))))),
    (r.listen || []).map(l => h('details', {}, h('summary', {}, `Transcript: ${l.title}`), P.transcript(l.lines))));
}
export function result(id) { const r = S.results.get(decodeURIComponent(id)); return r ? h('div', {}, resultView(r), h('p', {}, h('a.link', { href: '#/tests' }, 'All tests'))) : null; }
export function testPage(id, w, part) {
  const intro = (t, minutes, warn, onlyList) => { const root = h('div'), open = get('test:' + t.id), last = E.results(t.test).pop();
    fill(root, h('p.kicker', {}, 'Test'), h('h1', {}, t.title), h('p', {}, `About ${minutes} minutes. You see the answers at the end, and you can close the test and continue later.`), ar('حوالي ' + minutes + ' دقيقة. الإجابات بتظهر في الآخر، وتقدر تقفل وتكمل بعدين.'), h('ul', {}, t.sections.map(s => h('li', {}, s.k === 'read' ? 'Reading: ' + s.title : s.k === 'listen' ? 'Listening: ' + s.title : s.title, s.items ? `, ${plural(s.items.length, 'question')}` : ', self-assessed'))), warn && h('p.warn', {}, warn), last && h('p.dim', {}, `Last result: ${last.score}% on ${niceDate(last.date)}. `, h('a.link', { href: '#/result/' + last.id }, 'Open')),
      h('div.foot', {}, P.btn(open ? 'Continue the test' : 'Start the test', () => { fill(root, runTest(t)); scrollTo(0, 0); }, 'primary'), open && P.btn('Start again', async () => { await del('kv', 'test:' + t.id); fill(root, runTest(t)); }, 'ghost')), onlyList); return root; };
  if (id === 'week') { w = +w; if (!(w >= 1 && w <= WEEKS) || (part && !KINDS[part])) return null; const t = weekTest(w, part);
    return intro(t, part ? { vocabulary: 8, grammar: 5, reading: 5, listening: 5 }[part] : 20, E.currentDay() < t.day ? `This test covers lessons ${weekDays(w)[0]} to ${t.day}, which you haven't finished yet.` : null, !part && h('section', {}, h('h3', {}, 'Or take one part'), h('ul.list', {}, Object.entries(KINDS).map(([k, l]) => { const b = E.results('week' + w + k).pop(); return h('li', {}, h('a', { href: `#/test/week/${w}/${k}` }, h('b', {}, l), h('i', {}, b ? b.score + '%' : ''))); })))); }
  const t = examTest(id); if (!t) return null; const x = exam(id);
  return intro(t, id === 'placement' ? 25 : /m[246]/.test(id) ? 45 : 30, x.day && E.currentDay() < x.day - 2 ? `This test is meant for the end of level ${levelOf(x.day)}. If you take it now, its questions won't be new later, so the result will say less.` : null);
}
export function tests() {
  const li = (href, t, note, r) => h('li', {}, h('a', { href }, h('span', {}, h('b', {}, t), h('small.dim', {}, note)), h('i', {}, r ? r.score + '%' : '')));
  const all = E.results().reverse(), last = id => E.results(id).pop(), cur = Math.ceil(E.currentDay() / 7);
  return h('div', {}, h('h1', {}, 'Tests'), h('p', {}, 'Tests are the only thing that can move your level. Lessons alone never do.'), ar('مستواك بيتغير بنتيجة الاختبارات بس، مش بعدد الدروس.'),
    h('section', {}, h('ul.list', {}, li('#/test/placement', 'Placement test', 'Where you stand now', last('placement')))),
    h('section', {}, h('h3', {}, 'Level tests'), h('ul.list', {}, C.exams.filter(e => e.day).map(e => li('#/test/' + e.id, e.title, `After level ${levelOf(e.day)}`, last(e.id))))),
    h('section', {}, h('h3', {}, 'Tests every 7 lessons'), h('ul.list', {}, li('#/test/week/' + cur, `Test ${cur}`, 'Your current lessons', last('week' + cur))), h('details', {}, h('summary', {}, 'All 26 tests'), h('ul.list', {}, Array.from({ length: WEEKS }, (_, i) => li('#/test/week/' + (i + 1), `Test ${i + 1}`, `Lessons ${weekDays(i + 1)[0]} to ${weekDays(i + 1).pop()}`, last('week' + (i + 1))))))),
    all.length ? h('section', {}, h('h3', {}, 'History'), h('ul.list', {}, all.slice(0, 40).map(r => li('#/result/' + encodeURIComponent(r.id), r.title, niceDate(r.date), r)))) : null);
}
