# Slice 5: Actions and social — design and plan

Roadmap "Slice 5: Actions, Followed, sends, Your turn" in `docs/superpowers/plan.md` at `main` `fc5d672` (section 1, lines 124–133: the heading and its nine checklist items) and its queue row (line 219, "Slice 5: Actions, Followed, sends, Your turn, wishlist, reviews, talks", lane 3, waits on slice 4 merged). This one document is the brief: outcome, governance gates, boundaries, contracts, database migrations, preview policy, architecture, security invariants, acceptance criteria, ordered PR units, verification matrix, plan coverage with scope rulings (section 14), and the recommended defaults and open owner decisions (section 15).

References for every screen here: **Instagram Reels** (the action rail, the tabs, the share sheet, a clip sent by a friend), **Steam and Xbox Game Pass** (the game page's reviews with star bars, the talks, Wishlist on a game not out yet, the library with hours), and **Linktree** (Follow on a maker's page). Pictures of record (all approved): `docs/mockups/player/feed-a-reels.html` (the rail, `#taste`, `#share`, `#friends`, `#ways`, `#followed`, `#yourturn`, `#soon`, the report card), `game.html` (Follow and the bell, `#soon`, `#write`, `#reviews`, `#talks`, `#thread`, `#newtalk`, `#report`), `play.html` (the Play card's Reviews and Write cards), `profile.html` (`Only you see this`, `#glibp`, `#ownedp`, `#feedp`), and `studio.html` (`#r-reviews`, `#r-talks`, `#invitepl`), read with their map pages `docs/superpowers/map/{feed,game,play,profile,studio,components}.md`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec, then V1. "As V1" in the roadmap means V1's approved specs as well as V1's code: at the pinned V1 commit, marks, taste, maker follows, sends, Your turn, and the wishlist were built, while following a game, player reviews, the library, and command ids were designed but not built, and talks are V2's own. A screen or state that no approved mockup draws is listed in section 15, built from library blocks against the nearest approved mockup, and merged on Neon's code review and Opus's visual design review: the owner's standing instruction of 2026-12-19 00:44 UTC lifts the wait for a Gate 5 sign-off, and leaves every credential, spend, production-data, deploy, and irreversible gate in place.

## Outcome

A signed-in player can act on what they see, follow makers and games, send a game to a friend, keep a wishlist, and say what they think of a game; a signed-out visitor is asked to sign in at the tap and loses nothing:

- **Commands with ids:** every save in this slice carries an id made on the device at the tap and kept through `Try again`. The server saves it once, answers a repeat with the first answer, and refuses the same id used for something else. A tap made with no connection waits and goes through once the connection is back.
- **On a clip:** Like, Save, Repost, Share, and `More or less like this` work for a signed-in player, each going on only at the server's yes and going back with `That didn't save` when it fails. The taste card holds Less and More for the game, the maker, the kind, and the mood, with `Report this game`.
- **Follow:** Follow on a clip's maker credit, on the game page, and on the maker's page; the bell beside it on the game page follows the game. The **Followed** tab shows clips from the makers a player follows, with its empty, end, and signed-out states.
- **Friends and sends:** two people who follow each other are friends. Share sends a game to one friend, several, or all, with Undo; the friend finds it in **Your turn**, where Remove leaves only at the server's yes and Undo puts it back. A dot on the tab says something new is there.
- **Tabs:** Fresh, Followed, and Your turn swipe sideways with a finger, a trackpad, the shoulder buttons, and the keyboard, and the three items of the top bar are the same size at every layout.
- **Wishlist:** a live game whose day has not come shows `Wishlist` in place of `Play` on the feed and on its game page, and its day shows on the game page only. Nobody plays it but its maker, staff, and playtesters, exactly as Slice 4 left it.
- **The You page:** `/me` with Keep playing, the Game library (Played with hours, Wishlist, Playtests), What you own, Saved, Liked, Reposts, Sent, and Your feed at `/me/feed` (what the feed learned, the learning switch, and `Start my feed fresh`).
- **Reviews:** a player who has played a game for 15 minutes writes one (stars, and if they like, `Would you tell a friend?` and words), changes it, or deletes it. The Play card shows a glance; the game page shows the score with star bars, the list with four sorts, and Helpful votes.
- **Talks:** a game's talks with replies one step deep, likes, change, and delete; the maker can answer a review, pin a talk, and close it.
- **Report:** on every review, maker's answer, talk, and reply, and from the feed's taste card on a game. Staff see them in Slice 4's reports list with no reporter named, and leave a post up or take it down.

Not here: the inbox, the bell in the menu bar, and every notice (a follower, an answer, a wishlisted game coming out, `Tell my followers`, a talk shared to friends); the profile page for members, followers and following lists, friends' activity, block, mute, restrict, and `Hide everything from <name>` (Slice 7); the staff portal, appeals, strikes, the automatic check of words and pictures, and `Add a picture` on a talk (Slice 8); the store and what a player owns beyond its empty page (Slice 9); a game's versions and the `On 1.4` line of a review (Slice 4b); `Get help from <maker>`; texts or mail to wishlisters (Slice 12). Section 14.2 rules on every `plan.md` row tagged slice 5 that lines 124–133 do not name. A control drawn for a later slice is left out and never reaches a missing page.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-19 00:44 UTC** (`owner-rules.md` line 384 at `fc5d672`, the standing instruction), in full:

  > "Lets not stop for my approval until the website is back up (we're back where we left off pre-project restart)" Finish Slice 3 and proceed through Slices 4–6 without waiting for routine owner approvals or Gate 5 screen sign-off. Keep independent Neon code reviews and Opus design reviews. Existing safety and approval requirements still apply to credentials, live accounts, spend, production data, production deploys and irreversible actions.

  - **What it changes here:** no unit waits for the owner to look at a screen or to approve a merge, and the roadmap's one open pick ("what a review holds and who may write one") is settled by the recommended defaults of section 15, decision 1. Every unit merges on Neon's independent code review, and every UI unit also on Opus's visual design review at real device sizes (Gate 5).
  - **What it leaves alone:** credentials and secrets, live vendor accounts, spend, production data, production deploys, and irreversible actions. Gates 3 and 4 keep every explicit yes they had.
- **2026-12-18 18:14 UTC:** automatic `workers.dev` deploys after green `main` CI are allowed without asking per PR, and `ruken.io` stays on `ruken-offline` until Slice 6.
- **2026-12-17 05:42 UTC:** when the owner does not answer a question, the recommended choice is taken; explicit owner approval still applies to production data writes and deletes, production secrets, external spend, and irreversible actions.
- `AGENTS.md` adds: ask before adding dependencies, changing workflows or protections, spending money, or changing accounts.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | All twelve units' code and tests: three additive Prisma migrations with rollback rehearsed on local Postgres and the Neon `preview` branch; the `actions`, `sends`, `reviews`, `talks`, and `you` features; the feed's Followed and Your turn tabs; stories; Chromium and macOS WebKit journeys | Reversible. Proceed unit by unit without routine confirmation. |
| **Gate 1: dependency** | None is needed. The QR code, the share sheet, the stars, and every card are library blocks already in `src/lib/ui/`; the id is `crypto.randomUUID()`; the fingerprint is Web Crypto's SHA-256. | A unit that finds it needs a package stops and asks, naming the exact version. |
| **Gate 2: workflows and the Cloudflare account** | One more address on the existing hourly cron is a code change only (`cloudflare/worker.ts`); `wrangler.jsonc` keeps its two triggers. No workflow file, Worker, bucket, or route is added. | No yes needed unless a unit finds otherwise; then it stops and asks. |
| **Gate 3: vendor accounts, secrets, and spend** | The send limits come from the private Worker's `sendLimits` over the existing `PRIVATE` binding, with public stand-ins when it is not bound. No secret is added and nothing is billed. | `$0`. Local, CI, and previews use the stand-ins. Changing the private numbers is the owner's, outside this repo. |
| **Gate 4: production database and deploys** | A green merge to `main` deploys `ruken` and runs `prisma migrate deploy` against production Neon, so merging Unit A applies the three migrations. They only create tables and one enum type. Rolling one back after real rows exist deletes those rows. Publishing `packages/ruken` to npm. | The standing allowance of 2026-12-18 covers the `workers.dev` deploys. A rollback on production after real reviews or talks exist, any hand-run production write, and an npm publish each need the owner's explicit yes. |
| **Gate 5: screens no approved mockup draws** | `/me` as the private part of `profile.html` without the public profile around it; the Sent list; the Play card's glance with no version line; a talk a player may not join yet; a post Ruken took down, as its author sees it; the staff case for a review, an answer, a talk, and a reply; the Studio rooms' friends list for a playtest; the smaller items in section 15 | Built on a branch from library blocks against the nearest approved mockup. Each unit merges on Neon's code review and Opus's visual design review at real device sizes on the PR preview, with no wait for the owner. |
| **Gate 6: the owner's words** | The word beside each star count, the line under a score, the line an author reads on a post Ruken took down, and the `/privacy` lines for what this slice keeps | Recommended defaults in section 15 are built; the owner's words replace them when given. No real player reaches production before Slice 6. |
| **Unchanged** | `ruken.io` stays on `ruken-offline` until Slice 6; V1's 31 migrations, Slice 4's four, and every `FROM_V1` file stay byte-equal | Out of scope. |

## Facts read for this spec (2026-12-19 UTC, read only)

- **This repo at `fc5d672`** (`main`, PR 137 merged: Slice 4 Unit M, `Check, states, and a live game's rooms`). Slice 4's Units A to M are on `main`, so `src/features/studio/GameHome.svelte` (a live game's home and its room tiles) exists and is read here from code. Unit N (`CLI growth & npx ruken mcp`) is PR 138, open at `abf8bde`; what it owns is read from that branch and said to be so, and no unit of this slice starts before it is merged. `plan.md` and `owner-rules.md` are the same at `fc5d672` as at `2aed953`, so every line number cited here holds.
  - `prisma/migrations/`: 31 V1 migrations, `20261217063000_clip_ladders`, three `20261218…_slice3_*`, and Slice 4's four, the last being `20261219090300_slice4_page_reports`. Rollback SQL sits in `tests/scripts/rollback/` and is run by `tests/scripts/slice4-migrations.pg.ts`.
  - `tests/v1-copies.test.ts` pins the 31 V1 migrations and the schema files `base`, `feed`, `launch`, `make`, `moderation`, `money`, `play`, `playtest`, `sends` (not `pages`, `games`, `accounts`, `reports`), with the CLI's still-pinned files, `src/lib/clock.ts`, `src/lib/random.ts`, and `src/features/feed/{ranker,public-ranker}.ts`.
  - Tables V1 left that this slice writes without changing them: `GameMark` (`like | save | repost`, one per person, game, and kind) and `FeedTaste` (`more | less` of a `mood | genre | maker | game`), `GoodPickAsked`, `ParentAsk` (`feed.prisma`); `GameSend` (`fromId`, `toId`, `gameId`, `sentAt`, `seenAt`, one per sender, friend, and game, CHECK `GameSend_not_self`) (`sends.prisma`); `Wishlist` (`launch.prisma`); `MakerFollow` (CHECK `MakerFollow_not_self`) (`pages.prisma`); `PlayPass`, `PlaySession`, `PlayBeat` (`play.prisma`, append-only by trigger). `User` (`accounts.prisma`, unpinned) has `feedPersonal`, `feedResetAt`, and `status` (`active | pending_deletion | deleted`).
  - `ReportReason` (`moderation.prisma`, pinned) has nine values, none for private information. `GameReport` and `PageReport` are one row per reporter and thing, with a note of at most 500 characters.
  - `tests/scripts/seed.test.ts` names the 14 append-only tables the seed may never update or delete: `membershipPayment`, `membershipStart`, `gamePull`, `playPass`, `playSession`, `playBeat`, `gameReview`, `makerAgreement`, `wishlistMail`, `journalEntry`, `gameReviewPart`, `textSent`, `decisionDay`, `decisionOutcome`. The seed writes no play, mark, follow, send, or wishlist row today.
  - `src/lib/machines/command.ts`: the Command machine (`idle | askSignIn | sending | failed | done | undoing | undoFailed`) makes the id once per tap with `crypto.randomUUID()` and keeps it through `Try again`. No server code reads an id yet.
  - `src/features/feed/`: `tabs.ts` has the three tabs and their addresses with `stepOfSwipe`, `stepOfWheel`, and the shoulder buttons; `FeedScreen.svelte` already swipes between tabs, but a tab other than Fresh draws only its signed-out end card, a signed-in tap on Like, Save, Repost, Follow, or More does nothing, and `ShareCard` is drawn with `signedIn={false}`. `service.ts` already takes optional `followedAmong`, `followedMakerIds`, `marksOf`, `friendLikesOf`, and `markCounts`, and has `followedPage`; `feed.ts` wires none of them. `repository.ts`'s `liveGames()` lists a game only when `state = 'live'`, it has a `livePullId` (the join to `GamePull`), `ageRating IS NOT NULL`, `oneLine IS NOT NULL`, and `releasedAt` is null or past. `service.ts`'s `offered` then keeps a game only when the feed's `canList(rating, ageBand)` (`src/features/feed/list-age.ts`) allows it and it has an encoded clip: `canList` refuses `age_18` for every age band, adults included, and `age_16` for `under16`. The game page's `visibleAges` (`src/features/games/page.ts`) is the wider rule, which shows an adult an 18+ page. `FeedScreen.svelte`'s `Enter` shortcut focuses the clip's button and calls `press("play")`, and its keys answer on Fresh only. `src/routes/feed/followed` and `your-turn` are stubs: a `+page.svelte` each and no `load`; `src/routes/feed/+layout.svelte` draws `FeedScreen` for all three.
  - `You` goes to `/settings` in three places: `press("you")` in `FeedScreen.svelte`, `destination` in `src/features/feed/share.ts`, and `src/features/shell/Frame.svelte` (the `goto`, the two `next=/settings` addresses, and which item is lit). `/me` answers `303` to `/settings`; `/me/link` is a page of its own.
  - `src/lib/ui/Tabs.svelte` lays its items out as equal columns, but its glass form (the feed's top bar) sizes each column to its own words.
  - `src/features/play/time.ts`: `countedMs` adds up attentive beats with a gap of at most 45 seconds; a beat comes every 30 seconds. `src/features/play/may-play.ts` refuses a game not out to everyone but its maker, staff, and playtesters.
  - `tests/architecture.test.ts`: `LAYERS` runs `src/lib/{machines,pad,words,ui,files,server}`, then `src/features/{shell,accounts,membership,games,play,feed,gamefiles,checks,profiles,playtest,studio,staff,pages}`, then `src/routes`; eleven barrels are checked; Prisma only in a feature's `repository.ts`; bindings only in `src/lib/server/root.ts`; `pendingDeletion` only in `src/hooks.server.ts`, `src/app.d.ts`, and `src/routes/settings/+page.server.ts`; the feed's browser barrel may not reach `profiles`, `checks`, `studio`, `staff`, or `src/lib/words/{maker,staff}/`; every mutating handler under `src/routes/api/` (but `api/play/beat`, `api/v1`, `api/auth`, `api/test-sink`) starts with the strict `Origin` check, and a named list of paths must answer it with `no-store`. Its one helper, `imports()`, matches a static import, a re-export, and an `import()` alike, and every graph walk uses it: the walk from each browser barrel that forbids server code, a `repository.ts`, and Prisma, and the feed's extra bans, all follow lazy imports too.
  - `src/params/` holds `at.ts` and `question.ts`, each a bare `match` that imports nothing (Kit loads every matcher on `/feed`), and `src/params/index.ts` registers them with `defineParams`. A matcher that is not registered there does not exist for the router.
  - `src/features/shell/consent-routes.ts` names each `show` page by its route id. Every Studio room under `/make/[game]/` is listed one by one and there is no rule for that family; `/me` and `/me/link` are named; `/feed/followed` and `/feed/your-turn` are already there. `tests/features/shell/consent-routes.test.ts` works out the class every existing route must have from its address (`show` unless it is a machine or a deferred address), so a new page with no entry fails it. The same file allows `localStorage`, `sessionStorage`, `indexedDB`, and `caches` in `src/features/shell/analytics.ts` only.
  - `src/lib/server/root.ts`: `privateFeed()` gives `page`, `notes`, and `health` from `PRIVATE`; nothing reads `sendLimits`. `src/lib/server/rate-limit.ts` counts fixed windows of at most 24 hours under keys that start `api:`; `hit(key, rule)` counts one request a call, in one statement.
  - `src/features/accounts/repository.ts`: `finishDeletion` already deletes a purged account's wishlist, reports, taste, marks, follows (both sides), sends (both sides), and page, each table by name. `beginDeletion` and `cancelDeletion` change `User.status` and a session, and touch no other feature's row.
  - `src/features/playtest/`: `PlaytestVia` has `invite`, but no code writes it. `MakerAction` is `asking`, a `link`, or a decision on an ask, and the store's `change` takes `ask | leave | withdraw | link`. No function lists one player's playtests; `playtestBadgesForViewer` answers for a list of games. The seed writes one `asked` row and one `link` row, and no invite.
  - `src/features/games/repository.ts` counts Studio's `New wishlists` as every `Wishlist` row of the game in the window, the maker's own included.
  - `tests/scripts/seed.pg.ts` lists the tables the seed writes in `TABLES`, runs the seed twice against their snapshot, and asserts that every seeded member's page is `listed: false`.
  - Unit N's `tests/packages/ruken-parity.test.ts` (PR 138, not on `main`) reads every `+page.server.ts` and `+server.ts` under `src/routes/make` and `src/routes/api/make`, names each exported method and form action `route#NAME`, and fails on one that no row of `packages/ruken/parity/*.json` and no entry of `not-carried.json` names. It also asserts that every row is `"built": true` and names a command the CLI has, and that the MCP's tools are exactly the rows' `mcp` names. `/api/v1` names a game `[game]`, on `main` and on that branch.
  - `cloudflare/worker.ts`: `"17 9 * * *"` runs `/jobs/purge-accounts`; `"0 * * * *"` runs `/jobs/encode-clips` and `/jobs/decision-day`.
  - Both size tests assert `/feed`'s first-load script is under `150 * 1024` = 153,600 bytes compressed (`tests/journeys/frame.pw.ts`, `tests/journeys/site/feed-budget.pw.ts`). With Unit M in, `/feed`'s first load measures 149,857 bytes of static gzip JS at `fc5d672`, which leaves 3,743 bytes.
- **V1 at `RukenApp/RukenAppV1@fc1b05c37a8d881c2c0ed75fd501446e98122d1b`** (the commit `AGENTS.md` pins):
  - Code: `src/features/feed/{marks,taste,pressed}.ts`; `src/features/pages/follows.ts`; `src/features/sends/{service,who,limits,friend}.ts`; `src/features/launch/{wishlist,switch,now}.ts`; the routes `api/feed/{marks,taste,good-pick}`, `your-turn/{send,seen,remove}`, `g/[game]/wishlist`, `[handle]/follow`, `/me`, `/me/saved`, `/me/reposts`, `/settings/feed`, `/followed`, `/your-turn`.
  - Rules carried: a maker may mark their own game; a friend is two follows, one each way; a send answers `sent`, or refuses a stranger, with stand-in limits of 60 an hour and 300 a day; the sender is never told whether a send was seen or removed; a game the friend's age may not see is left out of their list; taste only keeps rows, and how they move the order is the private ranker's; a person under 18 learns only after a parent's yes.
  - V1 had no command id, no follow of a game, no player review, no talk, and no library page. Its wishlist was open for every game until one launch moment; V2's is per game.
  - Specs: apps and player features (2026-11-14: reviews from members who played 15 minutes, the library, follow a maker or a game), wishlist before launch (2026-11-14), learned feed (2026-11-22), maker credit and follow (2026-11-27), games sent to you (2026-11-27).
- **V1 → V2 deltas this slice takes from `owner-rules.md`, `plan.md`, and the approved mockups:**
  1. Every save carries an id made on the device (fresh-start spec, section 11); V1 relied on each write being safe to repeat.
  2. Stars from 1 to 5 replace V1's thumbs (the owner's 00:12 UTC card, `plan.md` line 644), and a review shows its writer's name; the 15-minute rule stays (owner, 2026-12-05 17:20 UTC).
  3. A player can change a review at any time and delete it at once with no Undo; a maker can answer or report a review and can never hide or delete one (2026-12-05 17:38 UTC, 2026-12-06 01:30 UTC).
  4. No private messages: people talk only in public talks and replies; a maker can pin a talk and close it, and removing anything goes through a report (2026-12-05 17:37 and 17:38 UTC). This replaces the earlier "hide" of `plan.md` rows 457, 586, and 616.
  5. Your turn holds only games friends sent (2026-12-05 17:22 and 17:34 UTC); V1's playtest notices there are not carried.
  6. Wishlist is per game, by `releasedAt`, and an invited playtester can also wishlist (2026-12-12 07:06 UTC).
  7. The library is private: Played, Wishlist, Playtests (2026-12-11 03:40 UTC).
  8. Remove from Your turn is confirmed by the server and can be undone; V1 deleted the row.

## Boundaries

- **Dependencies.** None added (Gate 1).
- **Spend.** `$0` everywhere (Gate 3).
- **Bindings.** `src/lib/server/root.ts` stays the only file that reads the platform. It gains one accessor, `sendLimits()`, over the existing `PRIVATE` binding. It still imports no feature.
- **Data.** Three additive migrations (section 9): eleven new tables and one new enum type. No column, check, index, or value of an existing table changes. Zero edits to V1's 31 migrations, Slice 3's, or Slice 4's, and zero edits to a `FROM_V1` file: every new model lives in a new schema file, and its relations are declared in `accounts.prisma` and `games.prisma`, which are already unpinned.
- **Units M and N.** Nothing here duplicates what they own. Unit M is merged. A unit that adds to a file of Unit N's (the CLI, the parity files and their test, the playtest feature's files) waits for PR 138 and reads the file at the merged `main`.
- **Privacy.** A reporter is never named to a maker, an author, or a staff list. A sender is never told whether a send was seen or removed. A friend's age is never revealed by a send. No free text a person wrote is kept in a command's receipt, a log, or an error report.
- **Words.** No raw English under `src/` outside `src/lib/words/`. CLI words stay in `packages/ruken/words/`.
- **The feed's budget.** `/feed`'s first-load script stays strictly under 153,600 bytes compressed. Every card this slice adds to the feed opens from a tap and is loaded then (section 10).

---

## 1. Commands with ids

The fresh-start spec (section 11): "Like, Save, Repost, Follow, Send and Remove are commands with an id made on the device. They are queued while offline and sent once back, and the server ignores a repeat of the same id." This slice builds the server half and uses it for every save it adds.

### 1.1 The request

Every mutating handler this slice adds under `src/routes/api/` (section 10 lists them) is a command and reads the same things in the same order. Each step answers before the next runs, and nothing reaches Postgres before step 7:

1. **Origin.** The first statement is `if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });`.
2. **Who.** `locals.viewer` or `401`. An account in its 14-day wait has no viewer, so it is `401` like a signed-out visitor, and no file of this slice names `pendingDeletion`.
3. **The address.** A `[slug]`, `[handle]`, or id in the address is checked for its shape (`slugProblem`, the handle rule, the id matcher of section 10) or `404`.
4. **The body.** For a command with fields, `content-type` must be `application/json` or `415`; a body over 8,192 bytes is `413`; one that does not parse to the command's fields is `400`. A command with no fields skips this step (below).
5. **The id.** The `Idempotency-Key` header must be a lower-case UUID (`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`) or `400`. Two addresses take none (below).
6. **A repeat.** The caller's receipt for that id is read. Found with the same fingerprint, its stored answer is returned as `200`, and nothing is counted or written. Found with another fingerprint, the answer is `409`.
7. **Limits, then the save.** The command's rate limit is counted (`429` with `retry-after`), then one transaction writes the receipt and the effect together (section 1.2).

Every answer, of every status, carries `cache-control: no-store`. An accepted command answers `200` with a small JSON object; a refusal has an empty body.

**Commands with no body.** Three kinds of request carry no fields, and each says so the same way:

- **Every `DELETE`** of this slice names what it deletes in its address alone: the path, and never a JSON body. Step 4 is skipped: no `content-type` is asked for, and nothing sent as a body is read. It is still a command: it carries an `Idempotency-Key`, and it leaves a receipt whose fingerprint is its kind and the address's resolved ids.
- **`POST /api/commands/[id]/undo`** takes no body and no `Idempotency-Key` of its own: the `[id]` in its address is the id of the command it undoes, checked by the handler against the same UUID shape (`404` otherwise). It writes no second receipt and is made once by `undoneAt` (section 1.2).
- **`POST /api/your-turn/seen`** takes no body and no `Idempotency-Key`: it stamps `seenAt` where it is null, a repeat changes nothing, and it leaves no receipt.

All three keep steps 1 to 3 and the limit of step 7. `send` in the browser adds `content-type` only with a body, and the key wherever one is taken.

Status rules, used the same way by every handler of this slice:

| Status | When |
|---|---|
| `401` | Nobody is signed in. |
| `403` | A foreign or missing `Origin`; or the caller can see the thing but may not do this to it: their own game, page, or post where the rule forbids it, a review before 15 minutes, a send to someone who is not a friend. |
| `404` | The thing does not exist for this caller: an unknown or malformed address, a game that is not live or that their age may not see, a post Ruken took down, a Your turn game nobody sent them, another maker's game under `api/make/`, a staff address for anyone who is not staff. A caller never learns from `404` versus `403` that a hidden thing exists. |
| `409` | The id was used for a different command; or the state forbids it: a closed talk, Wishlist on a game that is out, taste while the feed is not learning. |
| `429` | A limit, with `retry-after` in seconds. |

### 1.2 The receipt

`CommandReceipt` (section 9) is one row per caller and id: `(userId, id)` is its key, so one person's id can never meet, read, or replay another's, and a signed-out request never has one.

- **The fingerprint** is the SHA-256, in hex, of the command's kind and its canonical fields (the kind, the address's ids after they are resolved, and the body's fields in a fixed order). Free text is part of the hash and is never stored beside it.
- **One transaction.** `receipted` in the actions repository opens the transaction, inserts the receipt with `ON CONFLICT DO NOTHING`, and reads back whether it inserted. If it did not, another request with the same id got there first: the insert has waited for that one to finish, so its answer is read and returned (or `409` on another fingerprint). If it did, the effect runs in the same transaction and its answer is written to the receipt before the commit. An effect that throws rolls the receipt back with it, so a retry runs again.
- **Only a yes is kept.** A refusal writes nothing and is worked out again on a retry.
- **The answer** kept in `result` holds ids, counts, and on-or-off only: never a name, a handle, or words a person wrote.
- **Undo.** Three commands keep what they need to be undone in `undo`, written by the server and never taken from the browser: a send (the ids of the rows it made), Remove from Your turn (what was there before), and `Start my feed fresh` (the chips it deleted and the earlier `feedResetAt`). `POST /api/commands/[id]/undo` (no body, no key of its own: section 1.1) puts it back in one transaction and sets `undoneAt`; a second call answers the same `200`; an id with no `undo`, another person's id, or a receipt already swept is `404`. Every other Undo the mockups draw (unfollow, take off the wishlist, take a repost off, stop a game's updates) is the opposite command with a new id.
- **Sweep.** `POST /jobs/sweep-commands`, on the hourly cron, deletes receipts older than 24 hours in batches. A retry later than that is a new command; every effect here is also safe to repeat on its own (a unique row, or a set to a value), except starting a talk or a reply, where a repeat a day later would post twice and a person would see it.

