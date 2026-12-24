# Slice 5b: Inbox and notices — design and plan

Queue row "Slice 5b: Inbox and notices" in `docs/superpowers/plan.md` at `main` `02b3c3e` (line 225, lane 3, waits on slice 5 merged): "Inbox, menu bell, What pings you, `Tell my followers`, talks shared with friends, wishlist out-now notices and inbox footer, `Get help from <maker>` in the Studio inbox". It is the work Slice 5 handed on (its section 14.2 and decision 2) and the work Slice 6 waits for (its pre-flight check 1 and decision 12): no real player may read "will come to your inbox" before it is true.

The slice has three parts. **The member inbox** lists what happened to you and lights the bell in the menu. **What pings you** lets a member pick which kinds light it. **Get help** lets a player ask a game's maker a private question, lets the maker answer from a Studio inbox, and lets the player report an answer. Everything here is ordinary, reversible work: pages, commands, three create-only migrations (seven new tables), tests, stories, and journeys. Nothing here sends a text, an email, or a push; nothing here touches a live account, a secret, or production data.

References for every screen: the approved pictures. Pictures of record: `docs/mockups/player/inbox.html` (`#inbox` with `.loading`, `.failed`, `.seen`, `.morerows`, `.replies`, `.replies.nomatch`, `.games`, `.pnope`, `.pad`; `#nothing`; `#signedout`; `#pings` with `.failed`; `#helpthread` with `.writing`, `.sent`, `.fixed`, `.waiting`, `.report`, `.reported`, `.loading`, `.failed`), `docs/mockups/player/studio.html` (`#inbox`, `#helpans`, the `Tell my followers` switch in `#r-post`, the inbox line on Studio home), `docs/mockups/player/game.html` (`#helpp`, the button beside `Report this game`), `docs/mockups/player/profile.html` (the wishlist footer). The maps: `docs/superpowers/map/inbox.md` and `docs/superpowers/map/studio.md`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where this spec quotes words, the mockup's words win over any slip here; where a state machine is described, `map/inbox.md` wins and the unit says so in its PR.

## Outcome

- **Inbox.** `/inbox` shows a signed-in member what happened to them, newest first, in two groups, `New` and `Earlier`, with three filters: `Everything`, `Answers`, `Games`. It loads 20 rows and more on demand. It has drawn states for loading, failed, nothing yet, no match, and signed out.
- **The bell.** The menu bar's bell shows a dot when something new is waiting, on the feed, on You, in Studio, and on every page that draws the menu bar. Opening the inbox clears it. `/feed`'s first load grows by a number and a few bytes of wiring, with no inbox component and no inbox word.
- **Every notice a member was promised:** an answer to your talk or your reply; a maker's answer to your review; likes on your review or talk, as one row per post; a playtest you were let into or invited to; a wishlisted game that came out; an update to a game you follow, and to a maker you follow when the maker asked for that; your parent's yes or no; the result of a report you made; a new follower; a talk a friend shared with you; a maker's answer to your question.
- **What pings you.** `/inbox/alerts` has five switches. Each saves by a command with an id, and each decides whether that kind lights the bell. Everything still lists in the inbox.
- **Get help.** A game page has `Get help from <maker>`. The question goes to the maker's Studio inbox. The maker answers there, from the browser, the CLI, or the MCP server. The answer lands in the player's inbox, in a thread where the player can write back, say it is fixed, or report the answer. A reported answer goes to the staff queue, and the reporter is never named to anyone.
- **Tell my followers.** A maker posting an update can also send it to the people who follow the maker.
- **Talks shared with friends.** `Send` on a talk puts it in each chosen friend's inbox.
- **The wishlist footer** `We'll tell you in your inbox the day each one comes out.` returns to the Wishlist tab, now that it is true.
- **Privacy** says what the inbox and help questions keep.

Not here: texts, email, phone push, the `Your phone has alerts off for Ruken` tile, `Ask Ruken`, `Ask Ruken instead`, `Pass it to Ruken`, the help chat, the maker's `What we tell you about` (Slice 11); notices of checks, decision day, Owner's OK, held pictures, and take-downs to a maker (Slices 4 and 8, in their own units); creator and fan-clip notices (Slice 10a); sale and extras notices (Slices 9 and 10); team notices (the team slice); profile pages for members (Slice 7). Section 14.2 rules on each.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-19 00:44 UTC** (the standing instruction in `owner-rules.md`): no routine wait for owner approval or Gate 5 screen sign-off through Slice 6; independent Neon code reviews and Opus design reviews stay; credentials, live accounts, spend, and production data keep their gates. Slice 5b sits before Slice 6 in the queue, so it is inside the instruction.
- **2026-12-18 18:14 UTC**: automatic `workers.dev` deploys after green `main` CI; `ruken.io` stays on `ruken-offline` until Slice 6.
- **2026-12-17 05:42 UTC**: when the owner does not answer a question, the recommended choice is taken. Section 15 lists every such choice.
- `AGENTS.md`: ask before adding dependencies, changing workflows or protections, spending money, or changing accounts.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to L: everything in this spec | Proceeds under the standing instruction. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | None is needed. Lists, switches, sheets, and write boxes are library blocks in `src/lib/ui/`; the inbox query is SQL through Prisma | A unit that finds it needs a package stops and asks, naming the exact version |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, no `wrangler.jsonc` line, and no cron address changes. Old report outcomes are cleared inside the existing hourly `/jobs/sweep-commands` | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, and spend** | None. No text, email, or push is sent | Out of scope (Slice 11) |
| **Gate 4: production data** | Three create-only migrations reach the preview database by the existing deploy. No backfill, no delete, no change to a V1 table | The migrations run under the existing automatic deploy rule; nothing else touches data |
| **Gate 5: screens no approved mockup draws** | The follower row before member profile pages; the talk-shared row; the waiting state of a help thread without `Ask Ruken instead`; the `Games` filter with nothing to show; `Get help` when a question is already open; a taken-down answer in a thread; the staff case for a help answer; the Studio inbox with only its help rows | Built from library blocks against the nearest approved mockup. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | The lede of What pings you (the drawn words promise phone alerts); the hint under `Tell my followers`; the report outcome lines for "left up"; the help waiting line; the Privacy lines | Proposed words are built and marked in section 15. `OWNER_READ` in `src/features/pages/legal/signed.ts` stays `null`: Privacy with these lines is unread by the owner until they say so |
| **Unchanged** | V1's 31 migrations and every `FROM_V1` file stay byte-equal; no column is added to, and no index is put on, a table an earlier migration made; `/feed`'s first-load budget stays under 153,600 B | Tested (section 9, section 10) |

## Facts read for this spec (2026-12-20 UTC, read only)

**This repository at `main` `02b3c3e`** (Slice 5 Units A to L merged, PRs #140 to #160; Slice 6 Units A to G merged, PRs #162 to #169; Slice 6 Unit H, the switch, waits).

- **The menu bar.** `src/lib/ui/MenuBar.svelte` already takes `inboxNew = 0`, draws `<Dot kind="inbox" />` when it is above zero, and names the bell with `words.menu.inboxNew(count)` (`Inbox, ${count} new`, already in `src/lib/words/en.ts`). Its places are `feed`, `studio`, `inbox`, `you`. Nothing passes `inboxNew` today.
- **The frame.** `src/features/shell/Frame.svelte` draws the menu bar on every page but the feed. Its `onpick` sends `studio` to `/studio` and every place but `you` to `/feed`, so the bell opens the feed. `current` is lit for `you` and `studio` only.
- **The feed.** `src/features/feed/FeedScreen.svelte` draws its own `<MenuBar current="feed" overClip …>`. Picking the bell calls `press("inbox")`, which asks a signed-out visitor to sign in and does nothing for a member.
- **The root load.** `src/routes/+layout.server.ts` returns `signedIn`, `adult`, `languages`, `telemetry`, `consent`, and more. It is where a bell number can ride to every page.
- **The feed budget.** `tests/journeys/frame.pw.ts` and `tests/journeys/site/feed-budget.pw.ts` hold `/feed`'s first-load JavaScript under `150 * 1024 = 153,600` compressed bytes. Slice 5 measured 149,857 B at `fc5d672`. The figure given for today is about 149.7 KB, about 3.9 KB of room. This spec did not re-measure; Unit D prints the number before and after.
- **The architecture test.** `tests/architecture.test.ts` holds `LAYERS` (lib `machines`, `pad`, `words`, `ui`, `files`, `server`; then features `shell`, `accounts`, `membership`, `games`, `play`, `actions`, `sends`, `feed`, `gamefiles`, `checks`, `profiles`, `playtest`, `reviews`, `talks`, `you`, `studio`, `staff`, `pages`; then `routes`), `BARRELS` (16 server barrels), a walk of everything the feed barrel imports (it may not reach features `profiles`, `checks`, `studio`, `staff`, `pages`, or words `maker`, `staff`, `site`, `legal`, `help`), and a walk of `/feed`'s static imports (it may not reach features `sends`, `reviews`, `talks`, `you`, `pages`, words `actions`, `sends`, `gamepage`, `reviews`, `talks`, `you`, `site`, `legal`, `help`, or the cards `TasteCard`, `PostReport`, `ShareCard`, `ReportCard`). It also holds: only `repository.ts` files import `receipted`; a mutating handler under `api/` uses the strict Origin check and `noStore` unless named in the `older` set; `[slug]` and `[handle]` handlers validate; matchers in `src/params/` import nothing, with two named exceptions (`question.ts` has one type-only import, `QuestionId` from the games browser barrel; `index.ts` imports `@sveltejs/kit/params` and its sibling matchers only); `pendingDeletion` is named in three files only.
- **Commands with ids** (Slice 5 section 1). First statement `if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });`, then the viewer or `401`, shape checks or `404`, a JSON body of at most 8,192 B (`415`, `413`, `400`), an `Idempotency-Key` that is a lower-case UUID, then `receipted(...)` in the feature's repository, which writes the receipt and the effect in one transaction. `receipted` (`src/features/actions/repository.ts:29-64`) stores a result only if every value is a boolean, a finite number, or a string under a key named `id` or ending in `Id` (lines 52 to 56; anything else throws `TypeError("Invalid receipt result")`). A refusal is a bare status, `403 | 404 | 409` (`src/features/actions/ports.ts:24`), which rolls the transaction back and keeps no receipt; a bare `409` is also what a reused `Idempotency-Key` with a different kind or fingerprint gets (line 35). `respond` in `src/features/actions/commands.ts` answers a result with `200` and the result as JSON, and a refusal with an empty body. Limits are checked before the transaction under `api:` keys with `hit(key, rule, by?)`. Every answer is `Cache-Control: private, no-store`. `POST /api/your-turn/seen` is the precedent for a mark-as-seen with no key and no receipt.
- **Tables the notices read.** `GameFollow(userId, gameId, followedAt)`, `MakerFollow(followerId, makerId, followedAt)`, `Wishlist(userId, gameId, addedAt)`, `Playtester(state asked|in|declined|removed, via ask|invite|link, decidedAt)`, `ParentAsk(teenUserId, answeredAt, answer yes|no, revokedAt)`, `GameUpdate(id, gameId, title, body, waiting, publishedAt, …)`, `Talk`, `TalkReply(parentId, hiddenAt, …)`, `TalkLike(likedAt)`, `PlayerReview`, `ReviewVote(helpful, votedAt)`, `ReviewAnswer(madeAt)`, `User.status active|pending_deletion|deleted`. There is no block or mute table.
- **An update's life.** `src/features/games/updates.ts:30-32` saves a new update with `waiting` **true when the game is live** (it is held for the staff check) and `waiting` **false when the game is not live** (a draft's update is part of the draft, with `publishedAt` at the save); `promoteMedia` in `src/features/games/repository.ts:221-233` clears `waiting` and sets `publishedAt` when the held update passes its check. An edit to a live game's published update is held in `heldTitle` and `heldBody` and moves neither `waiting` nor `publishedAt`. The game page lists updates with `waiting: false` and `publishedAt <= now`, and only for a game it shows at all. The handlers are `GET`, `POST`, `PATCH`, `DELETE /api/make/[game]/updates` and `GET`, `POST /api/v1/games/[game]/updates` with `PATCH`, `DELETE …/updates/[id]`. No code holds a `Tell my followers` choice.
- **Who may see a game.** `visibleAges(viewer)` in `src/features/games/page.ts`: ages 3, 7, 12 for everyone; 16 unless the viewer is `under16`; 18 only for `adult`.
- **Who may open a playtest.** `eligible(game, now, opensAt)` in `src/features/playtest/eligible.ts`: the game is `live`, and `opensAt` is null, or `now < opensAt`, or the game's `releasedAt` is later than `now`. `opensAt` comes from `locals.root.opensAt` (`src/lib/server/root.ts`), and `playtestsOf(viewer, opensAt, now)` also requires the game's age in `visibleAges(viewer)`.
- **The game page's tiles.** `src/features/games/GamePageScreen.svelte:141` draws the `Good to know` `<Tile>` with `more={reportWords.title}` (`Report this game`) and `GoodToKnow.svelte` inside it. `GoodToKnow.svelte` is a `<dl>` of facts and has no button. `src/lib/ui/Tile.svelte` draws an optional `actions` snippet in the tile's foot, before the `more` button.
- **Leaving.** `finishDeletion` in `src/features/accounts/repository.ts:643` deletes the member's rows by name, deletes what hangs on the member's games that are not live (`removedGames(userId)`, used for `gamePicture`, `gameClip`, `feedTaste`, `gameMark`, `playtester`, and the playtest links), and hands live games to the `ruken-custodian` account in `takeGamesOff`.
- **Who is staff for reports.** `mayReadReports` is exported by the `checks` barrel; `reviews` and `talks` import it for their staff reads and decisions.
- **Reports.** A decision deletes the report rows: `closeReports(gameId)` in `src/features/checks/repository.ts`, and the decisions in `src/features/reviews/repository.ts` and `src/features/talks/repository.ts`. After that nothing remembers who reported. Page reports have no staff decision on `main`. Staff pages: `/staff/reports`, `/staff/reports/[slug]`, `/staff/reports/post/[kind=post]/[id=id]`; staff commands under `/api/staff/`.
- **Sends.** `src/features/sends/repository.ts` has `sendGame` (friends only through `mutual`, one uniform `403`, `sendLimit`, receipted with `undo: { type: "send", ids }`), `friendsOf`, `markSeen`, `hasUnseen`. `Your turn` stays the home of game sends (owner, 2026-12-05 17:34 UTC).
- **Maker API and parity.** Browser handlers live under `src/routes/api/make/[game]/`, the token API under `src/routes/api/v1/games/[game]/`, the CLI in `packages/ruken/commands/*.js`, and rows in `packages/ruken/parity/*.json` (`{id, browser, command, mcp, endpoint, actions, built}`). `tests/packages/ruken-parity.test.ts` fails when an exported method or form action under `src/routes/make` or `src/routes/api/make` has no row, when a row is not `built`, or when the MCP tools differ from the rows. The CLI reserves the word `help`.
- **Slugs.** `RESERVED_GAME_SLUGS` in `src/features/games/fields.ts` is `new`, `github`, `page`: the fixed folders beside `src/routes/make/[game]`.
- **Routes.** There is no `/inbox` and nothing under `/make/inbox`. `/help` exists (Slice 6). `/g/[slug]/talks/[talk=id]`, `/g/[slug]/reviews`, `/g/[slug]/updates`, `/me/feed`, `/me/games`, and `/[handle=at]` exist.
- **Consent.** `src/features/shell/consent-routes.ts` sorts every route id into `show`, `defer`, or `machine`; `tests/features/shell/consent-routes.test.ts` fails on a route file with no class.
- **Migrations.** The newest is `20261220090200_slice5_talks`. Rollback SQL is in `tests/scripts/rollback/`; `tests/scripts/slice5-migrations.pg.ts` rehearses forward and back. `tests/scripts/seed.pg.ts` holds the `TABLES` list (lines 29 to 37), a `keys` map for tables whose rows are not ordered by `id` (lines 54 to 57; `snapshot()` orders by `"id"` otherwise), and at line 305 requires every table in `TABLES` to hold at least one seeded row. `tests/scripts/seed.test.ts:95-103` holds the list of 14 append-only delegates the seed may never update or delete, and at lines 89 to 93 counts the seeded ids an address names.
- **Privacy.** `src/features/pages/changed.ts` dates Privacy `2026-12-19T12:00:00Z`. `src/features/pages/legal/signed.ts` has `OWNER_READ: string | null = null` and `LAWYER_READ = false`. `tests/features/pages/signed.test.ts` reads `PRIVACY_CHANGED` beside the other two dates and checks `isSignedForLegal` against an approval fixed at `2026-12-19T09:00:00Z`; `tests/journeys/legal.pw.ts` reads `PRIVACY_CHANGED` and `LAWYER_READ`. No test reads `OWNER_READ`. `tests/routes/privacy-cookies.test.ts` reads neither: it checks the cookie names and that the legal words hold no contact details.
- **Words already promising an inbox:** `We'll tell you in your inbox.` (the parent ask), `They'll see it in their inbox.`, and the Slice 5 toasts `Updates about <game> will come to your inbox` and `We'll tell you when <game> comes out`.

