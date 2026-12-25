// Grammar, business, speaking, listening, reading and writing sections.
import { h, fill, ar, arx, cap, plural, niceDate, shuffle, pct, toast, dstr } from '../util.js';
import { S, put } from '../db.js';
import { C, lesson, topic, day, word, LEVELS, textLevel } from '../content.js';
import * as E from '../engine.js';
import * as P from '../parts.js';
import { grammarItems, extraGrammar, reviewGrammar, businessQuiz } from '../items.js';

const go = to => { location.hash = to; };
const row = (href, n, title, note, state) => h('li', {}, h('a', { href }, n != null && h('span.num', {}, n), h('span', {}, h('b', {}, title), note && h('small.dim', {}, note)), h('i', {}, state || '')));

// ---------- grammar ----------
export function grammar() {
  const due = E.grammarDue(), weak = E.weakGrammar(), cur = day(E.currentDay()).gram[0];
  return h('div', {}, h('h1', {}, 'Grammar'), h('p', {}, '60 lessons, each with an explanation, practice and a quiz.'), h('p', {}, h('a.link', { href: '#/grammar/' + cur }, `Continue: ${lesson(cur).title}`)),
    due.length ? h('section', {}, h('h3', {}, 'Time to review'), h('ul.list', {}, due.slice(0, 5).map(id => row(`#/grammar/${id}/review`, id, lesson(id).title, 'Short review')))) : null,
    weak.length ? h('section', {}, h('h3', {}, 'Needs another look'), h('ul.list', {}, weak.slice(0, 5).map(id => row(`#/grammar/${id}/extra`, id, lesson(id).title, `${Math.round(100 * E.grammarAcc(id))}% of your last answers were right`)))) : null,
    LEVELS.map(lv => h('details', { open: lesson(cur).lv === lv }, h('summary', {}, `${lv} `, h('span.dim', {}, `${C.grammar.filter(g => g.lv === lv && S.grammar.get(g.id)?.parts[2] != null).length} of 20 finished`)), h('ul.list', {}, C.grammar.filter(g => g.lv === lv).map(g => { const s = S.grammar.get(g.id); return row('#/grammar/' + g.id, g.id, g.title, '', s?.quiz != null ? s.quiz + '%' : s ? 'started' : ''); })))));
}
export function grammarPage(id, mode) {
  id = +id; const l = lesson(id); if (!l) return null; const back = () => { E.awards(); go('#/grammar/' + id); };
  if (mode === 'extra') return h('div', {}, h('p.kicker', {}, `Extra practice · ${l.lv}`), h('h2', {}, l.title), h('p', {}, 'Compare each pair. The first sentence is the typical mistake, and the second is right.'), h('ul.finds', {}, l.x.map(([b, g]) => h('li', {}, h('s', {}, b), h('br'), h('b', {}, g)))), h('div.arbox', {}, l.ar.map(p => arx(p, 'p'))), P.quiz(extraGrammar(id), { onDone: r => { E.finishGrammar(id, 'r', r.ok, r.n); back(); } }));
  if (mode === 'review') return P.grammarStep(id, 'r', reviewGrammar(id), back);
  if (mode && /^[012]$/.test(mode)) return P.grammarStep(id, +mode, grammarItems(id, +mode), () => { for (const d of C.days) if (d.gram[0] === id && d.gram[1] === +mode) E.mark(d.d, 'gram'); back(); });
  const s = S.grammar.get(id), part = i => s?.parts[i] != null ? s.parts[i] + '%' : '';
  return h('div', {}, P.grammarText(l), h('section', {}, h('h3', {}, 'Practice'), h('ul.list', {}, row(`#/grammar/${id}/0`, 1, 'First exercises', '4 questions', part(0)), row(`#/grammar/${id}/1`, 2, 'More exercises', '4 questions', part(1)), row(`#/grammar/${id}/2`, 3, 'Quiz', '5 questions', part(2)), row(`#/grammar/${id}/extra`, '+', 'Extra practice', 'Common mistakes and word order'))),
    s?.due && h('p.dim', {}, `Next review: ${niceDate(s.due)}`), h('div.row.between', {}, id > 1 ? h('a.link', { href: '#/grammar/' + (id - 1) }, 'Previous lesson') : h('span'), id < 60 ? h('a.link', { href: '#/grammar/' + (id + 1) }, 'Next lesson') : h('span')));
}

