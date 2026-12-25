// Offline support. VERSION and FILES are written by tools/release.py; run it after every change in docs/.
const VERSION = '751b69a0b5';
const FILES = [
  './',
  'css/app.css',
  'css/print.css',
  'data/business.json',
  'data/days-001-030.json',
  'data/days-031-060.json',
  'data/days-061-090.json',
  'data/days-091-120.json',
  'data/days-121-150.json',
  'data/days-151-180.json',
  'data/exams.json',
  'data/grammar.json',
  'data/vocabulary.json',
  'fonts/ibm-plex-sans-arabic-arabic-400-normal.woff2',
  'fonts/ibm-plex-sans-arabic-arabic-600-normal.woff2',
  'fonts/ibm-plex-sans-latin-400-normal.woff2',
  'fonts/ibm-plex-sans-latin-600-normal.woff2',
  'fonts/ibm-plex-sans-latin-ext-400-normal.woff2',
  'fonts/ibm-plex-sans-latin-ext-600-normal.woff2',
  'fonts/newsreader-latin-400-italic.woff2',
  'fonts/newsreader-latin-400-normal.woff2',
  'fonts/newsreader-latin-500-normal.woff2',
  'fonts/newsreader-latin-ext-400-normal.woff2',
  'fonts/newsreader-latin-ext-500-normal.woff2',
  'icons/apple-180.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/maskable-512.png',
  'index.html',
  'js/answers.js',
  'js/audio.js',
  'js/content.js',
  'js/db.js',
  'js/engine.js',
  'js/icons.js',
  'js/items.js',
  'js/main.js',
  'js/parts.js',
  'js/srs.js',
  'js/util.js',
  'js/views/academy.js',
  'js/views/learn.js',
  'js/views/review.js',
  'js/views/settings.js',
  'js/views/tests.js',
  'js/views/words.js',
  'js/writing-check.js',
  'manifest.webmanifest'
];
const CACHE = 'english-mastery-' + VERSION;

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('english-mastery-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('message', e => { if (e.data === 'activate') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), hit = await c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true });
    return hit || fetch(e.request);
  })());
});
