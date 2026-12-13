- Task: Slice 1 slice-end design round, the fresh reviewer's check of every screen Slice 1 changed, at `main` d4b9fd8.
- Last commit: d4b9fd8 (the commit judged; this branch adds only this file).
- Next step: the slice lead queues the Minor findings as follow-up rows; nothing here needs a recheck before the screens page.
- Open decisions: none for the owner. One for the lead: fix the sideways gamepad help card (known follow-up) before the owner's walk, or show it as it is.

# Slice 1: slice-end design round

**d4b9fd80a4498bbb4c1aa9e89459c9adcee14300 PASS** (0 Important, 8 Minor, 4 Nit, 7 known follow-ups seen, 1 of them worse than written)

Fresh reviewer (Fable 5.2, medium), 2026-12-13. Read only: nothing in the repo changed but this file. Graphify (index at d4b9fd8) named what each finding's file reaches.

## What was shot

- The app at d4b9fd8, built with `pnpm build:app` and served by `wrangler dev --local` on a local Postgres 16 with every migration applied, no seed, outside hosts blocked.
- 132 shots, `deviceScaleFactor` 1: 360x640, 820x1180, 844x390 and 1440x900, each in Chromium 1243 and WebKit 2405 (Playwright 1.66), with the repo's own `tests/support` layouts and pad.
- Folder: `/mnt/project-files/slice-1/design-shots/`, named `<screen>--<size>--<engine>.png`. Numbers are in `measures-chromium.json` and `measures-webkit.json` beside them.

| Screen | Shots | What it shows |
|---|---|---|
| `frame` | 8 | `/`: top row, wordmark, Language, menu bar or side rail |
| `frame-key-ring`, `frame-pad-ring`, `frame-after-press` | 24 | the ring after Tab, after a pad press, and after a press |
| `pad-help` | 8 | the gamepad help card |
| `no-connection`, `no-connection-still` | 16 | the No connection card, then after Try again |
| `404` | 8 | an unknown address |
| `privacy-top`, `privacy-full`, `privacy-chip-jumped` | 24 | /privacy |
| `privacy-chips-open`, `cookies-chips-open` | 4 | the folded "On this page" opened (360x640 only: it folds nowhere else) |
| `cookies-top`, `cookies-full`, `cookies-chip-jumped` | 24 | /cookies |
| `cookies-both-on-saved`, `cookies-both-on-top` | 16 | both switches on with Saved, then read back after a reload |

Two things in the shots come from my script, not the product. `frame-after-press` and `no-connection` carry a ring on Language because the script pressed Tab on that same control first: a press on a fresh page leaves no ring (measured, both engines, phone and computer). `cookies-both-on-top` at 360, 844 and 1440 is still scrolled because the browser kept its place on reload; it does show both switches read back on.

## How each shot was checked

Every one of the 132 was opened and read, Chromium beside WebKit, against its approved picture shot at the same size: `docs/mockups/player/feed-a-reels.html` (frame, `#pad.padhelp`), `sheets.html#offline`, `site.html` (`#privacy`, `#cookiep`, `#cookiep.saved`, the jumped states), and the library's stories for what the mockups do not draw. Then by program, on every shot's page:

| Check | Result |
|---|---|
| The repo's `layoutProblems` (overlap, off screen) | Clean, but for `pad-help` at 844x390: the card's Close "over" the dimmed top row behind a modal card. Not a real overlap. |
| Page wider than the screen | None. |
| A non-reading page taller than its screen | Only 404 (644, 1184, 412, 904): the known follow-up, as written. |
| Clipped words (scroll size over box size) | None flagged; the top-row title's clip is finding 1 (the box clips ink, not scroll size). |
| Words under 12 px, controls under 44 px | None. |
| Fonts | Young Serif, Schibsted Grotesk 400 and 600, Ruken Digits, all served by the app. |
| Plain black or white | None outside the palette: white is `--chalk` (words, the "?" badge, the switch thumb). The toast is felt green with a pale blue edge. |
| Focus ring | Tab: ring. Pad press: ring. Tap or click on a fresh page: none. Chip jump and switch press: none. Both engines. |
| Chromium against WebKit, pixel by pixel | 0.02% to 5.5% differ, all text edges; the layouts match. One seen difference is finding 12. |
| Contrast | Card line 5.64:1, switch small print 5.64:1, date 8.49:1. "Still no connection." 4.15:1 is finding 7. |
| Drunk-grandma read of every word at 360x640 | Plain words, one main action a screen. Passes. |

## Findings

No finding breaks a criterion, a standing rule or a test: every one is a look or a word that is off (Minor) or smaller (Nit). None holds the slice end.

### 1. The top-row title's tails are cut

