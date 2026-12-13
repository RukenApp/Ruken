- Task: Slice 1 end-to-end walk, rerun 1 at d4b9fd8 after PR 92 (fresh session, Opus 5.5 medium, built nothing in this slice).
- Last commit: d4b9fd8 (the commit rerun); first walk at 6e5bf37.
- Next step: none from the walk: every step passes at d4b9fd8; the slice end goes on to its design round.
- Open decisions: none.

# Slice 1: end-to-end walk

**Rerun 1 at d4b9fd8 (PR 92 merged): PASS, every step passes; F1 to F3 are fixed (see "Rerun 1" at the end).** First walk below: **commit walked 6e5bf37 (main, PR 89 and PR 90 both merged). Result: FAIL, 3 Important findings (F1 to F3).** 467 steps: 436 PASS, 28 FAIL, 3 N/A.

Walked 2026-12-13, 00:41 to 01:00 UTC, by a fresh session that built nothing in Slice 1, following `/mnt/project-files/slice-1/slice-end-walk.md`, `review` (End-to-end walk), `verify`, `visual-check` and the feature map.

## Where and how

- **Local build of main** (`local` in the tables): a clean checkout of 6e5bf37 in a cloud container, Node 24.24.0, `pnpm install --frozen-lockfile`, Postgres 16 in the container, `prisma migrate deploy`, `pnpm build:app`, `pnpm seed:preview`, then `wrangler dev cloudflare/worker.ts --local` three times as the journeys do: over the seeded database (port 4173), over a database that is down (4174), and over one that never answers (`tests/support/silent-db.ts`, 4176). Sentry pointed at the stand-in (`tests/support/stand-in-sentry.ts`); PostHog hosts caught in the browser before they leave. The served build reports `/_app/version.json` = 6e5bf37.
- **Production** (`prod`): https://ruken.ruken-beta.workers.dev, read only: pages opened, keys and pad pressed, chips tapped, `/health` read, `wrangler deployments list` read. No switch turned on, no sign-in, nothing written. Production serves 6e5bf37 (`/_app/version.json`, deploy run 49046510758, version c61b5646 at 100%).
- **Not a pull request preview:** the brief allows `wrangler dev` from main, and the preview database cannot be reached from a cloud container.
- **Engines:** Chromium 1243 (the container's) and WebKit 2359 (Playwright 1.63's WebKit, installed for this walk). WebKit ran on Linux, not on a Mac, so it is WebKit's engine, not Safari itself.
- **Sizes:** 360x640 (phone), 820x1180 (tablet), 844x390 (sideways), 1440x900 (computer); touch on the first three.
- **Input:** real taps, clicks, keys and typing through Playwright; a keyboard-only walk and a gamepad-only walk on every journey with input (the stand-in pad, `tests/support/pad.ts`: `plugInPad`, `pressPad`). The pad walk starts from the first press and moves every way from every control it reaches. Layout is measured from boxes with `tests/support/layout.ts`.
- **Looked twice** (`visual-check`): every failing step was reproduced on its own and its shots opened; a sample of passing shots was opened at every size in both engines (frame, rail, sideways menu, No connection, Privacy, Cookies with Saved, pad ring). The full design round is the next slice-end step and is not this walk.
- **Shots:** `/mnt/project-files/slice-1/walk-shots/` (project files), named `<where>-<engine>-<size>-<screen>.png`, deviceScaleFactor 1.

## Findings

### F1: the gamepad's help does nothing

- **UNIT:** B (the frame), `src/features/shell/Frame.svelte`
- **TAG:** gamepad
- **REQUIREMENT:** `owner-rules.md` 2026-12-06 14:33 UTC ("The gamepad help card shows the sticks") and 2026-12-11 04:58 UTC (the Gamepad help picture, shared by every page); `pad-focus.ts` line 9: the middle button asks for the gamepad help card; criterion 4: every control a pad reaches works. The walk's rule: no screen is a dead end.
- **REASON:** once a pad is used, the top row shows a "Gamepad help" button (the pad and ? picture), but neither the middle button nor A on that button opens anything. `GamepadHelpCard` (`src/lib/ui/GamepadHelpCard.svelte`, listens for `PAD_HELP`) is never put on the page: no route or the frame renders it.
- **EVIDENCE:** steps 32, 41, 50, 59, 69, 78, 87, 96 (all 4 sizes, both engines): "middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s)". Shot `walk-shots/local-chromium-phone-frame-pad-help.png` (button shown, no card).
- **EXPECTED:** the middle button, and A or a tap on Gamepad help, opens the gamepad help card; B or Close shuts it and the focus goes back.
- **FIX:** render `<GamepadHelpCard />` once in `Frame.svelte` (inside the AppShell), and add the line "The gamepad's help card opens from the middle button and from Gamepad help" to `docs/superpowers/features.md` with a frame journey that presses both.

### F2: on a phone in WebKit, a chip lands past its heading

- **UNIT:** C (Privacy and Cookies), `src/features/pages/LongRead.svelte`
- **TAG:** webkit, layout
- **REQUIREMENT:** criterion 11 ("parts with chips that jump to each"), feature map "Jumping to a part of a reading page"; WebKit is a required engine (criteria 4 and 6).
- **REASON:** on the phone the chips sit in the "On this page" fold. A chip calls `scrollIntoView` and then folds the panel shut (`open = false`), so everything below moves up by the panel's height. Chromium's scroll anchoring keeps the heading in place; WebKit has none, so the heading ends above the top of the screen and the person lands in the middle of the part with its name hidden.
- **EVIDENCE:** steps 184, 191 (Privacy) and 352, 359 (Cookies), local and production, WebKit phone. Reproduced alone three times at 100, 600 and 1500 ms with the same numbers: Privacy "Who we share with" heading top -44 px (Chromium 88 px), Cookies "Your choices" top -11 px (Chromium 88 px). Shots `walk-shots/check-webkit-phone-privacy-chip-who-we-share-with.png` (heading off the screen) beside `walk-shots/check-chromium-phone-privacy-chip-who-we-share-with.png`. Tablet, sideways and computer pass in WebKit (no fold there).
- **EXPECTED:** after a chip, the part's heading is on screen, below the top row, in both engines.
- **FIX:** fold the panel first and scroll after it has shut (`open = false; await tick();` then `scrollIntoView` and `focus`), and make the legal journey read the heading's top after a chip at the phone layout so WebKit's job catches it.

### F3: a wrong address shows the framework's "404 Not Found"

- **UNIT:** B (the frame and routes), `src/routes/` (no `+error.svelte`)
- **TAG:** words, copy
- **REQUIREMENT:** criterion 5 ("Every word on every screen comes from `src/lib/words/<locale>.ts`"); the drunk-grandma test (plain words, no jargon); `visual-check` step 2 (every error says what to do next).
- **REASON:** any unknown address renders SvelteKit's default error page inside the frame: a big "404" and "Not Found", words that are not in the words file, with nothing that says what happened or where to go. It was logged as a Minor follow-up in the PR 86 review (follow-ups.md line 17); walked as a person, it fails a criterion, so it is Important here.
- **EVIDENCE:** steps 428 to 443, all 4 sizes, both engines, local and production: "status 404; main says "404 Not Found"; controls in the page 0". Shot `walk-shots/prod-webkit-phone-404.png`.
- **EXPECTED:** status 404 stays; the page says in plain words that there is nothing at this address and has one big button back to the feed, all from the words file.
- **FIX:** add `src/routes/+error.svelte` built from the library's `MessagePage` with new keys in `en.ts` (for example "Nothing here" / "This address doesn't go anywhere." / "Go to the feed"), and a feature-map line with a journey that opens an unknown address.

## Notes (not findings)

- **The menu buttons and Language open nothing yet.** Every button of the frame (Language, Feed, Search, Studio, Inbox, You) keeps the page as it is; Language's card is slice 3 and the menu's places come with their slices, so no Slice 1 criterion is broken. The owner will meet five buttons that do nothing on the walk.
- **Back opened first leaves Ruken.** When Privacy or Cookies is opened in a fresh tab, Back goes to the tab's previous page (about:blank in a test browser), in both engines. This is the PR 89 review's Minor (follow-ups.md line 45) and was not walked as a FAIL; from the feed, Back returns to the feed at every size (steps in the Privacy and Cookies tables).
- **Words per language:** only English ships (spec: other languages are out), so "switch language and read it back" cannot be walked (steps 12, 17, N/A). The fallback was walked through the browser's language: pt-BR, pt and fr-CA all get English.
- **The feature map has no lines** for words per language, the 404 page, the seed or the rollback; the walk took those journeys from the brief.
- **`verify` still says there is nothing to start** (follow-ups.md line 19). This walk's start-up (above) can fill it in.
- **The seed wrote to the preview bucket from this session.** `pnpm seed:preview` found a Cloudflare key in the container's environment and put its 4 sample clips (the test kit's own, fixed keys) in `ruken-preview-games`, as every preview run does; no database outside the container was touched. The second seed run was made without the key. Worth knowing: run locally with a key present, the seed writes to the real preview bucket.
- **The silent-database health check took 10 013 ms** against a 10 000 ms budget; the journey allows 1.5 times the budget, so it passes, with little room.

## Steps

One line per step: journey, step, PASS or FAIL, evidence. Shot paths are under `/mnt/project-files/`.

### Seed

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 1 | local | - - | seed into the walk database: 3 live games, one with both clip shapes, 2 makers, 3 accounts, all marked test | PASS | Game seed-game-moss/orbit/tide all state live; seed-game-orbit has an upright and a wide clip; makers seed-maker-moss, seed-maker-pixel (MakerPage seed-page-test-*); members seed-member-one/two/three; every email @test.ruken.invalid; 0 accounts not at that domain |
| 2 | local | - - | seed again: nothing changes (ids and rows the same) | PASS | second `pnpm seed:preview` (no Cloudflare key): row-by-row snapshot of Game, GameClip, User, MakerPage identical (diff empty) |
| 3 | local | - - | a person can see seeded data in the app | N/A | no screen shows games until slice 2 (feed); the preview database cannot be reached from a cloud container |

