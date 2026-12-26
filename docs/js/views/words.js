// Vocabulary browser, word pages and flashcards.
import { h, fill, ar, arx, plural, niceDate, toast, dialog, confirmBox, dstr } from '../util.js';
import { S, put, del, get, set } from '../db.js';
import { C, word, CATS, LEVELS, levelOf } from '../content.js';
import * as E from '../engine.js';
import * as P from '../parts.js';
import { status, newCard, until } from '../srs.js';
import { daysBetween } from '../util.js';

const go = to => { location.hash = to; };
const STAT = { all: 'All words', new: 'Not learned yet', learning: 'Learning', difficult: 'Difficult', forgotten: 'Forgotten', mastered: 'Mastered', fav: 'Favourites', mine: 'Added by me' };
const collections = () => get('collections', []);
const all = () => [...E.cards().filter(c => c.own).map(c => c.own), ...C.words];
export function vocabulary(_, params) {
  const f = { q: '', cat: params.get('cat') || '', lv: params.get('lv') || '', status: params.get('status') || 'all', col: params.get('col') || '' }; let limit = 40;
  const list = h('div'), n = E.counts();
  const sel = (key, label, opts) => { const s = h('select', { 'aria-label': label, onchange: e => { f[key] = e.target.value; limit = 40; draw(); } }, opts.map(([v, l]) => h('option', { value: v }, l))); s.value = f[key]; return s; };
  const plainAr = s => s.replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا');
  const draw = () => {
    const q = f.q.trim().toLowerCase(), isAr = /[\u0600-\u06FF]/.test(q);
    const res = all().filter(w => { const c = S.cards.get(w.id); return (!q || (isAr ? plainAr(w.ar).includes(plainAr(q)) : w.w.toLowerCase().includes(q) || (q.length > 3 && w.de.toLowerCase().includes(q)))) && (!f.cat || w.cat === f.cat) && (!f.lv || w.lv === f.lv) && (f.status === 'all' || (f.status === 'fav' ? c?.fav : f.status === 'mine' ? c?.own : status(c) === f.status)) && (!f.col || c?.cols?.includes(f.col)); });
    if (q && !isAr) res.sort((a, b) => (b.w.toLowerCase().startsWith(q) - a.w.toLowerCase().startsWith(q)));
    fill(list, h('p.dim', { role: 'status' }, plural(res.length, 'word')), h('ul.list.words', {}, res.slice(0, limit).map(w => h('li', {}, h('a', { href: '#/word/' + encodeURIComponent(w.id) }, h('span', {}, h('b', {}, w.w), h('small.dim', {}, [w.lv, w.d && `level ${levelOf(w.d)}`, status(S.cards.get(w.id)) !== 'new' && status(S.cards.get(w.id))].filter(Boolean).join(' · '))), arx(w.ar))))),
      res.length > limit ? P.btn('Show more', () => { limit += 60; draw(); }, 'ghost') : null, !res.length ? P.empty('No word matches these filters.', 'مفيش كلمة بالمواصفات دي.', P.btn('Clear the filters', () => go('#/vocabulary?r=' + Date.now()), 'ghost')) : null);
  };
  draw();
  return h('div', {}, h('h1', {}, 'Vocabulary'), h('p.dim', {}, `${n.total} of ${C.words.length} words met · ${n.mastered} mastered · ${n.difficult} difficult`),
    h('input.field', { type: 'search', placeholder: 'Search in English or Arabic', 'aria-label': 'Search vocabulary', oninput: e => { f.q = e.target.value; limit = 40; draw(); } }),
    h('div.filters', {}, sel('status', 'Status', Object.entries(STAT)), sel('cat', 'Category', [['', 'All categories'], ...Object.entries(CATS)]), sel('lv', 'Level', [['', 'All levels'], ...LEVELS.map(l => [l, l])]), collections().length ? sel('col', 'Collection', [['', 'All collections'], ...collections().map(c => [c, c])]) : null),
    h('div.row', {}, P.btn('Add my own word', addOwn, 'ghost small'), P.btn('Flashcards', () => go('#/flashcards'), 'ghost small')), list);
}
async function addOwn() {
  const i = (l, k, x) => { const f = h('input.field', { 'aria-label': l, ...x }); return [h('label', {}, l, f), f]; };
  const [a, fw] = i('English word'), [b, fa] = i('Arabic meaning', 0, { dir: 'rtl', lang: 'ar' }), [c, fd] = i('Definition (optional)'), [d, fe] = i('Example sentence (optional)');
  if (!await dialog('Add my own word', h('div.form', {}, a, b, c, d), [{ label: 'Cancel', value: null }, { label: 'Add', value: 1, kind: 'primary' }])) return;
  const w = fw.value.trim(), m = fa.value.trim(); if (!w || !m) return toast('Write the word and its meaning.');
  const old = C.words.find(x => x.w.toLowerCase() === w.toLowerCase()); if (old) { toast('This word is already in the course.'); return go('#/word/' + old.id); }
  const id = 'my:' + w.toLowerCase(); if (S.cards.has(id)) return toast('You have already added this word.');
  put('cards', { ...newCard(id), own: { id, w, ar: m, de: fd.value.trim() || 'Added by you', ex: fe.value.trim(), pos: 'my word', cat: '', lv: '', co: [], sy: [], an: [], x: [], no: '' } }); E.log({ neww: 1 }); go('#/word/' + encodeURIComponent(id));
}
export function wordPage(id) {
  id = decodeURIComponent(id); const w = word(id); if (!w) return null;
  const root = h('div');
  const draw = () => {
    const c = S.cards.get(id), st = status(c);
    const note = h('textarea.field', { rows: 2, 'aria-label': 'My note', placeholder: 'My own note or example', value: c?.note || '', onchange: e => { put('cards', { ...S.cards.get(id), note: e.target.value }); toast('Note saved.'); } });
    fill(root, P.wordCard(w),
      h('section', {}, h('div.head', {}, h('h3', {}, 'My learning'), P.favBtn(id)),
        c ? h('p', {}, `${st[0].toUpperCase() + st.slice(1)}. ${c.due <= dstr() ? 'Due today' : `Next review in ${until(daysBetween(dstr(), c.due))}`}. Forgotten ${plural(c.lapses, 'time')}.`) : h('div', {}, h('p', {}, w.d ? `This word is taught in level ${levelOf(w.d)}, lesson ${w.d}.` : ''), P.btn('Learn it now', () => { E.learn(id); draw(); toast('Added to your review queue.'); }, 'primary')),
        c && note,
        c && h('div', {}, h('h3', {}, 'Collections'), h('div.chips', {}, collections().map(n => h('button.chip', { type: 'button', 'aria-pressed': String(c.cols.includes(n)), onclick: () => { put('cards', { ...c, cols: c.cols.includes(n) ? c.cols.filter(x => x !== n) : [...c.cols, n] }); draw(); } }, n)), h('button.chip', { type: 'button', onclick: async () => {
          const f = h('input.field', { 'aria-label': 'Collection name', maxlength: 40 }); if (!await dialog('New collection', f, [{ label: 'Cancel', value: null }, { label: 'Create', value: 1, kind: 'primary' }])) return;
          const n = f.value.trim(); if (!n) return; if (!collections().includes(n)) await set('collections', [...collections(), n]); put('cards', { ...S.cards.get(id), cols: [...new Set([...c.cols, n])] }); draw();
        } }, '+ New collection')))),
      h('section', {}, h('h3', {}, 'Say it'), P.repeat(w.ex || w.w)),
      w.id.startsWith('my:') ? P.btn('Delete this word', async () => { if (await confirmBox('Delete this word?', 'Its review history is deleted too.', 'Delete', 'danger')) { await del('cards', id); go('#/vocabulary'); } }, 'ghost small') : h('p', {}, h('a.link', { href: '#/day/' + w.d }, `Go to lesson ${w.d}`)));
  };
  draw(); return root;
}

