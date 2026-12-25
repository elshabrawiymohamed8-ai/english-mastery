// Local storage. Everything is read once into memory at start and written through to IndexedDB on every change.
import { dstr, toast } from './util.js';

const NAME = 'english-mastery', VERSION = 1;
/** Every store uses the key path "id". */
export const STORES = ['kv', 'cards', 'days', 'grammar', 'lessons', 'results', 'mistakes', 'activity', 'writings', 'speaking'];
export const S = Object.fromEntries(STORES.map(s => [s, new Map()]));
let db = null;
export let memoryOnly = false;

function open() {
  return new Promise((ok, no) => {
    const r = indexedDB.open(NAME, VERSION);
    r.onupgradeneeded = () => { for (const s of STORES) if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s, { keyPath: 'id' }); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
    r.onblocked = () => no(new Error('blocked'));
  });
}
const done = tx => new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = tx.onabort = () => no(tx.error); });

export async function start() {
  try { db = await open(); } catch (e) { memoryOnly = true; return; }
  const tx = db.transaction(STORES);
  await Promise.all(STORES.map(s => new Promise((ok, no) => {
    const r = tx.objectStore(s).getAll();
    r.onsuccess = () => { S[s].clear(); for (const x of r.result) S[s].set(x.id, x); ok(); };
    r.onerror = () => no(r.error);
  })));
  db.onversionchange = () => db.close();
}
let warned = false;
function failed(e) {
  console.error('save failed', e);
  if (!warned) toast('Your last change could not be saved on this device. Export a backup in Settings.');
  warned = true;
}
/** Save one record (memory first, then disk). */
export function put(store, obj) {
  S[store].set(obj.id, obj);
  if (!db) return Promise.resolve();
  try { const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).put(obj); return done(tx).catch(failed); }
  catch (e) { failed(e); return Promise.resolve(); }
}
export function del(store, id) {
  S[store].delete(id);
  if (!db) return Promise.resolve();
  const tx = db.transaction(store, 'readwrite'); tx.objectStore(store).delete(id); return done(tx).catch(failed);
}
export const get = (id, fallback) => S.kv.has(id) ? S.kv.get(id).v : fallback;
export const set = (id, v) => put('kv', { id, v });

const DEFAULTS = { mode: 'quick', arabic: true, cardIpa: true, rate: 0.95, voice: '', weekDays: 5, weekWords: 50, startDay: 1, textSize: 1 };
export const setting = k => ({ ...DEFAULTS, ...get('settings', {}) })[k];
export const setSetting = (k, v) => set('settings', { ...get('settings', {}), [k]: v });

/** Replace all data in one transaction, so a failed import leaves the old data in place. */
export async function replaceAll(data) {
  if (db) {
    const tx = db.transaction(STORES, 'readwrite');
    for (const s of STORES) { const o = tx.objectStore(s); o.clear(); for (const x of data[s] || []) o.put(x); }
    await done(tx);
  }
  for (const s of STORES) { S[s].clear(); for (const x of data[s] || []) S[s].set(x.id, x); }
}

// ---------- backup ----------
export function checksum(text) { let a = 1, b = 0; for (let i = 0; i < text.length; i++) { a = (a + text.charCodeAt(i)) % 65521; b = (b + a) % 65521; } return (b * 65536 + a).toString(16); }
export function exportData() {
  const data = Object.fromEntries(STORES.map(s => [s, [...S[s].values()]]));
  return JSON.stringify({ app: NAME, version: VERSION, exported: new Date().toISOString(), sum: checksum(JSON.stringify(data)), data });
}
/** Parse and check a backup file. Throws with a readable message when it can't be used. */
export function readBackup(text) {
  let f; try { f = JSON.parse(text); } catch { throw new Error('This file is not a valid backup: it could not be read as JSON.'); }
  if (f?.app !== NAME || typeof f.data !== 'object' || !f.data) throw new Error('This file is not an English Mastery backup.');
  if (f.version > VERSION) throw new Error('This backup was made by a newer version of the app. Update the app first.');
  if (checksum(JSON.stringify(f.data)) !== f.sum) throw new Error('This backup is damaged or was edited: its checksum does not match.');
  const { clean } = validate(f.data);
  return { data: clean, exported: f.exported };
}

const isDate = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s);
const num = x => typeof x === 'number' && isFinite(x);
const obj = x => x && typeof x === 'object' && !Array.isArray(x);
const RULES = {
  kv: x => 'v' in x,
  cards: x => typeof x.id === 'string' && num(x.ef) && num(x.ivl) && isDate(x.due),
  days: x => num(x.id) && obj(x.done), grammar: x => num(x.id) && obj(x.parts),
  lessons: x => obj(x.done), results: x => isDate(x.date) && Array.isArray(x.ev),
  mistakes: x => typeof x.right === 'string' && typeof x.wrong === 'string' && num(x.n),
  activity: x => isDate(x.id), writings: x => typeof x.text === 'string', speaking: x => isDate(x.date)
};
/** Drop records that are malformed; the rest is returned untouched. */
export function validate(data) {
  const clean = {}, bad = [];
  for (const s of STORES) {
    clean[s] = [];
    for (const x of Array.isArray(data[s]) ? data[s] : []) (obj(x) && x.id != null && RULES[s](x)) ? clean[s].push(x) : bad.push([s, x?.id]);
  }
  return { clean, bad };
}
/** Check the live data and remove anything damaged. Returns the number of removed records. */
export async function integrity() {
  const { bad } = validate(Object.fromEntries(STORES.map(s => [s, [...S[s].values()]])));
  for (const [s, id] of bad) if (id != null) await del(s, id);
  await set('lastCheck', { date: dstr(), bad: bad.length });
  return bad.length;
}
