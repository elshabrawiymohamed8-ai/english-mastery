// Builds exercises from the word list, grammar lessons and business topics.
import { C, word, lesson, day, topic } from './content.js';
import { shuffle, sample } from './util.js';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const IRR = { be: 'am|is|are|was|were|been', have: 'has|had', do: 'does|did|done', go: 'goes|went|gone', make: 'made', take: 'took|taken', get: 'got|gotten', give: 'gave|given', come: 'came', keep: 'kept', put: 'put', set: 'set', run: 'ran|running', break: 'broke|broken', bring: 'brought', fall: 'fell|fallen', hold: 'held', lose: 'lost', pay: 'paid', meet: 'met', see: 'saw|seen', stand: 'stood', win: 'won', write: 'wrote|written', speak: 'spoke|spoken', think: 'thought', turn: 'turned', draw: 'drew|drawn', find: 'found', leave: 'left', lead: 'led', hang: 'hung', stick: 'stuck', strike: 'struck', build: 'built', buy: 'bought', catch: 'caught', cut: 'cut|cutting', feel: 'felt', let: 'let', say: 'said', sell: 'sold', send: 'sent', sit: 'sat', spend: 'spent', tell: 'told', wear: 'wore|worn', weigh: 'weighed', bear: 'bore', shut: 'shut', throw: 'threw|thrown', grow: 'grew|grown', know: 'knew|known', drive: 'drove|driven', rise: 'rose|risen', choose: 'chose|chosen', shrink: 'shrank|shrunk', unwind: 'unwound', undergo: 'underwent|undergone', withdraw: 'withdrew|withdrawn', overcome: 'overcame', oversee: 'oversaw|overseen', foresee: 'foresaw', seek: 'sought', swing: 'swung', bind: 'bound', hit: 'hit', read: 'read', forgo: 'forwent', undertake: 'undertook|undertaken', override: 'overrode|overridden' };
function inflect(w) {
  const b = esc(w), forms = [b, b + 's', b + 'es', b + 'ed', b + 'd', b + 'ing', b + 'ly'];
  if (w.endsWith('e')) forms.push(esc(w.slice(0, -1)) + 'ing');
  if (/[^aeiou]y$/.test(w)) forms.push(esc(w.slice(0, -1)) + 'ies', esc(w.slice(0, -1)) + 'ied');
  if (/[aeiou][bdglmnprt]$/.test(w)) forms.push(b + w.slice(-1) + 'ed', b + w.slice(-1) + 'ing');
  if (IRR[w]) forms.push(IRR[w]);
  return `(?:${forms.sort((a, b) => b.length - a.length).join('|')})`;
}
const cache = new Map();
/** Pattern that finds a word or phrase in a text in any of its usual forms. */
export function pattern(w) {
  if (!cache.has(w)) {
    const t = w.toLowerCase().replace(/^(to|a|an|the) /, '').split(' ');
    const body = t.map((x, i) => /^(one's|someone|somebody|something|your|sb|sth)$/.test(x) ? "[\\w']+" : i === 0 || t.length === 1 ? inflect(x) : esc(x) + 's?').join('[\\s-]+');
    cache.set(w, new RegExp(`(^|[^\\w'])(${body})(?![\\w])`, 'i'));
  }
  return cache.get(w);
}
/** Where a word appears in a text: {at, form} or null. */
export function locate(w, text) { const m = pattern(w).exec(text); return m && { at: m.index + m[1].length, form: m[2] }; }

const near = (w, n, rand) => {
  const pool = C.words.filter(x => x.id !== w.id && x.pos === w.pos && x.ar !== w.ar && !w.sy.includes(x.w));
  const cat = pool.filter(x => x.cat === w.cat && Math.abs(x.d - w.d) < 45);
  return sample(cat.length >= n + 3 ? cat : pool.length >= n ? pool : C.words.filter(x => x.id !== w.id && x.ar !== w.ar), n, rand);
};
const base = (w, extra) => ({ ref: { k: 'w', id: w.id }, lv: w.lv, sk: 'vocabulary', say: w.w, cat: 'Vocabulary', why: `${w.w}: ${w.de}.`, ...extra });

export const MAKE = {
  meaning: (w, r) => base(w, { t: 'm', q: `What does “${w.w}” mean?`, o: [w.ar, ...near(w, 3, r).map(x => x.ar)], rtl: true }),
  def: (w, r) => base(w, { t: 'm', q: `Which word means: ${w.de}?`, o: [w.w, ...near(w, 3, r).map(x => x.w)] }),
  gap: (w, r) => {
    const at = locate(w.w, w.ex); if (!at) return null;
    const q = w.ex.slice(0, at.at) + '___' + w.ex.slice(at.at + at.form.length);
    if (at.form.toLowerCase() === w.w.toLowerCase()) return base(w, { t: 'm', q, o: [at.form, ...near(w, 3, r).map(x => x.w)], cat: 'Word choice' });
    return base(w, { t: 'g', q: `${q} (${w.w})`, a: [at.form], cat: 'Grammar' });
  },
  recall: w => base(w, { t: 'w', q: '', ask: w.ar, clue: `${w.pos}, ${w.w.split(' ').map(x => x[0] + '·'.repeat(Math.max(0, x.length - 1))).join(' ')}`, a: [w.w, w.w.replace(/^(a|an|the|to) /, '')] }),
  usage: w => w.x?.length === 2 && !/["(]/.test(w.x.join('')) ? base(w, { t: 'm', q: 'Which one is correct?', o: [w.x[1], w.x[0]], cat: 'Natural expression', why: w.no || w.de }) : null,
  order: w => { const n = w.ex.split(' ').length; return n >= 5 && n <= 11 && !/[.?!] /.test(w.ex) ? base(w, { t: 'o', q: '', a: [w.ex], cat: 'Sentence structure', why: w.exAr || w.no || `It uses “${w.w}”.`, say: w.ex }) : null; },
  hear: (w, r) => base(w, { t: 'm', q: 'Listen. Which word do you hear?', o: [w.w, ...near(w, 3, r).map(x => x.w)], hear: w.w, cat: 'Vocabulary' })
};
/** Vocabulary exercises. Harder formats are used when the student is doing well. */
export function wordQuiz(ids, { hard = 0, rand = Math.random, kinds } = {}) {
  const sets = kinds || { '-1': ['meaning', 'def', 'gap'], 0: ['meaning', 'gap', 'recall', 'usage', 'def'], 1: ['recall', 'gap', 'usage', 'order', 'recall'] }[hard];
  return ids.map(word).filter(w => w && C.byId.has(w.id)).map((w, i) => {
    for (let k = 0; k < sets.length; k++) { const it = MAKE[sets[(i + k) % sets.length]](w, rand); if (it) return it; }
    return MAKE.meaning(w, rand);
  });
}

export const NAMES = new Set(['Karim', 'Dubai', 'Riyadh', 'Jeddah', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'English', 'Mr', 'Ms', 'Mr.', 'Ms.', 'I']);
export function collectNames() { for (const d of C.days) for (const [n] of d.listen.lines) if (/^[A-Z][a-z]+$/.test(n) && !['You', 'Client', 'Customer', 'Supplier', 'Manager', 'Doctor', 'Guard', 'Woman', 'Man', 'Boss', 'Friend', 'Colleague', 'Host', 'Driver', 'Technician', 'Engineer'].includes(n)) NAMES.add(n); }
/** Words of a sentence for the ordering exercise, without the clue of the capital letter and full stop. */
export function tiles(s) {
  const t = s.replace(/[.?!]+$/, '').split(' ');
  if (!NAMES.has(t[0].replace(/'s$|,$/, '')) && !/^I('|$)/.test(t[0]) && !/^[A-Z]{2}/.test(t[0])) t[0] = t[0][0].toLowerCase() + t[0].slice(1);
  return t;
}

const G_CAT = { o: 'Sentence structure' };
const tagG = (l, it) => ({ ...it, ref: { k: 'g', id: l.id }, lv: l.lv, sk: 'grammar', cat: G_CAT[it.t] || 'Grammar' });
/** The items of one of the three parts of a grammar lesson. Part 2 is the quiz. */
export const grammarItems = (id, part) => { const l = lesson(id); return [[0, 4], [4, 8], [8, 13]].map(([a, b]) => l.items.slice(a, b))[part].map(x => tagG(l, x)); };
/** New practice built from the examples and common mistakes of a lesson. */
export function extraGrammar(id, n = 8, rand = Math.random) {
  const l = lesson(id), why = l.en[0], out = [];
  for (const [bad, good] of l.x) {
    if (/[()"/→]/.test(bad + good) || bad.length > 90) continue;
    out.push({ t: 'm', q: 'Which sentence is correct?', o: [good, bad], why }, { t: 'e', q: bad, a: [good], why });
  }
  for (const s of [...l.ex, ...l.bx]) { const k = s.split(' ').length; if (k >= 4 && k <= 11 && !/[.?!"] ?\S*[A-Z]/.test(s.slice(1)) && !/["(/→]/.test(s)) out.push({ t: 'o', q: '', a: [s], why }); }
  return sample(out, n, rand).map(x => tagG(l, x));
}
export const reviewGrammar = (id, n = 5) => sample([...lesson(id).items.map(x => tagG(lesson(id), x)), ...extraGrammar(id, 4)], n);
/** Short daily quiz: words of the day, sentence building and one grammar item. */
export function dailyQuiz(d, hard) {
  const x = day(d), rand = Math.random, w = shuffle(x.words);
  const items = wordQuiz(w.slice(0, 4), { hard, rand });
  const ord = w.map(id => MAKE.order(word(id))).find(Boolean);
  if (ord && !items.some(i => i.t === 'o')) items.push(ord);
  items.push(...sample(grammarItems(...x.gram), 1));
  return items;
}
export const comp = (q, sk, lv) => q.map(x => ({ t: 'm', ...x, sk, lv, cat: 'Comprehension', why: x.why || '' }));
/** Expressions and dialogue questions of a business topic. */
export function businessQuiz(id) {
  const t = topic(id), pool = C.topics.filter(x => x.mod === t.mod && x.id !== id).flatMap(x => x.x);
  const biz = x => ({ cat: 'Business communication', ref: { k: 'b', id }, ...x });
  return [...sample(t.x, 4).map(([en, a]) => biz({ t: 'm', q: `Which expression fits? ${a}`, o: [en, ...sample([...t.x.filter(y => y[0] !== en), ...pool], 3).map(y => y[0])], say: en, why: `${en} = ${a}`, mixed: true })),
    ...t.x.filter(([en]) => en.split(' ').length >= 5 && en.split(' ').length <= 10 && !en.includes('...')).slice(0, 2).map(([en, a]) => biz({ t: 'o', q: '', a: [en], why: a, say: en }))];
}
/** Exercises that target the student's open mistakes, plus fresh items on the same words and lessons. */
export function mistakeItems(list, n = 10) {
  const own = list.filter(m => m.item).slice(0, n).map(m => ({ ...m.item, mistake: m.id }));
  const seen = new Set(), extra = [];
  for (const m of list) {
    const key = m.ref && m.ref.k + m.ref.id; if (!key || seen.has(key)) continue; seen.add(key);
    if (m.ref.k === 'g') extra.push(...extraGrammar(m.ref.id, 2));
    if (m.ref.k === 'w' && C.byId.has(m.ref.id)) extra.push(...wordQuiz([m.ref.id], { hard: 1 }));
  }
  return [...own, ...extra.slice(0, Math.max(3, n - own.length))].slice(0, n + 3);
}