// ---------- business ----------
const BP = [['Expressions', 'Words, useful phrases and exercises'], ['Dialogue', 'Listen, understand and repeat'], ['Role-play', 'Answer your partner, then speak freely'], ['Writing', 'A real task with a model answer']];
const bdone = id => S.lessons.get('b' + id)?.done || {};
export function business() {
  const cur = day(E.currentDay()).biz;
  return h('div', {}, h('h1', {}, 'Business English'), h('p', {}, '44 situations from technology sales, projects and management.'), cur && h('p', {}, h('a.link', { href: '#/business/' + cur[0] }, `Today: ${topic(cur[0]).title}`)),
    C.modules.map(m => { const ts = C.topics.filter(t => t.mod === m.id), n = ts.reduce((a, t) => a + Object.keys(bdone(t.id)).length, 0); return h('details', { open: cur && topic(cur[0]).mod === m.id }, h('summary', {}, `${m.title} `, h('span.dim', {}, `${pct(n, ts.length * 4)}%`)), ar(m.ar), h('ul.list', {}, ts.map((t, i) => row('#/business/' + t.id, i + 1, t.title, '', `${Object.keys(bdone(t.id)).length}/4`)))); }));
}
export function businessPage(id, part) {
  id = +id; const t = topic(id); if (!t) return null; const m = C.modules.find(m => m.id === t.mod);
  if (part == null) return h('div', {}, h('p.kicker', {}, m.title), h('h1', {}, t.title), h('ul.list', {}, BP.map(([a, b], i) => row(`#/business/${id}/${i}`, i + 1, a, b, bdone(id)[i] ? '✓' : ''))), h('section', {}, h('h3', {}, 'Key words'), h('ul.phr', {}, t.v.map(([en, a]) => h('li', {}, P.sayBtn(en), h('b', {}, en), arx(a))))), h('div.row.between', {}, id > 1 ? h('a.link', { href: '#/business/' + (id - 1) }, 'Previous') : h('span'), id < 44 ? h('a.link', { href: '#/business/' + (id + 1) }, 'Next') : h('span')));
  part = +part; if (!BP[part]) return null;
  const done = () => { const r = S.lessons.get('b' + id) || { id: 'b' + id, done: {} }; put('lessons', { ...r, done: { ...r.done, [part]: dstr() } }); for (const d of C.days) if (d.biz && d.biz[0] === id && d.biz[1] === part) E.mark(d.d, 'biz'); E.awards(); toast('Saved.'); go('#/business/' + id); };
  const head = [h('p.kicker', {}, `${m.title} · ${BP[part][0]}`), h('h2', {}, t.title)];
  if (part === 0) { const root = h('div'); fill(root, head, h('h3', {}, 'Key words'), h('ul.phr', {}, t.v.map(([en, a]) => h('li', {}, P.sayBtn(en), h('b', {}, en), arx(a)))), h('h3', {}, 'Useful expressions'), h('ul.phr', {}, t.x.map(([en, a]) => h('li', {}, P.sayBtn(en.replace(/\.\.\./g, '')), h('div', {}, h('b', {}, en), arx(a, 'p'))))), h('div.foot', {}, P.btn('Practise them', () => { fill(root, head, P.quiz(businessQuiz(id), { onDone: done })); scrollTo(0, 0); }, 'primary'))); return root; }
  if (part === 1) return P.listening({ title: t.title, type: 'Business dialogue', lines: t.lines, q: t.q, ex: t.x.slice(0, 4), lv: id < 16 ? 'B1' : id < 34 ? 'B2' : 'C1', words: [] }, done);
  if (part === 3) return P.writing({ id: 'b' + id, q: t.w.q, model: t.w.model, words: [], title: t.title, kind: 'business' }, done);
  const root = h('div'); let i = 0;
  const turn = () => {
    if (i >= t.rp.turns.length) return fill(root, P.speaking({ id: 'b' + id, q: t.sc, lvl: id < 16 ? 1 : id < 34 ? 2 : 3, phrases: t.x, words: [] }, done));
    const [p, model] = t.rp.turns[i], out = h('div'), ta = h('textarea.field', { rows: 2, 'aria-label': 'Your answer', placeholder: 'Say it out loud, or write it here' });
    fill(root, head, i === 0 ? h('p.task', {}, t.rp.s) : null, h('p.dim', {}, `Turn ${i + 1} of ${t.rp.turns.length}`), h('div.ln.partner', {}, h('b', {}, 'Partner'), h('p', {}, p), P.sayBtn(p)), ta, out,
      h('div.foot', {}, P.btn('Show a good answer', e => { const foot = e.currentTarget.parentNode; fill(out, h('div.model', {}, h('p', {}, model, ' ', P.sayBtn(model))), P.repeat(model)); fill(foot, P.btn(i + 1 < t.rp.turns.length ? 'Next turn' : 'Now speak freely', () => { i++; turn(); }, 'primary')); }, 'primary'))); scrollTo(0, 0);
  };
  turn(); return root;
}