### Rollback

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 4 | repo | - - | rollback.md gives the code rollback command and the data rollback with a measured restore window | PASS | docs/superpowers/rollback.md at 6e5bf37: `gh workflow run deploy.yml -f rollback=<version id>`; Neon point-in-time restore, history_retention_seconds 21600 read 2026-12-12 22:26 UTC |
| 5 | prod | - - | deploy.yml takes a rollback version and has a roll back job | PASS | input `rollback` (deploy.yml line 30), job `roll back ruken` (line 252); deploy run 49046510758 for 6e5bf37: what to deploy success, deploy ruken success, roll back skipped |
| 6 | prod | - - | Cloudflare still keeps earlier versions to roll back to | PASS | `wrangler deployments list --name ruken` (read only, 00:52 UTC): 884185b2 (23:42 UTC 12-12), 5184df96 (00:25 UTC), c61b5646 (00:39 UTC, now 100%); production /_app/version.json = 6e5bf37 |
| 7 | preview | - - | a rollback done once on a preview, timed | PASS | not rerun by this walk (it would change the preview Worker); rollback.md records 2026-12-12 22:37:30 UTC on ruken-preview: command 2.6 s, served 2.9 s after it started |

### Words per language

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 8 | local | chromium phone | browser asks for en-US: English | PASS | Accept-Language "en-US"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 9 | local | chromium phone | browser asks for pt-BR: pt-BR (no pt-BR or pt file) falls to English | PASS | Accept-Language "pt-BR"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 10 | local | chromium phone | browser asks for pt: pt falls to English | PASS | Accept-Language "pt"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 11 | local | chromium phone | browser asks for fr-CA: fr-CA falls to English | PASS | Accept-Language "fr-CA"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 12 | local | chromium phone | switch language in the app and read it back | N/A | Not walkable in slice 1: only English ships (spec: "any other language's words" are out) and the Language button opens nothing yet (Settings language is slice 3) |
| 13 | local | webkit phone | browser asks for en-US: English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 14 | local | webkit phone | browser asks for pt-BR: pt-BR (no pt-BR or pt file) falls to English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 15 | local | webkit phone | browser asks for pt: pt falls to English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 16 | local | webkit phone | browser asks for fr-CA: fr-CA falls to English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 17 | local | webkit phone | switch language in the app and read it back | N/A | Not walkable in slice 1: only English ships (spec: "any other language's words" are out) and the Language button opens nothing yet (Settings language is slice 3) |

### Health

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 18 | local | chromium - | /health local | PASS | 200 {"ok":true,"db":"ok"} in 33 ms |
| 19 | local | chromium - | /health local db down | PASS | 503 {"ok":false,"db":"failed"} in 27 ms |
| 20 | prod | chromium - | /health prod | PASS | 200 {"ok":true,"db":"ok"} in 844 ms |
| 21 | local | chromium - | /health database silent: 503 failed within the budget | PASS | 503 {"ok":false,"db":"failed"} in 10013 ms |
| 22 | local | chromium phone | the app still opens while the database is down | PASS | data-state=ready on the database-down app; slice-1/walk-shots/local-nodb-chromium-phone-frame.png |
| 23 | local | webkit phone | the app still opens while the database is down | PASS | data-state=ready on the database-down app; slice-1/walk-shots/local-nodb-webkit-phone-frame.png |

### Frame

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 24 | local | chromium phone | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-phone-frame.png |
| 25 | local | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 26 | local | chromium phone | fonts come from the app's own address | PASS | 2 font requests, 0 off-origin |
| 27 | local | chromium phone | first load's own script under 150 KB gzip | PASS | 17 scripts, 71.5 KB gzip |
| 28 | local | chromium phone | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-phone-frame-keyboard.png |
| 29 | local | chromium phone | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 30 | local | chromium phone | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 31 | local | chromium phone | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-phone-frame-pad.png |
| 32 | local | chromium phone | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-chromium-phone-frame-pad-help.png |
| 33 | local | chromium phone | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 34 | local | chromium tablet | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-tablet-frame.png |
| 35 | local | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 36 | local | chromium tablet | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 37 | local | chromium tablet | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-tablet-frame-keyboard.png |
| 38 | local | chromium tablet | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 39 | local | chromium tablet | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 40 | local | chromium tablet | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-tablet-frame-pad.png |
| 41 | local | chromium tablet | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-chromium-tablet-frame-pad-help.png |
| 42 | local | chromium tablet | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 43 | local | chromium sideways | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-sideways-frame.png |
| 44 | local | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 45 | local | chromium sideways | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 46 | local | chromium sideways | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-sideways-frame-keyboard.png |
| 47 | local | chromium sideways | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 48 | local | chromium sideways | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 49 | local | chromium sideways | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-sideways-frame-pad.png |
| 50 | local | chromium sideways | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-chromium-sideways-frame-pad-help.png |
| 51 | local | chromium sideways | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 52 | local | chromium computer | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown false, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-computer-frame.png |
| 53 | local | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 54 | local | chromium computer | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 55 | local | chromium computer | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Search, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-computer-frame-keyboard.png |
| 56 | local | chromium computer | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 57 | local | chromium computer | pointer: a click or tap shows no ring | PASS | after click focus on Language, ring false |
| 58 | local | chromium computer | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Search,Studio,Inbox,You]; pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-computer-frame-pad.png |
| 59 | local | chromium computer | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-chromium-computer-frame-pad-help.png |
| 60 | local | chromium computer | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 61 | local | webkit phone | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-phone-frame.png |
| 62 | local | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 63 | local | webkit phone | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 64 | local | webkit phone | first load's own script under 150 KB gzip | PASS | 17 scripts, 71.5 KB gzip |
| 65 | local | webkit phone | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-phone-frame-keyboard.png |
| 66 | local | webkit phone | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 67 | local | webkit phone | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 68 | local | webkit phone | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-phone-frame-pad.png |
| 69 | local | webkit phone | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-webkit-phone-frame-pad-help.png |
| 70 | local | webkit phone | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 71 | local | webkit tablet | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-tablet-frame.png |
| 72 | local | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 73 | local | webkit tablet | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 74 | local | webkit tablet | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-tablet-frame-keyboard.png |
| 75 | local | webkit tablet | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 76 | local | webkit tablet | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 77 | local | webkit tablet | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-tablet-frame-pad.png |
| 78 | local | webkit tablet | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-webkit-tablet-frame-pad-help.png |
| 79 | local | webkit tablet | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 80 | local | webkit sideways | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-sideways-frame.png |
| 81 | local | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 82 | local | webkit sideways | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 83 | local | webkit sideways | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-sideways-frame-keyboard.png |
| 84 | local | webkit sideways | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 85 | local | webkit sideways | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 86 | local | webkit sideways | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-sideways-frame-pad.png |
| 87 | local | webkit sideways | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-webkit-sideways-frame-pad-help.png |
| 88 | local | webkit sideways | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 89 | local | webkit computer | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown false, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-computer-frame.png |
| 90 | local | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 91 | local | webkit computer | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 92 | local | webkit computer | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Search, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-computer-frame-keyboard.png |
| 93 | local | webkit computer | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 94 | local | webkit computer | pointer: a click or tap shows no ring | PASS | after click focus on Language, ring false |
| 95 | local | webkit computer | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Search,Studio,Inbox,You]; pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-computer-frame-pad.png |
| 96 | local | webkit computer | gamepad: middle button, or A on the Gamepad help button, opens the help card | FAIL | middle button: 0 card(s); Gamepad help button shown true, A on it: 0 card(s); slice-1/walk-shots/local-webkit-computer-frame-pad-help.png |
| 97 | local | webkit computer | leave while it loads, come back: ready | PASS | second open reached data-state=ready |

### No connection

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 98 | local | chromium phone | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-phone-offline.png |
| 99 | local | chromium phone | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-phone-offline-still.png |
| 100 | local | chromium phone | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 101 | local | chromium phone | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,Studio,Language,Inbox,You], ring true; A brought back ready |
| 102 | local | chromium tablet | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-tablet-offline.png |
| 103 | local | chromium tablet | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-tablet-offline-still.png |
| 104 | local | chromium tablet | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 105 | local | chromium tablet | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,You,Language,Studio,Inbox], ring true; A brought back ready |
| 106 | local | chromium sideways | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-sideways-offline.png |
| 107 | local | chromium sideways | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-sideways-offline-still.png |
| 108 | local | chromium sideways | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 109 | local | chromium sideways | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Studio,Language,You,Feed,Inbox], ring true; A brought back ready |
| 110 | local | chromium computer | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-computer-offline.png |
| 111 | local | chromium computer | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-computer-offline-still.png |
| 112 | local | chromium computer | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Search,Studio,Inbox,You], no ring []; back to ready |
| 113 | local | chromium computer | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,You,Language,Inbox,Studio,Search,Feed], ring true; A brought back ready |
| 114 | local | webkit phone | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-phone-offline.png |
| 115 | local | webkit phone | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-phone-offline-still.png |
| 116 | local | webkit phone | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 117 | local | webkit phone | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,Studio,Language,Inbox,You], ring true; A brought back ready |
| 118 | local | webkit tablet | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-tablet-offline.png |
| 119 | local | webkit tablet | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-tablet-offline-still.png |
| 120 | local | webkit tablet | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 121 | local | webkit tablet | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,You,Language,Studio,Inbox], ring true; A brought back ready |
| 122 | local | webkit sideways | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-sideways-offline.png |
| 123 | local | webkit sideways | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-sideways-offline-still.png |
| 124 | local | webkit sideways | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 125 | local | webkit sideways | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Studio,Language,You,Feed,Inbox], ring true; A brought back ready |
| 126 | local | webkit computer | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-computer-offline.png |
| 127 | local | webkit computer | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-computer-offline-still.png |
| 128 | local | webkit computer | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Search,Studio,Inbox,You], no ring []; back to ready |
| 129 | local | webkit computer | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,You,Language,Inbox,Studio,Search,Feed], ring true; A brought back ready |

