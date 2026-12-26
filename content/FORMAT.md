# Content format

The files in `content/` are the source. `python3 tools/build.py` checks them and writes `docs/data/*.json`. The build stops with an error when a word is repeated, a pronunciation is missing, or a lesson is incomplete.

## Days: `content/src/week-NN-NN.txt`
Days 1 to 77 take their words, dialogue and speaking prompt from `content/base/day-NNN.json`. The text files add the rest. Days 78 to 180 are complete in the text files. Copy the pattern of an existing day: a line `# day | theme`, then ten word lines, then reading, listening, speaking and writing.

## Synonyms and opposites: `content/src/related-N.txt`
One file per stage: 1 is days 1 to 60, 2 is 61 to 120, 3 is 121 to 180. One line for every word that has synonyms or opposites, in the same order as in the day files:
`word|meaning~when;meaning~when|meaning~when`. The meaning is Arabic. "When" says when to choose that word: in Arabic in stage 1, in simple English in stages 2 and 3. Stage 1 has a fourth field, the usage note in Arabic.
A new item starts after `;` with no space. `; ` with a space is a normal semicolon.

## Pronunciation: `content/src/pron.txt`
`word|ARPABET`, only for words that the CMU dictionary lacks. IPA and the Arabic approximation are generated from it.

## Grammar: `content/src/grammar-N.txt`
60 lessons of 13 exercises: 1 to 4 and 5 to 8 are practice, 9 to 13 the quiz.
Types: `m` choice, `g` gap, `t` rewrite, `e` correct the sentence, `o` word order. In choices, the right answer comes first; the app shuffles.

## Business: `content/src/business.txt`
44 topics in 7 modules: key words, expressions, dialogue, role-play, speaking challenge, writing task.

## Tests: `content/src/exams.txt`
    # id|title|day|level
    B1 question|right|wrong|wrong|wrong      (grammar; B1v, B2v, C1v for vocabulary)
    R title|level      then  ~ paragraph  and  ? question|right|wrong|wrong
    L title|level      then  > Name: line and  ? question|right|wrong|wrong
    W task|model       (" // " starts a new line)
    S speaking task

## Helpers
- `python3 tools/chk.py "word; word"` shows which words are already taught.
- `python3 tools/release.py` must run after every change in `docs/`. It updates the offline version, so installed copies notice the change.
- `node tools/pron.cjs` rebuilds the CMU dump `tools/cmu.json` that `build.py` reads (needs `npm install cmu-pronouncing-dictionary`).