// ---------- speaking ----------
export function speaking() {
  const d = E.currentDay(), x = day(d), last = [...S.speaking.values()].sort((a, b) => b.id > a.id ? 1 : -1).slice(0, 5), prompts = l => C.days.filter(q => q.speak.lvl === l);
  const done = q => S.days.get(q.d)?.done.speak;
  return h('div', {}, h('h1', {}, 'Speaking'), h('section.hero.small', {}, h('p.kicker', {}, `Today · ${P.SPEAK_LEVELS[x.speak.lvl][0]}`), h('p.task', {}, cap(x.speak.q)), P.btn('Speak now', () => go(`#/do/${d}/speak`), 'primary')),
    h('section', {}, h('h3', {}, 'Pronunciation'), h('p', {}, 'Tips for Arabic speakers, with words to repeat.'), P.btn('Open the pronunciation room', () => go('#/pronunciation'), 'ghost')),
    h('section', {}, h('h3', {}, 'All prompts'), [1, 2, 3].map(l => h('details', {}, h('summary', {}, `${l}. ${P.SPEAK_LEVELS[l][0]} `, h('span.dim', {}, `${prompts(l).filter(done).length} of ${prompts(l).length}`)), h('ul.list', {}, prompts(l).map(q => row(`#/do/${q.d}/speak`, q.d, cap(q.speak.q), '', done(q) ? '✓' : ''))))), h('details', {}, h('summary', {}, 'Business role-plays ', h('span.dim', {}, '44')), h('ul.list', {}, C.topics.map(t => row(`#/business/${t.id}/2`, t.id, t.title, t.sc, bdone(t.id)[2] ? '✓' : ''))))),
    last.length ? h('section', {}, h('h3', {}, 'Your latest speaking tasks'), h('ul.list', {}, last.map(s => h('li', {}, h('div', {}, h('span', {}, h('b', {}, cap(s.q)), h('small.dim', {}, `${niceDate(s.date)} · ${s.secs} seconds · own rating ${s.score}%`))))))) : null);
}
export function pronunciation(n) {
  const d = Math.max(1, Math.min(180, +n || E.currentDay())), t = day(d).tip, chunks = t.practice.split(/[·|]/).map(s => s.trim()).filter(Boolean);
  return h('div', {}, h('p.kicker', {}, `Pronunciation tip ${d} of 180`), arx(t.title, 'h1'), arx(t.text, 'p'), h('section', {}, h('h3', {}, 'Listen and repeat'), chunks.map(c => P.repeat(c.replace(/\s*\/\s*/g, ', ')))),
    h('section', {}, h('h3', {}, 'Now in a full sentence'), P.repeat(word(day(d).words[0]).ex), P.repeat(day(d).listen.lines.map(l => l[1]).find(s => s.split(' ').length > 5 && s.split(' ').length < 15) || word(day(d).words[1]).ex)),
    h('p.dim', {}, 'The comparison shows which words the browser understood. It is not a pronunciation score, because a free, reliable scoring engine doesn\'t exist offline.'), h('div.row.between', {}, d > 1 ? h('a.link', { href: '#/pronunciation/' + (d - 1) }, 'Previous') : h('span'), d < 180 ? h('a.link', { href: '#/pronunciation/' + (d + 1) }, 'Next') : h('span')));
}