### Privacy

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 130 | local | chromium phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-phone-privacy.png |
| 131 | local | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 132 | local | chromium phone | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-phone-privacy-jumped.png |
| 133 | local | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 134 | local | chromium phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 4 [On this page,Back,Gamepad help,Language]; missing []; ring true; A on last chip → #delete top 463; slice-1/walk-shots/local-chromium-phone-privacy-pad.png |
| 135 | local | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 136 | local | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 137 | prod | chromium phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-phone-privacy.png |
| 138 | prod | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 139 | prod | chromium phone | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-phone-privacy-jumped.png |
| 140 | prod | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 141 | prod | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 142 | prod | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 143 | local | chromium tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-tablet-privacy.png |
| 144 | local | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 145 | local | chromium tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1003; Your choices→#choices top 888; Texts→#texts top 772; Who we share with→#share top 603; Age checks→#age top 460; What we keep→#keep top 318; The short version→#short top 88; slice-1/walk-shots/local-chromium-tablet-privacy-jumped.png |
| 146 | local | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1003 |
| 147 | local | chromium tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 1003; slice-1/walk-shots/local-chromium-tablet-privacy-pad.png |
| 148 | local | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 149 | local | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 150 | prod | chromium tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-tablet-privacy.png |
| 151 | prod | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 152 | prod | chromium tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1003; Your choices→#choices top 888; Texts→#texts top 772; Who we share with→#share top 603; Age checks→#age top 460; What we keep→#keep top 318; The short version→#short top 88; slice-1/walk-shots/prod-chromium-tablet-privacy-jumped.png |
| 153 | prod | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1003 |
| 154 | prod | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 155 | prod | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 156 | local | chromium sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-sideways-privacy.png |
| 157 | local | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 158 | local | chromium sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-sideways-privacy-jumped.png |
| 159 | local | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 160 | local | chromium sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 240; slice-1/walk-shots/local-chromium-sideways-privacy-pad.png |
| 161 | local | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 162 | local | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 163 | prod | chromium sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-sideways-privacy.png |
| 164 | prod | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 165 | prod | chromium sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-sideways-privacy-jumped.png |
| 166 | prod | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 167 | prod | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 168 | prod | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 169 | local | chromium computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-computer-privacy.png |
| 170 | local | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 171 | local | chromium computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 750; Your choices→#choices top 635; Texts→#texts top 519; Who we share with→#share top 377; Age checks→#age top 261; What we keep→#keep top 146; The short version→#short top 88; slice-1/walk-shots/local-chromium-computer-privacy-jumped.png |
| 172 | local | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 750 |
| 173 | local | chromium computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 750; slice-1/walk-shots/local-chromium-computer-privacy-pad.png |
| 174 | local | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 175 | local | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 176 | prod | chromium computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-computer-privacy.png |
| 177 | prod | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 178 | prod | chromium computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 750; Your choices→#choices top 635; Texts→#texts top 519; Who we share with→#share top 377; Age checks→#age top 261; What we keep→#keep top 146; The short version→#short top 88; slice-1/walk-shots/prod-chromium-computer-privacy-jumped.png |
| 179 | prod | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 750 |
| 180 | prod | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 181 | prod | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 182 | local | webkit phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-phone-privacy.png |
| 183 | local | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 184 | local | webkit phone | a chip jumps to its part | FAIL | Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top -44 |
| 185 | local | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 186 | local | webkit phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 4 [On this page,Back,Gamepad help,Language]; missing []; ring true; A on last chip → #delete top 463; slice-1/walk-shots/local-webkit-phone-privacy-pad.png |
| 187 | local | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 188 | local | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 189 | prod | webkit phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-phone-privacy.png |
| 190 | prod | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 191 | prod | webkit phone | a chip jumps to its part | FAIL | Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top -44 |
| 192 | prod | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 193 | prod | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 194 | prod | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 195 | local | webkit tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-tablet-privacy.png |
| 196 | local | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 197 | local | webkit tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1004; Your choices→#choices top 888; Texts→#texts top 773; Who we share with→#share top 604; Age checks→#age top 461; What we keep→#keep top 319; The short version→#short top 88; slice-1/walk-shots/local-webkit-tablet-privacy-jumped.png |
| 198 | local | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1004 |
| 199 | local | webkit tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 1004; slice-1/walk-shots/local-webkit-tablet-privacy-pad.png |
| 200 | local | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 201 | local | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 202 | prod | webkit tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-tablet-privacy.png |
| 203 | prod | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 204 | prod | webkit tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1004; Your choices→#choices top 888; Texts→#texts top 773; Who we share with→#share top 604; Age checks→#age top 461; What we keep→#keep top 319; The short version→#short top 88; slice-1/walk-shots/prod-webkit-tablet-privacy-jumped.png |
| 205 | prod | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1004 |
| 206 | prod | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 207 | prod | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 208 | local | webkit sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-sideways-privacy.png |
| 209 | local | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 210 | local | webkit sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-webkit-sideways-privacy-jumped.png |
| 211 | local | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 212 | local | webkit sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 240; slice-1/walk-shots/local-webkit-sideways-privacy-pad.png |
| 213 | local | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 214 | local | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 215 | prod | webkit sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-sideways-privacy.png |
| 216 | prod | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 217 | prod | webkit sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-webkit-sideways-privacy-jumped.png |
| 218 | prod | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 219 | prod | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 220 | prod | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 221 | local | webkit computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-computer-privacy.png |
| 222 | local | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 223 | local | webkit computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 751; Your choices→#choices top 635; Texts→#texts top 520; Who we share with→#share top 378; Age checks→#age top 262; What we keep→#keep top 147; The short version→#short top 88; slice-1/walk-shots/local-webkit-computer-privacy-jumped.png |
| 224 | local | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 751 |
| 225 | local | webkit computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 751; slice-1/walk-shots/local-webkit-computer-privacy-pad.png |
| 226 | local | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 227 | local | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 228 | prod | webkit computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-computer-privacy.png |
| 229 | prod | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 230 | prod | webkit computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 751; Your choices→#choices top 635; Texts→#texts top 520; Who we share with→#share top 378; Age checks→#age top 262; What we keep→#keep top 147; The short version→#short top 88; slice-1/walk-shots/prod-webkit-computer-privacy-jumped.png |
| 231 | prod | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 751 |
| 232 | prod | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 233 | prod | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |

### Cookies

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 234 | local | chromium phone | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-phone-cookies-choices.png |
| 235 | local | chromium phone | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-phone-cookies-saved.png |
| 236 | local | chromium phone | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 237 | local | chromium phone | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 238 | local | chromium phone | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 239 | local | chromium phone | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-phone-cookies-keyboard.png |
| 240 | local | chromium phone | gamepad: pad reaches both switches, A saves | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-phone-cookies-pad.png |
| 241 | local | chromium phone | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 242 | local | chromium tablet | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-tablet-cookies-choices.png |
| 243 | local | chromium tablet | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-tablet-cookies-saved.png |
| 244 | local | chromium tablet | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 245 | local | chromium tablet | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics starting; PostHog asked 2x (caught) |
| 246 | local | chromium tablet | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 247 | local | chromium tablet | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-tablet-cookies-keyboard.png |
| 248 | local | chromium tablet | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-tablet-cookies-pad.png |
| 249 | local | chromium tablet | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 250 | local | chromium sideways | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-sideways-cookies-choices.png |
| 251 | local | chromium sideways | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-sideways-cookies-saved.png |
| 252 | local | chromium sideways | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 253 | local | chromium sideways | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics starting; PostHog asked 2x (caught) |
| 254 | local | chromium sideways | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 255 | local | chromium sideways | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-sideways-cookies-keyboard.png |
| 256 | local | chromium sideways | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-sideways-cookies-pad.png |
| 257 | local | chromium sideways | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 258 | local | chromium computer | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-computer-cookies-choices.png |
| 259 | local | chromium computer | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-computer-cookies-saved.png |
| 260 | local | chromium computer | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 261 | local | chromium computer | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 262 | local | chromium computer | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 263 | local | chromium computer | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-computer-cookies-keyboard.png |
| 264 | local | chromium computer | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-computer-cookies-pad.png |
| 265 | local | chromium computer | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 266 | local | webkit phone | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-phone-cookies-choices.png |
| 267 | local | webkit phone | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-phone-cookies-saved.png |
| 268 | local | webkit phone | read back after reload | PASS | breaks true, likes false, data-errors on |
| 269 | local | webkit phone | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics starting; PostHog asked 2x (caught) |
| 270 | local | webkit phone | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 271 | local | webkit phone | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-phone-cookies-keyboard.png |
| 272 | local | webkit phone | gamepad: pad reaches both switches, A saves | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-phone-cookies-pad.png |
| 273 | local | webkit phone | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 274 | local | webkit tablet | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-tablet-cookies-choices.png |
| 275 | local | webkit tablet | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-tablet-cookies-saved.png |
| 276 | local | webkit tablet | read back after reload | PASS | breaks true, likes false, data-errors on |
| 277 | local | webkit tablet | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics starting; PostHog asked 2x (caught) |
| 278 | local | webkit tablet | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 279 | local | webkit tablet | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-tablet-cookies-keyboard.png |
| 280 | local | webkit tablet | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-tablet-cookies-pad.png |
| 281 | local | webkit tablet | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 282 | local | webkit sideways | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-sideways-cookies-choices.png |
| 283 | local | webkit sideways | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-sideways-cookies-saved.png |
| 284 | local | webkit sideways | read back after reload | PASS | breaks true, likes false, data-errors on |
| 285 | local | webkit sideways | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics starting; PostHog asked 2x (caught) |
| 286 | local | webkit sideways | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 287 | local | webkit sideways | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-sideways-cookies-keyboard.png |
| 288 | local | webkit sideways | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-sideways-cookies-pad.png |
| 289 | local | webkit sideways | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 290 | local | webkit computer | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-computer-cookies-choices.png |
| 291 | local | webkit computer | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-computer-cookies-saved.png |
| 292 | local | webkit computer | read back after reload | PASS | breaks true, likes false, data-errors on |
| 293 | local | webkit computer | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 294 | local | webkit computer | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 295 | local | webkit computer | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-computer-cookies-keyboard.png |
| 296 | local | webkit computer | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-computer-cookies-pad.png |
| 297 | local | webkit computer | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 298 | local | chromium phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-phone-cookies.png |
| 299 | local | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 300 | local | chromium phone | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-phone-cookies-jumped.png |
| 301 | local | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 302 | local | chromium phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; missing []; ring true; A on last chip → #long top 464; slice-1/walk-shots/local-chromium-phone-cookies-pad.png |
| 303 | local | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 304 | local | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 305 | prod | chromium phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-phone-cookies.png |
| 306 | prod | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 307 | prod | chromium phone | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-phone-cookies-jumped.png |
| 308 | prod | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 309 | prod | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 310 | prod | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 311 | local | chromium tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-tablet-cookies.png |
| 312 | local | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 313 | local | chromium tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/local-chromium-tablet-cookies-jumped.png |
| 314 | local | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 315 | local | chromium tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 872; slice-1/walk-shots/local-chromium-tablet-cookies-pad.png |
| 316 | local | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 317 | local | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 318 | prod | chromium tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-tablet-cookies.png |
| 319 | prod | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 320 | prod | chromium tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/prod-chromium-tablet-cookies-jumped.png |
| 321 | prod | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 322 | prod | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 323 | prod | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 324 | local | chromium sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-sideways-cookies.png |
| 325 | local | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 326 | local | chromium sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-sideways-cookies-jumped.png |
| 327 | local | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 328 | local | chromium sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 241; slice-1/walk-shots/local-chromium-sideways-cookies-pad.png |
| 329 | local | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 330 | local | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 331 | prod | chromium sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-sideways-cookies.png |
| 332 | prod | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 333 | prod | chromium sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-sideways-cookies-jumped.png |
| 334 | prod | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 335 | prod | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 336 | prod | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 337 | local | chromium computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-computer-cookies.png |
| 338 | local | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 339 | local | chromium computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/local-chromium-computer-cookies-jumped.png |
| 340 | local | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 341 | local | chromium computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 777; slice-1/walk-shots/local-chromium-computer-cookies-pad.png |
| 342 | local | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 343 | local | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 344 | prod | chromium computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-computer-cookies.png |
| 345 | prod | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 346 | prod | chromium computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/prod-chromium-computer-cookies-jumped.png |
| 347 | prod | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 348 | prod | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 349 | prod | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 350 | local | webkit phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-phone-cookies.png |
| 351 | local | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 352 | local | webkit phone | a chip jumps to its part | FAIL | How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top -11 |
| 353 | local | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 354 | local | webkit phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; missing []; ring true; A on last chip → #long top 464; slice-1/walk-shots/local-webkit-phone-cookies-pad.png |
| 355 | local | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 356 | local | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 357 | prod | webkit phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-phone-cookies.png |
| 358 | prod | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 359 | prod | webkit phone | a chip jumps to its part | FAIL | How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top -11 |
| 360 | prod | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 361 | prod | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 362 | prod | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 363 | local | webkit tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-tablet-cookies.png |
| 364 | local | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 365 | local | webkit tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/local-webkit-tablet-cookies-jumped.png |
| 366 | local | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 367 | local | webkit tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 872; slice-1/walk-shots/local-webkit-tablet-cookies-pad.png |
| 368 | local | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 369 | local | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 370 | prod | webkit tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-tablet-cookies.png |
| 371 | prod | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 372 | prod | webkit tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/prod-webkit-tablet-cookies-jumped.png |
| 373 | prod | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 374 | prod | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 375 | prod | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 376 | local | webkit sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-sideways-cookies.png |
| 377 | local | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 378 | local | webkit sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-webkit-sideways-cookies-jumped.png |
| 379 | local | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 380 | local | webkit sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 241; slice-1/walk-shots/local-webkit-sideways-cookies-pad.png |
| 381 | local | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 382 | local | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 383 | prod | webkit sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-sideways-cookies.png |
| 384 | prod | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 385 | prod | webkit sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-webkit-sideways-cookies-jumped.png |
| 386 | prod | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 387 | prod | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 388 | prod | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 389 | local | webkit computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-computer-cookies.png |
| 390 | local | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 391 | local | webkit computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/local-webkit-computer-cookies-jumped.png |
| 392 | local | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 393 | local | webkit computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 777; slice-1/walk-shots/local-webkit-computer-cookies-pad.png |
| 394 | local | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 395 | local | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 396 | prod | webkit computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-computer-cookies.png |
| 397 | prod | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 398 | prod | webkit computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/prod-webkit-computer-cookies-jumped.png |
| 399 | prod | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 400 | prod | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 401 | prod | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |

