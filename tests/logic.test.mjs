// Run with: node --test tests/
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { check, same, sentence, compare } from '../docs/js/answers.js';
import { newCard, next, status } from '../docs/js/srs.js';
const J = f => JSON.parse(fs.readFileSync(new URL(`../docs/data/${f}.json`, import.meta.url)));
const G = J('grammar');

test('every model answer of every grammar exercise is accepted, in several typings', () => {
  const bad = [];
  for (const l of G) for (const it of l.items) if (it.a) for (const a of it.a) for (const v of [a, a.toLowerCase(), a.replace(/[.?!]$/, ''), a.replace(/'/g, '’'), sentence(it, a)])
    if (!check(it, v).ok) bad.push([l.id, it.t, it.q, v]);
  assert.deepEqual(bad, []);
});
test('the wrong sentence of a correction exercise is never accepted', () => {
  const bad = []; for (const l of G) for (const it of l.items) if (it.t === 'e' && check(it, it.q).ok) bad.push([l.id, it.q, it.a]);
  assert.deepEqual(bad, []);
});
test('wrong options of choice exercises differ from the right one', () => {
  for (const l of G) for (const it of l.items) if (it.o) for (const o of it.o.slice(1)) assert.notEqual(o, it.o[0]);
});
test('contractions', () => {
  assert(same("I didn't go", 'I did not go')); assert(same("He's left", 'He has left')); assert(same("I'd go", 'I would go')); assert(!same('I had go', 'I would go')); assert(!same('I go', 'I went'));
  assert(same('We organised it', 'We organized it')); assert(!check({ t: 'g', q: 'I ___ it. (send)', a: ['sent'] }, 'send').ok); assert(!check({ t: 'g', q: '___ it', a: ['sent'] }, ' ').ok);
});
test('a small typing slip is called spelling, a missing ending is not', () => {
  assert(check({ t: 'w', q: '', a: ['negotiate'] }, 'negociate').near); assert(!check({ t: 'g', q: 'She ___ it.', a: ['called'] }, 'call').near); assert(!check({ t: 'g', q: 'He ___ it.', a: ['wants'] }, 'want').near);
});
test('spaced repetition', () => {
  let c = newCard('x', '2026-01-01'); const iv = [];
  for (let i = 0; i < 6; i++) { c = next(c, 'good', c.due); iv.push(c.ivl); }
  assert.deepEqual(iv.slice(0, 2), [1, 3]); assert(iv.every((x, i) => !i || x > iv[i - 1])); assert.equal(status(c), 'mastered');
  const f = next(c, 'again', '2026-06-01'); assert.equal(f.due, '2026-06-01'); assert.equal(f.lapses, 1); assert.equal(status(f), 'forgotten');
  c = { ...c, ivl: 20 }; const g = (gr, k) => next(k, gr, '2026-06-01').ivl; assert(g('hard', c) <= g('good', c) && g('good', c) < g('easy', c));
  assert(g('good', { ...c, lapses: 4, ivl: 30 }) < g('good', { ...c, ivl: 30 }));
});
test('transcript comparison', () => { const r = compare("I'd like to order 40 cameras.", 'I would like order 40 cameras'); assert.deepEqual(r.words.filter(x => !x.ok).map(x => x.w), ['to']); });
test('content: 180 days, no repeated word, every day complete', () => {
  const V = J('vocabulary'), D = ['001-030', '031-060', '061-090', '091-120', '121-150', '151-180'].flatMap(c => J('days-' + c));
  assert.equal(D.length, 180); assert.equal(new Set(V.map(w => w.w.toLowerCase())).size, 1800);
  for (const d of D) { assert.equal(d.words.length, 10); assert(d.read.body.length && d.read.q.length >= 2 && d.listen.lines.length >= 4 && d.listen.q.length >= 2 && d.speak.q && d.write.q && d.write.model && d.gram && d.tip.text, 'day ' + d.d); }
  for (const w of V) for (const k of ['w', 'ar', 'de', 'ipa', 'say', 'pos', 'lv', 'ex', 'no', 'cat']) assert(w[k], w.w + ' ' + k);
});
test('content: every synonym and opposite has a meaning and says when to use it; Arabic explanations end after stage 1', () => {
  const arabic = /[\u0600-\u06FF]/;
  for (const w of J('vocabulary')) for (const [words, info] of [[w.sy, w.syn], [w.an, w.ann]]) {
    assert.equal((info || []).length, words.length, w.w);
    for (const [meaning, when] of info || []) { assert.match(meaning, arabic, w.w); assert.equal(arabic.test(when), w.d <= 60, `${w.w}: ${when}`); }
    if (w.d <= 60 && w.no) assert.match(w.noAr, arabic, w.w);
  }
});