// ---------- listening, reading, writing ----------
const LINKS = [['British Council LearnEnglish, B1', 'https://learnenglish.britishcouncil.org/free-resources/listening/b1'], ['British Council LearnEnglish, B2', 'https://learnenglish.britishcouncil.org/free-resources/listening/b2'], ['British Council LearnEnglish, C1', 'https://learnenglish.britishcouncil.org/free-resources/listening/c1'], ['BBC Learning English', 'https://www.bbc.co.uk/learningenglish'], ['VOA Learning English (archive)', 'https://learningenglish.voanews.com']];
function group(t) { t = t.toLowerCase(); return /interview/.test(t) ? 'Interviews' : /call|phone|telephone/.test(t) ? 'Phone calls' : /present|speech|pitch|rehears|question/.test(t) ? 'Presentations' : /meeting|discussion|review|workshop|session|debate|negotiation|committee|team/.test(t) ? 'Meetings and discussions' : 'Conversations'; }
export function listening(_, params) {
  const d = E.currentDay(), f = params.get('type') || '', groups = [...new Set(C.days.map(x => group(x.listen.type)))].sort(), done = x => S.days.get(x.d)?.done.listen;
  const list = C.days.filter(x => !f || group(x.listen.type) === f);
  return h('div', {}, h('h1', {}, 'Listening'), h('p', {}, '180 lessons and 44 business dialogues, read by the voices of your device. For natural human voices, use the free links below as well.'), ar('الصوت هنا بيطلع من جهازك وبيشتغل من غير نت. اسمع كمان من المواقع المجانية تحت عشان تتعود على أصوات بشرية.'),
    h('section.hero.small', {}, h('p.kicker', {}, 'Today'), h('p.task', {}, day(d).listen.title), P.btn('Listen', () => go(d % 7 ? `#/do/${d}/listen` : `#/test/week/${d / 7}`), 'primary')),
    h('div.chips', {}, h('a.chip', { href: '#/listening', 'aria-current': f ? null : 'true' }, 'All'), groups.map(g => h('a.chip', { href: '#/listening?type=' + encodeURIComponent(g), 'aria-current': f === g ? 'true' : null }, g))),
    stages(list, x => row(x.d % 7 ? `#/do/${x.d}/listen` : `#/test/week/${x.d / 7}`, x.d, x.d % 7 ? x.listen.title : `Weekly listening test ${x.d / 7}`, x.d % 7 ? x.listen.type : '', done(x) ? '✓' : ''), d, !!f),
    h('section', {}, h('h3', {}, 'Free human audio (needs internet)'), h('ul.list', {}, LINKS.map(([t, u]) => h('li', {}, h('a', { href: u, target: '_blank', rel: 'noopener noreferrer' }, h('span', {}, h('b', {}, t)), h('i', {}, '↗')))))));
}
const stages = (list, make, cur, open) => [[1, 60, 'Days 1 to 60'], [61, 120, 'Days 61 to 120'], [121, 180, 'Days 121 to 180']].map(([a, b, t]) => { const l = list.filter(x => x.d >= a && x.d <= b); return l.length ? h('details', { open: open || (cur >= a && cur <= b) }, h('summary', {}, t + ' ', h('span.dim', {}, l.length)), h('ul.list', {}, l.map(make))) : null; });
export function reading() {
  const d = E.currentDay(), done = x => S.days.get(x.d)?.done.read;
  return h('div', {}, h('h1', {}, 'Reading'), h('p', {}, 'Articles, emails, reports and opinion texts. Tap any underlined word for its meaning.'), h('section.hero.small', {}, h('p.kicker', {}, `Today · ${day(d).read.type}`), h('p.task', {}, day(d).read.title), P.btn('Read', () => go(d % 7 ? `#/do/${d}/read` : `#/test/week/${d / 7}`), 'primary')),
    stages(C.days, x => row(x.d % 7 ? `#/do/${x.d}/read` : `#/test/week/${x.d / 7}`, x.d, x.d % 7 ? x.read.title : `Weekly reading test ${x.d / 7}`, x.d % 7 ? `${x.read.type} · ${textLevel(x.d)}` : '', done(x) ? '✓' : ''), d));
}
export function writing() {
  const d = E.currentDay(), done = x => S.days.get(x.d)?.done.write, mine = [...S.writings.values()].sort((a, b) => b.date > a.date ? 1 : a.date > b.date ? -1 : 0);
  return h('div', {}, h('h1', {}, 'Writing'), h('section.hero.small', {}, h('p.kicker', {}, 'Today'), h('p.task', {}, cap(day(d).write.q)), P.btn('Write', () => go(`#/do/${d}/write`), 'primary')),
    mine.length ? h('details', {}, h('summary', {}, 'My texts ', h('span.dim', {}, mine.length)), mine.slice(0, 60).map(w => h('details.text', {}, h('summary', {}, w.title, ' ', h('span.dim', {}, niceDate(w.date))), w.q && h('p.dim', {}, cap(w.q)), h('p.mine', {}, w.text), w.score != null && h('p.dim', {}, `Own rating ${w.score}%`)))) : null,
    stages(C.days, x => row(`#/do/${x.d}/write`, x.d, cap(x.write.q), '', done(x) ? '✓' : ''), d), h('details', {}, h('summary', {}, 'Business writing ', h('span.dim', {}, '44')), h('ul.list', {}, C.topics.map(t => row(`#/business/${t.id}/3`, t.id, t.title, t.w.q, bdone(t.id)[3] ? '✓' : '')))));
}