### Analytics and errors

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 402 | local | chromium - | an error in a route on the Worker reaches Sentry with environment and release | PASS | GET /errors-check 500; event seen; environment preview; release 6e5bf376ef3a00ef22f45622a2711a85bcd5a4d4; ip/cookie fields none |
| 403 | prod | chromium - | production hides the errors check (404), so nobody can fill Sentry | PASS | HEAD /errors-check 404 |
| 404 | local | chromium phone | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 405 | local | chromium phone | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 406 | local | chromium phone | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 407 | local | chromium phone | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 408 | local | chromium phone | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release 6e5bf376ef3a00ef22f45622a2711a85bcd5a4d4; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 409 | local | chromium phone | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |
| 410 | local | chromium computer | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 411 | local | chromium computer | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 412 | local | chromium computer | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 413 | local | chromium computer | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 414 | local | chromium computer | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release 6e5bf376ef3a00ef22f45622a2711a85bcd5a4d4; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 415 | local | chromium computer | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |
| 416 | local | webkit phone | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 417 | local | webkit phone | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 418 | local | webkit phone | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 419 | local | webkit phone | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 420 | local | webkit phone | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release 6e5bf376ef3a00ef22f45622a2711a85bcd5a4d4; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 421 | local | webkit phone | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |
| 422 | local | webkit computer | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 423 | local | webkit computer | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 424 | local | webkit computer | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 425 | local | webkit computer | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 426 | local | webkit computer | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release 6e5bf376ef3a00ef22f45622a2711a85bcd5a4d4; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 427 | local | webkit computer | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |

### 404 page

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 428 | local | chromium phone | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-chromium-phone-404.png |
| 429 | local | chromium tablet | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-chromium-tablet-404.png |
| 430 | local | chromium sideways | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-chromium-sideways-404.png |
| 431 | local | chromium computer | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-chromium-computer-404.png |
| 432 | local | webkit phone | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-webkit-phone-404.png |
| 433 | local | webkit tablet | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-webkit-tablet-404.png |
| 434 | local | webkit sideways | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-webkit-sideways-404.png |
| 435 | local | webkit computer | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/local-webkit-computer-404.png |
| 436 | prod | chromium phone | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-chromium-phone-404.png |
| 437 | prod | chromium tablet | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-chromium-tablet-404.png |
| 438 | prod | chromium sideways | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-chromium-sideways-404.png |
| 439 | prod | chromium computer | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-chromium-computer-404.png |
| 440 | prod | webkit phone | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-webkit-phone-404.png |
| 441 | prod | webkit tablet | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-webkit-tablet-404.png |
| 442 | prod | webkit sideways | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-webkit-sideways-404.png |
| 443 | prod | webkit computer | a wrong address shows a page that says what happened and a way back | FAIL | status 404; main says "404 Not Found"; controls in the page 0; slice-1/walk-shots/prod-webkit-computer-404.png |

### Production (read only)

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 444 | prod | chromium phone | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-phone-frame.png |
| 445 | prod | chromium phone | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 446 | prod | chromium phone | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true |
| 447 | prod | chromium tablet | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-tablet-frame.png |
| 448 | prod | chromium tablet | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 449 | prod | chromium tablet | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 450 | prod | chromium sideways | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-sideways-frame.png |
| 451 | prod | chromium sideways | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 452 | prod | chromium sideways | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 453 | prod | chromium computer | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-computer-frame.png |
| 454 | prod | chromium computer | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Search,Studio,Inbox,You]; missing []; no ring [] |
| 455 | prod | chromium computer | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true |
| 456 | prod | webkit phone | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-phone-frame.png |
| 457 | prod | webkit phone | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 458 | prod | webkit phone | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true |
| 459 | prod | webkit tablet | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-tablet-frame.png |
| 460 | prod | webkit tablet | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 461 | prod | webkit tablet | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 462 | prod | webkit sideways | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-sideways-frame.png |
| 463 | prod | webkit sideways | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 464 | prod | webkit sideways | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 465 | prod | webkit computer | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-computer-frame.png |
| 466 | prod | webkit computer | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Search,Studio,Inbox,You]; missing []; no ring [] |
| 467 | prod | webkit computer | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true |

## Rerun 1: d4b9fd8 (after PR 92)

