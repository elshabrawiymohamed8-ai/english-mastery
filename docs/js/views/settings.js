// Settings, backup, restore, integrity check and reset.
import { h, fill, ar, dstr, daysBetween, niceDate, toast, confirmBox, dialog, plural } from '../util.js';
import { S, STORES, get, set, setting, setSetting, exportData, readBackup, replaceAll, integrity, memoryOnly } from '../db.js';
import * as E from '../engine.js';
import * as P from '../parts.js';
import * as A from '../audio.js';

/** A reminder after seven days of new work without a backup. */
export function backupDue() {
  const last = get('lastBackup'), first = [...S.activity.values()].filter(E.isActive).map(a => a.id).sort()[0];
  return !!first && daysBetween(last || first, dstr()) >= 7 && [...S.activity.values()].some(a => a.id > (last || '') && E.isActive(a));
}
export function applySettings() { document.documentElement.classList.toggle('no-ar', !setting('arabic')); document.documentElement.style.fontSize = 100 * setting('textSize') + '%'; }
async function backup() {
  await set('lastBackup', dstr()); const name = `english-mastery-${dstr()}.json`, blob = new Blob([exportData()], { type: 'application/json' }), file = new File([blob], name, { type: 'application/json' });
  // On phones the share sheet is the reliable way to reach Files or a mail to yourself.
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ files: [file] }); return toast('Backup created.'); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); toast('Backup saved to your downloads.');
}
async function restore(file) {
  try {
    const b = readBackup(await file.text()), days = b.data.activity.length;
    if (!await confirmBox('Replace everything with this backup?', `It was made on ${niceDate(b.exported.slice(0, 10))} and holds ${plural(b.data.cards.length, 'word')} and ${plural(days, 'day')} of activity. The progress on this device now (${plural(S.cards.size, 'word')}) will be replaced.`, 'Replace', 'danger')) return;
    await replaceAll(b.data); await set('welcomed', get('welcomed') || dstr()); applySettings(); toast('Backup restored.'); location.hash = '#/';
  } catch (e) { await dialog('The backup can\'t be used', h('p', {}, e.message), [{ label: 'Close', value: null, kind: 'primary' }]); }
}
export function settings() {
  const again = () => dispatchEvent(new HashChangeEvent('hashchange'));
  const sel = (label, k, opts, num) => { const s = h('select', { onchange: async e => { await setSetting(k, num ? +e.target.value : e.target.value); applySettings(); } }, opts.map(([v, l]) => h('option', { value: v }, l))); s.value = String(setting(k)); return h('label.set', {}, h('span', {}, label), s); };
  const tog = (label, k) => h('label.set', {}, h('span', {}, label), h('input', { type: 'checkbox', checked: setting(k), onchange: async e => { await setSetting(k, e.target.checked); applySettings(); } }));
  const file = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: e => { if (e.target.files[0]) restore(e.target.files[0]); e.target.value = ''; } }), last = get('lastBackup'), chk = get('lastCheck'), store = h('p.dim');
  navigator.storage?.persisted?.().then(p => { store.textContent = p ? 'The browser protects this data from automatic clean-up.' : 'The browser may clear this data if the app isn\'t used for a long time. Installing the app and keeping a backup protects you.'; });
  const voices = A.voiceList();
  return h('div', {}, h('h1', {}, 'Settings'), memoryOnly && h('p.warn', {}, 'This browser blocks local storage, for example in private mode. Your progress will be lost when you close the page.'),
    h('section', {}, h('h3', {}, 'Backup'), h('p', {}, 'Your progress is saved automatically on this device only. It does not sync to other devices. To move it, export here and import there.'), ar('تقدمك بيتحفظ على الجهاز ده بس ومش بيتنقل لوحده لجهاز تاني. للنقل: Export من هنا و Import هناك.'), h('p.dim', {}, last ? `Last backup: ${niceDate(last)}.` : 'No backup yet.'), h('div.row', {}, P.btn('Export a backup', () => backup().then(again), 'primary'), P.btn('Import a backup', () => file.click(), 'ghost'), file), store),
    h('section', {}, h('h3', {}, 'Learning'), sel('Usual session', 'mode', [['quick', '10 minutes'], ['full', '30 to 45 minutes']]), sel('Weekly goal: active days', 'weekDays', [3, 4, 5, 6, 7].map(n => [n, n]), 1), sel('Weekly goal: new words', 'weekWords', [25, 35, 50, 70].map(n => [n, n]), 1), sel('Course starts at day', 'startDay', [[1, 'Day 1 (stage 1)'], [61, 'Day 61 (stage 2)'], [121, 'Day 121 (stage 3)']], 1)),
    h('section', {}, h('h3', {}, 'Display'), tog('Arabic help', 'arabic'), tog('Pronunciation on the front of cards', 'cardIpa'), sel('Text size', 'textSize', [[0.9, 'Small'], [1, 'Normal'], [1.125, 'Large'], [1.25, 'Very large']], 1), h('p.dim', {}, 'In the Arabic pronunciation, ج is the hard g of “go”, چ is the j of “job”, پ is p and ڤ is v.')),
    h('section', {}, h('h3', {}, 'Voice'), voices.length ? [sel('Voice', 'voice', [['', 'Best available'], ...voices.map(v => [v.voiceURI, `${v.name} (${v.lang})`])]), sel('Speed', 'rate', [[0.75, 'Slow'], [0.85, 'Careful'], [0.95, 'Normal'], [1.05, 'Fast']], 1), P.btn('Try it', () => A.say('Good morning. Could we go over the quotation together?'), 'ghost small')] : h('p.warn', {}, 'No English voice was found. On a phone, add one in the system settings under text to speech.'), h('p.dim', {}, `Speech recognition: ${A.canHear() ? 'offered by this browser. It may send your voice to the browser maker and need internet' : 'not offered by this browser. Record yourself or type instead'}.`)),
    h('section', {}, h('h3', {}, 'Data check'), h('p.dim', {}, chk ? `Last check: ${niceDate(chk.date)}, ${chk.bad ? plural(chk.bad, 'damaged record') + ' removed' : 'no problems'}.` : 'Not checked yet.'), P.btn('Check my data', async () => { const n = await integrity(); toast(n ? `${plural(n, 'damaged record')} removed.` : 'Everything is in order.'); again(); }, 'ghost')),
    h('section', {}, h('h3', {}, 'Start over'), h('p', {}, 'Deletes all progress, words, notes, texts and results on this device.'), P.btn('Reset all progress', async () => {
      const f = h('input.field', { 'aria-label': 'Type RESET to confirm', autocomplete: 'off', autocapitalize: 'characters' });
      const r = await dialog('Delete all progress?', h('div', {}, h('p', {}, 'This can\'t be undone. Export a backup first if you may want it back. Type RESET to confirm.'), f), [{ label: 'Cancel', value: null }, { label: 'Delete everything', value: 1, kind: 'danger' }]);
      if (!r) return; if (f.value.trim().toUpperCase() !== 'RESET') return toast('Nothing was deleted: RESET was not typed.');
      await replaceAll({}); applySettings(); location.hash = '#/'; again();
    }, 'danger')),
    h('section', {}, h('h3', {}, 'What this app can\'t do'), h('ul', {}, h('li', {}, 'It doesn\'t score your pronunciation, speaking or writing. It compares, finds common mistakes, shows a model, and asks you to judge.'), h('li', {}, 'The voices come from your device. For natural human speech, use the free links in Listening.'), h('li', {}, 'The level is an estimate from the app\'s own tests, not an official certificate.')), h('p.dim', {}, `Content: 1,800 words, 180 days, 60 grammar lessons, 44 business topics, 33 tests.`)));
}
