// Reusable learning blocks: quiz, word card, flashcards, listening, reading, speaking and writing.
import { h, fill, ar, arx, shuffle, pct, cap, dstr, toast, dialog, plural } from './util.js';
import { S, put, setting } from './db.js';
import { word, C, lesson, textLevel } from './content.js';
import * as E from './engine.js';
import * as A from './audio.js';
import { check, parts, sentence, compare } from './answers.js';
import { MAKE, tiles, locate } from './items.js';
import { next, until, status } from './srs.js';
import { checkText, facts } from './writing-check.js';
import { icon } from './icons.js';

export const btn = (label, onclick, kind = '', attrs) => h('button.btn', { class: kind, type: 'button', onclick, ...attrs }, label);
/** A round "listen" button. Disabled look with an explanation when the browser has no English voice. */
export const sayBtn = (text, label = 'Listen', opt) => h('button.say', { type: 'button', 'aria-label': `${label}: ${text}`, onclick: async e => {
  e.stopPropagation(); if (!A.canSpeak()) return toast('This browser has no English voice installed. Use the written pronunciation instead.');
  await A.say(text, opt);
} }, icon('sound'));
export const bar = (value, label) => h('div.bar', { role: 'progressbar', 'aria-valuenow': Math.round(value), 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-label': label || 'Progress' }, h('i', { style: `width:${Math.min(100, value)}%` }));
export const empty = (text, arText, action) => h('div.empty', {}, h('p', {}, text), ar(arText), action);

// ---------- quiz ----------
/**
 * Run a list of items one at a time with immediate feedback.
 * Wrong items come back once at the end; the repeat isn't scored.
 */
export function quiz(items, { onDone, log = true, summary = true, label = 'Question' } = {}) {
  const root = h('div.quiz'), queue = items.map(x => ({ ...x })); let i = 0, ok = 0, n = 0;
  if (!queue.length) { setTimeout(() => onDone?.({ ok: 0, n: 0 })); return h('p', {}, 'No exercises here yet.'); }
  const show = () => {
    const it = queue[i];
    const next = () => { i++; i < queue.length ? show() : end(); };
    fill(root, h('div.qhead', {}, h('span', {}, it.retry ? 'Once more' : `${label} ${Math.min(i + 1, items.length)} of ${items.length}`), bar(100 * i / queue.length)),
      question(it, res => {
        if (!it.retry) {
          n++; if (res.ok) ok++;
          if (log) E.answer(it, res.ok, res.user, res.near);
          if (!res.ok) queue.push({ ...it, retry: true });
        }
      }, next));
  };
  const end = () => {
    if (!summary) return onDone?.({ ok, n });
    fill(root, h('div.result', {}, h('p.big', {}, `${ok} of ${n}`), h('p', {}, ok === n ? 'All right at the first attempt.' : ok / n >= 0.7 ? 'Good. The ones you missed are saved in My Mistakes.' : 'This one needs another look. Your mistakes are saved, and they will come back in short practice sets.'),
      btn('Continue', () => onDone?.({ ok, n }), 'primary')));
    root.querySelector('button').focus();
  };
  show(); return root;
}
const ASK = { m: '', g: 'Write the missing words.', t: 'Complete the second sentence so that it means the same.', e: 'There is a mistake here. Correct the sentence.', o: 'Put the words in the right order.', w: 'Write this in English.' };
const ASK_AR = { g: 'اكتب الكلمة الناقصة.', t: 'كمّل الجملة التانية بنفس المعنى.', e: 'في غلطة هنا. صلّح الجملة.', o: 'رتّب الكلمات.', w: 'اكتبها بالإنجليزي.' };
function gapText(q) { const [a, ...b] = q.split('___'); return b.length ? [a, h('span.gap', { 'aria-label': 'gap' }, '     '), b.join('___')] : [q]; }

/** One question with its answer controls and feedback. */
export function question(it, onAnswer, onNext, { quiet } = {}) {
  const box = h('div.q'), foot = h('div.foot'), p = parts(it.q || ''); let locked = false;
  const settle = (ok, user, near) => {
    if (locked) return; locked = true;
    const right = it.t === 'm' ? it.o[0] : it.a[0], full = it.t === 'm' ? right : sentence(it, right);
    onAnswer({ ok, user, near }); if (quiet) return onNext();
    const nx = btn('Next', onNext, 'primary');
    fill(foot, h('div.fb', { class: ok ? 'ok' : 'no', role: 'status' },
      h('strong', {}, ok ? 'Right' : near ? 'Almost: check the spelling' : 'Not quite'),
      !ok && h('p.right', {}, it.rtl ? arx(full) : full, !it.rtl && it.t !== 'm' ? sayBtn(full) : null),
      it.why && (/^[\u0600-\u06FF]/.test(it.why) ? arx(it.why, 'p') : h('p', {}, it.why)),
      ok && it.say ? h('p.row', {}, sayBtn(it.say), h('span.dim', {}, 'Say it out loud once.')) : null), nx);
    nx.focus({ preventScroll: true }); foot.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  if (ASK[it.t]) box.append(h('p.ask', {}, ASK[it.t]), ar(ASK_AR[it.t]) || '');
  if (it.t === 'm') {
    if (it.hear) box.append(h('div.row', {}, sayBtn(it.hear), h('p.qt', {}, it.q)), A.canSpeak() ? '' : h('p.dim', {}, `No voice here. It is pronounced ${word(it.ref.id).ipa}.`));
    else box.append(h('p.qt', {}, gapText(it.q)));
    const list = h('div.opts');
    for (const o of shuffle(it.o)) list.append(h('button.opt', { type: 'button', class: it.rtl ? 'arx' : '', dir: it.rtl ? 'rtl' : null, onclick: e => {
      if (locked) return; const ok = o === it.o[0];
      for (const b of list.children) { b.disabled = true; if (b.textContent === it.o[0]) b.classList.add('good'); }
      if (!ok) e.currentTarget.classList.add('bad');
      settle(ok, o);
    } }, o));
    box.append(list); if (quiet) foot.append(btn('I don\'t know', () => settle(false, ''), 'ghost'));
  } else if (it.t === 'o') {
    const all = shuffle(tiles(it.a[0]).map((w, i) => ({ w, i }))), line = h('div.line', { 'aria-label': 'Your sentence', 'aria-live': 'polite' }), bank = h('div.bank');
    const go = btn('Check', () => { const u = [...line.children].map(b => b.textContent).join(' '); if (line.children.length < all.length) return toast('Use all the words.'); settle(check(it, u).ok, u); }, 'primary');
    for (const t of all) { const b = h('button.tile', { type: 'button', onclick: () => { if (locked) return; (b.parentNode === bank ? line : bank).append(b); } }, t.w); bank.append(b); }
    box.append(line, bank); foot.append(go);
  } else {
    if (it.t === 'w') box.append(h('p.qt', {}, arx(it.ask)), h('p.dim', {}, it.clue));
    if (p.given && it.t !== 'e') box.append(h('p.given', {}, p.given));
    if (it.t !== 'w') box.append(h('p.qt', {}, it.t === 'e' ? it.q : gapText(p.prompt)));
    if (p.hint && it.t !== 'e') box.append(h('p.dim', {}, p.hint));
    const long = it.t === 'e' || it.t === 't';
    const inp = h(long ? 'textarea' : 'input', { rows: long ? 2 : null, class: 'field', 'aria-label': 'Your answer', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: 'false', enterkeyhint: 'done', value: it.t === 'e' ? it.q : '',
      onkeydown: e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); submit(); } } });
    const submit = () => {
      if (locked) return; if (!inp.value.trim() || (it.t === 'e' && inp.value.trim() === it.q.trim())) return toast(it.t === 'e' ? 'Change the sentence first.' : 'Write an answer first.');
      const r = check(it, inp.value); inp.readOnly = true; inp.classList.add(r.ok ? 'good' : 'bad'); settle(r.ok, inp.value.trim(), r.near);
    };
    box.append(inp);
    foot.append(btn(quiet ? 'Save answer' : 'Check', submit, 'primary'), btn('I don\'t know', () => { inp.readOnly = true; settle(false, ''); }, 'ghost'));
    setTimeout(() => inp.isConnected && matchMedia('(hover: hover)').matches && inp.focus());
  }
  return h('div', {}, box, foot);
}