const setIds = (k, v) => {
  const cs = E.cards(), by = s => cs.filter(c => status(c) === s).map(c => c.id);
  return { due: E.due, forgotten: () => by('forgotten'), difficult: () => by('difficult'), mastered: () => by('mastered'), fav: () => cs.filter(c => c.fav).map(c => c.id), cat: () => cs.filter(c => word(c.id).cat === v).map(c => c.id), lv: () => cs.filter(c => word(c.id).lv === v).map(c => c.id), col: () => cs.filter(c => c.cols.includes(v)).map(c => c.id) }[k]?.() || [];
};
export function flashHome() {
  const n = E.counts(), li = (k, label, note, v) => { const c = setIds(k, v).length; return h('li', {}, c ? h('a', { href: `#/cards/${k}${v ? '/' + encodeURIComponent(v) : ''}` }, h('span', {}, h('b', {}, label), note && h('small.dim', {}, note)), h('span.num', {}, c)) : h('div.off', {}, h('span', {}, h('b', {}, label), note && h('small.dim', {}, note)), h('span.num', {}, 0))); };
  const cap = E.reviewCap('full');
  return h('div', {}, h('h1', {}, 'Flashcards'),
    n.due ? h('section.hero.small', {}, h('p.big', {}, plural(n.due, 'word')), h('p', {}, 'due for review today.'), P.btn(n.due > cap ? `Review ${cap} now` : 'Start the review', () => go('#/cards/due'), 'primary')) : P.empty(n.total ? 'Nothing is due. Your next words come back when you are about to forget them.' : 'You have no cards yet. Learn your first words in your next lesson.', n.total ? 'مفيش مراجعة دلوقتي.' : 'ابدأ أول درس عشان يبقى عندك كروت.', P.btn('Next lesson', () => go('#/daily'), 'primary')),
    h('section', {}, h('h3', {}, 'Practise a group'), h('p.dim', {}, 'Extra practice doesn\'t push reviews further away. Only “Again” changes the plan.'), h('ul.list', {}, li('forgotten', 'Forgotten words', 'Marked “Again” last time'), li('difficult', 'Difficult words', 'Hard, or forgotten more than once'), li('mastered', 'Mastered words', 'Remembered for three weeks or more'), li('fav', 'Favourites'), collections().map(c => li('col', c, 'Collection', c)))),
    h('section', {}, h('h3', {}, 'By category'), h('ul.list', {}, Object.entries(CATS).map(([k, l]) => li('cat', l, '', k)))), h('section', {}, h('h3', {}, 'By level'), h('ul.list', {}, LEVELS.map(l => li('lv', l, '', l)))),
    h('p', {}, h('a.link', { href: '#/vocabulary' }, 'Search all words')));
}
export function cardsRun(k, v) {
  const ids = setIds(k, v && decodeURIComponent(v)), use = k === 'due' ? ids.slice(0, E.reviewCap('full')) : E.shuffle(ids).slice(0, 25);
  if (!use.length) return P.empty('There are no words in this group right now.', 'مفيش كلمات هنا دلوقتي.', P.btn('Back to flashcards', () => go('#/flashcards'), 'ghost'));
  return P.flashcards(use, { practice: k !== 'due', onDone: () => { E.awards(); go('#/flashcards'); } });
}