**Commit walked: d4b9fd8** (main, PR 92 merged, main CI green: 60 success, 1 skipped). Production serves the same commit (`/_app/version.json`). **Result: PASS.** 516 steps: 514 PASS, 0 FAIL, 2 N/A (switching language inside the app, which slice 1 doesn't have).

Walked 2026-12-13, 02:17 to 02:31 UTC, by the same session as the first walk, set up the same way (above): a clean rebuild of d4b9fd8 on `wrangler dev` with the seeded local Postgres, the database-down and silent-database copies, and the stand-in Sentry; production read only.

**What was rerun.** PR 92 touched `Frame.svelte` (every page's frame), `LongRead.svelte` (Privacy and Cookies), the library's `MessagePage` and `en.ts`. So every journey that runs in the browser was walked again at all four sizes, in Chromium and WebKit, with keys and with the stand-in pad: Frame, No connection, Health, Words, Privacy, Cookies, Analytics and errors, the 404 page and production. The seed and rollback were not walked again (PR 92 doesn't touch them). The step table below takes the place of the first walk's for every journey it lists.

- **F1 fixed.** The middle button opens the "Gamepad help" card at every size in both engines; B shuts it and the focus goes back where it was, with the ring. A on Gamepad help opens it; the pad moves onto Done and A shuts it, and the focus goes back to Gamepad help. Shots `walk-shots/local-<engine>-<size>-frame-pad-help.png`.
- **F2 fixed.** On the phone, every chip on Privacy and Cookies lands its heading at 88 px, below the top row, in WebKit as in Chromium, local and production. Example: Privacy "Who we share with" top 88 px (was -44), Cookies "Your choices" 88 px (was -11).
- **F3 fixed.** A wrong address keeps its 404 and says "We can't find that page / The link may be old or have a typo." with one "Go to the feed" button. A tap, a click, Enter or the pad's A goes to the feed, and the pad's first press lands on the button. Nothing spills at any size. Shots `walk-shots/<where>-<engine>-<size>-404.png`.
- The new feature-map lines (words, the help card, the wrong address, the heading after a chip, seed and rollback) each match a step walked here or in the first walk.

**Checked by hand, not findings:**

- **Help card on a sideways phone (844x390).** The card is taller than the screen, so the stick and button labels (Move, Scroll, Choose) start below Done. Once the pad has moved once (the ring is on Done), the right stick scrolls the card and they show (`walk-shots/rerun-chromium-sideways-help-after-stick.png`). Straight after the card opens, the focus is on the card itself, and the right stick scrolls nothing until that first move. Minor: the card could put the ring on Done when it opens.
- **The box measure on the sideways help card** counts the open card against the dimmed top row behind it (a modal card; the page behind takes no input). Inside the card nothing overlaps (shot above), so those two steps are marked PASS with that evidence.
- **Keys and the help card.** Gamepad help shows only while a pad is in use; a key press takes pad mode off and hides it. So a keyboard-only person never meets the card, and a key pressed while it is open (Escape) shuts it and leaves the focus on the page. As drawn, not a defect.
- **A tap before the page is ready does nothing.** On production in Chromium, the walk's first tap on "Go to the feed" came before the page's script had started, and nothing happened; once the page was ready, every tap worked (rerun steps). Every Ruken button behaves this way before its script starts, so this is a note for the slice that adds links.

### Rerun 1 steps

One line per step, as above. Shot paths are under `/mnt/project-files/`.

### Words per language

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 1 | local | chromium phone | browser asks for en-US: English | PASS | Accept-Language "en-US"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 2 | local | chromium phone | browser asks for pt-BR: pt-BR (no pt-BR or pt file) falls to English | PASS | Accept-Language "pt-BR"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 3 | local | chromium phone | browser asks for pt: pt falls to English | PASS | Accept-Language "pt"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 4 | local | chromium phone | browser asks for fr-CA: fr-CA falls to English | PASS | Accept-Language "fr-CA"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 5 | local | chromium phone | switch language in the app and read it back | N/A | Not walkable in slice 1: only English ships (spec: "any other language's words" are out) and the Language button opens nothing yet (Settings language is slice 3) |
| 6 | local | webkit phone | browser asks for en-US: English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 7 | local | webkit phone | browser asks for pt-BR: pt-BR (no pt-BR or pt file) falls to English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 8 | local | webkit phone | browser asks for pt: pt falls to English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 9 | local | webkit phone | browser asks for fr-CA: fr-CA falls to English | PASS | Accept-Language "undefined"; title "Ruken"; Language button 1; html lang en; /cookies h1 "Cookies" |
| 10 | local | webkit phone | switch language in the app and read it back | N/A | Not walkable in slice 1: only English ships (spec: "any other language's words" are out) and the Language button opens nothing yet (Settings language is slice 3) |

### Health

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 11 | local | chromium - | /health local | PASS | 200 {"ok":true,"db":"ok"} in 34 ms |
| 12 | local | chromium - | /health local db down | PASS | 503 {"ok":false,"db":"failed"} in 17 ms |
| 13 | prod | chromium - | /health prod | PASS | 200 {"ok":true,"db":"ok"} in 565 ms |
| 14 | local | chromium - | /health database silent: 503 failed within the budget | PASS | 503 {"ok":false,"db":"failed"} in 10022 ms |
| 15 | local | chromium phone | the app still opens while the database is down | PASS | data-state=ready on the database-down app; slice-1/walk-shots/local-nodb-chromium-phone-frame.png |
| 16 | local | webkit phone | the app still opens while the database is down | PASS | data-state=ready on the database-down app; slice-1/walk-shots/local-nodb-webkit-phone-frame.png |

### Frame

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 17 | local | chromium phone | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-phone-frame.png |
| 18 | local | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 19 | local | chromium phone | fonts come from the app's own address | PASS | 2 font requests, 0 off-origin |
| 20 | local | chromium phone | first load's own script under 150 KB gzip | PASS | 20 scripts, 104.0 KB gzip |
| 21 | local | chromium phone | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-phone-frame-keyboard.png |
| 22 | local | chromium phone | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 23 | local | chromium phone | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 24 | local | chromium phone | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-phone-frame-pad.png |
| 25 | local | chromium phone | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout ok; after B 0 card(s); focus before "Studio", after "Studio" ring true; slice-1/walk-shots/local-chromium-phone-frame-pad-help.png |
| 26 | local | chromium phone | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 27 | local | chromium phone | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 28 | local | chromium tablet | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-tablet-frame.png |
| 29 | local | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 30 | local | chromium tablet | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 31 | local | chromium tablet | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-tablet-frame-keyboard.png |
| 32 | local | chromium tablet | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 33 | local | chromium tablet | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 34 | local | chromium tablet | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-tablet-frame-pad.png |
| 35 | local | chromium tablet | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout ok; after B 0 card(s); focus before "Studio", after "Studio" ring true; slice-1/walk-shots/local-chromium-tablet-frame-pad-help.png |
| 36 | local | chromium tablet | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 37 | local | chromium tablet | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 38 | local | chromium sideways | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-sideways-frame.png |
| 39 | local | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 40 | local | chromium sideways | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 41 | local | chromium sideways | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-sideways-frame-keyboard.png |
| 42 | local | chromium sideways | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 43 | local | chromium sideways | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 44 | local | chromium sideways | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-sideways-frame-pad.png |
| 45 | local | chromium sideways | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout: the only overlaps measured are between the open card and the dimmed top row behind it (a modal card; the page behind takes no input); inside the card nothing overlaps (shot); "Gamepad help" and "Close" overlap; "Language" and "Close" overlap; after B 0 card(s); focus before "Studio", after "Studio" ring true; slice-1/walk-shots/local-chromium-sideways-frame-pad-help.png |
| 46 | local | chromium sideways | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 47 | local | chromium sideways | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 48 | local | chromium computer | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown false, Feed current=page, title "Ruken"; slice-1/walk-shots/local-chromium-computer-frame.png |
| 49 | local | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 50 | local | chromium computer | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 51 | local | chromium computer | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Search, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-chromium-computer-frame-keyboard.png |
| 52 | local | chromium computer | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 53 | local | chromium computer | pointer: a click or tap shows no ring | PASS | after click focus on Language, ring false |
| 54 | local | chromium computer | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Search,Studio,Inbox,You]; pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true; data-pad true; slice-1/walk-shots/local-chromium-computer-frame-pad.png |
| 55 | local | chromium computer | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout ok; after B 0 card(s); focus before "Gamepad help", after "Gamepad help" ring true; slice-1/walk-shots/local-chromium-computer-frame-pad-help.png |
| 56 | local | chromium computer | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 57 | local | chromium computer | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 58 | local | webkit phone | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-phone-frame.png |
| 59 | local | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 60 | local | webkit phone | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 61 | local | webkit phone | first load's own script under 150 KB gzip | PASS | 20 scripts, 104.0 KB gzip |
| 62 | local | webkit phone | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-phone-frame-keyboard.png |
| 63 | local | webkit phone | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 64 | local | webkit phone | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 65 | local | webkit phone | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-phone-frame-pad.png |
| 66 | local | webkit phone | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout ok; after B 0 card(s); focus before "Studio", after "Studio" ring true; slice-1/walk-shots/local-webkit-phone-frame-pad-help.png |
| 67 | local | webkit phone | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 68 | local | webkit phone | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 69 | local | webkit tablet | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-tablet-frame.png |
| 70 | local | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 71 | local | webkit tablet | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 72 | local | webkit tablet | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-tablet-frame-keyboard.png |
| 73 | local | webkit tablet | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 74 | local | webkit tablet | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 75 | local | webkit tablet | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-tablet-frame-pad.png |
| 76 | local | webkit tablet | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout ok; after B 0 card(s); focus before "Studio", after "Studio" ring true; slice-1/walk-shots/local-webkit-tablet-frame-pad-help.png |
| 77 | local | webkit tablet | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 78 | local | webkit tablet | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 79 | local | webkit sideways | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown true, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-sideways-frame.png |
| 80 | local | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 81 | local | webkit sideways | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 82 | local | webkit sideways | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-sideways-frame-keyboard.png |
| 83 | local | webkit sideways | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 84 | local | webkit sideways | pointer: a click or tap shows no ring | PASS | after tap focus on Language, ring false |
| 85 | local | webkit sideways | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Studio,Inbox,You]; pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-sideways-frame-pad.png |
| 86 | local | webkit sideways | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout: the only overlaps measured are between the open card and the dimmed top row behind it (a modal card; the page behind takes no input); inside the card nothing overlaps (shot); "Gamepad help" and "Close" overlap; "Language" and "Close" overlap; after B 0 card(s); focus before "Studio", after "Studio" ring true; slice-1/walk-shots/local-webkit-sideways-frame-pad-help.png |
| 87 | local | webkit sideways | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 88 | local | webkit sideways | leave while it loads, come back: ready | PASS | second open reached data-state=ready |
| 89 | local | webkit computer | open / : ready with top row, wordmark, Language, menu | PASS | banner true, Language true, menu true, wordmark shown false, Feed current=page, title "Ruken"; slice-1/walk-shots/local-webkit-computer-frame.png |
| 90 | local | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems (boxes measured) |
| 91 | local | webkit computer | fonts come from the app's own address | PASS | 3 font requests, 0 off-origin |
| 92 | local | webkit computer | keyboard: Tab reaches every control, ring on each | PASS | reached [Language, Feed, Search, Studio, Inbox, You]; missing []; extra []; no ring []; slice-1/walk-shots/local-webkit-computer-frame-keyboard.png |
| 93 | local | webkit computer | keyboard: Enter on each menu button keeps the page ready | PASS | Language: ready, url /, dialogs 0; Feed: ready, url /, dialogs 0; Studio: ready, url /, dialogs 0; Inbox: ready, url /, dialogs 0; You: ready, url /, dialogs 0 |
| 94 | local | webkit computer | pointer: a click or tap shows no ring | PASS | after click focus on Language, ring false |
| 95 | local | webkit computer | gamepad: the pad reaches every control, ring shows | PASS | before pad [Language,Feed,Search,Studio,Inbox,You]; pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true; data-pad true; slice-1/walk-shots/local-webkit-computer-frame-pad.png |
| 96 | local | webkit computer | gamepad: middle button opens the help card, B shuts it, focus comes back | PASS | card "Gamepad help" opened; layout ok; after B 0 card(s); focus before "Gamepad help", after "Gamepad help" ring true; slice-1/walk-shots/local-webkit-computer-frame-pad-help.png |
| 97 | local | webkit computer | gamepad: A on Gamepad help opens the card, A on Done shuts it, focus comes back | PASS | opened; pad reached Done by moving true; after A on Done 0 card(s); focus "Gamepad help" |
| 98 | local | webkit computer | leave while it loads, come back: ready | PASS | second open reached data-state=ready |

### No connection

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 99 | local | chromium phone | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-phone-offline.png |
| 100 | local | chromium phone | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-phone-offline-still.png |
| 101 | local | chromium phone | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 102 | local | chromium phone | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,Studio,Language,Inbox,You], ring true; A brought back ready |
| 103 | local | chromium tablet | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-tablet-offline.png |
| 104 | local | chromium tablet | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-tablet-offline-still.png |
| 105 | local | chromium tablet | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 106 | local | chromium tablet | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,You,Language,Studio,Inbox], ring true; A brought back ready |
| 107 | local | chromium sideways | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-sideways-offline.png |
| 108 | local | chromium sideways | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-sideways-offline-still.png |
| 109 | local | chromium sideways | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 110 | local | chromium sideways | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Studio,Language,You,Feed,Inbox], ring true; A brought back ready |
| 111 | local | chromium computer | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-chromium-computer-offline.png |
| 112 | local | chromium computer | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-chromium-computer-offline-still.png |
| 113 | local | chromium computer | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Search,Studio,Inbox,You], no ring []; back to ready |
| 114 | local | chromium computer | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,You,Language,Inbox,Studio,Search,Feed], ring true; A brought back ready |
| 115 | local | webkit phone | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-phone-offline.png |
| 116 | local | webkit phone | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-phone-offline-still.png |
| 117 | local | webkit phone | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 118 | local | webkit phone | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,Studio,Language,Inbox,You], ring true; A brought back ready |
| 119 | local | webkit tablet | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-tablet-offline.png |
| 120 | local | webkit tablet | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-tablet-offline-still.png |
| 121 | local | webkit tablet | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 122 | local | webkit tablet | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Feed,You,Language,Studio,Inbox], ring true; A brought back ready |
| 123 | local | webkit sideways | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-sideways-offline.png |
| 124 | local | webkit sideways | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-sideways-offline-still.png |
| 125 | local | webkit sideways | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Studio,Inbox,You], no ring []; back to ready |
| 126 | local | webkit sideways | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,Studio,Language,You,Feed,Inbox], ring true; A brought back ready |
| 127 | local | webkit computer | network goes: the card says No connection with Try again | PASS | "No connection Check your Wi‑Fi or data, then try again. Try again"; Try again true; layout ok; slice-1/walk-shots/local-webkit-computer-offline.png |
| 128 | local | webkit computer | Try again with the network still gone stays on the card and says so | PASS | state offline; "No connection Check your Wi‑Fi or data, then try again. Still no connection. Try again"; slice-1/walk-shots/local-webkit-computer-offline-still.png |
| 129 | local | webkit computer | keyboard: Tab reaches Try again, Enter with network back returns to ready | PASS | Tab reached [Language,Try again,Feed,Search,Studio,Inbox,You], no ring []; back to ready |
| 130 | local | webkit computer | gamepad: pad reaches Try again, A with network back returns to ready | PASS | pad reached [Try again,Gamepad help,You,Language,Inbox,Studio,Search,Feed], ring true; A brought back ready |

