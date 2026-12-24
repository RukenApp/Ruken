# Slice 4: Makers — design and plan

Roadmap "Slice 4: Makers" in `docs/superpowers/plan.md` at `main` `25914df` (section 1, lines 112–123: the heading, its ten checklist items, and the blank line after them) and its queue row (line 217, lane 3, waits on slice 3 merged). This one document is the brief: outcome, governance gates, boundaries, contracts, database migrations, preview policy, architecture, acceptance criteria, ordered PR units, verification matrix, plan coverage with scope rulings (section 14), and the recommended defaults and open owner decisions (section 15).

References for every screen here: **Linktree** (the maker page and its editor), **Steam and Xbox Game Pass** (the game page a maker dresses, the studio's list of games and rooms), and **Instagram Reels** (clips in the feed). Pictures of record (all approved): `docs/mockups/player/studio.html` (Studio, the questions, the check, the rooms, playtesters), `game.html` (`#custom`, `#edit`, `#soon`, `#asked`, the report card), `profile.html` (the page, `#pmenu`, `Report this page`), and `staff.html` (`#toreview`, `#review1`, `#reports`, `#report1`), read with their map pages `docs/superpowers/map/{studio,game,profile,staff,components}.md`. `playtesters.html` only redirects to `studio.html#testers`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec, then V1. "As V1" in the roadmap means V1's approved specs as well as V1's code: at the pinned V1 commit the new questions, `npx ruken mcp`, and the page commands were designed but not built. A screen or state that no approved mockup draws is listed in section 15, built from library blocks against the nearest approved mockup, and merged on Neon's code review and Opus's visual design review: the owner's standing instruction of 2026-12-19 00:44 UTC lifts the wait for a Gate 5 sign-off through Slice 6, and as the newest dated line it outranks `AGENTS.md`'s "show before building" for those screens only.

## Outcome

A signed-in person can put a game on Ruken from the browser, the terminal, or an AI helper, a staff member can check it, and players can find the maker's page and a game dressed in the maker's own colours:

- **Studio and Your games:** the menu bar's `+` opens `/studio`; `/make` lists the maker's games with their state marks, the acceptance rate, and `Add a game`; a new maker sees the three steps (address, page, first game).
- **The submission flow, restyled in glass:** one question per screen with `Back`, `Next`, and `Finish later`: name and page address, one line, files, clips and pictures, about, kind, good to know (plays with, players, servers, languages, plays offline, also true), what's in the game (the age worked out from the answers, shown as `All Ages`, `13+`, `16+`, or `18+`), and when it comes out; then the maker deal, `Check it, then send`, take off, put back, and throw away.
- **Game files:** GitHub connect (Ruken's GitHub App, behind a port with a fake adapter), the pull of one commit into R2, the stored file list with sizes, and a file scan whose findings the maker and staff see, including the mismatch between "plays without internet" and what the files name.
- **Media:** up to 5 clips of each shape at 15 to 60 seconds measured from the file, 3 to 10 pictures, the encoder dispatched for every clip, and the feed showing the other shape when a game has only one.
- **Review:** staff see a queue and one case per game (`Let it in`, `Send it back` with a reason per part, `Take it down`), decision day on Fridays at noon New York time with weekly seats, `Sent back`, the `Accepted` screen, and the acceptance rate; a live game's changes wait for a check while players keep the old ones.
- **Report a game and Report this page:** the game page gets V1's report sheet (the Play card's report has saved since Slice 3) and staff get its queue; a page gets the same card and its own table.
- **The maker page:** `/@<handle>` with photo, name, one line, game tiles, links, social icons, and a Wada colour theme; its editor at `/make/page`, one question at a time, with links and take-down.
- **Make it yours:** the maker's own colours, title font, and banner on `/g/<slug>`, set through the `--pg-*` custom properties and nothing else.
- **A maker's numbers:** people played, new players, came back, time per player, and wishlists by period, with the `Show how many people played it` switch; the feed's hint on a clip few people tap.
- **Playtests:** `Ask to playtest` on the game page, the maker's Playtesters room with the switch, the invite link, `Let <name> play`, `No`, and `Stop`; a playtester plays free, as a `playtest` play that never counts for pay.
- **`/api/v1` and the CLI:** games, GitHub, agreement, page, links, clips, pictures, updates, the look, playtesters, and numbers, with `packages/ruken` and `npx ruken mcp` doing everything the browser does, proven by contract tests that run the real CLI.

Not here: studios, teams, roles, an Owner's OK on a change, leaving a studio, and the studio switcher; game files from a `.zip`; more than one version of a game and the version picker; the machine that plays a game (start time, smoothness, the AI's finding); `Didn't get in` and `Ask us to look again`; AI helper keys with roles, history and undo, the Studio inbox, notice choices, languages written by AI, the try link, the Ruken kit and the engine guides; the store, achievements made by makers, reviews, and talks (Slices 5 and 9); follow, the bell, `Tell my followers`, Wishlist, and inviting friends to playtest (Slice 5); the full profile page with tabs, layouts, the song, block, mute, and restrict, and under-18 pages for friends only (Slice 7); the staff portal with its authenticator sign-in, the Desk, the AI, appeals, strikes, and taking a page down (Slice 8); maker money (Slice 10); fan clips and streams (Slice 10a). Section 14.2 rules on every `plan.md` row tagged slice 4 that is outside lines 112–123. A control drawn for a later slice is left out and never reaches a missing page.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-19 00:44 UTC** (`owner-rules.md` line 384 at `25914df`, the standing instruction), in full:

  > "Lets not stop for my approval until the website is back up (we're back where we left off pre-project restart)" Finish Slice 3 and proceed through Slices 4–6 without waiting for routine owner approvals or Gate 5 screen sign-off. Keep independent Neon code reviews and Opus design reviews. Existing safety and approval requirements still apply to credentials, live accounts, spend, production data, production deploys and irreversible actions.

  - **What it changes here:** no unit waits for the owner to look at a screen or to approve a merge. Every unit merges on Neon's independent code review, and every UI unit also on Opus's visual design review at real device sizes (Gate 5).
  - **What it leaves alone:** credentials and secrets, live vendor accounts, spend, production data, production deploys, and irreversible actions. Gates 3 and 4 keep every explicit yes they had.
- **2026-12-18 18:14 UTC:** automatic `workers.dev` deploys after green `main` CI are allowed without asking per PR, and `ruken.io` stays on `ruken-offline` until Slice 6.
- **2026-12-17 05:42 UTC:** when the owner does not answer a question, the recommended choice is taken; explicit owner approval still applies to production data writes and deletes, production secrets, external spend, and irreversible actions.
- `AGENTS.md` adds: ask before adding dependencies, changing workflows or protections, spending money, or changing accounts.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | All fourteen units' code and tests: four additive Prisma migrations with rollback rehearsed on local Postgres and the Neon `preview` branch; the `games`, `gamefiles`, `checks`, `profiles`, `playtest`, `studio`, and `staff` features; fake adapters for GitHub, the encoder, and the file scan's input; the `/api/v1` endpoints, the CLI, and the MCP with contract tests; stories; Chromium and macOS WebKit journeys | Reversible. Proceed unit by unit without routine confirmation. |
| **Gate 1: dependency** | None is needed. GitHub is called with `fetch`, the MCP's stdio protocol is written in `packages/ruken` with no library (V1's design), and the social icons and Wada's colours are data files copied into the repo with their licences. | A unit that finds it needs a package stops and asks, naming the exact version. |
| **Gate 2: workflows and the Cloudflare account** | Giving the `ruken` Worker's code the existing `ENCODER` binding is a code change only (the binding, the container, and both crons are already in `wrangler.jsonc`). No workflow file and no new Worker, bucket, or route is needed. | No yes needed unless a unit finds otherwise; then it stops and asks. |
| **Gate 3: vendor accounts, secrets, and spend** | Ruken's GitHub App: registering it, or changing its callback address, permissions, or the repositories it may read; setting the secrets on `ruken` (names only: `GITHUB_APP_ID`, `GITHUB_APP_SLUG`, `GITHUB_APP_CLIENT_ID`, `GITHUB_APP_CLIENT_SECRET`, `GITHUB_APP_PRIVATE_KEY`) and the plain setting `RUKEN_OPENS_AT`; every production encode (the container bills by the second). | Owner's explicit yes for the app, each secret, and the first production encode. Local, CI, and previews run only the fakes: $0 and no live credential. Production never uses a fake: with a GitHub secret missing, the files question answers its drawn `We couldn't copy it` state and connects nobody. |
| **Gate 4: production database, deploys, and the first Owner** | A green merge to `main` deploys `ruken` and runs `prisma migrate deploy` against production Neon, so merging Unit A applies the four migrations (two enum values among them cannot be rolled back, section 9). `POST /jobs/first-owner` writes one `StaffAssignment` row in production. `POST /jobs/decision-day` makes games live. Publishing `packages/ruken` to npm. | The standing allowance of 2026-12-18 covers the `workers.dev` deploys. The first-owner job, any hand-run production write, and an npm publish each need the owner's explicit yes. No migration in this slice inserts, updates, or deletes a production row. |
| **Gate 5: screens no approved mockup draws** | The page editor's rooms (the old maker mockup that drew them is replaced by `profile.html`); the new maker's three steps; the servers, plays-offline, and also-true groups on the good-to-know question; the 18+ content marks no longer asked; the staff screens' Slice 4 subset; the `Accepted` screen's seats line; the smaller items in section 15 | Built on a branch from library blocks against the nearest approved mockup. Each unit merges on Neon's code review and Opus's visual design review at real device sizes on the PR preview, with no wait for the owner's sign-off (standing instruction, 2026-12-19 00:44 UTC). The owner sees the screens on the PR previews and at the slice-end walk; a change asked for then is a follow-up unit. Only the sign-off wait is lifted: Gates 3, 4, and 6 are unchanged. |
| **Gate 6: the owner's words** | The maker agreement's full text (V1's version 3 names Stripe and V1's split, which V2 replaced); the age table of section 1.4; the words for real-money gambling | Recommended defaults in section 15 are built; the owner's words replace them when given. No real maker can reach production before Slice 6. |
| **Unchanged** | `ruken.io` stays on `ruken-offline` until Slice 6; V1's 31 migrations stay byte-pinned | Out of scope. |

## Facts read for this spec (2026-12-19 UTC, read only)

