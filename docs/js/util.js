// Small DOM and date helpers shared by every view.

/** Build an element. Text children are inserted as text, so user input is never parsed as HTML. */
export function h(tag, attrs, ...kids) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'value') el.value = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  add(el, kids);
  return el;
}
function add(el, kids) {
  for (const k of kids) {
    if (k == null || k === false) continue;
    if (Array.isArray(k)) add(el, k);
    else el.append(k instanceof Node ? k : String(k));
  }
}
/** Replace the children of an element. */
export function fill(el, ...kids) { el.textContent = ''; add(el, kids); return el; }
/** Arabic helper text. Hidden by CSS when the setting is off. */
export const ar = (text, tag = 'p') => text ? h(tag + '.ar', { lang: 'ar', dir: 'rtl' }, text) : null;
/** Arabic that is part of the lesson itself, so it is never hidden. */
export const arx = (text, tag = 'span') => h(tag + '.arx', { lang: 'ar', dir: 'rtl' }, text);

const pad = n => String(n).padStart(2, '0');
/** Local calendar date as YYYY-MM-DD. */
export const dstr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(s, n) { const [y, m, d] = s.split('-').map(Number); return dstr(new Date(y, m - 1, d + n, 12)); }
export function daysBetween(a, b) {
  const t = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((t(b) - t(a)) / 864e5);
}
/** Date of the Sunday that starts this week. */
export function weekStart(s = dstr()) { const [y, m, d] = s.split('-').map(Number); return addDays(s, -new Date(y, m - 1, d, 12).getDay()); }
export function niceDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); }

export const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
export const pct = (a, b) => b ? Math.round(100 * a / b) : 0;
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** Seeded generator, so an unfinished test shows the same order when it is reopened. */
export function rng(seed) {
  let t = 2166136261;
  for (const c of String(seed)) t = Math.imul(t ^ c.charCodeAt(0), 16777619);
  return () => { t += 0x6D2B79F5; let r = Math.imul(t ^ t >>> 15, 1 | t); r ^= r + Math.imul(r ^ r >>> 7, 61 | r); return ((r ^ r >>> 14) >>> 0) / 4294967296; };
}
export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export const sample = (list, n, rand) => shuffle(list, rand).slice(0, n);

export function toast(text, action) {
  document.querySelector('.toast')?.remove();
  const t = h('div.toast', { role: 'status' }, h('span', {}, text),
    action && h('button.link', { onclick: () => { t.remove(); action.run(); } }, action.label));
  document.body.append(t);
  setTimeout(() => t.remove(), action ? 12000 : 3500);
}
/** In-page dialog. Resolves with the value of the pressed button, or null when dismissed. */
export function dialog(title, body, buttons) {
  return new Promise(resolve => {
    const before = document.activeElement;
    const close = v => { d.close(); d.remove(); before?.focus?.(); resolve(v); };
    const d = h('dialog', { 'aria-label': title, oncancel: e => { e.preventDefault(); close(null); } },
      h('h2', {}, title), body,
      h('div.row.end', {}, buttons.map(b => h('button.btn', { class: b.kind || 'ghost', onclick: () => close(b.value) }, b.label))));
    d.addEventListener('click', e => { if (e.target === d) close(null); });
    document.body.append(d); d.showModal();
  });
}
export const confirmBox = (title, text, yes = 'Yes', kind = '') =>
  dialog(title, h('p', {}, text), [{ label: 'Cancel', value: false }, { label: yes, value: true, kind }]);
/** A day title has a work theme and an everyday theme; show them on two lines. */
export const theme = t => t.split(' · ').map((x, i) => h('span.th', {}, x));