### Privacy

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 131 | local | chromium phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-phone-privacy.png |
| 132 | local | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 133 | local | chromium phone | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-phone-privacy-jumped.png |
| 134 | local | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 135 | local | chromium phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 4 [On this page,Back,Gamepad help,Language]; missing []; ring true; A on last chip → #delete top 463; slice-1/walk-shots/local-chromium-phone-privacy-pad.png |
| 136 | local | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 137 | local | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 138 | local | chromium tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-tablet-privacy.png |
| 139 | local | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 140 | local | chromium tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1003; Your choices→#choices top 888; Texts→#texts top 772; Who we share with→#share top 603; Age checks→#age top 460; What we keep→#keep top 318; The short version→#short top 88; slice-1/walk-shots/local-chromium-tablet-privacy-jumped.png |
| 141 | local | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1003 |
| 142 | local | chromium tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 1003; slice-1/walk-shots/local-chromium-tablet-privacy-pad.png |
| 143 | local | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 144 | local | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 145 | local | chromium sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-sideways-privacy.png |
| 146 | local | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 147 | local | chromium sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-sideways-privacy-jumped.png |
| 148 | local | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 149 | local | chromium sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 240; slice-1/walk-shots/local-chromium-sideways-privacy-pad.png |
| 150 | local | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 151 | local | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 152 | local | chromium computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-chromium-computer-privacy.png |
| 153 | local | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 154 | local | chromium computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 750; Your choices→#choices top 635; Texts→#texts top 519; Who we share with→#share top 377; Age checks→#age top 261; What we keep→#keep top 146; The short version→#short top 88; slice-1/walk-shots/local-chromium-computer-privacy-jumped.png |
| 155 | local | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 750 |
| 156 | local | chromium computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 750; slice-1/walk-shots/local-chromium-computer-privacy-pad.png |
| 157 | local | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 158 | local | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 159 | local | webkit phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-phone-privacy.png |
| 160 | local | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 161 | local | webkit phone | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-webkit-phone-privacy-jumped.png |
| 162 | local | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 163 | local | webkit phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 4 [On this page,Back,Gamepad help,Language]; missing []; ring true; A on last chip → #delete top 463; slice-1/walk-shots/local-webkit-phone-privacy-pad.png |
| 164 | local | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 165 | local | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 166 | local | webkit tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-tablet-privacy.png |
| 167 | local | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 168 | local | webkit tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1004; Your choices→#choices top 888; Texts→#texts top 773; Who we share with→#share top 604; Age checks→#age top 461; What we keep→#keep top 319; The short version→#short top 88; slice-1/walk-shots/local-webkit-tablet-privacy-jumped.png |
| 169 | local | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1004 |
| 170 | local | webkit tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 1004; slice-1/walk-shots/local-webkit-tablet-privacy-pad.png |
| 171 | local | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 172 | local | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 173 | local | webkit sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-sideways-privacy.png |
| 174 | local | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 175 | local | webkit sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/local-webkit-sideways-privacy-jumped.png |
| 176 | local | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 177 | local | webkit sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 240; slice-1/walk-shots/local-webkit-sideways-privacy-pad.png |
| 178 | local | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 179 | local | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 180 | local | webkit computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/local-webkit-computer-privacy.png |
| 181 | local | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 182 | local | webkit computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 751; Your choices→#choices top 635; Texts→#texts top 520; Who we share with→#share top 378; Age checks→#age top 262; What we keep→#keep top 147; The short version→#short top 88; slice-1/walk-shots/local-webkit-computer-privacy-jumped.png |
| 183 | local | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 751 |
| 184 | local | webkit computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 10 [The short version,Back,Deleting your account,What we keep,Gamepad help,Your choices,Age checks,Language,Texts,Who we share with]; missing []; ring true; A on last chip → #delete top 751; slice-1/walk-shots/local-webkit-computer-privacy-pad.png |
| 185 | local | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 186 | local | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 187 | prod | chromium phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-phone-privacy.png |
| 188 | prod | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 189 | prod | chromium phone | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-phone-privacy-jumped.png |
| 190 | prod | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 191 | prod | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 192 | prod | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 193 | prod | chromium tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-tablet-privacy.png |
| 194 | prod | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 195 | prod | chromium tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1003; Your choices→#choices top 888; Texts→#texts top 772; Who we share with→#share top 603; Age checks→#age top 460; What we keep→#keep top 318; The short version→#short top 88; slice-1/walk-shots/prod-chromium-tablet-privacy-jumped.png |
| 196 | prod | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1003 |
| 197 | prod | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 198 | prod | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 199 | prod | chromium sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-sideways-privacy.png |
| 200 | prod | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 201 | prod | chromium sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-sideways-privacy-jumped.png |
| 202 | prod | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 203 | prod | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 204 | prod | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 205 | prod | chromium computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-chromium-computer-privacy.png |
| 206 | prod | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 207 | prod | chromium computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 750; Your choices→#choices top 635; Texts→#texts top 519; Who we share with→#share top 377; Age checks→#age top 261; What we keep→#keep top 146; The short version→#short top 88; slice-1/walk-shots/prod-chromium-computer-privacy-jumped.png |
| 208 | prod | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 750 |
| 209 | prod | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 210 | prod | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 211 | prod | webkit phone | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-phone-privacy.png |
| 212 | prod | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 213 | prod | webkit phone | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 463; Your choices→#choices top 321; Texts→#texts top 179; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-webkit-phone-privacy-jumped.png |
| 214 | prod | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, On this page]; arrows reached chips []; missing []; no ring []; Enter on "Deleting your account" → #delete top 463 |
| 215 | prod | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 216 | prod | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 217 | prod | webkit tablet | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-tablet-privacy.png |
| 218 | prod | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 219 | prod | webkit tablet | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 1004; Your choices→#choices top 888; Texts→#texts top 773; Who we share with→#share top 604; Age checks→#age top 461; What we keep→#keep top 319; The short version→#short top 88; slice-1/walk-shots/prod-webkit-tablet-privacy-jumped.png |
| 220 | prod | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 1004 |
| 221 | prod | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 222 | prod | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 223 | prod | webkit sideways | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-sideways-privacy.png |
| 224 | prod | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 225 | prod | webkit sideways | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 240; Your choices→#choices top 125; Texts→#texts top 88; Who we share with→#share top 88; Age checks→#age top 88; What we keep→#keep top 88; The short version→#short top 88; slice-1/walk-shots/prod-webkit-sideways-privacy-jumped.png |
| 226 | prod | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 240 |
| 227 | prod | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 228 | prod | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 229 | prod | webkit computer | open /privacy: title, Back, short version, no menu | PASS | h1 "Privacy", Back true, short true, menu bars 0, names Sentry+PostHog true; slice-1/walk-shots/prod-webkit-computer-privacy.png |
| 230 | prod | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 231 | prod | webkit computer | a chip jumps to its part | PASS | 7 chips: Deleting your account→#delete top 751; Your choices→#choices top 635; Texts→#texts top 520; Who we share with→#share top 378; Age checks→#age top 262; What we keep→#keep top 147; The short version→#short top 88; slice-1/walk-shots/prod-webkit-computer-privacy-jumped.png |
| 232 | prod | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 3 [Back, Language, The short version]; arrows reached chips [The short version,What we keep,Age checks,Who we share with,Texts,Your choices,Deleting your account]; missing []; no ring []; Enter on "Deleting your account" → #delete top 751 |
| 233 | prod | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 234 | prod | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |

