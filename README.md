# English Mastery: B1 to C1

A personal English course that runs in the browser: 180 lessons in 12 levels, 1,800 words, 60 grammar lessons, 44 business topics, a test every 7 lessons, 6 level tests, and a placement test. Plain HTML, CSS and JavaScript. No server, account, paid service or AI interface.

## Publish on GitHub Pages
1. Put this folder in a GitHub repository. On the free plan, Pages needs a **public** repository.
2. Open **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, branch **main**, folder **/docs**, and save.
3. After one or two minutes, the address is `https://<user>.github.io/<repository>/`.

## Install
- **iPhone or iPad:** open the address in Safari, tap Share, then *Add to Home Screen*. Open it once from the new icon while online. The Safari page and the icon keep separate data, so choose one and stay with it.
- **Android:** open it in Chrome, then menu → *Install app*.
- **Computer:** use the install icon in the address bar of Chrome or Edge.

Wait for the message “The app is now saved for offline use”. After that, no connection is needed.

## Try it on a computer
    python3 -m http.server 8000 --directory docs
Open `http://localhost:8000`. Opening `index.html` directly as a file doesn't work, because browsers block modules and storage there.

## Backup and restore
Progress is stored only in the browser of one device. There is no automatic sync.
- **Backup:** Settings → *Export a backup*. Keep the JSON file in Files, iCloud Drive or a mail to yourself. The app reminds you after seven days.
- **Restore or move to another device:** Settings → *Import a backup*. It replaces the data on that device, after a confirmation. A damaged file is refused.
- Deleting the app icon or clearing website data deletes the progress.

## PDF reports
Progress → *PDF reports* → choose a report → *Print or save as PDF*. *Vocabulary only* prints just the words.

## Points and levels
One course word is one point. The counter starts at 1,800 and goes down the first time a new word is remembered: in an exercise, on a flashcard, or with *I already know it*. Points are never taken away. Every 150 points finish one of the 12 levels. If the placement test lets you start later, the skipped lessons don't count as points left. In the code and the data, a lesson is still called a day.

## How the CEFR level is decided
Lessons never change the level. Only first attempts in tests count (a repeat counts again after 30 days). A skill shows a level with at least 70% on questions of that level and every level below. B2 and C1 are shown as reached only after the level 8 or level 12 test is passed too. Speaking and writing are rated by the student, and are marked as such.

## Limits, and the free alternative
| Not possible for free and offline | What the app does |
|---|---|
| Scoring pronunciation | Model audio, recording yourself, and a comparison with what the browser understood |
| Correcting free writing completely | Finds common mistakes, shows a model and criteria, and copies your text for a teacher |
| Human voices for every dialogue | Device voices, plus links to British Council, BBC and VOA |
| Speech recognition everywhere | Offered where the browser has it; often needs internet and may not work from an iPhone icon |

## Folders
`docs/` the app · `content/` lesson sources ([format](content/FORMAT.md)) · `tools/` build scripts · `tests/` automatic tests · `TEST-CHECKLIST.md` manual checks

## Change something
Edit `content/`, then run `python3 tools/build.py`, `npm test` and `python3 tools/release.py`.

Fonts: IBM Plex and Newsreader, SIL Open Font License.