**Owner rules read:** members get their own inbox, with a bell in the menu, and `Your turn` stays for sends (2026-12-05 17:34 UTC); `Get help` on the game page goes to the Studio inbox and the answer to the player's inbox (17:37); studios get their own inbox (17:22); `Ask Ruken` lives in the inbox and only after two days (2026-12-05 19:37, 2026-12-06 00:48, 2026-12-11 20:55: Slice 11); the back triggers move along the menu bar (2026-12-06 00:34); the Inbox mockup approved (2026-12-06 01:23); a talk shared with friends lands in each friend's inbox (2026-12-11 00:39); a notice to everyone needs a second yes (2026-12-12 04:54: no such notice exists here).

## Boundaries

- No text, email, or push. "Ping" in this slice means the dot on the bell.
- No `Notice` table and no fan-out job. A notice is a row another feature already wrote, read at the moment the inbox is opened (section 2). Three things this slice adds have no row to read and get one: a report's outcome, a talk send, and a `Tell my followers` choice.
- No change to a table an earlier migration made, and no migration but the three in section 9.
- No new package, workflow, cron address, binding, or secret.
- No inbox component, inbox word, or help word in `/feed`'s first load.
- No link to a page that does not exist, and no button for a feature of a later slice.
- No member's name on a report, anywhere, ever: not to the reported person, not to the maker, not in the staff case, not in a log line.

## 1. Addresses, the frame, and consent

### 1.1 Addresses