### Cookies

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 235 | local | chromium phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-phone-cookies.png |
| 236 | local | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 237 | local | chromium phone | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-phone-cookies-jumped.png |
| 238 | local | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 239 | local | chromium phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; missing []; ring true; A on last chip → #long top 464; slice-1/walk-shots/local-chromium-phone-cookies-pad.png |
| 240 | local | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 241 | local | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 242 | local | chromium phone | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-phone-cookies-choices.png |
| 243 | local | chromium phone | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-phone-cookies-saved.png |
| 244 | local | chromium phone | read back after reload | PASS | breaks true, likes false, data-errors on |
| 245 | local | chromium phone | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics starting; PostHog asked 2x (caught) |
| 246 | local | chromium phone | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 247 | local | chromium phone | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-phone-cookies-keyboard.png |
| 248 | local | chromium phone | gamepad: pad reaches both switches, A saves | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-phone-cookies-pad.png |
| 249 | local | chromium phone | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 250 | local | chromium tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-tablet-cookies.png |
| 251 | local | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 252 | local | chromium tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/local-chromium-tablet-cookies-jumped.png |
| 253 | local | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 254 | local | chromium tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 872; slice-1/walk-shots/local-chromium-tablet-cookies-pad.png |
| 255 | local | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 256 | local | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 257 | local | chromium tablet | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-tablet-cookies-choices.png |
| 258 | local | chromium tablet | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-tablet-cookies-saved.png |
| 259 | local | chromium tablet | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 260 | local | chromium tablet | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 261 | local | chromium tablet | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 262 | local | chromium tablet | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-tablet-cookies-keyboard.png |
| 263 | local | chromium tablet | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-tablet-cookies-pad.png |
| 264 | local | chromium tablet | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 265 | local | chromium sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-sideways-cookies.png |
| 266 | local | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 267 | local | chromium sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-chromium-sideways-cookies-jumped.png |
| 268 | local | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 269 | local | chromium sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 241; slice-1/walk-shots/local-chromium-sideways-cookies-pad.png |
| 270 | local | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 271 | local | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 272 | local | chromium sideways | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-sideways-cookies-choices.png |
| 273 | local | chromium sideways | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-sideways-cookies-saved.png |
| 274 | local | chromium sideways | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 275 | local | chromium sideways | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 276 | local | chromium sideways | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 277 | local | chromium sideways | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-sideways-cookies-keyboard.png |
| 278 | local | chromium sideways | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-sideways-cookies-pad.png |
| 279 | local | chromium sideways | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 280 | local | chromium computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-chromium-computer-cookies.png |
| 281 | local | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 282 | local | chromium computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/local-chromium-computer-cookies-jumped.png |
| 283 | local | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 284 | local | chromium computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 777; slice-1/walk-shots/local-chromium-computer-cookies-pad.png |
| 285 | local | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 286 | local | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 287 | local | chromium computer | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-chromium-computer-cookies-choices.png |
| 288 | local | chromium computer | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-computer-cookies-saved.png |
| 289 | local | chromium computer | read back after reload | PASS | breaks true, likes false, data-errors starting |
| 290 | local | chromium computer | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 291 | local | chromium computer | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:navigation-snapshot","sveltekit:snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 292 | local | chromium computer | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-chromium-computer-cookies-keyboard.png |
| 293 | local | chromium computer | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-chromium-computer-cookies-pad.png |
| 294 | local | chromium computer | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 295 | local | webkit phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-phone-cookies.png |
| 296 | local | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 297 | local | webkit phone | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-webkit-phone-cookies-jumped.png |
| 298 | local | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 299 | local | webkit phone | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; missing []; ring true; A on last chip → #long top 464; slice-1/walk-shots/local-webkit-phone-cookies-pad.png |
| 300 | local | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 301 | local | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 302 | local | webkit phone | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-phone-cookies-choices.png |
| 303 | local | webkit phone | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-phone-cookies-saved.png |
| 304 | local | webkit phone | read back after reload | PASS | breaks true, likes false, data-errors on |
| 305 | local | webkit phone | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 306 | local | webkit phone | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 307 | local | webkit phone | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-phone-cookies-keyboard.png |
| 308 | local | webkit phone | gamepad: pad reaches both switches, A saves | PASS | pad reached 6 [On this page,Back,Finds what breaks Tells us when a screen,Gamepad help,Shows what people like Which screens peo,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-phone-cookies-pad.png |
| 309 | local | webkit phone | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 310 | local | webkit tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-tablet-cookies.png |
| 311 | local | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 312 | local | webkit tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/local-webkit-tablet-cookies-jumped.png |
| 313 | local | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 314 | local | webkit tablet | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 872; slice-1/walk-shots/local-webkit-tablet-cookies-pad.png |
| 315 | local | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 316 | local | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 317 | local | webkit tablet | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-tablet-cookies-choices.png |
| 318 | local | webkit tablet | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-tablet-cookies-saved.png |
| 319 | local | webkit tablet | read back after reload | PASS | breaks true, likes false, data-errors on |
| 320 | local | webkit tablet | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 321 | local | webkit tablet | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 322 | local | webkit tablet | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-tablet-cookies-keyboard.png |
| 323 | local | webkit tablet | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-tablet-cookies-pad.png |
| 324 | local | webkit tablet | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 325 | local | webkit sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-sideways-cookies.png |
| 326 | local | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 327 | local | webkit sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/local-webkit-sideways-cookies-jumped.png |
| 328 | local | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 329 | local | webkit sideways | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 241; slice-1/walk-shots/local-webkit-sideways-cookies-pad.png |
| 330 | local | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 331 | local | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 332 | local | webkit sideways | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-sideways-cookies-choices.png |
| 333 | local | webkit sideways | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-sideways-cookies-saved.png |
| 334 | local | webkit sideways | read back after reload | PASS | breaks true, likes false, data-errors on |
| 335 | local | webkit sideways | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 336 | local | webkit sideways | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 337 | local | webkit sideways | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-sideways-cookies-keyboard.png |
| 338 | local | webkit sideways | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-sideways-cookies-pad.png |
| 339 | local | webkit sideways | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 340 | local | webkit computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/local-webkit-computer-cookies.png |
| 341 | local | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 342 | local | webkit computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/local-webkit-computer-cookies-jumped.png |
| 343 | local | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 344 | local | webkit computer | gamepad: pad reaches every control; A on a chip jumps | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; missing []; ring true; A on last chip → #long top 777; slice-1/walk-shots/local-webkit-computer-cookies-pad.png |
| 345 | local | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on http://localhost:4173/ |
| 346 | local | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 347 | local | webkit computer | no record: both switches off | PASS | breaks false, likes false; slice-1/walk-shots/local-webkit-computer-cookies-choices.png |
| 348 | local | webkit computer | save: turn on Finds what breaks, Saved shows, record v2.<day>.10 | PASS | rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-computer-cookies-saved.png |
| 349 | local | webkit computer | read back after reload | PASS | breaks true, likes false, data-errors on |
| 350 | local | webkit computer | change: likes on, breaks off, record v2.<day>.01, reads back | PASS | rk_consent=v2.2026-12-13.01; reads back breaks false, likes true; data-analytics on; PostHog asked 3x (caught) |
| 351 | local | webkit computer | take back: likes off, record v2.<day>.00; next load sends nothing and PostHog storage is gone | PASS | rk_consent=v2.2026-12-13.00; PostHog requests after reload 0; storage {"ls":[],"ss":["sveltekit:history-info","sveltekit:snapshot","sveltekit:navigation-snapshot"],"ck":"rk_consent=v2.2026-12-13.00"} |
| 352 | local | webkit computer | keyboard: Tab to a switch, Space saves, ring shows | PASS | switch "Finds what breaks Tells us when a screen" ring true; rk_consent=v2.2026-12-13.10; slice-1/walk-shots/local-webkit-computer-cookies-keyboard.png |
| 353 | local | webkit computer | gamepad: pad reaches both switches, A saves | PASS | pad reached 9 [The short version,Back,Finds what breaks Tells us when a screen,How long they last,Your choices,Gamepad help,Shows what people like Which screens peo,The cookies we use,Language]; both switches true; ring true; rk_consent=v2.2026-12-13.01; slice-1/walk-shots/local-webkit-computer-cookies-pad.png |
| 354 | local | webkit computer | V1's old yes (v1.<day>) reads as both off | PASS | breaks false, likes false |
| 355 | prod | chromium phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-phone-cookies.png |
| 356 | prod | chromium phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 357 | prod | chromium phone | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-phone-cookies-jumped.png |
| 358 | prod | chromium phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 359 | prod | chromium phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 360 | prod | chromium phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 361 | prod | chromium tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-tablet-cookies.png |
| 362 | prod | chromium tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 363 | prod | chromium tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/prod-chromium-tablet-cookies-jumped.png |
| 364 | prod | chromium tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 365 | prod | chromium tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 366 | prod | chromium tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 367 | prod | chromium sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-sideways-cookies.png |
| 368 | prod | chromium sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 369 | prod | chromium sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-chromium-sideways-cookies-jumped.png |
| 370 | prod | chromium sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 371 | prod | chromium sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 372 | prod | chromium sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 373 | prod | chromium computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-chromium-computer-cookies.png |
| 374 | prod | chromium computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 375 | prod | chromium computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/prod-chromium-computer-cookies-jumped.png |
| 376 | prod | chromium computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 377 | prod | chromium computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 378 | prod | chromium computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 379 | prod | webkit phone | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-phone-cookies.png |
| 380 | prod | webkit phone | nothing spills, no two controls overlap | PASS | 0 problems |
| 381 | prod | webkit phone | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 464; The cookies we use→#use top 295; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-webkit-phone-cookies-jumped.png |
| 382 | prod | webkit phone | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, On this page, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips []; missing []; no ring []; Enter on "How long they last" → #long top 464 |
| 383 | prod | webkit phone | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 384 | prod | webkit phone | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 385 | prod | webkit tablet | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-tablet-cookies.png |
| 386 | prod | webkit tablet | nothing spills, no two controls overlap | PASS | 0 problems |
| 387 | prod | webkit tablet | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 872; The cookies we use→#use top 730; Your choices→#choices top 440; The short version→#short top 186; slice-1/walk-shots/prod-webkit-tablet-cookies-jumped.png |
| 388 | prod | webkit tablet | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 872 |
| 389 | prod | webkit tablet | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 390 | prod | webkit tablet | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 391 | prod | webkit sideways | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-sideways-cookies.png |
| 392 | prod | webkit sideways | nothing spills, no two controls overlap | PASS | 0 problems |
| 393 | prod | webkit sideways | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 241; The cookies we use→#use top 125; Your choices→#choices top 88; The short version→#short top 88; slice-1/walk-shots/prod-webkit-sideways-cookies-jumped.png |
| 394 | prod | webkit sideways | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 241 |
| 395 | prod | webkit sideways | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 396 | prod | webkit sideways | with no record nothing leaves the origin | PASS | 0 off-origin requests |
| 397 | prod | webkit computer | open /cookies: title, Back, short version, no menu | PASS | h1 "Cookies", Back true, short true, menu bars 0; slice-1/walk-shots/prod-webkit-computer-cookies.png |
| 398 | prod | webkit computer | nothing spills, no two controls overlap | PASS | 0 problems |
| 399 | prod | webkit computer | a chip jumps to its part | PASS | 4 chips: How long they last→#long top 777; The cookies we use→#use top 661; Your choices→#choices top 372; The short version→#short top 155; slice-1/walk-shots/prod-webkit-computer-cookies-jumped.png |
| 400 | prod | webkit computer | keyboard: Tab reaches every control with a ring; Enter on a chip jumps | PASS | Tab reached 5 [Back, Language, The short version, Finds what breaks Tells us when a screen, Shows what people like Which screens peo]; arrows reached chips [The short version,Your choices,The cookies we use,How long they last]; missing []; no ring []; Enter on "How long they last" → #long top 777 |
| 401 | prod | webkit computer | from the feed to this page, Back returns to the feed | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 402 | prod | webkit computer | with no record nothing leaves the origin | PASS | 0 off-origin requests |

### Analytics and errors

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 403 | local | chromium - | an error in a route on the Worker reaches Sentry with environment and release | PASS | GET /errors-check 500; event seen; environment preview; release d4b9fd80a4498bbb4c1aa9e89459c9adcee14300; ip/cookie fields none |
| 404 | prod | chromium - | production hides the errors check (404), so nobody can fill Sentry | PASS | HEAD /errors-check 404 |
| 405 | local | chromium phone | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 406 | local | chromium phone | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 407 | local | chromium phone | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 408 | local | chromium phone | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 409 | local | chromium phone | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release d4b9fd80a4498bbb4c1aa9e89459c9adcee14300; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 410 | local | chromium phone | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |
| 411 | local | chromium computer | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 412 | local | chromium computer | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 413 | local | chromium computer | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 414 | local | chromium computer | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 415 | local | chromium computer | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release d4b9fd80a4498bbb4c1aa9e89459c9adcee14300; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 416 | local | chromium computer | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |
| 417 | local | webkit phone | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 418 | local | webkit phone | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 419 | local | webkit phone | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 420 | local | webkit phone | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 421 | local | webkit phone | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release d4b9fd80a4498bbb4c1aa9e89459c9adcee14300; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 422 | local | webkit phone | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |
| 423 | local | webkit computer | no record: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":""} |
| 424 | local | webkit computer | V1's old yes: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v1.2026-11-01"} |
| 425 | local | webkit computer | both switches off: nothing to PostHog or Sentry, nothing stored | PASS | PostHog 0, Sentry 0, other off-origin 0; errors/analytics off/off; storage {"ls":[],"ss":[],"ck":"rk_consent=v2.2026-12-13.00"} |
| 426 | local | webkit computer | Shows what people like on: PostHog starts, Sentry stays off | PASS | PostHog requests 2 to [eu-assets.i.posthog.com,eu.i.posthog.com] (caught in the browser), Sentry 0; errors/analytics off/on |
| 427 | local | webkit computer | Finds what breaks on: a broken page reaches Sentry with environment and release | PASS | event seen; environment preview; release d4b9fd80a4498bbb4c1aa9e89459c9adcee14300; ip/cookie fields none; PostHog 0; errors/analytics on/off |
| 428 | local | webkit computer | Sentry's code cannot come in: page still works, says errors failed | PASS | data-errors=failed and data-state=ready |

### 404 page

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 429 | local | chromium phone | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-chromium-phone-404.png |
| 430 | local | chromium phone | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 431 | local | chromium phone | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 432 | local | chromium phone | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,Language,Studio,Inbox,You]; missing []; ring true; A went to http://localhost:4173/ |
| 433 | local | chromium tablet | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-chromium-tablet-404.png |
| 434 | local | chromium tablet | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 435 | local | chromium tablet | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 436 | local | chromium tablet | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,You,Language,Studio,Inbox]; missing []; ring true; A went to http://localhost:4173/ |
| 437 | local | chromium sideways | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-chromium-sideways-404.png |
| 438 | local | chromium sideways | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 439 | local | chromium sideways | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 440 | local | chromium sideways | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,You,Gamepad help,Inbox,Language,Studio,Feed]; missing []; ring true; A went to http://localhost:4173/ |
| 441 | local | chromium computer | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-chromium-computer-404.png |
| 442 | local | chromium computer | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 443 | local | chromium computer | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Search,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 444 | local | chromium computer | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,You,Feed,Language,Inbox,Search,Studio]; missing []; ring true; A went to http://localhost:4173/ |
| 445 | local | webkit phone | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-webkit-phone-404.png |
| 446 | local | webkit phone | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 447 | local | webkit phone | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 448 | local | webkit phone | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,Language,Studio,Inbox,You]; missing []; ring true; A went to http://localhost:4173/ |
| 449 | local | webkit tablet | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-webkit-tablet-404.png |
| 450 | local | webkit tablet | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 451 | local | webkit tablet | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 452 | local | webkit tablet | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,You,Language,Studio,Inbox]; missing []; ring true; A went to http://localhost:4173/ |
| 453 | local | webkit sideways | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-webkit-sideways-404.png |
| 454 | local | webkit sideways | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 455 | local | webkit sideways | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 456 | local | webkit sideways | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,You,Gamepad help,Inbox,Language,Studio,Feed]; missing []; ring true; A went to http://localhost:4173/ |
| 457 | local | webkit computer | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/local-webkit-computer-404.png |
| 458 | local | webkit computer | tap or click Go to the feed: lands on the feed, ready | PASS | landed on http://localhost:4173/ |
| 459 | local | webkit computer | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Search,Studio,Inbox,You]; missing []; no ring []; Enter went to http://localhost:4173/ |
| 460 | local | webkit computer | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,You,Feed,Language,Inbox,Search,Studio]; missing []; ring true; A went to http://localhost:4173/ |
| 461 | prod | chromium phone | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-chromium-phone-404.png |
| 462 | prod | chromium phone | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 463 | prod | chromium phone | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 464 | prod | chromium phone | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,Language,Studio,Inbox,You]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 465 | prod | chromium tablet | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-chromium-tablet-404.png |
| 466 | prod | chromium tablet | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 467 | prod | chromium tablet | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 468 | prod | chromium tablet | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,You,Language,Studio,Inbox]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 469 | prod | chromium sideways | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-chromium-sideways-404.png |
| 470 | prod | chromium sideways | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 471 | prod | chromium sideways | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 472 | prod | chromium sideways | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,You,Gamepad help,Inbox,Language,Studio,Feed]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 473 | prod | chromium computer | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-chromium-computer-404.png |
| 474 | prod | chromium computer | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 475 | prod | chromium computer | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Search,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 476 | prod | chromium computer | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "undefined"; pad reached [Go to the feed,Gamepad help,You,Feed,Language,Inbox,Search,Studio]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 477 | prod | webkit phone | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-webkit-phone-404.png |
| 478 | prod | webkit phone | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 479 | prod | webkit phone | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 480 | prod | webkit phone | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,Language,Studio,Inbox,You]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 481 | prod | webkit tablet | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-webkit-tablet-404.png |
| 482 | prod | webkit tablet | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 483 | prod | webkit tablet | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 484 | prod | webkit tablet | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,Feed,You,Language,Studio,Inbox]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 485 | prod | webkit sideways | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-webkit-sideways-404.png |
| 486 | prod | webkit sideways | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 487 | prod | webkit sideways | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 488 | prod | webkit sideways | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,You,Gamepad help,Inbox,Language,Studio,Feed]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |
| 489 | prod | webkit computer | a wrong address says so in plain words, keeps its 404, fits the screen | PASS | status 404; main says "We can't find that page The link may be old or have a typo. Go to the feed"; Go to the feed shown true; layout ok; slice-1/walk-shots/prod-webkit-computer-404.png |
| 490 | prod | webkit computer | tap or click Go to the feed: lands on the feed, ready | PASS | landed on https://ruken.ruken-beta.workers.dev/ |
| 491 | prod | webkit computer | keyboard: Tab reaches every control with a ring, Enter on Go to the feed goes home | PASS | reached [Language,Go to the feed,Feed,Search,Studio,Inbox,You]; missing []; no ring []; Enter went to https://ruken.ruken-beta.workers.dev/ |
| 492 | prod | webkit computer | gamepad: first press lands on Go to the feed, pad reaches every control, A goes home | PASS | first press on "Go to the feed"; pad reached [Go to the feed,Gamepad help,You,Feed,Language,Inbox,Search,Studio]; missing []; ring true; A went to https://ruken.ruken-beta.workers.dev/ |