// ---------- words ----------
const lvTag = w => h('span.tag', {}, `${w.lv || 'My word'}`);
/** Everything the course knows about a word. */
/**
 * Arabic help fades with the course. Stage 1 explains synonyms and opposites in Arabic, stage 2 gives the
 * Arabic meaning with an English explanation, and stage 3 keeps all the Arabic behind one button.
 */
export function wordCard(w, { compact } = {}) {
  const stage = E.stageOf(w.d)?.n, first = stage === 1, tap = stage === 3 && !compact;
  const row = (label, arLabel, v) => v && v.length ? h('div.kv', {}, h('dt', {}, label, first && ar(arLabel, 'span')), h('dd', {}, v)) : null;
  const related = (words, info) => words?.map((x, i) => h('div.rel', {}, h('p', {}, h('b', { lang: 'en' }, x), ' ', ar(info?.[i]?.[0], 'span')),
    info?.[i] && (first ? ar(info[i][1]) : h('p.when', {}, cap(info[i][1])))));
  const card = h('article.word', { class: tap ? 'tap' : '' },
    h('header', {}, h('div', {}, h('h2.lemma', { lang: 'en' }, w.w), h('p.dim', {}, [w.pos, w.past && `past: ${w.past}`].filter(Boolean).join(' · '))), sayBtn(w.w)),
    h('p.pron', {}, w.ipa && h('span', {}, w.ipa), w.say && arx(w.say), lvTag(w)),
    arx(w.ar, 'p.mean'), h('p.def', {}, cap(w.de)),
    tap && btn('Show the Arabic', e => { card.classList.remove('tap'); e.currentTarget.remove(); }, 'ghost'),
    w.ex && h('div.eg', {}, h('p', {}, w.ex, ' ', sayBtn(w.ex, 'Listen to the example')), w.exAr && ar(w.exAr)),
    w.bx && h('div.eg', {}, h('span.lab', {}, 'At work'), h('p', {}, w.bx, ' ', sayBtn(w.bx, 'Listen to the example'))),
    !compact && h('dl', {}, row('Goes with', 'بتيجي مع', w.co?.length && w.co.join(' · ')), row('Similar', 'مرادف', related(w.sy, w.syn)), row('Opposite', 'العكس', related(w.an, w.ann)),
      row('Common mistake', 'غلطة شائعة', w.x?.length === 2 && [h('s', {}, w.x[0]), h('br'), h('b', {}, w.x[1])]), row('How to use it', 'إزاي تستخدمها', w.no && [h('p', {}, w.no), ar(w.noAr)])));
  return card;
}
/** Teach new words one by one, then check them at once. */
export function learnWords(ids, onDone) {
  const root = h('div'); let i = 0; const learned = [];
  const show = () => {
    if (i >= ids.length) return test();
    const w = word(ids[i]);
    fill(root, h('div.qhead', {}, h('span', {}, `New word ${i + 1} of ${ids.length}`), bar(100 * i / ids.length)), wordCard(w),
      h('div.foot', {}, btn('Add to my words', () => { E.learn(w.id); learned.push(w.id); i++; show(); }, 'primary'), btn('I already know it', () => { E.learn(w.id, true); i++; show(); }, 'ghost')));
    scrollTo(0, 0);
  };
  const test = () => {
    if (!learned.length) return onDone();
    const hard = E.challenge();
    fill(root, h('p.ask', {}, 'Now remember them.'), quiz(shuffle(learned).map((id, k) => (hard >= 0 && k % 2 ? MAKE.gap(word(id), Math.random) : null) || MAKE.meaning(word(id), Math.random)), { summary: false, onDone }));
    scrollTo(0, 0);
  };
  show(); return root;
}