- **This repo at `25914df`** (`main`, PR 122 merged: `plan.md`, `history.md`, and `owner-rules.md` brought up to date for the end of Slice 3): Slices 1 to 3 are on `main` (Slice 3's spec PR 111 and Units A to I, PRs 113 to 121). `plan.md` says so, and its queue row for this slice reads `spec next`.
  - `prisma/migrations/`: 31 V1 migrations, then `20261217063000_clip_ladders`, `20261218181500_slice3_accounts_country_age`, `20261218181600_slice3_game_page_data`, `20261218181700_slice3_coinflow_membership`.
  - `tests/v1-copies.test.ts` pins the 31 V1 migrations, every file of `packages/ruken/`, and the schema files `base`, `feed`, `launch`, `make`, `moderation`, `money`, `pages`, `play`, `playtest`, `sends` (not `games`, `accounts`, `membership`), with `src/lib/clock.ts`, `src/lib/random.ts`, and `src/features/feed/{ranker,public-ranker}.ts`.
  - `prisma/schema/games.prisma`: `Game` already has `oneLine`, `about`, `releasedAt`, `controls`, `playerModes`, `languages`, `genres`, `moods`, `playsOn`, `state`, `stateReason`, `showsPlayerCount`, `playtestAsking`, `repoFullName`, `repoBranch`, `repoFolder`, `connectHosts`, `ageRating`, `contentMarks`, `heldAgeRating`, `heldContentMarks`, `toFix`, `livePullId`, `pullProblem`, `pendingPullId`, `pendingSince`, `changedAt`, `acceptedSeenAt`. `GameState` is `draft | waiting | live | sent_back | taken_off | taken_down | thrown_away`. `GamePart` is `name | one_line | files | plays_on | upright_video | wide_video | age_rating | other_websites`. `GameClip` has `position`, `ladder Int[]`, `width`, `height`, `durationMs`, `encodedAt`, and still `@@unique([gameId, shape])`. `GameHeldClip` is one row per game and shape with no ladder columns. `GamePull` holds `commitSha`, `fileCount`, `totalBytes`, `connectHosts`, and no per-file list. `GamePicture`, `GameUpdate`, `GameAchievement`, `GitHubInstallation`, `GitHubRepository`, `GameReview` (with `goesOutOn`), `GameReviewPart`, `DecisionDay`, and `DecisionOutcome` exist. `ReviewDecision` is `accepted | sent_back`.
  - V1's CHECKs this slice must keep true by what it writes (their migrations are pinned): `Game_slug_check` (3 to 40 characters); `Game_marks_check` (`contentMarks` is empty unless `ageRating` is `age_18`, and `none` stands alone); `Game_answered_check` (a game in `waiting`, `live`, `sent_back`, `taken_off`, or `taken_down` has `oneLine`, `playsOn`, `repoFullName`, and `ageRating`, and an `age_18` game has at least one mark); `Game_held_check` (a held rating and held marks only on a `live` game, held marks only with a held `age_18`, which always has one); `Game_live_check` (a live game has `livePullId`); `GameClip_ladder_check` (rungs only from 240, 360, 480, 720, and 1080, and the ladder is empty exactly while `encodedAt` is null). `GamePlaysOn` is `phone_and_computer | computer_only`. Slice 3's `GameUpdate_title_check` and `GameUpdate_body_check` allow 1 to 120 and 1 to 2,000 characters.
  - Pinned schema files: `MakerAgreement` (`make.prisma`); `GameReport` and `ReportReason` (`moderation.prisma`, games only); `MakerPage`, `PageLink`, `PageLinkKind` (`link | game_elsewhere`), `MakerFollow` (`pages.prisma`); `Playtester`, `PlaytestLink`, `PlaytestOldLink` (`playtest.prisma`); `PlayBasis` already includes `playtest` (`play.prisma`); `Wishlist` (`launch.prisma`). `accounts.prisma` (unpinned) has `StaffRole` (`owner | curator | support | moderator | head_curator | finance`) and `StaffAssignment`.
  - `src/features/`: `accounts`, `feed`, `games`, `membership`, `pages`, `play`, `shell`. `games` holds `page.ts`, `reports.ts` (the nine report reasons, the limits, `forReview`), `ladders.ts`, `repository.ts`, the barrels, and the game page's screens. `pages` holds the long-read pages and may not have a repository. `src/lib/files/` has `byte-range`, `content-types`, `r2-store`, `store`, and `tar`.
  - `tests/architecture.test.ts`: `LAYERS` runs `src/lib/{machines,pad,words,ui,files,server}`, then `src/features/{shell,accounts,membership,games,play,feed,pages}`, then `src/routes`; barrels are checked for `accounts`, `membership`, `games`, `play`, `feed`; Prisma is allowed only in a feature's `repository.ts`; bindings are named only in `src/lib/server/root.ts`; `pendingDeletion` is named only in `src/hooks.server.ts`, `src/app.d.ts`, and `src/routes/settings/+page.server.ts`. No test yet forbids importing `src/lib/ui/index.ts`, and no file under `src/` imports it. Every browser barrel in the list is already graph-checked to reach nothing under `src/lib/server/`. No test yet checks `Origin`.
  - `src/lib/server/root.ts`: `AppRoot` has `files`, `feedPublic`, `privateFeed()`, `askDatabase()`, `services`, `texter`, `mailer`, `placeOf`, `auth`, `ageCheck`, `payments`, `play`, `jobs`, `parentAsks`, `runInBackground`. Its `Env` names no GitHub setting and no `ENCODER`.
  - `src/features/play/may-play.ts`: `PlayBasis` is `own_game | staff | free_game | member`, checked in that order. `src/features/shell/consent-routes.ts` sorts every route into `show`, `defer`, or `machine`. `src/routes/api/v1/api.server.ts` exports `api`, `problem`, `maker` (the computer key), and `readJson` (20,000 bytes). Of the mutating browser handlers, four check `Origin` strictly (`api/accounts/settings`, `api/accounts/getting-in`, `api/games/[slug]/report`, `api/membership/checkout`); three let a request with no `Origin` through (`api/accounts/age-check/start`, `api/accounts/parent-ask`, `api/play/load-failed`); and three do not check it (`api/accounts/country-waitlist`, `api/accounts/age-check/fake`, and `api/play/beat`, which reads no session and acts only on the play session's token in its body).
  - `cloudflare/worker.ts`: `"17 9 * * *"` runs `/jobs/purge-accounts`; `"0 * * * *"` runs nothing yet. `wrangler.jsonc`'s production environment already has `ClipEncoder` behind `ENCODER`. Its one method is `stream(clipKey): Promise<void>` (`cloudflare/encoder/durable-object.ts:21`): it stores the key, sets an alarm, and answers at once; the alarm runs `makeLadder`, which writes the rungs, `poster.jpg`, and `facts.json` (or a `failed` mark) to R2 and never touches the database. No file under `src/` calls it, and nothing under `src/` writes a clip's `ladder` or `encodedAt`: only `scripts/reencode-clips.ts` does, with a local Docker build of the encoder and `recordLadder`, for `GameClip` rows only. `/media/[...key]` serves only a key that passes `isLadderKey` (a clip's ladder folder with `240`, `360`, `480`, `720`, or `1080` `.mp4`, or `poster.jpg`), `PHOTO_KEY`, or `PICTURE_KEY`.
  - `src/features/feed/repository.ts` already reads every encoded clip of a game ordered by `position` into `{ upright: [], wide: [] }`, and lists every `live` game without asking `releasedAt`. `src/features/feed/ranker.ts` already carries, per game, whether its maker is told that few people tapped Play. `gamePage` in `src/features/games/repository.ts` filters `updates` by `publishedAt` only, lists `more` without asking `releasedAt`, and counts `week` over every `PlaySession` whatever its basis. `finishDeletion` and `takeGamesOff` in `src/features/accounts/repository.ts` clear V1's held clips, held rating, and held marks, and know none of this slice's tables or columns.
  - `src/routes/`: no `/studio`, `/make`, `/staff`, or `/@handle` route exists. `/me` redirects to `/settings`. `/g/[slug]` and `POST /api/games/[slug]/report` (used by the Play card's `Report a problem`) exist; the game page itself has no report control yet. The menu bar already has a `studio` place with the plus icon.
  - `src/lib/ui/tokens.css` defines `--pg-bg`, `--pg-card`, `--pg-text`, `--pg-soft`, `--pg-accent`, `--pg-main`, and `--pg-font`, defaulting to Ruken's own colours.
  - `packages/ruken/`: `commands/page.js` and `words/page.js` are stubs, every row of `parity/page.json` is `"built": false`, no `mcp` command exists, and `parity/not-carried.json` lists the five playtester actions. `parity/games.json` and `parity/github.json` are built.
  - The journeys run four layouts (`tests/support/phone.ts`): `360x640`, `820x1180`, `844x390`, `1440x900`. `tests/stories/catalogue.pw.ts` runs every story at those four, and a story whose title matches its `modal` pattern also at `360x540` and `844x320`.
- **V1 at `RukenApp/RukenAppV1@fc1b05c37a8d881c2c0ed75fd501446e98122d1b`:**
  - Code: `src/features/games/{questions,fields,files-check,pull,clips,github,github-connect,review,review-order,review-words,send-back,seats,acceptance,live-send,test-play,own-game}.ts` with `library/{decision-days,send-back-reasons}.json`; `src/features/make/{agreement,send}.ts` with `library/maker-agreement-v3.txt`; `src/features/pages/{service,links,themes,handle,address,photo}.ts` with `library/colours.json`; `src/features/playtest/{service,look,link,words}.ts`; `src/features/accounts/staff.ts`; the routes `src/routes/make/**`, `src/routes/api/v1/{games,github,agreement}/**`, and `src/routes/jobs/{review,decision-day,first-owner,stream-clips}`.
  - Numbers: a game is at most 400 MB, 1,500 files, 50 MB a file, 300 characters a path, 5 other websites; a clip is at most 30 MB of MP4, WebM, or MOV; a name is at most 60 characters; a page has at most 30 links; a link's name is at most 60 characters and its address 500; a photo is at most 5 MB; the acceptance rate shows from 20 decided games in 90 days; decision day is Friday 12:00 `America/New_York` with 10 seats growing by half every 3 months to at most 500.
  - Specs: game facts (2026-11-17), online servers (2026-11-20), decision day (2026-11-20), everything editable (2026-11-21), the feed and the maker's page (2026-11-21), Ruken from your computer (2026-11-22), report a game (2026-11-24), playtesting (2026-11-28).
- **V1 → V2 deltas this slice takes from `owner-rules.md`, `plan.md`, and the approved mockups:**
  1. Nine questions in the mockup's order replace V1's seven (`studio.html`, `Question n of 9`).
  2. The age is worked out from answers about what is in the game (owner, 2026-12-11 19:09 UTC); the maker no longer picks it.
  3. A maker picks when the game comes out, in Central Time (`studio.html#q-when`).
  4. Gamepad is always ticked under `Plays with` (owner, 2026-12-11 19:07 UTC).
  5. The one line holds 60 letters (`studio.html#q-line`), down from V1's 100; longer V1 lines stay until changed.
  6. A game holds up to 500 MB (`studio.html#q-files`), up from V1's 400.
  7. Every change to a live game waits for a check (`studio.html#r-page`), where V1 held only the two clips and the age.
  8. A person's address carries `@` (owner card, 2026-12-12 06:59 UTC), and every account already has a `MakerPage` from sign-up, so the page editor never makes or deletes the row.
  9. A person the maker says no to sees `Not this time` on the game page (`game.html#asked.declined`), where V1 never showed it; nobody is sent a message.
  10. Staff decide on screens (`staff.html`), where V1 had only the Owner's command; the command is kept as a second way in.
  11. Maker pay runs on Coinflow with extras at 70% (the drawn maker deal), so V1's agreement text is out of date (Gate 6).

## Boundaries

- **Dependencies.** None added (Gate 1).
- **Spend.** `$0` across local development, CI, and PR previews. Live GitHub calls and encodes run only on production with what the owner set (Gate 3).
- **Bindings.** `src/lib/server/root.ts` stays the only file that reads the platform. It gains plain settings for GitHub and for when Ruken opens, and, in production only, an `encoder` adapter over `ENCODER` (the port's type lives in `src/lib/server/encoder.ts`). It still imports no feature.
- **Data.** Four additive migrations (section 9): new tables, new nullable or defaulted columns, two wider uniques, and enum values added in their own migration. Zero edits to V1's 31 migrations. Each is rehearsed forward, rolled back, and reapplied on local Postgres and the Neon `preview` branch before `main`.
- **Privacy.** No secret, token, installation number, repository content, or private key in logs, public files, or error reports. A reporter is never named to a maker or in a staff list. A maker sees a playtester's name and face only.
- **Words.** No raw English under `src/` outside `src/lib/words/`. CLI words stay in `packages/ruken/words/`.
- **The feed's budget.** `/feed`'s first-load script stays under 150 KiB compressed; nothing in this slice adds an import to the feed's browser graph except one small badge.

---

## 1. Studio and the submission flow

Matches `studio.html` and `map/studio.md`. One question per screen (`QuestionScreen`), one list per screen while running a game. The Check machine (`src/lib/machines/check`) drives every state mark.

### 1.1 Addresses and ways in

V1's `/make/*` addresses are kept (the roadmap names `/make/page`, the pinned CLI opens `/make/github`, and the GitHub App's callback is registered there), with `/studio` as the front door. `map/studio.md` only proposes `/studio/...`; section 15, decision 1.

| Address | Screen | Drawn as |
|---|---|---|
| `/studio` | `StudioHome`: the Maker studio card with `Add a game` and a link to `Your games`. The Creator studio card is left out until Slice 10a. | `studio.html#home` (`.newmem`, `.signedout`) |
| `/make` | `Your games`: rows with state marks, the acceptance rate label, `Add a game`; the three steps for a new maker | `#games`, `#gamesempty` |
| `/make/new` | Question 1 for a new game | `#q-name` |
| `/make/[game]` | The game's home for its state: the next unanswered question, `Check it, then send`, waiting, `Sent back`, `Accepted`, live, off Ruken | `#check`, `#sentback`, `#golive`, `#live` |
| `/make/[game]/[question]` | One question, also used to change one answer (`.onechange`). `question` is `name`, `line`, `files`, `clips`, `about`, `kind`, `facts`, `whats-in`, `when` (a param matcher). | `#q-*` |
| `/make/[game]/agreement` | The maker deal | `#agree` |
| `/make/[game]/check` | `Check it, then send` | `#check` |
| `/make/[game]/report` | `Our machine checked it` | `#autocheck` |
| `/make/[game]/play` | The maker plays their own waiting files (`Try it first`, `Play it`) | `#check` |
| `/make/[game]/page`, `/make/[game]/page/post`, `/make/[game]/clips` | The Game page room, one update, clips and pictures | `#r-page`, `#r-post`, `#clips` |
| `/make/[game]/numbers` | Numbers | `#r-numbers` |
| `/make/[game]/playtesters` | Playtesters (section 7) | `#testers` |
| `/make/github`, `/make/github/callback` | Connect GitHub (section 2.1) | `#q-files` |
| `/make/page`, `/make/page/[room]`, `/make/page/links/**`, `/make/page/take-down` | The maker page editor (section 5.2) | Gate 5 |
| `/legal/maker-agreement` | The agreement in full | Gate 6 |

Ways in: the menu bar's `+` (the control exists; it now opens `/studio`), a `My games` row in `/settings` (section 5.4), `Edit in studio` on the maker's own game page, and `Edit page` on the maker's own page. Signed out, `/studio` shows `#home.signedout` and `Add a game` asks to sign in first, then comes back (`safeNext`). Every `/make/**` address answers a sign-in redirect to the signed-out, and V1's words `We can't find that game.` with a 404 for someone else's game (`ownGameOr404`), never a 403.

### 1.2 A new maker's three steps

A maker with no game sees `#gamesempty` with three steps in a row, each marked done or not: **1. Your address** (the `@handle` from sign-up, with `Change` opening `/make/page/address`), **2. Your page** (done once the page has a photo or one line; opens `/make/page`), **3. Your first game** (`Add a game`). Only step 3 is required. `studio.html#q-maker` (`First, your studio`) is the same first step drawn for studios; with studios out of this slice it shows the account's own name and `ruken.io/@<handle>` and saves through the page service (section 15, decision 2).

### 1.3 The nine questions

`QUESTIONS = ["name", "line", "files", "clips", "about", "kind", "facts", "whats-in", "when"]` in `src/features/games/questions.ts`, with V1's helpers (`isAnswered`, `firstUnanswered`, `counterOf`, `questionBefore`, `partOf`). Every answer saves on `Next`; `Finish later` keeps what is answered and returns to `/make` with `Saved. Go on any time from here.` A draft can be thrown away from any question (`Throw this draft away`, after its question).

| # | Question | Answer and rule | Stored | Part |
|---|---|---|---|---|
| 1 | `What's your game called?` | 1 to 60 characters with at least three letters or digits (V1's words). The page address `ruken.io/g/<slug>` is offered from the name, checked while typing (`It's free`, or `is taken. Use <other>`), and may be changed until the game is first sent; after that the address never changes. Slug: lower-case letters and digits joined by single hyphens, 3 to 40 (V1's `Game_slug_check` and `SLUG_MAX = 40`, kept), and never one of `RESERVED_GAME_SLUGS = new Set(["new", "github", "page"])`, the fixed words beside `/make/[game]`; a reserved word is answered like a taken one, with another offered. | `Game.name`, `Game.slug` | `name` |
| 2 | `What's <name> about, in one line?` | 1 to 60 letters, counted as shown | `Game.oneLine` | `one_line` |
| 3 | `Where are <name>'s files?` | GitHub only: connect, pick a project, a branch, and a folder (section 2). `Made with` is one of `custom_web`, `godot`, `unity`, `unreal`, `gamemaker`, `bevy`, `other`, each with its drawn hint; the `Short guide` links are left out. `Websites <name> uses` (`.sitesp`): at most 5 hosts, V1's rule and words. | `Game.repoFullName`, `repoBranch`, `repoFolder`, `connectHosts`, `madeWith` | `files`, `other_websites` |
| 4 | `Add clips of <name>` | At least one clip of either shape, at most 5 of each, 15 to 60 seconds each; 3 to 10 pictures (section 3) | `GameClip`, `GamePicture` | `upright_video`, `wide_video`, `pictures` |
| 5 | `Tell players about <name>` | 0 to 280 letters, no link (V1's words: `Take the link out. Your links go on your own page.`) | `Game.about` | `about` |
| 6 | `What kind of game is it?` | 1 to 3 of the fifteen drawn chips. Each chip has a fixed home so Slice 3's game page and search keep working: `genres` holds `jumping`, `puzzle`, `racing`, `story`, `shooting`, `fighting`, `cards`, `sports`; `moods` holds `cute`, `short_levels`, `scary`, `cozy`, `with_friends`, `funny`, `hard`. | `Game.genres`, `Game.moods` | `kind` |
| 7 | `Good to know about <name>` | `Plays with`: `gamepad` fixed on, `touch`, `keyboard_mouse`. `How many can play`: at least one of `alone`, `one_device`, `online`. With `online`: `Where are <name>'s servers?`, at least one of V1's twelve areas, or `anywhere` alone (V1's words `Choose at least one.` and `Pick areas, or pick Players anywhere. Not both.`); taking `online` away clears it in the same write. `Languages in the game`: English fixed, plus any of V1's nineteen. `Does <name> play without internet?`: yes or no. `Also true`: any of `one_hand`, `needs_sound`, `subtitles`, `flashing_lights`. | `Game.controls`, `playerModes`, `serverAreas`, `languages`, `playsOffline`, `goodToKnow`, and `playsOn` (worked out, below) | `facts` |
| 8 | `What's in <name>?` | Section 1.4 | `Game.contentAnswers`, `contentNote`, `ageRating`, `contentMarks` | `age_rating` |
| 9 | `When can people play it?` | `Right away`, or a day and a time in Central Time (`Midnight`, `9 AM`, `Noon`, `5 PM`, `8 PM`, or another time), at least one hour ahead and at most one year | `Game.releasedAt` (null means right away) | `release` |

`plays_on` stays in the enum for V1's rows and is never asked. `Game.playsOn` is still written, because `Game_answered_check` refuses any game past `draft` without it: question 7's save works it out from `Plays with` (`phone_and_computer` when `touch` is ticked, else `computer_only`) and stores it in the same write. `sendForReview` works it out again and writes it with the state change, so a draft begun in V1 is covered, and `applyDecision` does the same when it applies held facts. The languages, server areas, and chip lists live in `src/features/games/library/*.json` with their words in `src/lib/words/`.

### 1.4 What's in the game: the age from answers

Eight topics, each one choice (`studio.html#q-age`). `ageFrom(answers)` in `src/features/games/content.ts` is pure: the game's age is the highest floor among its answers. The four marks players see stay Slice 2's and 3's (`All Ages`, `13+`, `16+`, `18+`; `plan.md` line 113); new games write `age_3` for `All Ages`, and V1's `age_7` rows still read as `All Ages`.

| Topic | Choices and the floor each sets |
|---|---|
| Fighting | `None` and `Cartoon`: All Ages. `Real-looking`: 13+. `With blood`: 16+. |
| Scary bits | `None` and `A little`: All Ages. `Very scary`: 16+. |
| Rude words | `None`: All Ages. `A few mild ones`: 13+. `Strong or lots`: 16+. |
| Drinking, smoking or drugs | `None`: All Ages. `Drinking or smoking`: 13+. `Drugs`: 16+. |
| Nudity or sex | `None`: All Ages. `A little nudity`: 16+. `Nudity or sex scenes, nothing shown in detail`: 18+. `Sex shown in detail`: refused with the drawn words. |
| Gambling | `None`: All Ages. `With play money`: 16+. `With real money`: refused (Gate 6 for the words). |
| Crude jokes | `None`: All Ages. `Some`: 13+. |
| Paid surprise boxes | `None`: All Ages. `Yes, players pay without knowing what's inside`: 16+. |

`Tell players more (you don't have to)` is at most 100 letters. The line players see is the age mark, then every answer above its first choice in the table's order, then the note. `contentMarks` is derived in the same write, inside V1's `Game_marks_check` and `Game_answered_check`: marks belong to an 18+ game and to no other. When `ageFrom` gives `age_18`, `contentMarks` holds each of the three that applies (`sex_or_nudity` from any nudity answer above `None`, `gore` from `With blood`, `drugs` from `Drugs`), or `['none']` when none of the three does. For every other age it is `[]`, whatever the answers. `heldContentMarks` follows `heldAgeRating` by the same rule, as `Game_held_check` asks. A `.pg.ts` test writes an 18+ game with each mark and with none, and a lower age whose answers would name a mark, live and held, and proves no write breaks a V1 CHECK. A refused answer blocks `Next` and send. The table is a recommended default (section 15, decision 5). An 18+ game can be sent only by a maker known to be 18 (`adultOn`), with the drawn words otherwise. `Players can talk` and `Extras for sale` are not shown until a question and the store exist.

### 1.5 The maker deal, check, and send

- **The maker deal** (`#agree`) is asked once, before a maker's first send. It shows the six drawn points and `I agree`, which writes `MakerAgreement` with version `4`. V1's `src/features/make/{agreement,send}.ts` move into `games` (`src/features/games/agreement.ts`, with `sendWhenAgreed` folded into `sendForReview`), below both the screens (Unit I) and `/api/v1` (Unit L), so neither unit waits on the other. `sendForReview` refuses a first send without it: `You need to agree to Ruken's maker agreement first.` A V1 yes to version 3 does not count for version 4. `Read the whole deal` opens `/legal/maker-agreement` (Gate 6; section 15, decision 6).
- **Check it, then send** (`#check`) lists every answer with `Change`, `Try it first` with `Play it` (the maker plays the waiting pull through `own_game`, V1's `testPlayPullId`), and the machine's report line (section 2.4). `Send for a check` runs `sendForReview`: every question answered (`Answer every question first.`, with the first open question named), a pull that was not refused, at least one encoded clip, 3 pictures, no refused content answer, and the agreement. It sets `waiting`, `pendingSince`, and `playsOn` (section 1.3) in one write, so `Game_answered_check` holds.
- **A change while waiting** is allowed and sets `changedAt`; a staff member must have seen the newest change to accept (V1's `seen` rule).

### 1.6 States, Sent back, Accepted, and the acceptance rate

State words are V1's (`review.ts`), in `src/lib/words/`: `Not finished`, `Waiting for a check`, `Live`, `Comes out <day>`, `Sent back`, `Off Ruken`, `Taken down`, with the live-game variants `Your update is waiting for a check` and `Your update was sent back`.

- **Waiting.** `We tell everyone on Fridays at noon New York time. The next one is <day>.` for a new game; `We're looking at it. Come back here to see when it's live.` for a game that was live before.
- **Sent back** (`#sentback`, `FixList`): `<name> needs 2 small fixes`, each part with the staff member's reason in the maker's words and `Fix it`; a fixed part shows `Fixed`; `Send it again` once every part is fixed. `Why we check games` and `Don't agree? Ask us to look again` are left out (section 14.2).
- **Accepted** (`#golive`): `You're in.`, with `<name> is live on Ruken. It's one of <n> games that got in this week.` or the comes-out line, shown once (`acceptedSeenAt`).
- **The acceptance rate** label on `Your games` and on the check screen is V1's rule: `A person checks every game.` below 20 decided games in the last 90 days, else `<n>% of games get in.`, counted per game by its first decision that took effect, never `0%` when one got in.

### 1.7 A live game: its home, its rooms, and changes held for a check

`/make/[game]` for a live game is `GameHome` (`#live`): the state line, `See it on Ruken`, and the rooms this slice builds: **Game page**, **Make it yours** (opens `/g/<slug>?edit=1`, section 6), **Numbers**, **Playtesters**, and `Take <name> off Ruken`. The Store, Achievements, Reviews, Talks, Versions, and Languages rooms, `Good ideas`, `Fan clips and streams`, and `Playing now` are left out.

- **Every change waits for a check** and players keep the old one until then (`Your new About text is waiting for a check. Players still see the old one until then.` with `Take it back`):
  - Words and picks (name, one line, about, kind, facts, what's in, when, websites) are written to `Game.heldAnswers`, a JSON object keyed by part. A held content answer also writes `heldAgeRating` and `heldContentMarks` in the same write, by section 1.4's rule (marks only with a held `age_18`), so `Game_held_check` holds.
  - A new or changed clip is a `GameHeldClip` row at its shape and position; a new or changed picture is a `GameHeldPicture` row. Removing a clip or picture takes effect at once (`Clip removed.` with `Undo` for 10 seconds); a game always keeps at least one clip and three pictures.
  - A new update is a `GameUpdate` row with `waiting: true`; a changed update keeps its words in `heldTitle`, `heldBody`, and `heldPictureKey`. Title 1 to 60 letters, body 1 to 500. Deleting an update takes effect at once. `Tell my followers` is left out until Slice 5.
  - New files are a new pull in `pendingPullId` (V1).
- `Send changes for a check` sets the game's waiting-update mark and writes nothing players see. A staff yes applies every held thing in one transaction and clears it; a send back names the parts and keeps the held values for the maker to fix. A live game's decision takes effect at once and uses no seat (V1).
- **Only a live game holds anything.** `Game_held_check` (V1, for the held rating and marks) and `Game_heldAnswers_check` (migration 2, for `heldAnswers` and `heldBannerKey`) refuse a held value on a game that is not `live`. So every write that takes a game out of `live` (take off, take down) clears those four columns and, in the same transaction, deletes the game's `GameHeldClip` and `GameHeldPicture` rows and its waiting `GameUpdate` rows, and clears a changed update's held columns; their files leave the bucket after it. The account purge does the same for the live games it hands to Ruken (`takeGamesOff` in `src/features/accounts/repository.ts`, Unit B, with the files added to `accountFiles`' list), since nobody is left to fix them.
- **Take off, put back, throw away.** `Take it off` (`#takeoffp`) sets `taken_off`; players get the drawn `isn't on Ruken right now` page and anyone playing may finish. `Put it back on Ruken` returns a game that was live to `live` with no new check unless something changed while it was off (V1's `liveSendOf`). `Throw it away` (`#throwq`) is allowed for a draft, a waiting or sent-back game that was never live, and a game that is off Ruken; it sets `thrown_away` and deletes the game's files, clips, and pictures from the bucket, as V1 did. Each asks first on a `ConfirmCard`.

### 1.8 A maker's numbers, the played-this-week switch, and test videos

`/make/[game]/numbers` (`#r-numbers`), for `7 days`, `28 days`, `12 months`, and `Since it came out`:

- `People played`, `New players`, `Came back`, `Time per player`, and `People played each day`, read from `PlaySession` and `PlayBeat` for the bases `member` and `free_game` only (a maker's own, staff, and playtest plays never count), with the change on the period before.
- `New wishlists` from `Wishlist` (zero until Slice 5 writes them).
- `Do they come back?`: next day, after a week, after a month.
- `Show how many people played it` flips `Game.showsPlayerCount`; the game page already reads it (`week` in `src/features/games/page.ts`). Today `gamePage` counts that week over every `PlaySession`; Unit B narrows it to the bases `member` and `free_game`, so the number players see matches `People played` and leaves out `own_game`, `staff`, and `playtest` plays.
- Any figure standing for fewer than 10 people is shown as `Fewer than 10`. `No numbers yet` before the first play.
- **Test videos.** The feed takes turns with a game's clips of the right shape, starting with the one marked `First`. The Clips room (`#clips`) shows, beside a game's clips, the drawn hint `Lots of people watch this clip but few tap Play. Try another one.` when the ranker says so for the game (`ranker.ts` already carries the flag; the public ranker never sets it). Per-clip counts, the funnel, where players came from, what they played on, where they live, money, and the spreadsheet are left out (section 14.2).

`format.ts`'s `release()` follow-up (`plan.md` line 261) is fixed in the unit that first draws a release time: an on-the-hour release on a 24-hour clock keeps its minutes, and the zone is written `Central Time` in every language until a language supplies its own.

---

## 2. Game files: GitHub, the pull, the file list, and the scan

### 2.1 Connecting GitHub

V1's flow, behind two ports in `src/features/gamefiles/ports.ts`: `GitHubConnect` (as the person: which installations and repositories they can reach) and `GitHub` (as the app: `commitOf`, `tarball`, `installationOf`, `branchesOf`).

- `GET /make/github` seals a state for this account (an HMAC of the user id, the time, and the game, good for one hour, with its own prefix so the secret's other uses stay apart) and redirects to GitHub's sign-in for the app, or to the install page with `?install=1`. `?game=<slug>` brings the maker back to that game's files question.
- `GET /make/github/callback` believes nothing in the address: the state must open for this account, and the installations and repositories are asked of GitHub with the `code`, as the person. Only those are kept (`GitHubInstallation`, `GitHubRepository`). It then redirects to the question. A state that does not open, or a failed exchange, shows `GitHub didn't finish connecting. Try again.`
- The files question lists the kept repositories (`Which project?`), then branches, then a folder; `Not there? Let Ruken see more projects` goes to GitHub's own page for the app.
- **Adapters.** Production builds the real ones from `root.github` (`appId`, `appSlug`, `clientId`, `clientSecret`, `privateKey`). Outside production `root.ts` hands over no GitHub setting and the feature builds `fake-github.ts`: a fixed account `preview-maker` with three repositories whose tarballs are small built-in games (one that starts, one with no `index.html`, one that names an outside website). `/make/github` then redirects straight to the callback with a fake code. CI and previews never open a connection to GitHub; a test fails if `api.github.com` or `github.com` is fetched outside the production adapter.

### 2.2 The pull into R2

V1's `pullGame`, in `src/features/gamefiles/pull.ts`: resolve one commit, stream its tarball once (`src/lib/files/tar.ts`), check as it goes, and only then write.

- Refusals are V1's words and rules (`files-check.ts`): no folder, no `index.html` at the top of the folder, a link, a Git LFS pointer, a name that cannot be used, more than 1,500 files, a file over 50 MB, more than 500 MB in all, and an address in `index.html` that starts with a slash. A path is made safe before it becomes a key (`safePath` joins `src/lib/files/`). A refusal stores the words through the games barrel (`pullRefused`) and writes no file.
- A good pull gets `pullId = crypto.randomUUID()`, puts each file at `files/<publicId>/<pullId>/<path>`, then writes `GamePull`, its `GameFile` rows, and its `GamePullScan` row in one transaction and tells games (`pullLanded`). It never touches `livePullId`.
- The question's states are the drawn ones: `Copying your game…`, `Copied. It starts.`, `We couldn't copy it`, and the refusal with `Try again`. The copy runs inside the request, as V1's did; the byte count beside `Copying` is left out.
- The pull runs on the files question, on `Send for a check`, and on `Send a new version`, so staff always check the newest commit of the branch.

### 2.3 The stored file list

`GameFile` holds one row per file of a pull: its path, its size in bytes, and its content type (`src/lib/files/content-types.ts`). The pull's `fileCount` and `totalBytes` stay as V1 wrote them, and a test proves they equal the rows' count and sum. The list is read by the staff case, by the maker's report screen (`<n> files, <size>`), and by `GET /api/v1/games/<game>/files`. Rows are written once and never changed.

### 2.4 The file scan and "plays offline?"

`scanFiles` in `src/features/gamefiles/scan.ts` is pure and runs during the same pass over the tarball. It reads only `.html`, `.htm`, `.js`, `.mjs`, `.css`, and `.json` files, at most 5 MB each and 50 MB in all per pull.

| Finding | How it is found | Who sees it |
|---|---|---|
| `outsideHosts` | Every host in an `http://`, `https://`, `ws://`, or `wss://` address in a scanned file, lower-cased, without `localhost` and `www.w3.org` | Staff |
| `unlisted_host` | An outside host that is not in the game's `connectHosts` | The maker (`It talks to a website you didn't list`, with `Add it`) and staff |
| `offline_mismatch` | The maker said it plays without internet, and the files name at least one outside host | Staff only, as `Says it plays without internet, but its files name <hosts>.` |
| `service_worker` | A scanned file registers a service worker (the games Worker refuses those, Slice 3) | Staff only |
| `scan_incomplete` | A file was over the size cap, or the 50 MB was used up | Staff only |

`GamePullScan` keeps the hosts, the flags, the maker's offline answer at that moment, and the time. The maker's report (`#autocheck`) shows only what the scan knows: the size line and the websites line (`Talks only to websites you listed`, or the unlisted ones). The drawn rows about start time, smoothness, gamepad, and sound belong to the machine that plays the game (Slice 8) and are left out. A finding never blocks `Send for a check` (section 15, decision 8): a static scan reads comments and licence text too. The staff queue shows a `Scan flagged` mark on a game with any flag.

---

## 3. Media: clips, pictures, and the encoder

- **Clips.** V1's `clips.ts` rules and words: at most 30 MB; `video/mp4`, `video/webm`, or `video/quicktime`, checked by the file's first bytes; the key `clips/<publicId>/<shape>-<16hex>.<mp4|webm|mov>`. The length is measured from the file on the server (`mvhd` or `mehd` in MP4 and MOV, `Duration` in WebM) and must be 15 to 60 seconds, with the drawn words `That one is 1 minute 40 seconds. Clips are 15 to 60 seconds. Cut it shorter, then add it again.` A length that cannot be read is refused in V1's words. Up to 5 per shape, at positions 0 to 4; position 0 is `First`. `@@unique([gameId, shape])` becomes `@@unique([gameId, shape, position])`. A position is taken inside a transaction, so two uploads at once never share one.
- **The other shape.** A game with clips of only one shape is complete. The feed's read returns the other shape's clips when a shape has none, and `ClipPlayer` shows a clip of the wrong shape whole over its own blurred poster. No encoder change (section 15, decision 9).
- **Pictures.** Slice 3's `GamePicture` and key shape. PNG, JPEG, or WebP by first bytes, at most 5 MB, the shorter side at least 640 pixels read from the file, 3 to 10, V1's words. `alt` is `<name>, picture <n>` until a maker can write one.
- **No nudity, sex or gore in clips or pictures. Blood is fine.** is shown as drawn; staff send a clip or picture back under its part.
- **Uploads.** The browser sends the raw file as the body to `/api/make/[game]/clips/[shape]` and `/api/make/[game]/pictures` (the Upload machine: going up, `Stop`, failed, done); the API takes the same bytes (section 8). A body is refused before it is read when `Content-Length` is over the limit, and with 411 when it is missing (V1).
- **The encoder.** The real encoder is asked and not waited for, and the port has the same shape.
  - **The port.** `ClipEncoder` in `src/lib/server/encoder.ts` is one call, `stream(clipKey: string): Promise<void>`, the signature of the Durable Object's own method (`cloudflare/encoder/durable-object.ts:21`). It answers nothing about the ladder. In production `root.ts` builds it over the `ENCODER` binding, one object per clip, named by its key. The object stores the key, sets an alarm, and answers at once; its alarm runs `makeLadder`, which writes the rungs, `poster.jpg`, and `facts.json` into the clip's ladder folder in R2, or a `failed` mark, and never touches the database.
  - **After an upload.** The upload answers as soon as the file and its row are stored, with `ladder` empty and `encodedAt` null (the pair `GameClip_ladder_check` allows), and then runs `root.runInBackground(encoder.stream(key))`.
  - **Recording the ladder.** The games repository implements `LadderRepository` for both tables: `updateGameClip(key, facts)` sets `width`, `height`, `durationMs`, `ladder`, and `encodedAt` in one update on whichever of `GameClip` or `GameHeldClip` holds the key, so `GameClip_ladder_check` and the new `GameHeldClip_ladder_check` hold at every moment. The hourly `POST /jobs/encode-clips` (V1's `stream-clips`) does two things in order: `recordLadder` for every `GameClip` and `GameHeldClip` row with `encodedAt` null (a row whose `facts.json` is not in R2 yet is left as it is), then `stream` for each key `clipsToEncode` picks (no facts mark, not failed within the hour, under three tries, 30 a run). So a maker does not wait for the hour, the same `recordLadder` runs for one game's unrecorded clips when its maker's clips screen asks about a slot in `encoding`, and at the start of `sendForReview`.
  - **The fake.** Outside production `root.ts` hands over no encoder and `games` builds `src/features/games/fake-encoder.ts`, which is chosen only when `root.auth.production` is false. Its `stream(key)` reads the stored clip from the `FileStore`, takes the width, height, and length `clip-length.ts` reads from the file, and writes into `ladderFolderOf(key)`: the uploaded bytes as `<rung>.mp4` for every rung `parseFacts` expects at that size (always `240`, then each of `360`, `480`, `720`, and `1080` no larger than the shorter side), a small built-in `poster.jpg`, and last `facts.json` (`width`, `height`, `durationMs`, `hasAudio`, `sizes`). Every key passes `isLadderKey`, so `/media/[...key]` serves them with no new rule. It then calls `recordLadder` at once, so the row gets `ladder` and `encodedAt` together and `GameClip_ladder_check` never sees one without the other. A preview's clip plays, a journey's slot reaches `added` without waiting on a clock, and nothing is billed. The rungs are the uploaded bytes, so the test files and the seed's clips are MP4.
  - **What players see.** A clip with an empty ladder is never shown to players (the feed and the game page already ask for `encodedAt` and a ladder), and `Send for a check` needs at least one encoded clip. A clip whose third try failed shows its slot's `failed` state.

---

## 4. Review: the staff queue, decision day, and reports

### 4.1 Who is staff, and the two ways in

- A staff member is an account with a `StaffAssignment`. `checks` may be used by `owner`, `head_curator`, and `curator` (V1's `GAME_STAFF_ROLES`); the reports lists may also be read by `moderator`. `staffRolesOf` joins the accounts barrel. Everyone else gets a 404 on every `/staff/**` address and every `/api/staff/**` endpoint. The portal's own sign-in with an authenticator app is Slice 8.
- `POST /jobs/first-owner` (V1): with `JOBS_SECRET`, grants `owner` to one account by its phone number, under an advisory lock, only while no staff exists; 404 without the secret (Gate 4).
- `POST /jobs/review` (V1's command and contract, kept): orders `list`, `reports`, `look`, `accept`, `send-back`, and the new `take-down`, acting as the first game staff. It calls the same service as the screens, so the two can never differ.

### 4.2 The screens

Slice 4's subset of `staff.html`, built from library blocks (Gate 5 for the subset):

| Address | Screen | Drawn as |
|---|---|---|
| `/staff` | redirects to `/staff/games` | |
| `/staff/games` | `To check`: waiting games, oldest first, each with its maker, what it is (a new game, a new version, or changes), how long it has waited, and `Scan flagged`; then `Friday's list` with `Seats taken <n> of <m>` | `#toreview` |
| `/staff/games/[slug]` | One case: the answers as players would see them, the clips and pictures, the file count and size with the file list, the scan's findings, what changed since it was last looked at, the maker's games let in so far, `Play it yourself` (`Playing as staff · nothing you do counts`), then `Your call` | `#review1` |
| `/staff/reports` | Reported games, most reported first, with counts; reported pages under them | `#reports` |
| `/staff/reports/[slug]` | One reported game: each report's reason, words, and time, never the reporter; `Take it down` and `Leave it up` | `#report1` |

`Your call` has `Let it in`, `Send it back`, and, for a game that is or was live, `Take it down`. `Send it back` picks one or more parts and, per part, one reason from `library/send-back-reasons.json` or `Something else` with the staff member's own words (1 to 500 characters). V1's reasons are kept and V1's spec rows are added for `about`, `kind`, `facts`, `pictures`, plus new rows for `release`, `updates`, and `page_look`. The Desk, the AI's finding, `I'll take it`, look-overs, asks to look again, the search, `Handed to Ruken`, and `Change seats` are Slice 8.

### 4.3 Decisions

- **Let it in.** A new game's yes is held for the next decision day and takes a seat; with the seats taken it is refused with `This week's seats are taken. It can get in next week.` A game that was live before, and every change to a live game, takes effect at once. The staff member must have opened the newest change (`seen`), and since Slice 9 must have pressed `Play it yourself` since it was sent in or last changed.
- **Send it back** writes `GameReview` with `sent_back` and one `GameReviewPart` per part. For a new game it is held to decision day, as V1.
- **Take it down** sets `taken_down` and `stateReason` (1 to 500 characters, shown to the maker and, as the drawn `We took it down because it broke our rules.`, to players). It writes one `GameReview` row with the new decision `taken_down`, so every staff decision on a game is in the add-only record. `GameReview.pullId` is required, so the row names `livePullId`, else `pendingPullId`, else the game's newest `GamePull`: a `taken_off` game may have no live pull, and a game that was ever live has at least one, since pulls are add-only.
- **Concurrency.** Decisions run under V1's advisory lock; a decision on a game that changed state answers 409 and changes nothing.

### 4.4 Decision day

V1's rules (`seats.ts`, `library/decision-days.json`, copied unchanged: first day `2026-11-20`, weekday 5, 12:00 `America/New_York`, 10 seats, growing by half every 3 months, at most 500). `cloudflare/worker.ts` maps `"0 * * * *"` to `/jobs/decision-day` and `/jobs/encode-clips`. `POST /jobs/decision-day` sends out every due day oldest first, each in its own transaction: a held yes makes the game `live` and writes `DecisionOutcome` `applied`; a lapsed decision is written `lapsed`; then the `DecisionDay` row with its seats. It is safe to run twice and answers `Nothing to send out.` otherwise.

**Going live and coming out.** When a game goes live with `releasedAt` null or in the past, `releasedAt` becomes that moment. With `releasedAt` in the future the game is live but not out: its game page shows `Comes out <day>` with no Play (Wishlist is Slice 5), the feed and search leave it out, and only its maker, staff, and playtesters may play it (section 7). No job is needed at the release moment: being out is `releasedAt <= now`, asked with the injected clock on every read that shows games to players. Today's reads do not ask it (Facts), so Unit B adds it to the list the feed and search share in `src/features/feed/repository.ts`, to `more` on the game page (`gamePage` in `src/features/games/repository.ts`), and to `mayPlay` as the refusal `not-out`; Unit F's page tiles ask it from their first commit (section 5.1).

### 4.5 Report a game, and its queue

`POST /api/games/[slug]/report` exists from Slice 3 with V1's rules (one report per person and game, a second send changes the first, the limits, never the maker's own game), and the Play card uses it. This slice adds:

- `Report this game` on the game page's Good to know tile, as drawn (Slice 3 left it for Slice 4), opening the shared `ReportCard` with V1's states: the nine reasons, `Tell us more (you don't have to)`, `Pick what's wrong.`, sending, `Thanks. We'll take a look.`, signed out (`Sign in to report a game.`, coming back to the page), your own game, too many, and failed.
- `GET` on the same address, answering only the caller's own report, so the card opens on `You reported this game.` with `Save changes`; and `DELETE`, for `Take back my report`, which does not count against the limits. Both check the session and, for `DELETE`, the `Origin`.
- The staff lists of section 4.2 over `forReview`, and the `reports` order of `/jobs/review`.

---

## 5. The maker page, its editor, and My games

### 5.1 The public page `/@<handle>`

The route is `src/routes/[handle=at]/+page.svelte`, with `src/params/at.ts` matching `@` and a handle of Slice 3's shape, so no other first-level address can be taken by it.

- **What it shows** (`profile.html#maker`, the links and games tops only): the photo (`Face`), the name, `@handle`, the one line, the maker's games as `GameTile`s (each opens `/g/<slug>`), by the tile rule below, the links in the maker's order, games elsewhere as cards (`A game on Steam`, V1's `siteNameOf`), and social icons in a row named `Elsewhere`. Follow, Contact, the counts, the song, the banner, the layout choice, and the tabs are Slice 5 and 7.
- **Which games get a tile.** Only a game this viewer could open and play today: `state === 'live'`, `releasedAt <= now`, and `ageRating` in `visibleAges(viewer)`. So a 16+ game has no tile for a viewer in the `under16` band, and an 18+ game has none for anyone who is not an adult, signed-out visitors included. The profiles repository asks all three in one read, with `visibleAges` from the games barrel (it exists today, so Unit F does not wait on Unit B). The maker sees the tiles anyone of their age sees; a game not out yet is reached from `/make`.
- **Colours.** The page wears its Wada theme through `--pg-*` (section 6.1); theme 0 is Ruken's own colours.
- **Links go out through `/out/[link]`**, which counts a tap and redirects with `303` only to the stored `https` address; a hidden or unknown link is a 404.
- **Visits** add to `MakerPage.views`, never for the maker's own visits.
- **Missing.** An unknown handle, a page that is taken down (`listed: false`), and the custodian's page answer the drawn `.pgone` message page with a 404.
- **Under 18.** An account not yet 18 shows its name, `@handle`, and game tiles only; the photo, the one line, and the links are withheld from everyone else until Slice 7 gives under-18 pages to friends only (section 15, decision 11).
- **The three dots** (`#pmenu`) hold only `Report this page` (Slice 7 adds the rest). On your own page they are replaced by `Edit page`.

### 5.2 The editor `/make/page`

V1's rooms, restyled with `QuestionScreen` (Gate 5): a list of rooms, each one question with `Save`.

| Room | Question | Rule (V1's words) |
|---|---|---|
| Address | `Pick your page's address` | Slice 3's handle rule and its three suggestions on a clash; `That one is taken. Pick another.` for a taken or reserved word. A test reads the folders of `src/routes/` and fails until each first-level word is reserved. |
| Name | `What should your page call you?` | 1 to 40 characters |
| About you | `Say one line about you` | at most 100 characters |
| Photo | `Add a photo for your page` | JPEG, PNG, or WebP by first bytes, at most 5 MB, key `photos/<16hex>` with the extension `jpg`, `png`, or `webp`, cropped with `CropBox` |
| Colours | `Pick your page's colours` | one of the offered Wada themes; `Pick one of the colours shown.` |
| Links | `What should the link say?` then `Where does it go?` | at most 30; a name of 1 to 60 characters; an `https` address with a real host and no login, kept as parsed, at most 500 characters; kinds `A link`, `A game somewhere else`, and `A small icon, for YouTube, Discord and the like` |

- **Social icons.** `socialSiteOf(url)` knows YouTube, Twitch, Discord, X, Bluesky, Instagram, TikTok, Steam, itch.io, and GitHub by host; an icon link to any other host is refused with `We don't have an icon for that site yet. Add it as a link.` The paths live in `src/features/profiles/library/social-icons.json` (one `d` per site in a 24 by 24 box), copied from the simple-icons package with `social-icons-LICENSE.txt` (CC0) and `social-icons-source.json` naming the package, version, tarball, and integrity. The package is not a dependency. A mark that is missing or not CC0 is left out and reported.
- **Wada themes.** `colours.json` with its licence and source files is copied byte for byte from V1 into `src/lib/server/` and pinned in `tests/v1-copies.test.ts`. It sits below every feature because both `profiles` (`themes.ts`) and `games` (`look.ts`) read it, and no browser barrel may reach `src/lib/server/` (a graph check that exists today), so it can never ship to a browser and no feature reaches into another's `library/`. V1's `themes.ts` is ported with only that import path changed: a theme is offered only when some arrangement of its colours reaches a contrast of 4.5 for the words on the ground and for the label on the button.
- **A link's row** offers change, hide and show, up and down, and remove.
- **Take-down.** `/make/page/take-down` asks the maker to type their address, then sets `listed: false`: the page is a 404 to everyone else, its games stay up, and the editor shows `Your page is down.` with `Put it back`. It never deletes the row, because the handle is the account's `@name` (section 15, decision 12).
- `See your page` and `Opened <n> times.` sit under the rooms.

### 5.3 Report this page

The shared `ReportCard` in its page form, opened from the three dots. `POST`, `GET`, and `DELETE /api/pages/[handle]/report` follow the game report's rules and shapes exactly: signed in only (401), a reason from the page's list (`sexual`, `hateful`, `scam`, `copied`, `other`) and at most 500 characters of words (400 otherwise), one report per person and page (a second send changes the first), never your own page, the same hourly and daily limits on the shared `RateLimit` table under their own keys, the strict `Origin` check, and nobody ever sees another person's report. Rows live in the new `PageReport` table and go when either account is purged: Unit F adds one delete to `finishDeletion` in `src/features/accounts/repository.ts`, for every row whose `userId` or `pageUserId` is the purged account, with its `.pg.ts` test. Staff read them under `/staff/reports`; taking a page down is Slice 8.

### 5.4 You page: My games

Until Slice 7 puts the profile page behind `You`, the You place is `/settings`. It gains one row for an account with at least one game that is not thrown away: `My games`, with the count, opening `/make`. An account with no game sees `Add a game`, opening `/studio`. `/studio`'s Maker studio card and the menu bar's `+` reach the same list.

---

## 6. Make it yours

Matches `game.html#custom` and `#edit` (`ThemeEditor`).

### 6.1 The `--pg-*` properties

One block, `src/lib/ui/PageColours.svelte`, takes a `PageLook` (seven colour values, a font family, and a title weight) and sets `--pg-bg`, `--pg-card`, `--pg-text`, `--pg-soft`, `--pg-accent`, `--pg-main`, `--pg-font`, and the new `--pg-title-weight` on a wrapper with `display: contents`, through Svelte `style:` directives. `tokens.css` gains only `--pg-title-weight: 400`. Components inside read the `--pg-*` properties and never the base colours, as the tokens file already says. Nothing else changes colour: no class, no second stylesheet, no maker-typed CSS. Every value comes from a pure server function over Wada's fixed list, so a maker can never put text into a style.

- **A maker page:** `pageLook(themeId)` maps V1's four jobs: ground to `--pg-bg`, text to `--pg-text`, button to `--pg-main` and `--pg-accent`; `--pg-card` and `--pg-soft` are mixed from the ground and the text.
- **A game page:** `gameLook(look)` maps the four drawn jobs of the picked set: `Page` to `--pg-bg`, `Tiles` to `--pg-card`, `Words, buttons and Play` to `--pg-text` and `--pg-main`, `Stars and marks` to `--pg-accent`; `--pg-soft` is mixed from the words and the tiles. A game with no look gets no wrapper values and wears Ruken's own colours.

### 6.2 The editor

`/g/<slug>?edit=1`, for the game's maker only (anyone else gets the plain page), on a live game or one not out yet.

- **Colours:** every offered Wada set (`More colors`), then `Swap colors` (`Pick two colors to swap them`) to change which colour does which job. A swap that drops the words below a contrast of 4.5 on the page or on the tiles is not saved, and the editor says so.
- **Title font:** `Young Serif`, `Old Book`, `Plain`, `Bold`, with no new font file: `Old Book` is the system serif stack, `Plain` is `--font-text`, and `Bold` is `--font-text` at weight 800 (section 15, decision 13).
- **Banner picture:** JPEG, PNG, or WebP by first bytes, at most 5 MB, at least 1200 by 400, under the game's `pictures/<publicId>/` prefix. `We check every new banner before players see it.` The new banner is `Game.heldBannerKey`, with the drawn `Being checked`; a staff yes moves it to `bannerKey`, a no shows `We couldn't use your last banner. Pick another one.` It joins the waiting list as the part `page_look`.
- **Save my page** stores `Game.look` (`{ set, order, font }`) at once: `Saved. Players see it now`, or `Saved. We'll check your new banner before players see it`. `Not now`, and `Leave without saving?` when something changed.
- The colour list is sent by the server as data. `src/lib/server/colours.json` is imported only by `look.ts` and `themes.ts`, both server files, and no browser graph can reach it.

---

## 7. Playtests

V1's rules and state table (`src/features/playtest/`), with the mockup's words and three changes: the playtest is told on the game page, a playtester may leave, and friends are not invited until Slice 5.

- **Which games.** A game can be playtested when it is `live` and either not out yet (`releasedAt` in the future) or Ruken has not opened. `RUKEN_OPENS_AT` is a plain setting read in `root.ts` (unset means not open yet); after it, only games not out yet can be playtested. Rows are never deleted by the date.
- **Who may play.** `PlayBasis` in `may-play.ts` gains `playtest`, checked after `own_game`, `staff`, and `free_game` and before `member`, so a member's playtest play never counts for pay. The play route passes `isPlaytester` in with the viewer, so `play` does not import `playtest`. A playtester needs no membership: `Free until Ruken opens.` on a game that is out. `mayPlay`'s refusal `not-out` (Unit B, section 4.4) stands for everyone else on a game not out yet. A `.pg.ts` test proves a `playtest` session is left out of the pay roll-up and of Numbers.
- **The player's side** (`game.html#soon`, `#asked`): with the maker's switch on, a flat `Playtest` badge by the name and `Ask to playtest`. Asked: `You asked to playtest` / `We'll tell you if you're picked.` / `Stop asking` (after its question). Picked: `You're in the playtest` / `<maker> picked you. Play it before everyone else.` / `Start playtesting`, with a quiet `Leave the playtest`. Said no: `Not this time` / `<maker> picked other playtesters. You can play when it comes out.` Stopped by the maker: back to the plain page, not told. Signed out, `Ask to playtest` asks to sign in and comes back with the ask sent only for the browser that pressed it (`rememberPress`). The feed's clip shows the badge only; the feed's loads take the viewer's playtest state for all games in one read, passed in by the route.
- **The maker's side** (`/make/[game]/playtesters`, `#testers`): `Let players ask to playtest` with its two notes; `Invite playtesters` (`#invitepl`) with the link `ruken.io/p/<token>`, `Copy`, and `Make a new link` (`New link made. The old link no longer works.`); `Asking` with `Let <name> play` and `No`; `Playing` with `Since <day>` and `Stop` (after `Stop <name> playtesting?`); toasts as drawn. The `Invited` list and `Your friends` are left out until Slice 5.
- **The link.** `/p/[token]` makes a signed-in person a playtester and lands on the game page; signed out it asks to sign in first; the maker's own link, an old token, a person the maker said no to or stopped, and a person refused by the game's age all change nothing. The token is 128 random bits, base64url, one per game (`PlaytestLink`), with old ones kept in `PlaytestOldLink` as V1 did.
- **The state table** is V1's, cell for cell, plus one action: **Leave (the player)** deletes the caller's own `in` row and does nothing in any other state. `lookOf(row, { asking, isMaker })` gains the `declined` look. One table-driven `.pg.ts` test seeds every state and runs every action with the switch on and off.
- **An age-restricted game** shows its badge and Ask only to someone who may see its page, by `visibleAges(viewer)`: a 16+ game to nobody in the `under16` band, and an 18+ game to nobody who is not an adult, signed-out visitors included. An ask, a link open, or a `Start playtesting` by anyone else changes nothing, and the feed's badge follows the same rule.
- **Deletion.** Purging an account deletes its `Playtester` rows; purging a maker deletes each of their games' rows and links (`deletion.ts` already runs before the steps that need them gone; this slice adds its test).

---

## 8. `/api/v1`, the CLI, and `npx ruken mcp`

### 8.1 Rules for every endpoint

V1's (Ruken from your computer, section 5): the computer key only, and the session cookie is never read under `/api/v1/`; `401 {"problem":"Sign in again: npx ruken sign-in"}` without a working key; `404` for a game, link, or page that is not the caller's; every problem is `{"problem":"<the same words the screen shows>"}`; at most 120 requests a minute and 30 uploads an hour per maker across all their keys, then `429` with `Wait a minute and try again.`; a body is refused before reading when `Content-Length` is too big and with `411` when it is missing; each endpoint calls the same service function the screen's action calls. `gameProblem` and `countUpload` join `api.server.ts`.

### 8.2 Endpoints

V1's games, GitHub, and agreement contracts are kept exactly (methods, addresses, bodies, statuses, and the `game-view` shape): `GET`/`POST /api/v1/games`; `GET`/`PATCH`/`DELETE /api/v1/games/<game>`; `PATCH …/files`; `PUT …/videos/<upright|wide>`; `DELETE …/waiting/<upright|wide|age>`; `POST …/send`, `…/new-version`, `…/take-off`, `…/put-back`; `DELETE …/files`; `GET`/`POST /api/v1/agreement`; `GET /api/v1/github`, `…/github/repos`, `…/github/repos/<owner>/<repo>/branches`. `PATCH` still takes exactly one change (`Change one thing at a time.`). The game view gains fields and loses none.

New in this slice:

| Endpoint | Does |
|---|---|
| `PATCH /api/v1/games/<game>` | also takes `about`, `kind`, `plays`, `players`, `servers`, `languages`, `offline`, `alsoTrue`, `content` (with `note`), `release`, `madeWith`, `address` |
| `GET`/`POST /api/v1/games/<game>/clips/<shape>`, `DELETE …/clips/<shape>/<n>` | list, add (raw bytes, `201 {position}`), remove. `PUT …/videos/<shape>` stays and sets the `First` clip. |
| `GET`/`POST /api/v1/games/<game>/pictures`, `DELETE …/pictures/<n>` | list, add, remove |
| `GET`/`POST /api/v1/games/<game>/updates`, `PATCH`/`DELETE …/updates/<id>` | what's new posts |
| `GET`/`PATCH /api/v1/games/<game>/look`, `PUT`/`DELETE …/look/banner` | Make it yours |
| `GET /api/v1/games/<game>/files` | the stored file list with sizes and what the scan told the maker |
| `GET /api/v1/games/<game>/numbers?days=<n>` (`7`, `28`, `365`, or `all`) | section 1.8's figures |
| `GET`/`PATCH /api/v1/games/<game>/playtesters`, `POST …/playtesters/link`, `POST`/`DELETE …/playtesters/<handle>` | the lists and the switch, the link or a new one, say yes or no, stop |
| `GET`/`PUT`/`PATCH`/`DELETE /api/v1/page`, `GET /api/v1/page/colours`, `PUT`/`DELETE /api/v1/page/photo`, `GET`/`POST /api/v1/page/links`, `PATCH`/`DELETE /api/v1/page/links/<id>` | V1's page design; `PUT` and `DELETE` on the page put it back and take it down |

### 8.3 The CLI and the byte pins

Every `packages/ruken` file is pinned today, and the CLI must grow. The rule:

- **Prefer a new file.** New commands, words, and parity rows go in new files: `commands/{media,look,playtest,numbers,mcp}.js`, `words/{media,look,playtest,numbers,mcp}.js`, `parity/{media,look,playtest,numbers}.json`.
- **A pinned file leaves `FROM_V1` only in the unit that edits it**, and the same PR adds its guard. The files that leave: `cli.js` (registers the new groups), `commands/games.js`, `words/games.js`, `parity/games.json` (the new `set` answers), `commands/page.js`, `words/page.js`, `parity/page.json` (the stubs become real), `parity/not-carried.json` (the playtester rows leave it, as `plan.md` 5a overruled), and `README.md`. Every other file stays pinned.
- **The guard** is `tests/packages/ruken-v1-golden.test.ts`. Before any edit, Unit L records, from the pinned CLI against a recording server, every V1 command's request (method, path, headers the CLI sets, body) and printed words into `tests/packages/v1-golden.json`. The test replays them against the edited CLI and fails on any difference. V1's parity check (every maker action under `src/routes/make/` and `src/routes/api/make/` is in a parity row or in `not-carried.json`) is ported as `tests/packages/ruken-parity.test.ts`.

Commands: V1's (`games`, `new`, `game`, `set`, `files`, `video`, `keep-old`, `agree`, `send`, `update`, `player-count`, `take-off`, `put-back`, `delete-files`, `throw-away`, `github`, `github connect`, `repos`, `branches`) keep their words. New: `set` takes the new answers and prints the age it works out; `clips`, `clips add`, `clips remove`, `pictures`, `pictures add`, `pictures remove`; `post`, `post change`, `post delete`; `look`, `look set`, `look banner`; `files list`; `numbers`; `playtesters`, `playtesters on|off`, `playtesters invite` (prints the link, `--new` makes a new one), `playtesters yes|no|remove <handle>`; `page`, `page set`, `page colours`, `page photo`, `page take-down`, `page put-back`, `links`, `links add|set|hide|show|up|down|remove`.

### 8.4 `npx ruken mcp`

V1's design: a local MCP server over stdio in `commands/mcp.js`, with no library (`initialize`, `tools/list`, `tools/call`), where every tool is a CLI command underneath. Tool names are the parity rows' `mcp` names (`list_games`, `start_game`, `show_game`, `set_answer`, `set_files`, `send_video`, `keep_old`, `send_for_review`, `send_new_version`, `set_player_count`, `take_off`, `put_back`, `delete_left_files`, `github_status`, `show_page`, `set_page`, `set_photo`, `list_links`, `add_link`, `change_link`, `remove_link`, and the new rows' names). What an agent may not do alone is V1's: no tool agrees to the maker deal, throws a game away, or takes the page down; those answers name the terminal command for the person. `take_off` and `delete_left_files` need `confirm` set to the game's address word. A tool never prints a file's contents or the key.

### 8.5 Contract tests

`tests/api/v1-cli.pg.ts` (it already runs the real CLI for sign-in) gains the whole maker journey with `RUKEN_URL`, `RUKEN_KEY_FILE`, and `RUKEN_NO_BROWSER`: start a game, answer every question, connect the fake GitHub, pick files, add clips and pictures, agree, send, read the state, and, after a staff yes through `/jobs/review`, change something, send a new version, flip the played-this-week switch, take off, put back, and throw away, asserting V1's words on each. A second test drives `npx ruken mcp` over stdio through the same journey and proves the three forbidden actions have no tool. `tests/packages/ruken-pack.test.ts` packs the package, installs it outside the repo, and runs `npx ruken --help` (V1's A16).

---

## 9. Database migrations, rollback, and the preview database

### 9.1 Migrations

Four migrations on top of `20261218181700_slice3_coinflow_membership`, all in Unit A. Zero edits to V1's 31 migrations. Schema files touched: `games.prisma` and `accounts.prisma` (already unpinned), the new `reports.prisma`, and `pages.prisma`, whose row leaves `tests/v1-copies.test.ts` in Unit A for the one enum value (as `games.prisma` left in Slice 2), with the `.pg.ts` test `migrations match the complete Prisma schema` covering it. `make`, `moderation`, `playtest`, `launch`, `play`, and the other pinned schema files stay byte-equal to V1: `PlayBasis` already has `playtest`, and `MakerAgreement`, `GameReport`, and `Playtester` need no change.

#### Migration 1: `20261219090000_slice4_enum_values`
- `ALTER TYPE "GamePart" ADD VALUE` for `about`, `kind`, `facts`, `pictures`, `release`, `updates`, `page_look`.
- `ALTER TYPE "PageLinkKind" ADD VALUE 'social'`.
- `ALTER TYPE "ReviewDecision" ADD VALUE 'taken_down'`.
- Nothing else. Postgres does not let a new enum value be used in the transaction that adds it, so these stand alone, and a test proves the file holds only these statements.

#### Migration 2: `20261219090100_slice4_game_answers`
- `Game`: `serverAreas String[] @default([])`, `goodToKnow String[] @default([])`, `playsOffline Boolean?`, `madeWith String?`, `contentAnswers Json?`, `contentNote String?`, `heldAnswers Json?`, `look Json?`, `bannerKey String? @unique`, `heldBannerKey String? @unique`.
- Hand-written CHECKs: `Game_serverAreas_check` (only the thirteen codes, and `anywhere` alone), `Game_goodToKnow_check` (only the four codes), `Game_madeWith_check` (the seven codes), `Game_contentNote_check` (at most 100 characters), `Game_json_check` (`contentAnswers`, `heldAnswers`, and `look` are each null or a JSON object), `Game_banner_check` (both keys match `^pictures/[a-z2-7]{10}/[0-9a-f]{16}\.(jpg|png|webp)$`), `Game_heldAnswers_check` (`"state" = 'live' OR ("heldAnswers" IS NULL AND "heldBannerKey" IS NULL)`, the guard `Game_held_check` already gives the held rating).
- `GameUpdate`: `waiting Boolean @default(false)`, `heldTitle String?`, `heldBody String?`, `heldPictureKey String?`, with CHECKs equal to the columns they shadow: 1 to 120 characters for `heldTitle`, 1 to 2,000 for `heldBody`, and the picture key's shape for `heldPictureKey`. Existing rows stay visible.
- The database's `GameUpdate_title_check` and `GameUpdate_body_check` stay at Slice 3's 1 to 120 and 1 to 2,000, so no stored row is refused and no CHECK is rewritten. The tighter 1 to 60 and 1 to 500 of section 1.7 are the service's rule, applied to every new or changed update on the screen and in `/api/v1`.
- No statement touches V1's `contentMarks`, `heldContentMarks`, `playsOn`, or `slug` CHECKs: this slice keeps them true by what it writes (sections 1.3 and 1.4).

#### Migration 3: `20261219090200_slice4_media_and_files`
- `GameClip`: drop `@@unique([gameId, shape])`, add `@@unique([gameId, shape, position])`. Every existing row has position 0, so no row conflicts.
- `GameHeldClip`: add `position Int @default(0)` (CHECK 0 to 4), `ladder Int[] @default([])`, `width Int?`, `height Int?`, `durationMs Int?`, `encodedAt DateTime? @db.Timestamptz`; drop `@@unique([gameId, shape])`, add `@@unique([gameId, shape, position])`. Hand-written `GameHeldClip_ladder_check`, the same two rules as `GameClip_ladder_check`: `"ladder" <@ ARRAY[240, 360, 480, 720, 1080]` and `(cardinality("ladder") = 0) = ("encodedAt" IS NULL)`. Every existing row gets an empty ladder and a null `encodedAt`, so none is refused.
- New `GameHeldPicture`: the columns of `GamePicture`, `@@unique([gameId, position])`, the same position, key, and bytes CHECKs.
- New `GameFile`: `id`, `pullId` (to `GamePull`, cascade), `path`, `bytes Int`, `contentType`, `@@unique([pullId, path])`. CHECKs: a path of 1 to 300 characters that does not start with a slash, bytes at least 0.
- New `GamePullScan`: `pullId @id` (to `GamePull`, cascade), `outsideHosts String[]`, `unlistedHosts String[]`, `flags String[]`, `saidOffline Boolean?`, `scannedAt DateTime @db.Timestamptz`. CHECK: `flags` holds only `unlisted_host`, `offline_mismatch`, `service_worker`, `scan_incomplete`.

#### Migration 4: `20261219090300_slice4_page_reports`
- New `PageReport`: `id`, `userId` (the reporter, to `User`, restrict), `pageUserId` (the page's account, to `User`, restrict), `reason ReportReason`, `note String?`, `madeAt`, `changedAt`, `@@unique([userId, pageUserId])`, `@@index([pageUserId])`. CHECKs: a note of at most 500 characters, and `userId <> pageUserId`. It lives in a new file, `prisma/schema/reports.prisma`, and points at `User` (in unpinned `accounts.prisma`), so `moderation.prisma` and `pages.prisma` are not edited for it.

#### Rollback
Each migration's rollback SQL sits beside its test and is run forward → back → forward in a `.pg.ts` test, as Slices 2 and 3 do. Migrations 2 to 4 roll back fully: they drop the new tables, columns, and checks and restore the two old uniques. The uniques can be restored only while no game has a second clip of a shape; past that point the undo is Neon's point-in-time restore (`docs/superpowers/rollback.md`). Migration 1 cannot be rolled back: Postgres has no `DROP VALUE`. Its values are harmless when unused, old code never reads or writes them, and the way back from a bad deploy is `wrangler rollback` with the values left in place (V1's playtesting migration set the same precedent for `PlayBasis`). No migration inserts, updates, or deletes a row.

### 9.2 The preview seed

`scripts/seed-preview.ts` keeps its fail-closed guard and stays idempotent. Additions, all synthetic:

- `seed-maker-pixel` gets a maker agreement at version 4, a page with a one line, a photo, theme 48, three links (one of each kind), and a fake GitHub connection (`preview-maker`).
- Games in every state for `seed-maker-pixel`: the live games already seeded gain `serverAreas`, `goodToKnow`, `playsOffline`, `madeWith`, `contentAnswers`, a `GameFile` list and a clean `GamePullScan`; one gets a look and a banner; one gets five upright clips. New: `seed-game-draft` (question 5 next), `seed-game-waiting` (a scan with `unlisted_host` and `offline_mismatch`), `seed-game-sentback` (two parts to fix), `seed-game-soon` (live, comes out in 30 days, asking on), `seed-game-off` (taken off), and one live game with a held about text and a held clip. A row that a read path must hide is seeded by the unit that lands the hiding: `seed-game-soon` with Unit B, and the waiting update and the held clip with Unit D. Every seeded game's `contentMarks` follows section 1.4 and has `playsOn`.
- `seed-staff-one`: an adult account with a `curator` assignment. `seed-member-one` has asked to playtest `seed-game-soon`; `seed-member-two` is playing it.
- Two game reports and one page report, from seeded members.
- Every seeded file comes from the fake GitHub's built-in games and goes to the preview bucket and the local test bucket.

---

## 10. Feature architecture, `root.ts`, layers, and words

```
src/lib/server/
  root.ts                         + github settings, opensAt, and (production only) the encoder adapter over ENCODER
  encoder.ts                      the ClipEncoder port: stream(clipKey): Promise<void>
  colours.json                    Wada's colours (V1, pinned), with its licence and source files
src/lib/files/
  safe-path.ts                    (V1)
src/lib/ui/
  PageColours.svelte              the one writer of --pg-*
  tokens.css                      + --pg-title-weight
src/lib/words/en.ts               + studio, questions, content, gameFiles, media, checks, makerPage, pageEditor, pageReport, look, playtest, numbers, staff
src/features/games/
  questions.ts, fields.ts, content.ts, release.ts, kinds.ts, held.ts, own-game.ts, live-send.ts, test-play.ts,
  agreement.ts, clips.ts, clip-length.ts, fake-encoder.ts, pictures.ts, updates.ts, look.ts, numbers.ts, service.ts,
  library/{kinds,languages,server-areas}.json, library/maker-agreement-v4.txt
  ports.ts, repository.ts, games.ts, games.browser.ts
  ThemeEditor.svelte              (with Slice 3's game page screens)
src/features/gamefiles/
  github.ts, github-connect.ts, fake-github.ts, files-check.ts, pull.ts, scan.ts,
  ports.ts, repository.ts, gamefiles.ts, gamefiles.browser.ts
src/features/checks/
  review.ts, review-order.ts, send-back.ts, seats.ts, acceptance.ts, decision-day.ts, staff.ts,
  library/{decision-days,send-back-reasons}.json
  ports.ts, repository.ts, checks.ts, checks.browser.ts
src/features/profiles/
  links.ts, social.ts, themes.ts, photo.ts, page.ts, editor.ts, page-reports.ts,
  library/social-icons.json (+ its licence and source files)
  ports.ts, repository.ts, profiles.ts, profiles.browser.ts
  MakerPageScreen.svelte, PageEditor.svelte, PageRoom.svelte, LinkRooms.svelte
src/features/playtest/
  look.ts, link.ts, service.ts, ports.ts, repository.ts, playtest.ts, playtest.browser.ts
  PlaytestNotes.svelte, PlaytestersRoom.svelte
src/features/studio/
  studio.ts, studio.browser.ts    (screens and their loads; no repository)
  StudioHome.svelte, YourGames.svelte, QuestionScreen.svelte, FilesQuestion.svelte, ClipsQuestion.svelte,
  ContentQuestion.svelte, WhenQuestion.svelte, MakerDeal.svelte, CheckList.svelte, MachineReport.svelte,
  FixList.svelte, AcceptedScreen.svelte, GameHome.svelte, GamePageRoom.svelte, ClipsRoom.svelte, NumbersRoom.svelte
src/features/staff/
  staff.ts, staff.browser.ts
  ToCheck.svelte, CaseScreen.svelte, ReportsList.svelte, ReportCase.svelte
cloudflare/worker.ts              "0 * * * *": ["/jobs/decision-day", "/jobs/encode-clips"]
src/params/{at,question}.ts
src/routes/
  studio
  make, make/new, make/[game], make/[game]/{[question=question],agreement,check,report,play,page,page/post,clips,numbers,playtesters}
  make/github, make/github/callback
  make/page, make/page/[room], make/page/links/**, make/page/take-down
  [handle=at], out/[link], p/[token], legal/maker-agreement
  staff, staff/games, staff/games/[slug], staff/reports, staff/reports/[slug]
  api/make/[game]/{answers,clips/[shape],pictures,updates,look,send,state,playtesters}/+server.ts
  api/pages/[handle]/report/+server.ts, api/playtest/[slug]/+server.ts, api/staff/{games/[slug],reports/[slug]}/+server.ts
  api/v1/{games/**,github/**,agreement,page/**}/+server.ts
  jobs/{review,first-owner,decision-day,encode-clips}/+server.ts
packages/ruken/                   V1's files, the nine that change, and the new command, word, and parity files
```

### Architecture rules (`tests/architecture.test.ts`)

- **Layers.** `LAYERS` today ends `games` → `play` → `feed` → `pages` → `src/routes`. This slice inserts six after `feed` (`gamefiles`, `checks`, `profiles`, `playtest`, `studio`, `staff`): `feed` → **`gamefiles`** → **`checks`** → **`profiles`** → **`playtest`** → **`studio`** → **`staff`** → `pages` → `routes`. A lower feature never imports a higher one. `games` owns every write to a `Game` row: `gamefiles`, `checks`, and `playtest` change a game only through the games barrel (`pullLanded`, `pullRefused`, `applyDecision`, `setPlaytestAsking`). The one write outside it is the account purge's `takeGamesOff`, which Slice 3 put in `src/features/accounts/repository.ts` because `accounts` sits below `games` and cannot call up; Unit B extends it there. `play` does not import `playtest`, and `feed` does not import `playtest`: the routes pass the playtest state in.
- **One entry per unit.** A directory in `LAYERS` that does not exist fails the test with `ENOENT`, so each unit adds its own entry, at its place in the order above, in the PR that creates the directory: Unit C adds `gamefiles`, Unit E `checks`, Unit F `profiles`, Unit H `playtest`, Unit I `studio`, Unit K `staff`.
- **Prisma.** Only `src/features/<slice>/repository.ts` imports the generated client. `gamefiles`, `checks`, `profiles`, and `playtest` have exactly one each; `studio` and `staff` hold screens and their loads and have none.
- **Root.** `src/lib/server/root.ts` imports no feature and stays the only file that reads the platform or names a binding (`ENCODER` included).
- **Barrels.** `gamefiles`, `checks`, `profiles`, `playtest`, `studio`, and `staff` join the barrel list, each entered by the unit that creates it: outside a feature only `<slice>.ts` or `<slice>.browser.ts` is imported, and every browser barrel is graph-checked to reach no repository, no Prisma, and nothing under `src/lib/server/`, which is where `colours.json` lives. No feature imports another feature's `library/` folder, so the barrel rule needs no exception.
- **No `src/lib/ui/index.ts` under `src/`.** A new test (Unit A) fails when any file under `src/` imports `src/lib/ui/index.ts` or `$lib/ui` as a folder; screens import each block by its own file. Nothing imports it today, so the test starts green.
- **The feed's budget.** The two existing size tests keep `/feed` under 150 KiB. A new graph check fails when the feed's browser barrel reaches `studio`, `staff`, `profiles`, `checks`, `gamefiles`, or `playtest`.
- **Consent.** Every new route is entered in `src/features/shell/consent-routes.ts` by the unit that adds it: the pages `/studio`, `/make/**`, `/[handle=at]`, `/staff/**`, and `/legal/maker-agreement` in `show`; the server-only redirects `/make/github`, `/make/github/callback`, `/out/[link]`, and `/p/[token]` in `machine`, since they draw nothing; `/api/` and `/jobs/` stay `machine`. `tests/features/shell/consent-routes.test.ts` already classifies every page and endpoint and works out the expected list from the address, so the unit that adds a redirect widens the test's `machine` pattern in the same PR.
- **`pendingDeletion` stays where it is.** No file of this slice names it. A session in the 14-day wait is `viewer = null` on every new route, so it reaches no studio, staff, or page screen and no maker endpoint.
- **Origin.** Every mutating handler under `src/routes/api/` outside `api/v1`, `api/auth`, and `api/test-sink` must contain the strict check `request.headers.get("origin") !== url.origin` and answer 403 on it. A new test (Unit A) reads each `+server.ts` and fails on a `POST`, `PUT`, `PATCH`, or `DELETE` export in a file without it. The test must pass on the day it lands, and six Slice 3 handlers would fail it, so Unit A settles each in the same PR:
  - **Tightened to the strict check:** `api/accounts/country-waitlist` and `api/accounts/age-check/fake` (neither checks today), and `api/accounts/age-check/start`, `api/accounts/parent-ask` (`POST` and `DELETE`), and `api/play/load-failed` (each lets a request with no `Origin` through today). All five are called only by this site's own pages, whose same-origin `POST` and `DELETE` always carry `Origin`, so no caller changes. Their tests send `Origin`, and each gains a case where a missing or foreign `Origin` answers 403.
  - **Exempt by name:** `api/play/beat`. It reads no cookie and no session: a beat is authorised only by the play session's own id and token in the body, so a request from another site carries nothing it could borrow, and the handler stays able to take a `sendBeacon` text body as a page closes. The test keeps this one path in a list with that reason, and fails if the file ever names `locals` or `cookies`, so the exemption cannot grow to cover a signed-in action.
  - Form actions under `/make/**` and `/staff/**` rely on SvelteKit's own origin check, which a test proves is not turned off.
- **Reserved game addresses.** `RESERVED_GAME_SLUGS` in `src/features/games/fields.ts` (Unit B) is `new Set(["new", "github", "page"])`. A test (Unit I) reads the folders of `src/routes/make/` and fails when a fixed word there (a folder not in square brackets) is missing from the set, so `/make/<slug>` is never shadowed by `/make/new`, `/make/github`, or `/make/page`, whichever unit adds the folder.
- **Fakes.** A test fails if a file outside `src/features/gamefiles/github*.ts` names a GitHub address, and if a production build can choose `fake-github.ts` or `fake-encoder.ts` (each is built only when `root.auth.production` is false, and in production `root.ts` always hands over the real adapter).

### State attributes (`data-state`)

Every screen, form, card, and moving part writes its state; no journey sleeps or waits on a clock.

- `StudioHome`: `ready | signed-out | new`. `YourGames`: `loading | ready | empty | failed`.
- `QuestionScreen`: `blank | typing | checking | free | taken | saving | saved | failed`, with `data-question`.
- `FilesQuestion`: `not-linked | pick-project | pick-branch | copying | copied | refused | failed`.
- `ClipsQuestion` and `ClipsRoom`, per slot: `empty | going-up | measuring | too-short | too-long | failed | added | encoding | waiting | full`.
- `ContentQuestion`: `blank | age-3 | age-12 | age-16 | age-18 | refused | saving | failed`.
- `CheckList`: `ready | missing | sending | failed | waiting`. `MachineReport`: `clean | found`.
- `FixList`: `to-fix | all-fixed | sending`. `GameHome`: `live | soon | waiting | off | down`.
- `PageEditor` rooms: `rest | saving | saved | failed | taken`. `MakerPageScreen`: `loading | ready | gone`.
- `ThemeEditor`: `rest | colours | swap | font | banner | adding | saving | saved | held | failed | leave`.
- `PlaytestNotes`: `none | can-ask | asking | asked | picked | declined | left`. `PlaytestersRoom`: `empty | ready | saving | failed`.
- Staff: `ToCheck`: `loading | ready | empty | failed`; `CaseScreen`: `ready | deciding | decided | conflict | failed`.

---

## 11. Acceptance criteria

Each is proven by automated tests unless it says "the owner":

1. **The questions and a draft:** a signed-in person answers the nine questions in order with every rule of section 1.3 refused in its own words; the page address is 3 to 40 characters, checked free, refused for a reserved word, and offered on a clash; `Finish later` keeps every answer; a draft is thrown away after its question; someone else's game is a 404 on every `/make/**` address.
2. **The age from answers:** `ageFrom` gives the table's age for every single answer and for the highest of several; the two refused answers block `Next` and send; `contentMarks` and `heldContentMarks` are `[]` for every age below 18+ and the marks that apply, or `['none']`, for 18+, and no write breaks `Game_marks_check`, `Game_held_check`, or `Game_answered_check`; an 18+ game is refused from a maker not known to be 18.
3. **GitHub and the pull:** the state opens only for the account that sealed it and only for an hour; the callback keeps only what GitHub says the person can reach; every refusal of `files-check.ts` stores its words and writes no file; a good pull writes its files under `files/<publicId>/<pullId>/` and never touches `livePullId`; no test, preview, or CI run opens a connection to GitHub.
4. **The file list and the scan:** every pull has one `GameFile` row per file whose count and sum equal `fileCount` and `totalBytes`; the scan reports outside hosts, `unlisted_host`, `offline_mismatch`, `service_worker`, and `scan_incomplete` exactly as section 2.4 says; the maker sees only the unlisted websites; staff see every flag; a flag never blocks a send.
5. **Clips and pictures:** a clip under 15 or over 60 seconds measured from the file, over 30 MB, or not a video is refused in its words; five per shape and no sixth; two uploads at once take two positions; pictures are 3 to 10 of the right kind and size; the fake writes a ladder that `/media/` serves and records `ladder` with `encodedAt` in one update; the hourly job records a finished ladder from its `facts.json` for a `GameClip` and for a `GameHeldClip`, asks again for a failed one, and never breaks either ladder CHECK; a clip with no ladder is never shown; a game with one shape shows it in both layouts.
6. **The deal, check, and send:** the first send needs version 4 of the agreement; `sendForReview` refuses each missing thing by name and sets `playsOn`; the maker plays the waiting files through `own_game`; a change while waiting sets `changedAt`.
7. **Review and decision day:** only the three game-staff roles reach `/staff/games` and everyone else gets a 404; a new game's yes is held and takes a seat, and the seat after the last is refused; `POST /jobs/decision-day` sends out each due day once, oldest first, and is safe to run twice; a send back names parts with reasons the maker reads; a decision on a changed game answers 409; `Take it down` writes its reason and a `taken_down` review, on a `taken_off` game too, with `pullId` by section 4.3's order; `/jobs/review` answers as V1's did for every V1 order.
8. **States the maker sees:** waiting with the next decision day, `Sent back` with each fix, `Accepted` once, the acceptance rate under and over the floor of 20, and a game with a future day shown as coming out, left out of the feed, search, `more`, and its maker's page tiles, and played by nobody but its maker, staff, and playtesters.
9. **A live game:** every change of section 1.7 waits while players keep the old one; a yes applies all of it in one transaction; a send back keeps it; a waiting update and a held banner are never shown to players; a game that leaves `live`, or whose maker is purged, keeps no held thing; removals take effect at once and never go below one clip or three pictures; take off, put back, and throw away each do what section 1.7 says and no more.
10. **Numbers:** each figure equals its query over seeded sessions; `own_game`, `staff`, and `playtest` plays are left out; a figure under 10 people is not shown; the switch shows and hides the week's count on the game page, and that count leaves the same three out; the clip hint shows only when the ranker says so.
11. **The maker page:** `/@<handle>` shows the photo, name, one line, game tiles, links, games elsewhere, and social icons in the theme's colours; a tile shows only for a game that is `live`, out (`releasedAt <= now`), and of an age in `visibleAges(viewer)`, proven for a signed-out visitor, an `under16` viewer, a viewer of 16 or 17, and an adult; a link goes out only through `/out/` to its stored `https` address; a taken-down page and an unknown handle are 404s; an under-18 account's page withholds the photo, one line, and links; the maker's own visits are not counted.
12. **The page editor and Report this page:** each room saves and refuses by its rule; a 31st link, a non-`https` address, and an icon for an unknown site are refused; take-down hides the page and put-back restores it; a page report follows every rule of section 5.3, nobody reads another person's report, and purging either account deletes it.
13. **Make it yours:** a saved look changes the game page only through the eight `--pg-*` properties; an unreadable swap is not saved; each of the four fonts applies with no new font file; a new banner shows only after a staff yes; a game with no look wears Ruken's colours; nobody but the maker can open the editor.
14. **Playtests:** the state table of section 7 passes cell for cell with the switch on and off, with Leave; a playtester plays with the basis `playtest`, without a membership, and the play counts for nothing; the invite link, a new link, and an old link behave as written; an age-restricted game hides its badge and Ask from, and ignores an ask or a link by, anyone outside `visibleAges`: a 16+ game for an `under16` viewer, and an 18+ game for every non-adult and signed-out visitor; after `RUKEN_OPENS_AT` only a game not out yet can be playtested.
15. **`/api/v1`, the CLI, and the MCP:** the real `packages/ruken` CLI runs the whole maker journey of section 8.5 with V1's words; every V1 command still sends the same request and prints the same words (the golden test); every maker action has a parity row; `npx ruken mcp` does the same journey and has no tool for the three forbidden actions; the limits answer 429.
16. **Migrations, seed, and pins:** the four migrations apply; 2 to 4 roll back and reapply on CI Postgres; migration 1 holds only its enum statements; the schema matches the migrations; `Game_heldAnswers_check` and `GameHeldClip_ladder_check` refuse what they should; the 31 V1 migrations and every still-pinned file are byte-equal to V1; the seed runs twice the same and still refuses a real account.
17. **Architecture, layouts, access, edges, and budgets:** the layer, barrel, Prisma, root, origin, consent, fake, reserved-address, and no-`ui/index.ts` checks pass, the origin check from Unit A's own PR with the five older handlers tightened and `api/play/beat` its one named exemption; `pendingDeletion` is named in no new file; all four layouts on Chromium and macOS WebKit show no overlap or overflow, and every new card, sheet, and menu story also passes the catalogue at `360x540` and `844x320`; keyboard and gamepad reach every control, with the ring only for them; leaving mid-request, a slow or failed network, `360x640`, and WebKit are each covered; `/feed` stays under 150 KiB compressed; the words check passes; `docs/superpowers/features.md` matches the journeys.
18. **Reviews and gates:** every unit merges on Neon's independent code review, and every UI unit also on Opus's visual design review of the PR preview at real device sizes; no merge waits for the owner's Gate 5 sign-off (standing instruction, 2026-12-19 00:44 UTC). The owner still gives each explicit yes of Gates 3 and 4 before the step it covers (the GitHub App and each secret, the first production encode, the first-owner job, any hand-run production write, an npm publish), gives the words of Gate 6 or leaves the defaults, and walks the slice-end preview; what the owner changes then is a follow-up unit.

---

## 12. Plan: ordered PR-sized units

Fourteen units, each one branch and one PR with a playable preview link, written by **Astra**, reviewed independently by **Neon** against `REVIEW.md`, with UI units also reviewed at real device sizes against the mockups by **Opus**, and merged with a merge commit once those reviews pass and `gate` is green, with no wait for an owner sign-off on a screen (Gate 5). Units run in parallel only where the graph allows (owner, 2026-12-12 14:01 UTC). The graph is cut so that parallel units own different features: no two units open at once write the same `repository.ts` (the four that write the games repository, B, D, J, and K, run one after another). `GamePageScreen.svelte` and `/g/[slug]` are written by H (the playtest notes), then J (the colours and the editor's way in), then K (`Report this game`), in that order by the graph. The shared single files (`src/lib/words/en.ts`, `tests/architecture.test.ts`, `consent-routes.ts`, `root.ts`, `features.md`, and `src/features/accounts/repository.ts`, where F edits only `finishDeletion`, B only `takeGamesOff`, and E only adds `staffRolesOf`'s read) take one named section, entry, or function per unit, added only by that unit, so a parallel unit's rebase onto `main` only ever appends.

```mermaid
flowchart LR
  A[Unit A: Migrations, seed, pins, rules] --> B[Unit B: Games core]
  A --> F[Unit F: Profiles & the public page]
  B --> C[Unit C: GitHub, pull, file list, scan]
  B --> D[Unit D: Media, encoder, numbers]
  B --> H[Unit H: Playtests]
  F --> G[Unit G: Page editor screens]
  C --> E[Unit E: Checks & decision day]
  C --> I[Unit I: Studio & the questions]
  D --> I
  F --> I
  D --> J[Unit J: Make it yours]
  F --> J
  H --> J
  C --> L[Unit L: /api/v1 games, GitHub, agreement & CLI contract]
  D --> L
  E --> L
  E --> K[Unit K: Staff screens]
  F --> K
  J --> K
  E --> M[Unit M: Check, states & a live game's rooms]
  I --> M
  L --> N[Unit N: CLI growth & npx ruken mcp]
  G --> N
  H --> N
  J --> N
  M --> N
```

Widest moments: `B` beside `F`; then `C`, `D`, `H`, and `G` together; then `E`, `I`, and `J`; then `K`, `L`, and `M`; then `N`.

Why each added edge is there, so no unit starts with code missing upstream:

- `F --> I`: the three steps and `#q-maker` save through the page service, and `Change` opens the page's address room.
- `F --> J`: `PageColours.svelte` is Unit F's.
- `H --> J` and `J --> K`: all three write `GamePageScreen.svelte`, and J and K write the games repository.
- `E --> L`: L's contract journey needs a staff yes through `/jobs/review`.
- No `I --> L`: `agreement.ts` and the agreement rule of `sendForReview` are Unit B's (section 1.5), so `/api/v1/agreement` and `…/send` have everything they call once B, C, D, and E are merged.

| # | Unit | Waits on | Owns | Proves |
|---|---|---|---|---|
| **A** | Migrations, the seed, the pins, and the new rules | this spec; Gate 4 before merge | the four migrations and their rollbacks; `prisma/schema/{games,accounts,pages,reports}.prisma`; `src/lib/server/colours.json` with its licence and source files, copied from V1; `tests/v1-copies.test.ts` (`pages.prisma` leaves, the three colour files join); `scripts/seed-preview.ts` (rows only; rows a read path must hide wait for Units B and D, and files that need Units C and D are added by them); the no-`ui/index.ts` test and the origin test in `tests/architecture.test.ts`, with `api/play/beat` its one named exemption; the strict `Origin` check in the five older handlers (`api/accounts/country-waitlist`, `api/accounts/age-check/fake`, `api/accounts/age-check/start`, `api/accounts/parent-ask`, `api/play/load-failed`) and their tests; the `.pg.ts` migration, CHECK, rollback, and seed tests | 16; 17 (the two new rules) |
| **B** | Games core | A *(beside F)* | `src/features/games/{questions,fields,content,release,kinds,held,own-game,live-send,test-play,agreement,service}.ts`, `library/{kinds,languages,server-areas}.json` and `library/maker-agreement-v4.txt`, the games repository and barrels, with `pullLanded`, `pullRefused`, `applyDecision` (state changes and held answers), and `setPlaytestAsking`; `RESERVED_GAME_SLUGS` and the 3-to-40 address; `playsOn` and `contentMarks` written inside V1's CHECKs; being out on every player read: `releasedAt <= now` in `src/features/feed/repository.ts` and on `more` in `gamePage`, and `mayPlay`'s `not-out`; `week` on the game page counted over `member` and `free_game` only; `takeGamesOff` in `src/features/accounts/repository.ts` clearing `heldAnswers` and `heldBannerKey` and deleting `GameHeldPicture` and held `GameUpdate` rows on the live games it hands off; `seed-game-soon`; the browser endpoints `api/make/[game]/{answers,send,state}`; the words sections `questions` and `content`; `format.ts`'s `release()` fix | 1 and 2 (rules), 6 (rules), 8 (being out), 9 (held answers, leaving `live`, the purge), 10 (the week count) |
| **C** | GitHub, the pull, the file list, and the scan | B *(beside D, H, G)*; Gate 3 for the real app | `src/features/gamefiles/*`, `src/lib/files/safe-path.ts`, the GitHub settings in `root.ts`, `/make/github` and its callback, the `gamefiles` entry in `LAYERS` and the barrel list, the fake-only test, the seed's files | 3, 4 |
| **D** | Media, the encoder, and numbers | B *(beside C, H, G)*; Gate 3 for a production encode | `src/features/games/{clips,clip-length,pictures,updates,numbers,fake-encoder}.ts`; `src/lib/server/encoder.ts` (the port) and the production adapter's line in `root.ts`; `LadderRepository` in the games repository for `GameClip` and `GameHeldClip`; `api/make/[game]/{clips,pictures,updates}`; held media in `applyDecision`; `waiting: false` on the game page's `updates` read; `/jobs/encode-clips` (record, then stream) and its own line in `cloudflare/worker.ts`'s hourly list; the feed read's other-shape rule and `ClipPlayer`'s contained mode; the seed's clips, waiting update, and held clip | 5, 10 (figures), 9 (media) |
| **F** | Profiles and the public page | A *(beside B)*; Gate 5: Opus reviews the under-18 page, no owner wait | `src/features/profiles/*` (no editor screens), `MakerPageScreen`, `src/params/at.ts`, `/[handle=at]` with its tiles asking `state`, `releasedAt`, and `visibleAges`, `/out/[link]`, `api/pages/[handle]/report`, the `PageReport` delete in `finishDeletion` (`src/features/accounts/repository.ts`), `PageColours.svelte` and `--pg-title-weight`, the social icons' data files, the `profiles` entry in `LAYERS` and the barrel list, stories and journeys | 11, 12 (the report) |
| **G** | The page editor's screens | F *(beside C, D, H)*; Gate 5: Opus's design review, no owner wait | `/make/page/**`, `PageEditor`, `PageRoom`, `LinkRooms`, the reserved-words test, stories and journeys | 12 (the editor) |
| **H** | Playtests | B *(beside C, D, G)* | `src/features/playtest/*`, the `playtest` basis in `may-play.ts`, `opensAt` in `root.ts`, `/p/[token]`, `api/playtest/[slug]`, `/make/[game]/playtesters`, the notes on the game page (`GamePageScreen.svelte`, before J and K), the feed badge, the purge test, the `playtest` entry in `LAYERS` and the barrel list, stories and journeys | 14 |
| **E** | Checks and decision day | B, C *(beside I, J)*; Gate 4 for the first-owner job | `src/features/checks/*`, `staffRolesOf` in the accounts barrel, `/jobs/{review,first-owner,decision-day}` and its own line in the hourly list, the `checks` entry in `LAYERS` and the barrel list | 7 (all but the screens), 8 (rules) |
| **I** | Studio and the nine questions | B, C, D, F *(beside E, J)*; Gate 5: Opus's design review of the three steps and the undrawn groups, no owner wait | `src/features/studio/*` (the question screens, `StudioHome`, `YourGames`, `MakerDeal`; no repository), `/studio`, `/make`, `/make/new`, `/make/[game]/[question]`, `/make/[game]/agreement`, `src/params/question.ts`, `/legal/maker-agreement`, the menu bar's `+`, the `My games` row in Settings, the reserved-address test over `src/routes/make/`, the `studio` entry in `LAYERS` and the barrel list, stories and journeys | 1, 2, 3, and 5 (screens), 6 (the deal) |
| **J** | Make it yours | D, F, H *(beside E, I)* | `src/features/games/look.ts`, `ThemeEditor`, the `?edit=1` wiring and `PageColours` on `/g/[slug]` (`GamePageScreen.svelte`, after H), `api/make/[game]/look`, the banner (players are read `bannerKey`, never `heldBannerKey`) and its place in `applyDecision`, stories and journeys | 13 |
| **L** | `/api/v1` games, GitHub, and agreement, with the CLI contract | C, D, E *(beside K, M)* | `src/routes/api/v1/{games,github,agreement}/**`, `gameProblem` and `countUpload`, `tests/packages/v1-golden.json` and its test (recorded before any CLI edit), `tests/api/v1-cli.pg.ts`'s V1 journey, `tests/packages/ruken-pack.test.ts` | 15 (V1's commands) |
| **K** | The staff screens | E, F, J *(beside L, M)*; Gate 5: Opus's design review, no owner wait | `src/features/staff/*`, `/staff/**`, `api/staff/**`, `Report this game` on the game page's Good to know tile (`GamePageScreen.svelte`, after H and J), `GET` and `DELETE /api/games/[slug]/report` with their reads in `reports.ts` and the games repository, the `staff` entry in `LAYERS` and the barrel list, stories and journeys | 7 (screens), 12 (staff read) |
| **M** | Check, states, and a live game's rooms | E, I *(beside K, L)* | `CheckList`, `MachineReport`, `FixList`, `AcceptedScreen`, `GameHome`, `GamePageRoom`, `ClipsRoom`, `NumbersRoom`, `/make/[game]`, `/make/[game]/{check,report,play,page,page/post,clips,numbers}`, take off, put back, and throw away, stories and journeys | 6 (screens), 8, 9, 10 (screens) |
| **N** | The CLI's growth and `npx ruken mcp` | G, H, J, L, M; Gate 4 for an npm publish | the new `/api/v1` endpoints of section 8.2, the nine pinned files that change and their rows leaving `FROM_V1`, the new command, word, and parity files, `commands/mcp.js`, `tests/packages/ruken-parity.test.ts`, the full CLI and MCP journeys, the last `features.md` and `plan.md` sync | 15, 17 |

### Review focus

- **Neon (code, security, tests):**
  - **A:** migration 1 holds only enum statements; no migration touches a row; the wider uniques keep every V1 row; no V1 migration byte changes; the seed still refuses a real account; each of the five older handlers answers 403 without a matching `Origin`, and `api/play/beat` reads no cookie or session.
  - **B, D:** a held change never reaches a player before a yes; a position is taken in a transaction; a clip's length is read from the bytes, never from the browser; the encoder fake cannot be chosen in production; numbers and the game page's week count leave out `own_game`, `staff`, and `playtest`; no write breaks a V1 CHECK (the marks, `playsOn`, the address, either ladder); a game not out reaches no feed, search, `more`, or play; a game that leaves `live` keeps no held thing.
  - **C:** nothing in the callback's address is believed; the state's secret use is kept apart; no token, installation number, or key reaches a log; a path cannot leave `files/<publicId>/<pullId>/`; the scan's caps hold on a hostile archive.
  - **E, K:** every `/staff` address and job is a 404 to non-staff; decisions are locked and add-only; a held decision is read by nothing a maker sees; a reporter is never named.
  - **F, G:** `/out/` redirects only to a stored `https` address; the handle matcher cannot shadow a route; a page report never leaks and goes with either account; an under-18 page withholds what it should; a tile never shows a game the viewer's age may not see or one not out.
  - **H:** `play` and `feed` import nothing from `playtest`; a playtest play counts for nothing; the link gives a place on one game only.
  - **I, J, M:** `--pg-*` values come only from the pure functions; someone else's game is a 404, never a 403; every mutating endpoint checks `Origin`; the feed's budget holds.
  - **L, N:** the golden was recorded from the pinned CLI before any edit; only the nine named files leave the pin; the MCP has no tool for the three forbidden actions and prints no key or file contents.
- **Opus (against the approved mockups, Chromium and WebKit, four layouts; for a Gate 5 screen, against the nearest approved mockup and the library, where Opus's pass is the design gate and no owner sign-off is awaited):**
  - **F, G:** `profile.html#maker` (links and games tops), `#pmenu`, the report card; the editor's rooms against `QuestionScreen`.
  - **H:** `game.html#soon` and `#asked` with all four notes; `studio.html#testers`, `#invitepl`, `#stopq`.
  - **I:** `studio.html#home`, `#games`, `#gamesempty`, `#q-name` to `#q-when`, `#q-files`, `#agree`.
  - **J:** `game.html#custom` and `#edit` (colours, swap, font, banner, saved, held, didn't save, leave).
  - **K:** `staff.html#toreview`, `#review1`, `#reports`, `#report1`, the Slice 4 subset only.
  - **M:** `studio.html#check`, `#autocheck`, `#sentback`, `#golive`, `#live`, `#r-page`, `#r-post`, `#clips`, `#r-numbers`, `#takeoffp`, `#throwq`.

---

## 13. Verification matrix and feature map

| What | Where | How |
|---|---|---|
| Lint, types, words, tokens | every unit | `pnpm lint`, `pnpm check`, `git diff --check` |
| Pure rules with fakes: `questions.ts`, `fields.ts`, `content.ts`, `release.ts`, `clip-length.ts`, `files-check.ts`, `scan.ts`, `github-connect.ts` (the state), `seats.ts`, `acceptance.ts`, `send-back.ts`, `links.ts`, `social.ts`, `themes.ts`, `look.ts`, `playtest/look.ts`, `may-play.ts` | Bun | `bun test` (injected clock and seed, no network) |
| Layers, barrels, origin, consent, fakes, no `ui/index.ts`, V1 pins, the CLI golden and parity, the pack test, the feature map | Bun | `bun test` |
| Migrations forward, back, and forward; CHECKs; schema parity; the pull with its file list and scan; held changes; review, seats, and decision day; the playtest state table; page reports; numbers; the purge; the seed; the real CLI and MCP | Postgres | `pnpm test:pg` |
| New and changed blocks (`PageColours`, `ClipPlayer` contained, `QuestionScreen`, `FilesQuestion`, `ClipsQuestion`, `ContentQuestion`, `WhenQuestion`, `CheckList`, `FixList`, `ThemeEditor`, `MakerPageScreen`, `PlaytestNotes`, `PlaytestersRoom`, `ToCheck`, `CaseScreen`) | Storybook, Chromium and macOS WebKit | `pnpm stories`, whose catalogue (`tests/stories/catalogue.pw.ts`) has six sizes: every story at the four layouts `360x640`, `820x1180`, `844x390`, and `1440x900`, and a story whose title matches the catalogue's `modal` pattern also at `360x540` and `844x320`. Each unit adds its new card, sheet, and menu stories to that pattern in the PR that adds them (`ThemeEditor`, the report card and `#pmenu` on `MakerPageScreen`, the playtest invite and stop cards, the staff `Your call` card, and the take-off, throw-away, and leave-without-saving cards). Plus the gamepad suite. |
| The journeys below | Chromium (Linux) and WebKit (macOS), four layouts | `pnpm journeys`: the built app on `wrangler dev` (`localhost:4173`), local Postgres, the seeded local bucket, the fake GitHub and encoder; state waits within `WAIT_BUDGET_MS`; the four edge cases |
| Build and size | every unit | `pnpm build`; `/feed` first-load script under 150 KiB compressed |
| Preview and landscape tablets | every PR | the PR's preview link walked at real sizes on Chromium and macOS WebKit, with `1024x640`, `1080x660`, `1133x590`, and `1024x520` checked there in review as `REVIEW.md` says (browser bars showing, nothing overlapping). These four are review sizes on the preview, not catalogue sizes. |

### Journeys for `docs/superpowers/features.md`

Each line is added in the PR that adds its test (the feature-map test fails on a line with no test).

Under **Studio and adding a game (slice 4)**:
- A new maker sees the three steps and starts a game: `tests/journeys/studio-start.pw.ts` › `a new maker opens Studio from the plus button, sees the three steps, and starts a first game`
- The nine questions save one at a time and Finish later keeps them: `tests/journeys/studio-questions.pw.ts` › `a maker answers the nine questions with each rule refused in its own words and Finish later keeps every answer`
- The age is worked out from what is in the game: `tests/journeys/studio-questions.pw.ts` › `the content answers set the age mark and a refused answer blocks Next`
- GitHub connect, the copy, and its refusals: `tests/journeys/studio-files.pw.ts` › `a maker connects GitHub, picks a project, copies the game, and sees each refusal`
- Clips and pictures go up, are measured, and are counted: `tests/journeys/studio-clips.pw.ts` › `clips of 15 to 60 seconds and three pictures go up, a long clip is refused, and the fifth is the most`
- The maker deal, the check, and Send for a check: `tests/journeys/studio-send.pw.ts` › `a maker agrees to the deal, tries the game, reads the machine's report, and sends it for a check`
- A draft is thrown away: `tests/journeys/studio-send.pw.ts` › `a maker throws a draft away after its question`

Under **Checks, decision day, and staff (slice 4)**:
- Staff let a game in, and it goes live on decision day: `tests/journeys/staff-review.pw.ts` › `a staff member lets a waiting game in, the seat is taken, and decision day makes it live with the Accepted screen`
- Staff send a game back and the maker fixes it: `tests/journeys/staff-review.pw.ts` › `a staff member sends a game back with reasons and the maker fixes each part and sends it again`
- The staff case shows the file list and the scan's flags: `tests/journeys/staff-review.pw.ts` › `the staff case lists the files with sizes and flags a game that says it plays offline but names a website`
- Staff pages are missing for everyone else: `tests/journeys/staff-review.pw.ts` › `staff addresses answer 404 to members, makers, and signed-out visitors`
- Report a game reaches the staff queue and a game is taken down: `tests/journeys/staff-reports.pw.ts` › `a reported game shows in the staff reports with no reporter named and Take it down removes it for players`

Under **A live game (slice 4)**:
- Changes wait for a check while players see the old page: `tests/journeys/studio-live.pw.ts` › `a live game's new about text, clip, and update wait for a check and show after a staff yes`
- Take off, put back, and the off-Ruken page: `tests/journeys/studio-live.pw.ts` › `a maker takes a game off Ruken, players see it is off, and Put it back returns it`
- Numbers and the played-this-week switch: `tests/journeys/studio-numbers.pw.ts` › `Numbers shows people played by period and the switch shows the week's count on the game page`
- A game with a release day comes out at its moment: `tests/journeys/studio-live.pw.ts` › `a game let in with a future day shows Comes out and is playable once the day arrives`

Under **The maker page (slice 4)**:
- A maker's page shows games, links, and social icons in its colours: `tests/journeys/maker-page.pw.ts` › `a maker page shows the photo, game tiles, links, and social icons in its theme and counts a link tap`
- The page editor, one question at a time: `tests/journeys/page-editor.pw.ts` › `a maker changes the address, name, one line, photo, colours, and links one question at a time`
- Take the page down and put it back: `tests/journeys/page-editor.pw.ts` › `a maker takes the page down so others get the missing page and puts it back`
- Report this page: `tests/journeys/maker-page.pw.ts` › `a member reports a page, changes the report, and takes it back`

Under **Make it yours (slice 4)**:
- The maker's colours, title font, and banner: `tests/journeys/make-it-yours.pw.ts` › `a maker picks colours, swaps two, picks a title font, and players see the dressed game page`
- A new banner waits for a check: `tests/journeys/make-it-yours.pw.ts` › `a new banner shows Being checked and reaches players only after a staff yes`

Under **Playtests (slice 4)**:
- Ask to playtest, the maker's yes, and playing free: `tests/journeys/playtest.pw.ts` › `a player asks to playtest, the maker lets them play, and they play free as a playtester`
- The invite link, a new link, No, Stop, and Leave: `tests/journeys/playtest.pw.ts` › `the invite link makes a playtester, a new link ends the old one, and No, Stop, and Leave each show the right page`

The CLI and MCP journeys are `.pg.ts` and Bun tests (section 8.5), not new `features.md` lines, as Slice 3's CLI contract is. The feed's existing size lines (`tests/journeys/frame.pw.ts` › `the app's own script on first load is under 150 KB compressed` and `tests/journeys/site/feed-budget.pw.ts` › `the phone feed stays under 150 KiB and starts within 2.5 seconds on 4G`) keep their titles and must stay green in every unit.

---

## 14. Plan coverage

### 14.1 The roadmap's lines

The ten items under "Slice 4: Makers" (`plan.md` lines 113–122), in order, with the first split into its parts:

| Plan item | Section | Criterion |
|---|---|---|
| As V1: the new questions (about, genre, tags, languages, players, servers, good to know, 3 to 10 screenshots, up to 5 clips of each shape at 15 to 60 seconds, All Ages, 13+, 16+ or 18+) | 1.3, 1.4, 3 | 1, 2, 5 |
| As V1: a new maker's three steps | 1.2 | 1 |
| As V1: the page editor one question at a time with social icons and Wada themes | 5.2 | 12 |
| As V1: Sent back, Accepted and the acceptance rate | 1.6, 4.3 | 7, 8 |
| As V1: decision day with weekly seats | 4.4 | 7 |
| As V1: a live game's rooms and changes held for review | 1.7 | 9 |
| As V1: a maker's numbers and the played-this-week switch | 1.8 | 10 |
| As V1: test videos | 1.8, 3 | 5, 10 |
| As V1: the CLI and `npx ruken mcp` doing everything the browser does | 8.3, 8.4 | 15 |
| As V1: Report this page | 5.3 | 12 |
| Game page data V1's database lacks: the game's own colours (Make it yours) | 6, 9.1 (migration 2) | 13, 16 |
| Submission flow ported (new game, questions, check, agreement, take off, throw away, GitHub connect, and the maker page editor `/make/page` with links and take-down), restyled in glass | 1, 2.1, 5.2 | 1, 3, 6, 9, 12 |
| The "plays offline?" question, plus the file scan flagged to staff; file list with sizes stored | 1.3 (question 7), 2.3, 2.4, 9.1 (migration 3) | 4 |
| Staff review before a game goes live (ported), and Report a game | 4.1 to 4.3, 4.5 | 7 |
| `/api/v1` games, GitHub and agreement, with CLI contract tests | 8.1, 8.2, 8.5 | 15 |
| Maker page: links and game tiles | 5.1 | 11 |
| You page: My games for makers | 5.4, 1.1 | 1 |
| Make it yours: the maker's own colours, title font and banner on their game page | 6 | 13 |
| Playtests, as V1: Ask to playtest, the maker's Playtesters page with invite link, Let them play and Stop; playtesters play free until Ruken opens | 7 | 14 |

The kickoff's twelve points map onto the same sections: 1 → sections 1 to 4; 2 → 2.3, 2.4, 9.1; 3 and 9 (of the plan) → 6; 4 → 5; 5 → 5.4; 6 → 4; 7 → 8; 8 → 7; 9 → 9; 10 → 10; 11 → 11 to 13; 12 → 15.

### 14.2 Scope rulings: `plan.md` rows tagged slice 4 that lines 112–123 do not name

`plan.md` sections 3a, 4, 5, and 5a tag further rows "4" (line numbers at `25914df`). The roadmap's ten items are the slice; each further row is ruled in or out here so none is dropped silently. Rows ruled out are added to `plan.md` as a new queue row, "Slice 4b: Studios, versions, and the rest of Studio", by Unit N's `plan.md` sync (recommended default, section 15, decision 3).

| Row (`plan.md` line) | Ruling |
|---|---|
| Plays with: Gamepad always ticked (461) | **In** (question 7) |
| Edit the game page: about, what's new, release date, facts, genres and moods, colours, clips and pictures (456) | **In** (sections 1.7, 3, 6) |
| Playtest badge by the game name on the feed (365) | **In** (section 7) |
| Report this game on the game page (403) | **In** (section 4.5). Report from the feed's taste panel (371) waits for that panel in Slice 5. |
| More parts a check can send back (582) | **In** for `about`, `kind`, `facts`, `pictures`, `release`, `updates`, `page_look`; each extra and achievement waits for Slice 9 |
| Changes to a live game held for a check, for every part a maker can edit (581) | **In** for every part this slice lets a maker edit; extras and achievements wait for Slice 9 |
| Age worked out from answers (594) | **In** (section 1.4), without `Players can talk` and `Extras for sale` |
| CLI: `set` gains answers; the age from answers; `clips`, `pictures`; `page`, `links`, `colours`; `post`; `playtesters`; `numbers` (604, 605, 607, 608, 609, 613, 614) | **In** (section 8.3) |
| Studios, teams, roles, invites; an Owner's OK on a change; leaving a studio; their CLI commands (590, 591, 592, 610, 611, 612) | **Out → 4b.** `Game.makerUserId` and `MakerPage.userId` stay one account. |
| A deleted maker's live games handed to their studio when another Owner remains (95, Slice 3's first item: `Slice 4 will prefer the studio when another owner remains`) | **Out → 4b**, with studios. Until then every purged maker's live games go to Ruken, as Slice 3 built; Unit N's `plan.md` sync moves that sentence to the 4b row. |
| Game files from a `.zip`; `files ./game.zip` (583, 606) | **Out → 4b.** The `On my computer` choice is not shown. |
| Versions, the Uncensored version, `files --version`, `versions` (337, 462, 625) | **Out → 4b** |
| Where a play came from, for Numbers (587) | **Out → 4b**, with the funnel, devices, countries, per-clip counts, and the spreadsheet |
| The Studio inbox and its release-day line (338, 430) | **Out → 4b.** States are read on `Your games`. |
| AI helper keys, history and undo, notices (622, 623, 624) | **Out → 4b.** The CLI's existing computer key is the only key. |
| Engine guides, the short guide, the kit guide (324, 336) | **Out → 4b.** The drawn one-paragraph hints are built; `Short guide` links are not shown. |
| Why we check games; How it works (325) | **Out → Slice 6**, with the other long reads |
| The maker agreement in full (326) | **In as a page** with the six drawn points (Gate 6 for more) |
| A try mode with a "This is a try" bar; the try link (333) | **Out → 4b.** The maker's own `Play it` is in. |
| Two-step sign-in for an Owner (334) | **Out → Slice 8**, with the staff sign-in |
| Social icons and Wada themes; the page editor; the three steps; Report this page (439–442) | **In** (section 5) |
| The Member / Maker / Creator switch and the rest of the profile page (443) | **Out → Slice 7** |
| `Didn't get in` and `Ask us to look again` (drawn, `#notin`, `#sentback`) | **Out → Slice 8**, which owns appeals |

---

## 15. Recommended defaults and open owner decisions

None blocks the buildable work. Each has a recommended choice that is taken if the owner does not answer (2026-12-17 05:42 UTC), so no builder stops to ask. The items marked Gate 5 are built to the recommended choice and merge on Neon's and Opus's reviews without waiting for the owner (2026-12-19 00:44 UTC); Gates 3 and 4 still wait for each explicit yes.

1. **Addresses.** `map/studio.md` proposes `/studio/...`; the roadmap, the pinned CLI, and the GitHub App's callback use `/make/...`. Recommended: `/make/*` as V1, with `/studio` as the front door. Moving later is a redirect-only change.
2. **The first step without studios (Gate 5).** `#q-maker` asks for a studio's name. Recommended: until studios exist it shows the account's own name and `@handle` from sign-up, changeable through the page editor.
3. **The size of the slice.** Recommended: the roadmap's ten items, with section 14.2's out rows moved to a new queue row, "Slice 4b". The owner's other choice is to pull any of them into this slice as extra units after Unit N.
4. **Pictures and clips needed to send.** The roadmap says 3 to 10 screenshots; the mockup draws `None yet, up to 10` and `Add at least one` clip. Recommended: at least one clip of either shape and at least three pictures.
5. **The age table (Gate 6).** Section 1.4's floors are a first cut lined up with the IARC areas. Recommended: build it as written in one JSON file, so the owner's changes are data only.
6. **The maker agreement (Gate 6).** V1's version 3 names Stripe and a split V2 replaced. Recommended: version 4 is the six drawn points and nothing else; `/legal/maker-agreement` shows them; a V1 yes to version 3 is asked again. The full legal text is the owner's to give before Slice 6 opens `ruken.io`.
7. **Real-money gambling.** Recommended: refused, in the pattern drawn for sex shown in detail, with the words `We can't take games with real-money gambling. Pick another answer to go on.` until the owner gives others.
8. **The scan never blocks a send.** The mockup draws `Fix 1 thing first`. Recommended: a finding is shown with `Add it` and the maker may still send, because a static scan also reads comments and licence text; staff see the flag. The owner's other choice is to block on `unlisted_host`.
9. **The other shape.** The mockup says `We make the other shape for you`. Recommended: no encoder change; the feed shows a clip of the wrong shape whole over its own blurred poster. Making a true second shape in the container is a later, billed change.
10. **Decision day's first day.** Recommended: V1's schedule unchanged (first day `2026-11-20`, so the seats step up on the first Friday on or after 2027-02-20). No real maker reaches production before Slice 6.
11. **An under-18 account's page (Gate 5).** Slice 7 makes under-18 pages friends only. Recommended until then: name, `@handle`, and game tiles only.
12. **Taking a page down.** V1 deleted the page; in V2 the handle is the account's name. Recommended: `listed: false` with `Put it back`, and the games stay up.
13. **The title fonts.** `Old Book`, `Plain`, and `Bold` name no font file. Recommended: the system serif stack, `--font-text`, and `--font-text` at 800, so no font is added and the feed's budget is untouched.
14. **Playtesting a game that is already out.** V1 allowed it only before Ruken opened; the mockup draws playtests on a game not out yet. Recommended: both, as section 7 says, with `RUKEN_OPENS_AT` unset until the owner sets the public launch (Slice 12).
15. **Staff sign-in before the portal (Gate 5).** Recommended: a member account with a `StaffAssignment`, the Slice 4 subset of `staff.html`, and V1's `/jobs/review` kept as a second way in. The separate staff session with an authenticator app is Slice 8.
16. **Privacy page words.** GitHub (which projects Ruken may read), page reports, and playtest rows are new things Ruken keeps. Recommended: one line each on the current `/privacy` page with its `Last updated` date, approved by the owner before production takes its first real maker.
17. **Publishing the CLI.** Recommended: `packages/ruken` is not published to npm in this slice; Slice 6 ("the CLI works again") publishes it with the owner's yes (Gate 4).
