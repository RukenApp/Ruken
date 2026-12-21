# Slice 7: People — design and plan

Roadmap "Slice 7: People" in `docs/superpowers/plan.md` at `main` `d09fed0` (lines 146–152; queue row line 229, lane 3, waits on "slice 6 merged; Social, and You, library and settings mockups approved"): "player pages, friends' activity, block, mute, restrict, settings". It is the work Slice 5b handed on (its section 3.4, a follower row that becomes a link when member pages exist, and its section 14.2, "a block or mute list: none exists on `main`; when one is added, section 2.2 gains a rule and `parity.pg.ts` a case").

The slice has four parts. **A page for every member** at `/@<name>`, with the page editor gaining a banner and sections. **The apart rule**: block, mute and restrict, one rule that every read of another person obeys, with the People list and Report on every person's page. **What friends see**: playing now, played and earned, each behind its own switch. **Finding and tuning**: members in Search, the followers and following lists, and Video quality. Everything here is ordinary, reversible work: pages, commands, two create-only migrations (three new tables), tests, stories and journeys. Nothing here sends a text or an email, calls a new vendor, or changes a secret.

References for every screen: the approved pictures. Pictures of record: `docs/mockups/player/profile.html` (`#player` with `.friend`, `.mine`, `.signedout`, `.pload`, `.pfail`, `.pgone`, `.rpnone`, `.rvnone`; the three dots `#player.pmenu` with `.muteon`, `.restrq`, `.restricted`, `.blockq`, `.blocked`; `#askp`; Settings `#settings`, `#player.mine.sfriends`, `#player.mine.speople`, `#player.mine.svid`; the lists `#fol`, `#folg` with `.lload`, `.lfail`, `.lmore`, `.lmorefail`, `.lnone`, `.fq`, `.fnomatch`; `#editp` with `.bpic`), `docs/mockups/player/feed-a-reels.html` (`#search.srmem`, `#search.tapped`), and `docs/mockups/player/shared.css`. The maps: `docs/superpowers/map/profile.md`, `map/feed.md`, `map/components.md`. Reference for each screen, as `AGENTS.md` asks: the page is Linktree with an Instagram profile's top; the three dots, the People list and the lists of followers are Instagram; the shell and the pad are Xbox Game Pass.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where this spec quotes words, the mockup's words win over any slip here; where a state machine is described, `map/profile.md` wins and the unit says so in its PR. Two places where the sources disagree with each other are ruled in section 15 (decisions 1 and 4) and are the owner's to overturn.

## Outcome

- **A page for every member.** `/@<name>` answers for members as it does for makers: name, address, picture, banner, one line, links, and two tabs, `Reposts` and `Reviews`. Others see only a member's reposts and reviews (owner's card, 2026-12-06 18:22 UTC). A member arranges and hides the sections of their page.
- **Under 18.** Someone who is not a friend of an under-18 member sees their name, their address and Follow, and nothing else. Friends see the reposts, the reviews and what the switches allow. Nobody but the member ever sees an under-18's picture, banner or links.
- **What friends see.** A friend's page shows `Playing now`, `Played this week` and `Just earned`. Settings has `What friends see` with three switches, each on until turned off.
- **Block, mute, restrict.** The three dots on another person's page hold `Mute`, `Restrict`, `Block` and `Report this page`. Each is a command with an id that the server confirms. Nobody is ever told. One rule decides what each hides, and every read of another person obeys it.
- **The People list.** Settings has `People` with `Blocked`, `Muted` and `Restricted`, each row with its undo.
- **Report on every person.** `Report this page` opens from the three dots and from the page foot, on every member's, maker's and studio's page, with `Mute <name> too`.
- **Followers and following.** Tapping a count opens the two lists, with search, for anyone.
- **Search finds members.** `/search` gains a `Members` group for signed-in members.
- **Video quality.** Settings has `Video quality` with `Auto`, `Save data` and `Best`, kept on the device.
- **Privacy and Cookies** say what the slice keeps.