- UNIT: `src/lib/ui/TopRow.svelte`, `.title` (line 49). Used by `Frame.svelte` and the Frame story.
- TAG: Minor
- REQUIREMENT: the brief's "clipped or wrapped words"; `visual-check`.
- REASON: the title's line is exactly as tall as its letters (`/ 1`) and hides what spills, so the tail of the "y" in "Privacy" is sliced.
- EVIDENCE: `privacy-top--360x640--chromium.png` and every other `privacy-*` shot, both engines. Measured: box 16.8 px, line height 16.8 px, `overflow: hidden`; the font needs 16 px above and 4 px below the line, 20 px.
- EXPECTED: the whole "y", as `site.html#privacy` draws it.
- FIX: in `.title` only, give the line `var(--line-tight)`. No other file.

### 2. On a computer the reading pages' top row is not on the reading column

- UNIT: `src/features/shell/Frame.svelte`, the bare page's top row at 1440x900.
- TAG: Minor
- REQUIREMENT: approved picture `site.html#privacy` and `#cookiep` at 1440x900; "misaligned rows".
- REASON: Back sits at the window's edge and Language at the other, 190 px outside the words they belong to.
- EVIDENCE: `privacy-top--1440x900--chromium.png`, `cookies-top--1440x900--webkit.png`. Measured: Back at x 16, Language ending at x 1424, the column from x 206 to 1230. The mockup: Back at 206, title at 266, Language ending at 1234.
- EXPECTED: the top row inside the reading column.
- FIX: on a bare page at the computer size, hold the top row to the reading column's width, in `Frame.svelte` only.

### 3. "On this page" does not line up with its chips

- UNIT: `src/features/pages/LongRead.svelte`, `.jump-title` (line 55) and the fold's label.
- TAG: Minor
- REQUIREMENT: approved picture `site.html#privacy`; "misaligned rows".
- REASON: the label starts 12 px left of the first chip's words at the wide sizes and 4 px right of them in the opened fold on a phone, and sits only 12 px under the card's top edge.
- EVIDENCE: `privacy-top--820x1180--chromium.png` (label x 28, chip words x 40), `privacy-top--1440x900--chromium.png` (218 and 230), `privacy-chips-open--360x640--chromium.png` (40 and 36). The mockup: 30 and 30 at 820, 220 and 220 at 1440.
- EXPECTED: label and first chip's words on one left line.
- FIX: give the label the chips' inside padding, in `LongRead.svelte` only.

### 4. Saved lands on the words around the switch