### 1.3 The browser

- `startCommand` (`src/lib/machines/command.ts`) keeps its rules: the id is made at the tap and kept through `Try again`, the control moves to `done` only at the server's yes, and an answer that does not come inside the wait budget is `failed`. It gains one state, `queued`: a tap made offline waits there, and its wait budget starts only when the request leaves.
- `src/lib/machines/command-queue.ts` (new) holds those taps while `navigator.onLine` is false, in memory, in order, and sends them when the `online` event fires, each with the id it was given at the tap. The queue belongs to the open page. It is not written to the device in this slice (section 15, decision 6): the test that lets only analytics touch device storage stays as it is.
- One helper, `send` in `src/features/actions/actions.browser.ts`, makes the request: the method, the JSON body when the command has fields, and the `Idempotency-Key` header where one is taken (section 1.1). It is the only place under `src/` that names that header on the browser's side.
- A signed-out tap opens `SignInAskCard` (the machine's `askSignIn`), as today; the tap is remembered and finished after sign-in the way Slice 2's `rememberPress` already does for Play.

---

## 2. On a clip: Like, Save, Repost, Share, More or less like this

### 2.1 Like, Save, Repost

- `PUT /api/games/[slug]/marks/[kind]` with `{ "on": boolean }`, where `[kind]` is `like`, `save`, or `repost`. It answers `{ on, count }`. The game must be live and of an age in `visibleAges(viewer)`, or `404`. A game not out yet can be marked. A maker may mark their own game (V1).
- The rail (`ActionRail`) shows each mark on or off and the counts the feed already carries (`FeedClip.marks`). A tap goes through the Command machine: the picture turns at the yes, and on a failure it goes back with the toast `That didn't save` and `Try again`.
- A clip a friend liked shows up to three of their faces (V1's `friendsWhoLiked`). A repost is a mark only: it is listed on the reposter's You page and is shown to nobody else until Slice 7.
- The game page's `Repost` switch (section 3.2) is the same command.

### 2.2 More or less like this

- `More` on the rail opens the taste card (`feed-a-reels.html#taste`): four rows, `This game`, `The maker`, the kind (the game's first genre), and the mood (its first mood), each with `Less` and `More`; then `Report this game`; on Your turn also `Remove from Your turn` (section 4.4).
- The card and its data load at the tap: `GET /api/games/[slug]/taste` answers each row's label and what the player picked before.
- `PUT /api/taste` with `{ "game": slug, "kind": "game" | "maker" | "genre" | "mood", "direction": "more" | "less" | "none" }`. The server works out the value from the game; the browser never sends a maker's id or a genre's name. Keeping one direction removes the other (V1's `keep`). `409` while the feed is not learning (`feedPersonal` off, or a person under 18 with no parent's yes); `403` for the caller's own game or themself as the maker.
- This slice only keeps `FeedTaste` rows. How they move the order is the private ranker's, and no public ranker file changes.
- `Report this game` opens the report card Slice 4 built (`POST /api/games/[slug]/report`), with the drawn switch `Stop showing me this game`: on, the same tap also keeps `less` of the game. After a report the clip leaves the feed unless the switch was off.

### 2.3 Share

- `Share` opens `ShareCard` for everyone. Signed out, or with no friends, it offers `Copy link`, `More ways` (the device's share sheet where there is one, then Text, Email, WhatsApp, Discord, Facebook, X, Reddit), and the QR code, as Slice 2 built, with `Sign in to send it to friends`.
- Signed in with friends, it also shows up to five faces, `All friends` with its search, and `Send to <name>` (section 4.2). Copying a link, the device's sheet, and the QR code write nothing on the server; the roadmap's "Share" command is the send.

---

## 3. Follow, the Followed tab, and the tabs

### 3.1 Follow a maker

- `PUT /api/makers/[handle]/follow` with `{ "on": boolean }` answers `{ on }`. `404` when no listed page has that handle; `403` for the caller's own page. The row is V1's `MakerFollow`.
- `FollowButton` shows on a clip's maker credit (`ClipInfo`), beside the maker's name on the game page, and on the maker's page `/@<handle>`. It is left out on the caller's own things. Unfollowing shows the toast `Stopped following <name>` with Undo.
- Counts of followers and the lists behind them are Slice 7.

### 3.2 Follow a game

- The bell beside Follow on the game page (`game.html`, `Get updates about <game>`) follows the game: `PUT /api/games/[slug]/follow` with `{ "on": boolean }`, kept in the new `GameFollow`. `403` on the caller's own game.
- On, the toast is `Updates about <game> will come to your inbox`; off, `No more updates about <game>` with Undo. The row is all this slice writes: the updates reach the inbox when the inbox is built (section 14.2), and nothing in the feed changes because of it.

### 3.3 The Followed tab

- `/feed/followed` shows clips of live games from the makers the player follows, newest follow first within the ranker's order (`followedPage`, already in `service.ts`), with the same rail, credit, and Play as Fresh.
- Its states are the drawn ones: `No makers yet` with `Back to Fresh` when the player follows nobody; `That's all from your makers` at the end; and signed out, the sign-in card Slice 2 already draws.
- `src/features/feed/feed.ts` now hands `feedOf` the five optional readers from the actions barrel, so every tab's clips carry the viewer's marks, the counts, whether the maker is followed, and friends' likes.

### 3.4 Swiping between tabs, and the equal top bar

- A sideways swipe, a two-finger trackpad swipe, the shoulder buttons, and the arrow keys move between Fresh, Followed, and Your turn (`tabs.ts`, already there). This slice adds the content behind the two tabs and proves each way in at all four layouts; an up-and-down swipe still only changes the clip, and a swipe that starts on the browser's own edge is left to the browser.
- The three items of the top bar are the same width at every layout: `Tabs.svelte`'s glass form takes the same equal columns as its plain form, and a story measures the three widths as equal at `360x640`, `820x1180`, `844x390`, and `1440x900`. A word too long for its column is cut with an ellipsis, never wrapped.

---

## 4. Friends, sends, and Your turn

### 4.1 Friends

- Two accounts that follow each other are friends (V1). An account can be followed once it has a listed page, so before Slice 7 gives every member a page, a member becomes followable by making a page at `/make/page` (section 15, decision 7).
- `GET /api/friends` answers the caller's friends, newest friendship first: name, handle, and face, at most 200, `no-store`. A friend who is under 18 has no face in the list (Slice 4's rule for an under-18 page).

### 4.2 Sending

- `POST /api/sends` with `{ "game": slug, "to": [handle, …] }`, 1 to 50 handles. It answers `{ sent: n }`.
- The game must be live and visible to the sender or `404`. Every handle must be a friend of the sender right now; if one is not (a stranger, themself, a handle that does not exist) the whole command is `403`, the same answer for each, so it says nothing about who exists.
- One `GameSend` row per friend, `skipDuplicates`: a game already sent to that friend counts as sent and changes nothing. No text goes with a send.
- The friend's age is never asked at the send. A game the feed may not list for them is simply left out of their list (section 4.3), so the sender's answer is the same either way.
- Limits come from `root.sendLimits()`: the private Worker's numbers, or the stand-ins of 60 an hour and 300 a day. Each friend in a command counts once. For that, Unit C gives `hit` in `src/lib/server/rate-limit.ts` an optional third argument, `by` (a whole number from 1, 1 when left out), which adds that many in the same single statement the count already is. A send to 50 friends so counts 50 at once, and two sends at the same moment cannot both slip under the limit, which 50 calls in a loop would allow. Every caller there is today passes nothing and behaves as before.
- The card (`ShareCard`, wrapped by `SendCard` in the sends feature) follows the drawn states: nobody picked, one, several, all friends, sending, `Sent to <name>` or `Sent to 3 friends` with Undo, and `That didn't send. Check your Wi-Fi or data, then try again.` Undo is section 1.2's: it deletes the rows this command made and no others.

### 4.3 Your turn

- `/feed/your-turn` shows the games friends sent the player, newest send first, one clip a game however many friends sent it, with the senders' faces on the clip.
- **What may be listed** is what Fresh may list, by the same code and not a copy of it. A sent game is taken from `liveGames()` and `soonGames()` (section 5.1), so `state = 'live'`, `livePullId IS NOT NULL`, `ageRating IS NOT NULL`, and `oneLine IS NOT NULL` all hold, and it then passes `offered`, which is the feed's `canList(rating, ageBand)` (`src/features/feed/list-age.ts`) and an encoded clip. `canList` lists no `age_18` game for any age band, adults included, and no `age_16` game for `under16`. `visibleAges` is the game page's rule and is never used here: with it an adult's Your turn would show an 18+ clip that Fresh never shows them. One not out yet shows `Wishlist`.
- So a game rated 18+ can be sent and is listed in nobody's Your turn. The sender's answer and Sent list are the same as for any other game (section 15, decision 16).
- A dot on the tab says a send has not been seen (`seenAt` null). Opening the tab sends `POST /api/your-turn/seen` (no body, no key: section 1.1), which stamps them. The dot counts only sends of games the list may show.
- States: `Nothing sent to you yet` when empty, `That's all your friends sent` at the end, and the sign-in card when signed out. Only games friends sent live here (owner, 2026-12-05 17:34 UTC).

### 4.4 Remove, confirmed by the server

- `Remove` on the rail of a Your turn clip, and `Remove from Your turn` in its taste card, send `POST /api/your-turn/remove` with `{ "game": slug }`. `404` when nobody sent the caller that game.
- The clip stays until the server's yes. Then it leaves, and the toast `Removed from Your turn` offers Undo; a failure leaves the clip in place with `Try again`. This is the whole of "the old Remove race is designed out": nothing is hidden on the browser's own say-so, and Undo is a second request the server also confirms.
- Remove writes one `YourTurnRemoval` row (the person, the game, when) and deletes nothing. The list leaves out a send made at or before that moment; a friend who sends the game again later brings it back. The sender's `GameSend` row is untouched, so their Sent list (section 6.3) can never show that it was removed.

---

## 5. Wishlist and a game not out yet

### 5.1 What Slice 4 decided, and the one clause that changes

Slice 4 made "out" one rule: `releasedAt <= now`, asked with the injected clock on every player read. Its section 4.4 says a live game with a future day "shows `Comes out <day>` with no Play (Wishlist is Slice 5), the feed and search leave it out, and only its maker, staff, and playtesters may play it", and its criterion 8 tests that.

This slice changes one clause and no rule:

| Read | Slice 4 | Slice 5 |
|---|---|---|
| `mayPlay` | refuses a game not out to all but its maker, staff, and playtesters | **unchanged** |
| Search, a game page's `more`, a maker page's tiles | leave it out | **unchanged** |
| The game page | `Comes out <day>`, no Play | the same, with `Wishlist` where Play would be |
| The feed (Fresh, Followed, Your turn) | leaves it out | shows its clip as a **Wishlist clip**: `Wishlist` in place of `Play`, never a control that starts a play |

How it is built so the first three rows cannot weaken:

- `liveGames()` in the feed repository keeps its `releasedAt` filter exactly as it is. A second read, `soonGames()`, is the same query with only the release clause turned round (`releasedAt > now`): the two share one SQL body whose single parameter is that clause, so `soonGames()` also asks for `state = 'live'`, `livePullId IS NOT NULL` (the join to `GamePull`), `ageRating IS NOT NULL`, and `oneLine IS NOT NULL`, and the two cannot drift apart.
- The service passes both lists through the same `offered(game, ageBand)`: the feed's `canList(rating, ageBand)` (`src/features/feed/list-age.ts`) and an encoded clip. `canList` lists no `age_18` game for any age band, adults included, and no `age_16` game for `under16`. `soonGames()` and `/feed/your-turn` (section 4.3) never use `visibleAges`, which is the game page's wider rule.
- The service joins the two lists for the three tabs only and marks each clip from the second `soon: true`. Search, `more`, and tiles call neither new code path.
- **The keyboard and the gamepad.** `FeedScreen.svelte`'s `Enter` shortcut today focuses the clip's button and calls `press("play")`. On a clip with `soon: true`, for a viewer who is not its maker, staff, or a playtester, `Enter` sends the Wishlist command and never calls `press("play")`; the gamepad's main button follows the focused button and so does the same. For the maker, staff, and a playtester, `Enter` does what their own button does.
- The ranker gets these games as more of the same candidates; its contract and its pinned files do not change. The hint a maker gets when few people tap Play (Slice 4, section 1.8) is never given for a game not out.
- A Wishlist clip carries no release day (the roadmap: "its release date shows on the game page only").
- The tests of Slice 4's criterion 8 that assert "left out of the feed" are rewritten in the same unit to assert the stronger shape: present with `soon: true`, drawn with Wishlist, with no Play, and refused by `mayPlay`; the search, `more`, tiles, and `mayPlay` tests are not edited at all.
- The maker, a staff member, and a playtester keep the button they had (`Play`, `Playtest`, `Start playtesting`) on that clip.

### 5.2 The wishlist

- `PUT /api/games/[slug]/wishlist` with `{ "on": boolean }` answers `{ on }`, kept in V1's `Wishlist`. Putting a game on is `409` once it is out; taking one off always works. A maker's own wishlist of their game is allowed and never counted (V1's `countFor`); an invited playtester can wishlist too.
- `PlayButton`'s `wishlist` and `wishlisted` kinds (already in the library) show `Wishlist` and `On your wishlist`. On: the toast `We'll tell you when <game> comes out`. Off: `Taken off your wishlist` with Undo. A failure goes back with `That didn't save`.
- Studio's `New wishlists` figure (Slice 4, section 1.8) now has rows to count, and today it would count the maker's own. Unit B changes its count in `src/features/games/repository.ts` to leave that row out (`"userId" <> "makerUserId"`), with a `.pg.ts` test; no other unit of this slice edits that file.

### 5.3 The game page

- Not out: `Comes out 30 January, 12 PM CST`, in the viewer's own time zone and language through `Intl`, with `Wishlist` among the actions (`game.html#soon`). On the day itself: `Out today at 12 PM CST · in 2 hours 14 minutes`.
- At the moment itself the page asks again and the button becomes `Play`; no job runs at a release. For seven days after, a player who had it on their wishlist reads `Out now! It was on your wishlist.` above Play (section 15, decision 9).
- Telling wishlisters by inbox, text, or mail is not here (section 14.2).

---

## 6. The You page

`profile.html` draws a member's own page with a private part marked `Only you see this.` The public profile around it is Slice 7. This slice builds the private part at `/me`, which today only redirects to Settings; Slice 7 folds it into the profile page. Every address here needs a signed-in viewer (a signed-out visit goes to sign in and back) and answers `no-store`.

### 6.1 `/me`

- **Keep playing:** up to six tiles of the games played most recently, each with `Played 2 hours` and `Continue`, which opens `/play/<slug>`. A game that is no longer live is left off the tiles.
- **Rows:** `Game library (12 games)`, `What you own`, `Your feed`, and, for an account with a game, Slice 4's `My games`. A gear opens `/settings`.
- **Lists:** Saved, Liked, Reposts, and Sent, each its own address (`/me/saved`, `/me/liked`, `/me/reposts`, `/me/sent`) under one `Tabs` bar, each a grid of `GameTile` with `LoadMore`. The drawn empty states: `Nothing saved yet`, `Nothing liked yet`, `No reposts yet`; Sent's is `Nothing sent yet` (section 15, decision 12).
- The menu bar's `You` opens `/me`. Three places send it to `/settings` today, and Unit D changes all three in one PR: `press("you")` in `FeedScreen.svelte`, `destination` in `src/features/feed/share.ts`, and `src/features/shell/Frame.svelte` (the `goto`, the two sign-in addresses, which become `next=/me` and pass `safeNext` as `/settings` does, and the lit item, which is `You` on `/me`, under `/me/`, and under `/settings`). Until Unit I lands the page, `/me` keeps its `303` to `/settings`, so the tap ends where it ends today. Unit I replaces only that redirect, and Units E and I edit none of the three.

### 6.2 Your games: the library

`/me/games` (`profile.html#glibp`) has three tabs.

- **Played:** every game the player has played, most recent first, with its hours and the day last played (`2 hours · Today`) and `Play`. A game no longer on Ruken stays listed as `Not on Ruken any more · Your saves are kept`, with no Play.
- **Wishlist:** the player's wishlist, soonest first: `Out 30 January, 9 AM CST`, or `Out now` with `Play`. Each has `Take it off`. The drawn footer about the inbox is left out until the inbox exists.
- **Playtests:** games the player was invited to test or asked to test (`You're invited to test it`, `You asked to test it`). Slice 4's playtest feature has no read of one player's playtests, so Unit I adds one, `playtestsOf(userId)`, to `src/features/playtest/` (`ports.ts`, `repository.ts`, `service.ts`, and its line in the barrel `playtest.ts`): the rows that are `in` by an invite or a link, and the rows that are `asked`, each with its game, leaving out a game that is no longer open to playtesting or that the viewer's age may not see. `you` reads it through the barrel.
- **Hours** are worked out from `PlaySession` and `PlayBeat` with `countedMs` (`src/features/play/time.ts`), the same count that makes the 15 minutes of section 7. `playedBy(userId)` and `playedSecondsOf(userId, gameId)` in the play feature count every basis but `own_game` and `staff`; a playtest counts. V1's `PlayDay` is the money roll-up and is not read.
- **What you own** (`/me/owned`, `#ownedp`) is the drawn empty page, `Nothing bought yet`, until the store (Slice 9).

### 6.3 Saved, Liked, Reposts, Sent

- Saved, Liked, and Reposts list the player's `GameMark` rows of that kind, newest first, leaving out a game that is not live or that their age may no longer see.
- Sent lists the games the player sent, newest first, each once, with how many friends it went to. It reads the sender's own `GameSend` rows and nothing about the friend: not seen, not removed, not hidden by age.

### 6.4 Your feed

`/me/feed` (`profile.html#feedp`), as V1's `/settings/feed`:

- The line `Your feed learns from what you watch, play and tap.` and the switch `Learn from what I watch` (`PUT /api/me/feed/learning`, `User.feedPersonal`). A person under 18 sees the parent states Slice 3 built, and the switch cannot go on without the parent's yes.
- `More of` and `Less of` chips from `FeedTaste`, each with `Take it off` (`DELETE /api/me/feed/chips/[chip]`), and `Nothing yet` when there are none.
- `Start my feed fresh` (`POST /api/me/feed/fresh`) deletes the chips and the `GoodPickAsked` rows and sets `feedResetAt`, in one transaction, then shows `Started fresh` with `Done` and `Undo` (section 1.2).

---

## 7. Reviews

V1's `GameReview` is the staff's check of a game and is append-only. The player's review is a new table, `PlayerReview`.

### 7.1 Who may write one, and what it holds

The roadmap leaves this to the owner; the sources already answer most of it, and section 15, decision 1 lists what is assumed.

- **Who:** a signed-in person who has played the game for 15 minutes (owner, 2026-12-05 17:20 UTC), counted as section 6.2 counts hours. Never the game's maker, and a staff play never counts. The database refuses a review with less than 900 seconds.
- **One each:** one review per person and game. It can be changed at any time and deleted at once, with no question and no Undo.
- **It holds:** stars from 1 to 5, the one thing it needs; `Would you tell a friend to play it?` yes, no, or not answered; words, up to 500 characters, or none; the switch `Show that I played for 2 hours`; whether it came from a playtest; when it was written and last changed.
- **Played time** is kept on the review as it stood when the review was written or last changed.
- **From a playtest:** a review whose writer's whole counted time, when they first wrote it, was on the `playtest` basis carries `Played in the playtest` for good.
- **Before 15 minutes** the write control is replaced by `You can write a review after playing 15 minutes. 9 more minutes to go.`

### 7.2 Writing, changing, deleting

- `PUT /api/games/[slug]/review` with `{ "stars": 1–5, "tellAFriend": true | false | null, "words": string | null, "showsPlayed": boolean }` writes or changes the caller's review and answers `{ id }`. `403` for the maker and before 15 minutes; `404` when the game is not visible. `DELETE` on the same address deletes it, with its votes, its answer, and its reports.
- The form (`game.html#write`; a whole page at `/g/<slug>/reviews/write` on a phone, a card on wider layouts, and the Play card's Write card) has the drawn states: nothing picked (`Pick a star`), a star picked with its word, `Pick how many stars first.`, posting, `That didn't send.`, changing (`Change your review`, `Save changes`, `Delete my review`), and the toasts `Your review is up`, `Saved`, and `Your review is deleted`. Back keeps what was typed for as long as the page is open.
- Limit: 10 writes an hour.

### 7.3 Reading: the glance, the score, the list

- **The score** is the mean of the stars of every review that is up, to one decimal, with the count and `94% would tell a friend` over those who answered. It shows from 3 reviews; under that the tile says `No score yet` and `The score shows after 3 reviews.`, and the game page's stat says `New`. A game not out yet, with reviews only from playtesters, labels its score `From playtesters`.
- **The Play card** (`play.html`): the line `4.6 · 128 reviews` or `No reviews yet`; the Reviews card with the score, up to four reviews with no Helpful and no Report, `All reviews` (which opens the game page's list), `Write a review` or `Change your review`, and `Keep playing` pinned (owner rule: sorting, votes, and bars only on the game page). Its states are `loading`, `failed` (`Reviews didn't load`), `none`, `short`, and `mine`.
- **The game page's tile** (`game.html`): the score, the five star bars (each the share of reviews with that many stars), the caller's own review first (`Your review`, with Change and Delete), then the most helpful, then `Write a review` and `All 128 reviews`.
- **The full list** at `/g/<slug>/reviews`: sorts `Most helpful` (yes minus no, then newest), `Newest`, `Lowest first`, and `From playtesters` (only those), ten at a time with `Show more reviews`.
- **One review** (`ReviewCard`): face, name, stars, `Played 2 hours` when its writer shows it, when, `· changed` when it was changed, the words, the maker's answer under it with the `Maker` mark, and `Helpful? Yes · 24 / No / Report`. A writer under 18 shows a name and no face.
- **Helpful:** `PUT /api/reviews/[review]/helpful` with `{ "vote": "yes" | "no" | null }` answers `{ yes, no, voted }`. One vote a person; the same tap again takes it back; `403` on the caller's own review. The two counts live on the review and are recounted from the votes in view (section 9.3), under a lock on the review's row, in the vote's own transaction.
- A review whose writer is waiting to be deleted, or that Ruken took down, is in no score, bar, count, or list. The score, the bars, and the count of reviews are worked out when read and stored nowhere.

---

## 8. Talks, reports, and the maker's side

### 8.1 Talks

- A game's talks are public; there are no private messages (owner, 2026-12-05 17:37 UTC). The game page's tile (`Talk about it`) shows the three busiest, `Start a talk`, and `All 34 talks`; its empty state is `No talks yet` and `Ask a question or share a tip.`
- `/g/<slug>/talks`: sorts `Busy now` (pinned first, then the latest reply or start), `Newest`, and `From the maker`, twenty at a time. A row (`TalkRow`) has the name, who started it with the `Maker` mark, `last reply 1 hour ago` or `started yesterday`, the reply count, and `Pinned` or `Closed by the maker`.
- **Who may post:** the game's maker, and any signed-in person who has played the game at all (the mockup's `People who play <game> can reply here.`). Anyone may read.
- `POST /api/games/[slug]/talks` with `{ "title": 1–80 characters, "body": up to 2,000 or null }` answers `{ id }`. `PUT` and `DELETE /api/talks/[talk]` change and delete the caller's own. The form (`#newtalk`, `/g/<slug>/talks/new`) has `Give your talk a name first.`, posting, failed, and the toasts `Your talk is up` and `Your talk is deleted`. `Add a picture` is not shown (section 14.2).
- Limits: 5 talks an hour and 20 a day; 30 replies an hour and 200 a day.

### 8.2 A talk's thread

- `/g/<slug>/talks/<talk>` (`#thread`): the first post with its likes, Share, and, for its writer, Change and Delete; then the replies, oldest first, twenty at a time.
- Replies go one step deep. A reply to a reply sits under the first reply with `Replying to <name>`; replying to one of those answers the same first reply. Two show at first, then `Show 2 more replies to <name>`.
- `POST /api/talks/[talk]/replies` with `{ "words": 1–2,000 characters, "under": reply id or null }`; `PUT` and `DELETE /api/replies/[reply]` for the caller's own; a changed post shows `· changed`. `409` on a closed talk, which shows `<maker> closed this talk. No new replies.` Signed out, the box is `Sign in to reply`.
- Likes: `PUT /api/talks/[talk]/like` and `PUT /api/replies/[reply]/like` with `{ "on": boolean }`.
- Deleting is at once, with no question and no Undo (owner, 2026-12-06 02:48 UTC and 2026-12-11 00:37 UTC). Deleting a talk deletes its replies; deleting a reply deletes the replies under it.
- Sharing a talk is `ShareCard` with the link, the device's sheet, and the QR code only; sending a talk to friends waits for the inbox (owner, 2026-12-11 00:39 UTC: it lands there).

### 8.3 Report on a review, an answer, a talk, and a reply

- `Report` on each opens `ReportCard` (`game.html#report`) with the reasons the mockup draws for a post: `It's not OK for kids`, `It's mean or hateful`, `It's a scam or asks for passwords`, `It shares someone's private info`, and `Something else`, with the box `Tell us what's wrong (you can leave it empty)`, then `Thanks for telling us`. The switch `Hide everything from <name>` is left out (Slice 7).
- These five are the new enum `PostReportReason`; V1's `ReportReason` is pinned and has no value for private information.
- `PUT` and `DELETE` on four addresses: `/api/reviews/[review]/report` (the review), `/api/reviews/[review]/answer/report` (the maker's answer to it), `/api/talks/[talk]/report`, and `/api/replies/[reply]/report`. Which of a review and its answer is meant is in the address, never in a body, so taking a report back needs none. `PUT` carries `{ "reason", "note": up to 500 characters or null }`; `DELETE` has no body (section 1.1). One report per person and thing; sending again changes it; `DELETE` takes it back. `403` on the caller's own post. A maker reports a review this way too.
- The limits are Slice 4's report limits and counters (10 an hour, 30 a day), shared with game and page reports.
- Nobody but staff reads a report, and no read gives the reporter: not to the writer, not to the maker, not in the staff list.

### 8.4 Staff

- Slice 4's `/staff/reports` gains two groups under Games and Pages: Reviews (with makers' answers) and Talks (with replies), each row the thing's first words, its game, and its count of reports.
- A case at `/staff/reports/post/<kind>/<id>` (`kind` is `review`, `answer`, `talk`, or `reply`) shows the post, its writer, its game, and each report's reason, note, and time, with two of Slice 4's three actions: `Leave it up` deletes its reports; `Take it down` hides the post with one of the five reasons, the moment, and the staff member, and deletes its reports. `POST /api/staff/posts/[kind]/[id]` with `{ "action", "reason", "version" }`, where `version` is the post's `changedAt`: a post changed since the case was opened answers `409`, as a game does.
- Only the roles Slice 4 lets into `/staff/reports` reach these; everyone else gets `404`.
- A post taken down is gone from every list and count for everyone but its writer, who still sees it, marked `Ruken took this down.`, and can delete it. Putting a post back, strikes, and `Ask us to look again` are Slice 8.
- **What goes with it.** A talk taken down takes its thread with it. A reply taken down takes the replies under it. Those keep `hiddenAt` null, because their writers did nothing, but a reply is in view only while the reply above it is (section 9.3): they are in no list and no count, their addresses answer `404` to a like, a report, a change, and a new reply, and nobody is shown them, their own writers included. The writer of the reply that was taken down sees it, marked, with nothing under it. This is the shape a delete already has (section 8.2: deleting a reply deletes the replies under it) and the shape of an account in its 14-day wait; a put-back in Slice 8 brings them back with the reply.
- `Take it down` deletes the reports on the post and on everything that leaves view with it, and recounts the stored counts it changes (section 9.3). The staff list shows a case only for a post in view, so no row is left pointing at something nobody can see.

### 8.5 The maker's side

Two rooms join a live game's home in Studio, as two more tiles in `src/features/studio/GameHome.svelte`, which Unit M put on `main` (`studio.html#r-reviews`, `#r-talks`):

- **Reviews** (`/make/<game>/reviews`): the game's reviews, newest first, each with `Answer` or `Change my answer`, and `Report`. One answer a review, 1 to 1,000 characters: `PUT /api/make/[game]/reviews/[review]/answer`. A maker cannot hide or delete a review (owner, 2026-12-05 17:38 UTC).
- **Talks** (`/make/<game>/talks`): the game's talks with `Pin it` (a newer pin goes above an older one), `Close it`, `Open it again`, `Answer` (which opens the thread to reply as the maker), and `Report`: `PUT /api/make/[game]/talks/[talk]/pin` and `…/closed`, each with `{ "on": boolean }`.
- Someone else's game is `404` on every one of these.
- **Friends invited to a playtest:** the Playtesters room's invite card (`studio.html#invitepl`) gains `Your friends`, the maker's friends with `Invite` beside each. `PlaytestVia` has had `invite` since V1 and nothing writes it, so Unit K adds the maker action `{ invite: userId }` to the playtest feature (`ports.ts`, `service.ts`, `repository.ts`) and one command, `POST /api/make/[game]/playtesters/invite` with `{ "to": handle }`, answering `{ invited: true }`.
  - The service asks the sends barrel whether that handle is a friend of the maker right now: `403` when it is not, the same answer for a stranger, the maker's own handle, and a handle that does not exist, as a send. It writes the row `state: in, via: invite`, and leaves a row that is already `in` as it is.
  - A friend whose age may not see the game gets the same answer and never finds it in their library.
  - The friend finds it under Playtests in their library (section 6.2), through the read Unit I added to the same files, so Unit K waits on Unit I.
  - The invite has an address of its own and is not one more body on `POST /api/make/[game]/playtesters`. The parity test names an action by route and method, so a new body there would hide under Unit N's rows for that `POST`; a new address must be accounted for (section 8.6).

### 8.6 `/api/v1` and the CLI

After Unit N is merged, the maker's side joins the CLI so its parity rule still holds: every maker action in the browser has a command.

| Command | Endpoint |
|---|---|
| `ruken reviews <game>` | `GET /api/v1/games/[game]/reviews` |
| `ruken reviews answer <game> <review> <words>` | `PUT /api/v1/games/[game]/reviews/[review]/answer` |
| `ruken reviews report <game> <review> <reason>` | `PUT /api/v1/games/[game]/reviews/[review]/report` |
| `ruken talks <game>` | `GET /api/v1/games/[game]/talks` |
| `ruken talks start <game> <title>` | `POST /api/v1/games/[game]/talks`, with an `Idempotency-Key` the CLI makes once per run |
| `ruken talks pin <game> <talk>`, `ruken talks close <game> <talk>` | `PUT /api/v1/games/[game]/talks/[talk]/{pin,closed}` |
| `ruken talks report <game> <talk>` | `PUT /api/v1/games/[game]/talks/[talk]/report` |

The game is `[game]` in these addresses, as it is in every `/api/v1/games/[game]/…` route there is: a second name for the same place would be a route conflict.

`plan.md` row 616 proposed `talks hide` and `talks fine`. The owner's later rule (removing goes through a report; a maker pins and closes) replaces them with `talks close` and `talks report`. New command, word, and parity files only; a pinned CLI file that must change leaves `FROM_V1` in the same PR, by Slice 4's rule (its section 8.3). The same tools appear in `npx ruken mcp`.

**Parity while the commands wait (Unit K, then Unit L).** Unit K lands the browser's side two units before the CLI's, and Unit N's `tests/packages/ruken-parity.test.ts` fails on any maker action under `src/routes/make` or `src/routes/api/make` that no parity row and no `not-carried.json` entry names. Unit K adds four such actions: `api/make/[game]/reviews/[review=id]/answer#PUT`, `api/make/[game]/talks/[talk=id]/pin#PUT`, `api/make/[game]/talks/[talk=id]/closed#PUT`, and `api/make/[game]/playtesters/invite#POST`. So that the test is green when Unit K merges:

- Unit K adds `packages/ruken/parity/reviews.json` and `packages/ruken/parity/talks.json`, holding the rows of the table above with those `actions`, each `"built": false` and `"mcp": null`.
- The test as PR 138 writes it asserts that every row is `"built": true` and names a command the CLI has. Unit K therefore changes that one loop in the same PR: a row that is not built skips the command check, and the rows allowed to be unbuilt are named in the test, exactly the ids of those two files, so an unbuilt row anywhere else still fails. The MCP check needs no change: it reads only the `mcp` names that are set.
- Unit K adds `api/make/[game]/playtesters/invite#POST` to `packages/ruken/parity/not-carried.json` with its reason: a friend is picked by face and name from the maker's own friends, and the command line already invites with the link (`ruken playtesters invite`).
- Unit L builds the commands, sets each row's `mcp`, flips both files to `"built": true`, and takes the allowance back out of the test, which again asserts that every row is built.

Unit K reads the test at the merged `main`. If Unit N lands it in another shape, the rule stands: Unit K's PR leaves that test green with the two files unbuilt, and Unit L leaves no row unbuilt.

---

## 9. Database migrations, rollback, and the preview database

### 9.1 Migrations

Three migrations on top of `20261219090300_slice4_page_reports`, all in Unit A. Zero edits to any earlier migration. New schema files: `prisma/schema/social.prisma`, `reviews.prisma`, and `talks.prisma`. Their back-relations are added to `User` in `accounts.prisma` and `Game` in `games.prisma`, both already unpinned. No pinned schema file is touched: `GameMark`, `FeedTaste`, `GameSend`, `Wishlist`, `MakerFollow`, and the play tables are used as they are. Ids are `cuid(2)` and every moment is `timestamptz`, as `base.prisma` sets. Every foreign key to `User` or `Game` is `ON DELETE RESTRICT`, as V1's are, with the purge deleting the rows by name (section 9.3); a key from a child to its own post is `ON DELETE CASCADE`.

#### Migration 1: `20261220090000_slice5_commands_and_follows`

```sql
CREATE TABLE "CommandReceipt" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "id" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "result" JSONB,
    "undo" JSONB,
    "undoneAt" TIMESTAMPTZ,
    "madeAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "CommandReceipt_pkey" PRIMARY KEY ("userId", "id"),
    CONSTRAINT "CommandReceipt_id_check" CHECK ("id" ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'),
    CONSTRAINT "CommandReceipt_kind_check" CHECK ("kind" ~ '^[a-z]+(-[a-z]+)*$' AND char_length("kind") <= 30),
    CONSTRAINT "CommandReceipt_fingerprint_check" CHECK ("fingerprint" ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "CommandReceipt_result_check" CHECK ("result" IS NULL OR (jsonb_typeof("result") = 'object' AND char_length("result"::text) <= 2000)),
    CONSTRAINT "CommandReceipt_undo_check" CHECK (("undo" IS NULL OR jsonb_typeof("undo") = 'object') AND ("undoneAt" IS NULL OR "undo" IS NOT NULL))
);
CREATE INDEX "CommandReceipt_madeAt_idx" ON "CommandReceipt"("madeAt");

CREATE TABLE "GameFollow" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "followedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "GameFollow_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "GameFollow_userId_gameId_key" ON "GameFollow"("userId", "gameId");
CREATE INDEX "GameFollow_gameId_idx" ON "GameFollow"("gameId");

CREATE TABLE "YourTurnRemoval" (
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "removedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "YourTurnRemoval_pkey" PRIMARY KEY ("userId", "gameId")
);
CREATE INDEX "YourTurnRemoval_gameId_idx" ON "YourTurnRemoval"("gameId");
```

`result` is null only inside the transaction that makes the row.

#### Migration 2: `20261220090100_slice5_reviews`

```sql
CREATE TYPE "PostReportReason" AS ENUM ('not_for_kids', 'hateful', 'scam', 'private_info', 'other');

CREATE TABLE "PlayerReview" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "stars" INTEGER NOT NULL,
    "tellAFriend" BOOLEAN,
    "words" TEXT,
    "showsPlayed" BOOLEAN NOT NULL DEFAULT true,
    "playedSeconds" INTEGER NOT NULL,
    "fromPlaytest" BOOLEAN NOT NULL DEFAULT false,
    "yesCount" INTEGER NOT NULL DEFAULT 0,
    "noCount" INTEGER NOT NULL DEFAULT 0,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "PlayerReview_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "PlayerReview_stars_check" CHECK ("stars" BETWEEN 1 AND 5),
    CONSTRAINT "PlayerReview_words_check" CHECK ("words" IS NULL OR char_length("words") BETWEEN 1 AND 500),
    CONSTRAINT "PlayerReview_played_check" CHECK ("playedSeconds" >= 900),
    CONSTRAINT "PlayerReview_counts_check" CHECK ("yesCount" >= 0 AND "noCount" >= 0),
    CONSTRAINT "PlayerReview_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "PlayerReview_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE UNIQUE INDEX "PlayerReview_gameId_userId_key" ON "PlayerReview"("gameId", "userId");
CREATE INDEX "PlayerReview_gameId_madeAt_idx" ON "PlayerReview"("gameId", "madeAt");
CREATE INDEX "PlayerReview_userId_idx" ON "PlayerReview"("userId");

CREATE TABLE "ReviewVote" (
    "reviewId" TEXT NOT NULL REFERENCES "PlayerReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "helpful" BOOLEAN NOT NULL,
    "votedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "ReviewVote_pkey" PRIMARY KEY ("reviewId", "userId")
);
CREATE INDEX "ReviewVote_userId_idx" ON "ReviewVote"("userId");

CREATE TABLE "ReviewAnswer" (
    "reviewId" TEXT NOT NULL REFERENCES "PlayerReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "words" TEXT NOT NULL,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "ReviewAnswer_pkey" PRIMARY KEY ("reviewId"),
    CONSTRAINT "ReviewAnswer_words_check" CHECK (char_length("words") BETWEEN 1 AND 1000),
    CONSTRAINT "ReviewAnswer_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "ReviewAnswer_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE INDEX "ReviewAnswer_userId_idx" ON "ReviewAnswer"("userId");

CREATE TABLE "ReviewReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "reviewId" TEXT NOT NULL REFERENCES "PlayerReview"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "onAnswer" BOOLEAN NOT NULL DEFAULT false,
    "reason" "PostReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "ReviewReport_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ReviewReport_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500)
);
CREATE UNIQUE INDEX "ReviewReport_userId_reviewId_onAnswer_key" ON "ReviewReport"("userId", "reviewId", "onAnswer");
CREATE INDEX "ReviewReport_reviewId_idx" ON "ReviewReport"("reviewId");
```

#### Migration 3: `20261220090200_slice5_talks`

```sql
CREATE TABLE "Talk" (
    "id" TEXT NOT NULL,
    "gameId" TEXT NOT NULL REFERENCES "Game"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "title" TEXT NOT NULL,
    "body" TEXT,
    "pinnedAt" TIMESTAMPTZ,
    "closedAt" TIMESTAMPTZ,
    "replyCount" INTEGER NOT NULL DEFAULT 0,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "lastReplyAt" TIMESTAMPTZ,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Talk_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "Talk_title_check" CHECK (char_length("title") BETWEEN 1 AND 80),
    CONSTRAINT "Talk_body_check" CHECK ("body" IS NULL OR char_length("body") BETWEEN 1 AND 2000),
    CONSTRAINT "Talk_counts_check" CHECK ("replyCount" >= 0 AND "likeCount" >= 0),
    CONSTRAINT "Talk_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "Talk_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE INDEX "Talk_gameId_madeAt_idx" ON "Talk"("gameId", "madeAt");
CREATE INDEX "Talk_gameId_lastReplyAt_idx" ON "Talk"("gameId", "lastReplyAt");
CREATE INDEX "Talk_userId_idx" ON "Talk"("userId");

CREATE TABLE "TalkReply" (
    "id" TEXT NOT NULL,
    "talkId" TEXT NOT NULL REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "parentId" TEXT REFERENCES "TalkReply"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "words" TEXT NOT NULL,
    "likeCount" INTEGER NOT NULL DEFAULT 0,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    "hiddenAt" TIMESTAMPTZ,
    "hiddenReason" "PostReportReason",
    "hiddenById" TEXT REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "TalkReply_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TalkReply_words_check" CHECK (char_length("words") BETWEEN 1 AND 2000),
    CONSTRAINT "TalkReply_parent_check" CHECK ("parentId" IS NULL OR "parentId" <> "id"),
    CONSTRAINT "TalkReply_likeCount_check" CHECK ("likeCount" >= 0),
    CONSTRAINT "TalkReply_changed_check" CHECK ("changedAt" >= "madeAt"),
    CONSTRAINT "TalkReply_hidden_check" CHECK (("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL))
);
CREATE INDEX "TalkReply_talkId_madeAt_idx" ON "TalkReply"("talkId", "madeAt");
CREATE INDEX "TalkReply_parentId_madeAt_idx" ON "TalkReply"("parentId", "madeAt");
CREATE INDEX "TalkReply_userId_idx" ON "TalkReply"("userId");

CREATE TABLE "TalkLike" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "talkId" TEXT REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "replyId" TEXT REFERENCES "TalkReply"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "likedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "TalkLike_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TalkLike_one_check" CHECK (("talkId" IS NULL) <> ("replyId" IS NULL))
);
CREATE UNIQUE INDEX "TalkLike_userId_talkId_key" ON "TalkLike"("userId", "talkId");
CREATE UNIQUE INDEX "TalkLike_userId_replyId_key" ON "TalkLike"("userId", "replyId");
CREATE INDEX "TalkLike_talkId_idx" ON "TalkLike"("talkId");
CREATE INDEX "TalkLike_replyId_idx" ON "TalkLike"("replyId");

CREATE TABLE "TalkReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    "talkId" TEXT REFERENCES "Talk"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "replyId" TEXT REFERENCES "TalkReply"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    "reason" "PostReportReason" NOT NULL,
    "note" TEXT,
    "madeAt" TIMESTAMPTZ NOT NULL,
    "changedAt" TIMESTAMPTZ NOT NULL,
    CONSTRAINT "TalkReport_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "TalkReport_one_check" CHECK (("talkId" IS NULL) <> ("replyId" IS NULL)),
    CONSTRAINT "TalkReport_note_check" CHECK ("note" IS NULL OR char_length("note") <= 500)
);
CREATE UNIQUE INDEX "TalkReport_userId_talkId_key" ON "TalkReport"("userId", "talkId");
CREATE UNIQUE INDEX "TalkReport_userId_replyId_key" ON "TalkReport"("userId", "replyId");
CREATE INDEX "TalkReport_talkId_idx" ON "TalkReport"("talkId");
CREATE INDEX "TalkReport_replyId_idx" ON "TalkReport"("replyId");
```

What the database cannot say in a CHECK, the service enforces and a `.pg.ts` test proves: a reply's parent is in the same talk and is itself a first-level reply; a review's writer is not the game's maker; a vote or a report is not on the caller's own post; the counts on a review, a talk, and a reply equal their rows in view (section 9.3) after concurrent writes (each is recounted under a lock on its parent row).

The SQL above is what Unit A commits, with one allowance: where `prisma migrate diff` writes a constraint's or an index's name differently, Prisma's name is used, and the test `migrations match the complete Prisma schema` is the judge. The hand-written CHECKs keep the names above.

#### Rollback

Each migration's rollback SQL sits in `tests/scripts/rollback/` beside Slice 4's and is run forward, back, and forward by `tests/scripts/slice5-migrations.pg.ts`. All three roll back fully, in reverse order:

```sql
-- slice5_talks.sql
DROP TABLE "TalkReport";
DROP TABLE "TalkLike";
DROP TABLE "TalkReply";
DROP TABLE "Talk";

-- slice5_reviews.sql
DROP TABLE "ReviewReport";
DROP TABLE "ReviewAnswer";
DROP TABLE "ReviewVote";
DROP TABLE "PlayerReview";
DROP TYPE "PostReportReason";

-- slice5_commands_and_follows.sql
DROP TABLE "YourTurnRemoval";
DROP TABLE "GameFollow";
DROP TABLE "CommandReceipt";
```

No rollback uses `CASCADE`: a drop that would take something else with it fails instead. Nothing existing is altered, so old code runs unchanged against the new schema, and the first way back from a bad deploy is `wrangler rollback` with the tables left in place. Dropping a table deletes what people wrote in it; once production holds real reviews or talks, that needs the owner's yes and the undo is Neon's point-in-time restore (`docs/superpowers/rollback.md`). No migration inserts, updates, or deletes a row, and the type is new, so there is no `ADD VALUE` to strand.

### 9.2 The preview seed

`scripts/seed-preview.ts` keeps its fail-closed guard and stays idempotent. Additions, all synthetic, all in Unit A:

- **Play time, in three append-only tables.** `PlayPass`, `PlaySession`, and `PlayBeat` are among the 14 tables the seed may never update or delete, and stay so: the delegate list in `tests/scripts/seed.test.ts` is not shortened. Passes and sessions are inserted with fixed ids and `createMany({ skipDuplicates: true })`, every id and token hash in the shape V1's CHECKs ask for, at fixed moments in the past. `PlayBeat`'s id is a database sequence, so the seed never names one: it inserts a session's beats only when that session has none. Seeded: `seed-member-one` two hours on `seed-game-orbit` and twenty minutes on `seed-game-moss` (basis `member`); `seed-member-two` twenty minutes on each of those two, and thirty minutes on `seed-game-soon` (basis `playtest`); `seed-maker-moss` twenty minutes on `seed-game-orbit`; `seed-member-three` nine minutes on `seed-game-orbit`, so the 15-minute wait shows.
- **Pages and friends.** The pages of `seed-member-one`, `seed-member-two`, and `seed-member-three` (who is under 18) become listed. Follows: `seed-member-one` and `seed-maker-pixel` follow each other; `seed-member-one` and `seed-member-two` follow each other; `seed-member-two` and `seed-member-three` follow each other; `seed-maker-moss` follows `seed-maker-pixel` only and so has no friend.
- **Marks, a followed game, taste, a wishlist.** `seed-member-one` likes, saves, and reposts three live games, follows `seed-game-moss`, has one `more` and one `less` chip, and has `seed-game-soon` on the wishlist.
- **Sends.** `seed-member-two` and `seed-maker-pixel` each sent `seed-game-tide` to `seed-member-one` (unseen); `seed-member-two` sent `seed-member-three` both `seed-game-drift` and `seed-game-night` (18+), and only the first may show in that under-18 account's list; `seed-member-two` also sent `seed-game-night` to `seed-member-one`, an adult, where it shows in no list either (section 4.3); one earlier send to `seed-member-one` is covered by a `YourTurnRemoval`.
- **Reviews.** On `seed-game-orbit`, three, so its score and bars show: five stars with words from `seed-member-one` with a maker's answer, two stars from `seed-member-two` with one Helpful vote, four stars from `seed-maker-moss`. On `seed-game-moss`: one review that is up and one that Ruken took down, so `No score yet` shows. On `seed-game-soon`: one `fromPlaytest` review.
- **Talks.** On `seed-game-orbit`: one pinned talk from the maker, one closed talk, one talk with a reply and a reply under it, likes on a talk and a reply; one talk with none on another game.
- **Reports.** One on a review and one on a reply, from seeded members.
- **A playtest invite.** One `Playtester` row with `state: in, via: invite` for `seed-member-one`, on a seeded game open to playtesting other than `seed-game-soon`, where the seed already has that member's `asked` row: one library then shows both `You're invited to test it` and `You asked to test it`.
- **Ids an address names.** Every seeded row that a route reads through the `id` matcher has a fixed id in cuid2's shape, 24 characters matching `^[a-z][a-z0-9]{23}$`: each `PlayerReview`, `Talk`, `TalkReply`, and `FeedTaste` row. A hyphenated `seed-…` id is `404` at the router before any handler runs, so no journey could open a seeded talk, change a seeded reply, answer a seeded review, or take a seeded chip off. The ids stay fixed and readable: a lower-case name padded with `0` to 24 characters (`seedrevieworbitone000000`, `seedtalkorbitpinned00000`). `tests/scripts/seed.test.ts` asserts each against `match` from `src/params/id.ts`. Rows no address names by id (votes, likes, reports, follows, and the users and games, which are named by handle and slug) keep the seed's present ids.
- **`tests/scripts/seed.pg.ts`** is Unit A's too. Its assertion that every seeded member's page is `listed: false` becomes the three pages that are now listed and the rest as they were. Its `TABLES` list gains every table this section newly writes, so the run-twice snapshot covers them: `PlayPass`, `PlaySession`, `PlayBeat`, `MakerFollow`, `GameMark`, `FeedTaste`, `Wishlist`, `GameSend`, `GameFollow`, `YourTurnRemoval`, `PlayerReview`, `ReviewVote`, `ReviewAnswer`, `ReviewReport`, `Talk`, `TalkReply`, `TalkLike`, and `TalkReport`. `CommandReceipt` is never seeded.
- Every new non-append-only row is an `upsert` on its unique key. Names start `Test `, as today, and no number, handle, or word is a real person's.

### 9.3 Stored counts, an account that leaves, and the purge

**What a stored count means.** Five columns are kept beside their rows: `PlayerReview.yesCount` and `noCount`; `Talk.replyCount`, `likeCount`, and `lastReplyAt`; and `TalkReply.likeCount`. Each is the count, or the latest moment, of its rows **in view**, never of every row:

- a vote or a like is in view when the account that made it is `active`;
- a reply is in view when its writer is `active`, its own `hiddenAt` is null, and the reply it sits under, if it sits under one, is in view.

Every other figure (a score, a star bar, `128 reviews`, `34 talks`) is counted when it is read, by the same rule, and stored nowhere. Security invariant 8 and section 8.4 say a post and its counts leave view at once; the stored five keep that promise by being recounted at every event that moves a row in or out of view, in that event's own transaction, with the parent rows locked in id order first:

| Event | Where | Recounted |
|---|---|---|
| A vote, a like, or a reply is written, changed, or deleted by its writer | the reviews and talks repositories (Units G and H) | the one parent |
| `beginDeletion`: an account starts its 14-day wait | `src/features/accounts/repository.ts` (Unit A) | every review it voted on, every talk and reply it liked, every talk it replied in |
| `cancelDeletion`: the account comes back | the same file | the same parents, so every count is what it was |
| `finishDeletion`: the purge | the same file | the same parents, after the deletes |
| Staff `Take it down` on a reply | the talks repository (Unit H's function, called by Unit J) | the reply's talk: `replyCount` and `lastReplyAt`, without it and the replies under it |

Taking down a review, an answer, or a talk recounts nothing stored: the whole post leaves, and its game's figures are counted when read. A reply's writer deleting it recounts the same two columns of its talk, the cascaded replies under it included.

The three account events share one helper in the accounts repository, `recountPostsOf`, written against the tables by name as `finishDeletion`'s deletes already are, because `accounts` sits under `reviews` and `talks` and may not import them. One `.pg.ts` helper, `countsInView`, works all five columns out again from the rows, and is asserted after every event of the table, so the two places that recount are held to the one rule above.

**The purge.** `finishDeletion` (Unit A) works in one transaction, before the rows V1 already deletes, in this order:

1. It reads the ids it is about to touch, before any delete, because a cascade leaves nothing to find them by: the reviews the account voted on, the talks and replies it liked, and every talk holding a reply it wrote.
2. It deletes the account's `CommandReceipt`, `GameFollow`, and `YourTurnRemoval` rows, and its own `ReviewVote`, `ReviewReport`, `TalkLike`, and `TalkReport` rows.
3. For each `ReviewAnswer` it wrote, it deletes the `ReviewReport` rows with `onAnswer = true` on that review, then the answer. Those reports hang from the review, which stays, so no cascade takes them; one left behind would be a case in `/staff/reports` with no answer to show.
4. It deletes its `PlayerReview` rows (their votes, their answers, and their reports of both kinds go by cascade); its `TalkReply` rows (with the replies under them, other people's included, and the likes and reports on all of those, by cascade); and its `Talk` rows (with their threads).
5. It recounts the parents of step 1 that still exist: `PlayerReview.yesCount` and `noCount`; `Talk.likeCount` and `TalkReply.likeCount`; `Talk.replyCount` and `Talk.lastReplyAt`.

A purged maker's games go to Ruken as Slice 3 built, with their reviews and talks. During the 14-day wait nothing is deleted: the account's posts, votes, and likes are left out of every read (section 10), and the stored counts already say so.

---

## 10. Feature architecture, `root.ts`, layers, and words

```
prisma/schema/{social,reviews,talks}.prisma     the eleven new models and PostReportReason
src/lib/server/root.ts                          + sendLimits() over PRIVATE, with the stand-ins
src/lib/server/rate-limit.ts                    hit(key, rule, by = 1): a send to many friends counts each, at once
src/lib/machines/
  command.ts                                    + one state, queued, between idle and sending
  command-queue.ts                              taps made offline, in memory, sent in order when back
src/lib/ui/
  Tabs.svelte                                   equal columns in the glass form too
  ShareCard.svelte, ReviewCard.svelte, Stars.svelte, TalkRow.svelte, Reply.svelte   each changed by one unit
src/lib/words/
  {actions,sends,gamepage,reviews,talks,you}/{shape,en,index}.ts   one folder a unit, as maker/ and profiles/ are
src/params/{id,post,index}.ts                   a cuid2 id; review | answer | talk | reply; both registered in index.ts
src/features/play/
  played.ts                                     playedBy, playedSecondsOf (with its read in the play repository)
src/features/actions/
  commands.ts, fingerprint.ts, marks.ts, follows.ts, game-follows.ts, wishlist.ts, taste.ts, limits.ts,
  ports.ts, repository.ts (with receipted), actions.ts, actions.browser.ts (send, and one caller a command)
  PostReport.svelte                             Report on a review, an answer, a talk, or a reply (Unit F)
src/features/sends/
  friends.ts, send.ts, your-turn.ts, limits.ts, ports.ts, repository.ts, sends.ts, sends.browser.ts,
  SendCard.svelte
src/features/feed/
  repository.ts (+ soonGames), service.ts, feed.ts (the readers wired), TasteCard.svelte,
  FeedScreen.svelte, FeedOverlay.svelte, ClipInfo.svelte, FeedEnd.svelte, feed-events.ts,
  share.ts (You opens /me)
src/features/games/
  GamePageScreen.svelte, GameTop.svelte (Follow, the bell, Wishlist, Repost, the day: props and callbacks)
  repository.ts (New wishlists without the maker's own)
src/features/shell/
  Frame.svelte (You opens /me), consent-routes.ts
src/features/accounts/
  repository.ts (the purge's deletes; recountPostsOf in beginDeletion, cancelDeletion, finishDeletion)
src/features/profiles/
  MakerPageScreen.svelte (Follow)
src/features/reviews/
  rules.ts, score.ts, service.ts, votes.ts, answers.ts, reports.ts, ports.ts, repository.ts,
  reviews.ts, reviews.browser.ts,
  ReviewsTile.svelte, ReviewsGlance.svelte, ReviewForm.svelte, ReviewList.svelte
src/features/talks/
  rules.ts, service.ts, replies.ts, likes.ts, reports.ts, ports.ts, repository.ts,
  talks.ts, talks.browser.ts,
  TalksTile.svelte, TalkList.svelte, TalkThread.svelte, TalkForm.svelte, ReplyBox.svelte
src/features/you/
  you.ts, you.browser.ts                        (screens and their loads; no repository)
  YouScreen.svelte, LibraryScreen.svelte, OwnedScreen.svelte, MarkList.svelte, YourFeed.svelte
src/features/staff/
  PostCase.svelte, and the two new groups in ReportsList.svelte
src/features/studio/
  ReviewsRoom.svelte, TalksRoom.svelte, and their two tiles in GameHome.svelte
src/features/playtest/
  ports.ts, repository.ts, service.ts, playtest.ts (+ playtestsOf in Unit I, then + invite in Unit K)
  PlaytestersRoom.svelte (+ Your friends, Unit K)
cloudflare/worker.ts                            "0 * * * *": + "/jobs/sweep-commands"
src/routes/
  feed/followed, feed/your-turn                 (each gains a +page.server.ts: its first page and its words)
  g/[slug] (+ reviews-slot and talks-slot files), g/[slug]/reviews, g/[slug]/reviews/write,
  g/[slug]/talks, g/[slug]/talks/new, g/[slug]/talks/[talk=id], g/[slug]/talks/[talk=id]/change
  me, me/games, me/owned, me/feed, me/saved, me/liked, me/reposts, me/sent
  make/[game]/reviews, make/[game]/talks
  staff/reports/post/[kind=post]/[id=id]
  api/games/[slug]/{marks/[kind],follow,wishlist,taste,review,reviews,talks}/+server.ts
  api/makers/[handle]/follow, api/taste, api/friends, api/sends, api/your-turn/{remove,seen}
  api/commands/[id]/undo, api/me/feed/{learning,fresh,chips/[chip=id]}
  api/reviews/[review=id]/{helpful,report,answer/report}
  api/talks/[talk=id], api/talks/[talk=id]/{replies,like,report}
  api/replies/[reply=id], api/replies/[reply=id]/{like,report}
  api/make/[game]/reviews/[review=id]/answer, api/make/[game]/talks/[talk=id]/{pin,closed}
  api/make/[game]/playtesters/invite
  api/staff/posts/[kind=post]/[id=id]
  api/v1/games/[game]/{reviews/**,talks/**}
  jobs/sweep-commands
packages/ruken/                                 parity/{reviews,talks}.json unbuilt in Unit K; the commands, their words,
                                                and the rows built in Unit L (both after Unit N)
```

### Architecture rules (`tests/architecture.test.ts`)

- **Layers.** `LAYERS` today runs `games` → `play` → `feed` → `gamefiles` → `checks` → `profiles` → `playtest` → `studio` → `staff` → `pages`. This slice inserts five: `play` → **`actions`** → **`sends`** → `feed` → `gamefiles` → `checks` → `profiles` → `playtest` → **`reviews`** → **`talks`** → **`you`** → `studio` → `staff` → `pages`. A lower feature never imports a higher one. `actions` and `sends` sit under `feed` because the feed's server side reads marks, follows, and sends; `games` and `play` sit under all five, so the game page and the Play card are handed their social parts by the route (a prop or a snippet), the way Slice 4 hands the game page its playtest notes.
- **Where `Report` on a post lives, and how the game page gets its commands.** `PostReport.svelte` is in `src/features/actions/`, under `reviews`, `talks`, `studio`, and `staff`; each of those draws `Report` on a post and imports it from the actions browser barrel, and nothing under `actions` needs it. `games` and `play` sit under `actions` and can import none of this, so `src/routes/g/[slug]/+page.svelte` owns the game page's commands. It makes each Command with `actions.browser.ts`; hands `GamePageScreen.svelte` and `GameTop.svelte` the state as props (`following`, `updates`, `wishlisted`, `reposted`) and the taps as callbacks (`onfollow`, `onupdates`, `onwishlist`, `onrepost`, `onshare`); and passes the send card, the reviews slot, and the talks slot as snippets. Neither component imports a feature above `games`. `src/routes/play/[slug]` hands the Play card its glance and Write card the same way.
- **One owner for the shared test.** A directory in `LAYERS` that does not exist fails the test, so Unit A creates the five directories, each with its server barrel and its browser barrel (and nothing in them), and adds all five to `LAYERS` and to the barrel list in the same PR. No later unit edits `tests/architecture.test.ts`.
- **Prisma.** Only `src/features/<slice>/repository.ts` imports the generated client. `actions`, `sends`, `reviews`, and `talks` have exactly one each; `you` has none and reads through the barrels of `play`, `actions`, `sends`, and `playtest`.
- **`receipted`.** The actions server barrel exports it for other features' repositories to open their command's transaction with. A test fails when a file that is not a `repository.ts` imports it.
- **Writes to `User`.** The two columns `feedPersonal` and `feedResetAt` are written by the actions repository (inside the same transaction as the chips they go with) and by nothing else outside `accounts`; a test names them.
- **Root.** `src/lib/server/root.ts` imports no feature and stays the only file that names `PRIVATE`.
- **Existing rules kept.** `feed` and `play` still import nothing from `playtest`. `pendingDeletion` is still named in three files only. Nothing under `src/` imports `src/lib/ui/index.ts`. Only `src/features/shell/analytics.ts` touches device storage.
- **The feed's budget.** The two size tests stay as they are: under 153,600 bytes. To stay there with 3,743 bytes to spare (149,857 measured at `fc5d672`):
  - The feed's first load gains only the calls: `send`, the command callers, the queue, and the `soon` flag. Every card opens from a tap and is loaded then with `import()`: the taste card, the send card with its friends, the report card, and Slice 2's `ShareCard`, which moves out of the first load in Unit D.
  - **Words reach the feed four ways, and none of them is `en.ts`.** No unit of this slice adds to `src/lib/words/en.ts`, which every page's first load carries.
    - *Inside a card:* its words load with the card, from `src/lib/words/{actions,sends}/`.
    - *A tab's own plain words* (`No makers yet`, `Back to Fresh`, `That's all from your makers`; `Nothing sent to you yet`, `That's all your friends sent`, `Removed from Your turn`): picked on the server and sent as data. `src/routes/feed/followed/+page.server.ts` (Unit D) and `src/routes/feed/your-turn/+page.server.ts` (Unit E) each return `tabWords` from `load`, read from `src/lib/words/actions/` and `src/lib/words/sends/`; `FeedScreen` takes them from `page.data` and hands them to `FeedEnd` and the toast as props. They travel with the tab's own request, sit in no script chunk, and Fresh never carries them. The signed-out cards keep the words `en.ts` already has.
    - *A toast after the server's yes that takes a name* (`Stopped following <name>`, `We'll tell you when <game> comes out`): the tap that sends the command also starts the `import()` of its words module, and the toast is drawn when both have answered. If the words have not come inside the wait budget, the control still shows what the server saved and that toast is left out; nothing is drawn in half.
    - *A failed tap:* `Didn't save. Try again.`, `Didn't undo. Try again.`, `Undo`, and `That didn't send. Check your Wi-Fi or data, then try again.` are already in `en.ts`, with `Sent to <name>` and `Sent to 3 friends`, so a failure is always drawn, with no connection too.
  - **Two walks, not one (Unit A).** Today one helper, `imports()`, matches a static import and an `import()` alike, and every graph walk in `tests/architecture.test.ts` uses it. Unit A splits the traversal in two.
    - `imports()` stays as it is, static and dynamic together, for every rule about what code may ever run in a browser: the walk from each browser barrel that forbids `src/lib/server/`, a `repository.ts`, and Prisma; the layer rule; and the feed's existing bans on `playtest`, `gamefiles`, `profiles`, `checks`, `studio`, `staff`, and `src/lib/words/{maker,staff}/`. None is loosened: a card loaded at a tap may not reach server code either.
    - A second helper, `staticImports()`, leaves `import()` out, and one new test walks from `src/features/feed/feed.browser.ts` with it alone. By that walk `/feed`'s first load may not reach `src/features/{sends,reviews,talks,you}/`, `src/lib/words/{actions,sends,gamepage,reviews,talks,you}/`, `src/features/feed/TasteCard.svelte`, `src/features/actions/PostReport.svelte`, or `src/lib/ui/{ShareCard,ReportCard}.svelte`.
    - An `import()` is where the first load ends. So `import("./TasteCard.svelte")` and `import("../sends/sends.browser.ts")` in `FeedScreen.svelte` pass the new test, and are still walked by the old ones. With one traversal for both, either the lazy cards would fail the first-load test or a lazy import of server code would pass the boundary test.
  - Units D and E each write the measured number, before and after, in their PR.
- **Consent.** `consent-routes.ts` names its `show` pages by route id and has no rule for the family under `/make/[game]/`. Unit A adds to `show` in `src/features/shell/consent-routes.ts`: the family `/me/**` (beside `/me` and `/me/link`, already there); the family `/g/[slug]/**`; the two Studio rooms by name, `/make/[game]/reviews` and `/make/[game]/talks`, as every other room is named; and the staff case `/staff/reports/post/[kind=post]/[id=id]`. `/feed/followed` and `/feed/your-turn` are already `show`, and `/api/` and `/jobs/` are already `machine`. In `tests/features/shell/consent-routes.test.ts` Unit A asserts each new address by name (`consentRoute("/make/[game]/reviews")` is `show`, and so on for one address of each family), without asking that the route exists yet, since the pages come with later units. The test's own loop then holds every route a later unit adds to the class its address implies, so no later unit edits either file.
- **Origin and `no-store`.** The architecture test's list of paths that must answer the `Origin` check with `no-store` is turned round in Unit A: every mutating handler under `src/routes/api/` must, except a named list of the older handlers that do not today. Every handler of this slice therefore starts with the statement of section 1.1, and the test fails on one that does not.
- **Ids before Postgres.** `src/params/id.ts` matches a cuid2 (`^[a-z][a-z0-9]{23}$`) and `src/params/post.ts` the four kinds, each a bare `match` that imports nothing, since Kit loads every matcher on `/feed`. Unit A registers both in `src/params/index.ts`'s `defineParams`, beside `at` and `question`; without that line `[review=id]` names a matcher the router does not have. So a malformed address is a `404` from the router, and every seeded id an address names is in that shape (section 9.2). A test reads every new `+server.ts` and fails when a `[slug]` or `[handle]` is used before `slugProblem` or the handle rule has passed it.

### Security invariants

Each is a test, named in section 13, and each is in Neon's review of every unit:

1. **Origin first.** No mutating handler reads a cookie, a session, a body, or Postgres before the strict `Origin` check, and none lets a request with no `Origin` through.
2. **Nothing cached.** Every answer of every handler and every signed-in page of this slice is `cache-control: no-store`; the public reads of reviews and talks are too, because they carry the viewer's own vote, like, and post.
3. **`404` or `403`, never a hint.** The table of section 1.1 holds for every address. A post Ruken took down, a game the viewer's age may not see, and another person's Your turn are the same `404` as an address that never existed.
4. **Shapes before Postgres.** A slug, a handle, an id, a kind, a sort, a cursor, and an `Idempotency-Key` are each checked for shape before any query. A cursor is opaque to the browser and is checked again when read.
5. **No I/O inside a transaction.** No transaction of this slice waits on R2, `fetch`, the private Worker, the rate limiter, or the mailer. The send limits are read and counted before the transaction opens; faces are addresses the browser fetches. No handler of this slice writes to R2 at all, and the rule binds whatever later adds a picture to a talk: the upload first, then the transaction, then a failed row's file deleted outside it.
6. **A reporter is never named.** No read used by a maker, a writer, or a staff list selects a report's `userId`; the staff case shows reason, note, and time. A report's row goes with its reporter's account and with its post.
7. **A sender learns nothing.** No answer or list tells a sender whether a send was seen, removed, or hidden by the friend's age.
8. **An account that is leaving.** A session in its 14-day wait is `viewer = null` on every address here. Every read of reviews, answers, talks, replies, votes, likes, and friends leaves out a row whose account's `status` is not `active`, and a reply under one that is out of view, so their posts are gone from view at once and are deleted at the purge. The five stored counts mean rows in view (section 9.3) and are recounted when the wait begins, when it is cancelled, at the purge, and at a staff take-down, so a list and the number beside it never disagree, and a person who comes back finds every count as it was.
9. **Ids belong to their caller.** A receipt is found only by `(userId, id)`; an id another person used is unknown to this one; undo reads the receipt the same way. Nothing a browser sends is trusted for what to put back.
10. **No free text where it is not needed.** A receipt, a log line, and an error report hold no review, talk, reply, note, or handle. `feed-events.ts` gains `followed` and `sent`, with a kind or a count and nothing that names a person.
11. **Ages.** Two rules, each in its place. A feed list (Fresh, Followed, Your turn, and the Wishlist clips among them) goes through the feed's `canList(rating, ageBand)`: no `age_18` game for anyone, and no `age_16` game for `under16`. A game's page, and every command and private list that names a game (a mark, a follow, a wishlist, a send, a review, a talk, the You page's lists), goes through `visibleAges(viewer)`. No feed read uses `visibleAges` where `canList` belongs. An under-18 writer's face is not shown. Taste and Your feed follow the parent's yes Slice 3 built.
12. **Limits.** Every command has a limit under an `api:` key with the caller's id: marks, follows, wishlist, taste, votes, and likes 300 an hour together; sends by `sendLimits()`; reviews, talks, replies, and reports as sections 7 and 8 say.

### State attributes (`data-state`)

Every screen, form, card, and moving part writes its state; no journey sleeps or waits on a clock.

- `ActionRail`, per action (`data-action`): `off | on | queued | sending | failed`. `FollowButton`: `rest | saving | failed`, with `data-following`. The bell: `off | on | saving | failed`. `PlayButton`: `rest | busy | failed`, with `data-kind`.
- `TasteCard`: `loading | ready | saving | failed | not-learning`, each row with `data-direction` (`none | more | less`).
- `SendCard`: `loading | signed-out | no-friends | nobody | one | several | all | sending | sent | failed | undoing | undone`.
- `FeedScreen`, with `data-tab`: `loading | ready | empty | end | signed-out | failed`. The tab bar's Your turn item: `data-new`. A Your turn clip: `shown | removing | removed | remove-failed | undoing`.
- `YouScreen`, `LibraryScreen` (with `data-tab`), `MarkList`: `loading | ready | empty | failed`. `YourFeed`: `ready | saving | failed | starting-fresh | fresh | undoing | waiting-for-parent`.
- `ReviewsTile` and `ReviewsGlance`: `loading | failed | none | short | scored`, with `data-mine`. `ReviewForm`: `cant-yet | blank | starred | no-stars | posting | failed | changing | deleting`. `ReviewList`: the Loader's states, with `data-sort`. Helpful: `none | yes | no | saving | failed`.
- `TalksTile`, `TalkList`: the Loader's states, with `data-sort`. `TalkThread`: `loading | ready | no-replies | closed | gone | failed`. `TalkForm`: `blank | no-title | posting | failed | changing`. `ReplyBox`: `signed-out | cant-yet | closed | rest | replying | changing | sending | failed`.
- `PostReport`: `rest | sending | failed | thanks`. Staff's `PostCase`: `ready | deciding | decided | conflict | failed`.
- `ReviewsRoom`, `TalksRoom`: `loading | ready | empty | failed`; an answer: `rest | writing | saving | saved | failed`; a pin and a close: `off | on | saving | failed`.

---

## 11. Acceptance criteria

Each is proven by automated tests unless it says "the owner":

1. **Commands:** every mutating handler of this slice but `/undo` and `/seen` refuses a missing or malformed `Idempotency-Key`; a `DELETE` is accepted with no body and no `content-type`, and no `DELETE` reads one; the same id twice saves once and answers the same; two requests with the same id at the same moment save once; the same id with a different body is `409`; one person's id is unknown to another; a refusal leaves no receipt; the sweep deletes receipts past 24 hours and nothing newer; undo puts back exactly what a send, a Remove, and `Start my feed fresh` changed, once; a tap made offline shows `queued` and is sent once, with its first id, when the connection is back.
2. **Like, Save, Repost:** each goes on and off at the server's yes with its count; a failure goes back with the toast; a game not live or outside `visibleAges` is `404`; a maker can mark their own game; a friend's like shows their face on the clip and a repost shows to nobody else.
3. **More or less like this:** the card loads at the tap with what was picked before; More removes Less and the other way; the value is worked out on the server; it is `409` while the feed is not learning and `403` on the caller's own game; `Report this game` sends Slice 4's report and, with the switch on, keeps `less` of the game and takes the clip out of the feed.
4. **Follow:** following and unfollowing a maker from a clip, the game page, and the maker's page, with Undo; an unlisted or unknown page is `404` and the caller's own is `403`; the bell follows and unfollows a game with its toasts and writes nothing else.
5. **Followed, and the tabs:** Followed shows only clips from followed makers, with its empty, end, and signed-out states; a swipe, a trackpad swipe, the shoulder buttons, and the arrow keys each move between the three tabs at all four layouts and never change the clip; the three items of the top bar measure the same width at all four layouts.
6. **Friends and sends:** only two accounts that follow each other are friends; a send to one, several, and all writes one row a friend and answers the count; a send that names anyone who is not a friend is `403` and writes nothing; a game already sent changes nothing; the limits answer `429`; Undo deletes only the rows that command made; the card shows every drawn state, and the link, the sheet, and the QR code for someone signed out or with no friends.
7. **Your turn:** it lists what friends sent, one clip a game with the senders' faces, newest first; a sent game is listed only when Fresh could list it (never an `age_18` game for any age band, never an `age_16` game for `under16`, never one with no rating, no one line, or no live pull) and the sender's answer does not differ; the dot shows until the tab is opened; Remove takes the clip away only after the server's yes, a failed Remove leaves it, Undo brings it back, and a later send of the same game shows again; the sender's Sent list is the same before and after a Remove.
8. **Wishlist and a game not out:** a live game with a future day shows in the three tabs with `Wishlist` and no control that starts a play, `Enter` and the gamepad's main button included, which send Wishlist; `soonGames()` lists nothing that `liveGames()`'s other conditions or `canList` would refuse; `mayPlay`, search, `more`, and the maker page's tiles behave exactly as Slice 4's tests say, with those tests unedited; the day shows on the game page and on no clip; Wishlist goes on and off with its toasts and Undo, is `409` to put on once the game is out, and is counted in Studio's `New wishlists` without the maker's own (a `.pg.ts` test); at the moment a game comes out its page offers Play; a maker, a staff member, and a playtester keep their own button.
9. **The You page:** `/me` and its rooms refuse a signed-out visitor; Keep playing and Played show hours equal to `countedMs` over the seeded beats, leaving out `own_game` and `staff`; the Wishlist tab shows the day or `Out now`; Playtests shows an invite and an ask; Saved, Liked, Reposts, and Sent each list the right games and their empty state; What you own shows its empty page; Your feed shows chips, takes one off, turns learning off and on, refuses a person under 18 with no parent's yes, and starts fresh with an Undo that restores every chip.
10. **Writing a review:** it is refused before 900 counted seconds, for the game's maker, and for a game the caller cannot see; the countdown shows the minutes left; stars alone are enough; a second write changes the one review and sets `· changed`; Delete removes it with its votes, answer, and reports at once; a review written on playtest time alone is marked for good; the database refuses a sixth star, a 501st character, and 899 seconds.
11. **Reading reviews:** the score, count, `would tell a friend` share, and each bar equal their queries over the seeded reviews; under three reviews show `No score yet`; the four sorts order as section 7.3 says and page by ten; a Helpful vote goes on, changes, and comes off, never on the caller's own review, and the two counts equal the votes after concurrent taps; the Play card's glance shows at most four with no Helpful and no Report; a review taken down, or whose writer is leaving, is in none of them.
12. **Talks:** a person who has not played cannot start a talk or reply, and the maker can; a talk, a reply, and a reply to a reply are written, changed, and deleted by their writer only; a reply under a second-level reply lands under the first; a closed talk refuses a reply with `409`; pinned talks lead `Busy now`; the three sorts order and page as section 8.1 says; likes go on and off and equal their rows; deleting a talk deletes its thread.
13. **Reports and staff:** each of a review, an answer, a talk, and a reply is reported, changed, and taken back, the taking back with no body, at an address of its own; the caller's own is `403`; the limits are shared with game and page reports; the staff list groups them with no reporter anywhere in the page or its data; `Leave it up` and `Take it down` do what section 8.4 says, a changed post answers `409`, and everyone but those staff roles gets `404`; a post taken down is seen only by its writer, marked; a reply taken down takes the replies under it out of every list, out of `replyCount`, and out of `lastReplyAt`, and no case is left in the staff list for a post out of view.
14. **The maker's side:** a maker answers and changes one answer per review, pins, closes, and reopens a talk, and replies with the `Maker` mark; another maker's game is `404`; a maker cannot hide or delete a review or a reply by any address; a friend invited from the Playtesters room appears in that friend's library, and a handle that is not the maker's friend is `403`; the real `packages/ruken` CLI runs `reviews`, `reviews answer`, `reviews report`, `talks`, `talks start`, `talks pin`, `talks close`, and `talks report` against the built app, every one has a parity row that is built, the friend invite has its `not-carried.json` entry, `tests/packages/ruken-parity.test.ts` is green at Unit K's merge and at Unit L's, and V1's golden test is unchanged.
15. **Migrations, seed, pins, and the purge:** the three migrations apply, roll back, and reapply on CI Postgres; the schema matches the migrations; every CHECK of section 9.1 refuses what it should; the 31 V1 migrations, Slice 3's and Slice 4's migrations, and every pinned file are byte-equal; the seed runs twice the same, never updates or deletes one of the 14 append-only tables, and still refuses a real account; every seeded id an address names matches the `id` matcher; purging an account deletes every row of section 9.3, leaves no report on an answer that is gone, and leaves all five stored counts equal to `countsInView`, as do `beginDeletion`, `cancelDeletion`, and a staff take-down of a reply.
16. **Security:** each of the twelve invariants of section 10 has its test, and all pass.
17. **Architecture, layouts, access, edges, and budgets:** the layer, barrel, Prisma, root, origin, consent, storage, and no-`ui/index.ts` checks pass; the first-load walk follows static imports only and passes with the lazy cards in place, while the server, repository, and Prisma walks still follow `import()`; all four layouts on Chromium and macOS WebKit show no overlap or overflow, and every new card and sheet story also passes the catalogue at `360x540` and `844x320`; keyboard and gamepad reach every control, with the ring only for them; leaving mid-request, a slow or failed network, `360x640`, and WebKit are each covered; `/feed` stays under 153,600 bytes compressed in every unit.
18. **Reviews and gates:** every unit merges on Neon's independent code review, and every UI unit also on Opus's visual design review of the PR preview at real device sizes; no merge waits for the owner's Gate 5 sign-off (standing instruction, 2026-12-19 00:44 UTC). The owner still gives each explicit yes of Gate 4 before the step it covers, gives the words of Gate 6 or leaves the defaults, and walks the slice-end preview; what the owner changes then is a follow-up unit.

---

## 12. Plan: ordered PR-sized units

Twelve units, each one branch and one PR with a playable preview link, written by **Astra**, reviewed independently by **Neon** against `REVIEW.md`, with UI units also reviewed at real device sizes against the mockups by **Opus**, and merged with a merge commit once those reviews pass and `gate` is green, with no wait for an owner sign-off on a screen (Gate 5). Slice 4's Unit M is merged; no unit starts before its Unit N (PR 138) is merged too (the queue row: waits on slice 4 merged). Units run in parallel only where the graph allows (owner, 2026-12-12 14:01 UTC). The graph is cut so that parallel units own different files: every file below has one owner at a time, and a file two units both change is on an edge between them.

```mermaid
flowchart LR
  A[Unit A: Migrations, seed, purge, rules] --> B[Unit B: Commands & actions core]
  B --> C[Unit C: Sends core & the send card]
  B --> D[Unit D: Feed actions, Followed, Wishlist, tabs]
  C --> E[Unit E: Share to friends, Your turn, Remove]
  D --> E
  B --> F[Unit F: Game page & maker page actions]
  C --> F
  B --> I[Unit I: The You page]
  C --> I
  D --> I
  F --> G[Unit G: Reviews]
  F --> H[Unit H: Talks]
  G --> J[Unit J: Staff: reports on posts]
  H --> J
  G --> K[Unit K: The maker's side in Studio]
  H --> K
  C --> K
  I --> K
  E --> L[Unit L: /api/v1, the CLI & the last sync]
  I --> L
  J --> L
  K --> L
```

Widest moments: `C` beside `D`; then `E`, `F`, and `I`; then `G` beside `H`; then `J` beside `K`; then `L`.

Why each edge is there, so no unit starts with code missing upstream:

- `B --> C`, `B --> D`, `B --> F`, `B --> I`: `receipted`, `send`, the queue, the mark, follow, wishlist, and taste services, and `played.ts` are Unit B's.
- `D --> E`: both write `FeedScreen.svelte` and the feed's service.
- `C --> F`: the game page's Share uses `SendCard`.
- `D --> I`: Unit D turns `You` to `/me` in the three files that name it (section 6.1), and Unit I's journey taps it. Between the two merges `/me` still answers `303` to `/settings`.
- `F --> G` and `F --> H`: Unit F lands the two slots on the game page (below) and `src/features/actions/PostReport.svelte`; G then also writes `GameTop.svelte`'s review stat, after F.
- `C --> K`: `Your friends` in the Playtesters room reads the sends barrel.
- `I --> K`: both write `src/features/playtest/{ports,repository,service}.ts`, Unit I the read of one player's playtests and Unit K the invite, and Unit K's journey ends in Unit I's library.
- No `G --> H`: they share no file. Each fills its own slot.

**Files that looked shared, and their one owner at a time.**

- **`src/features/playtest/`.** It has no `invite` action and no read of one player's playtests today. Unit D edits nothing there: a Wishlist clip's `Play`, `Playtest`, or `Start playtesting` comes from the badges `src/routes/feed/viewer.server.ts` already asks the playtest barrel for. Unit I adds `playtestsOf` (`ports.ts`, `repository.ts`, `service.ts`, `playtest.ts`). Unit K, after I, adds `invite` to the same files and `Your friends` to `PlaytestersRoom.svelte`.
- **`You` opens `/me`.** Unit D alone, in `FeedScreen.svelte`, `src/features/feed/share.ts`, and `src/features/shell/Frame.svelte`. Unit E, after D, does not touch those lines; Unit I edits none of the three and only replaces the redirect in `src/routes/me/+page.server.ts`. No unit but D edits `share.ts` or `Frame.svelte`.
- **`src/features/games/repository.ts`.** Unit B alone, for the `New wishlists` count.
- **`src/features/actions/`.** Unit B; then Unit F for `PostReport.svelte` and its line in `actions.browser.ts`. No unit beside F edits that barrel.
- **`src/lib/server/rate-limit.ts`.** Unit C alone, for `by`.
- **`src/routes/feed/`.** Unit D owns `followed/` and `viewer.server.ts`; Unit E, after D, owns `your-turn/`.
- **`packages/ruken/parity/` and `tests/packages/ruken-parity.test.ts`.** Unit K, then Unit L.

**The game page's two slots.** So that Reviews and Talks can be built side by side, Unit F gives `GamePageScreen.svelte` two snippet props and gives the route four small files it calls: `src/routes/g/[slug]/reviews-slot.server.ts` and `ReviewsSlot.svelte`, and the same two for talks, each returning and drawing nothing. Unit G owns the first pair from then on and Unit H the second; neither edits the route's `+page` files or the other's pair.

| # | Unit | Waits on | Owns | Proves |
|---|---|---|---|---|
| **A** | Migrations, the seed, the purge, and the rules | this spec; Slice 4's N merged (M is); Gate 4 before merge | the three migrations, their rollbacks, and `tests/scripts/slice5-migrations.pg.ts`; `prisma/schema/{social,reviews,talks}.prisma` and the back-relations in `accounts.prisma` and `games.prisma`; `scripts/seed-preview.ts` (every row of section 9.2, with the cuid2-shaped ids), `tests/scripts/seed.test.ts`, and `tests/scripts/seed.pg.ts` (the `listed: true` assertion and the longer `TABLES`); in `src/features/accounts/repository.ts`, the deletes and their order in `finishDeletion` and `recountPostsOf` in `beginDeletion`, `cancelDeletion`, and `finishDeletion` (section 9.3), with `countsInView` in the tests; `tests/architecture.test.ts` (the five layers and barrels, the turned-round `no-store` rule, the split into `imports()` and `staticImports()` with the new first-load walk, the `receipted` and `User`-column rules); the five feature directories with their two barrels each; `src/features/shell/consent-routes.ts` and `tests/features/shell/consent-routes.test.ts` (`/me/**`, `/g/[slug]/**`, `/make/[game]/reviews`, `/make/[game]/talks`, the staff case); `src/params/{id,post,index}.ts`; one heading per unit in `docs/superpowers/features.md` | 15, 17 (rules) |
| **B** | Commands and the actions core | A | `src/features/actions/*`; `src/lib/machines/command.ts` and `command-queue.ts`; `src/features/play/played.ts` with its read and barrel line; `src/lib/words/actions/`; `api/games/[slug]/{marks/[kind],follow,wishlist,taste}`, `api/makers/[handle]/follow`, `api/taste`, `api/commands/[id]/undo`, `api/me/feed/**`; `/jobs/sweep-commands` and its line in `cloudflare/worker.ts`; the `New wishlists` count in `src/features/games/repository.ts`, without the maker's own | 1, and the server half of 2, 3, 4, 8, 9 |
| **C** | Sends core and the send card | B *(beside D)* | `src/features/sends/*` with `SendCard.svelte`; `src/lib/ui/ShareCard.svelte` (with the follow-up of `plan.md` line 249: a picked friend outside the first five keeps a face); `sendLimits()` in `src/lib/server/root.ts`; the optional `by` of `hit` in `src/lib/server/rate-limit.ts`, with its test; `src/lib/words/sends/`; `api/friends`, `api/sends`, `api/your-turn/{remove,seen}`; stories | 6 (all but the feed) |
| **D** | Feed actions, Followed, Wishlist on the feed, and the tabs | B *(beside C)* | `src/features/feed/{feed.ts,service.ts,repository.ts,TasteCard.svelte,FeedScreen.svelte,FeedOverlay.svelte,ClipInfo.svelte,FeedEnd.svelte,feed-events.ts}` (the readers wired, `soonGames` sharing `liveGames`'s query, the rail, Follow, the taste card with Report, the lazy cards, `Enter` on a Wishlist clip); `You` opens `/me` in `FeedScreen.svelte`, `src/features/feed/share.ts`, and `src/features/shell/Frame.svelte`; `src/routes/feed/followed` with its `+page.server.ts` and `src/routes/feed/viewer.server.ts`; `src/lib/ui/Tabs.svelte`; the rewritten feed half of Slice 4's criterion-8 tests; stories and journeys | 2, 3, 4 (the feed), 5, 8 (the feed) |
| **E** | Share to friends, Your turn, and Remove | C, D *(beside F, I)* | the feed's send wiring and Your turn in `FeedScreen.svelte`, `service.ts`, and `feed.ts` (after D); `src/routes/feed/your-turn` with its `+page.server.ts`; the dot; Remove and its Undo; stories and journeys | 6 (the feed), 7 |
| **F** | Game page and maker page actions | B, C *(beside E, I)* | `GamePageScreen.svelte` and `GameTop.svelte` (Follow, the bell, Wishlist, Repost, Share, the day lines); `src/routes/g/[slug]/+page*` (the page's commands, handed down as props, callbacks, and snippets) and the four slot files; `src/features/actions/PostReport.svelte` with its line in `actions.browser.ts`; `MakerPageScreen.svelte` and `src/routes/[handle=at]` (Follow); `src/lib/words/gamepage/`; stories and journeys | 4 (the pages), 8 (the game page) |
| **I** | The You page | B, C, D *(beside E, F)* | `src/features/you/*`; `src/routes/me/**` (the redirect to Settings goes; `/me/link` stays as it is); `playtestsOf` in `src/features/playtest/{ports,repository,service,playtest}.ts`; `src/lib/words/you/`; stories and journeys. Not the menu bar's `You`, which is Unit D's | 9 |
| **G** | Reviews | F *(beside H)* | `src/features/reviews/*` (with the staff's and the maker's service functions); the reviews slot pair; `GameTop.svelte`'s review stat (after F); `src/routes/g/[slug]/reviews/**`; `src/features/play/PlayCard.svelte` and `src/routes/play/[slug]` (the glance and the Write card); `src/lib/ui/{ReviewCard,Stars}.svelte`; `src/lib/words/reviews/`; `api/games/[slug]/{review,reviews}`, `api/reviews/**`; stories and journeys | 10, 11, 13 (reviews) |
| **H** | Talks | F *(beside G)* | `src/features/talks/*` (with the staff's and the maker's service functions); the talks slot pair; `src/routes/g/[slug]/talks/**`; `src/lib/ui/{TalkRow,Reply}.svelte`; `src/lib/words/talks/`; `api/games/[slug]/talks`, `api/talks/**`, `api/replies/**`; stories and journeys | 12, 13 (talks) |
| **J** | Staff: reports on posts | G, H *(beside K)*; Gate 5: Opus's design review, no owner wait | `src/features/staff/{PostCase.svelte,ReportsList.svelte,views.ts,staff.ts}`; `src/routes/staff/reports/post/**`; `api/staff/posts/**`; its words in `src/lib/words/staff/`; stories and journeys | 13 (staff) |
| **K** | The maker's side in Studio | G, H, C, I *(beside J)* | `src/features/studio/{ReviewsRoom,TalksRoom}.svelte` and the two tiles in `src/features/studio/GameHome.svelte`; `src/routes/make/[game]/{reviews,talks}`; `api/make/[game]/{reviews,talks}/**`; the `invite` action in `src/features/playtest/{ports,repository,service}.ts` (after I), `Your friends` in `PlaytestersRoom.svelte`, and `api/make/[game]/playtesters/invite`; `packages/ruken/parity/{reviews,talks}.json` with `"built": false`, the invite's entry in `packages/ruken/parity/not-carried.json`, and the named allowance in `tests/packages/ruken-parity.test.ts` (section 8.6); its words in `src/lib/words/maker/`; stories and journeys | 14 (the rooms) |
| **L** | `/api/v1`, the CLI, and the last sync | E, I, J, K; Gate 4 for an npm publish | `src/routes/api/v1/games/[game]/{reviews,talks}/**`; the new command and word files in `packages/ruken/`, with any pinned file that must change leaving `FROM_V1` here; `packages/ruken/parity/{reviews,talks}.json` flipped to `"built": true` with their `mcp` names, and Unit K's allowance taken out of `tests/packages/ruken-parity.test.ts`; the CLI and MCP journeys; the last `features.md` check and the `plan.md` sync, with the new queue row of section 14.2 | 14 (the CLI), 17 |

Criterion 16 is every unit's: each lands the tests of the invariants its handlers touch.

### Review focus

- **Neon (code, security, tests):**
  - **A:** no earlier migration and no pinned file changes by a byte; no migration touches a row; each CHECK refuses its bad row; the rollbacks use no `CASCADE`; the seed never updates or deletes an append-only table and never names a `PlayBeat` id; the purge deletes every new row, leaves no report on an answer that is gone, and recounts; a wait that begins and is cancelled leaves all five stored counts as they were; the static-only walk is used by the first-load test alone and no boundary walk lost `import()`; every seeded id an address names matches the matcher, and both matchers are registered; the turned-round `no-store` rule lists only handlers that existed before.
  - **B:** the receipt and the effect commit or fail together; two requests with one id cannot both run the effect; a receipt holds no free text; another person's id is never found; undo trusts only the receipt; the sweep cannot delete a fresh receipt; the queue sends each tap once and never to the device's storage.
  - **C, E:** a send to a non-friend writes nothing and answers the same for a stranger, the caller, and no such handle; the friend's age is not asked at the send; Remove deletes nothing and the sender's lists cannot tell; the limits are counted before the transaction, and `by` is one statement; Your turn lists through `liveGames`, `soonGames`, and `canList`, never `visibleAges`.
  - **D, F:** `liveGames` and `mayPlay` are unchanged and Slice 4's other criterion-8 tests are unedited; `soonGames` shares `liveGames`'s conditions and goes through `canList`; no Wishlist clip can start a play, by a tap, `Enter`, or the gamepad; no clip carries a release day; `You` reaches `/me` or its redirect and never a missing page; the first load holds no card; the budget number is in the PR.
  - **G, H:** the 15 minutes are counted on the server from beats, never from the browser; the maker cannot review; counts are recounted under a lock; every read leaves out a hidden post, a leaving writer, and a reply under either; a `DELETE` reads no body; a reply cannot attach across talks or go two steps deep; no read selects a reporter.
  - **I:** every `/me` address refuses a signed-out visitor and is `no-store`; Sent reads nothing about the friend; Undo of a fresh start restores only what its own receipt holds.
  - **J, K:** every staff address is `404` to non-staff and every maker address `404` on another's game; a maker has no path that hides or deletes a player's post; a decision on a changed post is `409`; a take-down of a reply recounts its talk and leaves no case behind; an invite to someone who is not a friend is `403` and writes nothing; the parity test's allowance names only the two unbuilt files.
  - **L:** only new CLI files, or a pinned file that leaves `FROM_V1` in this PR; no parity row is left unbuilt and the allowance is gone; V1's golden is unchanged; the MCP prints no key.
- **Opus (against the approved mockups, Chromium and WebKit, four layouts; for a Gate 5 screen, against the nearest approved mockup and the library, where Opus's pass is the design gate and no owner sign-off is awaited):**
  - **C, E:** `feed-a-reels.html#share`, `#friends`, `#ways`, the QR code, `#yourturn`, `#yourturnempty`, `#yourturnout`, `#yourturn.removed`.
  - **D:** the rail on and off, `#tapped.nosave`, `#taste`, `#taste.less`, `#followed`, `#followedempty`, `#followedout`, `#followed.unfollowed`, `#soon`, `#soon.wished`, `#report`, `#reported`, and the top bar's three equal items.
  - **F:** `game.html` head with Follow and the bell, `#soon`, `#soon.wished`, `.unwished`, `.wishfail`, `#soon.today`, `#ruken.outnow`, `#ruken.news`, `.newsoff`; `profile.html#maker` with Follow.
  - **G:** `game.html#write` in every state, `#reviews` with each sort, the tile with bars, `.cantreview`; `play.html` Reviews and Write cards.
  - **H:** `game.html#talks`, `#thread` with `.closedbar` and signed out, `#newtalk`, the reply box as a whole page on a phone, `#report` with `.onrev` and `.ontalk`.
  - **I:** `profile.html`'s `Only you see this` part, `#glibp` with its three tabs, `#ownedp`, `#feedp` and its fresh and parent states.
  - **J:** `staff.html#reports` and `#report1`, for a post.
  - **K:** `studio.html#r-reviews`, `#r-talks`, `#invitepl`.

---

## 13. Verification matrix and feature map

| What | Where | How |
|---|---|---|
| Lint, types, words, tokens | every unit | `pnpm lint`, `pnpm check`, `git diff --check` |
| Pure rules with fakes: `fingerprint.ts`, `command.ts`, `command-queue.ts`, `marks.ts`, `taste.ts`, `friends.ts`, `send.ts`, `your-turn.ts`, `played.ts`, the reviews' `rules.ts` and `score.ts`, the talks' `rules.ts`, `tabs.ts` | Bun | `bun test` (injected clock and ids, no network) |
| Layers, barrels, origin and `no-store`, consent, storage, ids before Postgres and the registered matchers, `receipted` only in repositories, the feed's two walks (first load by static imports; server, repository, and Prisma by static and dynamic), the seeded ids' shape, V1 pins, the CLI golden and parity, the feature map | Bun | `bun test` |
| Migrations forward, back, and forward; every CHECK; schema parity; receipts under concurrent requests; undo; the sweep; counts under concurrent votes, likes, and replies; friends and sends; Your turn with a removal and a later send; the not-out reads beside Slice 4's; hours from beats; the 15 minutes; hidden posts and leaving writers; the five stored counts against `countsInView` after a wait begins, is cancelled, and ends in the purge, and after a take-down; `hit` with `by`; `New wishlists` without the maker's own; `soonGames` and Your turn against `canList` for each age band; reports with no reporter read; the purge; the seed twice; the real CLI | Postgres | `pnpm test:pg` |
| New and changed blocks (`Tabs`, `ShareCard`, `SendCard`, `TasteCard`, `ReviewCard`, `Stars`, `ReviewForm`, `ReviewsTile`, `ReviewsGlance`, `TalkRow`, `Reply`, `TalkForm`, `ReplyBox`, `PostReport`, `YouScreen`, `LibraryScreen`, `YourFeed`, `PostCase`, `ReviewsRoom`, `TalksRoom`) | Storybook, Chromium and macOS WebKit | `pnpm stories`: every story at `360x640`, `820x1180`, `844x390`, and `1440x900`, and every card and sheet also at `360x540` and `844x320` |
| The journeys below | Chromium (Linux) and WebKit (macOS), four layouts | `pnpm journeys`: the built app on `wrangler dev`, local Postgres, the seed; state waits within `WAIT_BUDGET_MS`; the four edge cases (leaving mid-request, a slow network, a failed network, `360x640`) |
| Build and size | every unit | `pnpm build`; `/feed` first-load script under 153,600 bytes compressed, with the number in the PR for Units D and E |
| Preview and landscape tablets | every PR | the PR's preview link walked at real sizes on Chromium and macOS WebKit, with `1024x640`, `1080x660`, `1133x590`, and `1024x520` checked there in review as `REVIEW.md` says |

### Journeys for `docs/superpowers/features.md`

Each line is added in the PR that adds its test (the feature-map test fails on a line with no test), under the heading Unit A made for that unit.

Under **Actions on a clip (slice 5)**:
- Like, Save, and Repost save once and go back when they fail: `tests/journeys/feed-actions.pw.ts` › `a player likes, saves, and reposts a clip, a failed save goes back, and a double tap saves once`
- A tap made offline goes through when the connection is back: `tests/journeys/feed-actions.pw.ts` › `a like made with no connection waits and is saved once when the connection returns`
- More or less like this, and Report this game: `tests/journeys/feed-actions.pw.ts` › `the taste card keeps more and less of a game and its maker and reports the game`
- A signed-out tap asks to sign in: `tests/journeys/feed-actions.pw.ts` › `a signed-out visitor tapping Like is asked to sign in and the like is kept after`

Under **Follow, Followed, and the tabs (slice 5)**:
- Follow a maker and see their clips in Followed: `tests/journeys/feed-followed.pw.ts` › `a player follows a maker from a clip, finds their games in Followed, and unfollows with Undo`
- Followed's empty, end, and signed-out states: `tests/journeys/feed-followed.pw.ts` › `Followed shows No makers yet, the end card, and the sign-in card`
- The tabs swipe sideways and are the same size: `tests/journeys/feed-followed.pw.ts` › `a sideways swipe, the shoulder buttons, and the arrow keys move between three equal tabs`

Under **Sends and Your turn (slice 5)**:
- Send a game to friends: `tests/journeys/feed-send.pw.ts` › `a player sends a game to one friend and to all friends, undoes one, and sees it didn't send with no connection`
- Share with no friends or signed out: `tests/journeys/feed-send.pw.ts` › `Share offers the link, more ways, and the QR code to a visitor and to a player with no friends`
- Your turn, the dot, and Remove confirmed by the server: `tests/journeys/your-turn.pw.ts` › `a friend's game shows in Your turn with a dot, Remove takes it away only at the server's yes, and Undo brings it back`
- An 18+ game sent to an under-18 friend never shows: `tests/journeys/your-turn.pw.ts` › `a game a friend's age may not see is left out of their Your turn`

Under **Wishlist and the game page's actions (slice 5)**:
- Wishlist in place of Play on the feed: `tests/journeys/feed-wishlist.pw.ts` › `a game not out yet shows Wishlist on its clip with no day and cannot be played`
- Wishlist, the day, and coming out on the game page: `tests/journeys/game-actions.pw.ts` › `a game page shows Comes out with Wishlist, takes it off with Undo, and offers Play when the day arrives`
- Follow, the bell, and Repost on the game page: `tests/journeys/game-actions.pw.ts` › `a player follows the maker, turns the game's updates on and off, and reposts from the game page`
- Follow on a maker's page: `tests/journeys/game-actions.pw.ts` › `a player follows a maker from the maker's page and the two become friends when followed back`

Under **The You page (slice 5)**:
- Keep playing and the library: `tests/journeys/you-page.pw.ts` › `the You page shows Keep playing with hours and the library's Played, Wishlist, and Playtests tabs`
- Saved, Liked, Reposts, and Sent: `tests/journeys/you-page.pw.ts` › `saved, liked, reposted, and sent games are listed and each empty state shows`
- Your feed: `tests/journeys/you-page.pw.ts` › `Your feed shows what it learned, takes a chip off, turns learning off, and starts fresh with Undo`

Under **Reviews (slice 5)**:
- Write, change, and delete a review: `tests/journeys/reviews.pw.ts` › `a player who played 15 minutes writes a review with stars, changes it, and deletes it at once`
- The 15-minute wait: `tests/journeys/reviews.pw.ts` › `a player with nine minutes sees how long is left and cannot write a review`
- The score, the bars, the sorts, and Helpful: `tests/journeys/reviews.pw.ts` › `the game page shows the score with star bars, sorts all reviews four ways, and counts a Helpful vote once`
- The glance in the Play card: `tests/journeys/reviews.pw.ts` › `the Play card shows a glance of reviews with Keep playing and opens all reviews`

Under **Talks and reports (slice 5)**:
- Start a talk and reply: `tests/journeys/talks.pw.ts` › `a player starts a talk, replies, replies to a reply, likes one, and deletes their own`
- A closed and a pinned talk: `tests/journeys/talks.pw.ts` › `a pinned talk leads the list and a closed talk takes no new reply`
- Report a review, a reply, and a talk: `tests/journeys/talks.pw.ts` › `a player reports a review, a reply, and a talk with the reasons for a post`
- Staff decide on a reported post: `tests/journeys/staff-posts.pw.ts` › `a reported review and reply show in the staff reports with no reporter named and Take it down hides them`

Under **The maker's side of reviews and talks (slice 5)**:
- Answer a review: `tests/journeys/studio-reviews-talks.pw.ts` › `a maker answers a review, changes the answer, and players see it under the review`
- Pin and close a talk: `tests/journeys/studio-reviews-talks.pw.ts` › `a maker pins a talk, closes it, and opens it again`
- Invite a friend to a playtest: `tests/journeys/studio-reviews-talks.pw.ts` › `a maker invites a friend to a playtest and the friend finds it in their library`

The CLI and MCP journeys are `.pg.ts` and Bun tests, not new `features.md` lines, as in Slices 3 and 4. The feed's existing size lines (`tests/journeys/frame.pw.ts` › `the app's own script on first load is under 150 KB compressed` and `tests/journeys/site/feed-budget.pw.ts` › `the phone feed stays under 150 KiB and starts within 2.5 seconds on 4G`) keep their titles and must stay green in every unit.

---

## 14. Plan coverage

### 14.1 The roadmap's lines

The nine items under "Slice 5: Actions, Followed, sends, Your turn" (`plan.md` lines 125–133), in order, with the first two split into their parts:

| Plan item | Section | Criterion |
|---|---|---|
| As V1: follow a game | 3.2, 9.1 (migration 1) | 4 |
| As V1: Your games (Continue, recently played, hours, what you own, your wishlist) | 6.1, 6.2 | 9 |
| As V1: Your feed (`/me/feed`) | 6.4 | 9 |
| As V1: Report on reviews, replies and talks | 8.3, 8.4 | 13 |
| Game page data V1's database lacks: player reviews (a new name) | 7, 9.1 (migration 2) | 10, 11, 15 |
| Game page data V1's database lacks: talks with replies | 8.1, 8.2, 9.1 (migration 3) | 12, 15 |
| Game page data V1's database lacks: reports on reviews and replies | 8.3, 9.1 (migrations 2 and 3) | 13, 15 |
| Commands with ids: Like, Save, Repost, Share, More or less like this | 1, 2 | 1, 2, 3, 6 |
| Follow a maker; Followed tab | 3.1, 3.3 | 4, 5 |
| Send a game to a friend; Your turn tab, with Remove confirmed by the server | 4 | 6, 7 |
| Sideways swipe between tabs; equal-size top bar items | 3.4 | 5 |
| You page: saved, liked and sent games | 6.1, 6.3 | 9 |
| Wishlist, as V1: Wishlist in place of Play on the feed and the game page; the release date on the game page only | 5 | 8 |
| Reviews: write one, the glance in the Play card, the full list with star bars, sorting and Helpful votes; what a review holds and who may write one | 7; 15 (decision 1) | 10, 11 |

The kickoff's eight points map onto the same sections: 1 → sections 1 and 2; 2 → 3; 3 → 4; 4 → 3.4; 5 → 6; 6 → 5; 7 → 7 and 8; 8 → 15.

### 14.2 Scope rulings: `plan.md` rows tagged slice 5 that lines 124–133 do not name

`plan.md` sections 3, 4, 5, and 5a tag further rows "5" (line numbers at `fc5d672`), and Slice 4's spec hands a few things on to this slice. The roadmap's nine items are the slice; each further row is ruled in or out here so none is dropped silently. Rows ruled out for the inbox are added to `plan.md` as a new queue row, "Slice 5b: Inbox and notices", by Unit L's `plan.md` sync (recommended default, section 15, decision 2).

| Row (`plan.md` line) | Ruling |
|---|---|
| Fresh, Followed and Your turn tabs, swiped sideways (357); Like, Save, Repost, Share, More or less like this (358); maker credit with a follow plus (359); Wishlist in place of Play (364); Your feed page (368); the reviews glance (378); the release date and Wishlist (394); reviews (396); talks and a thread (397); the You page's lists (424); Your games (425); follow a maker and a game (470); send a game, Your turn (472); player reviews, talks and replies (565, 566) | **In** (the roadmap's own lines) |
| Friends are two people who follow each other (471) | **In** (section 4.1) |
| Report a game from the taste panel (371, handed on by Slice 4) | **In** (section 2.2) |
| Report on every page, review, reply, talk and person (477); reports on reviews, replies and people (574) | **In** for a review, a maker's answer, a talk, and a reply. A person waits for Slice 7. |
| The maker's answer to a player review, one, can be changed (585) | **In** (section 8.5) |
| Look after talks: reply as the maker, hide, report (457); talks moderation: pinned, a hidden reply, a report the maker marked fine (586) | **In** for reply as the maker, pin, close and open, and report. Hiding a reply and marking a report fine are **not built**: the owner's later rule (2026-12-05 17:38 UTC) is that removing anything goes through a report and Ruken decides. |
| CLI: `reviews`, `reviews answer`, `reviews report` (615); `talks`, `talks start`, `talks pin`, `talks hide`, `talks fine` (616) | **In**, with `talks close` and `talks report` in place of `talks hide` and `talks fine` (section 8.6) |
| Inviting friends to a playtest (handed on by Slice 4) | **In** (section 8.5) |
| Inbox: replies to your reviews and talks, makers' answers, playtest yes, wishlist games out, game news, reports looked at, new followers; a bell in the menu; What pings you (429) | **Out → 5b.** It is on no line of the roadmap and is a whole drawn page with its own rules. Until then the menu bar's Inbox stays as it is, and what this slice writes (a followed game, a wishlist, an answer, a reply) is ready for it to read. |
| `Tell my followers` on a maker's update (handed on by Slice 4); a talk shared with friends (owner, 2026-12-11 00:39 UTC) | **Out → 5b**, with the inbox they land in |
| The drawn footer `We'll tell you in your inbox the day each one comes out.` | **Out → 5b.** Texts and mail to wishlisters are Slice 12. |
| `Get help from <maker>` on the game page | **Out → 5b**, with the Studio inbox it lands in |
| Followers and following counts and lists; a friend's repost on a clip; the profile's Reviews tab; `Hide everything from <name>` | **Out → Slice 7** |
| `Add a picture` on a talk | **Out → Slice 8**, with the automatic check of pictures. A picture nobody has checked is not shown to players. |
| Putting a post back, strikes, and `Ask us to look again` | **Out → Slice 8** |
| The version line of a review (`On 1.4`, `Changed after 1.4`) and its notice in the form | **Out → 4b**, with versions. It can be worked out then from when each version went live, so no column waits for it. |
| What you own: extras and passes | **In** as the row and its empty page; the rows come with the store in Slice 9 |
| V1's `Good pick?` ask | **Not carried.** No approved mockup draws it and no `plan.md` row names it; the reader for it stays unwired. |
| The command queue written to the device after the cookie yes (fresh-start spec, section 11) | **Out → a follow-up** (section 15, decision 6) |

---

## 15. Recommended defaults and open owner decisions

None blocks the buildable work. Each has a recommended choice that is taken if the owner does not answer (2026-12-17 05:42 UTC), so no builder stops to ask. The items marked Gate 5 are built to the recommended choice and merge on Neon's and Opus's reviews without waiting for the owner (2026-12-19 00:44 UTC); Gate 4 still waits for each explicit yes.

1. **What a review holds and who may write one** (the roadmap's open pick). The owner's cards and the approved mockups already settle: stars from 1 to 5; 15 minutes of play first; changeable at any time; deleted at once; a maker answers or reports and never hides. Assumed on top of them, each a recommended default:
   - The owner's card says "signed-in members". It is read as anyone with an account, not only someone who has joined: time on a free game counts.
   - The 15 minutes count every play but the maker's own and a staff member's; a playtest counts, and a review written on playtest time alone is marked `Played in the playtest`.
   - The game's maker cannot review it. Another maker can.
   - Words are optional and at most 500 characters (V1's number). `Would you tell a friend?` is optional.
   - `Show that I played for 2 hours` starts on, and the time shown is the time when the review was written or last changed.
   - The score shows from 3 reviews (the mockup's words) and is a plain mean to one decimal.
   - A writer's name and face show, as drawn; a writer under 18 shows a name and no face until Slice 7 sets what friends and others see.
   - One Helpful vote a person, never on their own review, taken back by tapping it again.
   - `Most helpful` orders by yes minus no, then newest.
2. **The size of the slice, and the inbox.** Recommended: the roadmap's nine items with the maker's side of reviews and talks, and the inbox as a new queue row, "Slice 5b: Inbox and notices", placed before Slice 6 so that no real player reads `will come to your inbox` before it is true. The owner's other choices: build the inbox inside this slice as extra units after Unit L, or hide the bell and reword three toasts until it exists.
3. **Who may talk (Gate 5).** The mockup says `People who play <game> can reply here.` Recommended: the maker, and anyone who has played the game at all. The owner's other choice is the reviews' 15 minutes.
4. **Words go up unchecked.** Review words, talks, and replies are public the moment they are sent, with limits, reports, and a staff take-down, and no automatic check until Slice 8. Recommended: ship it so. The owner's other choice is one plain setting that keeps `Start a talk`, replies, and a review's words off on production until Slice 8, leaving stars on.
5. **A post Ruken took down (Gates 5 and 6).** Recommended: hidden from everyone but its writer, who reads `Ruken took this down.` and can delete it; no appeal until Slice 8.
6. **The command queue on the device.** The fresh-start spec keeps the queue in memory and writes it to the device only after the cookie yes. Recommended: memory only in this slice. A stored queue must also be emptied at sign-out and must widen the test that lets only analytics touch device storage, and a tap is rarely made offline and then abandoned. It is a follow-up if the owner wants it.
7. **Friends before Slice 7.** Only an account with a listed page can be followed (V1), and a member's page is Slice 7. Recommended: keep V1's rule, so until Slice 7 a member who wants friends makes a page at `/make/page`. The owner's other choice is to let any account be followed by handle now, with no page to follow them from.
8. **Addresses.** Recommended: `/me`, `/me/games`, `/me/owned`, `/me/feed`, `/me/saved`, `/me/liked`, `/me/reposts`, `/me/sent`, and `/g/<game>/reviews`, `/talks`, `/talks/<talk>` as `map/README.md` proposes. Slice 7 may fold `/me` into `/@<handle>`; that is a redirect-only change.
9. **`Out now! It was on your wishlist.`** Recommended: shown on the game page for seven days after the game comes out, to a player who had it on their wishlist; the library's Wishlist tab keeps the game as `Out now` until the player takes it off.
10. **The words beside each star, and under a score (Gate 6).** The mockup draws `4 stars: really good` and `Players love it`. Recommended until the owner gives the rest: 1 `not for me`, 2 `it's OK`, 3 `good`, 4 `really good`, 5 `love it`; and `Players love it` only at 4.5 and over, with no line under a lower score.
11. **Deleting takes replies with it.** Deleting a talk deletes its thread, and deleting a reply deletes the replies under it, other people's included. Recommended: so, because the owner's rule is that it goes at once with no question. The owner's other choice is to leave `Deleted` in its place.
12. **The Sent list (Gate 5).** No mockup draws it. Recommended: a grid of game tiles with how many friends each went to, and `Nothing sent yet` / `Games you send to friends show up here.`
13. **Limits.** Recommended: marks, follows, wishlist, taste, votes, and likes 300 an hour together; reviews 10 writes an hour; talks 5 an hour and 20 a day; replies 30 an hour and 200 a day; reports as Slice 4; sends by the private Worker's numbers, or 60 an hour and 300 a day. All are constants the owner can change.
14. **Privacy page words.** Marks, follows, sends, the wishlist, reviews, talks, and reports on them are new things Ruken keeps, with a command's id for a day. Recommended: one line each on `/privacy` with its `Last updated` date, approved by the owner before Slice 6 opens `ruken.io`.
15. **The V1 commit.** This slice's kickoff names a V1 commit one character short of the one `AGENTS.md` pins. Recommended: `AGENTS.md`'s `fc1b05c37a8d881c2c0ed75fd501446e98122d1b`, which this spec read.
16. **An 18+ game sent to a friend.** The feed lists no 18+ clip for anyone, adults included, so Your turn cannot list one either (section 4.3). Recommended: the send is accepted, shows in the sender's Sent list, and is listed in nobody's Your turn, which tells the sender nothing about a friend. The owner's other choice is to leave `Send to` off an 18+ game's share card for everyone, which also tells nothing.