/** Flashcards with four grades. In practice mode only "Again" changes the schedule. */
export function flashcards(ids, { onDone, practice } = {}) {
  const root = h('div.flash'), queue = [...ids], total = ids.length; let seen = 0; const tally = { again: 0, hard: 0, good: 0, easy: 0 };
  const onKey = e => { if (!root.isConnected) return removeEventListener('keydown', onKey); if (e.target.matches('input,textarea') || document.querySelector('dialog[open]')) return;
    const b = root.querySelector(e.key === ' ' ? '[data-flip]' : `[data-k="${e.key}"]`); if (b) { e.preventDefault(); b.click(); } };
  addEventListener('keydown', onKey);
  const show = flipped => {
    if (!queue.length) {
      removeEventListener('keydown', onKey);
      return fill(root, h('div.result', {}, h('p.big', {}, plural(total, 'card')), h('p', {}, `Again ${tally.again} · Hard ${tally.hard} · Good ${tally.good} · Easy ${tally.easy}`), btn('Continue', () => onDone?.(tally), 'primary')));
    }
    const id = queue[0], w = word(id), c = S.cards.get(id);
    const g = grade => () => {
      tally[grade]++;
      if (!practice || grade === 'again') E.grade(id, grade); else { E.earn(id); E.log({ rev: 1 }); }
      queue.shift(); if (grade === 'again') queue.splice(Math.min(4, queue.length), 0, id); else seen++;
      show();
    };
    const face = flipped
      ? h('div.card.back', {}, wordCard(w, { compact: true }), c.note && h('p.note', {}, c.note))
      : h('button.card.front', { type: 'button', 'data-flip': 1, onclick: () => show(true), 'aria-label': `${w.w}. Show the meaning` }, h('span.lemma', { lang: 'en' }, w.w), setting('cardIpa') && w.ipa && h('span.dim', {}, w.ipa), h('span.hint', {}, 'Tap to see the meaning'));
    fill(root, h('div.qhead', {}, h('span', {}, `${seen + 1 > total ? total : seen + 1} of ${total}`), bar(100 * seen / total), !flipped && sayBtn(w.w), favBtn(id)), face,
      flipped ? h('div.grades', {}, [['again', 'Again', 'I forgot it'], ['hard', 'Hard', 'Difficult'], ['good', 'Good', 'I understand it'], ['easy', 'Easy', 'I know it well']].map(([k, l, t], n) =>
        h('button', { type: 'button', class: k, 'data-k': n + 1, onclick: g(k), title: t }, h('b', {}, l), h('small', {}, practice && k !== 'again' ? 'practice' : k === 'again' ? 'this session' : until(next(c, k).ivl))))) : h('div.foot', {}, btn('Show the meaning', () => show(true), 'primary', { 'data-flip': 1 })));
  };
  show(); return root;
}
export function favBtn(id) {
  const b = h('button.fav', { type: 'button', onclick: () => { const c = S.cards.get(id); if (!c) { E.learn(id); } const x = S.cards.get(id); put('cards', { ...x, fav: !x.fav }); draw(); } });
  const draw = () => { const f = !!S.cards.get(id)?.fav; b.classList.toggle('on', f); b.setAttribute('aria-pressed', f); b.setAttribute('aria-label', f ? 'Remove from favourites' : 'Add to favourites'); fill(b, icon('star')); };
  draw(); return b;
}