- UNIT: the Saved toast on /cookies (`Frame.svelte` `--toast-bottom`, the library's Toast).
- TAG: Minor (and the known follow-up "Saved toast is centred at the bottom on wide screens" is **worse than written** at 844x390)
- REQUIREMENT: approved picture `site.html#cookiep.saved`; "overlap".
- REASON: for the seconds it shows, Saved covers words. Sideways it covers the small print of the very row just pressed.
- EVIDENCE: `cookies-both-on-saved--844x390--chromium.png`: toast box 358,318 to 486,374 covers 128 by 17 px of "Which screens people use, never who you are." `cookies-both-on-saved--360x640--webkit.png`: covers the "How long they last" heading (105 by 23 px) and the line under it. `cookies-both-on-saved--1440x900--chromium.png`: 10 px of the line under the heading. 820x1180: covers nothing. Same in both engines.
- EXPECTED: the mockup puts Saved in the bottom corner sideways, clear of the row, and draws a full-width bar on a phone. At 820 and 1440 the mockup also centres it, so the known row's "wide screens" is only true sideways.
- FIX: sideways, move the toast to the bottom corner as drawn; one rule in the bare page's toast place. The phone bar is the library Toast's own look, a separate row.

### 5. Sideways, "Deleting your account" wraps and its two lines touch

- UNIT: `src/features/pages/LongRead.svelte`, the chips at 844x390.
- TAG: Minor
- REQUIREMENT: "clipped or wrapped words".
- REASON: one chip breaks into two lines whose line height equals the letter size, so they touch.
- EVIDENCE: `privacy-top--844x390--chromium.png`, `--webkit.png`. Measured: 2 lines, font 16.8 px, line height 16.8 px, box 48 px.
- EXPECTED: one line a chip, as `site.html#privacy` at 844x390.
- FIX: `white-space: nowrap` on the jump chips (the row already scrolls sideways), in `LongRead.svelte` only.

### 6. The switch rows and part headings are smaller than drawn

- UNIT: `src/lib/ui/Switch.svelte` (`small`, `.words`) and the long-read part headings.
- TAG: Minor
- REQUIREMENT: approved picture `site.html#cookiep`; "copy and fonts at the smallest size first".
- REASON: the line under each switch is the smallest reading text in the slice and is drawn two steps bigger and looser in the mockup.
- EVIDENCE: `cookies-chip-jumped--360x640--chromium.png` against `site.html#cookiep.go-cchoice` at 360x640. Measured: small print 14 px on 16.1 px (mockup 16 on 22.4), switch title 16.8 px (17.92), part heading 22.4 px (24).
- EXPECTED: the mockup's sizes, from the tokens.
- FIX: set the small print to the body size and line in `Switch.svelte`; check its story. The heading step is the lead's call against the token scale.

### 7. "Still no connection." is under the contrast floor

- UNIT: `src/lib/ui/NoConnectionCard.svelte`, the line after Try again.
- TAG: Minor
- REQUIREMENT: `REVIEW.md` ("Contrast ... measured from the pixels"); the usual floor for words this size is 4.5:1.
- REASON: `--wrong` (#ff8a78) on `--felt-raised` (#004f46) measures 4.15:1 at 16.8 px, strong weight.
- EVIDENCE: `no-connection-still--360x640--chromium.png`. Measured: rgb(255,138,120) on rgb(0,79,70).
- EXPECTED: 4.5:1 or better.
- FIX: `--wrong` is a tokens-file colour used for every "didn't work" line, so this is the lead's pick: lighten `--wrong` a step (lane 2, tokens) or set this line a size up. Either is one line.

### 8. Sideways, the gamepad help card hides most of the pad (known, as written)

- UNIT: `src/lib/ui/GamepadHelpCard.svelte` at 844x390.
- TAG: Pre-existing (known follow-up: "opens with most of the picture under the Done row"). Not worse than written.
- REQUIREMENT: approved picture `feed-a-reels.html#pad.padhelp` at 844x390, which shows the whole pad.
- REASON: said again only because it is the one shot in the round that reads as broken at a glance.
- EVIDENCE: `pad-help--844x390--chromium.png`, `--webkit.png`. Measured: the picture is 383 px tall and 286 px of it show; Move, Scroll and Choose are out of sight; the title sits 290 px from the card's left where every other size has it at the left.
- EXPECTED: the whole pad in view, as drawn.
- FIX: the follow-up row's fix. Worth doing before the owner sees the screens page.

### 9. The Privacy page's "Our texts" link is left out

- UNIT: `src/routes/privacy/+page.svelte`.
- TAG: Minor (queue row, nothing to fix now)
- REQUIREMENT: approved picture `site.html#privacy`.
- REASON: left out on purpose in PR 89 because the texts page does not exist yet, but no follow-up row brings it back.
- EVIDENCE: `privacy-full--360x640--chromium.png` against `site.html#privacy`.
- EXPECTED: a row in the follow-up list: add the link when the texts page lands.
- FIX: the row only.

### Nits

- 10. One-word last lines at 360x640: "again." (`no-connection--360x640--chromium.png`), "page" and "typo." (`404--360x640--chromium.png`); "on." in the Cookies short version at 820x1180. `text-wrap: pretty` on card and message lines.
- 11. At 360x640 the pad's ring on Gamepad help touches the Language button beside it (`frame-pad-ring--360x640--chromium.png`).
- 12. WebKit draws a heavier, darker shadow under the gamepad picture at 820x1180 and 1440x900 (`pad-help--1440x900--webkit.png` beside `--chromium.png`).
- 13. The top-row title is strong white; `site.html` draws it sage (rgb(180,205,194)). `privacy-top--360x640--chromium.png`.

## Known follow-ups seen (not raised again)

All as written in `/mnt/project-files/slice-1/follow-ups.md`, but for the toast row (finding 4):

- The 404 page scrolls 4 px (22 px sideways).
- /privacy and /cookies: the top row does not stick.
- "On this page": no chip lit on load at the wider sizes.
- Dates in each language's own format ("December 11, 2026"), ruled fine.
- Language and the menu bar's buttons do nothing yet.
- The sideways gamepad help card (finding 8).
- The side rail on a computer, by the library's design.

## Edge cases

- Leaving mid-request: not run in this round (a look check); it belongs to the end-to-end walk (pull request 91).
- Slow or failed network: the No connection card and "Still no connection." were shot offline at all four sizes in both engines; Saved was shot after a real save and read back after a reload.
- Smallest phone: every screen shot and read at 360x640 first; findings 1, 3, 4, 6, 10 and 11 show there.
- WebKit: every shot taken in WebKit 2405 as well; layouts match Chromium (finding 12 is the one difference).

## CI at d4b9fd8

61 check runs: 60 success, 1 skipped (`roll back ruken`). Twice each, all success: actionlint, build, commit-authors, gate, hooks, journeys (chromium 1/6 to 6/6), journeys (webkit), lint, postgres, scope, stories (chromium 1/6 to 6/6), stories (webkit 1/6 to 6/6), typecheck, unit. Once each: deploy ruken (success), what to deploy (success), roll back ruken (skipped).