| Address | Who | What | Consent class |
|---|---|---|---|
| `/inbox` | anyone | the inbox; signed out, the `#signedout` state (a `200`, not a redirect) | `show` |
| `/inbox/alerts` | member | What pings you; signed out goes to sign-in and back | `show` |
| `/inbox/help/[id=id]` | the asker only | a help thread; anyone else `404` | `show` |
| `/make/inbox` | maker | the Studio inbox across the maker's games | `show` |
| `/make/inbox/help/[id=id]` | the game's maker | answer a question; anyone else `404` | `show` |
| `/staff/reports/help/[id=id]` | staff | the case for a reported answer (`id` is the message's) | `show` |
| `GET /api/inbox` | member | one page of rows | `machine` |
| `POST /api/inbox/seen` | member | mark as seen | `machine` |
| `PUT /api/inbox/alerts` | member | one switch | `machine` |
| `POST /api/talks/[talk=id]/sends` | member | share a talk with friends | `machine` |
| `POST /api/games/[slug]/help` | member | ask the maker | `machine` |
| `POST /api/help/[thread=id]/messages` | the asker | write back or add more | `machine` |
| `PUT /api/help/[thread=id]/state` | the asker | `fixed` or `open` | `machine` |
| `POST /api/help/messages/[message=id]/report` | the asker | report an answer | `machine` |
| `GET /api/make/[game]/help`, `GET …/help/[thread=id]`, `POST …/help/[thread=id]/messages` | the maker | list, read, answer | `machine` |
| `GET /api/v1/games/[game]/help`, `GET …/help/[thread]`, `POST …/help/[thread]/messages` | a maker's token | the same three | `machine` |
| `POST /api/staff/help/[message=id]` | staff | decide a reported answer | `machine` |

Every `[…=id]` uses the existing `id` matcher. No matcher is added and `src/params/post.ts` does not change. `inbox` joins `RESERVED_GAME_SLUGS` so that no game's Studio address can hide behind `/make/inbox`; Unit A also adds `inbox` to `RESERVED_HANDLES` in `src/features/profiles/handle.ts`, which does not hold it today, and checks that no seeded game or handle uses the word.

Every page here has `Cache-Control: private, no-store`, `noindex`, and is left out of `sitemap.xml`. `robots.txt` disallows `/inbox`.

### 1.2 The frame

- `Frame.svelte`'s `onpick` sends `inbox` to `/inbox`. `current` is lit as `inbox` on `/inbox`, `/inbox/alerts`, and `/inbox/help/…`. The inbox pages set `title`, `menu: true`, and `backTo` as other member pages do: `/inbox/alerts` and a thread go back to `/inbox`.
- `Frame.svelte` and `FeedScreen.svelte` pass `inboxNew={page.data.inboxNew}` to the menu bar. In the feed, picking the bell while signed in calls `goto("/inbox")`; signed out, it keeps today's sign-in ask.
- The bell is the member's inbox on every page, Studio included. The Studio inbox is reached from Studio home (section 7.4, and decision 7).

### 1.3 Consent

`consent-routes.ts` is changed once, in Unit A, so no later unit shares it. `consentRoute` classifies an id whether or not its route file exists yet, and `consent-routes.test.ts` fails only on a route file with no class, so Unit A can register every page id of this slice ahead of its page: `/inbox` and everything under `/inbox/` as a family, `/make/inbox` and everything under `/make/inbox/` as a family (as `/make/page` is today), and `/staff/reports/help/[id=id]` in the `show` set. Every `/api/…` id is already `machine` by the file's pattern and needs no line.

## 2. Notices: read when asked, never copied

### 2.1 The model

The inbox is a question asked of tables that already exist: "what, among the things other people did, concerns this member and may be shown to them now?" One function in `src/features/inbox/repository.ts`, `noticeRows(viewer, { opensAt, clock })`, builds one SQL body: a `UNION ALL` with one branch per kind, each branch a `SELECT` over its source tables returning the same columns (`key`, `kind`, `at`, `actorId`, `gameId`, `targetId`, `extra`, `n`). Two callers use it and nothing else may: the list (`ORDER BY at DESC, key DESC LIMIT 21`) and the bell (`count(*)` over `at > seenAt`). They cannot disagree, because they are one body.

`opensAt` and `clock` are arguments, never read inside: `now` is `new Date(clock.epochMs())`, taken once per call and bound into every branch that compares a time (`publishedAt <= now`, `releasedAt`, the 90 days, the playtest rule), and `opensAt` is what the playtest branch needs to match `eligible`. `inboxPage(viewer, { opensAt, clock }, filter, cursor)` and `inboxNew(viewer, { opensAt, clock })` pass them straight through; `clock` defaults to `systemClock`, and `opensAt` has no default, so a caller cannot forget it. The two callers in routes, `GET /api/inbox` with the `/inbox` page load and the root load, pass `locals.root.opensAt`. Tests pass a fake clock and their own `opensAt`.

Why no stored notices:

- **Nothing to un-deliver.** A reply that is hidden, a game that is taken down, an account that leaves, a playtest that closes: the row is gone from the next read, from the list and the count at once. A stored copy would need a delete path for every one of those, and a missed path is a leak.
- **No fan-out.** An update to a game with many followers writes nothing per follower.
- **No backfill and no job.** The day this ships, every member's inbox is already right. A wishlisted game "comes out" when `releasedAt` passes; no cron has to notice.

The cost is that the inbox feature reads other features' tables. It does so with `SELECT` only, and section 10 holds each branch to its owner's own rule by test.

### 2.2 The rule every branch obeys

A row is returned only if all of these hold at read time:

1. **The viewer is active.** A `pending_deletion` or `deleted` viewer has no session; the count and list also check.
2. **The actor is active.** Every branch that names another member joins `User` with `status = 'active'`. A leaving account's replies, likes, follows, and sends vanish from every inbox. A grouped count counts active actors only.
3. **The target is in view for this viewer.** A branch that names a game requires `state = 'live'` and the game's age in `visibleAges(viewer)`, the same test the game page uses. An 18+ game never appears to a non-adult, in a row or in a count. A game that is unlisted, waiting, off, or taken down never appears. The two exceptions are stated in the table: a playtest row uses the playtest's own rule, and a help thread uses section 6's.
4. **The post is in view.** A talk, reply, review, or answer that is hidden, or sits under a hidden parent, is not returned, by the same predicate its own feature's read uses.
5. **It is someone else's act.** `actorId <> viewer`.
6. **It is recent.** `at` is within 90 days (decision 4).

### 2.3 The kinds

| Kind | Source and rule | `at` | Opens | Filter | Switch |
|---|---|---|---|---|---|
| `talk_reply` | a `TalkReply` on a talk the viewer started, or whose `parentId` is a reply the viewer wrote | reply `madeAt` | `/g/<slug>/talks/<talk>` | Answers | Answers to you |
| `review_answer` | a `ReviewAnswer` on the viewer's `PlayerReview`; one per review | answer `madeAt` | `/g/<slug>/reviews` | Answers | Answers to you |
| `help_answer` | the newest maker `HelpMessage` in a thread the viewer opened; one per thread | message `madeAt` | `/inbox/help/<id>` | Answers | Answers to you |
| `review_liked` | `ReviewVote` rows with `helpful` true on the viewer's review; **one row per review**, `n` = active voters | newest `votedAt` | `/g/<slug>/reviews` | — | Likes and new followers |
| `talk_liked` | `TalkLike` rows on the viewer's talk or reply; **one row per post**, `n` = active likers | newest `likedAt` | `/g/<slug>/talks/<talk>` | — | Likes and new followers |
| `follower` | a `MakerFollow` whose `makerId` is the viewer | `followedAt` | section 3.4 | — | Likes and new followers |
| `playtest` | the viewer's `Playtester` row with `state = 'in'` and `via` `ask` (`said yes`) or `invite`; `via = 'link'` gives none, since the viewer let themself in. The game must be one the playtest feature would let this viewer open now, written in SQL as `eligible` and `playtestsOf` say it: `state = 'live'`, the age in `visibleAges(viewer)`, and `opensAt IS NULL OR now < opensAt OR releasedAt > now`, with the `now` and `opensAt` the function was given | `decidedAt` | `/g/<slug>` | Games | Playtest invites |
| `wishlist_out` | the viewer's `Wishlist` row for a game whose `releasedAt` has passed and is later than `addedAt` | `releasedAt` | `/g/<slug>` | Games | Wishlist games coming out |
| `game_update` | a `GameUpdate` with `waiting` false and `publishedAt <= now`, on a game that is in view (rule 3: a draft's update has `waiting` false too, and only the game's `state` keeps it out), for a game the viewer follows (`publishedAt > GameFollow.followedAt`), or by a maker the viewer follows when an `UpdateTell` row exists (`publishedAt > MakerFollow.followedAt`). One row per update however many ways it reaches the viewer. Never for the viewer's own game | `publishedAt` | `/g/<slug>/updates` | Games | Updates to games you follow |
| `parent_answer` | the viewer's newest `ParentAsk` with `answeredAt` set and `revokedAt` null | `answeredAt` | `/me/feed` | — | always |
| `report_outcome` | a `ReportOutcome` row for the viewer (section 4) | `decidedAt` | nothing: a flat row, not a button | — | always |
| `talk_shared` | a `TalkSend` to the viewer, where sender and viewer are still friends (`mutual`) and the talk is in view | `sentAt` | `/g/<slug>/talks/<talk>` | — | always |

Notes that close gaps:

- **Likes do not spam.** Twelve likes are one row, `12 people liked your review`, whose `at` moves to the newest like. A like and an unlike leave nothing. The row counts as new again only when a later like arrives, and likes are off the bell by default (section 5).
- **A maker liking, answering, or replying on their own game** is an ordinary actor: the row names the studio as its own feature already does.
- **One member, many roles.** A reply to my reply on my own talk is one row (`DISTINCT` on the reply's id).
- **Words and quotes.** A row carries data, never a sentence: the actor's shown name, the game's name and slug, a quote cut to 140 characters by the server, a count, an outcome. The browser builds the line from `src/lib/words/inbox/`. A quote comes from the post as its own feature would show it to this viewer today.
- **Faces.** A row shows the actor's picture only where that member's picture is public under the rules `profiles` already applies; otherwise the initial tile.
- **The key** is `<kind>:<source id>`, stable across reads, used for keyed lists and the cursor. It never holds a reporter's id or a report's target.

### 2.4 New and seen

`InboxState.seenAt` is one moment per member. A row is **New** when `at > seenAt`, else **Earlier**. There is no per-row read flag (decision 3).

- `GET /api/inbox` and the page's load answer with `asOf`, the `now` the rows were read with (the injected clock's, section 2.1). They never write. A link preload, a prefetch, or a crawler with a session cannot mark anything seen.
- The page sends `POST /api/inbox/seen` with `{ "asOf": "<that moment>" }` once the first page has been drawn and the document is visible. The server sets `seenAt = GREATEST(seenAt, LEAST(asOf, now()))`. It follows the `POST /api/your-turn/seen` contract: Origin check, viewer, a small JSON body, no `Idempotency-Key`, no receipt, since repeating it changes nothing. Limit `api:inbox:seen`, 30 a minute.
- After a `204` the page calls `invalidate("inbox:new")` and the dot goes. The rows already drawn keep their `New` heading until the next load (`#inbox.seen` is that next load: one group, no `New`).
- A row that arrives between the read and the mark has `at > asOf` and stays new.

### 2.5 The bell's number

The root layout's server load adds `inboxNew` for a signed-in member, calling `inboxNew(locals.viewer, { opensAt: locals.root.opensAt })`: `SELECT count(*) FROM (<noticeRows, pinging kinds only, at > seenAt> LIMIT 100)`, shown as given up to 99. A signed-out visitor gets `0` with no query. The load declares `depends("inbox:new")`. If the query throws, the load logs the error class (no ids), returns `0`, and the page renders: a broken inbox must never take the feed down.

- The number is as fresh as the last run of the root load: a full page load, or an invalidation. This slice does not poll and opens no socket (decision 6).
- The dot counts **pinging** kinds only (section 5); the `New` heading is about time only. A member with likes switched off can find a liked row under `New` with no dot having shown. That is the switch doing what it says.
- **Cost.** Each branch is bounded by `at > seenAt` and by the viewer's own rows. Unit B prints `EXPLAIN (ANALYZE)` for the count and the first page on the seeded preview database in its PR, and the count must take under 20 ms there. If a branch scans a table that grows with all members' activity, the unit stops and reports rather than add an index to another slice's table (decision 5).

### 2.6 `GET /api/inbox`

`GET /api/inbox?filter=everything|answers|games&cursor=<opaque>` → `200 { rows, next, asOf, seenAt }`, `private, no-store`. The handler calls `inboxPage(viewer, { opensAt: locals.root.opensAt }, filter, cursor)`; the `/inbox` page load makes the same call, so the first page and every later page judge a playtest row by the same `opensAt`. `401` signed out. An unknown `filter` or a cursor that does not parse is `400`. The cursor is base64url of `<at ISO>|<key>`, checked for shape and length (at most 200 characters) before use, and applied as `(at, key) < (cursorAt, cursorKey)`. A page is 20 rows; the server reads 21 to know whether `next` exists. A filter is a `WHERE kind IN (…)` over the same body. Limit `api:inbox:read`, 120 a minute.

## 3. The inbox screen

### 3.1 Parts

`InboxScreen.svelte` in `src/features/inbox/`, built from library blocks and tokens only:

- Top row: title `Inbox`, and a gear button named `Alerts` that goes to `/inbox/alerts`.
- Chips: `Everything`, `Answers`, `Games`. One is pressed (`aria-pressed`). The choice is in the address as `?show=answers|games` so Back and reload keep it; `Everything` has no query.
- Groups: a heading `New`, its rows, a heading `Earlier`, its rows. A group with no rows has no heading.
- A row: a picture or icon, a first line, a second line, an optional quote, and the time (`src/lib/words` time format already used by talks). The whole row is one link when it opens something. A row that opens nothing (`report_outcome`, a follower with no page) is a plain list item: no link, no button role, not in the tab order.
- `Show more` under the list when `next` exists. It appends, keeps focus on the first new row, and shows a busy state while it loads. If it fails, the rows stay and the button reads `Try again`.

### 3.2 The words of each row

As `inbox.html` draws them (names here stand for data):

| Kind | First line | Second line |
|---|---|---|
| `parent_answer` yes | `Your parent said yes` | `Your feed now learns which games you like.` |
| `parent_answer` no | `Your parent said no` | `You still see the same games as everyone. You can ask again from Your feed on your page.` |
| `talk_reply` | `<name> answered you in a talk` | `<game> · "<talk title>"`, then the quote |
| `help_answer` | `<maker> answered your question` | `<game>`, then the quote |
| `review_answer` | `<maker> answered your review` | `<game> · your <n>-star review`, then the quote |
| `playtest` by ask | `You can playtest <game>` | `<maker> said yes.` |
| `playtest` by invite | `You can playtest <game>` | `<maker> invited you.` (proposed, decision 15) |
| `wishlist_out` | `<game> is out now` | `It was on your wishlist.` |
| `review_liked` | `<n> people liked your review` (one: `<name> liked your review`) | `<game>` |
| `talk_liked` | `<n> people liked your talk` / `your answer` (one: `<name> liked …`) | `<game> · "<talk title>"` |
| `game_update` | `<game> has an update` | the update's title |
| `report_outcome` | `We looked at your report` | section 4.3 |
| `follower` | `<name> started following you` | `ruken.io/@<handle>` when the row is a link, else nothing |
| `talk_shared` | `<name> sent you a talk` (proposed, decision 15) | `<game> · "<talk title>"` |

Plurals go through the words module's plural helper, never string maths in a component.

### 3.3 States

| State (`data-state` on the screen) | Shows |
|---|---|
| `loading` | the title, the chips (disabled), and row skeletons; `aria-busy="true"` |
| `ready` | section 3.1 |
| `empty` | `Nothing here yet` / `When someone answers you, or a game you follow has news, it shows up here.` No chips |
| `nomatch` | the chips, and `No answers yet` under `Answers` or `No game news yet` under `Games` (the second is proposed, decision 15) |
| `failed` | `Your inbox didn't load` / `Check your Wi-Fi or data, then try again.` / `Try again` |
| `signedout` | `Your inbox` / `Sign in to see answers to you and news about games you follow.` / `Sign in` / `Make an account`, each returning to `/inbox` |

The page's server load reads the first page, so `loading` is seen on a filter change and on `Try again`, and `failed` when the load or a filter's fetch fails. `empty` is "no rows under Everything"; `nomatch` is "rows exist, none under this filter".

### 3.4 A follower row before member pages exist

`/[handle=at]` exists for makers' pages. A member's own profile page is Slice 7's. Rule: the follower row is a link to `/@<handle>` **only if** that address answers `200` for this viewer today, decided by the server with the same lookup the `[handle=at]` route uses, and sent as `href` or `null`. With `null` the row is flat: the name, `started following you`, no second line, no link. A follower under 18 is shown by name and initial tile only, never a picture, and is a link only under the same rule. When Slice 7 ships member pages, the lookup starts answering and the rows become links with no change here.

### 3.5 The wishlist footer

`LibraryScreen.svelte`'s Wishlist tab, when it lists at least one game not yet out, ends with `We'll tell you in your inbox the day each one comes out.` (`profile.html`). The words go in `src/lib/words/you/`, not `en.ts`. This lands with Unit C, the first unit in which the sentence is true.

### 3.6 Keys and the pad

- Keyboard: Tab order is title row, chips, rows, `Show more`. Chips are a group that Left and Right move through. Enter or Space opens a row. Focus is visible on every stop at every layout. After a filter change, focus stays on the chip and a polite live region says how many rows are shown.
- Gamepad, through `src/lib/pad`: the stick or D-pad moves through chips and rows; A opens; B goes back (`backTo`, or the feed from `/inbox`); the back triggers move along the menu bar as they do everywhere (owner, 2026-12-06 00:34 UTC). `#inbox.pad` is the picture.
- Targets are at least 44 by 44 CSS pixels. Nothing depends on hover. Motion honours `prefers-reduced-motion`.

## 4. The result of a report

### 4.1 Why a table

A decision deletes its report rows, so by the time there is something to tell, nothing remembers who to tell. This is the one notice that cannot be read from what exists.

`ReportOutcome(id, userId, kind, outcome, decidedAt)`: `kind` is `game | review | answer | talk | reply | help_answer`; `outcome` is `left_up | taken_down`. **It holds no id of the thing reported and no id of the person reported.** From the table alone nobody can tell what a member reported, only that they reported one talk and it came down. That is all the row on screen says, and all the table can leak.

### 4.2 Writing it

`recordOutcomes(tx, reporterIds, kind, outcome, at)` lives in `src/features/actions/repository.ts` and is exported from the actions barrel. Like `receipted`, only `repository.ts` files may import it, and the architecture test says so. It is called **inside the decision's transaction, before the report rows are deleted**, in:

- `src/features/checks/repository.ts`, where `closeReports(gameId)` runs (`game`);
- `src/features/reviews/repository.ts`, at the staff decision on a review or an answer;
- `src/features/talks/repository.ts`, at the staff decision on a talk or a reply;
- `src/features/gethelp/repository.ts`, at the staff decision on a help answer (section 8).

**A take-down that deletes other reports with it.** On `main` a take-down deletes more report rows than the ones on the post decided: taking down a talk or a reply also deletes the reports on every reply under it (`src/features/talks/repository.ts:165-166`), and taking down a review also deletes the reports on its answer (`src/features/reviews/repository.ts:118`). Unit F writes a `taken_down` outcome for **every report row that transaction deletes**, so no reporter is left without an answer: the reporters of the post decided get its kind, and a reporter of a reply or an answer that went with it gets `reply` or `answer`. What they reported is no longer shown, which is what the row says. Unit F reads the reporters with the same `where` the `deleteMany` uses, in the same transaction, immediately before it, so the two cannot name different rows. A `leave` deletes only the reports on the post decided, and only those reporters get `left_up`.

Rules: one row per distinct reporter per decision, and a member who reported both the post and something under it gets one row, with the kind of the post decided; none for a reporter who is not `active`; none for a member who reported their own post, if any path allows that; the function returns nothing, and no caller returns, logs, or renders a reporter id. A maker hiding a post on their own game is not a staff decision and writes nothing. A decision that only clears reports because the post was deleted by its author writes nothing. Page reports have no decision on `main`; the function accepts no `page` kind until that path exists.

`sweepCommands` deletes outcomes older than 90 days in its existing hourly run. `finishDeletion` deletes a leaving member's outcomes by name.

### 4.3 The row

A flat row: `We looked at your report`, then one line:

| | `taken_down` | `left_up` (proposed, decision 15) |
|---|---|---|
| `game` | `The game you reported was taken down. Thank you.` | `The game you reported stays up. It doesn't break our rules. Thank you for telling us.` |
| `review` | `The review you reported was taken down. Thank you.` | the same shape with `review` |
| `answer`, `help_answer` | `The answer you reported was taken down. Thank you.` | the same shape with `answer` |
| `talk` | `The talk you reported was taken down. Thank you.` | the same shape with `talk` |
| `reply` | `The answer you reported was taken down. Thank you.` | the same shape with `answer` |

The row names no game, no person, and no words from the post. It is never a link.

## 5. What pings you

`/inbox/alerts`, `AlertsPage.svelte`, from `#pings`.

- Five switches, each a library `Switch` with a visible label and hint:

  | Switch | Hint | Default | Kinds |
  |---|---|---|---|
  | `Answers to you` | `To your reviews, talks and questions` | on | `talk_reply`, `review_answer`, `help_answer` |
  | `Playtest invites` | `When a maker lets you in` | on | `playtest` |
  | `Wishlist games coming out` | — | on | `wishlist_out` |
  | `Updates to games you follow` | `New versions and news` | off | `game_update` |
  | `Likes and new followers` | — | off | `review_liked`, `talk_liked`, `follower` |

- `parent_answer`, `report_outcome`, and `talk_shared` always light the bell: they are rare, and each answers something the member or a friend did on purpose.
- **What a switch means in this slice:** whether that kind lights the bell. Everything still lists. The drawn lede, `Everything shows in your inbox. Pick what also comes to your phone.`, promises phone alerts that Slice 11 builds, so it is not shown. Proposed lede (decision 8, Gate 6): `Everything shows in your inbox. Pick what lights up the bell.` The `Your phone has alerts off for Ruken` tile is Slice 11's and is not built. When Slice 11 adds phone alerts, the same five booleans are the member's standing choice.
- A member with no `InboxState` row has the defaults; the row is made on first write.

`PUT /api/inbox/alerts` with `{ "kind": "answers" | "playtests" | "wishlist" | "updates" | "likes", "on": boolean }` and an `Idempotency-Key`, the full Slice 5 command contract, receipted in the inbox repository (`setAlert`), with no undo. Limit `api:inbox:alerts`, 30 a minute. The receipt's kind is `alert` and its fingerprint covers both the switch and `on`, so the same key with another switch is the ordinary bare `409`. The stored result is `{ on }` and nothing else: `receipted` refuses a string under a key named `kind`. The answer is `200 { on }` through `respond`, the same on a replay; the page already knows which switch it sent.

The switch flips at once, shows busy, and on failure flips back with `That didn't save. Try again.` beside it (`#pings.failed`), announced politely. After a save the page calls `invalidate("inbox:new")`. States: `data-state` `ready | saving | failed` on each switch row.

## 6. Get help: the player's side

A new feature, `gethelp`, owns the three help tables, the game page's card, the thread, and the maker's and staff's reads of them. The inbox reads it only to show `help_answer` rows.

### 6.1 Asking

The `Good to know` `<Tile>` in `src/features/games/GamePageScreen.svelte` gains `Get help from <maker>` beside `Report this game`, as `game.html` draws it: the button goes in the tile's `actions` snippet, which `Tile.svelte` already draws in the foot before the `more` button that is `Report this game`. `GoodToKnow.svelte` is the `<dl>` of facts inside the tile and does not change. `games` sits below `gethelp` in the layers, so `GamePageScreen` takes the button as an optional `help` snippet, as it takes `reviews`, `talks`, and `sendCard`, and `src/routes/g/[slug]/+page.svelte` fills it; the card (`HelpCard.svelte`) and its words load on first press.

- Shown to everyone who can see the page. Signed out, pressing it asks to sign in and returns to the page. The game's own maker does not see it.
- The card, from `#helpp`: `Get help from <maker>`, `You and <maker>'s team see this. Ruken staff see it if one of you reports it. <maker>'s answer comes to your inbox.`, the topic chips, `What happened?`, and one button whose label says what is missing: `Pick what it's about`, then `Say what happened`, then `Send to <maker>`; `Sending` while busy; `Try again` after `That didn't send. Check your Wi‑Fi or data, then try again.`, with the words kept in the box. Sent: `Sent to <maker>` / `Their answer will come to your inbox.` / `Done`.
- Topics: `It won't start` (`wont_start`), `My save` (`save`), `Something else` (`other`). `Something I bought` (`bought`) is in the enum and not offered until Slice 9 gives a member something to buy inside a game (decision 10).
- Words: 1 to 1,000 characters after trimming; counted in code points; held as plain text and always shown as text.
- **One open question per game.** If the member already has an open thread for this game, the button goes to that thread instead of opening the card (decision 11). The database holds this with a partial unique index.

`POST /api/games/[slug]/help` with `{ "topic", "words" }` and an `Idempotency-Key`: the full command contract. `slugProblem` first. The game must be in view for the viewer (section 2.2 rule 3), else `404` with the same body as a game that does not exist. The viewer's own game is `403`. Limits, checked before the transaction: `api:help:ask` 3 an hour and 10 a day per member, and 30 an hour per game across all members, so one game's maker cannot be flooded. The receipt and the thread with its first message are one transaction.

**The two answers, and the `409` that is not a key clash.** `ask` in the `gethelp` repository always returns a result, never a refusal, for these two cases, and the result is one `receipted` accepts as it is today, `{ threadId: "<id>", existing: boolean }`:

| The effect finds | Stored result | The route answers |
|---|---|---|
| no open thread: it makes the thread and its first message | `{ threadId, existing: false }` | `201 { "thread": "<id>" }` |
| an open thread for this member and game: it writes nothing but the receipt | `{ threadId, existing: true }` | `409 { "thread": "<id>" }` |

- The effect makes the thread with `INSERT … ON CONFLICT ("userId", "gameId") WHERE state = 'open' DO NOTHING RETURNING id`. When nothing comes back it reads the open thread's id and returns `existing: true`. Two asks at once with different keys cannot both make a thread and cannot abort the transaction on the unique index: the second waits, inserts nothing, and answers with the first one's thread.
- The route does not hand this answer to `respond`. It reads the result and maps `existing` to the status, sending `thread` and never `existing`. Every other answer (`{ limited }`, `403`, `404`, a bare `409`) goes through `respond` unchanged.
- **Telling the two `409`s apart.** A reused `Idempotency-Key` with a different body is still `receipted`'s bare `409` with an empty body, written by `respond`. An open thread is `409` with a JSON body that names `thread`. The card goes to the thread when the body names one, and shows `Try again` (with a fresh key) when it does not. Nothing in `src/features/actions/` changes for this: `Refusal` stays `403 | 404 | 409`, the check on results stays as strict, and idempotency is as it was.
- A replay of the same key and body gets the stored result back and so the same status and body, `201` or `409`, as the first time.
- Because `existing: true` is a result, its receipt commits. That is right: the ask was answered, and the answer must be the same if the request is sent again.

### 6.2 The thread

`/inbox/help/[id=id]`, `HelpThread.svelte`, from `#helpthread`. Only the member who asked may load it; for anyone else, and for a game no longer in view for that member, the answer is `404`.

- Head: `Your question`, `You and <maker>'s team see this. Ruken staff see it if one of you reports it.`, the game's row, and the topic. While our AI checks messages, this line, the card's and the maker's have one more under them: `Our AI checks messages for scams and harm to a child. It can hide one like that, and then Ruken staff see that one.` It leaves out the scams while one wouldn't be hidden (AI moderation spec).
- Messages in time order. The member's are theirs; the maker's carry the **studio's** name, never the name of the person who typed (the team rule: `Only their team sees it`).
- An answer taken down by staff shows in its place `This answer was taken down.` (proposed, decision 15) and none of its words.

The state shown is worked out from the rows, not stored, except `fixed`:

| `data-state` | When | Shows |
|---|---|---|
| `sent` | open; the last message is the member's; less than 2 days old | `<maker> has it. We'll tell you in your inbox when they answer.` and `Add more` |
| `waiting` | open; the last message is the member's; 2 days or more | `<maker> hasn't answered in 2 days.` and `Add more`, then one line with a link to `/help` (proposed: `You can add more, or look in Help.`, decision 9). No `Ask Ruken instead`: not as a button, not disabled, not hidden in the markup |
| `answered` | open; the last message is the maker's | `That fixed it`, `Write back`, and `Report this answer` on each maker message that is not taken down |
| `writing` | the write box is open | `Write back to <maker>` or `Add to your question`, the box with `Write here…`, `Send to <maker>` / `Sending` / `Try again`, and on failure `That didn't send. Your words are still here.` |
| `fixed` | the member said so | `Glad it's fixed. We told <maker>.` and `I still need help` |
| `report`, `reported` | section 8.1 | the report card |
| `loading`, `failed` | | skeleton; `Your question didn't load` and `Try again` |

- `Write back` and `Add more` open the write box. `POST /api/help/[thread=id]/messages` with `{ "words" }`: command contract; the asker only (`404` otherwise); the thread must be open (`409` if fixed); 1 to 1,000 characters; limit `api:help:write` 20 an hour per member, and at most 5 member messages in a row with no answer between (`429` with the ordinary slow-down words). Stored result `{ messageId }`; the route answers `201 { "message": "<id>" }`.
- `That fixed it`: `PUT /api/help/[thread=id]/state` with `{ "state": "fixed" }`. `I still need help`: the same with `"open"`, which reopens the thread and opens the write box. Stored result `{ fixed: boolean }`, answered `200`. A reopen when the member has since opened another question for the same game changes nothing and uses the same shape as section 6.1: stored result `{ threadId: "<the open one>", existing: true }`, answered `409 { "thread": "<id>" }`, told from a key clash by its body. Command contract; limit `api:help:state` 20 an hour.
- "2 days" is 48 hours from the member's last message, worked out by the server from the clock port and sent as a boolean, so a device with a wrong clock shows the right state.
- Opening a thread does not mark anything seen; the inbox watermark does that.
- **Every stored result in this slice passes `receipted` as it is**, holding only booleans, finite numbers, and strings under `…Id` keys: alerts `{ on }`; ask `{ threadId, existing }`; write back and a maker's answer `{ messageId }`; state `{ fixed }` or `{ threadId, existing: true }`; report an answer `{ reported: true }`; the staff decision `{ hidden: boolean }`; a talk send `{ sent: <n> }`, as a game send has today. A unit that wants another value in an answer adds it at the route from what it already knows, never to the receipt.

### 6.3 Who sees what

| | The asker | The game's maker | Staff | Anyone else |
|---|---|---|---|---|
| The thread | yes, while the game is in view for them | yes, while they are the game's maker | only the reported answer and the messages before it, without the asker's name (section 8.2) | `404` |
| That it exists | | | | no count, no row, no different status code |

A thread never appears on a public page, in search, in the feed, or in `/api/v1` for another maker's token. When the asker leaves, their threads leave the Studio inbox at once (`status = 'active'` in the maker's read) and are deleted at purge.