// ---------- text with tappable words ----------
let formIndex = null;
function lookup(token) {
  if (!formIndex) { formIndex = new Map(); for (const w of C.words) if (!w.w.includes(' ')) formIndex.set(w.w.toLowerCase(), w); }
  const t = token.toLowerCase().replace(/[’']s$/, '');
  for (const c of [t, t.replace(/s$/, ''), t.replace(/es$/, ''), t.replace(/ies$/, 'y'), t.replace(/ed$/, ''), t.replace(/d$/, ''), t.replace(/ied$/, 'y'), t.replace(/ing$/, ''), t.replace(/ing$/, 'e'), t.replace(/(.)\1(ed|ing)$/, '$1')]) if (formIndex.has(c)) return formIndex.get(c);
  return C.words.find(w => w.past && w.past.toLowerCase() === t);
}
export async function wordDialog(w) {
  const has = S.cards.has(w.id);
  const r = await dialog(w.w, wordCard(w), [{ label: 'Close', value: null }, ...(has ? [] : [{ label: 'Add to my words', value: 'add', kind: 'primary' }])]);
  if (r) { E.learn(w.id); toast(`“${w.w}” is in your review queue.`); }
}
/** A paragraph in which course words can be tapped. The words of the lesson are underlined. */
export function richText(text, dayWords = []) {
  const p = h('p'), marks = [];
  for (const w of dayWords) { const at = locate(w.w, text); if (at && !marks.some(m => at.at < m.end && at.at + at.form.length > m.at)) marks.push({ at: at.at, end: at.at + at.form.length, w, main: true }); }
  for (const m of text.matchAll(/[A-Za-z’']+(?:-[a-z]+)?/g)) { const w = m[0].length > 3 && lookup(m[0]); if (w && !marks.some(x => m.index < x.end && m.index + m[0].length > x.at)) marks.push({ at: m.index, end: m.index + m[0].length, w }); }
  marks.sort((a, b) => a.at - b.at); let i = 0;
  for (const m of marks) { p.append(text.slice(i, m.at), h('button.tw', { type: 'button', class: m.main ? 'main' : '', onclick: () => wordDialog(m.w) }, text.slice(m.at, m.end))); i = m.end; }
  p.append(text.slice(i)); p.found = marks.map(m => m.w); return p;
}

// ---------- listening ----------
/** Audio controls for a dialogue. `lines` are [[speaker, text]]. */
export function player(lines, { onEnd, onLine } = {}) {
  let on = false, at = 0; const box = h('div.player');
  if (!A.canSpeak()) {
    const w = h('p.warn', {}, 'No English voice was found in this browser, so there is no audio here. Read the transcript instead, slowly and out loud.');
    setTimeout(() => { if (A.canSpeak() && box.isConnected) build(); }, 1200); box.append(w); return box;
  }
  function build() {
    const rate = h('select', { 'aria-label': 'Speed' }, [['0.75', 'Slow'], ['0.9', 'Careful'], ['1', 'Normal'], ['1.15', 'Fast']].map(([v, l]) => h('option', { value: v }, l)));
    rate.value = E.challenge() < 0 ? '0.75' : E.challenge() > 0 ? '1' : '0.9';
    const main = btn('', () => toggle(), 'primary'), pos = h('span.dim');
    const draw = () => { fill(main, icon(on ? 'stop' : 'play'), on ? 'Stop' : at ? 'Continue' : 'Play'); pos.textContent = `Line ${Math.min(at + 1, lines.length)} of ${lines.length}`; };
    async function toggle() {
      if (on) { on = false; A.stop(); return draw(); }
      on = true; draw();
      const done = await A.play(lines, { from: at, rate: +rate.value, onLine: i => { at = i; draw(); onLine?.(i); } });
      if (!on) return;
      on = false; if (done) { at = 0; onLine?.(-1); onEnd?.(); } else toast('The audio stopped. Tap Continue to go on.'); draw();
    }
    fill(box, main, btn('From the start', () => { A.stop(); on = false; at = 0; toggle(); }, 'ghost'), rate, pos); draw();
  }
  build(); return box;
}
export const transcript = (lines, words = []) => h('div.script', {}, lines.map(([n, t]) => h('div.ln', {}, h('b', {}, n), richText(t, words), sayBtn(t, 'Listen to this line'))));

/** The six steps of a listening lesson. x = {title, type, lines, q, ex, lv, words} */
export function listening(x, onDone) {
  const root = h('div'); let step = 0; const res = { ok: 0, n: 0 };
  const names = ['Listen', 'Questions', 'Transcript', 'Phrases', 'Repeat', 'Summary'];
  const pick = [...x.lines].filter(l => { const n = l[1].split(' ').length; return n >= 5 && n <= 16; }).slice(0, 3);
  const steps = [
    () => [h('p', {}, 'Listen once or twice without reading. Try to understand who is speaking and what they want.'), ar('اسمع مرة أو اتنين من غير ما تقرا. حاول تفهم مين بيتكلم وعايز إيه.'), player(x.lines), A.canSpeak() ? null : transcript(x.lines, x.words), nextBtn('To the questions')],
    () => [player(x.lines), quiz(E.shuffle(x.q).map(q => ({ t: 'm', from: x.title, ...q, sk: 'listening', lv: x.lv, cat: 'Comprehension' })), { summary: false, onDone: r => { Object.assign(res, r); go(2); } })],
    () => { const t = transcript(x.lines, x.words); return [h('p', {}, 'Listen again and follow the text. Tap a word to see its meaning.'), player(x.lines, { onLine: i => { [...t.children].forEach((c, k) => c.classList.toggle('now', k === i)); } }), t, nextBtn('To the expressions')]; },
    () => [h('ul.phr', {}, (x.ex || []).map(([en, a]) => h('li', {}, sayBtn(en), h('div', {}, h('b', {}, en), arx(a, 'p'))))), nextBtn('Repeat the lines')],
    () => [h('p', {}, 'Listen to each line, then say it yourself in the same rhythm.'), pick.map(l => repeat(l[1])), nextBtn('To the summary')],
    () => { const t = h('textarea.field', { rows: 4, 'aria-label': 'Your summary', placeholder: 'They talked about…' }); return [h('p', {}, 'Write two or three sentences: what was it about, and how did it end?'), ar('اكتب جملتين أو تلاتة: الموضوع كان إيه وخلص على إيه؟'), t, h('div.foot', {}, btn('Finish', async () => {
      if (t.value.trim().split(/\s+/).length < 5) return toast('Write at least one full sentence.');
      const f = checkText(t.value); if (f.length) await reviewFindings(f);
      put('writings', { id: 'l' + Date.now(), date: dstr(), kind: 'summary', title: x.title, text: t.value.trim() }); onDone(res);
    }, 'primary'))]; }];
  const nextBtn = l => h('div.foot', {}, btn(l, () => go(step + 1), 'primary'));
  const go = s => { A.stop(); step = s; fill(root, h('p.kicker', {}, x.type), h('h2', {}, x.title), h('ol.steps', {}, names.map((n, i) => h('li', { class: i === s ? 'on' : i < s ? 'ok' : '', 'aria-current': i === s ? 'step' : null }, n))), steps[s]()); scrollTo(0, 0); };
  go(0); return root;
}

/** Say a sentence after the model. Compares what the browser heard with the text; this is not a pronunciation score. */
export function repeat(text, { tip } = {}) {
  const out = h('div.heard', { 'aria-live': 'polite' }), row = h('div.row');
  let stop = null, url = null;
  const mic = A.canHear() && btn([icon('mic'), 'Say it'], () => {
    if (stop) { stop(); return; }
    fill(out, h('p.dim', {}, 'Listening… speak now.')); mic.classList.add('live'); let last = '';
    stop = A.hear({ onText: t => { last = t; fill(out, h('p.dim', {}, t)); }, onEnd: err => {
      stop = null; mic.classList.remove('live'); if (!last) return fill(out, h('p.warn', {}, A.HEAR_ERR[err] || A.HEAR_ERR['no-speech']));
      const r = compare(text, last);
      fill(out, h('p', {}, r.words.map(w => [h('span', { class: w.ok ? 'hit' : 'miss' }, w.w), ' '])), h('p.dim', {}, `The browser understood ${r.hit} of ${r.total} words. It can mishear, so trust your ear too.`),
        r.hit < r.total && btn('Save these words to practise', () => { E.addMistake({ wrong: last, right: text, q: 'Say this sentence', why: `Not understood: ${r.words.filter(w => !w.ok).map(w => w.w).join(', ')}`, cat: 'Pronunciation', item: null }); toast('Saved in My Mistakes.'); }, 'ghost small'));
    } });
  }, 'ghost');
  const rec = A.canRecord() && btn([icon('rec'), 'Record'], async () => {
    if (rec.stop) { url = await rec.stop(); rec.stop = null; rec.classList.remove('live'); fill(rec, icon('rec'), 'Record again'); fill(out, h('audio', { controls: true, src: url }), h('p.dim', {}, 'Compare it with the model. The recording is not saved.')); return; }
    try { rec.stop = await A.record(); rec.classList.add('live'); fill(rec, icon('stop'), 'Stop'); } catch { fill(out, h('p.warn', {}, A.HEAR_ERR['not-allowed'])); }
  }, 'ghost');
  row.append(sayBtn(text), ...[mic, rec].filter(Boolean));
  return h('div.repeat', {}, h('p.qt', {}, text), tip, row, !mic && !rec && h('p.dim', {}, 'This browser gives no access to a microphone here. Listen and repeat out loud.'), out);
}

// ---------- reading ----------
export function reading(x, onDone) {
  const words = [], body = x.body.map(t => { const p = richText(t, x.words); words.push(...p.found); return p; }), root = h('div');
  const uniq = [...new Set([...(x.words || []).filter(w => words.includes(w)), ...words])];
  const n = x.body.join(' ').split(/\s+/).length;
  fill(root, h('p.kicker', {}, `${x.type} · ${n} words · about ${Math.max(1, Math.round(n / 130))} min`), h('h2', {}, x.title), h('div.read', {}, body), h('p.dim', {}, 'Tap an underlined word to see its meaning.'),
    h('details', {}, h('summary', {}, `Vocabulary in this text (${uniq.length})`), h('ul.phr', {}, uniq.map(w => h('li', {}, sayBtn(w.w), h('button.link', { type: 'button', onclick: () => wordDialog(w) }, h('b', {}, w.w)), arx(w.ar))))),
    h('div.foot', {}, btn('Answer the questions', e => { e.currentTarget.parentNode.replaceWith(h('section', {}, h('h3', {}, 'Questions'), quiz(E.shuffle(x.q).map(q => ({ t: 'm', from: x.title, ...q, sk: 'reading', lv: x.lv, cat: 'Comprehension' })), { onDone }))); }, 'primary')));
  return root;
}

// ---------- self-assessment ----------
export const RUBRIC = {
  write: [['Task', 'I answered every part of the question.'], ['Order', 'Each paragraph has one idea, and the ideas follow each other.'], ['Vocabulary', 'I used precise words, not only “good” or “thing”.'], ['Grammar', 'My tenses and verb forms are right.'], ['Tone', 'It fits the reader: polite, clear and not too direct.']],
  speak: [['Task', 'I said everything the task asked for.'], ['Flow', 'I kept going without long pauses.'], ['Vocabulary', 'I found the words I needed.'], ['Grammar', 'My tenses were right most of the time.'], ['Clarity', 'A listener would have understood me at the first attempt.']]
};
const SCALE = ['Not yet', 'Partly', 'Mostly', 'Yes'];
export function selfRate(kind, onDone, label = 'Save') {
  const v = {};
  return h('section.rubric', {}, h('h3', {}, 'Rate yourself honestly'), h('p.dim', {}, 'This is your own judgement. The app has no automatic score for speaking or writing.'), ar('ده تقييمك أنت لنفسك. التطبيق مش بيصحح الكلام أو الكتابة أوتوماتيك.'),
    RUBRIC[kind].map(([k, t]) => { const g = h('div.seg', { role: 'group', 'aria-label': k }); SCALE.forEach((s, i) => g.append(h('button', { type: 'button', 'aria-pressed': 'false', onclick: e => { v[k] = i; for (const b of g.children) b.setAttribute('aria-pressed', b === e.currentTarget); } }, s))); return h('div.rate', {}, h('b', {}, k), h('p', {}, t), g); }),
    h('div.foot', {}, btn(label, () => { if (Object.keys(v).length < RUBRIC[kind].length) return toast('Rate all five points first.'); onDone(Math.round(100 * Object.values(v).reduce((a, b) => a + b, 0) / (RUBRIC[kind].length * 3)), v); }, 'primary')));
}
async function reviewFindings(list) {
  const r = await dialog('Check these places', h('div', {}, h('p.dim', {}, 'The offline checker knows common mistakes only. It can miss some, and it can be wrong.'), h('ul.finds', {}, list.map(f => h('li', {}, h('s', {}, f.wrong), ' → ', h('b', {}, f.right), h('p', {}, f.why || ''))))), [{ label: 'Ignore', value: null }, { label: 'Save to My Mistakes', value: 1, kind: 'primary' }]);
  if (r) { for (const f of list) E.addMistake({ wrong: f.sentence, right: f.sentence.replace(f.wrong, f.right), why: f.why, q: f.sentence, cat: f.cat, item: f.sentence.includes(f.wrong) && !f.right.includes('…') && f.right !== 'the past simple' ? { t: 'e', q: f.sentence, a: [f.sentence.replace(f.wrong, f.right)], why: f.why, cat: f.cat } : null }); toast('Saved in My Mistakes.'); }
}

// ---------- writing ----------
/** x = {id, title, q, model, words, kind} */
export function writing(x, onDone, { exam } = {}) {
  const key = 'draft:' + x.id, root = h('div'), old = S.kv.get(key)?.v || '';
  const t = h('textarea.field.tall', { rows: 9, 'aria-label': 'Your text', spellcheck: 'true', lang: 'en', value: old, placeholder: 'Write here. It is saved while you type.' }), info = h('p.dim');
  let timer; const upd = () => { const f = facts(t.value); info.textContent = `${plural(f.words, 'word')} · ${plural(f.sentences, 'sentence')}`; };
  t.addEventListener('input', () => { upd(); clearTimeout(timer); timer = setTimeout(() => put('kv', { id: key, v: t.value }), 400); }); upd();
  const finish = async () => {
    const f = facts(t.value); if (f.words < 15) return toast('Write at least 15 words first.');
    clearTimeout(timer); const finds = checkText(t.value), used = (x.words || []).filter(w => locate(w.w, t.value));
    const after = h('div', {}, h('h3', {}, 'Your text'), h('p.mine', {}, t.value),
      h('p', {}, `${plural(f.words, 'word')}, about ${f.avg} per sentence. Linking words: ${f.links.length ? f.links.join(', ') : 'none found'}.`), x.words?.length ? h('p', {}, used.length ? `Lesson words you used: ${used.map(w => w.w).join(', ')}.` : 'You used none of the lesson words. Try to add one or two next time.') : null,
      h('h3', {}, finds.length ? 'Check these places' : 'No common mistakes found'), h('p.dim', {}, 'The offline checker knows frequent patterns only, so compare with the model as well.'),
      finds.length ? h('ul.finds', {}, finds.map(m => h('li', {}, h('s', {}, m.wrong), ' → ', h('b', {}, m.right), h('p', {}, m.why || '')))) : null,
      finds.length && !exam ? btn('Look at them and save to My Mistakes', () => reviewFindings(finds), 'ghost') : null,
      h('h3', {}, 'A model answer'), h('div.model', {}, x.model.split('\n').map(l => h('p', {}, l))), sayBtn(x.model, 'Listen to the model'),
      btn('Copy my text and the task', async () => { try { await navigator.clipboard.writeText(`Please correct my English and explain my mistakes briefly.\n\nTask: ${x.q}\n\nMy text:\n${t.value}`); toast('Copied. You can paste it to a teacher, a colleague or any free assistant.'); } catch { toast('Copying is not allowed in this browser.'); } }, 'ghost small'),
      selfRate('write', (score, detail) => { put('writings', { id: 'w' + Date.now(), date: dstr(), kind: x.kind || 'task', ref: x.id, title: x.title || x.q.slice(0, 60), q: x.q, text: t.value.trim(), score, detail }); S.kv.has(key) && put('kv', { id: key, v: '' }); E.log({ items: 1, right: 1 }); onDone(score); }, 'Save and finish'));
    fill(root, h('p.kicker', {}, 'Writing'), h('p.task', {}, cap(x.q)), after); scrollTo(0, 0);
  };
  fill(root, h('p.kicker', {}, 'Writing'), h('p.task', {}, cap(x.q)), x.words?.length ? h('p.chips', {}, h('span.dim', {}, 'Try to use: '), x.words.slice(0, 6).map(w => h('button.chip', { type: 'button', onclick: () => wordDialog(w) }, w.w))) : null,
    h('details', {}, h('summary', {}, 'What makes a good answer'), h('ul', {}, RUBRIC.write.map(([k, d]) => h('li', {}, h('b', {}, k), ': ', d)))), t, info, h('div.foot', {}, btn('Check my text', finish, 'primary')));
  return root;
}

// ---------- speaking ----------
export const SPEAK_LEVELS = { 1: ['Guided', 'بمساعدة'], 2: ['Independent', 'لوحدك'], 3: ['Advanced discussion', 'نقاش متقدم'] };
const FRAMES = { 1: ['Start: say what happened or what it is.', 'Middle: give two details. When? Who? Why?', 'End: say the result, or how you feel about it.'], 2: ['State your main point in one sentence.', 'Support it with a reason and an example.', 'Close with a next step or a question.'], 3: ['Take a clear position and define your terms.', 'Give the strongest argument against it, and answer it.', 'Conclude with a nuance: when would you change your mind?'] };
const FOLLOW = { 1: ['What did you do after that?', 'What would you do differently next time?', 'How did the other person react?', 'Why was it important?'], 2: ['What would you say to a client who disagrees?', 'Can you give me an example with numbers?', 'What could go wrong with that?', 'How would you explain it to someone without a technical background?'], 3: ['What is the weakest point of your argument?', 'Who would lose if you were right?', 'How would a sceptical director answer you?', 'What evidence would change your mind?'] };
/** x = {id, q, lvl, words, phrases:[[en,ar]]} */
export function speaking(x, onDone) {
  const root = h('div'), lvl = x.lvl || 2, words = x.words || []; let secs = 0, timer = null, text = '';
  const clock = h('span.clock', {}, '0:00'), heard = h('div.heard', { 'aria-live': 'polite' }); let stopHear = null, stopRec = null, url = null;
  const tick = on => { clearInterval(timer); if (on) timer = setInterval(() => { if (!root.isConnected) return clearInterval(timer); secs++; clock.textContent = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`; }, 1000); };
  const live = b => (b.classList.add('live'), tick(true)), idle = b => (b.classList.remove('live'), tick(false));
  const plain = btn([icon('play'), 'Start timer'], () => { if (plain.classList.contains('live')) { idle(plain); fill(plain, icon('play'), 'Continue'); } else { live(plain); fill(plain, icon('stop'), 'Stop'); } }, 'primary');
  const mic = A.canHear() && btn([icon('mic'), 'Speak to text'], () => {
    if (stopHear) return stopHear();
    const before = text ? text + ' ' : ''; live(mic); fill(heard, h('p.dim', {}, 'Listening… speak now.'));
    stopHear = A.hear({ long: true, onText: t => { text = before + t; fill(heard, h('p', {}, text)); }, onEnd: err => { stopHear = null; idle(mic); if (!text) fill(heard, h('p.warn', {}, A.HEAR_ERR[err] || A.HEAR_ERR['no-speech'])); } });
  }, 'ghost');
  const rec = A.canRecord() && btn([icon('rec'), 'Record'], async () => {
    if (stopRec) { url = await stopRec(); stopRec = null; idle(rec); fill(rec, icon('rec'), 'Record again'); fill(heard, h('audio', { controls: true, src: url }), h('p.dim', {}, 'Listen to yourself. The recording is not saved.')); return; }
    try { stopRec = await A.record(); live(rec); fill(rec, icon('stop'), 'Stop'); } catch { fill(heard, h('p.warn', {}, A.HEAR_ERR['not-allowed'])); }
  }, 'ghost');
  const follow = FOLLOW[lvl][(x.q.length) % 4];
  const finish = async () => {
    if (stopHear) stopHear(); if (stopRec) { await stopRec(); stopRec = null; } tick(false); A.stop();
    if (secs < 10) { return toast('Speak for at least ten seconds first.'); }
    const finds = text ? checkText(text) : [], used = words.filter(w => locate(w.w, text));
    fill(root, h('p.kicker', {}, 'Speaking'), h('p.task', {}, cap(x.q)), text ? h('div', {}, h('h3', {}, 'What the browser heard'), h('p.mine', {}, text), used.length ? h('p', {}, `Lesson words you used: ${used.map(w => w.w).join(', ')}.`) : null, finds.length ? [h('h3', {}, 'Check these places'), h('ul.finds', {}, finds.map(m => h('li', {}, h('s', {}, m.wrong), ' → ', h('b', {}, m.right), h('p', {}, m.why || '')))), btn('Look at them and save to My Mistakes', () => reviewFindings(finds), 'ghost')] : null) : url ? h('audio', { controls: true, src: url }) : null,
      selfRate('speak', (score, detail) => { put('speaking', { id: 's' + Date.now(), date: dstr(), ref: x.id, q: x.q, lvl, secs, text, score, detail }); E.log({ items: 1, right: 1 }); onDone(score); }, 'Save and finish')); scrollTo(0, 0);
  };
  fill(root, h('p.kicker', {}, `Speaking · ${SPEAK_LEVELS[lvl][0]}`), h('p.task', {}, cap(x.q), ' ', sayBtn(x.q)),
    h('ol.frame', {}, FRAMES[lvl].map(f => h('li', {}, f))),
    words.length ? h('p.chips', {}, h('span.dim', {}, 'Useful words: '), words.slice(0, lvl === 1 ? 8 : 5).map(w => h('button.chip', { type: 'button', onclick: () => wordDialog(w) }, w.w))) : null,
    lvl < 3 && x.phrases?.length ? h('ul.phr', {}, x.phrases.slice(0, lvl === 1 ? 4 : 2).map(([en, a]) => h('li', {}, sayBtn(en), h('div', {}, h('b', {}, en), arx(a, 'p'))))) : null,
    h('p', {}, h('span.dim', {}, 'Follow-up question: '), follow),
    h('div.speakbox', {}, clock, h('p.dim', {}, `Aim for ${['30 to 60 seconds', '1 to 2 minutes', '2 to 3 minutes'][lvl - 1]}.`), h('div.row', {}, plain, mic, rec), heard),
    h('div.foot', {}, btn('I\'ve finished speaking', finish, 'primary')));
  return root;
}
/** Everything a view needs to start one of the tasks of a day. */
export function dayTask(d, kind) {
  const x = C.days[d - 1], words = x.words.map(word), lv = textLevel(d), t = x.biz && C.topics[x.biz[0] - 1];
  if (kind === 'speak') return { id: 'd' + d, q: x.speak.q, lvl: x.speak.lvl, words, phrases: [...(x.listen.ex || []), ...(t ? t.x.slice(0, 2) : [])] };
  if (kind === 'write') return { id: 'd' + d, q: x.write.q, model: x.write.model, words, title: `Day ${d}: ${x.theme}` };
  if (kind === 'listen') return { ...x.listen, lv, words };
  return { ...x.read, lv, words };
}

// ---------- grammar ----------
export function grammarText(l, { full = true } = {}) {
  return h('div.gram', {}, h('p.kicker', {}, `Grammar · ${l.lv}`), h('h2', {}, l.title), arx(l.ar_title, 'p.sub'), l.en.map(p => h('p', {}, p)), h('div.arbox', {}, l.ar.map(p => ar(p))),
    full && [h('h3', {}, 'Examples'), h('ul.eglist', {}, l.ex.map(e => h('li', {}, e, ' ', sayBtn(e)))), h('h3', {}, 'At work'), h('ul.eglist', {}, l.bx.map(e => h('li', {}, e, ' ', sayBtn(e)))),
      h('h3', {}, 'Common mistakes'), h('ul.finds', {}, l.x.map(([b, g]) => h('li', {}, h('s', {}, b), h('br'), h('b', {}, g))))]);
}
export function grammarStep(id, part, items, onDone) {
  const l = lesson(id), root = h('div'), names = ['Learn', 'Practise', 'Quiz'];
  const start = () => { fill(root, h('details', {}, h('summary', {}, `Look at the explanation: ${l.title}`), grammarText(l)), quiz(items, { onDone: r => { E.finishGrammar(id, part, r.ok, r.n); onDone(r); } })); scrollTo(0, 0); };
  if (part === 0) fill(root, grammarText(l), h('div.foot', {}, btn('Start the exercises', start, 'primary')));
  else fill(root, h('p.kicker', {}, `Grammar · ${l.lv} · ${names[part] || 'Review'}`), h('h2', {}, l.title), h('p', {}, l.en[0]), ar(l.ar[0]), h('div.foot', {}, btn(part === 2 ? 'Start the quiz' : 'Start', start, 'primary')));
  return root;
}
export { status, pct };