Not here: verified ticks, their three forms and `ruken verify` (decision 2); automatic picture and link checks, and the `held` and `couldn't use your new picture` states (Slice 8); the banner video and the Spotify song (decision 3); `Texts we send` (Slice 11); Membership in Settings (Slice 9); creators' `Fan clips` and `Streams` tabs and the on-air badge (Slice 10a); studios as team pages with `People` (the team slice); page numbers, `Open to work`, `Work` and the top-layout picker (section 14.2). Section 14.2 rules on each.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-21 (overnight directive, relayed by the coordinator in this slice's kickoff):** "go with recs until I wake up tomorrow Slice 12 — Public launch is our next stopping point". Every design choice in this spec is resolved to its recommended default (section 15) and building does not wait for a routine yes. Given at `2026-12-21T02:17:42Z`. It was not in `owner-rules.md` at `d09fed0`; Slice 6 Unit I (PR #193) has since merged it there on `main`. This spec does not edit `owner-rules.md`, `plan.md`, `cutover.md` or `rollback.md`.
- **2026-12-19 00:44 UTC** (standing instruction): independent Neon code reviews and Opus design reviews stay on every unit. "Existing safety and approval requirements still apply to credentials, live accounts, spend, production data, production deploys and irreversible actions."
- **2026-12-17 05:42 UTC**: when the owner does not answer a question, the recommended choice is taken; "explicit owner approvals for production data writes/deletes, production secrets, external spend and irreversible actions still apply".
- **2026-12-04 22:42 UTC** (card): new spend is $0; any new charge is asked first.
- `AGENTS.md`: ask before adding dependencies, changing workflows or protections, spending money or changing accounts; stage database migrations safely and rehearse rollback before changing schemas.

**`ruken.io` is now live.** `AGENTS.md` at `d09fed0`: "`ruken.io` is served by `ruken` via Custom Domain", and a green `CI` on `main` deploys it. Every merge in this slice reaches real members, and every migration runs on the live Neon database. So, for this slice and every one after it:

1. **Every migration is strictly additive.** It creates types, tables, indexes and constraints on tables the same file creates, and nothing else. It never alters, renames, retypes or drops anything an earlier migration made, and never rewrites or backfills a row.
2. **Expand, then use, then (some other day) contract.** The schema lands first, in Unit A, read by no code. Code that reads it lands in later units. The Worker one version back keeps working against the new schema, so `gh workflow run deploy.yml -f rollback=<version id>` stays safe at every merge. Nothing is contracted in this slice.
3. **A CHECK or a foreign key on a table that already holds rows is added `NOT VALID` and validated by `VALIDATE CONSTRAINT` in a later migration**, so no migration holds a long lock while it scans a live table. Slice 7 plans none; the migration test fails any that is added the other way (section 9.2, step 7). An index on a live table, if one is ever asked for (decision 12), is `CREATE INDEX CONCURRENTLY` in a migration of its own.
4. **Each migration starts with `SET LOCAL lock_timeout = '5s'`.** A foreign key to `"User"` takes a brief lock on it; behind a long transaction the migration fails fast and is run again, and never queues every sign-in behind it.
5. **Rollback is rehearsed, and refuses to lose people's choices.** Each rollback file first raises an error if a table it would drop holds a row (section 9.2). Dropping a table of blocks would silently unblock people.
6. **Spend is $0.** No vendor is called, no account is changed, no secret is read or written.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to M: everything in this spec | Proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | None is needed. Lists, switches, cards, the cropper and the confirm card are library blocks in `src/lib/ui/`; the rule is SQL through Prisma | A unit that finds it needs a package stops and asks, naming the exact version |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, no `wrangler.jsonc` line, no binding and no cron address changes. Banners go to the existing `GAME_FILES` bucket under a new key prefix | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets and spend** | **Deferred, not built:** verified ticks (Didit company registry check about $2–3 and proof of address about $0.20 for each studio that asks, a Didit ID check for each maker; decision 2); automatic picture, banner and link checks (an image-check service and an unsafe-sites key, `plan.md` section 7; Slice 8); the Spotify song (a Spotify developer app and its secret; decision 3) | Each waits for the owner's card when its slice comes up. Nothing in Units A to M calls any of them |
| **Gate 4: production data** | Two create-only migrations reach the **live** database by the existing deploy (rule of 2026-12-18 18:14 UTC). No backfill, no delete, no change to an existing table or row. Existing members' pages are **not** switched on for them (decision 5). A rollback file run against tables that hold rows is a production delete and needs the owner's word | The migrations run under the existing automatic deploy rule. **Confirmed by the coordinator (2026-12-21)** for Unit A's two create-only migrations: they are covered by the 2026-12-18 auto-deploy rule and the overnight directive of `2026-12-21T02:17:42Z`. The confirmation covers those two files as specified here and nothing wider |
| **Gate 5: screens no approved mockup draws** | Your own page before it is up; an under-18's page to someone who is not a friend; the `Sections` room; the `Banner` room as a room of its own; the followers lists' blocked rows left out; `Members` in Search for a signed-out visitor (a line to sign in) | Built from library blocks against the nearest approved mockup. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | The line on an under-18's page; the line on your own page before it is up; the Privacy and Cookies lines; the hint under each `What friends see` switch | Proposed words are built and marked in section 15. **The legal dates do not move in this slice.** `tests/features/pages/signed.test.ts` fails if `PRIVACY_CHANGED` or `COOKIES_CHANGED` in `src/features/pages/changed.ts` passes `OWNER_READ` (`2026-12-20T22:39:06Z` in `src/features/pages/legal/signed.ts`), and that is the test that stops legal sign-off being skipped. So Units B and M change the Cookies and Privacy words and leave all three values alone; the test stays green, and the pages keep their signed date while holding lines the owner has not read. **Owed to the owner before Slice 12:** read the new lines, then one PR bumps both dates in `changed.ts` and sets `OWNER_READ`. Unit M writes this into the Gate 6 list it hands back |
| **Unchanged** | V1's 31 migrations and every `FROM_V1` file stay byte-equal; no column is added to, and no index is put on, a table an earlier migration made; `/feed`'s first-load budget stays under 153,600 B; `/api/v1` and the `PRIVATE` contract are untouched | Tested (sections 9 and 10) |

## Facts read for this spec (2026-12-21 UTC, read only)

**This repository at `main` `d09fed0`** (Slice 5b Units A to K merged; Slice 6 Units A to G merged; the brand PR #192 on top).

- **One page table for everyone.** `prisma/schema/pages.prisma` holds `MakerPage` (`userId` unique, `handle` unique, `name`, `oneLine`, `themeId`, `photoKey`, `views`, `listed` default `true`), `PageLink` (`kind` `link|game_elsewhere|social`, `title`, `url`, `position`, `hidden`, `taps`) and `MakerFollow` (`followerId`, `makerId`, `followedAt`; unique pair; index `makerId`). Despite the name, `MakerPage` is every account's page: `src/features/accounts/repository.ts:143` upserts it for any member who saves a name, **with `listed: false`** on create.
- **Only one path sets `listed: true`.** `putBack` in `src/features/profiles/editor.ts:77`, reached by the default action of `src/routes/make/page/+page.server.ts`. `src/routes/make/page/editor.server.ts` lets any signed-in account with a handle open the editor. `takeDown` sets it `false`. Nothing records which of the two reasons a page is unlisted for.
- **`/@<name>` today.** `src/routes/[handle=at]/+page.server.ts` calls `makerPage(handle, viewer, …)` in `src/features/profiles/page.ts`, which reads only pages that are `listed` and not `ruken-custodian` (`published` in `src/features/profiles/repository.ts:9`), counts a visit for anyone but the owner, and returns `details: null` (no picture, no line, no links) when the page's owner is under 18 (`isAdultOn(page.user.adultOn, clock)`). An unlisted page is a `404` **even to its owner**. The matcher `src/params/at.ts` takes `@` and 3 to 30 characters of `[a-z0-9]` runs joined by `.` or `-`.
- **The page's screen.** `src/features/profiles/MakerPageScreen.svelte` exposes `data-maker-page` and `data-state` `ready|loading|gone`, and holds a sheet that is `menu|ask|report|null`. Its menu holds Report only. `PageReport.svelte` is the report card for a page.
- **Reports on a page are reports on a person.** `prisma/schema/reports.prisma`: `PageReport(userId, pageUserId, reason ReportReason, note, madeAt, changedAt)`, unique `(userId, pageUserId)`, index `(pageUserId)`. `src/features/profiles/page-reports.ts` allows the reasons `sexual|hateful|copied|scam|other`, refuses your own page with `403`, and limits with `REPORT_LIMITS` (`src/features/games/reports.ts:26`: 10 an hour and 30 a day, keys `api:page-report:<name>:<userId>`). `GET`, `POST`, `DELETE /api/pages/[handle]/report` exist; `POST` upserts, so a second report from the same person changes the first. The words are in `src/lib/words/profiles/en.ts` `pageReport` and already match the mockup's reasons. `src/lib/ui/ReportCard.svelte` already takes `hide?: { title, line }` and returns `hide: boolean` in `onsend`.
- **Friends are two people who follow each other.** `friendsOf(userId)` in `src/features/sends/repository.ts:13-23` joins `MakerFollow` both ways, requires `u.status = 'active'` and `p.listed`, and returns up to 200. `friendFace` in `src/features/sends/friends.ts` drops the picture of anyone under 18. `mutual(userId)` is the same rule as a Prisma `where`. `GET /api/friends` returns the list with `no-store`.
- **Follow.** `PUT /api/makers/[handle]/follow` is a command with an id; `followMaker` in `src/features/actions/follows.ts` saves kind `follow-maker` through `actionRepository().save`. `src/features/feed/clip-actions.svelte.ts:58` offers Follow only for a `listed` page that is not your own.
- **Commands with ids** (Slice 5 section 1). First statement `if (request.headers.get("origin") !== url.origin) return new Response(null, { status: 403, headers: noStore });`, then the viewer or `401`, shape checks or `404`, a JSON body of at most 8,192 B (`415`, `413`, `400`), an `Idempotency-Key` that is a lower-case UUID, then `receipted(...)` in a repository, which writes the receipt and the effect in one transaction. `Undo` in `src/features/actions/ports.ts:27-32` is a union of `wishlist`, `talk_send`, `send`, `remove`, `fresh`. `actionLimit` is 300 an hour per member.
- **Search.** `src/features/feed/search.ts` reads every live game and its maker into memory and ranks with `plainWords` and `matchRank`; it returns `{ games, makers }`, 20 of each at most (`SEARCH_MAX`), from a query of at most 80 characters (`SEARCH_LONGEST`), and an unlisted maker is no row. `src/routes/search/+page.server.ts` sets `no-store` and never serializes a database error.
- **Settings.** `src/features/accounts/settings.ts`: `sections = ["name", "phone", "password", "devices", "cookies", "language", "delete", "feed"]`; `/settings` and `/settings/[section]` redirect a visitor to sign-in; `SettingsScreen.svelte` exposes `data-settings` and `data-state` `saving|failed|deleting|saved|rest`.
- **Clip sizes.** `src/features/feed/pick-size.ts` `pickSize({ sizes, boxShortPx, pixelRatio, saveData, kbps })`: with `saveData` the ceiling is 240; with no measured rate it is 480; otherwise the largest ladder version whose bitrate fits in 70% of the measured rate. `nextSmallerSize` steps down on a stall. The ladder is five MP4 sizes, 240 to 1080 (owner, 2026-12-17 05:42 UTC). There is no original file to play and no HLS.
- **What a person did.** `PlaySession(userId, gameId, startedAt)` with index `(userId, startedAt)` and `PlayBeat(sessionId, receivedAt, attentive)` in `prisma/schema/play.prisma`; `PlayerAchievement(achievementId, userId, earnedAt)` with index `(userId)` and `GameAchievement(hidden, retired)` in `games.prisma`. No game reports an achievement before Slice 9, so no `PlayerAchievement` row exists outside the seed. `GameMark(userId, gameId, kind like|save|repost, madeAt)` in `feed.prisma`; `markedGames(viewer, kind)` in `src/features/actions/repository.ts:310` reads the viewer's own. `PlayerReview` in `reviews.prisma`.
- **Who may see a game.** `visibleAges(viewer)` in `src/features/games/`: ages 3, 7, 12 for everyone; 16 unless the viewer is `under16`; 18 only for `adult`. `Viewer.ageBand` is `under16|under18|adult` (`src/features/accounts/ports.ts:8`). `User.adultOn` null means the age is unknown "and every under-18 default applies".
- **The purge.** `finishDeletion` in `src/features/accounts/repository.ts` (about lines 690–740) deletes by name, in an order the foreign keys allow: marks, `makerFollow` both ways, `gameSend` both ways, playtests, `pageReport` both ways, then `makerPage`. Every person's row elsewhere is `ON DELETE RESTRICT`, so a purge that forgets a table fails loudly.
- **The architecture test.** `tests/architecture.test.ts` holds `LAYERS` (lib `machines`, `pad`, `words`, `ui`, `files`, `server`; then features `shell`, `accounts`, `membership`, `games`, `play`, `actions`, `sends`, `feed`, `gamefiles`, `checks`, `profiles`, `playtest`, `reviews`, `talks`, `gethelp`, `inbox`, `you`, `studio`, `staff`, `pages`; then `routes`); `BARRELS` (18 names); "only feature repositories outside shell, pages and you may reach Prisma"; other features and routes import a feature only through `<name>.ts` or `<name>.browser.ts`; a walk of the feed's browser barrel (it may not reach features `profiles`, `checks`, `studio`, `staff`, `pages`, `inbox`, `gethelp` or words `maker`, `staff`, `site`, `legal`, `help`, `inbox`, `gethelp`); a walk of `/feed`'s static imports (it may not reach features `sends`, `reviews`, `talks`, `you`, `pages`, `inbox`, `gethelp`, words `actions`, `sends`, `gamepage`, `reviews`, `talks`, `you`, `site`, `legal`, `help`, `inbox`, `gethelp`, or the cards `TasteCard`, `PostReport`, `ShareCard`, `ReportCard`); only repositories import `receipted` or `recordOutcomes`; the `id` and `post` param matchers import nothing; every browser API mutation starts with the strict Origin check.
- **Consent.** `src/features/shell/consent-routes.ts` answers `show` for `/[handle=at]`, `/search`, `/me`, `/settings` and everything under `/settings/`, `/make/page` and everything under it. `consentRoute` returns `undefined` for an id it does not know, and the consent test fails on one.
- **Words.** `src/lib/words/en.ts` with `shape.ts` is the main file and is in `/feed`'s first load; each feature has its own folder (`actions`, `gamepage`, `gethelp`, `help`, `inbox`, `legal`, `maker`, `profiles`, `reviews`, `sends`, `site`, `staff`, `talks`, `you`) with `en.ts`, `index.ts` (a `pick…Words(languages)`) and `shape.ts`. A language file that misses a key fails the type check.
- **The feed budget.** `tests/journeys/frame.pw.ts:162` and `tests/journeys/site/feed-budget.pw.ts:30` hold `/feed`'s first-load JavaScript under `150 * 1024 = 153,600` compressed bytes. Slice 5b gave about 149.7 KB, about 3.9 KB of room. This spec did not re-measure; Units B, K and M print the number before and after.
- **The CLI parity test.** `tests/packages/ruken-parity.test.ts` walks only `src/routes/make` and `src/routes/api/make`: every handler and form action there needs a row in `packages/ruken/parity/*.json` (or a reason in `not-carried.json`), every row must be `built: true` and name a real command, and the MCP tool list must equal the rows' `mcp` names. Routes outside those two folders are not seen by it.
- **Migrations and their rehearsal.** `prisma/migrations/` ends at `20261221090300_beta_membership_provider`. `tests/scripts/rollback/` holds one `.sql` per migration since Slice 3, and `tests/scripts/slice5b-migrations.pg.ts` is the newest rehearsal. `tests/scripts/seed.pg.ts` requires a seeded row in every table of its `TABLES`.
- **The seed.** `scripts/seed-preview.ts` has `seed-member-one`, `-two`, `-three` (handles `test-player-one` …, all `listed: true`), `seed-maker-pixel` (listed, with a picture) and `seed-maker-moss` (unlisted).

**Archived V1** (`RukenApp/RukenAppV1` at `fc1b05c37a8d881c2c0ed75fd501446e98122d1b`, read through `gh api`).

- `docs/superpowers/specs/2026-11-14-apps-and-player-features-design.md`: "Under-18 pages are visible only to friends unless the player changes that" (line 134); "Friends see what you're playing now, what you played recently, and your achievements. Each of these can be turned off in Settings" (162); block, mute and restrict "They are never told" (164–166); "Settings → People lists who you've blocked, muted and restricted, with an undo beside each" (167); "Search respects age ratings and blocks" (157); "no outside links for under-16s" (29). Its named failure: "a stranger can find an under-18's page" (57).
- `docs/superpowers/specs/2026-12-04-video-quality-design.md` and V1's own `src/features/feed/video-quality.ts`: five choices (Auto, Low 240, Medium 480, High 1080, Lossless the original), how many clips load ahead (Auto 4, Low 1, Medium 2, High 4, Lossless 1), Auto reading as Low when the browser's data saver is on, "On this device, signed out too", no table and nothing sent to the server. The approved V2 mockup redraws it as three choices; decision 9 reconciles the two.
- V1 built no player page and no block, mute or restrict table. There is no V1 behaviour to port for those, only the words above.

## Boundaries

- Additive only. No statement in a Slice 7 migration names a table an earlier migration made except as the target of a foreign key.
- No row that exists today is changed by a migration or a script. `MakerPage.listed` is written only by a member's own action.
- No new dependency, workflow, binding, secret, vendor or spend.
- `/feed`'s first load gains the Video quality reader (`src/lib/files/video-quality.ts`) and nothing else: no People component, no `people` word.
- `/api/v1` gains only the page editor's banner and sections, with CLI and MCP parity. The `PRIVATE` contract's four files are untouched.
- Staff screens are untouched. Reports on pages keep landing where `reportedPages` already reads them; their decisions are Slice 8's.

## 1. Addresses, the frame, and consent

### 1.1 Addresses

| Address | What | Who | New |
|---|---|---|---|
| `/@<name>` | A person's page | anyone; what shows depends on section 3 | changed |
| `/@<name>?list=followers` and `?list=following` | The page with the lists card open | anyone | new state of the same route |
| `/settings/people` | The People list | signed in | new section |
| `/settings/friends` | What friends see | signed in | new section |
| `/settings/video` | Video quality | signed in | new section |
| `/make/page/banner`, `/make/page/sections` | Two new rooms of the page editor | signed in, with a handle | new values of the existing `[room]` |
| `/search?q=` | Search, with Members | anyone; Members for signed-in members only | changed |
| `PUT /api/people/[handle]/[kind=limit]` | Block, mute or restrict, on or off | signed in | new |
| `GET /api/people/limits` | A page of the People list | signed in | new |
| `PUT /api/people/friends-see` | One of the three switches | signed in | new |
| `GET /api/pages/[handle]/follows` | A page of followers or following | anyone | new |
| `PUT`, `DELETE /api/make/page/banner` | The banner, from the browser | signed in | new |
| `PUT`, `DELETE /api/v1/page/banner`; `PATCH /api/v1/page` gains `sections` | The same, for the CLI and MCP | a computer key | new |

`limit` is a new param matcher, `src/params/limit.ts`, matching `^(block|mute|restrict)$` and importing nothing, like `post.ts`. `people` joins `RESERVED_HANDLES` and `RESERVED_GAME_SLUGS` in Unit A, so no page or game can take the name.

`/@<name>` for a member who is not a maker carries `<meta name="robots" content="noindex">` and stays out of `sitemap.xml`; makers' pages keep what they have today (decision 13).

### 1.2 The frame

No change to `Frame.svelte` or `MenuBar.svelte`. A person's page keeps `fullBleed: true`. Settings cards keep the solid shell and `Back to Settings`.

### 1.3 Consent

Every page id above already answers `show`: `/[handle=at]`, `/search`, everything under `/settings/` and under `/make/page`. Unit A adds one consent test case per new section so a later change to the prefix rule cannot drop them silently. The new `/api/...` ids are `machine` by the existing `/^\/(health|(?:api|jobs|webhooks|media)\/)/` rule.

## 2. The apart rule: one rule every read obeys

### 2.1 The model

One table, `PersonLimit(userId, otherId, kind, madeAt)`, says what one person set about another. `kind` is `block`, `mute` or `restrict`. The three are independent rows; a person can be muted and restricted at once.

**Block is the strong one.** Saving a block, in the same transaction: deletes `mute` and `restrict` rows from the blocker about the blocked; deletes `MakerFollow` in both directions between the two (so they are no longer friends and neither follows the other); deletes `GameSend` and `TalkSend` rows between the two in both directions. Unblocking deletes the block row and restores nothing: the mockup's `unblocked` toast has `Undo`, which puts the block back, not the follows.

Words of record (mockup `#player.pmenu`):

| | A member | A maker |
|---|---|---|
| Mute | `Hide their reposts and reviews. They aren't told.` | `Hide their clips from your feed. Games you own still play.` |
| Restrict | `Their replies to you show only to them.` | the same |
| Block | `They can't see your page or find you.` | `Hides their games and stops following. Games you own still play.` |
| Block's question | `They can't see your page, find you or answer you.` `They aren't told. Unblock them any time in Settings, People.` | adds `Their games leave Search and your feed, and you stop following them. Games and extras you own still play from your library.` |
| Restrict's question | `Their replies to your reviews and talks show only to them. You can still see their page. They aren't told.` | the same |

### 2.2 What each hides

"A" set the limit; "B" is the other person. "Apart" means a block exists in either direction.

| Read | Apart (block either way) | A muted B | A restricted B |
|---|---|---|---|
| B's page, opened by A | A sees the page's top with `Unblock` and nothing under it (`data-relation="blocked"`) | A sees the top with `Unmute` and `Show again` semantics per `map/profile.md` (`data-relation="muted"`); tabs are shown, since A chose to open the page | unchanged for A |
| A's page, opened by B | `404`, the same bytes as a page that does not exist | unchanged | B sees the page, without A's friends' activity (2.4) |
| Search: member and maker rows | neither finds the other | A does not find B's row | unchanged |
| Search and feed: B's games, for A | hidden from Fresh, Followed, and Search | hidden from Fresh and Followed; still in Search | unchanged |
| A game's own page `/g/<slug>`, library, Play | unchanged: opening by address and playing what you own still work | unchanged | unchanged |
| Friend faces on a clip (`friendLikesOf`), `Your turn`, a talk shared with you | never the other's | never B's, for A; B's sends are hidden from A's `Your turn` and do not light its dot | unchanged |
| Send a game or a talk | refused as "not a friend" (they no longer are) | B can still be picked by A; A still receives nothing visible from B | unchanged |
| Follow | `404` in both directions | unchanged | unchanged |
| Reviews, talks and replies on a game page | each side's are hidden from the other | B's are hidden from A | B's replies **to A** show only to B (2.3) |
| Helpful, Like, Reply aimed at the other's post | `404` (the post is not there for them) | A cannot aim at what A does not see | B's reply is saved and shown to B alone |
| Inbox rows whose actor is the other person | not listed, not counted | B's rows are not listed and not counted for A | rows about B's hidden replies are not listed and not counted for A |
| Followers and following lists | the other is left out of every list the viewer opens | B is left out of lists A opens | unchanged |
| What friends see (activity) | never | A does not see B's | B does not see A's |
| `Get help from <maker>` | no new thread (`404`); an open thread stays readable | unchanged | unchanged |
| Studio rooms and staff screens | **unfiltered**: a maker still sees every review and talk on their own game in Studio, and staff see everything | unfiltered | unfiltered |
| Counts and averages (stars, like counts, follower counts) | unchanged: a number is never recomputed per viewer | unchanged | unchanged |

Three rules follow, and section 10 tests each:

1. **Nobody is told, and nobody can tell.** A blocked viewer's `404` is byte-equal to a missing page's. A refused follow is the same `404` a missing handle gives. A refused send is the same `403` a non-friend gives. No response field, header, count or error names the limit.
2. **Signed out, a block cannot apply.** An adult's page is public to a visitor with no account, as a maker's is today. The block hides it from the blocked account. This is stated in Privacy (decision 16).
3. **A leaving account is apart from everyone already** (`User.status`); the rule never widens what a `pending_deletion` or `deleted` account shows.

### 2.3 Restrict, exactly

B's writing is "to A" when it is: a `TalkReply` in a talk A started; a `TalkReply` whose `parentId` is a reply A wrote; a `ReviewAnswer` on a review A wrote. Such a row is read only by B, by staff, and by the game's maker in Studio. For everyone else, A included, it is absent: not a placeholder, not a count. A's inbox gets no row for it. B's own view shows it as any other reply, with no mark.

V1's owner words for restrict were "they can't see your activity". The approved mockup redraws restrict as the reply rule above. Both hold here: 2.2's last row for restrict keeps V1's meaning for what friends see (decision 6).

### 2.4 Who is asked, and where the rule lives

The rule is data plus one small module, read by every feature that shows a person.

- `src/features/people/` is a new feature **directly after `membership` in `LAYERS`**, below `games`, `play`, `actions`, `sends`, `feed`, `profiles`, `reviews`, `talks`, `gethelp` and `inbox`, so each of them may import it and it imports none of them. It needs only `accounts` and `src/lib/`.
- Its repository exports, through the barrel `people.ts`:
  - `apartOf(viewerId)`: three id sets in one query, `{ apart, muted, restrictedBy }` (blocked either way; muted by the viewer; people who restricted the viewer), capped at 5,000 ids each and read once per request.
  - `notApart(viewerId)`: a Prisma `where` on `User` for the same rule, for repositories that filter in SQL.
  - `apartSql(viewerId, column)`: the same rule as a `Prisma.sql` fragment, for the raw queries in `sends` and `inbox`.
  - `relationTo(viewerId, otherId)`: `{ blocked, blockedMe, muted, restricted }` for one pair, for the page. `blockedMe` never leaves the server.
  - `setLimit(tx, { userId, otherId, kind, on, now })`: the write, taking the caller's transaction.
  - `limitsOf(userId, kind, cursor)`: the People list.
  - `friendsSee(userId)` and `setFriendsSee(tx, …)`: the three switches.
- **The commands are kinds of the existing action command**, because `receipted` lives in `src/features/actions/repository.ts` and only repositories may import it: `actionRepository().save(viewer, id, { kind: "person-limit", limit, otherId, on })` calls `setLimit` inside its transaction, and `Undo` gains `{ type: "person_limit"; otherId: string; limit: "block" | "mute" | "restrict"; on: boolean }`. Undoing a block that removed follows does not restore them.
- A signed-out viewer has no sets: `apartOf(null)` is three empty sets and costs no query.

### 2.5 Saving one

`PUT /api/people/[handle]/[kind=limit]`, body `{ "on": true | false }`, the command contract of Slice 5 section 1 in order: strict Origin or `403` with `no-store`; the viewer or `401`; `handle` by `validHandle` or `404`; `content-type` JSON or `415`; at most 8,192 B or `413`; exactly one boolean field or `400`; `Idempotency-Key` a lower-case UUID or `400`; then the limits (2.6); then `receipted`.

Inside the transaction: the target is the `User` of a page with that handle whose `status` is `active` and who is not `ruken-custodian`, **listed or not** when turning a limit **off** (so a row can always be removed from the People list), and listed when turning one **on**. No such person, yourself, or a person apart from you who blocked you: `404`, the same for each. `SELECT id FROM "User" WHERE id = $viewer FOR NO KEY UPDATE` serializes one member's limit writes, as `removeFromYourTurn` does, so two tabs cannot both pass the count check below. A member may hold at most 1,000 rows of each kind; the next is `409` with no body.

The answer is `{ "on": boolean }` and is what a replay returns. `cache-control: private, no-store` on every answer.

### 2.6 Limits

| What | Limit | Key |
|---|---|---|
| Any limit change | `actionLimit` (300 an hour), then 60 an hour and 200 a day | `api:people:limit:<name>:<userId>` |
| People list reads | 120 a minute | `api:people:list:<userId>` |
| A friends-see switch | `actionLimit`, then 30 a minute | `api:people:see:<userId>` |
| Followers and following reads | 120 a minute signed in; 30 a minute by client address signed out | `api:pages:follows:<userId or address>` |
| Members in Search | 30 a minute | `api:search:members:<userId>` |
| Report a page | unchanged: `REPORT_LIMITS`, 10 an hour and 30 a day | `api:page-report:<name>:<userId>` |

Each is a constant in its repository. A limited read answers `429` with `retry-after`; a limited Search simply returns no Members group and still returns games and makers. The client address is taken the way `src/features/accounts/` already takes it for sign-in limits, through `locals.root`; no new binding is read.

## 3. A person's page

### 3.1 Who has one, and when it is up

Every account has a `MakerPage` row once it has a name. "Up" is `listed`.

- **New accounts** from Unit E on are made with `listed: true`: `src/features/accounts/repository.ts` `saveName`'s `create` branch (line 143), which is the only place a member's page is first made. A person has one page (owner, 2026-12-06 18:21 UTC), Search finds members (plan line 151), and friends need a followable page.
- **Accounts that exist today** keep the value they have. No migration and no script touches them (Gate 4, decision 5).
- **Your own page always opens for you.** `/@<your name>` no longer answers `404` to its owner when it is unlisted. It shows the page with one Tile above it: `Only you can see your page` and the button `Put my page up` (Gate 6), which posts the editor's existing default action (`putBack`). `data-privacy="hidden"`.
- `Take my page down` stays where it is, in the editor.

### 3.2 What shows for whom

"Friend" is `mutual` from `sends`. "Adult" is `isAdultOn(page.user.adultOn, clock)`.

| Part | Yourself | A friend | Signed in, not a friend | Signed out |
|---|---|---|---|---|
| Name, address, Follow, the three dots | yes (Edit page in place of Follow) | yes | yes | yes; Follow and the dots open `Sign in first` |
| Picture, banner, one line, links — adult page | yes | yes | yes | yes |
| Picture, banner, one line, links — under-18 page | yes | **no** | **no** | **no** |
| Counts (followers, following, reviews) | yes | yes | yes | yes |
| `Reposts` and `Reviews` — adult page | yes | yes | yes | yes |
| `Reposts` and `Reviews` — under-18 page | yes | yes | **no** | **no** |
| What friends see (section 4) | yes, as friends see it | per switch | no | no |
| `Saved`, `Liked`, Game library, Settings | yes | no | no | no |
| A maker's games grid | as today | as today | as today | as today |

An under-18's page to someone who is not a friend is the top (name, address, counts, Follow) and one line under it: `Only friends can see more.` (Gate 5 and 6; `data-privacy="friends"`). It is not a `404`: the address works, so friends can find each other by it, and teens show in lists like everyone (owner's card, 2026-12-06 19:00 UTC).

An under-18's picture, banner and links are shown to nobody else, friends included. `outgoing` in `src/features/profiles/page.ts` today refuses an under-18's link to **everyone, the owner included**; Unit E puts `viewer?.userId !== link.page.userId` before that refusal, so the owner's own links open for them, as the table says, and for nobody else. Hiding from others is what `main` does today for the picture and links (`details: null`), what `friendFace` does in every list, and what V1 asked for links under 16; this slice does not loosen it before Slice 8's automatic checks exist (decision 1).

Every game on a page (a repost, a reviewed game, an activity line, a maker's tile) is filtered by `visibleAges(viewer)` and by "live and released". A review of an 18+ game does not show to a visitor who may not see the game.

### 3.3 Parts

Built from the library: `AppShell`, `TopRow`, `Card`, `Dim`, `Toast`, `Button`, `FollowButton`, `IconButton`, `Tabs`, `Face`, `Banner`, `GameTile`, `ReviewCard`, `PersonRow`, `Skeleton`, `FailedState`, `EmptyState`, `MessagePage`, `LoadMore`, `SearchField`, `ConfirmCard`, `ReportCard`, `SignInAskCard`, `ShareCard`, `Switch`, `ChoiceList`, `Row`, `Tile`, `CropBox`, `FilePicker`, `HintRow`, `FocusRing`. No new library block is planned; a unit that needs one adds it to `src/lib/ui/` with its story first. One block changes: `src/lib/ui/CropBox.svelte` crops a square today, and Unit F gives it an optional `wide` mode (a 3:1 frame) with a Storybook story for it, and gives `src/features/profiles/crop.ts`, whose `cropPhoto` exports a square canvas, a 3:1 export beside it.

| Component | Where | What |
|---|---|---|
| `MakerPageScreen.svelte` | `profiles` | stays the page; gains the member's sections and the relation and privacy states. It is not renamed in this slice (decision 14) |
| `PersonTabs.svelte` | `profiles` | `Reposts` and `Reviews`, each its own Loader |
| `FriendActivity.svelte` | `profiles` | the three lines of section 4 |
| `FollowsCard.svelte` | `profiles` | the lists of section 6 |
| `PersonMenu.svelte` | `people` | the three dots: Mute, Restrict, Block, Report this page; takes `onreport` |
| `PeopleList.svelte` | `people` | Settings, People |
| `FriendsSee.svelte` | `people` | Settings, What friends see |
| `VideoQuality.svelte` | `you` | Settings, Video quality |
| `PageRoom.svelte`, `EditorForm.svelte` | `profiles` | gain the `banner` and `sections` rooms |

### 3.4 States

**Settings and the layers.** `SettingsScreen.svelte` is in `accounts`, below `people` and `you`, so it cannot import their cards. The routes do the joining, as `src/routes/settings/+page.svelte:11` already does with `gamesLabel`: `src/routes/settings/+page.svelte` passes the three new rows' titles and values (`People` and its count, `What friends see`, `Video quality` and the chosen name) into `SettingsScreen.svelte` as props, and `src/routes/settings/[section]/+page.svelte` mounts `PeopleList`, `FriendsSee` or `VideoQuality` for its section in place of the screen's own card. `SettingsScreen.svelte` gains the props and draws the rows; it imports nothing new.

`data-maker-page` stays on the root, for the journeys that wait on it today.

| Attribute | Values |
|---|---|
| `data-state` (the page) | `loading`, `ready`, `gone`, `failed` |
| `data-relation` | `self`, `none`, `friend`, `muted`, `blocked` (a restricted person reads `none` or `friend`: the page never says so except inside the menu) |
| `data-privacy` | `open`, `friends`, `hidden` |
| `data-state` on each tab | `loading`, `ready`, `empty`, `failed`, `more`, `more-failed` |

Drawn states and their words: loading (`.pload`, a Skeleton); didn't load (`.pfail`, `That didn't load. Check your Wi‑Fi or data, then try again.` with `Try again`); gone (`.pgone`, the existing MessagePage with `Back to the feed`, also what a blocked viewer gets); `Reposts` empty (`.rpnone`) and `Reviews` empty (`.rvnone`) with the mockup's words; offline is the frame's `NoConnectionCard`, unchanged. A tab that fails keeps the top and the other tab usable.

### 3.5 The editor: banner and sections

Two rooms join `address`, `name`, `about`, `photo`, `colours`, `take-down`:

- **`banner`.** A picture only (decision 3). `FilePicker` then `CropBox` in its new `wide` mode (3:1), `Smaller`, `Bigger`, `Use this`; `Take the banner off`. The server applies exactly the checks `src/features/profiles/photo.ts` applies to a picture (`photoProblem`, `isPhotoContentType`, the type read from the bytes and not from the name), stores it under `pages/banners/<16 hex>.<jpg|png|webp>` in `GAME_FILES`, swaps the key under `SELECT … FOR UPDATE` on the page as `photo` does, and deletes the old object after the swap. **Serving it:** `src/routes/media/[...key]/+server.ts` serves only keys it knows (`PICTURE_KEY`, ladder keys, `PHOTO_KEY`), so Unit F adds `BANNER_KEY` (`/^pages\/banners\/[0-9a-f]{16}\.(?:jpg|png|webp)$/`) beside `PHOTO_KEY` in `src/features/games/ladders.ts`, exports it through the games barrel, and has the media route answer it as `public`; a route test asks for a banner key (200), a near-miss key (404) and a banner key with a wrong extension (404). States: `rest`, `busy`, `failed` (`.picfail`), `saved`. The `held` state is not built (Slice 8).
- **`sections`.** One list of the page's sections in order, each with `Up`, `Down` and a `Switch` to show it: `Links`, `What friends see`, `Reposts`, `Reviews`, and `Games` for a maker. Move and show are form actions like the links room's. A page with no `PageExtra` row shows every section in that order. Every switch may be off: the page then shows its top and nothing under it, and the save succeeds. Gate 5: the mockup's `#editp` draws one long card; the rooms follow the editor `main` already has.

`PATCH /api/v1/page` gains `sections` (an array of zero to five section names, no repeats); `PUT` and `DELETE /api/v1/page/banner` mirror the photo's. The CLI gains `ruken page banner <file>`, `ruken page banner off` and `ruken page set --sections links,reposts,reviews`; MCP gains `set_banner` and a `sections` property on `set_page`. `packages/ruken/parity/page.json` gains the rows, and each new form action under `src/routes/make/page/` is in a row's `actions` (section 7).

## 4. What friends see

### 4.1 The three lines

On a friend's page, in the `What friends see` section, in this order, each only if it has something:

| Line | Source | Rule |
|---|---|---|
| `Playing now` `<game>` | the newest `PlaySession` of theirs with a `PlayBeat` received in the last 120 seconds | one game; a tap opens the game page |
| `Played this week` `<game>` | distinct games of their `PlaySession` rows started in the last 7 days, newest first, at most 3 | not the game already under `Playing now` |
| `Just earned` `<title>, in <game>` | their newest `PlayerAchievement` in the last 7 days whose `GameAchievement` is neither `hidden` nor `retired` | one; empty until Slice 9 has games report awards |

The 120 seconds and the 7 days are constants in `src/features/profiles/activity.ts`; the unit confirms the beat cadence in `src/features/play/time.ts` and sets the window to at least two beats. The clock is the injected `Clock`.

### 4.2 Who sees them

All of: the viewer is a friend of the page's owner (`mutual`); the two are not apart; the owner has not restricted the viewer; the viewer has not muted the owner; the owner's switch for that line is on; the game is live, released and in `visibleAges(viewer)`. The owner sees their own lines as friends do, so they know what shows. Anything else: the section is absent, with no heading and no hint that it could exist.

### 4.3 The switches

`/settings/friends`, card title `What friends see`, lede `Friends are people you follow who follow you back. They see these on your page.`, three switches: `What I'm playing now`, `What I played`, `What I earned` with the hint `Achievements in games`. Each is on with no row in `FriendSettings` (V1: "Each of these can be turned off in Settings"; decision 7).

`PUT /api/people/friends-see`, body exactly one of `{ "playing": bool }`, `{ "played": bool }`, `{ "earned": bool }`, as a command with an id; the receipt holds `{ on }`. The switch flips at once and flips back with `That didn't save. Check your Wi‑Fi or data, then try again.` when the server says no. `data-state` `rest|saving|failed`.

## 5. Block, mute, restrict on the page, and the People list

### 5.1 The three dots

`PersonMenu` opens from the `⋯` button in the top row of another person's page (owner's card, 2026-12-11 20:43 UTC); `Report this page` at the page foot stays. Signed out, the dots open `Sign in first` (`#askp`), and after sign-in the page reopens with the menu closed.

| Press | What happens | Words |
|---|---|---|
| `Mute` | saved at once; toast with `Undo` | `<name> muted.` then the kind's line; undone: `Unmute` in the menu, `Their reposts and reviews show again.` |
| `Restrict` | a `ConfirmCard` first (`.restrq`) | title `Restrict <name>?`; `Restrict`, `Restricting`, `Try again`, `Cancel`; then toast `<name> restricted. Their replies to you show only to them.` with `Undo` |
| `Block` | a `ConfirmCard` first (`.blockq`) | title `Block <name>?`; `Block`, `Blocking`, `Try again`, `Cancel`; then the page becomes `data-relation="blocked"` with `Unblock` |
| `Unblock` | saved at once; toast `<name> unblocked` with `Undo` | |
| `Report this page` | the existing `PageReport` card | section 5.3 |

`data-state` on the menu: `rest`, `asking`, `saving`, `failed`. A failure keeps the card open with `That didn't go through. Check your Wi‑Fi or data, then try again.` and `Try again`, which sends the **same** `Idempotency-Key`. The page advances only on the server's answer. Focus returns to `⋯` when a card closes by keys or pad, and leaves no ring when it closes by touch or mouse.

The lines differ by the kind of account on the page (section 2.1's table), picked by the server's `kinds`, never by a guess in the browser.

### 5.2 The People list

`/settings/people`: `Tabs` `Blocked`, `Muted`, `Restricted`; each a list of `PersonRow` (name, `ruken.io/@<name>`, and `Unblock`, `Unmute` or `Unrestrict`), 20 at a time with `LoadMore`. An under-18 shows by name and initial, never a picture. A person whose page is down or whose account is leaving still lists, by name and address only, so a limit can always be taken off. The Settings row reads `People` with `<n> people` or `Nobody`.

`GET /api/people/limits?kind=&cursor=`: `{ people: [{ handle, name, photo | null }], next | null }`, `private, no-store`, a missing Origin allowed as on every browser `GET`. The cursor is `(madeAt, otherId)`, opaque and validated.

States (`data-state`): `loading` (Skeleton rows), `ready`, `empty` (`Nobody here` / `People you block, mute or restrict show here.`), `failed` (`This list didn't load` / `Check your Wi‑Fi or data, then try again.` / `Try again`), `more`, `more-failed`. An undo removes the row on the server's answer and shows a toast with `Undo`.

### 5.3 Report on every person and page

`PageReport` already is the report on a person (facts). This slice makes it reach everyone:

- The page of **every** listed account, member or maker, has `Report this page` in the three dots and at the foot. `pageReports(userId, handle)` already resolves any listed page; nothing in it is maker-only.
- Every place that shows a person (a search row, a follower row, a review, a reply, a friend's face in a card, an inbox row) leads to their page, where Report is. No second report card is drawn in a list (decision 15).
- The card gains `hide={{ title: "Mute <name> too", line: … }}` with the mute line of the page's kind (owner's card, 2026-12-11 23:15 UTC). On Send the browser posts the report; on its `204`, and only then, it sends the mute command with its own id. The done card adds `<name> is muted too.` only when the mute was confirmed; a failed mute leaves the report sent and says nothing false.
- A page you blocked can still be reported, from its `blocked` state. A page whose owner blocked you cannot be reached, so it cannot be reported; a member in that spot uses `/help`.
- Duplicates: unchanged. One row per reporter and page; sending again changes it; `Take it back` deletes it. The reporter is never named to anyone, and the reported person's responses do not change when a report exists.

## 6. Followers and following

Tapping `followers` or `following` in the counts opens `FollowsCard` with `Tabs` and a `SearchField` (`#fol`, `#folg`), open to anyone (owner's cards, 2026-12-06 18:45 and 19:00 UTC).

`GET /api/pages/[handle]/follows?tab=followers|following&q=&cursor=`: 20 rows, `{ people: [{ handle, name, photo | null, following: boolean | null }], next | null }`, `private, no-store`. Rows are people whose account is `active` and whose page is listed; an under-18 is a name and an address with no picture; anyone apart from the viewer, or muted by the viewer, is left out. `q` is at most 40 characters, plain-worded, and matches the start of a name or of an address. `following` is null signed out. Follow and Unfollow in a row are the existing follow command.

The page whose lists are asked for must itself be readable by the viewer under section 3.2, except that an under-18's lists open only to friends and to the owner (the lists are "more"). A blocked viewer gets the page's `404`.

States: `loading` (`.lload`), `ready`, `empty` (`No followers yet` / `People who follow show here.`; `Not following anyone yet` / `People they follow show here.`), `failed` (`.lfail`), `more`, `more-failed` (`.lmorefail`), `no-match` (`.fnomatch`: `Nothing found` / `Check the spelling, or try a shorter word.` / `Show everyone`).

The counts on the page are plain counts of `MakerFollow` rows for active accounts, the same for every viewer.

## 7. API, CLI, and MCP contracts

**Browser mutations** (`PUT /api/people/[handle]/[kind=limit]`, `PUT /api/people/friends-see`, `PUT` and `DELETE /api/make/page/banner`): the first statement is the strict Origin check the architecture test reads, returning `403` with `no-store`. Then the viewer, the shape, the body, the key, the limits, the transaction, in the order of section 2.5. The banner upload is not a JSON command: it takes the picture's bytes as the photo route does, is idempotent by its outcome (the page ends with that banner), and needs no `Idempotency-Key`.

**Browser reads** (`GET /api/people/limits`, `GET /api/pages/[handle]/follows`): a missing Origin is allowed, since a browser sends none on a same-origin `GET`; an Origin that is present and wrong is `403`. Every answer is `cache-control: private, no-store`. No read writes anything.

**Errors carry nothing.** A refusal is a bare status. No body names a person, a limit, a table or a database error; loads catch and return a retryable empty state, as `/search` does.

| Call | 2xx | Refusals |
|---|---|---|
| `PUT /api/people/[handle]/[kind=limit]` | `200 { on }` | `400`, `401`, `403`, `404`, `409` (the key reused with another body, or 1,000 held), `413`, `415`, `429` |
| `PUT /api/people/friends-see` | `200 { on }` | `400`, `401`, `403`, `409`, `413`, `415`, `429` |
| `GET /api/people/limits` | `200 { people, next }` | `400` (bad kind or cursor), `401`, `429` |
| `GET /api/pages/[handle]/follows` | `200 { people, next }` | `400`, `404`, `429` |
| `PUT`, `DELETE /api/make/page/banner` | `204` | `400` (the photo checks' problems), `401`, `403`, `413`, `415` |

**CLI and MCP.** Section 5a of `plan.md` promises the Maker studio from the command line, not a member's social settings; Like, Save and Follow have no command, and block, mute, restrict, the switches and Video quality get none either. What does change:

| Parity row (`packages/ruken/parity/page.json`) | Command | MCP | Endpoint | `actions` |
|---|---|---|---|---|
| `page-banner` | `page banner` | `set_banner` | `PUT /api/v1/page/banner`, `DELETE /api/v1/page/banner` | `make/page/[room]#default` (already listed for the photo) and the browser handlers, see below |
| `page-set` (existing) | `page set --sections` | `set_page` gains `sections` | `PATCH /api/v1/page` | the `sections` room's form actions |

`tests/packages/ruken-parity.test.ts` walks `src/routes/make` and `src/routes/api/make`, so the browser banner handlers at `api/make/page/banner#PUT` and `#DELETE` and any new named form action in the `sections` room must be in a row's `actions` or the test fails. That is the test doing its job; the unit adds the rows in the same PR. The MCP tool list assertion (`tools` equals the rows' `mcp` names) grows by `set_banner`. `tests/packages/ruken-v1-golden.test.ts` and `v1-golden.json` do not change: no V1 command changes its words.

**`ruken verify`, `verify ask maker`, `verify ask business`** (`plan.md` section 5a, slice 7) are **not built** (decision 2). No parity row is added, because a row must be `built: true`; the parity test is unaffected.

## 8. Search finds members, and Video quality

### 8.1 Members in Search

`/search` gains a third group, `Members`, under `Games` and `Makers` (`#search.srmem`). `Found` gains `members: { handle, name, photo | null, following: boolean }[]`.

- **Signed in only.** A signed-out visitor gets games and makers as today and, when the query is two characters or more, one line under them: `Sign in to find people.` (Gate 5, decision 8).
- **Who is found.** Accounts that are `active`, with a listed page, that are not the viewer, not `ruken-custodian`, not apart from the viewer and not muted by them. A maker already in `Makers` is not repeated in `Members`.
- **Adults** are found by the start of their name, the start of a word in it, or the start of their address, with `matchRank` deciding the order, 20 at most.
- **Under-18s are found only by their whole address**, typed with or without `@`, never by name and never by part of an address, and are shown by name and initial with no picture (decision 4). V1's failure "a stranger can find an under-18's page" is not possible by browsing names; a friend who was told the address finds them.
- **The query.** At least 2 characters after `plainWords`. The repository asks Postgres for at most 200 candidates (`lower(name) LIKE` and `handle LIKE`, with `%` and `_` escaped, bound as parameters) and ranks them in code with the functions Search already has. Accents in a typed query still match by the address, which has none.
- **Where it runs.** `src/features/feed/search.ts` gains a `members` dep on `SearchDeps`; `src/features/feed/repository.ts` gets the query; `feed` imports `people` (below it) for `notApart`. The Members limit (2.6) is checked only when Members would be read; over it, the group is left out and the rest returns.
- Follow in a row works as in `Makers` (`#search.tapped`).
- Search already hides 18+ and age-gated games by `ageBand`; with this slice it also drops games whose maker is apart from the viewer (2.2).

### 8.2 Video quality

`/settings/video`, card title `Video quality`, a `ChoiceList` of three (`#player.mine.svid`):

| Choice | Line | What it does |
|---|---|---|
| `Auto` | `The best your connection can play` | today's `pickSize`, unchanged; with the browser's data saver on it behaves as `Save data` (already how `saveData` reads) |
| `Save data` | `Clips look softer and use less data` | exactly what the browser's data saver does today: `pickSize` with `saveData: true` (ceiling 240), and the feed loads **no** clip ahead (`FeedClip.svelte:73`: `preload` is `"auto"` only for the clip on screen, or for the one ahead when `saveData` is off; otherwise `"none"`) |
| `Best` | `Sharpest clips, uses the most data` | the ceiling is what the box needs, up to 1080, whatever the measured rate; a stall still steps down with `nextSmallerSize` |

Foot line: `For clips in the feed and on game pages. Games pick their own.`

- **Kept on the device**, in `localStorage` under `rk_video_quality` (V1's key), as `auto`, `save` or `best`; anything else reads as `auto`. Nothing is sent to the server, there is no column and no migration (V1 card: "On this device"). It is a setting the person chose, like the language, so it does not wait for the cookie choice. **Unit B itself** lists it, because two tests would fail its PR otherwise: `tests/routes/privacy-cookies.test.ts` requires every `rk_` name in the source to be named by Privacy or Cookies, so B adds the entry to `src/features/pages/legal/cookies.ts` with its words in `src/lib/words/legal/`; and `tests/features/shell/consent-routes.test.ts:48-53` allows `localStorage` in `features/shell/analytics.ts` alone, so B adds `lib/files/video-quality.ts` to that list, with the reason beside it.
- **Where it lives.** `games` is below `feed` in `LAYERS`, and the game page plays clips too, so nothing in `feed` can hold this. `src/lib/files/video-quality.ts` (a library layer below both, plain TypeScript) holds the names, `pickedVideoQuality()`, `keepVideoQuality(choice)` and `qualityInput()`, which returns the `saveData` and `best` inputs `pickSize` takes. `src/features/feed/pick-size.ts` moves beside it as `src/lib/files/pick-size.ts`, with its test; the feed's imports are changed to the new path and the old file is deleted, not left as a re-export. `pickSize` gains one optional input, `best: boolean`; with it absent every existing test passes unchanged.
- **The feed** reads `qualityInput()` once per player, where it reads the browser's `saveData` today.
- **The game page has no ladder to pick from today.** `src/features/games/repository.ts:89-92` sends one address per video, already chosen on the server (`ladder.find(size => size >= 720) ?? ladder.at(-1)`). Unit B has it send the clip's folder and its `ladder` sizes as well, and `src/features/games/GameTop.svelte` picks with `pickSize` and `qualityInput()`, for its own inline `ClipPlayer` and for each video in the `items` it hands to `MediaViewer`. `src/lib/ui/MediaViewer.svelte` is **not touched**: `src/lib/ui` is below `src/lib/files` in `LAYERS` and may not import from it, and `GameTop.svelte` is the viewer's only caller outside the library, so the viewer keeps taking a finished `src`. The server's pre-chosen address stays in the response as the fallback a player uses before script runs, so the page without script is unchanged.
- The card is `src/features/you/VideoQuality.svelte`, importing the three functions from `src/lib/files/video-quality.ts`. It is not in the feed's graph. Picking a choice saves at once and shows it ticked; `data-state` `rest|saved`. There is no failure state: nothing leaves the device. In a browser with storage turned off the choice lasts for the visit.
- V1's five choices become three, and V1's "how many clips load ahead" keeps two values: none for `Save data`, today's one otherwise (decision 9).
- The Settings row reads `Video quality` with the chosen name.

## 9. Database migrations, rollback, and the preview database

### 9.1 Migrations

Two migrations, both in Unit A, making three tables and two enums. Each file is `SET LOCAL lock_timeout = '5s';` followed only by `CREATE TYPE`, `CREATE TABLE`, `CREATE INDEX`, and `ALTER TABLE … ADD CONSTRAINT` **on tables the same file creates**. The models go in a new `prisma/schema/people.prisma`; `User` and `MakerPage` gain relation fields in their `.prisma` files only, which is no SQL.

**`20261222090000_slice7_people`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `PersonLimit` | `userId` text → `User`; `otherId` text → `User`; `kind` enum `PersonLimitKind` (`block`, `mute`, `restrict`); `madeAt` timestamptz | PK `(userId, otherId, kind)`; index `(otherId, kind)` for "who blocked me"; index `(userId, kind, madeAt)` for the People list; both FKs `ON DELETE RESTRICT`; `PersonLimit_self_check`: `"userId" <> "otherId"` | `people` |
| `FriendSettings` | `userId` text PK → `User`; `showPlaying` bool default true; `showPlayed` bool default true; `showEarned` bool default true; `changedAt` timestamptz | FK `ON DELETE RESTRICT` | `people` |

**`20261222090100_slice7_page_extras`**

| Table | Columns | Keys and rules | Owner |
|---|---|---|---|
| `PageExtra` | `pageId` text PK → `MakerPage`; `bannerKey` text nullable; `sections` `PageSectionKind[]` (enum `links`, `activity`, `reposts`, `reviews`, `games`), nullable; `changedAt` timestamptz | unique `(bannerKey)`; FK `ON DELETE CASCADE` (the extras are part of the page, as `PageLink` is); `PageExtra_bannerKey_check`: null or `~ '^pages/banners/[0-9a-f]{16}\.(jpg|png|webp)$'`; `PageExtra_sections_check`: null or `cardinality("sections") BETWEEN 0 AND 5` | `profiles` |

Privacy defaults, by construction: no `PersonLimit` row means no limit; no `FriendSettings` row means all three switches on, **and what they show is still friends only**; no `PageExtra` row means no banner and every section in the standing order. A null `sections` is the standing order; a listed section shows and a missing one is hidden; an empty array is a page with every section hidden, and the CHECK, the editor and `PATCH /api/v1/page` all accept it. "No repeats" in `sections` is enforced in code and in a unit test, since a CHECK cannot ask it without a function.

Nothing is stored for Video quality, for "is this page friends only" (it is worked out from `adultOn` on every read, so a birthday changes it with no write), or for verified ticks.

Enum names are new; no existing enum gains a value. Foreign-key actions follow `talks.prisma`: a person's rows `RESTRICT`, a part of a whole `CASCADE`.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/` gains `slice7_page_extras.sql` and `slice7_people.sql`, run newest first. Each file:

1. **Refuses while rows exist.** It opens with a `DO` block that raises `EXCEPTION 'slice7 rollback refused: "<Table>" holds rows'` for each table it would drop that is not empty. On the live database that is the expected answer from the first block onwards: dropping `PersonLimit` would unblock everyone who blocked someone. The way back on live is the Worker rollback (`deploy.yml -f rollback=<version id>`), which leaves the tables alone; emptying a table first is a production delete and the owner's word (Gate 4).
2. Then `DROP TABLE` for each table in reverse order of dependence and `DROP TYPE` for each enum. **No `CASCADE`**, and no `IF EXISTS` on anything an earlier migration made.

A note for the runbook, handed to whoever next holds `rollback.md` (this slice does not edit it): rolling the **Worker** back past Unit C while `PersonLimit` holds rows stops enforcing blocks until it rolls forward again. From Unit C on, fix forward first; a rollback past it is told to the owner the same hour.

`tests/scripts/slice7-migrations.pg.ts`, on a real Postgres as its Slice 5b sibling does:

1. Start from the schema at `20261221090300_beta_membership_provider` with seeded rows in every table the slice reads.
2. Take a fingerprint: every table's columns, constraints and indexes, and a checksum of every row.
3. Apply the two migrations. Assert every new table, index, constraint and enum exists; each CHECK refuses a bad row (a limit on yourself; a banner key of the wrong shape; six sections), and an empty `sections` array is accepted; the primary key refuses a second row of the same kind for a pair and allows a `mute` beside a `restrict`; `RESTRICT` refuses deleting a user who has a row in `PersonLimit` on either side or in `FriendSettings`; deleting a `MakerPage` takes its `PageExtra` with it.
4. Assert the fingerprint of every pre-existing table is unchanged.
5. Insert a row in each new table and run the rollback files: assert each **refuses** and changes nothing. Empty the tables, run them again: assert the schema and every pre-existing row match step 2 exactly, and that no new type or table remains.
6. Apply forward again, to prove the pair can be repeated.
7. Read each migration's SQL and fail on: any statement other than `SET LOCAL lock_timeout` and the four kinds in 9.1; any `ALTER TABLE` or `CREATE INDEX` naming a table the file does not create; any `ADD CONSTRAINT … CHECK` or `FOREIGN KEY` on a pre-existing table without `NOT VALID`; any `CREATE INDEX` on a pre-existing table without `CONCURRENTLY`; any `UPDATE`, `DELETE`, `INSERT`, `DROP`, `RENAME` or `ALTER … TYPE`.
8. With a second connection holding `"User"` under `ACCESS EXCLUSIVE`, assert the first migration fails within about 5 seconds and leaves nothing behind, then succeeds when the lock is gone.

The existing test that V1's 31 migrations are byte-equal stays green untouched.

### 9.3 Leaving, purge, and append-only

- **Leaving** (`pending_deletion`): every read already treats the account as a stranger; no row is changed. Their rows stay in others' People lists by name until the purge, so a limit can be undone.
- **Purge** (`finishDeletion`): deletes by name `PersonLimit` where the member is `userId` **or** `otherId`, and `FriendSettings`, before `makerFollow`; the banner's file goes the way the picture's does, **before** the rows: `accountFiles` (about line 617) returns `bannerKey` beside `photoKey`, and `src/features/accounts/deletion.ts` deletes it at lines 103-104, next to `if (photoKey) await files.delete(photoKey)` and ahead of `finishDeletion` at line 114. A purge that fails after the file is gone is retried and finds no file to delete; the other order could leave a file with no row pointing at it. `PageExtra` leaves with `MakerPage` by `CASCADE`. A block against a purged account disappears with it, so a freed address taken by someone new starts clean.
- A `.pg.ts` test purges a member who blocked, muted and restricted others, who is blocked, muted and restricted by others, with `FriendSettings` and a banner; it asserts no row naming the member remains, the banner object was deleted before the rows were, and nobody else's rows were touched.
- **None of the three tables is append-only.** The list of append-only delegates in `tests/scripts/seed.test.ts` does not grow.
- **`tests/scripts/seed.pg.ts`**, in Unit A: `TABLES` gains the three, and `keys` gains `PersonLimit: ["userId", "otherId", "kind"]`, `FriendSettings: ["userId"]` and `PageExtra: ["pageId"]`, since none has an `id` column.

### 9.4 The preview seed

Written whole in **Unit A**, so `seed.pg.ts` is green at its merge commit; Unit M makes one last pass for anything a unit in between wrote down in its PR. Journeys make their own rows on top, as today. Every person is synthetic and every address is on the test domain.

The seed already has an under-16 member: `seed-member-three` has `adultOn` `2029-12-01`. `scripts/seed-preview.ts` gains two more members, `seed-member-four` (an adult) and `seed-member-five` (16 or 17, `adultOn` within two years of the seed's clock), so there are five. `tests/scripts/seed.pg.ts:149-160` counts six sign-ins and reads `adultOn` and the phone number **by index** over `[...MEMBERS, ...MAKERS, STAFF]`; Unit A changes that test in the same PR: the count becomes eight, the new members are appended after the staff account in the phone numbering so no existing number moves, and the `adultOn` expectation is read from each person's own record instead of `index === 2`. The seed also gains friendships (one and two are friends; one and five are friends; three follows one without being followed back); `seed-member-one` has blocked a fourth member, muted `seed-maker-pixel` and restricted `seed-member-three`; a member who blocked `seed-member-one`; `FriendSettings` with one switch off for `seed-member-two`; a play session with a fresh beat, sessions earlier in the week, one of an 18+ game, and one `PlayerAchievement` (shown) with one on a `hidden` achievement (never shown); reposts and reviews for an adult and for the under-18 member, one review on an 18+ game; a reply from the restricted member to a talk `seed-member-one` started; a `PageExtra` with a banner and a hidden section; 25 followers on one page so `Show more` shows; one member with an unlisted page. The seed stays repeatable.

## 10. Feature architecture, layers, words, rules, and security invariants

```
src/features/people/
  people.ts            server barrel: apartOf, notApart, apartSql, relationTo, setLimit, limitsOf, friendsSee, setFriendsSee
  people.browser.ts    browser barrel: types, PersonMenu, PeopleList, FriendsSee
  repository.ts        the only file here that reaches Prisma
  ports.ts             LimitKind, Relation, Apart, FriendsSee
  rules.ts             pure: the 1,000 cap, the read of a body, section 2.2 as a function of (relation, kind)
  PersonMenu.svelte  PeopleList.svelte  FriendsSee.svelte
src/features/profiles/   + activity.ts, PersonTabs.svelte, FriendActivity.svelte, FollowsCard.svelte, banner.ts
src/lib/files/           + video-quality.ts; pick-size.ts moves here from feed
src/features/feed/       search.ts and repository.ts gain members; pick-size.ts leaves
src/features/games/      repository.ts sends clip ladders; ladders.ts gains BANNER_KEY
src/features/you/        + VideoQuality.svelte
src/features/actions/    commands.ts, ports.ts, repository.ts gain the person-limit kind and its undo
src/lib/words/people/    en.ts, index.ts, shape.ts
src/params/limit.ts
```

### Layers

`LAYERS` gains `src/features/people` between `src/features/membership` and `src/features/games`. `BARRELS` gains `"people"`. `people` imports `accounts` and `src/lib/` only. `actions`, `sends`, `feed`, `profiles`, `reviews`, `talks`, `gethelp` and `inbox` import `people.ts`; none of them names `PersonLimit` in SQL of its own.

### Words

`src/lib/words/people/` holds every new word of the slice, shape-checked like its siblings, with these groups: `menu` (the three dots and their lines by account kind), `ask` (the two questions), `toast`, `list` (People), `friendsSee`, `activity`, `follows`, `video`, `page` (`Only friends can see more.`, `Only you can see your page`, `Put my page up`), `search` (`Sign in to find people.`). The page editor's two rooms add to `src/lib/words/profiles/`. The CLI's banner words add to `packages/ruken/words/`.

The main `src/lib/words/en.ts` is in `/feed`'s first load, so it gains one short entry only: `search.members` (`Members`). The Settings rows' titles are read from `words/people` by the settings route. Unit K prints the bytes.

### Architecture rules (`tests/architecture.test.ts`)

Added in Unit A, each shown to fail when broken by a mutation quoted in the PR text:

1. `LAYERS` and `BARRELS` include `people`; the layer walk passes with it below `games`.
2. **Only `src/features/people/repository.ts` names `PersonLimit`, `personLimit`, `FriendSettings` or `friendSettings`**, in Prisma or in raw SQL. Every other feature reads the rule through the barrel. One exemption, written into the test: `src/features/accounts/repository.ts` may call `personLimit.deleteMany` and `friendSettings.deleteMany`, and nothing else on them, because the purge is in `accounts`, which is below `people` and cannot import it. The test fails on any other call there.
3. **Every repository that selects another person's row imports the rule.** A list in the test names the repositories that show people (`actions`, `sends`, `feed`, `profiles`, `reviews`, `talks`, `gethelp`, `inbox`); each must import from `people/people.ts`. A new feature that shows people must be added to the list or to a list of reasoned exceptions, and a repository in neither fails. The exceptions, each with its reason in the test, cover every other `repository.ts` on `main` so Unit A's test passes as it lands: `checks` (staff and Studio views, unfiltered by 2.2, as are `staff` and `studio`, which have no repository of their own); `accounts` (a person's own account, and the purge); `membership` (a person's own membership); `people` (the rule's home); `games`, `play` and `gamefiles` (games, sessions and files, with no row shown as another person's; a game's maker credit is not hidden by 2.2); `playtest` (a maker's own playtesters, a Studio view). **The rule is staged, so Unit A's PR is green:** in Unit A none of the eight imports `people` yet, so the test also holds a third list, `NOT_YET`, naming all eight. A repository on `NOT_YET` passes without the import, and **fails if it has the import**, so the list cannot go stale. Unit C takes `actions` off it; Unit D takes `sends`, `feed`, `reviews`, `talks`, `gethelp` and `inbox`; Unit G takes `profiles`. Unit M asserts `NOT_YET` is empty and deletes it.
4. The feed's browser barrel walk and `/feed`'s static-import walk may not reach `src/features/people/*.svelte`, `src/lib/words/people/`, or `src/features/you/`. `src/lib/files/video-quality.ts` and `pick-size.ts` are allowed; the first imports nothing but types.
5. `src/params/limit.ts` imports nothing, joining the `id` and `post` check.
6. Only `src/lib/files/video-quality.ts` names `rk_video_quality` in code that runs; `src/features/pages/legal/cookies.ts` lists it for the Cookies page.
7. `blockedMe` appears in no file under `src/routes` and in no `*.svelte`: the fact that someone blocked you never reaches a response or a component.
8. The existing strict-Origin rule covers the four new mutating handlers with no entry in its `older` list.

### The parity test of the rule (`tests/features/people/apart.pg.ts`)

One table of cases, run against every read in section 2.2, **grown unit by unit**, since a case cannot be written for a read that does not exist yet. For each of: no limit; A blocked B; B blocked A; A muted B; A restricted B; B leaving; B under 18 — and for each read (the page, the two tabs, activity, the lists, Search's three groups, Fresh, Followed, Your turn, friend faces, the friends list, reviews, talks, a thread, the inbox list and its count, the follow, send, reply and helpful commands, Get help) — the test asserts what A sees and what B sees. The file holds a list of the reads of 2.2 by name and a set of the reads that have cases. Unit D writes the file with the cases for every read that exists on `main` (`actions`, `sends`, `feed`, `reviews`, `talks`, `gethelp`, `inbox`) and a `PENDING` list naming the rest. Unit G adds the page, `/out/[link]` and the three report calls; Unit I adds activity; Unit J the lists; Unit K Members in Search; each takes its names off `PENDING` in the same PR. Unit M asserts `PENDING` is empty and that every row of 2.2 has a case, so a read cannot ship unruled. `tests/features/inbox/parity.pg.ts` gains the cases Slice 5b promised.

### Security and privacy invariants

1. **Under 18 is friends only.** For a page whose owner is not an adult, no response to anyone but the owner and their friends holds a repost, a review, an activity line or a list; and no response to anyone but the owner holds the picture, the banner, the one line or a link. `adultOn` null counts as under 18.
2. **A block hides both ways**, in every read of 2.2, and the blocked side cannot tell a block from a missing page: same status, same body, same headers.
3. **Mute and restrict are silent.** Nothing B can request changes when A mutes or restricts B, except that B's restricted replies are, for B, exactly as any reply.
4. **No personal detail leaves by Search, activity or errors.** Search returns a name, an address and (adults only) a picture, never a phone number, an email, an age, an `adultOn`, a user id or a country. Activity returns game names and an achievement title. No error body or log line holds a handle paired with a limit, a query text, or a database message; Sentry breadcrumbs for these routes carry the route id only.
5. **Under-18s cannot be browsed.** Members in Search return an under-18 only for their whole address, and only to a signed-in member (8.1).
6. **Links stay safe.** Only `https` links are kept and only through `/out/[link]`, as today; an under-18's links are never sent on to anyone but the owner (`outgoing` refuses everyone else, and from Unit E lets the owner through). No new kind of link is added.
7. **Pictures are checked as far as $0 allows.** A banner passes the same byte-level checks as a picture (type from the bytes, size, dimensions), is stored under a key the server made, and is served from `/media/`. There is **no automatic nudity or violence check yet**: that is Slice 8 and Gate 3. Until then an adult's picture and banner show as a maker's picture does today, every page has Report, and no under-18's picture or banner shows to anyone.
8. **Report is bounded and quiet.** 10 an hour and 30 a day per reporter; one row per reporter and page; a second send changes the first; the reporter is named to nobody; reporting does not change what the reported person can see or request.
9. **Limits before the transaction; receipt and effect in one transaction;** `private, no-store` on every answer; strict Origin on every mutation; a missing Origin allowed on a browser `GET` and a wrong one refused.
10. **A limit can always be taken off**, even after the other page went down, and the purge removes every limit that names a purged account.
11. **Counts do not leak.** No count is recomputed per viewer, so a count never tells a viewer whether one particular person is hidden from them.

### State attributes (`data-state`)

| Where | Attribute and values |
|---|---|
| A person's page | section 3.4 |
| `PersonMenu` | `data-state` `rest`, `asking`, `saving`, `failed` |
| `PeopleList`, `FollowsCard`, each tab | `loading`, `ready`, `empty`, `failed`, `more`, `more-failed`; `FollowsCard` also `no-match` |
| `FriendsSee` | `rest`, `saving`, `failed` |
| `VideoQuality` | `rest`, `saved`; and `data-quality` `auto`, `save`, `best` |
| Banner room | `rest`, `busy`, `failed`, `saved` |
| Search | the existing attribute; the Members group has `data-members` `ready`, `none`, `signed-out`, `limited` |

Playwright waits on these within the shared budget; no sleeps and no clock waits.

### Keys and the pad

Every screen works with the keyboard alone and with a gamepad (`REVIEW.md`). The three dots, each menu row, both questions, every list row's button, every switch and each choice are reachable by Tab and by the D-pad or left stick; A presses; B closes a card and returns focus to what opened it; the bumpers switch `Reposts` and `Reviews`, the two lists, and the three People tabs; the right stick scrolls. Focus rings show for keys and pads only. `HintRow` shows on each card. A toast's `Undo` is reachable by pad before it leaves (the `reachFeedback` pattern in `MakerPageScreen.svelte`).

### Layouts and engines

Every new screen and state is checked at tablet portrait 820x1180, phone portrait 360x640, phone landscape 844x390 and desktop landscape 1440x900, in Chromium and macOS WebKit, in that order of design (owner, 2026-12-04 22:05 UTC), and the page also at the landscape tablet sizes in `REVIEW.md`. Nothing sticks out of its card (owner, 2026-12-11 17:06 UTC): a long name in a People row, a toast with a long name, and the three-switch card at 360 are named cases. The follow-up "PersonRow 'following' cuts the name short at 360" (`plan.md`, PR 80) is fixed in Unit J, which is the unit that leans on it.

## 11. Acceptance criteria

1. A new member's `/@<name>` opens for a visitor; an existing unlisted member's opens only for them, with `Put my page up`.
2. An adult member's page shows `Reposts` and `Reviews`, and never `Saved`, `Liked` or the library to anyone else.
3. Someone who is not a friend of an under-18 member sees the name, the address, the counts, Follow and `Only friends can see more.`; a friend sees the tabs and the activity; nobody else's response holds the picture, banner, line or links (checked on the response body).
4. Block: after A blocks B, B's request for A's page is byte-equal to a missing page's; neither finds the other in Search; neither's posts show to the other on a game page; the follows between them are gone; B's follow is `404`; A's People list shows B with `Unblock`.
5. Mute: B's reposts, reviews, replies and feed clips do not show for A; every request B makes answers as before.
6. Restrict: B's reply in A's talk shows to B and to nobody else; A's inbox has no row and no count for it; B does not see A's activity.
7. The three People tabs list, page, and undo; an undo is confirmed by the server before the row leaves.
8. `Report this page` works on a member's page; `Mute <name> too` mutes only after the report is in; the eleventh report in an hour is `429`.
9. A friend's page shows `Playing now`, `Played this week` and, with a seeded award, `Just earned`; each switch removes its line for friends on the next load; an 18+ game never shows to a younger friend; a hidden achievement never shows.
10. The lists open for anyone, page, search, and leave out people apart from the viewer.
11. Search shows `Members` to a signed-in member; an under-18 appears only for their whole address; a signed-out visitor gets no member.
12. `Video quality` changes the size the next clip picks, survives a reload, and sends nothing to the server.
13. The banner and the sections save from the browser, the CLI and MCP alike; the parity test passes.
14. Every screen passes axe, keys alone and a gamepad on the four layouts in both engines; `/feed`'s first load stays under 153,600 B.
15. Both migrations apply to a copy of today's schema with every existing row unchanged; each rollback refuses with rows and restores the schema exactly without them.
16. A purge leaves no row that names the purged member.

## 12. Plan: ordered PR-sized units

Each unit is one PR, reviewed by Neon, and by Opus too when it changes a screen. A unit over about 1,000 changed lines is split before review along the line its row names; the parts merge one after the other in the unit's place.

**Three lanes run side by side after Unit A** (owner, 2026-12-12 13:19 and 14:01 UTC: independent items of the same slice in parallel). Two things make parallel PRs collide here, and Unit A removes both:

- `docs/superpowers/features.md` is changed by every unit that writes a journey. Unit A adds the heading `## People (slice 7)` with one sub-heading per unit, so each unit appends under its own and no two PRs touch the same lines.
- `scripts/seed-preview.ts` and `tests/scripts/seed.pg.ts` are written whole in Unit A.

```mermaid
flowchart TD
  A[A Foundations: migrations, seed, layers, words, rules, purge] --> B[B Video quality]
  A --> C[C The rule: commands and reads of people]
  A --> E[E Pages for members]
  C --> D[D The rule on every read]
  E --> F[F Editor: banner and sections, CLI, MCP]
  D --> G[G The rule in profiles, the three dots and Report]
  F --> G
  G --> H[H Settings: People]
  D --> I[I What friends see]
  G --> I
  G --> J
  G --> K
  E --> I
  D --> J[J Followers and following]
  E --> J
  D --> K[K Search finds members]
  E --> K
  H --> M[M Close: Privacy, Cookies, seed, feature map]
  I --> M
  J --> M
  K --> M
  F --> M
  B --> M
```

Lanes: **1** is B (the feed and `you`); **2** is C → D; **3** is E → F, then G → H once D has merged. G waits for both because it changes `apart.pg.ts` and `tests/architecture.test.ts` after D, and `profiles/page.ts`, `repository.ts`, `ports.ts` and `MakerPageScreen.svelte` after F. I, J and K all fan out after G and merge one at a time, in that order: I and J share `profiles/repository.ts`, and all three add cases to `apart.pg.ts`, which is therefore changed and rebased strictly in the order D, G, I, J, K, M. H touches none of those files and may be open beside I, J or K. B also changes `src/features/games/repository.ts`, which no other unit does. At most three PRs are open at once. A builder may prepare a unit on a local branch before its arrows are met and opens the PR when they are.

| Unit | What | Merges after | Split line if large | Proof |
|---|---|---|---|---|
| **A** | Foundations, no behaviour change for anyone: the two migrations, `people.prisma`, the relation fields, both rollback files, `slice7-migrations.pg.ts`; the whole seed of 9.4 with `TABLES` and `keys`; the purge and its test, with `bannerKey` deleted in `deletion.ts` before the rows and the changed `seed.pg.ts` expectations; `src/features/people/` with ports, rules and empty-effect barrels; `LAYERS`, `BARRELS`, architecture rules 1 to 8 with rule 2's purge exemption and rule 3's `NOT_YET` list; `src/lib/words/people/` complete in shape and English; `src/params/limit.ts`; `people` reserved; the consent cases; the `features.md` headings | Slice 6 merged (Gate 4 is confirmed, see Governance) | migrations, rollback and purge / seed / layers, words and rules | the `.pg.ts` tests; architecture test with its mutations; consent test; words tests |
| **B** | Video quality: `src/lib/files/video-quality.ts`; `pick-size.ts` moved to `src/lib/files/` with `best`; the feed's players reading it; clip ladders sent by `src/features/games/repository.ts` and picked in `GameTop.svelte`, for its inline player and for the `items` it gives `MediaViewer` (the viewer itself unchanged); `VideoQuality.svelte` mounted by the settings route, the `video` section and Settings row; the Cookies entry in `src/features/pages/legal/cookies.ts` and `src/lib/words/legal/` (dates not moved); the `localStorage` allowlist in `consent-routes.test.ts`; stories; the budget numbers | A | feed and settings / the game page's ladders | unit tests of `pickSize` with each choice; `privacy-cookies.test.ts`, `consent-routes.test.ts` and `signed.test.ts` green on B's own PR; journeys on the feed and on a game page; budget journeys before and after |
| **C** | The rule's writes and its own reads: `setLimit`, `limitsOf`, `relationTo`, `apartOf`, `notApart`, `apartSql`; the `person-limit` kind and `person_limit` undo in `actions`; `PUT /api/people/[handle]/[kind=limit]`; `GET /api/people/limits`; block removing follows and sends; `actions` taken off `NOT_YET` | A | writes / reads | route tests of the whole contract with replay; `.pg.ts` for two tabs at once, the 1,000 cap, block's deletes, undo |
| **D** | The rule on every read that exists on `main`: `actions` (follow, friend faces), `sends` (friends, Your turn, send, talk send), `feed` (Fresh, Followed, Search's games and makers), `reviews`, `talks` (with restrict, 2.3), `gethelp`, `inbox` (list and count); `apart.pg.ts` with those cases and its `PENDING` list; the new `inbox/parity.pg.ts` cases; six names off `NOT_YET` | C | feed, actions and sends / reviews, talks, gethelp and inbox | `apart.pg.ts` green with `PENDING` naming only G's, I's, J's and K's reads; the `EXPLAIN` of the feed and inbox queries printed |
| **E** | Pages for members: new accounts listed; your own unlisted page with `Put my page up`; the under-18 rule of 3.2, with `outgoing` letting an under-18 owner open their own links; `PersonTabs` with `Reposts` and `Reviews`; counts; `noindex`; the states of 3.4 | A | the visibility rule / the tabs | `profiles.pg.ts` cases per column of 3.2, checked on response bodies; journeys; stories; axe |
| **F** | The editor's `banner` and `sections` rooms; `CropBox`'s `wide` mode with its story and `crop.ts`'s 3:1 export; `BANNER_KEY` in `src/features/games/ladders.ts` and the media route serving it; the page drawing the banner and the section order; `/api/make/page/banner`; `/api/v1` twins; `ruken page banner`, `--sections`; MCP; parity rows | E | browser rooms and the media route / API, CLI and MCP | parity test; route tests, the media route's three keys among them; the photo checks reused, shown by a test with a wrong-type file; a save with every section off; journey |
| **G** | **The rule in `profiles`**: `relationTo` read in `page.ts` and `repository.ts`, with `blockedMe` turning `/@<name>`, `/out/[link]` and `GET`, `POST`, `DELETE /api/pages/[handle]/report` into the missing page's answer; `ports.ts` gaining the relation and `page-reports.ts` the check; `profiles` off `NOT_YET`. Then `PersonMenu` on the page with both questions, toasts and Undo; the `muted` and `blocked` page states; `Report this page` for members with `Mute <name> too` | D, F | the rule in `profiles` / menu and states / report | the byte-equality test of the blocked `404` against a missing page's, headers included, for the page, the link and each report call; its `apart.pg.ts` cases; journeys for each of the three and for report; stories of every state; route test that a failed mute leaves the report |
| **H** | `/settings/people` with the three tabs, mounted by the settings route; the `people` section and Settings row | G | — | journey; stories; route test of the cursor |
| **I** | What friends see: `activity.ts`, `FriendActivity`, `friendsSee` and `setFriendsSee`, `PUT /api/people/friends-see`, `/settings/friends` mounted by the settings route, the row; its `apart.pg.ts` cases | D, E, G | reads / switches | `.pg.ts` per rule of 4.2 with a fake clock; journeys; stories |
| **J** | Followers and following: `GET /api/pages/[handle]/follows`, `FollowsCard`, the counts opening it, the PersonRow 360 follow-up; its `apart.pg.ts` cases | D, E, G | — | route tests; `.pg.ts` for who is left out; journey; stories |
| **K** | Search finds members: the query, the `members` dep, the group in `SearchPage.svelte`, the signed-out line, the limit; its `apart.pg.ts` cases | D, E, G, and after I and J on `apart.pg.ts` | — | unit tests of ranking and the whole-address rule; `.pg.ts`; journey; budget bytes |
| **M** | Close: the Privacy lines, with `PRIVACY_CHANGED`, `COOKIES_CHANGED` and `OWNER_READ` left as they are and the owed date bump written into the Gate 6 hand-back; `tests/features/pages/signed.test.ts` untouched and green; `NOT_YET` and `PENDING` asserted empty and removed; the last seed pass; `features.md` complete; `plan.md` ticks for lines 147–152 and the queue row, the topic rows of section 4, and the follow-ups this slice closed; the map page `map/profile.md` brought in line with what was built; a last run of the whole matrix | all | — | section 13 in full |

There is no Unit L, so no unit shares a letter with the close of Slice 5b in a PR title.

### File ownership (one owner at a time)

A file in this table is changed by one open PR at a time. The table says which units may change it, in order. A unit changes no file of this table that its row does not give it; one that finds it needs to hands the change to the unit that holds the file, or takes it in its own turn and says so first in the review.

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice7-migrations.pg.ts` | A |
| `scripts/seed-preview.ts`, `tests/scripts/seed.pg.ts`, `seed.test.ts` | A, M |
| `tests/architecture.test.ts` | A; C, D, G (each shrinks `NOT_YET`); M (removes it); B and K only if a walk needs a reasoned line |
| `tests/features/people/apart.pg.ts` | D, G, I, J, K, M |
| `src/features/people/repository.ts`, `people.ts` | A, C, I |
| `src/features/people/*.svelte` | G, H, I |
| `src/features/actions/` | C, D |
| `src/features/sends/`, `reviews/`, `talks/`, `gethelp/`, `inbox/` | D |
| `src/features/feed/repository.ts`, `service.ts`, `search.ts` | D, K |
| `src/lib/files/video-quality.ts`, `pick-size.ts` (moved from `feed`), the feed's players, `src/features/games/repository.ts`, `src/features/games/GameTop.svelte`, `tests/features/shell/consent-routes.test.ts` | B |
| `src/features/profiles/page.ts`, `repository.ts`, `ports.ts` | E, F, G, I, J |
| `src/features/profiles/page-reports.ts`, `src/routes/api/pages/[handle]/report/`, `src/routes/out/[link]/` | G |
| `src/features/profiles/MakerPageScreen.svelte` | E, F, G, I, J |
| `src/features/profiles/editor.ts`, `crop.ts`, the editor's rooms, `src/routes/make/page/`, `src/lib/ui/CropBox.svelte`, `src/features/games/ladders.ts`, `src/routes/media/[...key]/+server.ts` | F |
| `src/features/accounts/settings.ts` (`sections`), `SettingsScreen.svelte`, `src/routes/settings/` | B, H, I |
| `src/features/accounts/repository.ts` | A (purge), E (listed on create) |
| `src/features/accounts/deletion.ts` | A |
| `src/lib/words/people/` | A; later units change a word only with the review saying so |
| `src/lib/words/en.ts`, `shape.ts` | K |
| `packages/ruken/` | F |
| `docs/superpowers/features.md` | each unit, under its own sub-heading |
| `src/features/pages/legal/`, `src/lib/words/legal/` | B, M |
| `src/features/pages/changed.ts`, `src/features/pages/legal/signed.ts` | nobody in this slice |
| `plan.md`, `map/profile.md` | M |

`settings.ts`, `SettingsScreen.svelte` and the two settings route files are what three lanes touch (a section name, a row and a mounted card each). Its order is B, then H, then I; a unit whose turn has not come adds its section in its own PR after rebasing on the one before.

### Review focus

**Neon (code), every unit:** the command contract on each new handler, in order; limits before the transaction; receipt and effect in one transaction; `private, no-store`; no Prisma outside `repository.ts`; layer direction; no word outside a words module; no response field that could name a limit; tests that fail for the right reason.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A | every statement in both migrations is a create on its own table behind `lock_timeout`; each rollback refuses with rows and has no `CASCADE`; purge order against `RESTRICT`; all three tables in `TABLES` with a seeded row and their `keys`; each new architecture rule failing under its mutation | — |
| B | `Auto` is byte-for-byte today's behaviour on the feed; the game page without script still plays the server's address; nothing is sent; no import from `feed` in `games`; the legal dates untouched; the bytes before and after; storage turned off | the card against `#player.mine.svid` at four layouts; the ticked choice |
| C | the row lock and the cap under two tabs; block's deletes in the same transaction; the uniform `404`; the undo not restoring follows; turning a limit off for a page that is down | — |
| D | every read that exists has a case and `PENDING` names only the rest; restrict's three shapes of "to A"; the count and the list of the inbox still one body; no query grew a scan it cannot hold | — |
| E | 3.2 column by column on response bodies, not on the DOM; `adultOn` null as under 18; the visit count not rising for the owner or for a refused view; `noindex` | the member's page against `#player` at four layouts; the friends-only state reading as complete, not broken; the unlisted-owner Tile |
| F | the media route answering only the exact banner key shape; the banner through the photo's checks; the key the server made; the old object deleted after the swap; the parity rows covering every new action | the banner with the face over it; the crop; the sections room |
| G | the blocked `404` equal to the missing one, headers included, on the page, the link and the report calls; `blockedMe` in no response; the same key on `Try again`; the page advancing only on the answer; the report then the mute, never the mute alone; focus after each card | the menu and both questions against `#player.pmenu`; the toasts; the blocked page |
| H | the cursor; a leaving person still listed and removable; under-18 rows with no picture | the three tabs against `#player.mine.speople`; long names at 360 |
| I | each clause of 4.2 separately; the clock passed in; a hidden achievement never read into a response; the flip-back | the three lines against `#player.friend`; the switches against `#sfriends` |
| J | who is left out; an under-18's lists closed to non-friends; the address-keyed limit; `following` null signed out | the lists against `#fol` and `#folg`; every list state |
| K | escaping of `%` and `_`; the whole-address rule for under-18s; no member for a signed-out visitor; the limit leaving games and makers intact | the three groups against `#search.srmem`; the signed-out line |
| M | `changed.ts` and `signed.ts` not in the diff; `NOT_YET` and `PENDING` gone; the owed date bump in the hand-back; every journey on a line; the plan ticks matching what merged | the long reads with their new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `people/rules.ts`; `pickSize` with each choice; `video-quality.ts` reads and writes with a fake storage; member ranking and the whole-address rule; cursor encode and decode; section order with repeats refused; words shapes complete | pure logic |
| Route tests | every new handler: Origin (strict on mutations; missing allowed and wrong refused on `GET`), viewer, shape, body size, key, replay, limit, status codes, `private, no-store`, and that no body names a limit | the contracts of section 7 |
| Postgres (`.pg.ts`), privacy | `apart.pg.ts`; `profiles.pg.ts` for 3.2; activity per rule of 4.2; follows; members in Search; the new `inbox/parity.pg.ts` cases; the purge | who sees what |
| Postgres, concurrency | two limit writes at once on one member (the cap holds, no deadlock); a block racing a follow (never both a block and a follow); a block racing a send; a switch flipped twice at once (last write wins, one row); a banner swapped from two tabs (one object left, none orphaned) | writes under load |
| Migration and rollback | `slice7-migrations.pg.ts`, steps 1 to 8 | additive only; refuses with rows; lock timeout |
| Architecture | `tests/architecture.test.ts` with section 10's rules | layers, the rule's one home, the feed |
| Parity | `tests/packages/ruken-parity.test.ts`, `ruken-pack.test.ts`, `ruken-v1-golden.test.ts` | the page editor in the browser, CLI and MCP; V1's words unchanged |
| Consent and site | `consent-routes` test (with its storage allowlist), `tests/routes/privacy-cookies.test.ts`, `tests/features/pages/signed.test.ts` (unchanged), `tests/journeys/legal.pw.ts`, the no-raw-words and layout-words tests, `robots.txt` and `sitemap.xml` (no member page) | the frame |
| Stories (Storybook) | each new component in each `data-state`, on the four layouts, Chromium and WebKit | the look, for Opus |
| Journeys (Playwright) | the titles below, on 360x640, 820x1180, 844x390 and 1440x900, in Chromium and macOS WebKit, no retry; the page also at 1024x640, 1080x660, 1133x590 and 1024x520 | the whole path |
| Accessibility | axe on every new page, card and state, on all four layouts in both engines; a keys-only and a gamepad-only pass of block, the People list, the switches and Video quality | WCAG 2.2 AA |
| Budget | `tests/journeys/site/feed-budget.pw.ts` and `frame.pw.ts`, numbers printed by B, K and M | `/feed` under 153,600 B |

### Journeys for `docs/superpowers/features.md`

Under `## People (slice 7)`:

- a member's page: `tests/journeys/people/page.pw.ts` › `a member's page shows their reposts and reviews`
- your own page before it is up: `tests/journeys/people/page.pw.ts` › `only you see your page until you put it up`
- under 18: `tests/journeys/people/page-teen.pw.ts` › `a stranger sees only the name of an under-18 member`, `a friend sees more`
- page states: `tests/journeys/people/page-states.pw.ts` › `a page that didn't load offers Try again`, `a page that is gone says so`
- banner and sections: `tests/journeys/people/editor.pw.ts` › `a member adds a banner`, `a member arranges and hides sections`
- mute: `tests/journeys/people/mute.pw.ts` › `muting hides their posts and can be undone`
- restrict: `tests/journeys/people/restrict.pw.ts` › `a restricted reply shows only to its writer`
- block: `tests/journeys/people/block.pw.ts` › `blocking hides each from the other`, `a blocked visitor finds nothing there`
- People: `tests/journeys/people/people-list.pw.ts` › `the People list undoes each kind`, `an empty list says so`, `a failed list offers Try again`
- report a person: `tests/journeys/people/report.pw.ts` › `a member reports a page and mutes them too`
- what friends see: `tests/journeys/people/activity.pw.ts` › `a friend sees what you are playing`, `a switch hides it`
- lists: `tests/journeys/people/follows.pw.ts` › `anyone opens followers and following`, `the list searches and shows more`
- search: `tests/journeys/search.pw.ts` › `search finds members for a signed-in member`, `an under-18 is found only by their address`
- video quality: `tests/journeys/people/video-quality.pw.ts` › `Save data plays the small size`, `the choice is kept on this device`
- keys and pad: `tests/journeys/people/people-keys.pw.ts` › `block works with keys alone`, `block works with a gamepad`

Each unit adds the lines for the journeys it writes; the feature-map test fails on a line with no test.

## 14. Plan coverage

### 14.1 The roadmap's lines

| Line in `plan.md` (146–152) | Where |
|---|---|
| A player's own page like a maker's (photo, banner, links, sections they arrange) | sections 3.1 to 3.5; Units E, F |
| under-18 pages friends only | section 3.2, invariant 1, decision 1; Unit E |
| What friends are playing, played and earned, each switchable | section 4; Unit I |
| Block, mute and restrict, and the People list | sections 2 and 5; Units C, D, G, H |
| Report on every person and page (reports on people are section 5 data) | section 5.3; Unit G. The data is `PageReport`, which `main` already has; no new table |
| Settings: People, Video quality (V1 video quality spec) | sections 5.2 and 8.2; Units H, B |
| Search finds members too | section 8.1; Unit K |
| Block, mute, restrict and Report from a member's page | section 5.1; Unit G |

Also closed here: Slice 5b's section 3.4 (a follower row becomes a link with no change there, once member pages answer) and its 14.2 promise of a block rule in `parity.pg.ts`; the follow-up "PersonRow 'following' cuts the name short at 360".

### 14.2 Scope rulings: rows tagged slice 7 elsewhere in `plan.md`, and what the mockup draws

| Drawn or planned | Ruling |
|---|---|
| Verified ticks: the table (section 5), the three studio forms (section 3a), `verify`, `verify ask maker`, `verify ask business` (section 5a) | **Out, deferred** (decision 2, Gate 3). `VerifiedTick.svelte` and `VerifiedInfoCard.svelte` stay in the library, drawn on no page |
| Followers and following lists (topic 8, slice 7) | In: section 6, Unit J |
| Settings: notifications, "each off until turned on" (topic 5) | The in-app choices shipped in Slice 5b (`/inbox/alerts`). `Texts we send` → Slice 11 |
| Membership in Settings | Out → Slice 9 |
| Automatic checks of pictures, banners and links; `held`, `We couldn't use your new picture` | Out → Slice 8 (plan line 159), Gate 3 |
| The banner video; the Spotify song, its picker and its part picker | Out (decision 3) |
| The top layout picker, `Open to work`, `Contact`, `Work`, page numbers | Out: makers' parts of the shared page, not in lines 146–152. Proposed for the unit that next works on makers' pages |
| `Show my page as` and the Member, Maker, Creator switch | Out until a third kind exists (Slice 10a). A maker's page shows games and the member's tabs together |
| Studios as team pages with `People` | Out → the team slice |
| Creators' `Fan clips` and `Streams`; the on-air badge; mute of a creator | Out → Slice 10a. The mute rule already has a place for their clips |
| `Share this page` with the QR code | Out: not in lines 146–152; `ShareCard` and `QRBox` exist, and it is a small unit when asked for |
| Saved, Liked, Game library, What you own on the page itself | Unchanged: they stay at `/me` where Slices 3 and 5 built them. Moving them onto `/@<name>` is the page merge the owner drew (2026-12-06 18:14 UTC) and is proposed as its own unit after this slice (decision 14) |
| Leaderboards respecting blocks | Out: after public launch (`plan.md` section 6) |
| Outcomes for page reports in the reporter's inbox | Out until a staff decision for page reports exists (Slice 8) |
| A maker reporting a member | Out → Slice 8, as Slice 5b ruled |

## 15. Recommended defaults and open owner decisions

Under the overnight directive of 2026-12-21 and the rule of 2026-12-17 05:42 UTC, each recommended default below is taken; none waits for a yes, and all are reversible in code. The things **not** covered by "go with recs" are set apart first.

### Items that need the owner, by gate

| Gate | Item | What happens meanwhile |
|---|---|---|
| **Gate 1** (dependency) | None | — |
| **Gate 2** (workflows, Cloudflare account) | None | — |
| **Gate 3** (vendor, secret, spend) | **Verified ticks**: Didit company registry (about $2–3) and proof of address (about $0.20) per studio that asks, a Didit ID check per maker. **Picture and banner checks**: an image-check service. **Link checks**: an unsafe-sites key. **The song**: a Spotify developer app and secret | None is built or called. Each is one owner card when its slice comes up |
| **Gate 6** (the owner's words) | The new Cookies line (Unit B) and Privacy lines (Unit M) ship with `PRIVACY_CHANGED`, `COOKIES_CHANGED` and `OWNER_READ` unmoved | The owner reads them before Slice 12; then one PR bumps the two dates and sets `OWNER_READ` |
| **Gate 4** (production data) | **(a)** The two migrations run on the live database under the automatic deploy; **confirmed by the coordinator** as covered by the 2026-12-18 rule and the overnight directive. **(b)** Switching existing members' pages on (decision 5) is a write to real rows and is not done. **(c)** Running a rollback file once its tables hold rows is a production delete | (a) proceeds; (b) each member puts their own page up; (c) Worker rollback, or fix forward |

### Decisions taken at their recommended default

1. **Under-18 pages are friends only, with no way to open them wider.** Sources disagree: roadmap line 147 says "under-18 pages friends only"; the topic-5 row of the same file says that rule "is overruled: teens show in follower lists like everyone", citing the owner's card of 2026-12-06 19:00 UTC, whose words are about follower lists only; 15:18 UTC the same day says a teen "joins Ruken exactly like everyone else"; V1 allowed the member to change it. Recommended: the roadmap line holds for the page, the card holds for lists and for the address working, and there is no switch. It is the reading that cannot expose a child by a default, it matches what `main` already hides, and loosening it later is a small change while tightening later would not un-show anything. **This is the owner's to overturn**, in either direction.
2. **Verified ticks are deferred whole.** Nothing is buildable to a useful end at $0: the studio check costs money per ask; a person must look at every ask and the staff portal is Slice 8; the drawn bar is three months on Ruken and 5,000 players, which no account can meet for months. Building the forms and the table now would ship a button nobody can pass. Recommended: one unit after Slice 8, with its Didit card asked then. The one piece that is $0, `ruken verify` printing "what's still needed", is left out too: the parity test requires every row to be `built`, and a list that can only say "not yet" for a quarter of a year is not worth a command.
3. **The banner is a picture; no video and no song yet.** A video banner runs the encoder container and wants the same automatic check a picture does; the song needs Spotify's yes and a secret. Recommended: picture now, the other two with Slice 8's checks.
4. **An under-18 is found in Search only by their whole address, by signed-in members.** The owner's card keeps teens in lists; V1 named "a stranger can find an under-18's page" as a failure. This keeps both: you can add a friend who told you their address, and nobody can browse children by name.
5. **New accounts get a page that is up; existing accounts are not changed.** Nothing in the data tells a member who took their page down from one who never put it up, so a backfill could re-publish a page someone took down. Recommended: no backfill, ever, without the owner's word; existing members see `Put my page up` on their own page. If the owner wants everyone switched on, it is one reviewed statement run by hand under Gate 4.
6. **Restrict means both things:** the mockup's reply rule, and V1's "they can't see your activity". Recommended, because both are the owner's words and neither contradicts the other.
7. **The three friends switches start on.** V1's words. They only ever show to friends, and an under-18's friends are people they chose to follow back.
8. **Members in Search are for signed-in members.** Recommended: it removes scraping by visitors and the need for an address-keyed limit on Search. Gate 5: the signed-out line is not drawn.
9. **Video quality has three choices, kept on the device.** The V2 mockup (three) is newer than V1's spec (five) and wins. `Save data` is V1's Low for size, and loads no clip ahead where V1's Low loaded one, because that is what the data saver already does on `main`; `Best` is V1's High; Medium has no V2 name; Lossless cannot exist, since V2 keeps no original beside the five-size MP4 ladder. It is stored without waiting for the cookie choice because it is a setting the person asked for, like the language; if the owner would rather it wait, it becomes memory-only until the choice is made, with no other change.
10. **A muted person's sends are hidden too.** The mockup's line names reposts and reviews; the rule taken is "mute hides what they do from you", one rule to explain and to test. The other reading would leave a muted friend's games arriving in `Your turn`.
11. **Block also removes the follows and sends between the two, and Unblock does not restore them.** Recommended: it is what "stops following" draws, and restoring would re-friend people without either asking.
12. **No index is added to another slice's table.** Members in Search and the lists read `MakerPage` and `MakerFollow` with the indexes they have. If Unit K's or J's `EXPLAIN` shows a scan that will not hold at launch size, the unit stops and reports, and the fix (a `CREATE INDEX CONCURRENTLY` in its own migration, still additive) is asked for then.
13. **Members' pages are `noindex` and out of the sitemap; makers' pages keep today's.** Recommended: a member did not ask to be found by a search engine.
14. **`MakerPage`, `MakerFollow` and `MakerPageScreen.svelte` keep their names, and `/me` stays.** Renaming a live table is not additive; renaming the component and folding `/me` into `/@<name>` is a large move with no behaviour in it. Recommended: a later unit, after the slice.
15. **Report lives on the page, not in every row.** Every person shown anywhere links to their page. A flag in each list row would crowd the lists the mockup draws.
16. **Proposed words** (Gate 6), each the nearest to a drawn line: `Only friends can see more.`; `Only you can see your page` and `Put my page up`; `Sign in to find people.`; `<name> is muted too.`; the Settings rows `What friends see`, `People`, `Video quality` as drawn. Privacy, added to the part on what Ruken keeps, in Unit M:
    - `Your page. Your name and member address can be seen by anyone. If you are under 18, only friends see the rest, and nobody sees your picture or links.`
    - `People you block, mute or restrict. We keep these so we can hide what you asked us to hide. We never tell the other person. Blocking hides your page from their account; a page of someone 18 or over can still be opened by a visitor who is not signed in.`
    - `What friends see. Friends can see what you are playing, what you played this week and what you earned, unless you turn each off in Settings.`
    - Cookies (Unit B): `Video quality. We keep your choice on this device so clips play the way you picked.`

    These lines go live with the pages' dates unmoved (Governance, Gate 6). The date bump in `src/features/pages/changed.ts` and the new `OWNER_READ` are one PR the owner approves after reading them, **before Slice 12**.
17. **Limits** are the starting values of section 2.6 and the 1,000-per-kind cap, each one constant in its repository.
18. **A maker's Studio rooms and staff screens are not filtered by the rule.** A maker must be able to look after every review and talk on their own game, and staff must see everything. A member who blocks a maker stops seeing the maker's answers; the maker can still see the member's review in Studio.