## 7. The Studio inbox

### 7.1 The list

`/make/inbox`, `StudioInbox.svelte` in `src/features/studio/`, from `studio.html#inbox`: `Studio inbox` / `News for <studio>. Your whole team sees it.`, chips `Everything`, `Needs you`, `News`.

This slice puts two kinds of row in it:

| Row | Chip | Words | Opens |
|---|---|---|---|
| An open thread whose last message is the player's | `Needs you` | `<player> needs help with <game>`, the quote and time, `Answer` | `/make/inbox/help/<id>` |
| A thread the player marked fixed, for 30 days | `News` | `<player> said that fixed it` / `<game>` (proposed, decision 15) | `/make/inbox/help/<id>` |

Empty: `Nothing new` / `Checks, reports, reviews and team news show up here.` The other rows the picture draws (a check passed, Owner's OK, shares, a reported reply, Ruken answered, reviews, a sale, the team) belong to the slices that build those things; each adds its rows to this list when it ships (section 14.2). The list is the maker's games' threads, across games, newest first, 20 a page with the same cursor rule as section 2.6. The player is shown by the name their posts on the game page show.

### 7.2 Answering

`/make/inbox/help/[id=id]`, `HelpAnswer.svelte`, from `#helpans`: `<player> needs help` / `<player> and your team see this. Ruken staff see it if one of you reports it. Your answer goes to <player>'s inbox.`, a card `<game> · <topic> · <time>`, the messages, `Write to <player>`, `Send to <player>` / `Sending…` / `Try again`, and on failure `It didn't send. Check your Wi-Fi or data, then try again.` After sending: `It's in <player>'s inbox.`, `If <player> writes back, it shows in your Studio inbox.`, and `Back to Studio inbox`.

- The picture's `Undo` on that toast is not built (decision 12): an answer is in the player's inbox the moment it is sent, and taking back words someone may have read is a different promise from undoing a like.
- `Something you can't fix? Pass it to Ruken` is Slice 11's and is not drawn.
- A maker cannot answer a fixed thread (`409`); they can read it.

### 7.3 The maker API, the CLI, and MCP

| Browser | `/api/v1` | CLI | MCP tool | Parity id |
|---|---|---|---|---|
| `GET /api/make/[game]/help` | `GET /api/v1/games/[game]/help` | `ruken inbox <game>` | `list_help` | `help` |
| `GET /api/make/[game]/help/[thread=id]` | `GET …/help/[thread]` | `ruken inbox read <game> <thread>` | `read_help` | `help-read` |
| `POST /api/make/[game]/help/[thread=id]/messages` (stored result `{ messageId }`, answered `201`) | `POST …/help/[thread]/messages` | `ruken inbox answer <game> <thread> --words "<text>"` | `answer_help` | `help-answer` |
| the `tellFollowers` field on `POST` and `PATCH /api/make/[game]/updates` | the same field on `POST /api/v1/games/[game]/updates` and `PATCH /api/v1/games/[game]/updates/[id]` | `ruken post … --tell-followers` and `ruken post change … --tell-followers` | the same field on `add_post` and `change_post` | the existing `post` and `post-change` rows in `parity/media.json` |

- The command is `inbox`, because the CLI reserves `help`. The rows live in a new `packages/ruken/parity/inbox.json`. Each handler, its `/api/v1` twin, its command, its MCP tool, and its row land in **one unit** (J for help, G for the switch), so `tests/packages/ruken-parity.test.ts` is green at every commit on `main`.
- The browser handlers are new, so they use the strict Origin check and `noStore` and are not added to the `older` set. Writes carry an `Idempotency-Key` and are receipted in the `gethelp` repository. The `/api/v1` handlers use the token helper in `src/routes/api/v1/api.server.ts` as their neighbours do; Unit J adds `thread` to the params that `api(...)` checks with the `id` matcher there, beside `review` and `talk`, so a `[thread]` that is not an id is refused before any handler runs.
- `PATCH make/[game]/updates` is in the architecture test's `older` Origin set today and stays there; Unit G adds a field to it and does not change its verb or its checks.
- A read answers with the game's threads only, the player's shown name, the topic, the messages, and the state. It never carries the player's id, email, phone, age band, or whether an answer was reported.
- Limits: `api:help:answer` 60 an hour per maker.

### 7.4 Studio home

`StudioHome.svelte` shows `<n> new in your Studio inbox` when `n > 0`, linking to `/make/inbox`. `n` = threads that need an answer, plus fixed news newer than `InboxState.studioSeenAt`. Opening `/make/inbox` marks `studioSeenAt` by the same seen call with `{ "asOf", "studio": true }`; Unit J adds that field to `src/routes/api/inbox/seen/+server.ts` and to `markSeen`, both of which Unit B made. The menu bell stays the member's inbox (decision 7).

### 7.5 Tell my followers

`UpdatePost.svelte` gains the switch `Tell my followers`, off by default, from `#r-post`. The drawn hint, `It shows up in the feed of people who follow <studio>.`, describes a card in the feed that no slice has built and that `/feed`'s budget has no room for; the proposed hint (decision 13, Gate 6) is `It goes to the inbox of people who follow <studio>.`

- Saving an update with the switch on writes an `UpdateTell` row for it; saving with it off deletes the row. Both happen in the update's own save, in `createPost` and `editPost` in `src/features/games/repository.ts`. The choice holds no words, so it is never held for a check: on an edit of a live game's published update it is saved at once while the new title and body wait in `heldTitle` and `heldBody`.
- **People who follow the game** always get the update in their inbox: the follow toast promised it (`Updates about <game> will come to your inbox`). The switch adds **people who follow the maker** (decision 14).
- Nothing is sent when the update is saved. The update shows in inboxes when it is public: `waiting` false, `publishedAt` passed, and its game in view. The two ways an update is not yet public are different rows on `main`, and the branch handles both:
  - **On a live game** a new update is saved with `waiting` true and is held for the staff check. It tells nobody until `promoteMedia` clears `waiting` and sets `publishedAt`, and that moment is its `at`.
  - **On a game that is not live** a new update is saved with `waiting` false and `publishedAt` at the save. `waiting` alone would let it through, so the branch must also require the game to be `live` (section 2.2 rule 3). It tells nobody while the game is a draft. When the game goes live it keeps the `at` it was saved with: nobody could follow the game before it was live, so no game follower has `publishedAt > followedAt`; a maker's follower, with the switch on, finds it listed at that older time.
- Editing an update does not move its `at`, so nobody is told twice. Deleting the update removes its row and its tell.
- `GameUpdate` gains no column: the choice is its own table, so no earlier migration's table changes.

### 7.6 A talk shared with friends

`Send` on a talk opens the existing `SendCard` (lazy, in `src/features/sends/`). The owner's rule of 2026-12-11 00:39 UTC puts it in each friend's inbox, not in `Your turn`, which stays for games.

`POST /api/talks/[talk=id]/sends` with `{ "to": ["<handle>", …] }` and an `Idempotency-Key`: the same contract and the same answers as `POST /api/sends`. The route checks the talk is in view for the sender through the `talks` barrel; then `sendTalk` in `src/features/sends/repository.ts` checks every recipient is a friend (`mutual`), answers one uniform `403` if any is not, spends the same `sendLimit` as game sends, and writes `TalkSend(fromId, toId, talkId)` rows, unique on the three, receipted with the stored result `{ sent: <n> }` and `undo: { type: "talk_send", ids }`. The existing undo path takes a send back once Unit H adds `talk_send` to the `Undo` type in `src/features/actions/ports.ts` and a case to `undoCommand` in `src/features/actions/repository.ts` that deletes `TalkSend` rows with `fromId` the viewer and `id` in `ids`, as the `send` case does for `GameSend`.

The recipient sees the row only while the sender is active, the two are still friends, and the talk and its game are in view **for the recipient**: a talk about an 18+ game sent to a 15-year-old friend produces no row and no count, and the sender is told nothing different.

## 8. Reporting an answer, and staff

### 8.1 The player's report

`Report this answer` on a maker's message opens the card from `#helpthread.report`: `What's wrong with it?`, the reasons `It's mean or hateful` (`hateful`), `It asks for my password or money` (`scam`), `It's spam` (`spam`), `Something else` (`other`), a note box `Tell us what's wrong (you can leave it empty)` (at most 500 characters), and `Send report`. Then `.reported`: `Thanks for telling us` / `Someone at Ruken will look at it. Your question stays open.` / `Done`.

`POST /api/help/messages/[message=id]/report` with `{ "reason", "note" }` and an `Idempotency-Key`: command contract; only the thread's asker, only a maker's message, only one not already taken down (`404` otherwise, one body); one report per member per message, a repeat updating the reason and note (`changedAt`); limits shared with Slice 5's post reports. The maker is not told, by a row, a count, a status code, or a change in what their API returns.

### 8.2 The staff queue

- `/staff/reports` gains a group for help answers, after talks, through `reportList` in `src/features/staff/staff.ts`, which reads the `gethelp` barrel.
- The case, `/staff/reports/help/[id=id]`: the game, the studio, the reported answer, the messages before it in the thread labelled `Player` and `Maker`, the reasons with a count each, and the notes. **No reporter's name, handle, id, or picture, and since the reporter is the asker, no asker's name either.** The notes are shown as text with no author.
- `POST /api/staff/help/[message=id]` with `{ "decision": "leave" | "take_down", "reason" }`: staff only (`mayReadReports`, from the `checks` barrel, as `reviews` and `talks` do; anyone else `404`), command contract, receipted, stored result `{ hidden: boolean }`. `reason` is one of the four `HelpReportReason` values, required with `take_down` and refused with `leave` (`400`). In one transaction: `take_down` sets `hiddenAt`, `hiddenReason`, `hiddenById` on the message, all three together as `HelpMessage_hidden_check` requires; then `recordOutcomes` for the reporters; then the report rows are deleted.
- After a take-down the player sees section 6.2's placeholder. The maker sees their own words marked as taken down, with the reason staff gave if the existing talk take-down shows one, and nothing about who reported.

## 9. Database migrations, rollback, and the preview database

### 9.1 Migrations

Three migrations, all in Unit A, making seven tables, each made only of `CREATE TYPE`, `CREATE TABLE`, `CREATE INDEX`, and `ALTER TABLE … ADD CONSTRAINT` **on tables the same file creates**. No statement names a table an earlier migration made except as the target of a foreign key. The models go in a new `prisma/schema/inbox.prisma`.

**`20261221090000_slice5b_inbox`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `InboxState` | `userId` text PK → `User`; `seenAt` timestamptz default epoch; `studioSeenAt` timestamptz default epoch; `pingAnswers` bool default true; `pingPlaytests` bool default true; `pingWishlist` bool default true; `pingUpdates` bool default false; `pingLikes` bool default false; `changedAt` timestamptz | FK `ON DELETE RESTRICT` | `inbox` |
| `ReportOutcome` | `id` text PK; `userId` text → `User`; `kind` enum `ReportOutcomeKind`; `outcome` enum `ReportOutcomeResult`; `decidedAt` timestamptz | index `(userId, decidedAt)`; index `(decidedAt)` for the sweep; FK `RESTRICT` | `actions` writes and sweeps; `inbox` reads |

**`20261221090100_slice5b_tells`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `UpdateTell` | `updateId` text PK → `GameUpdate`; `askedAt` timestamptz | FK `ON DELETE CASCADE` (the tell is part of the update) | `games` |
| `TalkSend` | `id` text PK; `fromId` text → `User`; `toId` text → `User`; `talkId` text → `Talk`; `sentAt` timestamptz | unique `(fromId, toId, talkId)`; index `(toId, sentAt)`; users `RESTRICT`, talk `CASCADE`; check `fromId <> toId` | `sends` |

**`20261221090200_slice5b_help`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `HelpThread` | `id` text PK; `gameId` text → `Game`; `userId` text → `User`; `topic` enum `HelpTopic` (`wont_start`, `bought`, `save`, `other`); `state` enum `HelpState` (`open`, `fixed`); `madeAt`; `lastAt`; `fixedAt` nullable | unique `(userId, gameId) WHERE state = 'open'`; index `(gameId, lastAt)`; index `(userId, lastAt)`; both FKs `RESTRICT` | `gethelp` |
| `HelpMessage` | `id` text PK; `threadId` → `HelpThread`; `userId` → `User`; `fromMaker` bool; `words` text; `madeAt`; `hiddenAt` timestamptz nullable; `hiddenReason` nullable enum `HelpReportReason` (`HelpReportReason?` in Prisma: the same enum a report's `reason` uses, as `TalkReply.hiddenReason` is `PostReportReason?`); `hiddenById` text nullable → `User` | index `(threadId, madeAt)`; thread `CASCADE`, writer `RESTRICT`, `hiddenById` `SET NULL`; check `char_length(words) BETWEEN 1 AND 1000`; `HelpMessage_hidden_check`: `("hiddenAt" IS NULL) = ("hiddenReason" IS NULL) AND ("hiddenById" IS NULL OR "hiddenAt" IS NOT NULL)`, word for word the rule of `TalkReply_hidden_check` and `ReviewAnswer_hidden_check` | `gethelp` |
| `HelpReport` | `id` text PK; `userId` → `User`; `messageId` → `HelpMessage`; `reason` enum `HelpReportReason` (`hateful`, `scam`, `spam`, `other`); `note` text nullable; `madeAt`; `changedAt` | unique `(userId, messageId)`; index `(messageId)`; user `RESTRICT`, message `CASCADE`; check `note IS NULL OR char_length(note) <= 500` | `gethelp` |

Ids are cuid2-shaped, as the `id` matcher requires. Enum names are new; no existing enum gains a value. `HelpReportReason` is created before `HelpMessage` in its file, since the message's `hiddenReason` uses it. Foreign-key actions follow `talks.prisma`: a person's rows `RESTRICT`, so a purge that forgets a table fails loudly instead of deleting silently; a part of a whole `CASCADE`.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/` gains one file per migration, newest first: `DROP TABLE` for each table in reverse order of dependence, then `DROP TYPE` for each enum. **No `CASCADE`**: a drop that would take something else with it must fail. No `DROP … IF EXISTS` on anything an earlier migration made.

`tests/scripts/slice5b-migrations.pg.ts`, on a real Postgres as its Slice 5 sibling does:

1. Start from the schema at `20261220090200_slice5_talks` with seeded rows in every table the notices read.
2. Take a fingerprint: every table's columns, constraints, and indexes, and a checksum of every row.
3. Apply the three migrations. Assert every new table, index, constraint, and enum exists; the partial unique index refuses a second open thread and allows a second after the first is fixed; each check constraint refuses a bad row, and `HelpMessage_hidden_check` refuses `hiddenAt` without `hiddenReason`, `hiddenReason` without `hiddenAt`, and `hiddenById` without `hiddenAt`; `RESTRICT` refuses deleting a user who has a row in each table.
4. Assert the fingerprint of every pre-existing table is unchanged.
5. Insert rows in every new table, run the three rollback files, and assert the schema and every pre-existing row match step 2 exactly, and that no new type or table remains.
6. Apply forward again, to prove the pair can be repeated.
7. Read each migration's SQL and fail on any statement other than the four kinds in 9.1, and on any `ALTER TABLE` or `CREATE INDEX` naming a table the file does not create.

The existing test that V1's 31 migrations are byte-equal stays green untouched.

### 9.3 Leaving, purge, and append-only

- **Leaving** (`pending_deletion`): section 2.2 rule 2 and section 6.3 hide the member from every read at once. No row is changed.
- **Purge** (`finishDeletion` in `src/features/accounts/`): deletes by name, in an order the foreign keys allow, the member's `HelpReport`, `HelpMessage` (theirs in others' threads included), `HelpThread` (with its messages and their reports), `TalkSend` (both directions), `ReportOutcome`, and `InboxState`. `hiddenById` is set null by its key. These are the **six tables that name a member**; the seventh, `UpdateTell`, names only an update and leaves with it by `CASCADE`.
- **A leaving maker's games.** `finishDeletion` treats the maker's games in two ways on `main`, and the threads follow each:
  - **Games that are not live** (`removedGames(userId)`) are removed. Their `HelpThread` rows are deleted by name with `where: { game: removed }`, beside the existing `playtester` and `gameMark` deletes and before `takeGamesOff`, so `HelpThread.gameId`'s `RESTRICT` never blocks the purge. Their messages and those messages' reports go with them by `CASCADE`.
  - **Live games** pass to `ruken-custodian` in `takeGamesOff`, and their threads stay with the game. The maker's own messages in them are deleted as that member's `HelpMessage` rows; the askers' messages stay. Such a thread reads as `sent` and then `waiting` for its asker, with `Add more` and the line to `/help`; no one is left to answer it, and the custodian account has no session to read it with.
- A `.pg.ts` test purges a member who has a row in every one of the six, and a maker with a live game and a game that is not live, each with a thread; it asserts that no row naming the member remains, that the removed game's threads are gone, that the live game's threads remain with the askers' messages, and that nobody else's thread lost a message it should keep.
- **None of the seven tables is append-only.** The 14 append-only delegates are listed in `tests/scripts/seed.test.ts:95-103`, and that list does not grow.
- **`tests/scripts/seed.pg.ts`**, all in Unit A: `TABLES` gains the seven (`InboxState`, `ReportOutcome`, `UpdateTell`, `TalkSend`, `HelpThread`, `HelpMessage`, `HelpReport`), and the `keys` map gains `InboxState: ["userId"]` and `UpdateTell: ["updateId"]`, because neither has an `id` column and `snapshot()` orders by `"id"` unless told otherwise. Line 305 requires a seeded row in every table of `TABLES`, so the seed rows land in the same unit (section 9.4).

### 9.4 The preview seed

The whole of this seed is written in **Unit A**. Every row below is plain data that needs only the schema, and writing it once means `seed.pg.ts` is green at Unit A's merge commit with all seven tables in `TABLES`, and no later unit has to share `scripts/seed-preview.ts`. Unit L makes the one later pass, for anything a unit in between found missing and wrote down in its PR; journeys make their own rows on top of the seed, as they do today. `tests/scripts/seed.test.ts`'s count of seeded ids that an address names grows by the seeded help threads and messages, in Unit A.

`scripts/seed-preview.ts` gains, for the seeded members and games: one of every notice kind for one member, with some before and some after a `seenAt` so both groups show; more than 20 rows for another so `Show more` shows; a member with none; a liked review with 12 likers; a follower with a page and one without; an 18+ game update followed by an under-16 member (must not show); a reply from a leaving account (must not show); a help thread in each state (`sent`, `waiting` with a message 3 days old, `answered`, `fixed`, one answer reported, one taken down); an update with `Tell my followers` on and one off. Seeded ids that an address names are cuid2-shaped. The seed stays repeatable.

## 10. Feature architecture, layers, words, rules, and security invariants

Two features are added, both with a server barrel and a browser barrel as every feature has:

```
src/features/gethelp/
  gethelp.ts            server barrel: ask, thread, write, setState, report, forMaker, answer, reported, decide
  gethelp.browser.ts    browser barrel: HelpCard, HelpThread, HelpAnswer, HelpCase
  repository.ts         the only file here that names Prisma; the only writer of the three help tables
  rules.ts              pure: topic and word checks, the shown state from rows and a clock
  HelpCard.svelte  HelpThread.svelte  HelpAnswer.svelte  HelpCase.svelte  HelpReport.svelte
src/features/inbox/
  inbox.ts              server barrel: inboxPage, inboxNew, markSeen, alerts, setAlert
  inbox.browser.ts      browser barrel: InboxScreen, AlertsPage
  repository.ts         noticeRows and its two callers; InboxState reads and writes
  rows.ts               pure: a database row to the data a row component needs; cursor encode and decode
  InboxScreen.svelte  InboxRow.svelte  AlertsPage.svelte
src/lib/words/inbox/    shape.ts  en.ts  index.ts   (lazy, as words/maker/ is)
src/lib/words/gethelp/  shape.ts  en.ts  index.ts   (lazy)
```

Other features change only where the thing they own changes: `actions` (`recordOutcomes`, the sweep; then the `talk_send` member of `Undo` in `ports.ts` and its case in `undoCommand`), `sends` (`sendTalk`), `games` (`UpdateTell` in the update's save, the reserved slug, the `help` snippet in the `Good to know` tile of `GamePageScreen.svelte`), `checks`, `reviews`, `talks` (one call each to `recordOutcomes`; `Send` in `TalkThread.svelte`), `profiles` (the reserved handle), `accounts` (purge), `you` (the footer), `studio` (`StudioInbox.svelte`, the home line, the switch), `staff` (the group and the case route), `shell` (`Frame.svelte`, `consent-routes.ts`), `feed` (two lines in `FeedScreen.svelte`), `pages` (Privacy).

### Layers

`LAYERS` gains `gethelp` then `inbox`, both after `talks` and before `you`:

`… playtest, reviews, talks, gethelp, inbox, you, studio, staff, pages, routes`

- `gethelp` imports `accounts`, `games`, `actions` (for `receipted`, `fingerprint`, and `recordOutcomes`), and `checks` (for `mayReadReports`, which guards the staff read and the staff decision, as it does in `reviews` and `talks`). It imports nothing above it. `studio` and `staff` import its barrel; the game page and thread routes import it.
- `inbox` imports `accounts`, `games`, `profiles`, and `actions` (for `receipted` and `fingerprint`, which `setAlert` needs for `PUT /api/inbox/alerts`; only `src/features/inbox/repository.ts` imports `receipted`, as the architecture rule requires). It does **not** import `gethelp`, `talks`, `reviews`, `sends`, or `playtest`: it reads their tables in SQL and their rules are held equal by test (below). This keeps the inbox's barrel small enough to sit in the root load.
- `BARRELS` gains both server barrels (16 becomes 18).
- `games` cannot import `gethelp`. The game page route gives `GamePageScreen` the `help` snippet.

### Words

- All inbox words are in `src/lib/words/inbox/`; all help card, thread, and report words in `src/lib/words/gethelp/`. Studio inbox words go in `words/maker/`, the staff case's in `words/staff/`, the wishlist footer in `words/you/`, the two switch words for an update in `words/maker/`, and the one label `Get help from <maker>` in `words/gamepage/`, since it is on the game page's first paint.
- **`src/lib/words/en.ts` gains nothing.** `menu.inbox` and `menu.inboxNew` are already there.
- The no-raw-words test covers every new component. Both shapes and their English are complete in Unit A, so no later unit changes either folder (section 12's table).

### Architecture rules (`tests/architecture.test.ts`)

Added in Unit A, before any code they guard exists:

1. The two layers and the two barrels.
2. **The feed barrel walk** also bans features `inbox` and `gethelp` and words `inbox` and `gethelp`.
3. **`/feed`'s first-load walk** also bans features `inbox` and `gethelp`, words `inbox` and `gethelp`, and the components `InboxScreen`, `InboxRow`, `AlertsPage`, `HelpCard`, `HelpThread`.
4. `src/features/shell/` and `src/lib/ui/MenuBar.svelte` import nothing from `features/inbox`: the bell's number arrives as data.
5. Only `repository.ts` files import `recordOutcomes`, beside the same rule for `receipted`.
6. `noticeRows` is named in `src/features/inbox/repository.ts` only.
7. The inbox repository contains no `create`, `update`, `upsert`, `delete`, `INSERT`, `UPDATE`, or `DELETE` naming any model but `InboxState`: it reads everything else.
8. The strings `Ask Ruken` and `Pass it to Ruken` appear nowhere under `src/` (until Slice 11 removes the rule).
9. No new handler is added to the `older` Origin set; the existing rule then requires the strict check and `noStore` on every new mutating handler under `api/`.
10. `pendingDeletion` stays in its three files: the new reads use `status = 'active'` in SQL.

### Notice parity (`tests/features/inbox/parity.pg.ts`)

For each kind, on a real Postgres: build a member, an actor, and a target; assert the row is returned; then apply each way the target can leave view and assert the row and the count both lose it:

| Way out | Kinds it must remove |
|---|---|
| the actor becomes `pending_deletion` | every kind with an actor; a grouped like count drops by one |
| the post is hidden by its maker or by staff | `talk_reply`, `review_answer`, `talk_liked`, `review_liked`, `talk_shared`, `help_answer` |
| a reply's parent is hidden | `talk_reply` |
| the game's state leaves `live` | every kind with a game except `playtest` (its own rule) and `report_outcome` |
| the game is 18+ and the viewer is not an adult; 16+ and the viewer is `under16` | the same |
| the playtest closes (`opensAt` passes, with the game already released), or the tester is removed | `playtest` |
| the wish is removed; the follow is removed | `wishlist_out`; `game_update`, `follower` |
| the two stop being friends | `talk_shared` |
| the parent's answer is revoked | `parent_answer` |
| the update is deleted; the update is `waiting` (held for its check on a live game); the update's game is not live (a draft's update, which has `waiting` false) | `game_update` |

Each case also calls the owning feature's own read (the talk thread, the review list, the game page, the playtest list) for the same viewer and asserts the two agree. Every call, the inbox's and the owner's, is given the same fake clock and the same `opensAt`; the playtest cases run with `opensAt` null, in the future, and in the past, and compare against `playtestsOf(viewer, opensAt, now)`, so the SQL in the `playtest` branch and `eligible` in `src/features/playtest/eligible.ts` cannot drift. When an owner changes its rule and forgets the inbox, this test fails.

### Security invariants

1. **Nothing out of view.** No row, quote, name, count, or dot derives from a game, post, playtest, or thread the viewer could not open now. The bell's number is computed from the same body as the list.
2. **Nobody who left.** No row names, counts, or is delivered to an account that is not `active`.
3. **No reporter, ever.** `ReportOutcome` holds no target. No response to a maker, a reported member, or another member differs by whether a report exists. The staff case for a help answer names neither reporter nor asker. No log line holds a reporter's id beside a target's.
4. **A thread is two parties.** Only the asker and the game's maker can load it; everyone else gets `404` with one body, and timing-equal paths (the same queries run before the answer).
5. **Reads never write.** No `GET` and no page load changes `seenAt` or anything else.
6. **Every write is a guarded command.** Origin check first; viewer; shape; body size; `Idempotency-Key` and a receipt in the same transaction as the effect (the seen call excepted, as its precedent is); a limit under an `api:` key before the transaction; `private, no-store` on every answer. Status codes as Slice 5's table: `401`, `403`, `404`, `409`, `429`.
7. **Words are text.** Help words, notes, and quotes are stored and rendered as plain text; no `{@html}`; lengths are checked in code and by a database check.
8. **Cursors and ids are untrusted.** Shape and length are checked before any query; an id that does not match the matcher never reaches the database.
9. **No address leaks a name.** Addresses carry ids, never handles of askers; a thread's page title is `Your question`, not the game's name, so history and tab titles shared on a family device say little.
10. **A failed inbox fails soft.** The root load returns `0` and the page renders.
11. **Friends only.** A talk send to a non-friend is refused with the one uniform `403` for the whole request, so a sender cannot learn which handle failed.
12. **Limits hold per member and per game** (sections 6 and 7), so neither a member nor a crowd can flood a maker.

### State attributes (`data-state`)

| Element | Values |
|---|---|
| `InboxScreen` | `loading`, `ready`, `empty`, `nomatch`, `failed`, `signedout` |
| `Show more` | `idle`, `loading`, `failed` |
| an alerts switch row | `ready`, `saving`, `failed` |
| `HelpCard` | `topic`, `words`, `ready`, `sending`, `failed`, `sent` |
| `HelpThread` | `loading`, `failed`, `sent`, `waiting`, `answered`, `writing`, `sending`, `fixed`, `report`, `reported` |
| `HelpAnswer` | `ready`, `sending`, `failed`, `sent`, `closed` |
| `StudioInbox` | `ready`, `empty`, `nomatch`, `failed` |
| the menu bell | the existing dot; no new attribute |

Journeys wait on these, never on time.

## 11. Acceptance criteria

1. `/inbox` shows a seeded member one row of every kind in section 2.3, with the words of section 3.2, grouped `New` and `Earlier` by `seenAt`.
2. `Answers` and `Games` show exactly their kinds; the choice survives reload and Back; each no-match state shows its words.
3. `Show more` adds the next 20 with no repeat and no gap, including when a new row arrives between pages.
4. The loading, failed, empty, and signed-out states match `inbox.html` on the four layouts.
5. The bell shows a dot on the feed, You, Studio, and a game page when a pinging row is newer than `seenAt`, and none otherwise; its name is `Inbox, <n> new`. Opening the inbox clears it without a reload. A preload of `/inbox` does not.
6. `/feed`'s first-load JavaScript stays under 153,600 B, and Unit D's PR states the number before and after. Neither feed walk reaches `features/inbox`, `features/gethelp`, `words/inbox`, or `words/gethelp`.
7. Each of the five switches saves by a receipted command, survives reload, changes whether its kinds count toward the dot, and never removes a row from the list. A failed save flips back and says so.
8. Likes are one row per post with a live count; a like and an unlike leave no row.
9. A staff decision on a reported game, review, answer, talk, reply, or help answer gives each reporter one flat row with the right line, and the database holds no link from that row to what was reported.
10. An update reaches people who follow the game always, and people who follow the maker only with `Tell my followers` on; only once public; once per person; never the maker.
11. A talk sent to friends appears in each friend's inbox and not in `Your turn`; a non-friend in the list refuses the whole send.
12. The Wishlist tab shows the footer when it lists a game not yet out.
13. A player can ask from a game page, sees `Sent to <maker>`, and finds the thread in the right state. A second ask for the same game goes to the open thread.
14. A maker sees the question under `Needs you`, answers it from the browser, from `ruken inbox answer`, and from the MCP tool; the player gets `<maker> answered your question`.
15. The player can write back, mark it fixed, reopen it with `I still need help`, and report an answer. After 2 days without an answer the thread shows the waiting state with no `Ask Ruken` text anywhere in the page.
16. A reported answer appears in `/staff/reports`; the case names no reporter and no asker; `Take it down` hides the words from the player and gives the reporter an outcome row.
17. Every case of section 10's parity table passes: nothing 18+, unlisted, taken down, private, hidden, or from a leaving account appears in a row or a count.
18. Every new mutating handler refuses a wrong Origin with `403`, a missing viewer with `401`, a replayed `Idempotency-Key` with the first answer, and over-limit with `429`; every answer is `private, no-store`.
19. The three migrations make the seven tables, roll back to a byte-equal earlier schema and data, and apply again; V1's 31 are untouched.
20. A purged member leaves no row in any of the six tables that name a member (`InboxState`, `ReportOutcome`, `TalkSend`, `HelpThread`, `HelpMessage`, `HelpReport`); a purged maker's games that are not live leave no `HelpThread`, and an update's `UpdateTell` leaves with the update.
21. `tests/packages/ruken-parity.test.ts` is green at every unit's merge commit.
22. Privacy carries the new lines, `PRIVACY_CHANGED` is the merge day at midday UTC, `OWNER_READ` is `null`, and `tests/features/pages/signed.test.ts`, `tests/journeys/legal.pw.ts`, and `tests/routes/privacy-cookies.test.ts` are green.
23. Every new page: library blocks, tokens, and words modules only; WCAG 2.2 AA; full keyboard and gamepad use; four layouts in Chromium and macOS WebKit; no dead link; consent class registered.
24. `docs/superpowers/features.md` lists every journey of section 13, and `plan.md`'s Slice 5b row and the rows of section 14.1 are updated.

## 12. Plan: ordered PR-sized units

Each unit is one PR, reviewed by Neon, and by Opus too when it changes a screen. A unit over about 1,000 changed lines is split before review, along the line its row names; the parts merge one after the other, in the unit's place in the order.

**The units merge in one order, A to L, one open PR at a time.** Three things make any wider plan collide, and each was checked against `main`:

- Every unit from C to K writes a journey, and `tests/features-map.test.ts` fails on a journey test with no line in `docs/superpowers/features.md` as well as on a line with no test. Each of those units must change that one file in its own PR.
- `src/features/inbox/repository.ts` and `tests/features/inbox/parity.pg.ts` are changed by B, E, F, G, H, and J: each adds a branch or a write to the one SQL body.
- `src/features/actions/repository.ts` and `ports.ts` are changed by F (`recordOutcomes`, the sweep) and then by H (the `talk_send` undo); `InboxRow.svelte` and `rows.ts` by C, then F, H, and J; `src/lib/words/maker/` and `packages/ruken/` by G and then J.

With one order there is no pair of units that can be open together, so no file is ever changed by two PRs at once and no unit builds on a file that does not exist yet. A builder may prepare the next unit on a local branch, and opens its PR only when the unit before it has merged.

```mermaid
flowchart TD
  A[A Foundations: migrations, seed, layers, words, consent ids, purge] --> B[B Reading: noticeRows, list, count, seen]
  B --> C[C Inbox screen, frame, wishlist footer]
  C --> D[D The bell and the feed budget]
  D --> E[E What pings you]
  E --> F[F Report outcomes]
  F --> G[G Tell my followers]
  G --> H[H Talks shared with friends]
  H --> I[I Get help: ask and thread]
  I --> J[J Studio inbox, API, CLI, MCP]
  J --> K[K Report this answer, staff case]
  K --> L[L Privacy, last seed pass, feature map, close]
```

Each arrow is the merge order. What each unit truly builds on, which every arrow or chain of arrows above covers:

| Unit | Builds on | Because |
|---|---|---|
| B | A | the tables, the empty `inbox` barrel, the layers |
| C | B | `inboxPage`, `rows.ts`, `GET /api/inbox`, `POST /api/inbox/seen` |
| D | B, C | `inboxNew`; `Frame.svelte` after C's change to it |
| E | B, C | `inbox/repository.ts` and `inbox.ts` after B; the gear on C's screen leads to it |
| F | B, C, E | `inbox/repository.ts` after E; `InboxRow.svelte` and `rows.ts`, which C makes |
| G | F | `inbox/repository.ts` and `parity.pg.ts` after F |
| H | C, F, G | `actions/repository.ts` and `ports.ts` after F; `InboxRow.svelte` and `rows.ts` after F; `inbox/repository.ts` after G |
| I | A, C | the `gethelp` folder; the frame lighting `inbox` on `/inbox/help/…` |
| J | B, G, H, I | `gethelp/` after I; `words/maker/` and `packages/ruken/` after G; `inbox/repository.ts`, `InboxRow.svelte`, `rows.ts` after H; `api/inbox/seen/+server.ts`, which B makes |
| K | F, J | `recordOutcomes`; `gethelp/` after J |
| L | all | the close |

| Unit | What | Merges after | Split line if large | Proof |
|---|---|---|---|---|
| **A** | Foundations: the three migrations (seven tables), `inbox.prisma`, rollback files, `slice5b-migrations.pg.ts`; the whole preview seed of section 9.4 in `scripts/seed-preview.ts`, with the seven tables in `seed.pg.ts`'s `TABLES`, `InboxState: ["userId"]` and `UpdateTell: ["updateId"]` in its `keys` map, and the id count in `seed.test.ts`; purge and its test; the two feature folders with empty barrels; `LAYERS`, `BARRELS`, architecture rules 1 to 10; both words folders complete in shape and English; every page id of section 1.1 in `consent-routes.ts`; `inbox` in `RESERVED_GAME_SLUGS` and `RESERVED_HANDLES` | Slice 5 merged | migrations and purge / seed / layers, words, and consent ids | the `.pg.ts` tests, `seed.pg.ts` and `seed.test.ts` among them; architecture test; consent test; words tests |
| **B** | Reading: `noticeRows(viewer, { opensAt, clock })` for every kind whose source exists (`talk_reply`, `review_answer`, both likes, `follower`, `playtest`, `wishlist_out`, `game_update` for game followers, `parent_answer`), counting by the five booleans as `InboxState` holds them or by their defaults; `inboxPage`, `inboxNew`, `markSeen`; the cursor in `rows.ts`; `GET /api/inbox`, `POST /api/inbox/seen`; the parity test; the `EXPLAIN` numbers | A | reading core / parity cases | `parity.pg.ts`, the playtest cases with three `opensAt` values among them; route tests; the printed plan |
| **C** | `/inbox` with every state, `InboxScreen`, `InboxRow` and `rows.ts` for every kind B reads, stories, `Frame.svelte` sending the bell to `/inbox` and lighting `inbox`, `robots.txt`, the wishlist footer | B | screen / footer | journeys on four layouts, two engines; stories; axe |
| **D** | The bell: `inboxNew` in the root load with `depends` and `locals.root.opensAt`, fail-soft; `Frame.svelte` and `FeedScreen.svelte` pass it; the feed's bell goes to `/inbox`; the budget numbers | C | — | budget journeys; bell journey; a test that a throwing count still renders the feed |
| **E** | `/inbox/alerts`, `PUT /api/inbox/alerts`, `alerts` and `setAlert` in the inbox repository and barrel | D | — | route tests, the stored `{ on }` and the replay among them; journey; story |
| **F** | `recordOutcomes`, its calls in `checks`, `reviews`, `talks` (the reports a take-down deletes with it included), the sweep, the `report_outcome` branch and row | E | writer and calls / the row | `.pg.ts` tests per decision path, with a reported reply under a talk taken down and a reported answer under a review taken down; a test that no response carries a reporter |
| **G** | `UpdateTell`, the switch in `UpdatePost.svelte`, the field on `POST` and `PATCH` in the browser and `/api/v1` handlers, `ruken post --tell-followers`, the MCP field, the parity rows, the two switch words in `words/maker/`, the maker-follower branch of `game_update` | F | — | parity test; route tests; `parity.pg.ts` cases for a held update on a live game and a draft's update; journey |
| **H** | `sendTalk`, `POST /api/talks/[talk=id]/sends`, `Send` in `TalkThread.svelte`, the `talk_send` member of `Undo` in `actions/ports.ts` and its case in `undoCommand`, the `talk_shared` branch and row | G | — | route tests; `parity.pg.ts` cases; an undo test; journey |
| **I** | `gethelp` repository and rules, the `help` snippet in the `Good to know` tile of `GamePageScreen.svelte` and the card, `POST /api/games/[slug]/help`, `/inbox/help/[id=id]`, write back, fixed, reopen, the waiting state | H | ask / thread | route tests, with both `409`s and a replay of each; a `.pg.ts` test of two asks at once; rules unit tests with a fake clock; journeys; stories |
| **J** | `/make/inbox`, `/make/inbox/help/[id=id]`, the three browser handlers, their `/api/v1` twins with `thread` checked in `api.server.ts`, `ruken inbox …`, the MCP tools, `parity/inbox.json`, the Studio inbox words in `words/maker/`, the Studio home line, `studio` in the seen call, the `help_answer` branch and row | I | pages / API, CLI, MCP | parity test; route tests; journey from ask to answer |
| **K** | `Report this answer`, its command, the staff group and case, the decision, the outcome, the taken-down placeholder | J | — | route tests; a test that the case holds no asker; journey |
| **L** | Privacy lines and date; `tests/features/pages/signed.test.ts`, changed so its fixed approval is measured against the new `PRIVACY_CHANGED` and still proves both the yes and the no, with `OWNER_READ` left `null`; `tests/journeys/legal.pw.ts`; the last pass over the preview seed; `features.md`, `plan.md`; a last run of the whole matrix | K | — | section 13 in full |

### File ownership (one owner at a time)

A file in this table is changed by one open PR at a time, and the order above already guarantees it: only one unit is open. The table says which units may change a file at all, in the order they do. A unit changes no file of this table that its row does not give it; one that finds it needs to hands the change to the unit that holds the file, or takes it in its own turn and says so first in the review.

| File or folder | Units, in order |
|---|---|
| `prisma/migrations/2026122109*`, `prisma/schema/inbox.prisma`, `tests/scripts/rollback/*slice5b*`, `tests/scripts/slice5b-migrations.pg.ts` | A only |
| `tests/architecture.test.ts` | A only. A later unit that finds a rule wrong fixes it in its own turn and says so first in the review |
| `src/features/shell/consent-routes.ts` | A only: every page id of section 1.1 (section 1.3) |
| `src/lib/words/inbox/`, `src/lib/words/gethelp/` | A only: both are complete in shape and English |
| `src/features/games/fields.ts`, `src/features/profiles/handle.ts` | A only |
| `src/features/accounts/` (purge) and its `.pg.ts` test | A only |
| `scripts/seed-preview.ts`, `tests/scripts/seed.pg.ts`, `tests/scripts/seed.test.ts` | A (the whole seed, `TABLES`, `keys`, the id count), then L (the last pass). No unit between changes them: its journeys make their own rows |
| `src/features/inbox/repository.ts`, `tests/features/inbox/parity.pg.ts` | B, then E, F, G, H, J: each adds one `UNION ALL` branch or one write in its own block, and its own cases |
| `src/features/inbox/inbox.ts` | B, then E (`alerts`, `setAlert`), then J (`studio` in `markSeen`) |
| `src/features/inbox/rows.ts` | B (the cursor), then C, F, H, J: each adds one kind |
| `src/features/inbox/InboxRow.svelte` | C, then F, H, J: each adds one kind |
| `src/features/inbox/InboxScreen.svelte`, `inbox.browser.ts`, `src/routes/inbox/+page*`, the `robots.txt` route | C; `inbox.browser.ts` then E (`AlertsPage`) |
| `src/routes/api/inbox/+server.ts` | B only |
| `src/routes/api/inbox/seen/+server.ts` | B, then J (`studio`) |
| `src/features/shell/Frame.svelte` | C, then D |
| `src/routes/+layout.server.ts`, `src/features/feed/FeedScreen.svelte` | D only |
| `src/features/you/LibraryScreen.svelte`, `src/lib/words/you/` | C only |
| `src/features/inbox/AlertsPage.svelte`, `src/routes/inbox/alerts/`, `src/routes/api/inbox/alerts/` | E only |
| `src/features/actions/repository.ts`, `ports.ts`, `actions.ts` | F (`recordOutcomes`, the sweep, the barrel line), then H (`talk_send` in `Undo` and in `undoCommand`) |
| `src/features/checks/repository.ts`, `src/features/reviews/repository.ts` | F only |
| `src/features/talks/repository.ts` | F only |
| `src/features/talks/TalkThread.svelte`, `src/routes/g/[slug]/talks/[talk=id]/+page*` | H only |
| `src/features/sends/`, `src/routes/api/talks/[talk=id]/sends/` | H only |
| `src/features/games/repository.ts`, `updates.ts`, `src/features/studio/UpdatePost.svelte`, `src/routes/api/make/[game]/updates/`, `src/routes/api/v1/games/[game]/updates/` | G only |
| `src/lib/words/maker/` | G (the switch and its hint), then J (the Studio inbox) |
| `packages/ruken/` and `tests/packages/` | G (`--tell-followers`, the MCP field, `parity/media.json`), then J (`commands/`, the MCP tools, `parity/inbox.json`) |
| `src/features/games/GamePageScreen.svelte`, `src/routes/g/[slug]/+page*`, `src/lib/words/gamepage/` | I only. `GoodToKnow.svelte` is not changed by any unit |
| `src/features/gethelp/` | A (the empty barrels), then I, then J, then K |
| `src/routes/api/games/[slug]/help/`, `src/routes/api/help/[thread=id]/`, `src/routes/inbox/help/` | I only |
| `src/routes/api/help/messages/[message=id]/report/` | K only |
| `src/features/studio/StudioInbox.svelte`, `StudioHome.svelte`, `studio.ts`, `studio.browser.ts`, `src/routes/make/inbox/`, `src/routes/api/make/[game]/help/`, `src/routes/api/v1/games/[game]/help/` | J only |
| `src/routes/api/v1/api.server.ts` | J only (`thread` beside `review` and `talk`) |
| `src/features/staff/`, `src/lib/words/staff/`, `src/routes/staff/reports/`, `src/routes/api/staff/help/` | K only |
| `src/features/pages/`, `src/lib/words/legal/`, `tests/features/pages/signed.test.ts`, `tests/journeys/legal.pw.ts`, `tests/routes/privacy-cookies.test.ts` | L only |
| `docs/superpowers/features.md` | C, D, E, F, G, H, I, J, K in order, each adding the lines for the journeys it writes in the same PR; L does the final pass |
| `docs/superpowers/plan.md` | L only |

**Checked for this revision, row by row against the order.** Every row lists its units in the order A to L, so each change lands on the file as the earlier unit left it. No row gives a file to a unit that merges before the unit that makes the file: `rows.ts` and `api/inbox/seen/+server.ts` are made in B and next changed in C and J; `InboxRow.svelte` is made in C and next changed in F; `src/features/gethelp/` holds its barrels from A and its repository from I, before J and K; `recordOutcomes` exists from F, before K calls it; `inbox.ts` exports `inboxNew` from B, before D's root load calls it. And since the order is total, no two rows can be open in two PRs at once.

### Review focus

**Neon (code), every unit:** the command contract on each new handler, in order; limits before the transaction; receipt and effect in one transaction; `no-store`; no Prisma outside `repository.ts`; layer direction; no word outside a words module; tests that fail for the right reason.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A | every statement in the three migrations is a create on its own table; rollback has no `CASCADE`; the partial unique index; `HelpMessage_hidden_check`; purge order against `RESTRICT`, and a removed game's threads going before the game; all seven tables in `TABLES` with a seeded row each, and the two `keys`; the new architecture rules fail when broken (shown by a mutation in the PR text) | — |
| B | each branch against its owner's read; `opensAt` and the clock passed in, never read inside, and the playtest branch equal to `eligible`; rule 2 and rule 3 on every branch; the count and the list are one body; the cursor is validated and stable; the `EXPLAIN` output; no write on any read path | — |
| C | the load never marks seen; the seen call fires once, after paint, when visible; focus after `Show more` and after a filter | the list against `#inbox` at four layouts: rhythm of rows, the two headings, the quote's weight, long names and long quotes, the flat rows reading as not pressable, each empty state, the pad state |
| D | the count cannot throw into the page; no import from `features/inbox` reaches the feed; the byte numbers before and after; the dot clears by invalidation, not reload | the dot on the bell at every layout and on the feed over a clip |
| E | defaults with no row; the receipt holding `{ on }` only; the flip-back on failure; the count honouring the booleans in the same SQL | the switches against `#pings`, the failed line, the missing phone tile leaving no gap |
| F | the call sits inside the decision's transaction and before the delete, in all three features; every report row a take-down deletes gets an outcome, read with the delete's own `where`; nothing returns a reporter; no target stored; a maker's own hide writes nothing | the flat row |
| G | the tell is written in the update's own transaction; a held update on a live game tells nobody, and neither does a draft's update, which has `waiting` false; `PATCH`, not `PUT`; one row per person who follows both; the parity rows | the switch and hint in `#r-post` |
| H | friends only, one uniform refusal; the recipient's view decides, not the sender's; the undo, in `ports.ts` and `undoCommand`, taking back only the sender's own rows | the send card on a talk, the row |
| I | the game's view check and the one `404` body; the stored `{ threadId, existing }` and the two `409`s told apart by body, with `src/features/actions/` untouched; two asks at once; the per-game limit; state worked out from rows with the clock port; `Ask Ruken` nowhere in the markup | the card against `#helpp` (the button that names what is missing), the thread against `#helpthread` in each state, the waiting state without its drawn button |
| J | only the game's maker; `thread` checked in `api.server.ts`; the studio's name, never the person's; no player id in any maker response; browser, `/api/v1`, CLI, and MCP answer alike | the list against `studio.html#inbox` with only help rows; `#helpans` |
| K | the case holds no asker and no reporter; decision, outcome, and delete in one transaction; the maker's responses do not change when a report exists | the report card, the reported state, the case, the placeholder |
| L | `signed.test.ts` still proving a yes and a no against the new date; `OWNER_READ` still `null`; the seed is repeatable; every journey listed | the long read with its new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `rows.ts`, `rules.ts`, cursor encode and decode, the shown help state with a fake clock, words shapes complete | pure logic |
| Route tests | every new handler: Origin, viewer, shape, body size, key, replay, limit, status codes, `no-store` | the command contract |
| Postgres (`.pg.ts`) | `slice5b-migrations.pg.ts`; `parity.pg.ts`; purge; outcomes per decision path; the open-thread index; the seed | data and privacy |
| Architecture | `tests/architecture.test.ts` with section 10's rules | layers, the feed, the reporter rule |
| Parity | `tests/packages/ruken-parity.test.ts` | Studio actions in the browser, CLI, and MCP |
| Consent and site | `consent-routes.test.ts`, `tests/features/pages/signed.test.ts`, `tests/journeys/legal.pw.ts`, `privacy-cookies.test.ts`, the no-dead-link and no-raw-words tests, `robots.txt` | the frame |
| Stories | each new component in each `data-state`, light on the four layouts | the look, for Opus |
| Journeys (Playwright) | the titles below, on 360x640, 820x1180, 844x390, and 1440x900, in Chromium and macOS WebKit, no retry; the inbox list also at the landscape tablet sizes in `REVIEW.md` | the whole path |
| Accessibility | axe on every new page and state; keyboard-only and gamepad-only passes of the three main paths | WCAG 2.2 AA |
| Budget | `tests/journeys/site/feed-budget.pw.ts` and `frame.pw.ts` | `/feed` under 153,600 B |

### Journeys for `docs/superpowers/features.md`

Under a new heading `## Inbox and notices (slice 5b)`:

- inbox lists every kind: `tests/journeys/inbox/inbox.pw.ts` › `a member sees what happened, new first`
- filters: `tests/journeys/inbox/inbox.pw.ts` › `Answers and Games show only their rows`
- more rows: `tests/journeys/inbox/inbox.pw.ts` › `Show more adds the next rows`
- empty, failed, signed out: `tests/journeys/inbox/inbox-states.pw.ts` › `an empty inbox says so`, `a failed inbox offers Try again`, `a visitor is asked to sign in`
- the bell: `tests/journeys/inbox/bell.pw.ts` › `the bell shows a dot until the inbox is opened`
- the bell on the feed: `tests/journeys/inbox/bell.pw.ts` › `the feed's bell opens the inbox`
- nothing out of view: `tests/journeys/inbox/inbox-private.pw.ts` › `a younger member never sees an 18+ game in the inbox or the bell`
- what pings you: `tests/journeys/inbox/alerts.pw.ts` › `a switch decides what lights the bell`
- report outcome: `tests/journeys/inbox/report-outcome.pw.ts` › `a reporter hears what was decided`
- wishlist: `tests/journeys/inbox/wishlist-out.pw.ts` › `a wishlisted game that comes out lands in the inbox`
- wishlist footer: `tests/journeys/you/library.pw.ts` › `the wishlist says where the news will come`
- tell my followers: `tests/journeys/inbox/tell-followers.pw.ts` › `an update reaches the maker's followers when asked`
- talk shared: `tests/journeys/inbox/talk-shared.pw.ts` › `a talk sent to a friend lands in their inbox`
- ask: `tests/journeys/inbox/get-help.pw.ts` › `a player asks a maker for help`
- answer: `tests/journeys/inbox/get-help.pw.ts` › `the maker answers and the player is told`
- thread: `tests/journeys/inbox/help-thread.pw.ts` › `a player writes back, says it is fixed, and reopens`
- waiting: `tests/journeys/inbox/help-thread.pw.ts` › `after two days the player can add more and nothing leads nowhere`
- report an answer: `tests/journeys/inbox/help-report.pw.ts` › `a reported answer reaches staff without a name`
- Studio inbox: `tests/journeys/studio/studio-inbox.pw.ts` › `a maker finds what needs them`
- keyboard and pad: `tests/journeys/inbox/inbox-keys.pw.ts` › `the inbox works with keys alone`, `the inbox works with a gamepad`

Each unit adds the lines for the journeys it writes; the feature-map test fails on a line with no test.

## 14. Plan coverage

### 14.1 The queue row's items

| Item in `plan.md` line 225 | Where |
|---|---|
| Inbox | sections 2 and 3; Units B, C |
| menu bell | sections 1.2 and 2.5; Unit D |
| What pings you | section 5; Unit E |
| `Tell my followers` | section 7.5; Unit G |
| talks shared with friends | section 7.6; Unit H |
| wishlist out-now notices and inbox footer | sections 2.3 and 3.5; Units B, C |
| `Get help from <maker>` in the Studio inbox | sections 6 to 8; Units I, J, K |

Also closed here: Slice 5's section 14.2 hand-offs; Slice 5's decision 14 and Slice 6's section 4 on Privacy; Slice 6's pre-flight check 1 (once Unit L merges, 5b is merged); the follow-up "Menu bar … buttons do nothing yet" for the bell. Unit L ticks the Slice 5b row and updates the topic-5 rows that name the inbox and the Studio inbox.

### 14.2 Scope rulings

| Drawn or planned | Ruling |
|---|---|
| Texts, email, phone push; the `Your phone has alerts off for Ruken` tile; `Texts we send` in Settings; the maker's `What we tell you about` (`#notify`) and the CLI's proposed `notices`, `notices set` | Out → Slice 11. The five booleans are ready for it |
| `Ask Ruken`, `Ask Ruken instead`, `Pass it to Ruken`, `Ruken answered` rows, the help chat, `AskRukenThread` | Out → Slice 11. Not drawn, not disabled, not in the markup (architecture rule 8) |
| Studio inbox rows for a check's result, decision day, Owner's OK, a held picture, a take-down | Out → the slices that own those events (4, 8). Each adds its rows to `StudioInbox` |
| Studio inbox rows for reviews, shares, and a reported reply | Out. Reviews and talks have their own Studio rooms (Slice 5); a maker is not told of reports on their posts in this slice |
| Studio inbox rows for sales, extras, and pay | Out → Slices 9 and 10 |
| Team rows; "your whole team sees it" beyond the game's maker | Out → the team slice. Today the team is the maker; the read is written against "may manage this game", so a team widens it |
| Creator and fan-clip notices | Out → Slice 10a |
| A card for an update in the Followed feed | Out. No slice has it; if wanted, it is a feed change with its own budget (decision 13) |
| `Something I bought` as a help topic | In the enum, not offered → Slice 9 |
| Undo on a maker's answer; a maker reporting a player's message | Out (decision 12). A maker who meets abuse uses `/help` today; a report path for makers is proposed for Slice 8 |
| A notice to everyone | Out. None exists; when one does it needs the owner's second yes (2026-12-12 04:54 UTC) |
| Outcomes for page reports | Out until a staff decision for page reports exists (Slice 8) |
| Member profile pages behind a follower row | Out → Slice 7; section 3.4 is the rule until then |
| Live update of the bell while a page stays open | Out (decision 6) |
| A block or mute list | None exists on `main`. When one is added, section 2.2 gains a rule and `parity.pg.ts` a case |

## 15. Recommended defaults and open owner decisions

Under the directive of 2026-12-17 05:42 UTC each recommended default is taken unless the owner says otherwise. None needs a yes before building; all are reversible. Words marked Gate 6 are the owner's to change at any time.

1. **Notices are read, not stored.** Recommended: section 2.1. The other way, a `Notice` table filled by every producer, makes each producer responsible for deleting what should no longer show, and is how a hidden post stays in an inbox. Cost of the choice: one larger query, measured in Unit B.
2. **Two features, `inbox` and `gethelp`.** Recommended. One feature would put help threads in a barrel the root load imports.
3. **One seen moment, not a flag per row.** Recommended: it is what `New` and `Earlier` draw, it needs no row per notice, and it cannot drift. Cost: no "mark one as unread".
4. **The inbox reaches back 90 days.** Recommended, with report outcomes kept 90 days to match. The other choice is forever; it grows the query with every member's history.
5. **No index is added to another slice's table.** Recommended: the slice stays create-only. If Unit B's `EXPLAIN` shows a scan that will not hold, the unit stops and reports, and the fix (an index in a fourth migration, still additive) is asked for then.
6. **The bell refreshes on a page load and after the inbox is opened; it does not poll.** Recommended: no timer on the feed, no bytes. The other choices (a timer, or a check when the tab becomes visible) can be added later in the frame without touching this design; push in Slice 11 changes the question anyway.
7. **The menu bell is always the member's inbox; the Studio inbox is on Studio home.** Recommended. `studio.html` draws a bell named `Studio inbox, 3 new` inside Studio; one bell with two meanings would have a maker miss an answer to their own question. If the owner wants the Studio bell as drawn, `Frame.svelte` can pass a second number on Studio pages.
8. **What pings you decides the bell, with a new lede** (Gate 6): `Everything shows in your inbox. Pick what lights up the bell.` Recommended, because the drawn lede promises phone alerts no one will get before Slice 11. The other choice is to hold the whole page until Slice 11; then likes and followers either always light the bell or never do.
9. **A help thread waiting 2 days shows the note, `Add more`, and a line to `/help`** (Gate 6): `You can add more, or look in Help.` Recommended: the drawn state's `Ask Ruken instead` cannot exist yet, and a member should not be left with nothing to press.
10. **`Something I bought` is not offered until Slice 9.** Recommended.
11. **One open question per member per game; the button goes to it.** Recommended: it keeps a maker's inbox to one thread per player, and `Add more` covers the rest. Gate 5: the button's behaviour with a question open is not drawn.
12. **No Undo on a maker's answer, and no maker report of a player's message.** Recommended for now; both are listed in 14.2.
13. **The hint under `Tell my followers`** (Gate 6): `It goes to the inbox of people who follow <studio>.` Recommended: the drawn hint describes a feed card that does not exist.
14. **Who an update reaches.** Recommended: people who follow the game always (they were promised it), people who follow the maker only when the switch is on. The other reading, that the switch gates both, would break the follow toast's promise for every update posted with the switch off.
15. **Proposed words** (Gate 6), each the nearest to a drawn line: `<maker> invited you.`; `<name> sent you a talk`; `No game news yet`; `<name> liked your review` for a single like; the `left_up` lines of section 4.3; `This answer was taken down.`; `<player> said that fixed it`.
16. **Limits:** asks 3 an hour and 10 a day per member, 30 an hour per game; member messages 20 an hour and 5 in a row; maker answers 60 an hour; seen 30 a minute; alerts 30 a minute; list reads 120 a minute. Recommended as starting values, each one constant in its repository.
17. **A follower row is a link only when the page exists; an under-18 follower shows no picture.** Recommended (section 3.4). Gate 5.
18. **The staff case hides the asker as well as the reporter.** Recommended: in a help report they are the same person, so naming one names the other. Staff who must reach the member do so through the tools Slice 8 builds.
19. **A thread stops being readable by the asker when the game leaves their view.** Recommended: it is the same rule as every other row, and it means an 18+ game's thread cannot outlive a change to who may see it. Cost: a player with an open question about a game that is taken down loses the thread; `/help` remains.
20. **Privacy lines** (Gate 6, proposed, Unit L), added to the part on what Ruken keeps:
    - `Your inbox. We work out your inbox from things already on Ruken: answers to you, likes, follows, and games you follow or wishlisted. We keep when you last looked and which kinds you asked us to flag.`
    - `Questions to a maker. When you ask a maker for help, the maker's team can read your question and what you write after it. Ruken staff read it only if an answer is reported. We delete it when you delete your account.`
    - `Reports. When you report something, we keep a note of what we decided for 90 days so we can tell you. We never tell anyone who made a report.`

    `PRIVACY_CHANGED` moves to the merge day at midday UTC; `OWNER_READ` stays `null` until the owner has read the page.
