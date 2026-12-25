// Pure functions that decide whether a typed answer is right. No DOM and no storage, so they can be tested in Node.

const UK = [[/\b(\w{2,})isation(s?)\b/g, '$1ization$2'], [/\b(\w{3,})is(e|ed|es|ing)\b/g, (m, a, b) => IZE.has(a) ? a + 'iz' + b : m],
  [/\b(col|fav|lab|neighb|behavi|hon)our/g, '$1or'], [/\bcentre/g, 'center'], [/\bmetre/g, 'meter'], [/\blitre/g, 'liter'], [/\bcancelled\b/g, 'canceled'], [/\btravelled\b/g, 'traveled'], [/\bprogramme/g, 'program'], [/\bcheque/g, 'check'], [/\bfibre/g, 'fiber'], [/\bgrey\b/g, 'gray'], [/\blearnt\b/g, 'learned']];
const IZE = new Set(['organ', 'real', 'recogn', 'apolog', 'summar', 'final', 'priorit', 'minim', 'maxim', 'optim', 'author', 'emphas', 'custom', 'special', 'util', 'standard', 'critic', 'econom', 'categor', 'character']);

const clean = s => String(s).toLowerCase().replace(/[\u2018\u2019\u02BC`\u00B4]/g, "'").replace(/[\u201C\u201D"]/g, '')
  .replace(/[\u2013\u2014-]/g, ' ').replace(/(\d),(?=\d{3})/g, '$1').replace(/[.,!?;:()\u2026/]+(?=\s|$)|[!?;:()\u2026]/g, ' ').replace(/\s+/g, ' ').trim();

/** Every full form a phrase can stand for: "he'd" is both "he had" and "he would". */
export function forms(s) {
  let t = clean(s);
  for (const [a, b] of UK) t = t.replace(a, b);
  t = t.replace(/\bcan't\b|\bcan not\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not').replace(/n't\b/g, ' not')
    .replace(/\blet's\b/g, 'let us').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have').replace(/'ll\b/g, ' will').replace(/\bi'm\b/g, 'i am').replace(/\bcannot\b/g, 'can not');
  let out = [t];
  for (const [re, opts] of [[/'s\b/, ["\u0001", ' is', ' has']], [/'d\b/, [' had', ' would', ' did']]]) {
    let guard = 0;
    while (out.some(x => re.test(x)) && guard++ < 4) out = out.flatMap(x => re.test(x) ? opts.map(o => x.replace(re, o)) : [x]);
  }
  return new Set(out.map(x => x.replace(/\s+/g, ' ').trim()));
}
export function same(a, b) { const A = forms(a); for (const x of forms(b)) if (x && A.has(x)) return true; return false; }

export function distance(a, b) {
  const m = a.length, n = b.length; let p = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) { const c = [i]; for (let j = 1; j <= n; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = c; }
  return p[n];
}

/** Split a question into the part before the gap, after the gap, and its bracketed hint. */
export function parts(q) {
  let s = q, given = '';
  const arrow = s.indexOf('→'); if (arrow >= 0) { given = s.slice(0, arrow).trim(); s = s.slice(arrow + 1); }
  let hint = ''; s = s.replace(/\s*\(([^()]*)\)\s*$/, (m, x) => { hint = x; return ''; }).trim();
  const i = s.indexOf('___');
  return { given, hint, gap: i >= 0, pre: i >= 0 ? s.slice(0, i) : '', suf: i >= 0 ? s.slice(i + 3) : '', prompt: s };
}

/** Check a typed answer. Accepts the missing words or the whole sentence. */
export function check(item, user) {
  if (!user || !user.trim()) return { ok: false, near: false };
  const p = parts(item.q || ''), near = { d: Infinity };
  const wrap = x => p.gap && item.t !== 'e' ? [x, p.pre + x, x + p.suf, p.pre + x + p.suf] : [x];
  // Exercises about commas and semicolons: here the punctuation is the answer.
  if (item.t === 'e' && item.a.some(a => same(a, item.q))) {
    const strict = x => x.toLowerCase().replace(/[\u2018\u2019]/g, "'").replace(/[.?!]+\s*$/, '').replace(/\s+/g, ' ').trim();
    return { ok: item.a.some(a => strict(a) === strict(user)), near: false };
  }
  const U = wrap(user);
  for (const a of item.a) {
    const A = wrap(a);
    for (const u of U) for (const x of A) if (same(u, x)) return { ok: true, near: false };
    near.d = Math.min(near.d, distance(clean(user), clean(a)));
  }
  const len = Math.min(...item.a.map(a => a.length));
  return { ok: false, near: near.d <= (len > 9 ? 2 : 1) && len >= 4 && !item.a.some(a => tinyWords(user, a)) };
}
// "is" for "are", or a missing -s or -ed, is a grammar slip and not a spelling slip.
function tinyWords(u, a) {
  const x = clean(u).split(' '), y = clean(a).split(' ');
  if (x.length !== y.length) return true;
  return x.some((w, i) => w !== y[i] && (Math.min(w.length, y[i].length) < 4 || w.replace(/(ed|es|s|ing|d)$/, '') === y[i].replace(/(ed|es|s|ing|d)$/, '')));
}

/** The full sentence with an answer put in, for the mistakes list. */
export function sentence(item, ans) {
  const p = parts(item.q || '');
  if (!p.gap || item.t === 'e' || item.t === 'o') return cap1(ans);
  const u = ans.trim(), pre = p.pre.trim(), suf = p.suf.trim();
  const low = clean(u);
  const hasPre = pre && low.startsWith(clean(pre)) && clean(pre).length > 1, hasSuf = suf.length > 1 && low.endsWith(clean(suf)) && clean(suf);
  return cap1(((hasPre ? '' : pre + ' ') + u + (hasSuf ? '' : (/^[.,?!']/.test(suf) ? '' : ' ') + suf)).replace(/\s+/g, ' ').trim());
}
const cap1 = s => s ? s[0].toUpperCase() + s.slice(1) : s;

/** Split a word into units, each with every form it can stand for: "I'd" gives i + (had, would). */
function units(w) {
  const c = [...forms(w)].map(x => x.replace(/\u0001/g, " 's").split(' ').filter(Boolean)), n = Math.max(...c.map(x => x.length));
  return Array.from({ length: n }, (_, i) => new Set(c.map(x => x[i]).filter(Boolean)));
}
/** Word-by-word comparison of what was heard with the target sentence. */
export function compare(target, said) {
  const show = target.split(/\s+/).filter(w => clean(w)), T = [], Y = said.split(/\s+/).filter(w => clean(w)).flatMap(units);
  show.forEach((w, i) => units(w).forEach(u => T.push({ i, u })));
  const eq = (a, b) => { for (const x of a) if (b.has(x)) return true; return false; };
  const L = Array.from({ length: T.length + 1 }, () => new Array(Y.length + 1).fill(0));
  for (let i = T.length - 1; i >= 0; i--) for (let j = Y.length - 1; j >= 0; j--) L[i][j] = eq(T[i].u, Y[j]) ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const missed = new Set(); let i = 0, j = 0;
  while (i < T.length) { if (j < Y.length && eq(T[i].u, Y[j])) { i++; j++; } else if (j < Y.length && L[i][j + 1] >= L[i + 1][j]) j++; else missed.add(T[i++].i); }
  return { words: show.map((w, k) => ({ w, ok: !missed.has(k) })), hit: show.length - missed.size, total: show.length };
}