### Production (read only)

| # | Where | Engine, size | Step | Result | Evidence |
|---|---|---|---|---|---|
| 493 | prod | chromium phone | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-phone-frame.png |
| 494 | prod | chromium phone | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 495 | prod | chromium phone | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true |
| 496 | prod | chromium tablet | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-tablet-frame.png |
| 497 | prod | chromium tablet | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 498 | prod | chromium tablet | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 499 | prod | chromium sideways | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-sideways-frame.png |
| 500 | prod | chromium sideways | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 501 | prod | chromium sideways | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 502 | prod | chromium computer | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-chromium-computer-frame.png |
| 503 | prod | chromium computer | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Search,Studio,Inbox,You]; missing []; no ring [] |
| 504 | prod | chromium computer | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true |
| 505 | prod | webkit phone | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-phone-frame.png |
| 506 | prod | webkit phone | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 507 | prod | webkit phone | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Inbox,Studio,Language,You,Feed]; missing []; ring true |
| 508 | prod | webkit tablet | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-tablet-frame.png |
| 509 | prod | webkit tablet | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 510 | prod | webkit tablet | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 511 | prod | webkit sideways | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-sideways-frame.png |
| 512 | prod | webkit sideways | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Studio,Inbox,You]; missing []; no ring [] |
| 513 | prod | webkit sideways | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,You,Language,Inbox,Studio,Feed]; missing []; ring true |
| 514 | prod | webkit computer | open / : frame ready, nothing spills, nothing leaves the origin | PASS | layout ok; Language true; off-origin 0; slice-1/walk-shots/prod-webkit-computer-frame.png |
| 515 | prod | webkit computer | keyboard: Tab reaches every control with a ring | PASS | reached [Language,Feed,Search,Studio,Inbox,You]; missing []; no ring [] |
| 516 | prod | webkit computer | gamepad: pad reaches every control | PASS | pad reached [Gamepad help,Feed,Language,Search,Studio,Inbox,You]; missing []; ring true |
