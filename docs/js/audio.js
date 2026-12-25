// Speech through the browser: no service, no key. Every function degrades to text when a feature is missing.
import { setting } from './db.js';

const synth = window.speechSynthesis;
let voices = [], token = 0;
const loadVoices = () => { voices = synth ? synth.getVoices().filter(v => /^en/i.test(v.lang)) : []; };
if (synth) { loadVoices(); synth.addEventListener?.('voiceschanged', loadVoices); }

const ODD = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|fred|junior|kathy|ralph|eddy|flo|grandma|grandpa|reed|rocko|sandy|shelley/i;
const score = v => (/premium|enhanced|natural|neural/i.test(v.name) ? 4 : 0) + (/en[-_](US|GB)/i.test(v.lang) ? 2 : 0) + (/samantha|daniel|google|karen|ava|zoe|tom|kate|serena|aaron|nicky/i.test(v.name) ? 2 : 0) - (ODD.test(v.name) ? 9 : 0);
export const voiceList = () => { loadVoices(); return [...voices].sort((a, b) => score(b) - score(a)); };
export const canSpeak = () => !!synth && voiceList().length > 0;
function voiceFor(i) {
  const list = voiceList(); if (!list.length) return null;
  const main = list.find(v => v.voiceURI === setting('voice')) || list[0];
  if (!i) return main;
  const others = list.filter(v => v !== main && score(v) >= 2);
  return others.length ? others[(i - 1) % others.length] : main;
}
export function stop() { token++; if (synth && (synth.speaking !== false || synth.pending)) synth.cancel(); }
/** Speak one text. Resolves true when it was really spoken. */
export function say(text, { voice = 0, rate } = {}) {
  stop(); return utter(text, voice, rate, token);
}
function utter(text, i, rate, my) {
  return new Promise(resolve => {
    if (!canSpeak()) return resolve(false);
    const u = new SpeechSynthesisUtterance(text.replace(/___/g, '…')), v = voiceFor(i);
    if (v) u.voice = v; u.lang = v?.lang || 'en-US'; u.rate = rate || setting('rate');
    if (i && v === voiceFor(0)) u.pitch = [1, 0.8, 1.2, 0.9][i % 4];
    let started = false, over = false;
    const end = ok => { if (!over) { over = true; clearTimeout(guard); resolve(ok); } };
    u.onstart = () => { started = true; }; u.onend = () => end(true); u.onerror = () => end(started && my !== token);
    const guard = setTimeout(() => end(started), 5000 + text.length * 130 / (u.rate || 1));
    utter.keep = u; // Safari drops the events of an utterance that is garbage collected.
    synth.speak(u);
  });
}
/** Play a dialogue line by line with a voice per speaker. Resolves true when it finished. */
export async function play(lines, { onLine, rate, from = 0 } = {}) {
  stop(); const my = token, who = [...new Set(lines.map(l => l[0]))];
  for (let i = from; i < lines.length; i++) {
    if (my !== token) return false;
    onLine?.(i);
    const ok = await utter(lines[i][1], who.indexOf(lines[i][0]), rate, my);
    if (my !== token || !ok) return false;
    await new Promise(r => setTimeout(r, 250));
  }
  return true;
}

// ---------- speech to text (optional) ----------
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
export const canHear = () => !!Rec;
/** Start recognition. Returns a function that stops it. onText receives (text, isFinal). */
export function hear({ onText, onEnd, long }) {
  stop();
  const r = new Rec(); r.lang = 'en-US'; r.interimResults = true; r.continuous = !!long; r.maxAlternatives = 1;
  let full = '', err = null;
  r.onresult = e => { let live = ''; full = ''; for (const x of e.results) x.isFinal ? full += x[0].transcript + ' ' : live += x[0].transcript; onText((full + live).trim(), !live); };
  r.onerror = e => { err = e.error; }; r.onend = () => onEnd(err);
  try { r.start(); } catch (e) { onEnd('start'); }
  return () => r.stop();
}
export const HEAR_ERR = {
  'not-allowed': 'The microphone is blocked. Allow it for this page in the browser settings, or type instead.',
  'service-not-allowed': 'Speech recognition is not available here. On an iPhone it works in Safari, not always from the Home Screen icon. You can type or record instead.',
  network: 'Speech recognition needs an internet connection in this browser. You can type or record instead.',
  'no-speech': 'Nothing was heard. Try again, a little closer to the microphone.', start: 'Speech recognition could not start. You can type or record instead.'
};

// ---------- recording, to listen to yourself ----------
export const canRecord = () => !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);
/** Record until the returned stop function is called; it resolves with a playable URL. Nothing is uploaded or stored. */
export async function record() {
  stop();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true }), rec = new MediaRecorder(stream), parts = [];
  rec.ondataavailable = e => parts.push(e.data); rec.start();
  return () => new Promise(ok => { rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); ok(URL.createObjectURL(new Blob(parts, { type: rec.mimeType }))); }; rec.stop(); });
}
