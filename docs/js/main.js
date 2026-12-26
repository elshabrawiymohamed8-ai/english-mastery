// Start-up, routing and navigation.
import { h, fill, toast, dstr } from './util.js';
import { start, S, get, set, put, integrity, memoryOnly } from './db.js';
import { loadContent } from './content.js';
import { collectNames } from './items.js';
import * as E from './engine.js';
import * as A from './audio.js';
import { icon } from './icons.js';
import * as L from './views/learn.js';
import * as W from './views/words.js';
import * as Ac from './views/academy.js';
import * as T from './views/tests.js';
import * as R from './views/review.js';
import { settings, applySettings } from './views/settings.js';

const NAV = [['', 'home', 'Home'], ['daily', 'daily', 'Learn'], ['vocabulary', 'vocabulary', 'Vocabulary'], ['flashcards', 'flashcards', 'Flashcards'], ['grammar', 'grammar', 'Grammar'], ['business', 'business', 'Business English'], ['speaking', 'speaking', 'Speaking'], ['listening', 'listening', 'Listening'], ['reading', 'reading', 'Reading'], ['writing', 'writing', 'Writing'], ['tests', 'tests', 'Tests'], ['mistakes', 'mistakes', 'My Mistakes'], ['progress', 'progress', 'Progress'], ['settings', 'settings', 'Settings']];
const OWNER = { session: 'daily', do: 'daily', day: 'daily', plan: 'daily', word: 'vocabulary', cards: 'flashcards', pronunciation: 'speaking', test: 'tests', result: 'tests', report: 'progress' };
const VIEWS = { '': L.home, daily: L.daily, session: L.session, do: L.doPart, day: L.dayPage, plan: L.plan, vocabulary: W.vocabulary, word: W.wordPage, flashcards: W.flashHome, cards: W.cardsRun, grammar: (id, m) => id ? Ac.grammarPage(id, m) : Ac.grammar(), business: (id, p) => id ? Ac.businessPage(id, p) : Ac.business(), speaking: Ac.speaking, pronunciation: Ac.pronunciation, listening: Ac.listening, reading: Ac.reading, writing: Ac.writing, tests: T.tests, test: T.testPage, result: T.result, mistakes: (p, q) => p === 'practice' ? R.practice() : R.mistakes(p, q), progress: R.progress, report: R.report, settings };
const PARAMS = new Set(['vocabulary', 'listening', 'mistakes']);

const main = document.getElementById('main'), side = document.getElementById('side'), tabs = document.getElementById('tabs'), more = document.getElementById('more');
const link = ([to, ic, label]) => h('a', { href: '#/' + to, 'data-to': to }, icon(ic), h('span', {}, label));
function drawNav() {
  fill(side, h('p.brand', {}, 'English Mastery'), NAV.map(link));
  fill(tabs, ['', 'daily', 'flashcards', 'progress'].map(k => { const n = NAV.find(x => x[0] === k); return link([n[0], n[1], { flashcards: 'Cards' }[k] || n[2]]); }), h('button', { type: 'button', 'aria-expanded': 'false', onclick: e => { const o = more.toggleAttribute('data-open'); e.currentTarget.setAttribute('aria-expanded', o); } }, icon('more'), h('span', {}, 'More')));
  fill(more, NAV.filter(n => !['', 'daily', 'flashcards', 'progress'].includes(n[0])).map(link));
}
function render() {
  A.stop(); document.querySelectorAll('dialog').forEach(d => d.remove()); more.removeAttribute('data-open'); tabs.lastChild?.setAttribute('aria-expanded', 'false');
  const [path, q] = location.hash.replace(/^#\/?/, '').split('?'), [name, ...args] = path.split('/');
  let el = null;
  try { const v = VIEWS[name]; el = v && (PARAMS.has(name) ? v(args[0], new URLSearchParams(q)) : v(...args)); }
  catch (e) { console.error(e); el = h('div.empty', {}, h('h2', {}, 'This page could not be opened'), h('p', {}, 'Your progress is safe. Go back to the start, and run “Check my data” in Settings if it happens again.'), h('a.btn.primary', { href: '#/' }, 'Home')); }
  fill(main, el || h('div.empty', {}, h('h2', {}, 'There is no such page'), h('a.btn.primary', { href: '#/' }, 'Home')));
  main.className = 'v-' + (name || 'home');
  const cur = OWNER[name] ?? name; document.querySelectorAll('[data-to]').forEach(a => a.dataset.to === cur ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  document.title = `${NAV.find(n => n[0] === cur)?.[2] || 'Home'} · English Mastery`; scrollTo(0, 0);
}
/** Show every new point at once, wherever the word was remembered. */
let pill = null, pillTimer = 0;
addEventListener('point', ({ detail: x }) => {
  const up = x.into === 0 || x.left === 0, was = x.left === 0 ? x.lv : x.lv - 1;
  if (pill?.isConnected && pill.classList.contains('up') && !up) return;
  pill?.remove(); clearTimeout(pillTimer);
  pill = h('div.point', { class: up ? 'up' : '', role: 'status' }, h('b', {}, up ? `Level ${was} complete` : '+1'), h('span', {}, x.left ? `${x.left.toLocaleString('en-US')} to C1` : 'All points done. Take the C1 test.'));
  document.body.append(pill); pillTimer = setTimeout(() => pill.remove(), up ? 6000 : 1800);
});
/** Count study time: the gaps between two actions, up to one minute each. */
function clock() {
  let last = 0, sec = 0;
  const hit = () => { const n = Date.now(); if (last) sec += Math.min(60, (n - last) / 1000); last = n; };
  const flush = () => { if (sec >= 5) { E.log({ sec: Math.round(sec) }); sec = 0; } };
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, hit, { passive: true });
  setInterval(flush, 20000); document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); last = 0; A.stop(); } });
}
function worker() {
  if (!('serviceWorker' in navigator)) return;
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then(reg => {
    const offer = w => toast('A new version is ready.', { label: 'Reload', run: () => w.postMessage('activate') });
    if (reg.waiting && had) offer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') had ? offer(w) : toast('The app is now saved for offline use.'); }); });
  }).catch(e => console.warn('Offline mode is not available:', e.message));
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) location.reload(); had = true; });
}
(async () => {
  try {
    await Promise.all([start(), loadContent()]); await E.startPoints(); collectNames(); applySettings();
    if (get('lastCheck')?.date !== dstr() && S.activity.size) await integrity();
    E.checkBreak(); E.weekly(); drawNav(); addEventListener('hashchange', render); render();
    // A link to the page that is already open starts it again.
    document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (a && a.getAttribute('href') === location.hash) render(); }); clock(); worker();
    if (memoryOnly) toast('This browser blocks local storage, so progress can\'t be kept.');
  } catch (e) {
    console.error(e); fill(main, h('div.empty', {}, h('h2', {}, 'The app could not start'), h('p', {}, 'Check your connection once, then reload. After the first full load, it works offline.'), h('button.btn.primary', { onclick: () => location.reload() }, 'Reload')));
  }
})();
