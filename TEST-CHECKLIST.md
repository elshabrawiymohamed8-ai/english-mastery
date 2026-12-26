# Test checklist

## Automatic
`npm test` checks answer marking, contractions, spaced repetition and content (every model answer of all 780 grammar exercises is accepted). `tests/e2e.cjs` works through the app in a phone-sized Chromium with 31 checks: both session lengths, all tests, mistakes, words, business, grammar, recovery after a break, backup, reset, PDF, points and levels, all 180 lessons, offline use and the fallback without a voice.

## By hand on your phone (not covered by the automatic tests)
- [ ] Safari opens the app, and *Add to Home Screen* shows the icon.
- [ ] Flight mode on: the app opens from the icon, and a lesson works.
- [ ] A listening lesson plays with two voices. Try the voices in Settings.
- [ ] Speaking: *Speak to text* writes what you say, or explains why it can't. *Record* plays your voice back.
- [ ] PDF report: *Print or save as PDF* opens the print window, and the file reaches Files.
- [ ] *Export a backup* reaches Files. *Import* accepts it.
- [ ] Close and reopen the app: progress is still there.
