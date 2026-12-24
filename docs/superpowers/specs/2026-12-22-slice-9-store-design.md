# Slice 9: Store — design and plan

Roadmap "Slice 9: Store" in `docs/superpowers/plan.md` at `main` `666abd0` (lines 163–170; queue row line 235, lane 3, waits on "slice 8 merged; Store mockups approved"): the store on the game page, the buy card, Extras while playing, making an extra, achievements a game reports, the Ruken hooks, cancel and join again, and refunds for membership only. It also takes what Slice 8's section 14.2 handed on: the `buying` switch, one game's store turned off, and the store and membership parts of the staff account page.

The slice has five parts. **The store**: extras and season passes on a game's page, bought once and kept. **The kit**: one script line that lets a game report an achievement, a stat or an event, and ask Ruken to open the buy card. **Making**: a maker adds an extra or an achievement on a short form, and a person at Ruken plays it before anyone sees it. **What a person has**: the extras they own, and their membership in Settings. **Ruken's side**: the checks, the buying switch, and one game's store off.

**No money moves anywhere in this slice.** Payments are a fake adapter in local, CI and previews, and `off` in production. In production a maker can make extras and have them checked. Players see no store, no price and no Buy button until the owner opens paid launch.

Picture of record: `docs/mockups/player/game.html` (`#store`, `#store.buy`), `play.html` (`#extras`, `#xbuy`, `#xgame`, `#xgot`, `#ach`), `profile.html` (`.smem`, `.owned`), `studio.html` (`#r-store`, `#x-kind` to `#x-one`, `#r-ach`, `#a-new`, `#kit`) and `staff.html` (`#game1`, `#switches`). References, as `AGENTS.md` asks: the store and Extras follow Xbox Game Pass's add-on list; the buy card follows the app's own Card; the Store room follows the Studio rooms already on `main`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. The mockup's words win over any slip here. Where sources disagree or are silent, section 15 says which reading was taken; each is the owner's to overturn.

## Outcome

- **The store.** A game's page has a store tile, and `/g/<game>/store` lists its season pass and extras with prices. What a person owns says `You have this`.
- **Buying.** One card: how you pay, the total, Pay. One payment and one purchase for each person and extra, whatever is pressed twice, retried, open in two tabs or priced again in between. The price is worked out on the server. In production the store is hidden, and a game's ask for the card does nothing.
- **While playing.** `Extras` on the paused card opens the game's list; a game can also ask Ruken to open the buy card. Back in the game, the extra is unlocked.
- **The kit.** `https://ruken.io/kit.js` is one script line. A game reports achievements, stats and events that its maker listed, and learns one thing back: which of its own extras this player owns.
- **Achievements.** Earned ones show in a small note, with `New` until 50 people have played. A retired one stays with those who earned it.
- **Making.** An extra in five questions and an achievement in three, in the Studio, the terminal and MCP. A person at Ruken plays it before it goes out. The price list shows `You get about` beside each price.
- **What you own** lists every extra and pass, also for a game that left Ruken.
- **Membership in Settings**: what you have, cancel, keep it, join again, and the refund of a membership payment. Extras are never refunded and never lost.
- **Ruken's switches**: buying off everywhere, and one game's store off.

Not here: real payments (Gate 3); splits, the ledger, statements and payouts (Slice 10); bundles, sales and prices for other countries (section 14.2); restore purchases and app-store prices (Slice 11); gifts and leaderboards (after public launch).

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **`2026-12-21T02:17:42Z`** (`owner-rules.md` line 397): "go with recs until I wake up tomorrow Slice 12 — Public launch is our next stopping point". "Keep database migrations additive and rehearse them first. Spend $0. Make no live vendor account, fee, secret or irreversible changes."
- **Beta membership** (`owner-rules.md` line 385): membership costs $0 and is joined on `/join`; Coinflow is kept for paid launch; "Nobody is charged unless they add a payment method".
- **2026-12-17 05:42 UTC**: with no answer, the recommended choice is taken; approvals for production data writes and deletes, production secrets, external spend and irreversible actions still apply.
- **2026-12-05 08:42 and 08:55 UTC** (`owner-rules.md` lines 72 and 73): a subscription is a season pass bought once that never renews; no refunds for extras or passes.
- **2026-12-04 21:53 and 2026-12-12 14:01 UTC** (`owner-rules.md` lines 5 and 372): "we work in order this time strictly"; parallel builders take "independent items of the same slice only, never items of another slice". **So Slice 9 starts when Slice 8 has merged.**
- `plan.md` line 688, still open: "Slice 9: whether extras take real money before public launch (membership stays $0)." **Recommended: no.** This spec is built so that the answer costs nothing (decision 1).

**`ruken.io` is live**, so Slice 8's six rules for the live database hold here unchanged: every migration strictly additive; expand, then use; no constraint or index added to a table that already exists; each migration one transaction with `SET LOCAL lock_timeout = '5s'`; each rollback file refuses while a table it drops holds a row; spend is $0.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to P: everything in this spec, with payments behind a port and its `off` or `fake` adapter | Starts when Slice 8 has merged (section 12), then proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **None is needed.** `kit.js` is one hand-written file; prices, dates and codes use `Intl` and the Temporal polyfill already in the app | A unit that finds it needs a package stops and asks |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, cron or secret. `static/kit.js` is served by the assets directory the app already deploys | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** a Coinflow account and its live keys, the hosted card form, saved cards, wallets, opening `/webhooks/coinflow`, any price charged to anyone, and any real refund. `CoinflowAdapter.createCheckout` keeps throwing. **Also not done:** showing extras and prices to players before anyone can buy | One owner card, "paid launch", listed in section 15. The way to build without it is the `fake` adapter |
| **Gate 4: production data** | Three create-only migrations reach the live database by the existing deploy. No backfill, no change to an existing table | Covered by the automatic deploy rule and the overnight directive, for those three files as specified here. A rollback file run against tables that hold rows is a production delete and needs the owner's word |
| **Gate 5: screens no approved mockup draws** | The staff case for an extra or achievement; the buy card's `unsure` and `askHelp` states and its test line; the guide lines on the kit page, and adding a stat or event there; stats and events in Numbers; the Store room's line while players can't see the store; a free member's cancel question | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy lines; the words marked "proposed" in decision 27; any change to the maker agreement or Terms for selling. **The legal dates do not move in this slice**: `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED` and `OWNER_READ` stay as they are and `tests/features/pages/signed.test.ts` stays green | Owed to the owner with the owner's one legal version, which holds Slice 7's and 8's lines too. Until then production keeps no achievement, stat or event (section 4.3) |
| **Unchanged** | V1's 31 migrations and every `FROM_V1` file byte-equal; no column on, and no index put on, a table an earlier migration made; `/feed`'s first load under 128,000 B; every field and word an existing `/api/v1` call answers today; the `PRIVATE` contract; `/webhooks/coinflow` answers `404`; `NoticeKind`, `GamePart` and `PlayBasis` keep their values | Tested (sections 9 and 10) |

This spec PR changes one file. It does not edit `plan.md`, `owner-rules.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-22 UTC, read only)

**Checked again when Unit A was built, at `main` `45a7903` (Slice 8 merged).** Where a line below says otherwise, these hold:

- Slice 8's names are all on `main`: `AccountPage.svelte`, `refundsOf` (in `membership.ts`), `fake-refunds.ts`, `switches()` (in `src/features/staff/store/switches.ts`), `/staff/set-up` and `StaffAsk`. The staff's refund is in `src/features/staff/store/refunds.ts`, with its rule in `src/features/staff/refunds.ts`.
- Slice 8 added three more migrations, `slice8_child_safety`, `slice8_was_up` and `slice8_wrong_lock_clears`, so Slice 9's come after those.
- `finishDeletion()` already locks the `User` row `FOR NO KEY UPDATE` right after it claims the request. Unit J only adds the store's rows.
- The staff's refund called the provider inside the database transaction, and so did a yes to an ask. Section 7.3 says how Unit I2 took both out.
- Ruken's own games are always free, open with no sign-in, and take nothing from the makers' pool (owner, 2026-12-22). **Opening with no sign-in is still to be built**: `mayPlay()` answers `sign-in` to everyone who isn't signed in (`src/features/play/may-play.ts:55`). Unit N1 of `2026-12-22-public-pages-design.md` (section 5) must build it before the first of those games is out; no unit of this slice does. Ruken's own games sell nothing.
- `plan.md` and `owner-rules.md` have grown, so the line numbers here are those of `666abd0`.

**This repository at `main` `666abd0`.** `main` has since moved to `35a63e8`, which adds Slice 8's staff powers (`t3/slice8-c1-powers`) and changes nothing else named here.

- **Slice 8.** Its Units A and B are on `main` (the four migrations, `record`, the staff barrels, the door), and so is the powers half of C: `staffLoad` and `staffPress` in `src/features/staff/rooms/shell.ts`, and `jobs.ts`. `t3/slice8-c2-shell`, `d1-writes`, `g1-lookup`, `g2-account`, `h1-checks` and `h2-queue` are pushed and not merged. No branch is up yet for E, F, I, J, K, L or M. Where this spec names something from those branches it says so.
- **`src/features/membership/ports.ts`** has `Refunds { name: "off" | "fake" | "coinflow"; payments(userId); refund(paymentId, key) }`. Unit L of Slice 8 writes `fake-refunds.ts`, `refundsOf(root)` and the rule in `src/features/staff/refunds.ts`: a refund goes through alone when it is one payment and the member has no `refund.done` line in the record in the last 12 months.
- **`src/features/membership/payment.ts`** has `PaymentProvider`, with `amountCents: 0` and `plan: "monthly"` in its type, so it cannot price an extra. `fakeCardToken` turns a card number ending `0002` into `fake-declined`; `fake-coinflow.ts` takes crypto only with the token `approved`. `coinflow.ts` throws on `createCheckout`. `src/routes/webhooks/coinflow` answers `404` always.
- **`src/features/membership/repository.ts`** `complete()` locks the payer's `User` row `FOR UPDATE`, finds a completed intent again by `providerSessionId`, and joins again **only when the state is `ended`**. So a paid membership past its last day can never be joined again, whether its row still says `canceling`, `active` or `past_due`: `premiumAccess` is false and `complete()` returns nothing. `tests/features/membership/membership.pg.ts` holds the `past_due` case to that refusal. Nothing writes a paid state yet; Unit I1 changed this, and its test, before anything did.
- **`src/features/membership/access.ts`** `premiumAccess`: a beta member is a member only while `active`; a paid one while `active` or `canceling` and before `currentPeriodEnd`.
- **`WebhookInbox`** has a unique `deliveryId` and a CHECK allowing `stripe`, `coinflow` and `fake`. `MembershipPayment` needs Stripe ids (`NOT NULL`), so it cannot hold a payment from any other provider.
- **`src/features/play/`**: `mayPlay()` is the one rule for who may play; it refuses with `missing`, `not-out`, `sign-in`, `age-check` or `join`. `startPlay()` hands the page a session id and a token, and only the token's hash is kept. `recordBeat()` compares it in constant time and ends a session after `PLAY_SESSION_LIFE_MS`. `PlayRepository.session(id)` returns only the hash and the start.
- **`src/features/play/bridge.ts`** `gameBridge()` accepts one message, `ruken:ready`, from the frame's exact origin and window, and sends `ruken:pause`, `ruken:resume`, `ruken:restart` and `ruken:mute`. `tests/features/play/bridge.test.ts` line 14 and `tests/journeys/play-edges.pw.ts` line 41 use `ruken:achievement` as a message that must be ignored; both change in Unit C.
- **Sound and Restart.** `PlayCard.svelte` line 92 draws the Sound button whenever `ready` is true, and `onready()` in `PlayScreen.svelte` sets that on any `ruken:ready`. `restart()` loads the frame again for every game, then sends `ruken:restart`, so Restart works without the game's help and Sound does not.
- **The file check** (`src/features/gamefiles/scan.ts`) flags every `http` or `ws` address whose host the maker didn't list. Run on `<script src="https://ruken.io/kit.js"></script>` with "plays offline" answered, it gives `unlisted_host` and `offline_mismatch`.
- **The sample game** is one file. `previewFile()` in `src/features/gamefiles/fake-github.ts` packs `tests/support/sample-game/index.html` for the seed, the local gate and the tests, and `tests/features/play/local-gate.ts` line 44 compares what is served with the file on disk.
- **`src/features/play/gate.ts`** serves every game file with `frame-ancestors` naming only Ruken's own origin, so the only page that can hold a game is Ruken's. It sets no `script-src`, so a game may load `kit.js`.
- **`src/routes/play/[slug]/+page.svelte`** hands the reviews to the paused card through `setContext("play-reviews", …)`; `PlayCard.svelte` reads it. `play` imports no feature above it.
- **Achievements.** `GameAchievement` (unique on game and code, with `hidden` and `retired`) and `PlayerAchievement` (unique on achievement and person) are on `main`; `gamePage()` in `src/features/games/repository.ts` reads them where `retired` is false, and `achievement()` in `page.ts` gives `null` for the percent below 50 players. That player total counts everyone with a `PlaySession`, so the maker's own, staff's and playtesters' plays are in it; only the week's count leaves them out. Nothing writes `PlayerAchievement` but the seed. `src/features/profiles/repository.ts` line 115 already shows a person's friends one achievement earned this week, never a secret or retired one, so the first real one appears there with no new code.
- **`src/lib/ui/BuyCard.svelte`** and **`src/lib/machines/payment.ts`** exist, and only stories use the card today. Compared with the mockup the card lacks `This can't be refunded` when paying by card, the line `Moss Runner opened this.`, and what the extra is. The machine's `offline` state has no way out, while the mockup draws `Try again`. `tests/lib/machines/arrows.test.ts` holds the machine to its drawing in `map/components.md` section 9, so the two change together.
- **`src/lib/ui/PriceList.svelte`** takes `prices {price, youGet}`. The mockup's twelve prices and take-homes all equal `Math.round(cents × 0.68) − 21`, checked by script: 0 of 12 differ.
- **The purge** (`finishDeletion()` in `src/features/accounts/repository.ts`) keeps the `User` row as a tombstone and never deletes a `Game` row: live games go to `ruken-custodian`, the rest become `taken_off` or `thrown_away`. `accountFiles()` deletes a removed game's whole picture folder. It already deletes `PlayerAchievement`.
- **`pictureAccess()`** in `src/features/games/repository.ts` answers for `pictures/<publicId>/…` keys of games, pictures and posts only; the media route is `src/routes/media/[...key]/+server.ts`.
- **`src/features/you/OwnedScreen.svelte`** always shows its empty state; `/me/owned` loads nothing. **Settings** has no Membership row; `src/routes/settings/[section]/` already hands `people`, `friends` and `video` to other features' screens.
- **`tests/packages/ruken-parity.test.ts`** fails when any handler under `src/routes/make` or `src/routes/api/make` has no parity row, and wants every row `built`. So a maker's command ships before or with its screen, never after.
- **`readConsent()`** in `src/features/shell/consent.ts` reads the person's yes to "Shows what people like" from the `rk_consent` cookie; the server can read it too.

**Page sizes on `main`**, from `pnpm build:app` at `666abd0`: the gzip size of every script in the static import graph of the start and app entries, the route's layouts and its page.

| Page | First-load script |
|---|---|
| `/feed` | 152,796 B, 804 B under its 153,600 B limit then. By Unit C it was about 126,700 B, and its limit 128,000 B |
| `/g/[slug]` | 214,765 B |
| `/play/[slug]` | 183,331 B |
| `/me/owned` | 146,159 B |
| `/settings/[section]` | 198,052 B |

Only `/feed`, the landing page and the frame have a budget test today.

**The approved mockups** draw everything in the Outcome but the Gate 5 list. Four places where they are wrong or disagree are ruled in section 15: `Most of what you pay goes to Pixel Fern` is false for a 99¢ extra (the maker gets 46¢, 46%); the kit page lists `Saves on every device`, which no roadmap line plans; bundles, sales and country prices are drawn in `studio.html` and named nowhere in `plan.md`; and the staff mockup draws no check for an extra.

**V1's makers' sales design** (approved 2026-11-14) is where these rules come from: an extra is checked like a game; the accepted version stays on sale while a change waits; at most 20 extras a game; a season is at most 365 days in Chicago time; one purchase for each member and extra; a game learns only which of its own extras the player owns. V2 dropped its refund of extras when a game leaves.

## Boundaries

- `src/features/kit/` **(new)** holds what a running game reports, and achievements. `src/features/store/` **(new)** holds extras, passes, purchases and who owns what.
- `feed`, `games`, `play`, `accounts` and `membership` import neither. Routes hand the store to the game page as a snippet and to the play screen as a context, as reviews are handed today.
- The games Worker does not change. It has no database, so it cannot know who owns what (decision 12).
- The staff screens use Slice 8's shell, `staffLoad`, `staffPress`, record and `StaffAsk`. This slice adds no job and no power.
- `src/lib/words/en.ts` and `shape.ts` gain nothing: they are in the feed's first load.

## 1. Addresses, the frame and consent

| Address | What | Unit |
|---|---|---|
| `/g/[slug]/store` | The store page. `?buy=<code>` opens the buy card on that extra. `404` while buying is `off` | D, E2 |
| `/me/owned` (on `main`, empty) | What you own | H |
| `/settings/membership` (a new section of `/settings/[section]`) | Membership | I |
| `/make/[game]/store`, `/make/[game]/store/[extra=id]`, `/make/[game]/store/new`, `/make/[game]/store/[extra=id]/[step=extrastep]` | The Store room, one extra, its five questions. `new` is the first one, whose answer makes the extra. The steps are `kind`, `name`, `says` and `price`, and the fifth question is the extra's own screen. With `?onechange` a step changes one part and goes back to the extra | K |
| `/make/[game]/achievements`, `/make/[game]/achievements/new`, `/make/[game]/achievements/[award=id]`, `…/[award=id]/[step=awardstep]` | The Achievements room, the first question about a new one, one achievement, its three questions. `404` in production while `reportsOpen` says no (section 4.3) | L |
| `/make/[game]/kit` | The Ruken kit | L |
| `/staff/store/[listing=id]` | One extra or achievement to check. Not under `/staff/games/`, where a game could be called `store` | M1 |
| `/kit.js` | The kit, a static file | C |

| Command | Body | Unit |
|---|---|---|
| `GET /api/games/[slug]/extras` | — | G |
| `POST /api/extras/[extra=id]/buy` | `{ method, token?, version }` | E1 |
| `POST /api/play/report` | `{ session, token, kind, code, value? }` | F, N |
| `DELETE /api/me/events` | `{ whose, ago }`: the page's `eventsOf`, and how many milliseconds ago the no was | N3 |
| `POST /api/membership/cancel`, `/keep`, `/refund` | `{}`, with an `Idempotency-Key` as every `command()` has. `cancel` and `keep` hold 10 presses an hour for one person, and keep no receipt: a press sent again finds what the first one left. `refund` counts with them, answers 409 when the provider says no, and finishes one that was started | I |
| `POST /api/make/[game]/extras`; `PATCH`, `DELETE /api/make/[game]/extras/[extra=id]`; `PUT …/picture`; `POST …/state` with `take-off`, `put-back`, and `send` | the fields of 6.1 | K2; its `/api/v1` twins K1, `send` there M2 |
| `POST /api/make/[game]/achievements`; `PATCH`, `DELETE …/[award=id]`; `POST …/state` with `retire`, and `send` | the fields of 6.2 | L2; its `/api/v1` twins L1, `send` there M2 |
| `POST /api/make/[game]/signals`; `DELETE …/[signal=id]` | `{ kind, code, name, lowerIsBetter? }` | N |
| `POST /api/staff/listings/[listing=id]` | `{ version, decision, reasons?, note? }`, or `{ version, do: "look" }` for an address to play at | M1 |
| `POST /api/staff/games/[slug]/store` | `{ off: true, why }` or `{ off: false, at }` | O2 |

Each `api/make` command has a twin under `/api/v1/games/[game]/`, addressed by the extra's or achievement's code. `[extra=id]`, `[award=id]`, `[signal=id]` and `[listing=id]` use the matcher on `main` (`src/params/id.ts`). `extrastep.ts` and `awardstep.ts` are new matchers. `code` is checked in `src/routes/api/v1/api.server.ts` before a key is read.

**Consent.** `src/features/shell/consent-routes.ts` gains the new `/make/[game]/…` pages in `show`. `/g/[slug]/`, `/me/`, `/settings/` and `/staff/` are covered by prefix; `/play/[slug]` stays `defer`. No new cookie. Events a game reports are kept only for a person who said yes to "Shows what people like" (section 4.4).

## 2. The store on the game page

### 2.1 What a person sees

- **The tile** (`GamePageScreen.svelte`, a new `store` snippet): `Extras from Pixel Fern`, the season pass first with its last day, then up to three extras, then `All 5 extras`. A phone held upright shows the pass and `All 5 extras` only. The tile leaves out the extras of a season that is over. **While there is nothing in it for this person, the game page has no store at all** (owner, 2026-12-23): no extra on sale, no season to say is over, and nothing they own. Someone who owns an extra still sees it here, also after it was taken out.
- **Where the tile stands, and its shape** (`game.html`, `.t-store`): right across the page, under About, Reviews, Good to know and Achievements, and above What's new and Talks. The pass is a strip with its picture beside its words, and the extras stand three across on a tablet, a phone on its side and a computer. Pictures are 2:1. The game page on `main` is two columns, each as long as its own tiles, so a tile across the middle has to end both: while a game has a store, What's new and Talks move to a row under it, and a game without one keeps its two whole columns. One thing differs from the mockup: on a phone held upright the store comes after Good to know and Achievements, not straight after Reviews. The tiles have one order in the page, which the keyboard and a screen reader follow, and on every wider screen those two stand beside About and Reviews, before the store.
- **The page** `/g/<game>/store`: the pass on top with `Pay once. It never renews, and it's yours to keep.`; `More extras` under it; each with its picture, name, what players get, price and one button. When a game has more than one pass, the one still on sale leads, or else the one that ended last, and the others are with the extras. The pass has its picture above its words, and beside them only on a phone on its side; the extras are one list. Pictures are 16:9. The last line is `Extras can't be refunded, so check before you buy.` Going straight to the page of a game with nothing in its store shows `No extras yet` / `Pixel Fern hasn't added any.`
- **One button each**: `Buy · $2.99`, or `You have this`. A pass past its last day says `This season is over. Everyone who bought it keeps every level.` and has no button; an owner still sees `You have this`.
- **Buying is off**, by Ruken's own switch or for this game: `Buying is off for a bit.`, and prices with no button. While this game's store is off, people see only what they own.
- **Failed**: `The store didn't load`, with Try again. The rest of the game page is not affected.

### 2.2 What is on sale

One function, `onSale(extra, game, now)` in `src/features/store/shop.ts`, decides it, and both the read and the purchase call it. The read also shows, after those, what the person owns, even if it was taken out, and a season that is over. On sale means the game is `live` and out, and isn't held by `ruken-custodian` (Ruken's own games, and those of a maker who left); `offAt` is null; the pass's `lastDay` has not ended in Chicago; the game has no `GameStoreOff` row. A read touches `GameExtra`, which holds only what a person at Ruken accepted. A waiting or refused version lives in `ExtraDraft` and is never read for a player.

`storeOf(slug, viewer, { payments, paused })`, whose `paused` reads Ruken's switch only for a store there is, answers `null` while the payments adapter is `off`, before any query, and for a game that isn't live, isn't out, is held by `ruken-custodian` or is hidden from this person by its age. A game with nothing in its store gets an answer with no rows, which the game page draws as no store and the store page as `No extras yet`. Otherwise it gives `step`, the answer of `buyStep()`, rows of `{ code, id, kind, name, says, picture, priceCents, version, lastDay, owned, over }` and one state for the store: `open`, `paused` (Ruken turned buying off), or `store-off` (this game's store). It uses the game page's own age rule: an 18+ game's extras reach only a grown-up, whose Buy asks for the age check first if they haven't had it, and a 13 to 15 year old never sees a 16+ game's. A block changes nothing here, as on the game page.

The game page adds one query, in the same `Promise.all` as the reviews and talks slots, and none while the adapter is `off`.

### 2.3 While buying isn't open

While the adapter is `off`, which is production until paid launch, a player finds no trace of the store (decision 2):

- The game page draws no tile, and its data holds no extra and no price.
- `/g/<game>/store` and `GET /api/games/[slug]/extras` answer `404`.
- The paused card has no `Extras` button, and a game's `ruken:buy` is ignored.
- Someone who owns an extra still has it: it is in What you own, and the game is still told.

The maker sees their extras and prices in the Studio, the terminal and the test play, and a checker sees them in the check. The Store room, each extra's screen and the store's tile on the game's home then say `Players will see your store when buying opens.` (proposed words), so `In the store` misleads nobody. They say `Your store is off while we look at reports.` when Ruken turned this game's store off. A game its maker took off Ruken can be read there and not changed, and nothing of it can be sent from anywhere, though it keeps its last version: `Your game is off Ruken, so its store is too. Put the game back first.` (proposed words). `storeClosed()` in `src/routes/make/studio.server.ts` works out which, and gives none for a game Ruken took down, whose Studio rooms are closed and whose API answers `closed: null`. A draft, a game that waits for its first check and one with a later release date get no line of their own: the package's README names them. `ruken extras`, its AI tool and `GET /api/v1/games/[game]/extras` (`closed`) say the same line above the list, and never who turned it off or why.

## 3. Buying

### 3.1 Who can buy

A person can buy an extra when `mayPlay()` would let them play its game now and it is not their own game. That one rule brings the sign-in, age, release and membership checks with it, and a free game's extras can be bought by anyone signed in. **One exception:** a playtester who isn't a member may play a members' game while they test it, and is asked to join before buying, so `buyStep()` never counts `isPlaytester`. Ruken's own games sell nothing. Once Unit N1 of the public pages lets a person play them with no sign-in, `mayPlay()` no longer says `sign-in` for them, so `buyStep()` itself answers `sign-in` for anyone who isn't signed in, whatever the game.

One function, `buyStep()` in `shop.ts`, turns that into an answer: `card`, `sign-in`, `join`, `age-check` or `none`. **It is `none` whenever the store's state is not `open`.** The tile, the store page, Extras while playing, a game's ask and the purchase itself all call it. A Buy button is drawn for every answer but `none`, and only `card` opens the buy card.

| `mayPlay` says | What Buy does |
|---|---|
| `sign-in` | The sign-in card (`SignInAskCard.svelte`), with `next=/g/<game>/store?buy=<code>` |
| `join` | `/join?next=/g/<game>/store?buy=<code>`. Back from there goes to the game's store, not to the extra, which would ask them to join again. A member with such a `next` is sent on to it by `/join` and `/join/done` |
| `age-check` | The age check on `main` (`GrownUpGate.svelte`), which comes back to `/g/<game>/store?buy=<code>&checked=1` |
| `missing`, `not-out` | No store is drawn |
| basis `own_game` | `none`: no Buy; the maker tries it in a test play (section 6.4) |

After any of them the person is back at the store with the card open on the same extra, as the mockup promises (`you go straight back to buying it`). It opens at the ways to pay, with nothing started. Someone who still has a turn to take, such as joining after signing in, takes it next. An account Ruken has paused reads as signed out (Slice 8 F), so it cannot buy.

### 3.2 The card

`BuyFlow.svelte` wires the card to the machine and to `POST /api/extras/[extra=id]/buy`, and loads on the tap. `BuyCard.svelte` gains three lines and keeps its look: what players get, `Moss Runner opened this.`, and `This can't be refunded.` beside `Coinflow keeps your card safe.`, in the row of buttons that never scrolls away. They come in as props from `src/lib/words/store/`, because the card's own words are in `en.ts`, which gains nothing. The machine gains a way out of `offline` (`retry`, `otherCard`) and two new states. So `offline` is reached from `walletWaiting` and `walletScan` too. **`unsure`** is reached from `paying`, `walletWaiting` and `walletScan`, and left by `retry` to `paying`. **`askHelp`**, for a wrong amount, is reached from the same three and ends there. `walletNo`, a dead end on `main`, gains `retry` (to `walletPick`) and `otherCard` (to `formLoading`, because someone who chose crypto has no card form open yet), and `walletScan` gains the way to `walletNo` that `walletWaiting` has. So does `paying`, for a wallet's payment that is asked about again. The drawing in `map/components.md` and `arrows.test.ts` change with it. Join uses the same machine; it only gains arrows, so nothing there changes. Everything else drawn is there: Apple Pay and Google Pay, a card, `Pay with crypto` (that wording is the owner's), the total, `Paying`, declined, wallet said no.

- One main button, `Pay $2.99`. It is dim until there is something to pay with: Apple Pay and Google Pay side by side, `Pay with crypto` and `Add a card` stand above it, and all but the last show on a phone without scrolling. A card that a game opened also has a quiet `Keep playing` there.
- Paid: `You got Frog Island`, the maker's line of what they get, `Play it now`, `Back to the store`.
- No saved cards: that needs a real provider. The mockup's `We'll keep this card for next time.` is not shown.
- While `paying`, or while a wallet's answer is on its way, the card can't be closed.
- **Back**, as the mockup draws it on the card form and the crypto card, goes to the ways to pay from `filling`, `ready`, `walletPick`, `walletWaiting` and `walletScan`. It is there only while nothing has been sent. Once a wallet's payment is on its way it is gone until the answer is in, and `paying` and `unsure` have none, so no way back leads past a payment that may have been taken.
- **An extra that changed is shown whole before it can be paid for.** After `changed` the card keeps its old words and price, busy, until the store has been read again, and then shows the new words with the new price. If that read fails or takes longer than any wait, the card says `The store didn't load. Check your Wi-Fi or data, then try again.`, with `Try again` and no way to pay. A store that didn't load while its card is open, or when the address opens one, says the same: the card stays.
- **A started payment never stands beside words it wasn't started for.** `GameExtra` keeps only today's words, and nothing keeps an older version's. So the card shows the words it already had for that version, or, after a reload, no words but `This extra changed after you started to pay. You pay the price from then.` (proposed words). Its title is the extra's name today. Showing the old words would need a column on `ExtraCheckout`, which Unit A's tables don't have.
- **Ruken asks for no card details.** Until Coinflow's own form is in, two test cards stand in its place, one that works and one that is turned down, and two buttons stand for the wallet. Only their outcome is sent.
- **Never say nothing was taken when we don't know.** The drawn line `No connection, so nothing was taken.` shows only when the device was offline before the request left, and no earlier press may have taken the money. The store tells the card of such a press as well: `pressed` is an `open` checkout of today's version whose Pay was pressed in the last minute, which may be about to start. A press takes far less than that to start its payment, so a card that was turned down or a wallet that said no longer ago leaves no doubt. If the request left and no answer came back, or the answer was a `429`, a `500` or anything else that says nothing of the money, the card is `unsure`. So is one that hears `paused` after such a press, because buying that is off looks only at what the person owns. It says: `We couldn't tell if that went through. Check again to finish it: you won't pay twice.` (proposed words). Its one button is `Check again`; no way to pay is offered beside it. The browser sends no key and has nothing to remember: the server finishes the payment it already started (section 3.4), so the retry says `You got Frog Island` if the first one landed. The total on an `unsure` card is always the amount that payment was started for.
- **Coming back shows the truth of the first payment.** The address keeps `?buy=<code>`, and the store's one query also reads the person's own `paying` checkout, its version and price. So after a reload, or once the card was left, the card opens as `You got Frog Island` or as `unsure`, never at the ways to pay. A row with such a payment keeps its Buy button, with the started price, though the extra was taken out since.

### 3.3 The payments port

```ts
// src/features/store/ports.ts (new)
export type Pay = { method: "card" | "apple_pay" | "google_pay" | "crypto"; token?: string };
export type PaidEvent = { deliveryId: string; sessionId: string; paymentId: string; cents: number };

export interface StorePayments {
  readonly name: "off" | "fake" | "coinflow";
  /** The provider's session for one checkout. The same checkout always gets the same session. */
  open(checkout: { id: string; cents: number }): Promise<{ sessionId: string }>;
  /**
   * The same key charges at most once, for as long as the checkout exists. A key asked again answers its first result or
   * `unsure`, whatever the token, and never `refused` when it may have been paid.
   * `refused` means nothing was taken and nothing will be. Anything less certain is `unsure`.
   */
  pay(sessionId: string, how: Pay, key: string): Promise<{ paid: PaidEvent } | { refused: "declined" | "wallet_no" } | { unsure: true }>;
}
```

`storePaymentsOf(root)` picks by `root.auth.production`, as `providerOf` in `membership.ts` does: `off` in production, `fake` elsewhere. `src/features/store/fake-payments.ts` follows the rules on `main`: a card ending `0002` is declined, and crypto needs `approved`. Its session id is made from the checkout's id and price, since the fake has to say what was paid, and its payment id and `deliveryId` from the **key**, so two keys are two payments, as at a real provider, and a test can see a second charge. **An adapter returns a key's first result, or `unsure`, whatever the token it is asked with, and never `refused` for a key that may have been paid.** Two tabs can ask with one key and different cards, and a `refused` there would open the checkout again and let a second key pay. So the fake keeps its answer to each key for as long as its process lasts; two processes of one preview don't share it, and no money is behind it. E1's tests also use a stand-in provider that counts what it charged. Real providers may forget a key after a while, and a checkout can stay `paying` for longer, so an adapter whose provider forgets must look the payment up before it asks again. **`coinflow` stays a name in the type.** Its adapter is the paid-launch unit's, and nothing in this slice imports `coinflow.ts` for an extra.

`off` is refused before any row is written.

### 3.4 One purchase, whatever happens

`POST /api/extras/[extra=id]/buy`:

1. **Check.** The strict Origin guard, a signed-in viewer, the shape, and the limit `api:buy:<userId>` (10 a minute). Buying `off` or `paused` ends before the limit is counted, `off` with `404`: no row of any kind is written and no provider is called. The switch is read again just before a payment starts: a press that came in while buying was on starts nothing once it is off, and hears `paused`, or `unsure` for a payment that had started.
2. **Open** (one transaction). Lock the buyer's `User` row `FOR UPDATE`, as `complete()` does. Then, in this order:
   - Already owned: answer `yours`.
   - A `paying` checkout for this person and extra: **that one is finished first**, even if the price changed, the extra left the store, its game's store was turned off or the person could no longer start a new purchase. If the request's `version` is not that checkout's, answer `unsure` with its version and price and call nobody, so the card never takes an amount it did not show.
   - Otherwise read `GameExtra` and its game again and apply `onSale` and `buyStep`. If `version` is not the one on the row, answer `changed` with the new price; nothing is charged.
   - Use the person's `open` checkout for this version, or make one with `priceCents` copied from the row. An `open` one for an older version is `closed` first. The request never carries a price.
3. **Get a session**, outside any transaction, when the checkout has none: `open()`, then save `providerSessionId` where it is still null. Two tabs get the same session for the same checkout. An error here, or no answer in time, is `unsure` too: the server can't always tell that nobody was paying, and the retry goes on with the same checkout.
4. **Start** (one transaction). Lock the `User` row, look again whether the extra is owned (a late payment of an older checkout may have settled during step 3) and answer `yours` if it is, then read the checkout again.
   - `open`: apply `onSale` and `buyStep` again and compare the version with today's, as in step 2, whether this press opened the checkout or found it `paying` and another tab's refusal reopened it since. If all still holds, move it to `paying`. If not, pay nothing and answer as step 2 would.
   - `paying`: another tab started it, so go on with it.
   - **`closed` or gone: pay nothing**, and answer `changed` with today's price, or that it isn't on sale.

   The attempt used in step 5 is the one read here, never one read earlier.
5. **Pay**, outside any transaction, with the key `<checkout id>:<attempt>`.
   - `paid`: settle.
   - `refused`: under the `User` lock, answer `yours` if the extra is owned by now, because an event settled it before this answer came. Otherwise put the row back to `open` and add one to `attempt`, only where it is still `paying` on this attempt, so two tabs count one decline once. If the buyer's account is `deleted` by then, delete the checkout instead: the purge has run and nothing else would (section 9.3).
   - `unsure`, a thrown error or no answer in time: the row stays `paying` and the card is `unsure`.
6. **Settle** (one function, `settle(event)`). Keep the event in `WebhookInbox` first, on its unique `deliveryId`. Then in one transaction: lock the inbox row, and if `processedAt` is set write nothing and answer what it left, `yours` or the kept reason; find the checkout by `providerSessionId`, never by a user id in the event; lock that buyer's `User` row `FOR NO KEY UPDATE`; **only then** look whether they own the extra, and check the amount; lock the game's row `FOR KEY SHARE` and read its maker from it; add the `ExtraPurchase`, with that maker in `makerUserId`; mark the checkout `paid` and the event processed.

**A `paying` checkout is never closed or replaced, and a `closed` or purged one is never paid.** A checkout is closed only while it is `open`, when nothing is being taken for it, and step 4 looks again under the lock before any money is asked for. Only a definite decline lets a person start again. So a second key is used only after the provider said the first one took nothing, or when the first was never sent, and no order of tabs, retries and price changes pays twice.

**Whose lock.** Steps 2 and 4 lock the `User` row only while its status is `active`, as `complete()` does, so someone who has asked to leave starts no payment. Taking a decline and settling lock it **whatever its status**: with `complete()`'s filter, a leaver's late payment would find nobody and be lost.

The database holds the promise too: `ExtraPurchase` is unique on `(userId, extraId)`, on `checkoutId` and on `providerPaymentId`, and `ExtraCheckout` allows one `open` or `paying` row for each person and extra. Its foreign keys hold a sale to its checkout's buyer, extra and price, and to its extra's game. A provider may tell of one payment in two events with two delivery ids: the second is marked done with no reason. An event whose person already owns the extra by another payment, whose payment is already in another sale, whose amount is wrong, or whose session nobody knows writes no purchase and keeps its reason in `WebhookInbox.error`, for a person to look at. Because settling takes the `User` lock before it looks, two events for one person and extra wait for each other, and the second keeps its reason instead of failing on the unique key. Every path locks the inbox row before the `User` row and never the other way round. The game's lock comes before the sale because the sale's own foreign keys would take the maker's `User` row first and the game's after it, and a purge of that maker takes them the other way round (section 9.3). The buyer's lock is `FOR NO KEY UPDATE`: it still makes two settlements for one buyer, and a purge of that buyer, take turns, but it lets another sale name them as its maker. With `FOR UPDATE`, two makers buying each other's extras at once would each hold their own row and wait for the other's. A payment that arrives for a checkout that is `open` or `closed` settles as well: the person paid, so it is theirs.

**A wrong amount has an end.** The checkout stays `paying`, so no second payment can start, and every retry gets the same answer: the card says `Something went wrong with this payment. Ask Help.` (proposed words). Sorting it out belongs to paid launch (Gate 3).

If the person never comes back to an `unsure` card, a real provider's own event settles it. That event is the webhook, which stays shut until paid launch (Gate 3).

`WebhookInbox` belongs to `membership`, so `membership/repository.ts` gains `keepPaymentEvent()` and `takePaymentEvent(tx, …)` (both new, Unit B1), and its own `receive()` calls the first. What `takePaymentEvent` hands back says whether the event is done and the reason that was kept, and its `finish(at, why?)` marks it done, so no other feature writes that table.

### 3.5 Owning is the purchase row

There is no second "owned" table. A person owns an extra when an `ExtraPurchase` row says so, and that table takes no `UPDATE`, `DELETE` or `TRUNCATE`. So ownership survives a retry, buying being switched off, a cancelled or refunded membership, an extra taken out of the store, a season's end, a game taken off or down, a block or a mute, and the maker leaving. When the buyer's own account is purged the row stays as a money fact against a tombstone nobody can sign in to, which is what Settings already says: "your saves, reviews and anything you bought are gone for good".

## 4. The Ruken kit

### 4.1 One script line

`static/kit.js` **(new)**: plain JavaScript, no build step, no dependency, no network call, no cookie and no storage. At most 2,048 B gzip.

```js
ruken.earn("coin-keeper");        // an achievement
ruken.stat("best-time", 4213);    // a whole number
ruken.event("level-3-done");      // something happened
ruken.buy("frog-island");         // ask Ruken to open the buy card
ruken.owns("frog-island");        // true or false, right now
ruken.onowned(codes => {});       // called when the list arrives and when it changes
ruken.onbuycard(open => {});      // the card opened or closed
ruken.onpause(paused => {});      // Ruken paused the game, or let it go on
ruken.onmute(muted => {});        // the player turned sound off or on
ruken.onrestart(() => {});        // the player chose Restart
```

It sends `ruken:ready` once the page is read (`DOMContentLoaded`), after the game's own script has run and before its pictures are in. **The Sound button shows only for a game that takes it.** The kit's `ruken:ready` always carries `sound`: `true` once the game has called `onmute`, `false` until then, and it is sent again if the game calls `onmute` later. A ready message without the field means what it means today: the game takes sound. Once a game has taken sound in a play, the button stays. A game that never calls `onpause` runs on behind the paused card, as a game with no kit does now, and the guide says so. Restart loads the game again whatever it uses; `onrestart` is for a game that would otherwise pick up its own save.

**If the kit doesn't load, the game still runs.** Offline or blocked, `ruken` does not exist, and a bare `ruken.earn()` would stop the game. So every guide line is written `window.ruken?.earn("coin-keeper")`, for every call above, and the script line goes before the game's own script. The sample game is written the same way.

A call before Ruken answers is kept and sent after: the first 18, so that they and the kit's own ready messages stay within 20 a second, and apart from them 20 stats. A kept stat takes the place of an earlier one with the same code, so only the latest is sent and a stat on every frame fills one place. A call whose code isn't a string, or whose stat isn't a number, does nothing. `onowned` hands the game a copy of the list, so nothing it does to it changes what `owns` says. **Ruken's answer is the first message it sends the game.** On `main` a ready message got none unless the sound was off or the game paused, so the play screen now answers every ready that carries `sound` with `ruken:mute` and the sound as it is; the kit tells the game only what changed. A game with no kit gets no new message. The staff's case frame answers too (6.3). Outside Ruken every call does nothing and `owns` is false, so a game still runs from a maker's own folder. The address never changes and its messages stay version `ruken: 1`; a new kit must keep every old call working.

It posts to `window.parent` with the target `*` and accepts only messages whose `source` is `window.parent`. That is safe because the gate's `frame-ancestors` lets only Ruken hold a game, and because a message holds only codes and numbers.

### 4.2 The bridge

`gameBridge()` gains `read(event): GameMessage | null`, in place of `ready(event)`, which only `GameFrame.svelte` called. It keeps today's checks (exact origin, exact window, `ruken: 1`) and parses each message into a closed type or drops it:

| From the game | Fields | To the game | Fields |
|---|---|---|---|
| `ruken:ready` | `sound?` | `ruken:owned` | `codes`: this game's extras this person owns |
| `ruken:achievement` | `code` | `ruken:buy-card` | `open` |
| `ruken:stat` | `code`, `value` | `ruken:pause`, `resume`, `restart`, `mute` | as on `main` |
| `ruken:event` | `code` | | |
| `ruken:buy` | `code` | | |

A code is `^[a-z0-9]+(-[a-z0-9]+)*$`, at most 40 letters (`src/features/games/codes.ts`, new, shared by the makers' forms and the server). A stat is a whole number between −1,000,000,000 and 1,000,000,000. In any one second the page takes at most 20 stats and at most 20 of everything else, so never more than 40, and drops the rest. Stats are counted apart so that a game that sends one on every frame still gets its achievements through. Only messages of the shapes above are counted, so a game's own messages to the page around it change nothing. The count belongs to the bridge, so the frame keeps one bridge for as long as it lives.

**That is all a game ever gets back**: codes of its own extras, and whether a card it asked for is open. It isn't told of a card the person opened themselves: that someone looked and didn't buy is theirs. No name, id, age, country, price paid or achievement list; and no answer to a report, so a game cannot learn whether anyone is signed in or which codes exist.

### 4.3 Reporting

`POST /api/play/report` takes the play session's id and token and the kind: an achievement with its code, or `signals`, the stats and events a game said since the last report.

- The strict Origin guard, then the shape and 3,000 bytes at most, then a signed-in viewer. The beat's exemption from Origin is not widened. It needs no `Idempotency-Key`: an achievement and a best value are kept once, whatever is sent twice. An event counts each time it comes, so a page doesn't send one again when it never heard the answer. In `signals`, `stats` holds each code's lowest and highest value and `events` how many times each happened, up to 1,000: at most 20 codes of each, and a report with anything else in it is refused whole.
- `provenSession(input)` **(new, in `sessions.ts`)** is the token check `recordBeat()` does today, moved into one place and also returning `gameId`, `userId` and `basis`. The session's person must be the viewer. **The game and the person come from that row and never from the message.**
- Limits, keyed on the session once its token is proven, so nobody can use up another person's: 60 achievements and 60 reports of `signals` a minute.
- A play that ended answers `410`; another person's, an unknown one or a wrong token `404`.
- **Closed until Privacy covers it.** Privacy, the switch "Shows what people like" and Cookies don't speak of achievements, scores or events yet. `COVERED_SINCE` in `src/features/shell/consent.ts`, which `kit/covered.ts` passes on, is the UTC day they first do, no day before the one they go live, and `null` until then. While it is `null`, production answers every report `204` and keeps nothing (`reportsOpen`), no maker can add a stat or an event or send an achievement, nobody at Ruken can let an achievement in (one can still be sent back), no game's page and no `Just earned` shows one, and no page offers one. The terminal and the AI tool say `You can't send achievements for a check yet. What you made is saved.`; making, changing and deleting one work meanwhile. A preview is open. It is a constant in the code and not a setting, changed in the same commit as the legal words, and `tests/features/kit/covered.test.ts` and `tests/features/shell/consent.test.ts` fail when one changes without the other.
- A code the maker has not listed for that game answers `204`, the same as one kept.
- Only a `member` or `free_game` play is kept. In an `own_game`, `staff` or `playtest` play an achievement's note still shows and nothing is written, so a maker sees that it works and no count is bent (decision 10). The Studio's own play page (`/make/[game]/play`) reports nothing: it shows the note by itself (section 6.4).

An achievement is added with `skipDuplicates` on the unique pair. The first time answers `{ title, percent }` for the note; every other time `204`. If the connection drops, the page keeps the unsent codes and sends them when it returns, also after the player has gone back to another of Ruken's pages, until the page itself is closed. It sends each code once in a play, one at a time, and at most 200 different ones, so a game that says one on every frame makes one request. When the answer was lost on the way back, the achievement is kept and its note doesn't show.

**The percent counts players only.** It is the people who earned it out of the people who played, and only `member` and `free_game` plays can earn. So Unit F makes the player total in `gamePage()` count those two as well, as the week's count beside it does already. Without that, testers would lower every percent and reach the 50 too soon.

**It is never about a small group.** While fewer than 10 people have an achievement, there is no percent, however many play: 9% of 100 is nine people, and 2% of 50 is one. `percentOf()` in `games/page.ts` then answers `"few"`, and the note, the game's page, the maker's lists and Numbers all read it from there. Nobody at all reads the same. So a percent needs 50 players and 10 who have it.

**The known limit.** A person can call this address from their own browser and give themselves an achievement or a stat. It touches only their own row, nothing is paid for it, and no leaderboard reads it. V1 took the same view.

### 4.4 Stats and events

A maker lists what a game may report: a stat (`Best time`, lower or higher is better) or an event (`Level 3 done`). `GameSignal` holds both. They are added and stopped on the kit page, under `Events for Numbers`, or with `ruken kit add` and `kit stop`. The kit page asks once more before it stops one, and the terminal and the AI tool ask for its code. A stopped one stays in the list, where `Start it again` starts it as it was. Only the maker sees them, so no check is needed. While `reportsOpen` says no, the kit page has no row for them, and adding one answers `409` with `You can't add stats and events yet.`; stopping still works. In `/api/v1` they are `GET` and `POST /api/v1/games/<game>/signals` and `DELETE …/signals/<kind>/<code>`, because a code alone doesn't say which of the two it is. A code is given or made from the name, as an achievement's is, and one stat and one event of a game may share it. A game lists at most 20 of the two together, counted with the game's row held. A stopped one keeps its numbers, so it counts too. Adding its code again starts it again with them, under the name given then, unless the better value is now the other way; then the code is refused as used.

- **A stat** keeps one row for each person: their best value and when it was. It is part of their account, kept for everyone signed in.
- **An event** is kept only when the person said yes to "Shows what people like", read on the server from `rk_consent`. That yes counts only when the person read words that speak of events (`saidYesToEvents`). From `COVERED_SINCE` on an answer is saved as `v3`; a `v2` yes counts for screens only, and the cookie card asks about it once more. No days are compared, so a yes of the first day counts. It is one row for each person, event and Chicago day with a count of 10,000 at most. No device, country, age band or time of day.
- **A no deletes the events.** Turning that switch off on Cookies, or saving Settings or the first cookie card with it off, first writes the choice, so the page stops at once, and then asks `DELETE /api/me/events` to delete every event of the signed-in person, in every game (`forgetEvents`). An account that is held or leaving can do it too. Achievements and best values stay. Deleting and counting take turns for one person, and for a minute after a no none of that person's events is kept, so a report that was on its way leaves nothing behind. A new yes therefore counts from a minute later. When the deleting fails the choice stays off and the page says `It's off now, but the deleting didn't finish. Try again.` It is owed until it is done: the browser keeps a mark, `rk_events_owed:` and the account's own `eventsMark` (not its id), and the next visit to any page asks again, for that account only. The mark holds when they said no, by the browser's clock, and what is asked says how long ago that was, so a clock that is wrong changes nothing. The mark goes once the server says they are gone; a yes said meanwhile doesn't call it off. A no from more than a minute ago deletes up to its own Chicago day and starts no new minute, so what a newer yes allowed on a later day stays; on the same day it goes too, because an event has only its day. The server takes a no from the future as one from now. The address wants the mark of whoever is signed in and answers `401` for any other, and then the page says `It's off now. Sign in again, so we can delete what games told us.` with `Sign in`. The cookie card says nothing when it fails, because it has gone; the next visit asks again. A signed-out person's choice deletes nothing on the server, because only an account has events there. The root layout gives every page `eventsOf`, which is `null` for them and while `reportsOpen` says no, so in production no page asks until Ruken keeps events.
- **The maker sees totals only**: how many people, how many times, the middle value. For any group under 10 the people read `Fewer than 10`, as in `numbers.ts`, and there is no middle value and no number of times. No row about one person is shown, so no made-up name for them is needed (decision 11). Nobody at all reads the same. The middle value is one that somebody has, the lower of two.
- **What each number covers.** Events are those of the period Numbers shows, in whole Chicago days with today. A best value and an achievement are kept for good, so those are of all time, and Numbers says `Since it came out` over them.
- **Where it is.** Three cards under the rest of Numbers: `Achievements`, `Best scores and times` and `What happens in your game`. Before anyone has earned an achievement the first says `Nothing yet`, and a game that lists no stat or no event has no card for it. A game nobody has played says only `No numbers yet`, as before. While `reportsOpen` says no there is none of the three.
- **`Most earned` and `Rarest`** are the achievements that most and fewest players earned, without the retired ones, with the percent of the game page, from the 50th player on. Below that there is a name and no percent. One that under 10 people have earned isn't named: it reads `Fewer than 10` and nothing else. Until somebody has earned one it says `Nothing yet`, and with one achievement there is no rarest.
- **When these can't be read**, the older numbers still show, with `That didn't load.` in place of these cards, and Ruken's error log hears of it. The page waits for both, because a request's database connection is given back once the page is answered.

**The known limit.** A maker can take one total from another: the 28 days less the 7 days, or today's less yesterday's. The difference can be about a group under 10, or about one person. It holds no name, only that somebody did a thing the maker named. `Nothing yet` changes when the first player earns something, so a maker can see on which day that was. Closing it needs rounded totals or fixed weeks, which make every number less useful, so it stays unless the owner wants otherwise.

**What the page sends.** `reporter.ts` keeps what a game says, 20 stats and 20 events at most, and `sender.ts` sends it every ten seconds, at once when the page is hidden, and after a second while it stays so. The reporter loads `sender.ts` with the first stat or event, so a play that says none brings none of it. When it doesn't come it is asked for again, later each time, five times in all and never once the game has closed. The server alone knows which way is better, so each stat goes as its lowest and its highest value.

- After a `429` everything waits as long as `Retry-After` says and goes again. Later values join it, so the last best one is never lost.
- After an answer that was lost, or a `5xx`, the stats go again and the events don't: they may have been counted.
- With no connection nothing is sent, and all of it waits.
- The page server says what a play sends (`reports`): nothing while production is closed, no stats or events in a test play, and events only with the yes. The page reads that yes again before each report, so a no said during the play stops them, also those that wait. The server decides all of it again.
- A page that is closed sends what waits once. If that fails it is gone, as what a game says in its last moment may be.

### 4.5 The note

`PlayNote.svelte` **(new, in `play`)**: one line at the top edge, never over the middle, never taking the focus, gone after 5 seconds. It is drawn inside a `role="status"` line that the play screen has, empty, from the start, because a screen reader says only what comes into a line it knows. An achievement: `12%` big, its name, `12% of players have it`; below 50 players `New` and `New game, so no numbers yet`; from then on, while fewer than 10 have it, a star and `Fewer than 10 players have it`. An extra just bought: `You got Frog Island`. Two at once wait their turn, and all of them wait while the game is paused. A press on the note goes to the game under it, and Ruken's tab is drawn over it. It loads when the first note arrives, because the store's words come with it. A report the connection held back is answered only once it is back, so the note's file can come then too.

### 4.6 A retired achievement

`gamePage()` also returns a retired one to a person who earned it, marked `Retired`; nobody else sees it and a report of its code changes nothing. The word goes in `src/lib/words/gamepage/`, not `en.ts`.

### 4.7 The kit in the file check and in tests

- **The file check knows the kit.** `scan.ts` ignores exactly `https://ruken.io/kit.js`, as a whole address: in quotes it ends at the quote that opened it, and without them at a space or `>`. Any other address on that host, `http`, a longer path or a query is flagged as before (decision 29). A game that says it plays offline can say so truthfully with the kit in it, because it runs without it.
- **The sample game** carries the real script line, as a maker's would. `previewFile()` swaps that line for the text of `static/kit.js`, so a preview, the seed and every test play this branch's kit and not the one that is live. `local-gate.ts` compares with `previewFile()` instead of the file on disk.
- **One journey keeps the real line**: it puts the line back as the page is served and answers `https://ruken.io/kit.js` from `static/kit.js`. Another puts it back and refuses the address, and the game still plays. No test reaches ruken.io.

## 5. Extras while playing

- `Extras` on the paused card (`PlayCard.svelte`, a new `extras` panel) shows only when `storeOf` answers and the game has something on sale or this person owns something. Offline it is dimmed.
- `/play/[slug]` hands `PlayScreen` a context, `play-store`: the owned codes, the words of the button when it shows, a way to read the store again, and the two pieces to draw. The owned codes come from `ownedCodes(userId, gameId)`, which answers whatever the adapter is, also while `storeOf` is `null`. It is one query. It can't be streamed: a request's database connection closes as its answer begins (`src/lib/server/db.ts`). **Neither read ever holds or stops the game.** Both come after the reviews, because a request has one connection, and each is given up after a second. If only the codes are missing, the store's own rows say what is owned. If the store is missing, the page says so (`unread`), apart from a game that has no store. **A game is never told a list that nobody read.** While it isn't known, the game is told nothing and the store is read again as the play begins; Extras shows once a read finds something in it. A card that goes, opening Extras, a game's ask and a connection that comes back each read the store again. That read also finds a payment whose answer was lost, and the game is told with the note. What a game was told is never taken back, because nothing bought is. While buying is `off` nothing is read again.
- The panel reads `GET /api/games/[slug]/extras` when it opens; states: loading, ready, `Extras didn't load`. `PlayCard.svelte` draws the way back, `Keep playing` and `The whole store`, so they are there before `ExtrasList.svelte` has loaded. `Keep playing` is always there; `The whole store` opens the store page.
- Buy opens the buy card over the paused game. After paying, the card goes, the game is told the new list and resumes with the note, as `#xgot` draws it. So `You got Frog Island` is the note here, and no card.
- **A game asking** (`ruken:buy`): Ruken pauses the game and opens the card with `Moss Runner opened this.` The person presses Pay on Ruken's own card, outside the game's frame, so a game can neither press it nor draw over it. The ask is ignored unless `buyStep` answers `card`, so never while the store's state is anything but `open`, never in production before paid launch, and never for someone who may not buy. It is also ignored when a card is already open, when the code isn't on sale or is owned, and for 10 seconds after a card has gone or an ask was refused. Each ask reads the store again, one at a time, and an answer that takes over 3 seconds is dropped, which keeps the game quiet for 10 seconds as well. **Once a person has closed two cards the game opened, it opens no more for the rest of that play**, and starting the game again is the same play. One that was bought isn't counted, nor is one the person opened, and Extras goes on selling. The game hears nothing of an ask that opened nothing. The test play and the check answer it themselves (sections 6.3 and 6.4).
- **A game can't make anyone press Pay.** It could ask at the moment someone is tapping or pressing a button, so on a card a game opened nothing can be pressed until a second has passed in which nobody pressed, steered or swiped, by finger, key or gamepad, and its buttons are dim until then. A held key or direction repeats, so it keeps the card resting, and a finger that went down in that time presses nothing when it is lifted. A mouse that moves with no button down counts as steering too, but only for the first three seconds after the card opens, because a hand resting on a mouse may never keep it still: a moving mouse alone holds the card for four seconds at most. A screen reader's press, which has no finger before it, is never taken for that early finger's. Escape and B close the card at any time. A paused game that goes full screen would lie over the card with presses going through it, so Ruken takes it out of full screen at once and starts that second again. If a paused game takes the focus, the card on top takes it back, to the control that had it, so someone who uses keys can still reach Close however often the game does it, and the kit lets go of the mouse when the game is paused. A game without the kit that holds the mouse keeps it until the person presses Escape, which the browser itself answers. No test can hold a mouse the way a person's browser does, so that one is tried by hand in Chromium, Firefox and WebKit, with the kit and without it, before G merges.
- A button that only closes the card says where that leads: `Back to the store` on the store page, `Back to Extras` (proposed words) over the paused game, and `Keep playing` on a card the game opened.
- **Joining first closes the game**, so over a game Buy says so before it goes: `You have to join Ruken to buy this. Joining closes Moss Runner.`, with `Join Ruken` and `Stay in the game` (proposed words).
- `ExtrasList` and `BuyCard` load on the tap that opens them, never with the page.

## 6. Making

### 6.1 An extra

The Store room lists what a game sells: name, kind, sold count, price, and `In the store`, `Waiting for a check`, `Sent back`, `Not finished`, `Season over` or `Out of the store`. Empty: `Nothing in the store yet`. Then `Players can't get refunds on extras, so we check each one before it goes in the store.`

The game's home leads there with a tile that says how many are in the store and how many wait. A new game that waits for its first check has that tile too, and so has one that is off Ruken. When the extras can't be read it says `Your store didn't load`, and the rest of the home still opens.

Five questions, one screen each, saved at every step, `Finish later` on each, which keeps a season pass whose day isn't picked yet. On a phone the last row, with `Back` and `Next`, stays at the foot of the screen, with what is wrong above the buttons. Where one part is changed on its own, `Cancel` is `Back` once a picture was saved or removed, because that is kept already. A new extra opens on its first question without an answer, and its row in the room says which. An answer that didn't change isn't sent, so one that waits for a check goes on waiting:

1. **Kind**: `Something to keep`, or a season pass with `Until which day?` (31 January, 31 March, 30 June, another day; from today to 365 days ahead, in Chicago). Players can buy a pass until its last day ends, so the day itself still counts, when it is picked and when it is sent.
2. **Name**, 40 letters. Its code is made from the name, shown to copy, and fixed once sent. A maker may give one instead, of the same shape: `--code` in the terminal, `code` in the API, and in the AI tools `code` to add and `newCode` to change. A name in another alphabet, with no letter from A to Z and no number, makes none, and the answer says to give one, so Studio's name question then shows a field for it. Until the first send, a code equal to the one its name makes follows a new name, typed or not, because nothing marks who gave it. Any other code stays. When a code changes, the terminal and the AI tools say so, from what to what. Until there is a name there is no code, so Studio says an extra's id and the API and the terminal, which ask for the name first, its code. A new extra may not take a code that any other extra of the game has, accepted or not, on sale or not: `ExtraDraft` and `GameExtra` are both looked at under the game's row lock. Achievements follow the same rule with their two tables.
3. **What do players get?**, 300 letters, and a picture. The picture uses the path pictures use today: `pictureInfo`, `storeUpload`, `PICTURE_MAX_BYTES`, a random key. The media route asks `extraPicture(key, viewer)` in `store` when `pictureAccess()` knows no such key, so `games` learns nothing of extras.
4. **How much?**, picked from twelve prices, each with `You get about`. Nobody types a price here. The terminal sends the one it was given, and the server answers any other with the twelve, so an old version of it never refuses a new price. `takeHome(cents)` in `src/features/store/take-home.ts` is worked out, never stored.
5. **Check it, then send**: `Send for a check`.

One extra's screen: what is in the store now, its code with Copy, how many sold, `Change` for each part, and `Take it out of the store`, which works at once with an Undo; buyers keep it. `Put it back in the store` needs no check, because what goes back is what was accepted. A change is a new draft beside the accepted row: players keep seeing and buying the accepted one until a person accepts the change. At most 20 extras in a game's store, counted under the game's row lock. An extra can be sent once every question has an answer and its game has a version to play: one that waits for a check and whose files were copied, or the live one. A game that was never sent, or was sent back and is not live, has to be sent first. A pass whose last day is over needs a new day. Changing one that is waiting or was sent back takes it back to `Not finished`, and each send adds one to its `version`. An answer that is what is there already changes nothing: when all of them are, nothing is saved, so one that waits goes on waiting. A change put back to what players have is no change any more, so it goes, also out of the queue. Studio's Send says what its page showed, and the server answers `409` with `This changed while you were here. Load the page again.` when what is saved differs. The terminal and the API show no page, so they say nothing of one. Sending one that waits already changes nothing, so it keeps its place in the queue. An achievement is sent by the same rules; its questions are its name and how to earn it.

**An accepted change always has a higher version than the one it replaces.** A new extra's draft starts at 0. A change starts from the accepted row's `version`. Accepting copies the draft's `version` to the row. The purchase tells an old page from a new one by that number alone (section 3.4), so without this a changed price could go out under the number the old page still sends. An achievement's draft always starts at 0: nothing is bought by its version.

**Why one came back stands beside it** as `Why we sent it back`, on its screen and under its row in Studio, and in the list of `ruken extras` and `ruken achievements`, while its maker works on it and until they send it again. `withReasons()` in `src/features/checks/repository.ts` reads the answer to the version their draft still has, because `store` and `kit` may not import `checks`. Back on one extra's screen goes to the Store room, or to the Studio inbox when it was opened there (`?inbox`). `Delete this extra` and `Delete this change` ask first.

Not shown: `$… to you` totals (Slice 10's), and the buttons `Put things on sale`, `Make a bundle` and `See each country's price` (section 14.2).

### 6.2 An achievement, and the kit page

The Achievements room: `64%`, `New` or `Fewer than 10 have it` (section 4.3; `New` only on one that players can earn, so never on one that waits or isn't finished), name, how to earn it, its code with Copy, and `Live`, `Waiting for a check`, `Not finished` or `Retired`. Three questions: name (with its code), how to earn it (80 letters), and whether it is a secret. The third sends it for a check, as drawn, and its page then says that it waits. One that was sent before opens on its own screen, where each part has `Change` and `Send for a check` is the main button. Its code has Copy once it was sent, because until then it follows the name. Studio sends only what its page showed, and while a game is off Ruken its achievements can only be read there, as for an extra. An answer that is what is there already changes nothing: when all of them are, nothing is saved, so one that waits goes on waiting. A change put back to what players have goes, as an extra's does. While `reportsOpen` says no there is no room and no tile, and what a maker made in the terminal stays there. One achievement: change its words, or `Retire`. No icons (owner's rule). Its code follows the rules of an extra's (section 6.1), and a retired one keeps its code. Its name comes first, because the table keeps no draft without one. Retiring is for good, so the terminal asks for its code first, once it has read that the achievement is live, and the AI tool wants the code in `confirm`. It deletes a change beside it, also one that waits, which could not go out any more, and Studio's card says so; a retired one can't be changed. One that is out is never deleted, and a draft is never retired. A game has at most 100 at once: live, waiting and unfinished ones count, a change beside one takes no more room, and retired ones don't count.

`/make/[game]/kit`: the script line with Copy, then a row each for Achievements, The buy card, and Events for Numbers, saying how many of each players have now, as the drawn `12 set up` does, and no number when there are none. It does not say whether the game uses them: nothing records that, so the drawn "Not used yet" is left out. A fourth row, `Pause and sound`, isn't drawn: it holds what a game has to hear, and says that a game which never calls `onpause` runs on behind the menu. `Guide` opens the lines of code for its row in place, each with what it is for and Copy, one row at a time: `earn`; `buy` and `owns`; `event` and `stat`; `onpause` and `onmute`. They hold a code of the maker's own that can't change any more, first one that players have now, and a link to the room with the other codes. With none the line has an example, and the guide says that it is one. **Under the lines for Events for Numbers a maker's own stats and events are listed**, with `Add one`: which of the two it is, what it is, for a stat which way is better, and a code only when its name makes none. A new one shows its code while it is typed, and Copy once it is saved, because it never changes from then. With 20 of them the limit stands where `Add one` was. The count leaves out the stopped ones. `onowned`, `onbuycard` and `onrestart` are not on the page: a game that asks `owns` when it needs to know works without them. The buy card's row says why no player sees the store, as the Store room does. While `reportsOpen` says no, there is no row for achievements or for events. The game's home has a tile for the page, without the drawn "Saves"; the Achievements room's `How your game tells Ruken` opens it at the guide for achievements, and Back then goes to that room. `Saves on every device` and the engine packages are not shown (section 14.2).

Both rooms are tiles on `GameHome.svelte`.

### 6.3 The check

An extra or an achievement goes through the Check machine of `map/studio.md`: draft, waiting, accepted or sent back.

- Rows join the queue in `/staff/games`, after games, the oldest first. `/staff/store/[listing=id]` shows the name, picture, words, price and kind, beside the version that is out when it is a change. They are counted with the games, on the Desk and for the staff AI. Someone taken off staff meanwhile gets a 404 page.
- **The checker plays it.** The game runs in the frame the game case uses (`GameFrame.svelte`, with an address from `reviewLook`), with a control for `Locked` and `Unlocked`. Ruken sends the game `ruken:owned` without and then with the code, so the checker sees it unlock and lock. For an achievement, the note shows when the game reports the code. Nothing is bought and nothing is kept.
- `PlayItYourself.svelte` is the button and the full screen of both cases. On a game's own case the game is told it has none of its extras. A game that asks for a buy card gets none.
- **The version played is the live one**, because a yes puts the item on sale there at once. Only a game that isn't out is played in the version that waits for a check. The page says which: `This is the version players have now.` or `This is the version that waits for a check. The game isn't out yet.` (proposed words).
- Opening it writes a `listing.look` line about the extra or achievement, so the staff AI still counts the game's waiting version as opened by nobody. A game that isn't out gets the `game.look` line its own case writes, with `detail.listing`, because its waiting version is what the person opened. Either is refused for an old version and for their own, as an answer is.
- The bar over the game keeps what to try and how the achievement is earned, and says `This game doesn't use the Ruken kit.` when the game never answers as one. When the game can't be opened, the page shows what the server said.
- On a change, the page names what is new, the picture included, under `What changed`.
- **Let it in** or **Send it back**, the words of a game's case, with reasons from a fixed list (`src/features/checks/library/listing-reasons.json`, new) and a note of up to 500 letters. **Let it in** asks once first, as on a game. Either works at once; there is no decision day, as for a change to a live game.
- An extra never holds a game's release, and a release never waits for an extra (`owner-rules.md` line 271).
- The maker sees the state and the reason on the row and on the extra's screen.
- **The maker is told in the Studio inbox**, under News: `Frog Island passed our check`, or `We sent Frog Island back` with each reason's own words and staff's line. Nothing is written for it. `listingNews()` in `src/features/gethelp/repository.ts` reads the `ListingCheck` row, which is kept in the decision's own transaction, once for each version and for good, so a message can't be lost or come twice, and none is left out however many there are. One whose maker deleted it since has only its code. It shows for 90 days, counts as new until the maker opens that inbox, and never says who answered. An extra's opens that extra in the Store room, as long as it is there and Ruken didn't take its game down. An achievement's opens it in the Achievements room by the same rule.

`decideListing()` in `src/features/checks/repository.ts` runs one transaction: lock the game, lock the draft, refuse one that is no longer `waiting` (its maker or a purge took it back) or an old `version`, add the `ListingCheck` row, and call `acceptExtra(tx, …)` or `acceptAchievement(tx, …)`, which write the accepted row, an extra's with the draft's `version`, and delete the draft; then `appendRecord(tx, …)`.

- **A new one keeps its draft's id**, so its address in Studio still works. A change keeps the accepted row, with its place, its code and whether its maker took it out of the store. A picture that nothing shows any more is deleted once the answer is saved.
- **A yes needs someone who played it**: the person must have opened the game from this item since it was sent, by the two lines above. `Play it yourself first. A person plays everything that gets in.` (proposed words, `400`, so the page stays open to play). A game's own `Let it in` asks the same since it was sent in or last changed. Sending back never does, and the review job, which is no person, isn't asked.
- **A yes is refused while there is nothing to play**: `hasPlayable()` in `src/features/games/repository.ts` wants the live version, or one that waits for a check and whose files were copied. Sending asks the same. `There's no version of this game to play, so it can't go in yet. Send it back, or wait for the game's files.` (proposed words). The case says so in place of `Let it in`. When it happens while the case is open, the refusal is a `400`, so the case shows those words and `Send it back` stays. A season that ends meanwhile is the same. Sending back always works.
- **A yes is refused** for a change whose version isn't higher than the one that is out, and for a season whose last day is before today in Chicago: `This season is already over. Send it back so its maker can pick a new last day.` (proposed words). Nothing is kept of it, and staff can still send it back.
- A maker's list is read as it was at one moment (repeatable read), so one that is accepted meanwhile is in it once.
- Nobody answers about their own game's, unless nobody else on staff could, as for a game (`decided`). One of a game that Ruken took down is not in the queue and can't be answered.
- The line is about the draft's id, as an `extra` or an `achievement`, and holds the reasons' codes. `ListingCheck` names its game after the draft is deleted. In a first week it is a call to look over, as every call on a game is. Whoever looks it over sees its name, its words and what staff wrote to its maker, `We told the maker: "…"` (proposed words), read through `ListingCheck`, as a yes deletes the draft. Once its maker has changed it or staff have answered about it again, the card says that it can't be shown any more.
- Something else needs staff's own line. Any other reason can have one. It always reaches the maker, so its label is `Tell the maker more` (proposed words), not the `Say more` of a private note.

### 6.4 The maker's own test

`/make/[game]/play` is where a maker plays before sending. It gets the same `play-store` context with `test: true`: the extras are the maker's drafts as well as the accepted ones, all locked (`testStore()` in `making.ts`). Each is as they are working on it now, so a change beside an accepted one is what they try. One with a question left isn't in it, and one they took out is, because whoever bought it still has it. It works while buying is `off`, in production too. Extras says `This is a test. Nobody pays.` (proposed words), and buying, or the game asking, opens the same card, which says it too, and says nothing of a refund or of Coinflow, because nobody pays. When the extras or the achievements can't be read, the game still plays without them. Pay marks it owned in the open page only, so opening the page again locks everything. No request is sent and no row is written: the page only goes on saying that someone plays, as for every play. There is no `The whole store` here.

An achievement shows its note, also one that nobody has accepted yet, but not a retired one. The page was given the names (`testAwards()`), so `createTestReporter()` shows the note once and sends nothing. While `reportsOpen` says no, it is given none. Both notes say `Only a test. Nothing is kept.` (proposed words).

### 6.5 The terminal and MCP

As `plan.md` lines 667 and 668 name them, plus what the screens can do:

`ruken achievements`, `achievements add`, `achievements change`, `achievements send`, `achievements retire`, `achievements remove` for a new one or a change; `ruken extras`, `extras add`, `extras change`, `extras picture`, `extras send`, `extras take-off`, `extras put-back`, `extras remove`; and `ruken kit`, `kit add` and `kit stop` for stats and events. `extras` prints `You get about $1.82` beside each price. After `send` they say `We'll tell you in your Studio inbox when it's checked.` The lists say why one was sent back (section 6.1). `achievements send` is refused in production until Privacy covers what a game reports (section 4.3). Each has its MCP tool and parity row.

## 7. What a person has

### 7.1 What you own

`/me/owned` lists every purchase, newest first: name, `Season pass` or `Extra`, the game, the day it was bought, and Play. For a game that is off Ruken: `Night Lap, not on Ruken any more`, and no Play. Under the list: `Yours on every phone, tablet and computer you sign in on.` It shows a blocked or muted maker's extras too (`owner-rules.md` line 323). A game now above the person's age is left out until they are old enough; they still own it, and the list ends with `Some things you own are for when you're older.` whenever something is left out. No sums, no receipts: those come with real money.

`OwnedScreen.svelte` takes rows; `src/features/you/you.ts` gains `owned(viewer, buying)`, which joins `ownedExtras()` from `store` with `gameCards()`. A row opens its game's page and not its store, because a game may have none; a game that is off Ruken opens nothing, as in the library. `You` says how many a person has, or `None yet`. While buying is `off`, someone who owns nothing has no such row, and `/me/owned` answers `404`. Someone whose only extras are for when they are older sees that line and never `Nothing bought yet`, and `You` gives no count. When only this read fails, the rest of `You` still shows, and the row has no count; while buying is `off` there is no row then, because the person may own nothing.

### 7.2 Membership in Settings

A Membership row in Settings opens `/settings/membership`.

| What they have | What it says | Buttons |
|---|---|---|
| Free member | `You're a member`, `Free in the public beta`, `After launch it's $9.99 a month. Nothing is charged unless you say yes.` | Cancel membership |
| Paid member (previews only) | `$9.99 a month`, the next payment's day | Ask for your money back; Cancel membership |
| Cancelled, days left | `Cancelled`, `You're a member until January 11, 2027`, `Nothing more is charged. Everything you bought stays yours.` | Keep my membership |
| Not a member: never joined, ended, or a paid one past its last day whatever its row says | `Not a member`, `Join Ruken to play` | Join Ruken, or Join again |

- **Days** are written whole, with the year, in the person's own time zone, so the day is exact. The mockup leaves the year out.
- **The Settings row** says Membership, with the mockup's `Free for now` beside it only while the person has the free one.
- **Cancel** asks once. A paid one goes `canceling` until `currentPeriodEnd`. After a failed payment (`past_due`) it ends on the day access would have paused, so a cancel adds and takes no days; until then that member reads `You're a member until` that day, not a next payment. A free one has no paid days left, so it ends now, and the question says so: `Your membership ends now. Everything you bought stays yours. Join again any time.` (proposed words).
- **Keep my membership** puts `canceling` back to `active` while the days last. After a failed payment it goes back to `past_due`: a cancel keeps `pastDueSince`, so nothing promises a next payment that will not come.
- **Join again** is `/join`, as for a new member. `complete()` starts a new membership **whenever `premiumAccess` is false, whatever state is stored**, so a lapsed `active`, `canceling` or `past_due` one can be joined again (the gap in the facts above). A real provider's late renewal is for the paid-launch unit to settle.
- A press that was refused says `That didn't go through`, and an eleventh in an hour says there were too many tries. A press that broke on our side is not counted.
- When an answer is lost, or is a 5xx, the page can't know whether the press landed, and says so: `We couldn't tell if that went through.` Keep then asks the server, and Back and Close go to Settings, so the next look is a fresh one.
- `cancel`, `keep` and `complete` all lock the `User` row first. A second press, or one that comes too late, changes nothing and answers the state it finds.
- Extras, saves, reviews and achievements are untouched by every arrow here.

`Restore purchases`, `Change card`, a failed card and the app-store rows are not drawn: they need Slice 11 or real money.

### 7.3 The refund: membership only

- `Only membership can be refunded. Extras and season passes can't.` No address, command or staff press refunds an extra.
- A member may take back **the payment for the days they are in now, once in 12 months** (decision 15). The button is there only then, so nobody is asked and refused.
- A member who has cancelled and still has days left is not offered it, as the mockup draws only Keep there, and the server refuses it as well. They can keep the membership and then ask, or ask Help.
- `POST /api/membership/refund` finds the payment itself: the request names none.
- Two functions do the work for the member and for Slice 8's staff press alike. **`startRefund(tx, { userId, chargeId, line })`** runs in the caller's own transaction, so the staff's checks, receipt and answered ask are kept with it or not at all. It checks under the `User` row's lock that the charge is this person's and not refunded yet, and saves a `MembershipRefundIntent` with `line`, one for each charge, so two tabs or a retry find the same one. **`finishRefund(refunds, chargeId)`** calls the port **outside any transaction**, with the intent's id as the key, which the server made and no request carries; then, in one transaction under that lock again, adds the `MembershipRefund` row **with the intent's id as its own**, writes `line` to the record and deletes the intent. So the key the provider got can still be found once the intent is gone.
- **An answer that never came is not a no.** `refused` means nothing was given back, so the intent goes and a new try makes a new key. A thrown error, or a Worker that stopped, leaves the intent. The hourly run that `main` has (`/jobs/sweep-commands`, which calls `finishRefunds` last) and the next press both ask again with its key, and the port answers `already` when the first one landed. While refunds are `off` nobody asks and no intent goes.
- **A late finisher.** A `refused` counts only while the refund it is about is still the one under way, looked for by its id: if that row is gone, someone else kept an answer first, and it writes nothing and deletes nothing. Otherwise a slow first try could delete the intent of a newer one, and the key of a refund under way would be lost. **Money that went back is always kept**, even when another answer to the same key was a no and the intent is gone: the finisher read the charge and `line` before it asked, so it adds the `MembershipRefund` row with its own key, writes the line and ends the membership by the rule below, once for each charge. A newer intent of that charge goes with it, as nothing is left to send, and the try that holds its key answers from the row that is there.
- **The member is told** once the refund is kept, whoever asked for it: Unit I2 adds the inbox line, read from `MembershipRefund`: `$9.99 is on its way back`, `It goes back to how you paid.` (proposed words).
- **When the provider says no**, the member reads `Your money couldn't go back, so nothing changed. Try again later, or ask Help.` (proposed words). The mockup's line blames the Wi-Fi. After an answer that never came, the way out says `Back` and not `Keep my membership`. While a refund has no answer yet, Settings says `A refund has started, and isn't finished yet.` instead of a next payment or a last day (proposed words).
- **It ends the membership only when the charge's period covers now and the current membership is the paid one.** Money can refund an old payment, also for someone who has since rejoined free, and their membership today is left alone. **So does a payment while another one, not refunded, is for today or for days to come:** when someone was charged twice, or had already paid for the next month, one goes back and they stay a member, until every such payment has gone back. Ending it at once would lose a month they paid for. Their last day is then the latest one a payment that hasn't gone back paid for, and never later than it was, so a renewal paid early, or a payment that ran longer, takes its own days with it. The rule is the same for the staff's refund and the member's own. The member then reads `Another payment covers these days, so you stay a member.` before the press, and staff read `Their membership ends now, unless another payment covers today or later.` (proposed words).
- **Each caller holds its own limit** before it calls: the member's is the one above, the staff's is Slice 8's section 8. The functions know neither.
- The member's own refund passes a `refund.done` line with `actor: "system"`, so Slice 8's rule counts it when Help is asked for a second one. A staff refund passes the presser's line, as Slice 8 has it.
- Unit I2 moves `fake-refunds.ts` from its seeded list to `MembershipCharge` and `MembershipRefund`, and points the staff's refund route, and a yes to an ask, at the two functions. **Production keeps `off`**, whose `payments()` is empty, so the button is never there.
- **The staff's side.** A press that finds this payment's refund already started finishes it, with the line of the one who started it and, for someone else on staff, one of their own, `refund.also`, as their card says the press goes in the record; another payment's counts as a second refund. The line is kept once the money has gone back, so a line that can't be written leaves the refund started. A yes is kept before the provider is asked: if the provider then says no, the ask stays answered and the account can be asked about again. **A no is in the record** as `refund.refused`, a line for each person on staff who pressed, never `refund.done`, which counts toward the 12 months. Money reads `The payment couldn't go back. Ask again.` (proposed words), and so does whoever opens the account next, also when the hourly run got the no, until something newer happens.
- **A refund and a deletion** take turns on the `User` row, which both lock before any money row, so neither waits for the other in a circle. A member who is leaving can't ask for their money any more; staff still can until the account is deleted. A refund started before the purge is still finished after it, because keeping its answer locks the account whatever its status. The charge, the intent and the refund stay against the tombstone and say nothing about who it was, so the purge deletes none of them.

## 8. Ruken's side

- **The `buying` switch** joins `/staff/set-up`. Off is one press with a reason; back on needs a second person, through `StaffAsk`, as `#switches` says. The routes hand the store `paused`, which reads `switches()` (`src/routes/api/buying.server.ts`); members see `Buying is off for a bit.` It stops every purchase of an extra, a retry of an `unsure` one included; that one waits, and still pays once when buying is back. Someone who has it by then is told that it is theirs. The card stays `unsure` when a retry hears `paused`; a card that is open over a game when buying goes off says `Buying is off for a bit.` and can be closed, unless its payment is on its way or `unsure`; a store that is opened while buying is off still has that payment's button, and its card opens at `unsure`, because nobody may say that nothing was taken. No other extra has a button. Where nobody takes payments, as in production until Gate 3, the switch opens nothing: the adapter stays `off`, no route reads the switch, and Set up says `Nobody can buy extras yet, so this does nothing for now.` It does not stop joining the free beta, which buys nothing and has its own switch, `sign_ups`.
- **One game's store off**: on the staff's page for a game and on the page of its reports, `Turn its store off` with a typed reason, and back on with one press. The second page is for someone who has `reports` and not `to_check`. While the store is off that page opens with no report left too, so whoever turned it off there can turn it on again; it then says `No reports.` and has nothing else to decide. The list of reports has a row for each game whose store is off, the newest first and over the reports, which opens it: only for whoever may press it, and with no new words. While no store is off, or where nobody takes payments, the list has none. `GameStoreOff` holds one row while it is off. Players see the extras they own; the maker's Store room says `Your store is off while we look at reports.` (K2's), and so do the terminal's list and the API (K3). Power: `reports`. Nobody turns the store of their own game, or of one they reported, unless nobody else can. Someone with `to_check` only sees that it is off, and has no button. The button is there for a game that has or had an extra. Of two presses at once one counts, and the other is told how the store is now. The press that turns it on sends when the page says it was turned off, so an old page never lifts a newer stop: it hears `409` and shows the newer one. **Nobody can start buying, and a payment that had started is still finished**: `Check again` on a `paying` checkout goes to the provider, so nobody is left not knowing whether they paid. The card says so (proposed words, where the mockup has `Nobody can buy`): `Nobody can start buying Bog Bash's extras until it's on again. A payment that has started can still finish.` Ruken's own switch stops those too. Where nobody takes payments, as in production until Gate 3, the page shows nothing of it and the address answers `404`.
- **The account page** (Slice 8's `AccountPage.svelte`) gains two rows: how many extras the person owns, and whether they are a member now. The rows come from `ownedExtras()` and `premiumAccess`. The extras' names open with the other personal details, behind its WhyGate, which speaks of what they bought only when the extras' row is there. Where nobody takes payments, the extras' row shows only for someone who owns one. No price or payment is shown; Slice 10's money rooms are for that.
- Ruken turning buying off by itself when Coinflow stops answering comes with Coinflow (Gate 3).

New record actions: `listing.look`, `listing.accept`, `listing.send_back` (their sentences are Unit M1a's and their press M1b's), `game.store_off`, `game.store_on`, and the switch's own two. Their rows go in `tests/features/staff/presses/store.ts` (new), joined by one line in `presses.ts`.

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Three folders, all in Unit A, dated after every migration on `main`. They are named here without their dates: if another branch's migration merges first, rename the three folders to later dates and change nothing else, because the rehearsal finds them by name.

**They must be final before Unit A's pull request opens.** All pull requests share one preview database, and opening one runs its migrations there. Prisma knows each by its folder's name and its text, so a file edited after that is never run again and the preview keeps the old tables. Renaming a folder, or changing a file, after that also means clearing the preview: drop this slice's thirteen tables and six enums there, and delete their rows from `_prisma_migrations`. The rollback files won't do it, because the seed has written rows.

Each opens `BEGIN; SET LOCAL lock_timeout = '5s';` and ends `COMMIT;`. Each only creates.

**`slice9_kit`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `AchievementDraft` | `id`, `gameId`, `achievementId?`, `code`, `title`, `description?`, `hidden`, `state` (`DraftState`: `draft`, `waiting`, `sent_back`), `version`, `sentAt?`, `createdAt`, `updatedAt` | unique `(gameId, code)`; unique `achievementId`; CHECK lengths and the code's shape; CHECK a sent one has `description` and `sentAt` |
| `GameSignal` | `id`, `gameId`, `kind` (`SignalKind`: `stat`, `event`), `code`, `name`, `lowerIsBetter`, `stopped`, `createdAt` | unique `(gameId, kind, code)`; CHECK code and name |
| `PlayerStat` | `signalId`, `userId`, `best`, `at` | primary key `(signalId, userId)`; CHECK `best` in range; index `userId` |
| `PlayerEvent` | `signalId`, `userId`, `day`, `times` | primary key `(signalId, userId, day)`; CHECK `times > 0`; index `userId` |

**`slice9_store`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `GameExtra` | `id`, `gameId`, `code`, `kind` (`ExtraKind`: `keep`, `pass`), `name`, `says`, `priceCents`, `pictureKey?`, `lastDay?`, `version`, `position`, `offAt?`, `acceptedAt`, `createdAt`, `updatedAt` | unique `(gameId, code)`; CHECK lengths and the code's shape; CHECK `priceCents` in the twelve; CHECK `lastDay` set exactly for a `pass`; index `(gameId, position)` |
| `ExtraDraft` | `id`, `gameId`, `extraId?`, `code?`, `kind`, `name?`, `says?`, `priceCents?`, `pictureKey?`, `lastDay?`, `state`, `version`, `sentAt?`, `createdAt`, `updatedAt` | unique `(gameId, code)`; unique `extraId`; the same CHECKs on what is there; CHECK a sent one has every part |
| `ExtraCheckout` | `id`, `userId`, `extraId`, `extraVersion`, `priceCents`, `provider`, `providerSessionId?`, `attempt` (starts at 1), `state` (`ExtraCheckoutState`: `open`, `paying`, `paid`, `closed`), `openedAt` (the last press of Pay, set again by each press that goes on with it), `paidAt?` | unique `providerSessionId`; unique `(userId, extraId)` where `state IN ('open', 'paying')`; CHECK `providerSessionId` set unless `open` or `closed`; CHECK `paidAt` set exactly when `paid`; CHECK `attempt > 0` and `priceCents > 0`; CHECK `provider` in `coinflow`, `fake`; index `userId` |
| `ExtraPurchase` | `id`, `userId`, `extraId`, `gameId`, `makerUserId`, `checkoutId`, `provider`, `providerPaymentId`, `priceCents`, `boughtAt` | unique `(userId, extraId)`, `checkoutId`, `providerPaymentId`; foreign keys `(checkoutId, userId, extraId, priceCents)` to `ExtraCheckout` and `(extraId, gameId)` to `GameExtra`; CHECK `provider` and `priceCents > 0`; triggers refuse `UPDATE`, `DELETE` and `TRUNCATE`; index `(gameId, boughtAt)` |
| `ListingCheck` | `id`, `gameId`, `kind` (`ListingKind`: `extra`, `achievement`), `listingId`, `code`, `version`, `decision` (`ListingDecision`: `accepted`, `sent_back`), `reasons`, `note?`, `byId`, `at` | unique `(listingId, version)`; the same triggers; CHECK `note` 500; index `(gameId, at)`, for the maker's Studio inbox |
| `GameStoreOff` | `gameId`, `why`, `byId`, `at` | primary key `gameId` |

**`slice9_membership_money`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `MembershipCharge` | `id`, `userId`, `provider`, `providerPaymentId`, `cents`, `periodStart`, `periodEnd`, `paidAt` | unique `providerPaymentId`; triggers; CHECK `cents > 0`, `provider` and `periodEnd > periodStart`; index `(userId, paidAt)` |
| `MembershipRefundIntent` | `id`, `chargeId`, `line`, `askedAt` | unique `chargeId` |
| `MembershipRefund` | `id` (its intent's), `chargeId`, `userId`, `cents`, `at` | unique `chargeId`; foreign key `(chargeId, userId, cents)` to `MembershipCharge`; triggers; CHECK `cents > 0`; index `(userId, at)` |

- A draft is saved after its maker's first answer, so what they haven't answered yet is null.
- `MembershipRefundIntent` is a refund that was started and has no kept answer (section 7.3).
- The triggers call `reject_append_only_change()`, which `main` has. No file here makes a function.
- Every foreign key is `ON DELETE RESTRICT` and sits on a new table. `ListingCheck.listingId` and the two `byId` columns are plain ids: a draft is deleted when it is accepted, and staff leave.
- `ExtraPurchase` is what Slice 10's ledger will read, one row for each sale with its price in cents. No split or fee is stored: Slice 10 sets those.
- **`ExtraPurchase.makerUserId` is the game's maker when the sale is settled.** It is copied because a maker who leaves hands their games to `ruken-custodian`, and this row can never change. It never stops an account being deleted: the purge keeps the `User` row. A payment that lands after its maker has gone says `ruken-custodian`, because Ruken holds the game by then. A game that Ruken makes itself sells nothing, so no row names one; if that ever changes, the row says the account the game is under, as for any maker.
- **What is copied is held to its source.** Where the source is one of this slice's tables, a foreign key over all the copied columns does it. Each needs a unique key on the other side that starts with that row's `id`. `makerUserId` comes from `Game`, and a checkout's price from an extra whose price can change later, so a test in Unit E1 holds those. `MembershipRefund` copies only from its charge; that its `id` is its intent's is a test in Unit I2.
- **Locks.** A foreign key locks the table it points at against writes until the file commits. The kit and store files take `Game` first and then `User`, the order in which `finishDeletion()` writes to them, so neither waits for the other in a circle. The one exception is the first purge ever of a maker with a live game, which adds the custodian's `User` row before it touches `Game`. If a migration meets that one, Postgres stops one of the two within its deadlock timeout, and nothing is half done: the purge runs again the next day, and `rollback.md` says what to do for a migration.
- `GameExtra` stands apart from `ExtraDraft` so that no read for a player can reach something unchecked, and so that a purchase always points at a row that was accepted. Each has its own unique code, and neither key sees the other, so the check of both tables in section 6.1 is code under the game's lock.
- **An older Worker is unharmed.** It knows none of these tables. `GameAchievement` gains rows, never a column. `WebhookInbox` gains rows with `provider: 'fake'`, which its CHECK already allows, and only outside production.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/slice9_membership_money.sql`, `slice9_store.sql` and `slice9_kit.sql`, run in that order. Each is one transaction: `LOCK TABLE … IN ACCESS EXCLUSIVE MODE`, a `DO` block that raises `slice9 rollback refused: "<Table>" holds rows`, then the drops, with no `CASCADE` and no `IF EXISTS`. `slice9_kit` goes last because `ExtraDraft` uses its `DraftState`.

`tests/scripts/slice9-migrations.pg.ts` follows `slice8-migrations.pg.ts` step by step, and both read their files through `tests/support/migrations.ts`:

1. Every migration before `slice9_kit`, with rows in `User`, `Game`, `GameAchievement`, `PlayerAchievement`, `PremiumMembership` and `WebhookInbox`.
2. The three new files. Every earlier table's columns, constraints and rows are unchanged.
3. The statement reader (`statementsOf`, `audit`) passes each file: creates only, each on a table the same file makes. `Game` is named before `User`.
4. Each CHECK, unique key and partial index refuses what it should: a second `open` or `paying` checkout for one person and extra, a `paying` one with no session, a `paid` one with no `paidAt`. Each foreign key over copied columns refuses another buyer, extra, game, price, member or amount.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on the four append-only tables.
6. What the Worker of one version back writes still goes in: a join, an earned achievement, a payment event.
7. Each rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, the three rollbacks leave the schema equal to step 1; the migrations then run again.
9. A held lock on `Game`, or on `User` for the money file, makes each migration give up at its 5 seconds and change nothing.

### 9.3 Leaving, purge and append-only

| Rows | When the person leaves | When a maker leaves |
|---|---|---|
| `PlayerAchievement` | deleted (as today) | stay |
| `PlayerStat`, `PlayerEvent` | deleted | stay |
| `ExtraCheckout` | `open` and `closed` ones deleted; `paying` and `paid` ones stay, because a payment may still land. A `paying` one that is refused later is deleted then | stay |
| `ExtraPurchase` | stays: a money fact against the tombstone's id | stays: buyers keep what they bought |
| `GameExtra` | — | stays, and `offAt` is set, so nothing new is sold with nobody to pay (decision 17) |
| `ExtraDraft`, `AchievementDraft` | — | deleted, for live and removed games |
| `GameSignal` | — | `stopped` is set |
| `ListingCheck`, `GameStoreOff`, `MembershipCharge`, `MembershipRefundIntent`, `MembershipRefund` | stay | stay |

Pictures: `accountFiles()` learns the keys on `GameExtra` and `ExtraDraft`, so a waiting picture on a handed-over game goes and an accepted one stays. A change that keeps its picture has the accepted extra's key on its draft, so a draft's key goes only when nothing still up, no other game and no child-safety case uses it. `heldFiles()` there checks it with the files that wait on a live game itself, its held clips and pictures. A removed game's folder goes whole, as today; What you own shows no picture. These objects are deleted before their rows, so a run that fails is finished by the next one. For that the purge first marks the maker's games under their locks (`leaveGames()`): the `waiting` extras and achievements go back to `draft` and nothing waits for staff any more, so staff can't accept one whose picture is about to go. A game off Ruken loses its `livePullId`, so taking back its take-down can't put it up empty. One that staff take down after that stops the run, and the next one deletes its files.

**The purge takes the `User` lock before any checkout**, as buying does: `finishDeletion()` locks the row right after it claims the request, with `FOR NO KEY UPDATE`, and has done since Slice 8. Without it, a purge that deletes a checkout and a press that holds the `User` row could each wait for the other. After the claim, because `cancelDeletion()` takes the request before the `User` row. Not `FOR UPDATE`, because that would also stop every insert that names the person, and an edit to their page makes one while it holds the page's lock, which Slice 8's Unit H has the purge take next.

**A game before its maker.** The purge holds the maker's games `FOR UPDATE`, and its last write changes the person's address and number, which are unique, so it waits for every row being added that names them. Staff take a game and then tell its maker, which is the same order. Whatever adds a row that names both, as a sale does, locks the game first.

The purge ships (Unit J) before any unit that lets a live member or maker write a row it must clean: J merges before E1, K1 and N. Going back past J once one of them is out needs the purge job paused first (`rollback.md`).

### 9.4 The preview seed

`scripts/seed-store.ts` **(new)**, called by one line in `scripts/seed-preview.ts`, on accounts of its own: a game with a pass and three extras, one of them out of the store; a pass whose season is over; a paid member with one charge who owns two extras, one for a game that left; a waiting extra, a sent-back one, an unfinished one and a waiting change of price; a waiting and a retired achievement; a stat and an event with 12 people; a member who cancelled with days left, and one who was refunded. The people and the two games are in `seed-preview.ts` beside the others, because its accounts, games and uploads go through its own lists. The rows have fixed ids and are **written once, in one transaction**, as Slice 8's cases are: accepting a draft deletes it, so an upsert would bring back a new extra whose code is already in the store. The seeded `ListingCheck` row says they are in, since nothing can delete it. The seed never updates or deletes through an append-only delegate; `tests/scripts/seed.test.ts` learns the four new names. No game seeded today changes, so no journey on `main` does. The live games have no clip, which keeps them out of the feed and search.

**P's step** (`seedRace`), written once under a `ListingCheck` row of its own, so a preview that had the first rows gets it too: a third game, whose store Ruken turned off, with one extra that somebody bought; an achievement sent back with a note, one that isn't finished and a change the maker hasn't sent beside one players can earn; a stopped stat with 12 people and an event with three, too few for a number; and, in the first game, a payment that was never answered. A game with nothing in its store and one its maker took off were already there. **Not seeded:** an achievement with a percent, which takes 50 players of one game; `tests/stories` draws it.

- **It doesn't go stale.** The seed runs again on a kept preview and can't change a charge. So seeded paid periods, the cancelled member's last day and the pass on sale all end in 2099, and the finished season has a fixed day in the past. The 365 days are a rule of the form and the server (section 6.1), not a CHECK, so the seed may do this. Stories show the drawn dates.
- **Its pictures are already public.** The media route knows nothing of extras until K1, so each seeded extra, waiting ones included, uses the key of a picture its own live game publishes. Two have none: the one whose game left, and the unfinished one. D to H then show real pictures.
- **For M1:** the sent-back row's reason is `something_else`, which means staff's own line in `note`, as it does for a game (`SOMETHING_ELSE` in `send-back.ts`). The row can't be changed, so a listing uses that code the same way.
- **For L1:** `[award=id]` opens the seeded waiting and retired achievements. The three that every seeded game has keep their older ids, which that address refuses, so a journey about a live one adds its own.
- **A journey that buys, cancels or refunds makes its own person**, as `tests/journeys/staff-review.pw.ts` makes its own game: a purchase or a refund can't be taken back for the next run.

## 10. Feature architecture, layers, words, rules and security invariants

```text
static/kit.js                                   new
src/params/extrastep.ts, awardstep.ts           new
src/features/games/codes.ts                     new: the code's shape, and a code made from a name
src/features/play/PlayNote.svelte               new
src/features/play/asks.ts                       new: when a game may open the buy card
src/lib/play-beat.ts                            new: how often a page says it is still played, for the play screen and Privacy
src/features/kit/                               new
  kit.ts, kit.browser.ts, ports.ts, repository.ts
  reports.ts       what a game reports, kept or not
  making.ts        achievements: draft, send, retire
  signals.ts       stats and events: list, add, stop, totals
  reporter.ts      in the browser: send, keep, send again
  test-reporter.ts in the browser, in a maker's own test: the note, and nothing sent
src/features/store/                             new
  store.ts, store.browser.ts, ports.ts
  repository.ts           players: what is on sale, ownedCodes, ownedExtras, checkouts, purchases
  selling-repository.ts   makers and Ruken: drafts, accepted extras, one store off
  shop.ts          onSale, buyStep, storeOf
  rows.ts          what the tile and the page draw, in the person's words: tileOf, pageOf
  buying.ts        open, pay, settle
  payments.ts      storePaymentsOf, and off
  fake-payments.ts
  making.ts        extras: draft, send, take off, put back
  take-home.ts     the twelve prices and what the maker gets
  StoreTile.svelte, StorePage.svelte, StoreFailed.svelte, ExtraRow.svelte, BuyFlow.svelte, ExtrasList.svelte
src/features/studio/                            new files
  StoreRoom.svelte, ExtraScreen.svelte, ExtraQuestion.svelte, DeleteExtra.svelte
  AchievementsRoom.svelte, AchievementScreen.svelte, AchievementQuestion.svelte, awards.ts, KitPage.svelte, KitSignals.svelte, kit-lines.ts
src/features/checks/listings.ts, library/listing-reasons.json      new
src/features/staff/ListingCase.svelte, PlayItYourself.svelte       new; the second is taken out of `CaseScreen.svelte`
src/features/membership/MembershipSettings.svelte, mine.ts         new
src/lib/words/store/, src/lib/words/selling/                       new: {en,index,shape}.ts each
```

**Every name this slice adds.** The files in the tree above, and the test, story and seed files that sections 9, 10 and 13 name; the thirteen tables and six enums of 9.1; and the functions `onSale`, `buyStep`, `storeOf`, `tileOf`, `pageOf`, `failedStore`, `ownedCodes`, `ownedExtras`, `extraPicture`, `storePaymentsOf`, `settle`, `takeHome`, `provenSession`, `testStore`, `testAwards`, `createTestReporter`, `keepPaymentEvent`, `takePaymentEvent`, `acceptExtra`, `acceptAchievement`, `decideListing`, `startRefund`, `finishRefund`, `finishRefunds`, `reportedNumbers`, `gameBridge().read` and `you.owned`.

**Every name that is Slice 8's** is on `main` now (see the facts above).

### Layers

B1 writes all four barrels whole, one line for each file of the tree above, and each of those files empty for the unit that fills it, as Slice 8's Unit A did for `staff`. So no later unit changes a barrel. `fake-payments.ts` is on no barrel (rule 5). `BuyFlow.svelte` and `ExtrasList.svelte` are there as `loadBuyFlow` and `loadExtrasList`, which fetch them on the tap that opens them.

`LAYERS` in `tests/architecture.test.ts` gains `src/features/kit` and `src/features/store`, in that order, between `gamefiles` and `checks`. `BARRELS` gains both.

| Feature | May import (features) | Imported by |
|---|---|---|
| `kit` | `shell` (the consent record), `record`, `accounts`, `games`, `play`, `actions` | `store`, `checks`, `studio`, `staff`, routes |
| `store` | `record`, `accounts`, `membership`, `games`, `play`, `actions`, `kit` | `checks`, `you`, `studio`, `staff`, routes |

### Words

Two areas, so a player's page never loads a maker's words: `src/lib/words/store/` (players: the tile, the page, Extras, notes, what you own, membership in Settings) and `src/lib/words/selling/` (makers and the check). Prices are written with `Intl.NumberFormat`, in US dollars. `src/lib/words/gamepage/` gains `Retired`.

### Architecture rules

1. "classifies every repository": `kit` and `store` join `exceptions`, as "A person's own reports; makers' totals" and "Own purchases; prices are public". The rule that only repositories reach Prisma, and this one, also name `src/features/store/selling-repository.ts`, by its whole path and no pattern.
2. Both feed walks refuse `features/kit`, `features/store`, `words/store` and `words/selling`.
3. `ExtraDraft` and `AchievementDraft` are read only in the function names the test lists, all for the maker, staff or the purge. `store/repository.ts`, the players' file, names neither. A player's read naming a draft table fails. A unit that adds such a function adds its name to the list. The relations are named `extraDraft` and `achievementDraft` for this, so a read through a relation is seen as well.
4. `extraPurchase.create` appears once in `src/`, in `store/repository.ts`, and only `settle` calls the function that holds it. The rule reads relations and SQL too. No file calls `update` or `delete` on `extraPurchase`, `listingCheck`, `membershipCharge` or `membershipRefund`.
5. `fake-payments.ts` is imported only by `payments.ts`, behind `root.auth.production`; the production-root test asserts `off`.
6. No `.ts` file under `src/features/store/` calls `fetch` or imports `coinflow.ts`. The Svelte pieces call Ruken's own addresses only.
7. `kit.js` names no address, cookie or storage, and is at most 2,048 B gzip. `scanFiles` finds nothing in it. Unit C holds this one in `tests/features/play/kit.test.ts`, as B1 is built without the file.
8. `kit` and `store` import only the features in the table above.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **A game can never give anyone a purchase.** The kit has no call for it, the bridge has no type for it, and only `settle` writes one, from a payment event.
2. **A game can never speak for a person.** The person is the signed-in viewer and must match the session row.
3. **A game can never touch another game.** `gameId` comes from the session row, and a code is looked up only inside it. `ruken:owned` holds only that game's codes.
4. **A game learns nothing else.** The two messages of 4.2 are the whole list, and a report's answer goes to Ruken's page, never into the frame.
5. **The price is the server's.** No request, message or query string carries one. An accepted change always raises the version, and an old version answers `changed` and takes nothing.
6. **One extra is paid for once, and every payment event is handled once**, also under two at once. A person has at most one checkout `open` or `paying` for an extra; the provider's key is that checkout's own and changes only after a definite decline; a started payment is finished before another can begin; a closed or purged checkout is never paid; and settling holds the inbox row's lock and the buyer's `User` lock before it looks, with three unique keys behind them.
7. **An event never names the buyer.** The checkout does.
8. **Only a person pays.** A game can open the card, for someone who may buy while the store is open; it cannot press Pay.
9. **Production cannot buy, and shows no price.** `off` refuses before a row is written, no player's page or answer holds an extra's price, and `/webhooks/coinflow` stays `404`.
10. **Nothing unchecked reaches a player**, by table (rule 3), and a waiting picture answers `private, no-store` with `vary: Cookie` to its maker and staff, and `404` to anyone else.
11. **Age holds in the store.** Reads and purchases use the game's own age rules.
12. **A refund never takes an extra**, and an extra is never refunded. A refund of an old payment never ends today's membership.
13. **Card details stay on the device.** Only the simulated outcome crosses the network, as `fakeCardToken` was written for.
14. **Events need the person's yes**; a maker never sees a person or a group under 10.
15. Every command: strict Origin first, limits before the transaction, `private, no-store`, or `no-store` under `/api/make`, as its other commands answer. Logs hold no code a person earned, no price and no payment id.
16. A maker changes only their own game, through `ownGameOr404`; another's answers `404`.

### State attributes (`data-state`)

| Where | States |
|---|---|
| `data-store="tile"`, `"page"` | `ready`, `none` (the page only), `paused`, `store-off`, `failed`; nothing is drawn while buying is `off`, and no tile while there is nothing in it |
| `data-extra` (one row) | `buy`, `owned`, `season-over`, `price-only` (paused, with no payment started, or the maker's own game) |
| `BuyCard` | the payment machine's states; `gone` and `paused` stand on a small card of their own |
| `data-extras` (while playing) | `loading`, `ready`, `failed` |
| `data-play-note` | `hidden`, `achievement`, `few`, `new`, `owned` |
| `data-buying` (on the play screen, while a card is up) | `resting` (a press does nothing yet), `open` |
| `data-you="owned"` | `ready`, `empty`, `failed` |
| `data-membership` | `free`, `paid`, `canceling`, `none`, `asking-cancel`, `asking-refund`, `refunded`, `busy`, `failed` |
| `data-store-room` | `ready`, `empty`, `failed`; `data-closed` is `ruken` or `notOpen` |
| `data-extra-screen` | `ready`, `saving`, `failed` |
| `data-achievements-room` | `ready`, `empty`, `failed` |
| `data-achievement-screen` | `ready`, `saving`, `failed` |
| `data-achievement-question` (`name`, `how`, `secret`) | `blank`, `ready`, `typing`, `saving`, `failed` |
| `data-kit` | `ready`, `failed` |
| `data-signals` | `empty`, `ready`, `typing`, `saving`, `failed` |
| `data-listing` (maker and staff) | `draft`, `waiting`, `sent-back`, `live`, `out`, `season-over`, `retired` |

### Keys, the pad, layouts and engines

- Four layouts in design order: 820x1180, 360x640, 844x390, 1440x900, in Chromium and macOS WebKit. The store is one column on a phone, two on a tablet and desktop. In phone landscape the buy card scrolls inside itself with Pay always in view.
- At 360 px a row keeps its name, price and button on screen with a 40-letter name.
- Keys: Tab through rows, Enter on the button, Escape closes a card and puts focus back on the button that opened it. While playing, Escape on Extras goes back one step, then to the game.
- Pad: A chooses, B goes back, the d-pad moves, Menu pauses. The control bar shows `Choose` and `Close`. Typing a card number by pad uses `GamepadKeyboard.svelte`, which `Card.svelte` already carries.
- The note never takes focus and holds still with reduced motion.

### Budgets

| Page | Today | Limit | How |
|---|---|---|---|
| `/feed` first load | about 126,700 B | 128,000 B (`FEED_SCRIPT_LIMIT`, unchanged); no unit of this slice takes it past 127,000 B | Rule 2. The unit prints the number; the expected change is 0 B |
| `/g/[slug]` first load | 189,889 B | **193,189 B** | The tile only. The server writes its words, so the store's words file isn't loaded. The store page is its own route; the buy card loads on the tap |
| `/play/[slug]` first load | 160,673 B | **163,373 B** | The bridge and the reporter only. The note loads when the first one arrives, what sends stats and events with the first of them, Extras and the buy card on the tap |
| `/kit.js` | — | **2,048 B** gzip | Unit test |
| Time to a playable game | — | no request added before the frame's address is known | The owned codes and the store are two queries of the page's own, beside the reviews; one while buying is `off` |
| Game page server work | — | one query, beside the others; none while buying is `off` | `.pg.ts` counts queries |

`tests/journeys/site/store-budget.pw.ts` (new) measures the two pages as `feed-budget.pw.ts` measures the feed. Its two numbers above are the browser's reading on `main` at `45a79036`, before any of this slice, and its two limits are that reading plus 3,300 B for the game page and 2,700 B for play. The sizes under the facts at the top are older and come from the build's import graph.

## 11. Acceptance criteria

1. A game page shows its extras, prices and what the person owns, and still loads whole when the store read fails. While buying is `off`, no player's page, answer or paused card holds a tile, a store page, a price or an Extras button, and an owner still sees their extra in What you own.
2. Two presses, two tabs, a retry after a lost answer, a price that changed before that retry or while another tab was opening, and an event sent twice each end in one payment and one purchase, with a provider that charges once for each key.
3. A request holding a price is refused by shape; an old version answers the new price and takes nothing.
4. A declined card says so and takes nothing; Try again works. A lost answer never claims that nothing was taken, and its retry never takes an amount the card did not show. Crypto has the same way out. A wrong amount says to ask Help and starts no second payment.
5. After buying in a game, the game is told within the same play and the person is back in it.
6. `kit.js` works on a page with nothing else added, does nothing outside Ruken, and a game written as the guide says still runs when it can't be loaded. Sound shows only for a game that takes it. The script line raises no flag in the file check; any other address on that host still does.
7. A message from another window, another origin, with an unknown type, a bad code or 21 a second changes nothing. A game's ask opens no card while buying is `off` or `paused`, or for someone who may not buy.
8. A report with someone else's session, an ended one or a wrong token writes nothing.
9. An achievement shows its note once, counts once, says `New` below 50 players and no percent while fewer than 10 have it, with no tester, staff or maker's play among them, and a retired one stays with its owner.
10. An event from a person who did not say yes leaves no row.
11. A maker makes and sends an extra in five steps on a 360 px phone, and the same from `npx ruken` and MCP.
12. A change waits while the old version stays on sale at the old price. Once it is accepted, a page still showing the old price buys nothing until it has shown the new one.
13. A checker sees an extra unlock and lock, and nothing is bought.
14. Taking an extra out, ending a season, cancelling, a refund, a game taken down and a maker leaving each leave a buyer's extra in What you own.
15. Cancel, keep and join again work from Settings; anyone whose paid membership has run out can join again, whether its row says `canceling`, `active` or `past_due`.
16. A membership payment is refunded once and leaves every extra. Refunding the payment for today's days ends the membership; refunding an older one does not.
17. Buying turned off stops every purchase at once, and needs two people to come back.
18. In production's `root`, no path writes an `ExtraCheckout` or an `ExtraPurchase`.
19. Each migration runs on a copy with rows and rolls back empty; each rollback refuses with rows.
20. Every new page passes axe, keys only and pad only, at four layouts in both engines, and every budget holds.

## 12. Plan: ordered PR-sized units

```mermaid
flowchart TD
  A[A Database] --> B1[B1 Folders, words, ports, rules]
  A --> B2[B2 The preview seed]
  C[C The kit and the bridge]
  B1 --> D[D The store on the game page]
  B2 --> D
  D --> E1[E1 Buying: server]
  J --> E1
  E1 --> E2[E2 Buying: the card]
  C --> F[F Achievements a game reports]
  B1 --> F
  B2 --> F
  E2 --> G[G Extras while playing]
  F --> G
  E1 --> H[H What you own]
  B1 --> I1[I1 Cancel, keep, join again]
  B2 --> I1
  I1 --> I2[I2 The refund]
  B1 --> J[J Leaving]
  J --> K1[K1 An extra: service and terminal]
  D --> K1
  K1 --> L1[L1 An achievement: service and terminal]
  F --> L1
  L1 --> M1[M1 The check]
  G --> M1
  M1 --> M2[M2 Send for a check]
  M2 --> K2[K2 An extra: Studio]
  K2 --> L2[L2 An achievement and the kit page: Studio]
  L2 --> M3[M3 The maker's test]
  M3 --> N[N Stats and events]
  G --> O1[O1 Buying off for everyone]
  H --> O2[O2 One game's store off]
  O1 --> O2
  I2 --> P[P Close]
  H --> P
  N --> P
  O2 --> P
```

**Three lanes.** Lane 1, the player: D → E1 → E2 → G → H. Lane 2, the kit and membership: C → F → I1 → I2, and N once M3 is in. Lane 3, makers and Ruken: J → K1 → L1 → M1 → M2 → K2 → L2 → M3. O1 needs only G, and O2 needs O1 and H: it writes the row that K2's Store room reads. A and C come first, then B1 and B2 side by side, and P last. At most three PRs are open at once.

**Nothing can be sent before someone can answer it.** `main` deploys by itself, so K1 and L1 ship drafts without `send`. M1 brings the check, proved on the seed's waiting items, and M2 then adds `send` to `/api/v1`, the terminal and MCP. The Studio rooms bring the browser's `send` after that, K2 for extras and L2 for achievements, so their last question works on the day they ship.

### What each unit builds on in Slice 8

**Slice 9 starts when Slice 8 has merged.** The owner's rule is that parallel builders take items of the same slice, "never items of another slice" (`owner-rules.md` line 372), in order "strictly" (line 5), and the queue row says the same. No unit below starts earlier. Starting one earlier needs the owner's word (section 15).

The table says whose Slice 8 work each unit stands on, so its builder reads that first and finds any name that landed differently.

| Unit | Slice 8 units | What it uses |
|---|---|---|
| **A, J** | A; F | the migrations it follows; `src/features/accounts/repository.ts` |
| **B1, B2** | C, M | `tests/architecture.test.ts`; the seed files after their last pass |
| **C** | none | `static/`, the bridge, the frame and the file check are in no Slice 8 unit |
| **D, E1, E2, H** | J | `switches()`, which the routes will read |
| **F, G** | D | `src/features/play/play.ts` and `repository.ts` |
| **I1, I2** | L | `membership.ts`, `refundsOf`, `fake-refunds.ts`, the refund rule and the staff's refund route |
| **K1, L1, M2** | H, E, F | `packages/ruken/`, `src/routes/api/v1/` and the media route |
| **M1** | C, D, E, I | the shell, the record in `checks`, `CaseScreen.svelte` and `ToCheck.svelte` |
| **K2, L2, M3, N** | E, F | `src/features/studio/`, `src/routes/make/`, `src/routes/api/make/` |
| **O1, O2** | G, F, L, J | `/staff/set-up` and `switches()` for O1; `AccountPage.svelte` and `CaseScreen.svelte` for O2 |
| **P** | M | the seed, `plan.md` and the feature map |

### The units

Sizes are changed lines, estimated. No unit goes over about 1,000: one that would is split where the last words of its size say.

| Unit | What | Merges after | Size; split if larger | Proof |
|---|---|---|---|---|
| **A** | Three migrations, `prisma/schema/kit.prisma` and `store.prisma` (new), additions to `membership.prisma`, relation fields, three rollback files, `slice9-migrations.pg.ts`. No code reads any of it | — | 950; rehearsal apart | the nine steps of 9.2 |
| **B1** | Both feature folders: the four barrels whole and every file they name, empty; `LAYERS`, `BARRELS`, rules 1 to 6 and 8; both words areas whole; `ports.ts`, `payments.ts` with `off` and `fake`; `take-home.ts`; `codes.ts`; `keepPaymentEvent` and `takePaymentEvent` in `membership` | A | 950; words apart | an event kept twice is one row, and two takers of one event wait for each other; the twelve take-homes; production's adapter is `off`; two keys give two payments in the fake; each rule under its mutation |
| **B2** | `scripts/seed-store.ts`, its one line in `seed-preview.ts` and its place in the two seed tests | A | 450 | the seed twice gives equal rows; a seeded change has a higher version than its accepted extra; every seeded extra's picture answers a signed-out person; nothing seeded ends before 2099 but the finished season |
| **C** | `static/kit.js`; `gameBridge().read`; `sound` through `GameFrame.svelte` and the ready lines of `PlayScreen.svelte`; `scan.ts` and the kit's address; the sample game on the kit and `previewFile()`; the tests that change with them, `play.pw.ts` too; `kit.pw.ts`; `store-budget.pw.ts` with `main`'s numbers | — | 750; budget test apart | `kit.js` in a fake window; each refusal of 4.2; ready with `sound` true, false and missing; the script line, and five addresses like it, through `scanFiles`; every play journey still green |
| **D** | `storeOf`, `onSale`, `buyStep`, `ownedCodes`; the tile and its slot files in `src/routes/g/[slug]/`; the store page with every state of 2.1; nothing at all while `off` | B1, B2 | 800; tile / page | unit test of each clause of `onSale` and each answer of `buyStep`; `.pg.ts` for age, block, take-down and one query; with `off`, the game page's data holds no extra, the store page is `404` and `ownedCodes` still answers; stories at four layouts; axe |
| **E1** | `buying.ts`; `POST /api/extras/[extra=id]/buy`; the checkouts and purchases in the players' repository | D, J | 750; settle apart | `.pg.ts` with a provider that remembers keys and counts charges: two tabs at once, a price change while an answer is lost, a checkout closed by another tab, or purged, between steps 2 and 4 and never paid, a stop after `paying`, one decline seen by two tabs, an event twice, two events for one person and extra, a wrong amount and its retry, a payment that lands after the buyer has left, one refused after the buyer's account is `deleted`, which deletes that checkout and never puts it back to `open`, an unknown session, an extra taken out mid-purchase; the checkout's price is the one of the extra's version it names; the sale names the maker the game has at settlement, and still does after that maker's game has moved to `ruken-custodian`; settling locks the game's row before it adds the sale (section 3.4), so it and a purge of that maker at once both finish; two makers buying each other's extras at once, both settled and neither stuck; no lock held during `open` or `pay`; `off` writes nothing |
| **E2** | `BuyCard.svelte` and `payment.ts` with their drawing; `BuyFlow.svelte`, with the test mode M3 turns on; the sign-in, join and age turns, for which `StoreView` in `rows.ts` gains `step`. | E1 | 700; card / turns | the machine against its drawing; an `unsure` card shows the started payment's total; crypto lost, refused and tried again, on this device and by scan; `/join`'s stories unmoved; stories of each state; journeys, keys and pad |
| **F** | `provenSession`; `kit/reports.ts` and `repository.ts`; `POST /api/play/report` for achievements; `reporter.ts`; `PlayNote.svelte`; retired ones on the game page; the player total counting `member` and `free_game` plays | B1, B2, C | 850; note apart | `.pg.ts`: another's session, an ended one, a code twice, test plays write nothing; the note at 49 and 50 players, with a maker's, a staff and a playtester's play beside them counting for nothing; journey with the sample game |
| **G** | `GET /api/games/[slug]/extras`; `ExtrasList.svelte`, drawing rows it reads or, for M3, is handed; the `extras` panel; the owned codes, by calling `ownedCodes`; `ruken:owned`, `ruken:buy` and `ruken:buy-card`; the 10-second rule and the two closed cards | E2, F | 800; list / the game's ask | a game asks and only the card opens; an ask while `off`, `paused` or by someone who may not buy opens nothing; bought in play, told in play; offline; the play budget; keys and pad |
| **H** | `ownedExtras`; `you.owned`; `OwnedScreen.svelte` with rows; the count in `YouScreen.svelte` | E1 | 350 | `.pg.ts`: a game gone, a blocked maker, an age raised, buying `off`; stories; journey |
| **I1** | `/settings/membership`; `cancel` and `keep` in `membership`; `complete()` whenever `premiumAccess` is false; the Settings row | B1, B2 | 700; service / screen | `.pg.ts` for each arrow, with two at once and pressed twice; `active`, `canceling` and `past_due` past their days each join again, once; the `past_due` line in `membership.pg.ts` turned round; a free cancel ends now; journeys |
| **I2** | The refund: `startRefund` and `finishRefund`, `fake-refunds.ts` on the two tables, the staff's refund route using it, `POST /api/membership/refund`, the question and its states, the record line | I1 | 500 | the member's rule at 12 months to the day; a cancelled member refused; an old charge refunded after rejoining free leaves today's membership; two at once make one refund; a stop between the port and the row is finished by the next try or the hourly run, with the same key; the refund's `id` is the key the provider got; a first try that answers late, after a `refused` and a new intent, leaves the new intent alone and writes nothing; no lock held during `refund`; the member is told once; extras still owned; Slice 8's staff rule counts it; `off` shows no button |
| **J** | The purge of 9.3 and `accountFiles`; its names on rule 3's list | B1 | 350 | `.pg.ts`: a buyer leaves, also with a checkout still `paying`; a purge and a press at once, neither stuck; a purge and an edit to the same person's page at once, neither stuck; a maker leaves with live and removed games, and with a change that kept its picture; nothing left that names either |
| **K1** | `store/making.ts` and `selling-repository.ts` without `send`; `extraPicture` and its line in the media route; `/api/v1/games/[game]/extras…`; the CLI, MCP and parity rows; `code` in `api.server.ts` | J, D | 850; service / terminal | `.pg.ts`: another's game, 20 extras, a code used by a draft and by an accepted extra, two drafts at once with one code, a change beside the accepted row that starts from its version; a waiting picture private, an accepted one public; the parity and pack tests; no command, route or tool named `send` |
| **L1** | `kit/making.ts` without `send`; `/api/v1/…/achievements…`; the CLI, MCP and parity rows | K1, F | 650 | `.pg.ts`: change beside the live one; a code in both tables; retire keeps earners; parity |
| **M1** | `checks/listings.ts`, `decideListing`, `acceptExtra`, `acceptAchievement`; the queue rows; `/staff/store/[listing=id]` with Locked and Unlocked; the press and its manifest file; the reasons | L1, G | 950; decide / case | on the seed's waiting items, `.pg.ts`: an old version refused, and a draft that is no longer `waiting` (section 6.3); accept writes one row and one record line, a failed line rolls back; an achievement isn't let in while `reportsOpen` says no; an accepted price change raises `GameExtra.version`, and a buy with the old one answers `changed`; a new extra keeps its draft's id once it is accepted, so an open Studio page still finds it; a job without `to_check` gets `404`; journey |
| **M1a, M1b** | M1 in two parts. **M1a**: all of it that needs no screen, which is the reasons, the rows of the queue as `checks.listings`, `checks.decideListing` and the record's sentences. **M1b**: the queue on the page, the case, its press and the manifest file, and the buy with an old version, which needs E1's buying | M1a: L1. M1b: M1a, G, E1 | 700; 750 | M1a: `tests/features/checks/listings.pg.ts`. M1b: the rest of M1's, with what a checker reads and plays in `listings.pg.ts` |
| **M2** | `send` for extras and achievements: the two services, their `/api/v1` routes, `extras send`, `achievements send`, the MCP tools and parity rows; a change to a waiting one taking it back; the Studio inbox's line about each answer; an achievement's `send` refused while `reportsOpen` says no | M1 | 600 | `.pg.ts`: a game never sent, an unfinished draft, sent twice, changed while waiting, another maker's; sent, checked and on sale from the terminal alone; one message for each answer, with why; parity and pack tests; the inbox's story |
| **K2** | The Store room, with one store off and the line of 2.3; the five questions, one extra, `/api/make/[game]/extras…` with `send`; the tile on `GameHome.svelte`; consent routes | M2 | 950; room / questions | stories of every state; a season's last day in Chicago; the journey on 360x640; `a sent-back extra tells its maker why`, which needs this room |
| **K2a, K2b** | K2 in two parts. **K2a**: the Store room, one extra, the commands, the reason one was sent back in Studio and the terminal, the inbox row that opens it, and the season's last day. **K2b**: the five questions, `Add an extra`, `Change` on each part and the tile, so nobody is led to a room with no way to add | K2a: M2. K2b: K2a | 900; 600 | K2a: the stories of `Studio/Store` and `a maker takes an extra out and puts it back`. K2b: `a maker adds a season pass and sends it for a check` |
| **K3** | Why no player sees the store, in the list of `ruken extras`, its AI tool and the API, as the Store room says it | K2b, O2 | 50 | `tests/api/v1-cli.pg.ts`; parity |
| **L2** | The Achievements room, three questions, one achievement, the kit page, their browser commands with `send`; while `reportsOpen` says no, neither the room nor the kit page offers an achievement, a stat or an event | K2 | 850; rooms / kit page | stories; the code copied is the code the server takes; every guide line runs with no kit loaded; journey |
| **L2a, L2b** | L2 in two parts. **L2a**: the Achievements room, its three questions, one achievement, their commands with `send`, the tile and the inbox row that opens one. **L2b**: the kit page with its guide lines, its tile, and `How your game tells Ruken` in the room, which opens it | L2a: K2b, M1b, N1. L2b: L2a | 950; 400 | L2a: the stories of `Studio/Achievements` and `a maker adds an achievement, sends it for a check, and retires one that is live`. L2b: every guide line runs with no kit loaded, and the code in it is one the server takes |
| **M3** | The test context on `/make/[game]/play` | L2 | 350 | no request leaves the page on a test buy; no row after it; it works while buying is `off` |
| **N1** | `signals.ts`: list, add, stop and `reportedNumbers`; `covered.ts`; the two kinds on `/api/play/report` | F, L1 | 500 | no row in production until Privacy covers it; no row without the yes, or with one from before; 20 a game; 9 people show `Fewer than 10` and 10 a number; the best value under two at once |
| **N2a** | What a game says as a stat or an event sent from the play page: `sender.ts`, `reporter.ts`, the `signals` kind on `/api/play/report`, and one line each in `GameFrame.svelte` and `PlayScreen.svelte` | N1, G | 500 | the play page's budget; an event whose answer was lost is not sent again; the highest and lowest value kept at the limit; nothing from a test play; journey |
| **N2b** | `Most earned`, `Rarest`, stats and events in Numbers, and none of it while `reportsOpen` says no | N2a, M3 | 250 | groups under 10 and a long name at the four layouts; the period; nothing in production; journey |
| **N2c** | Adding and stopping them on the kit page, which then has its row for `Events for Numbers`, and with `ruken kit`; none of it offered while `reportsOpen` says no | N2b, L2 | 350 | parity |
| **N3** | Turning "Shows what people like" off deletes the person's events: `forgetEvents`, `DELETE /api/me/events`, `shell/forget-events.ts`, Cookies, Settings and the cookie card | N2a | 500 | twice at once; with reports on their way; achievements, best values and other people's stay; a failure is told and tried again, also on the next visit and never for another account; nothing asked while `reportsOpen` says no; journey |
| **O1** | `buying` in `/staff/set-up` with `StaffAsk`, and the routes handing it on | G | 400 | off stops a purchase already on the card and a retry; back on needs a second person; `404` without the power; a payment in doubt stays `unsure`; production stays `off` |
| **O2** | `GameStoreOff` and its press; two rows on the account page | O1, H | 300 | nothing of that game is sold and what was bought stays; `404` without the power and in production; the names only after a why |
| **P** | The Privacy, switch and Cookies lines of decision 27 with the owner's one legal version, with `COVERED_SINCE` set in the same commit; `features.md` whole; `plan.md` ticks; `map/play.md`, `map/game.md`, `map/studio.md`; the last seed pass; section 13 in full | H, I2, N, O | 500 | every journey on a line; `signed.test.ts` untouched and green; `covered.test.ts` green |

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice9-migrations.pg.ts`, `tests/support/migrations.ts` | A |
| `tests/architecture.test.ts` | B1; then J, K1, L1, M1, M2, K2, L2, M3 (their own names on rule 3's list and nothing else) |
| The barrels: `src/features/store/store.ts`, `store.browser.ts`, `src/features/kit/kit.ts`, `kit.browser.ts` | B1; D adds `tileOf`, `pageOf` and `failedStore` to `store.browser.ts`, for the stories; N adds `covered.ts` and `limits.ts` to `kit.ts` |
| `src/features/store/ports.ts`, `payments.ts`, `fake-payments.ts`, `take-home.ts`; `src/features/games/codes.ts`, `games.ts`, `games.browser.ts` | B1; E1 adds `BuyAsk` and `Bought`, what the card sends and is told, to `ports.ts` |
| `src/lib/words/store/`, `src/lib/words/selling/` | B1; a later unit changes a word only with the review saying so |
| `scripts/seed-store.ts`, `scripts/seed-preview.ts`, `tests/scripts/seed.pg.ts`, `seed.test.ts` | B2, P |
| `static/kit.js`, `src/features/play/bridge.ts`, `tests/support/sample-game/`, `src/features/gamefiles/scan.ts`, `fake-github.ts`; `tests/features/play/local-gate.ts`, `bridge.test.ts`, `kit.test.ts`, `tests/features/gamefiles/scan.test.ts`, `tests/journeys/play.pw.ts`, `play-edges.pw.ts`, `store/kit.pw.ts`, `site/store-budget.pw.ts` | C |
| `src/features/play/play.browser.ts`, `ports.ts` | C, F, G (the type of `play-store`) |
| `src/features/play/GameFrame.svelte` | C, F, G, N2a, M1 |
| `src/features/play/PlayScreen.svelte` | C (the ready lines), F, G, N2a, M3 |
| `src/routes/play/[slug]/` | F, G, N2a, O |
| `src/features/play/sessions.ts`, `repository.ts`, `play.ts`, `PlayNote.svelte` | F; N2a has `startPlay` answer why someone may play |
| `src/routes/api/play/report/`, `src/features/kit/reports.ts`, `reporter.ts` | F, N |
| `src/features/kit/repository.ts` | F, L1, M1, M2, L2, N |
| `src/features/kit/making.ts` | L1, M1, M2, L2 |
| `src/features/kit/signals.ts`, `sender.ts`, `limits.ts`, `covered.ts` (P sets its day) | N |
| `src/features/play/PlayCard.svelte`, `asks.ts`, `src/features/store/ExtrasList.svelte`; `src/stories/PlayExtrasStage.svelte` | G. G also has `tests/journeys/play.pw.ts` and `store/kit.pw.ts` pass over `ruken:owned`, one line each |
| `src/routes/api/games/[slug]/extras/` | G, O |
| `src/features/store/rows.ts` | D, E2 |
| `src/features/games/GamePageScreen.svelte`; `src/features/store/StoreTile.svelte`, `StorePage.svelte`, `StoreFailed.svelte`, `ExtraRow.svelte` | D |
| `src/routes/g/[slug]/` | D, E2, O |
| `src/features/games/repository.ts` (`gamePage`), `page.ts`, `AchievementsList.svelte`, `src/lib/words/gamepage/` | F |
| `src/features/store/shop.ts` | D, E2 (`paying`), H |
| `src/features/store/repository.ts` (players) | D, E1, E2 (`paying`), H |
| `src/features/store/selling-repository.ts`, `making.ts` | K1, M1, M2, K2, M3, O |
| `src/features/store/buying.ts` | E1 |
| `src/routes/api/extras/` | E1, O |
| `src/features/store/BuyFlow.svelte`, `src/lib/ui/BuyCard.svelte`, `src/lib/machines/payment.ts`, `tests/lib/machines/arrows.test.ts`, `map/components.md` section 9; `src/stories/Buy.stories.svelte`; `src/routes/join/+layout.server.ts`, `src/features/membership/next.ts`, `src/features/games/GrownUpGate.svelte` and `src/routes/api/accounts/age-check/fake/`, each only to come back to the extra | E2 |
| `src/features/membership/repository.ts`, `membership.ts` | B1, I1, I2 |
| `src/features/membership/MembershipSettings.svelte`, `mine.ts`, `membership.browser.ts`, `fake-refunds.ts`; `src/routes/api/membership/`, `src/routes/settings/`, `src/features/accounts/settings.ts`, `SettingsScreen.svelte` | I1, I2, N3 (the cookies card) |
| `src/features/pages/CookieChoices.svelte`, `src/features/shell/forget-events.ts`, `src/routes/api/me/events/`; a line each in `src/features/shell/Frame.svelte` and `src/routes/+layout.server.ts` | N3 |
| `src/features/accounts/repository.ts`, `deletion.ts` | J |
| `src/features/you/`, `src/routes/me/owned/`, `src/routes/me/+page.server.ts` | H |
| `src/routes/media/[...key]/` | K1 |
| `packages/ruken/`, `src/routes/api/v1/`, `tests/packages/ruken-parity.test.ts` and its lists, `tests/api/v1-cli.pg.ts` | K1, L1, M2, N |
| `src/features/studio/`, `src/routes/make/`, `src/routes/api/make/`, `src/features/shell/consent-routes.ts`, `src/params/` | K2, L2, M3 (`[game]/play`), N |
| `src/features/checks/` | M1; M2 adds `listingWhy` to `listings.ts` |
| `src/features/gethelp/repository.ts` and `rules.ts`, `src/features/studio/StudioInbox.svelte` and its story, `inbox` in `src/lib/words/maker/` | M2 |
| `src/features/staff/refunds.ts`, `store/refunds.ts` and `rooms/refunds.ts`, `RefundTile.svelte`, `src/routes/api/staff/accounts/[id=id]/refund/`; the refund's part of `store/asks.ts`, `rooms/asks.ts` and `rooms/safety.ts`; the inbox's `refund` line; `src/routes/jobs/sweep-commands/` | I2 |
| The rest of `src/features/staff/`, `src/routes/staff/` and `src/routes/api/staff/`; `tests/features/staff/presses.ts` and `presses/store.ts` | M1, O |
| `docs/superpowers/features.md` | each unit, under its own sub-heading |
| `src/features/pages/legal/` (but `signed.ts`), `src/lib/words/legal/`, `plan.md`, the rest of `map/` | P |
| `src/lib/words/en.ts`, `shape.ts`, `src/features/pages/changed.ts`, `src/features/pages/legal/signed.ts`, `cloudflare/`, `wrangler.jsonc`, `.github/` | nobody, but N3's two lines `notDeleted` and `signInToDelete` in `en.ts` |

Every row is in merge order by the graph, so no two of its units are ever open at once, and no file but `features.md` is on two rows. The store has two repository files so that lane 1 has the players' and lane 3 the makers'. N and O run side by side and share no file but `features.md`. A unit that finds it needs a file its row does not give it hands the change to the unit that has it.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline; limits before the transaction; `private, no-store`; no Prisma outside a repository; layer direction; no word outside a words module; tests that fail for the right reason.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A | creates only; the triggers; each rollback refusing with rows; the partial unique index over `open` and `paying` | — |
| B1, B2 | production's adapter is `off`; each rule under its mutation; the feed's number unmoved; nothing in the seed that expires | — |
| C | exact window and origin; nothing in `kit.js` that waits on Ruken to run a game; one address let through the file check and no other; no test reaching ruken.io | the paused card with and without Sound |
| D | one `onSale` and one `buyStep` for read and purchase; no draft reachable; nothing in the page's data while `off` | tile and page against `game.html#store`; a 40-letter name at 360 |
| E1 | the lock order; `paying` never closed or replaced; `closed` or gone never paid; the key and the attempt read in step 4; the event handled once; no price from the client; no buyer from the event | — |
| E2 | nothing said to be free of charge when we don't know; the total is the started payment's | the card against `#store.buy` and each payment state; Pay in view at 844x390 |
| F | person and game from the session row; nothing kept in a test play, and no test play in the percent | the note against `#ach` and `#ach.anew`: top edge, never the middle |
| G | nothing but codes into the frame; a game cannot nag | Extras against `#extras`; back to the game in one press |
| H | a gone game, a raised age, a blocked maker | the list against `.owned` |
| I1, I2 | `complete()` for every lapsed state; the lock first in all three; one refund; a refund ending only the membership it paid for | each state against `.smem`; the questions reading calm |
| J | the `User` lock first and its strength; purge order against `RESTRICT`; a buyer's row kept with nothing personal | — |
| K1, L1, M2 | another maker's game; the accepted row unmoved by a draft; a code in either table; V1's words unchanged; no way to send before M1 | — |
| K2, L2 | the parity test; the last day in Chicago; every guide line safe with no kit | five and three questions against `#x-kind` to `#x-one` and `#a-new`; one main action a screen |
| M1, M3 | version, lock and record in one transaction; an accepted change raising the version; nothing bought in a check | the case beside the game case: Locked and Unlocked plain to a new hire |
| N | nothing kept in production before Privacy covers it; the yes read on the server, and its day; groups under 10 | Numbers with stats added, still easy to read |
| O | off before the card's Pay; two people to turn on | the switch and one game's store against `#switches` and `#game1.storeq` |
| P | the four legal values moved by the owner's yes only, and `COVERED_SINCE` in the same commit | the long reads with their new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `onSale` clause by clause; `buyStep` for each state and each answer of `mayPlay`; the kit's address in `scan.ts`; `take-home.ts` on the twelve; `codes.ts`; the payment machine; `kit.js` in a fake window; `bridge.ts`; the refund rule | pure logic |
| Route tests | every new handler: Origin, sign-in, shape, size, limit, replay, status, headers; that no answer to a stranger holds a draft; **with the `off` adapter**, that the game page, the store page, the extras list and the play page hold no extra, price or button | section 1; criteria 1 and 18 |
| Postgres (`.pg.ts`) | buying, reporting, making, deciding, cancelling, refunding, leaving | invariants 1 to 12 |
| Postgres, two at once | two purchases from two tabs; a retry against a price change; an opening tab against a price change; a purchase against a purge; two declines; one event twice; two events for one person and extra; a purchase against a take-out; two decisions; two cancels; two refunds; two bests | writes under load |
| Migration and rollback | `slice9-migrations.pg.ts` | section 9 |
| Architecture | the eight rules, each with its mutation | section 10 |
| No spend | the production-root test; a `fetch` stub that fails on any host but the app's own | Gate 3 |
| Parity | `tests/packages/ruken-parity.test.ts`, `ruken-pack.test.ts`, `ruken-v1-golden.test.ts`, `tests/api/v1-cli.pg.ts` | the terminal and MCP |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page, card and state; a keys-only and a pad-only purchase, and an extra made with keys | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts`, `store-budget.pw.ts` | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Store (slice 9)`:

- the store: `tests/journeys/store/store.pw.ts` › `a game's extras and season pass show with their prices`, `a season that ended says so`, `a game with nothing to sell has no store on its page`; `tests/journeys/site/store-budget.pw.ts` › `the game page's script stays within its limit`, `the play page's script stays within its limit`
- buying: `tests/journeys/store/buy.pw.ts` › `a member buys an extra once`, `a payment whose answer was lost is there after a reload, and is paid once`, `a payment goes on when Back leaves its page, and the extra is there`, `a second tab pays while the first one's press is on its way, and it is paid once`, `a declined card takes nothing and can be tried again`, `a card stays when the store behind it doesn't load, and pays once it does`, `a signed-out person signs in and comes back to the store`, `an extra is bought with keys alone`, `an extra is bought with a gamepad`
- playing: `tests/journeys/store/extras-playing.pw.ts` › `an extra bought while playing unlocks in the game`, `a game opens the buy card and only the person can pay`, `a game whose cards were closed twice opens no more, and Extras still sells`, `a paused game that fills the screen is taken out of it, and a press on the card starts nothing`, `a card that a game opened can't be pressed while someone still steers`, `a paused game that takes the focus gives it back to the card on top`, `someone can tab to Close while a paused game keeps taking the focus`, `a mouse that only moves keeps a card that a game opened from being pressed for three seconds at most`, `a screen reader's press is heard after a finger that went down too early`, `a game isn't told that someone owns nothing when nobody could read it`, `someone who has to join first is told that the game closes, and can stay`, `a game that asks for what this person can't buy opens nothing and hears nothing`, `buying turned off under an open card says so, and the card still closes`, `a payment whose answer was lost while playing is told in the game`, `an extra is bought while playing with keys alone, and Extras rests with no connection`, `an extra is bought while playing with a gamepad`
- the kit: `tests/journeys/store/kit.pw.ts` › `a game loads the kit from Ruken's address and its Sound button works`, `a game that never took sound shows no Sound button`, `a game made without the kit still has its Sound button, and is told only what changed`, `a game that says too much at once is heard 20 times`, `a game still plays when the kit can't be loaded`
- achievements: `tests/journeys/store/achievements.pw.ts` › `a game reports an achievement and the note shows once`, `an achievement a lost connection held back is sent after the game is closed`, `a maker who tries their own game sees the note, and nothing is kept`, `a retired achievement stays with those who earned it`
- stats and events: `tests/journeys/store/signals.pw.ts` › `a game's stats and events go in one report, and events only with the person's yes`, `turning Shows what people like off deletes the events games told us, on Cookies, in Settings and on the cookie card`
- what you own: `tests/journeys/you/owned.pw.ts` › `what you own lists each extra, also of a game that left`
- membership: `tests/journeys/store/membership.pw.ts` › `a member cancels and joins again`, `a paid member keeps their membership`, `a membership payment is refunded and extras stay`
- making: `tests/journeys/studio/extras.pw.ts` › `a maker adds a season pass and sends it for a check`, `an extra is made and sent with keys alone`, `a maker takes an extra out and puts it back`, `a sent-back extra tells its maker why`, `a maker reads why no player sees their store, and only reads it while their game is off Ruken`; `tests/journeys/studio/achievements.pw.ts` › `a maker adds an achievement, sends it for a check, and retires one that is live`; `tests/journeys/store/maker-test.pw.ts` › `a maker tries buying an extra and earning an achievement in their own game, and nothing is sent or kept`
- numbers: `tests/journeys/studio/signals.pw.ts` › `a maker sees how many people finished a level`, `a maker adds a best time on the kit page, stops it and starts it again`
- Ruken: `tests/journeys/staff/listings.pw.ts` › `a checker sees an extra unlock and accepts it`, `a checker earns an achievement in the game and sends it back with why`, `a checker is told that a game doesn't use the kit`; `tests/journeys/staff/store-off.pw.ts` › `one game's store is turned off and on`

The store hidden while buying is `off` has no journey: previews run the `fake` adapter, and only production has `off`. D's and G's tests prove it with the `off` adapter handed in, and the production-root test proves that production gets it.

Turning `buying` off and on is proved in `tests/features/staff/switches.pg.ts` (Slice 8 J's), on its own database, and in a story: a journey that turned it off on the shared preview would fail every purchase running beside it.

## 14. Plan coverage

### 14.1 The roadmap's lines

| Line in `plan.md` | Where |
|---|---|
| 164: The store on the game page: DLC, and subscriptions (a season pass bought once) | section 2; Unit D. Players see it from paid launch |
| 165: The buy card from the game page, from Extras while playing, or opened by the game; back in the game with it unlocked | sections 3 and 5; Units E1, E2, G |
| 166: Making an extra on one short form; staff check it, playing to see it unlocks | sections 6.1, 6.3; Units K1, M1, M2, K2 |
| 167: Extras, purchases and who owns what; the way a game reports an achievement | sections 3.5, 4.3, 9; Units A, E1, F |
| 168: Hooks: achievements, stats, anonymous player analytics, the buy card request, one script; `New` until about 50 | section 4; Units C, F, G, N |
| 169: Cancel and join again; no refunds for extras or passes | sections 7.2, 7.3; Units I1, I2 |
| 170: Membership in Settings: what you have, cancel, join again, the refund | sections 7.2, 7.3; Units I1, I2 |
| 431, 536: Extras button while playing, and a game opening the card | section 5; Unit G |
| 447: Achievements; `New` in the pop-up | sections 4.5, 4.6; Unit F |
| 449, 534, 535: The store, DLC and passes | section 2; Unit D |
| 507: Make store extras and achievements | sections 6.1, 6.2; Units K1, L1, M2, K2, L2 |
| 508: Achievements and stats a game reports; anonymous analytics (marked "Needs") | section 4.4; Unit N, Gate 5 |
| 533: Cancel and join again | section 7.2; Unit I1 |
| 537: Refunds only for membership | section 7.3; Unit I2 |
| 545: Making an extra (marked "Needs", drawn since in `studio.html`) | Units K1, M2, K2 |
| 617, 630: The data; a change to a live extra or achievement held for a check | section 9; Units A, K1, L1, M1, M2 |
| 667, 668: The CLI's `achievements` and `extras`, with the "you get" share | section 6.5; Units K1, L1, M2 |
| 474: Extras and passes you own | section 7.1; Unit H |
| 481: Membership in Settings | Unit I1 |
| 479: Studio inbox rows for sales | section 14.2 |
| 688: Whether extras take real money before public launch | decision 1 |

From Slice 8's section 14.2: the `buying` switch and one game's store off (Units O1 and O2); `Refunds` on real tables (Unit I2), with `coinflow` left at Gate 3.

### 14.2 Scope rulings: drawn or planned, and not built here

| Drawn or planned | Ruling |
|---|---|
| Real payments: Coinflow's form, saved cards, wallets, the webhook, `Change card`, a failed card | Out: Gate 3, one "paid launch" unit |
| **Bundles, sales, and fair prices in other countries** (`studio.html#bundle`, `#sale`, `.ctryp`; `owner-rules.md` lines 129 and 132) | Out. The owner approved the idea and the screens, and no roadmap line names them. All three only change a price, which nobody pays yet. Proposed as one unit, "Prices", after the paid-launch card. Their buttons are not drawn meanwhile. The purchase row stores the price paid, so nothing here has to be undone |
| Studio inbox: `Your sale ended`, and sales news | Out with sales. The Store room shows how many sold. Money rows are Slice 10's |
| `$389.26 to you`, `You earned`, Money in Numbers | Out → Slice 10, with the ledger |
| `Saves on every device` on the kit page | Out: planned nowhere, and it needs its own design. A game's saves stay in the browser, as now |
| Kit packages for Unity, Godot, Unreal, GameMaker and Bevy (`owner-rules.md` lines 133 and 135) | Out: five packages to publish on other companies' stores, each an account and a release. The script line works for any web export. Proposed after this slice |
| V1's protected file folder for each extra, and a signed note for a game's own server | Out: the games Worker has no database (decision 12) |
| A sweep for pictures nothing names | Later. An extra's old picture is deleted after its change is saved; when that fails, it is logged, the change stands and the file stays, which no address serves. A job would list each game's `pictures/<id>/` and delete what no row and no child-safety case names, but nothing from the last day, because an upload is stored before its row. A removed game's folder goes whole already |
| Leaderboards | After public launch (`plan.md` line 680) |
| Per-player rows under a made-up name | Out until drawn (decision 11) |
| `New DLC` notices to followers | Slice 11, with the others |
| App-store prices, `Restore purchases`, buying in the phone apps | Slice 11 |
| The staff's page for a game beyond one store's switch (`#game1`), and `SideBySide` | Out. A change shows the old and new values in the check. The rest belongs with Slice 10's money rooms |
| Payments in the staff rooms (`#pay1`) | Slice 10 |
| Gifts | After public launch |

## 15. Recommended defaults and open owner decisions

Under the overnight directive and the rule of 2026-12-17 05:42 UTC, each default below is taken; none waits for a yes, and each can be changed in code. Decision 28 is not a default but the owner's standing rule.

### Items that need the owner, by gate

| Gate | Item | Money or sign-in | What happens meanwhile |
|---|---|---|---|
| **The owner's rule on order** | Starting any Slice 9 unit before Slice 8 has merged (`owner-rules.md` lines 5 and 372) | — | Slice 9 waits |
| **Gate 1** | None | — | — |
| **Gate 2** | None | — | — |
| **Gate 3** | **Paid launch, one card**: a Coinflow merchant account; live keys and the webhook secret; opening `/webhooks/coinflow`; the hosted card form and saved cards; the real fee behind `You get about`; sales tax; the $9.99 membership; the day extras can first be bought; what to do with a person who was charged twice or the wrong amount; what What you own says while a payment is still `paying` (today it lists settled sales only, so someone may read `Nothing bought yet` just after they paid). **Before the first real payment:** the webhook is open, and `WebhookInbox` rows not yet processed are tried again by themselves, so nobody who paid waits for another press; a check shows that a database error's text carries no id to Sentry; **Check again after a reload looks the payment up by its key first**, and never pays with a way to pay the person didn't pick (the card sends a default one today, which only the fake can ignore); a wallet that was asked and hasn't answered can be left without losing its checkout and key; and **a payment still unanswered when its game is taken down or leaves is finished all the same, and its buyer is shown how it ended somewhere**, because the store that would show it is gone with the game | **MONEY, SIGN-IN** (Coinflow, Cloudflare secrets) | `fake` in previews, `off` in production |
| **Gate 3** | A real membership refund (`coinflow` in `Refunds`), and Ruken turning buying off by itself when Coinflow stops | **MONEY** | `off`; nobody has paid |
| **Gate 3** | **Before paid launch, for a paid membership:** (a) someone whose account is paused must still be able to cancel it: `hooks.server.ts` gives them no `viewer`, so today every press is a 401. (b) A cancel that arrives late can land after a Keep and undo it, so a press must say what the person was looking at, as the staff's presses do. (c) A renewal that is paid early becomes the newest payment, and it isn't for the days they are in, so the member isn't offered the one that is. (d) Asking the provider needs a time limit, for a press and for each refund in the hourly run. (e) The adapter's errors must name no payment id and no key, as they reach the logs. (f) After a renewal that was paid early goes back, `Next payment` in Settings (`renews` in `mine.ts`) may be wrong, because only the provider knows whether and when it takes the next one | — | Nobody pays, so a paused person is charged nothing and a cancel can be taken back |
| **Gate 3** | Showing the store and its prices to players before anyone can buy | — (but a price in public) | Hidden while the adapter is `off`; makers see theirs in the Studio |
| **Gate 4** | (a) Three create-only migrations on the live database. (b) A rollback file once its tables hold rows | — | (a) proceeds; (b) roll back the Worker, or fix forward |
| **Gate 5** | The staff case for an extra or achievement; the buy card's `unsure` and `askHelp` states and its test line; the kit's guide lines, and adding a stat or event there; stats and events in Numbers; the Store room's line while players can't see the store; a free member's cancel question | — | Each merges on Opus's design review |
| **Gate 6** | The Privacy lines and proposed words of decision 27 | — | They go in with the owner's one legal version, which moves the legal dates. Until then the live words stay as they are and production keeps no achievement, stat or event |
| **Gate 6, before the first real sale** | Whether a 13 to 17 year old needs a parent's tick to buy, and whether EU and UK buyers need a tick giving up their 14 days. V1's lawyer answers asked for both; V2's card draws neither. Also the Terms and the maker agreement for selling extras | **MONEY** (legal) | Nobody can buy, so nothing is owed yet |

### Decisions taken at their recommended default

1. **Extras take no real money before public launch.** It answers `plan.md` line 688 with the choice that costs nothing and can be changed by one card. Makers can still get extras checked and ready.
2. **While buying isn't open, players see no store at all**: no tile, page, price or Extras button. A price beside no way to pay would promise a sale the owner has not approved, no approved mockup draws it, and it could stay up until paid launch. Someone who owns an extra still has it, and the maker sees the store in the Studio and the test play. Showing prices earlier is the owner's choice (Gate 3).
3. **Two features, `kit` and `store`.** The map has one, `store`. What a game reports and what a person buys share no table, and two folders let two lanes run.
4. **Owning is the purchase row.** One table fewer, and no way for the two to disagree.
5. **Anyone who can play the game now can buy its extras.** V1 said members only. V2 has free games, and refusing a free game's player would be odd. An ended membership keeps its extras, and playing a members' game needs joining again.
6. **A maker can't buy their own extra.** They have the test play.
7. **A price or words that changed since the page loaded stop the purchase** and show the new ones. The version says so, and every accepted change raises it.
8. **The person comes back to the same extra after signing in, joining or the age check**, with the card open and nothing started. The approved mockup says so; V1 stopped at the store.
9. **A game asking for the card is ignored for 10 seconds after a card has gone or an ask was refused, and for the rest of the play once a person has closed two that it opened.** No source sets a number; it stops nagging without breaking a real button.
10. **Test plays, playtests and staff plays keep nothing, and count for nothing.** A percent is players who earned it out of players who played: only `member` and `free_game` plays are in either number.
11. **Makers see totals, never a row about one player.** V1 planned rows under a made-up name. No V2 screen draws them; totals keep the promise of "anonymous" more simply. Keeping one row for each person, event and day lets rows come later.
12. **An extra's files are not locked at the gate.** V1 asked for it. Someone who digs could unlock an extra in their own browser. Closing that needs a database for the games Worker, which is a new binding (Gate 2), or a new play address at each purchase, which would download the game again. Recommended: later, if a maker asks.
13. **An event needs the analytics yes; a stat and an achievement don't**, as V1 ruled: they are part of the person's own account. A yes from before the switch spoke of events isn't one. The words come first: production keeps none of the three until Privacy, the switch and Cookies cover them (section 4.3).
14. **Cancelling a free membership ends it now.** `premiumAccess` gives a beta member no paid days to run out.
15. **A member can refund the payment for the days they are in, once in 12 months, by themselves.** The mockup draws the button and no limit; this uses the staff rule's own limit. A second goes to Help, by the rule of Slice 8. A member who has cancelled is not offered it, on the screen or by the server; Help can still do it.
16. **A refund of the days someone is in now ends the membership at once**, as the mockup says. A refund of an older payment, which only staff can give, does not.
17. **When a maker's account is purged, their extras leave the store.** The game stays up and buyers keep what they have. Selling on would take money with nobody to pay.
18. **Putting an extra back needs no check.** V1 asked for one; the mockup shows none, and what goes back is what was accepted.
19. **Every change is checked, the price too**, as `#x-one` says.
20. **A decision on an extra works at once**, not on decision day.
21. **Twenty extras and a hundred achievements a game, not counting retired ones; a season of at most 365 days, in Chicago time**, sold until the end of its last day.
22. **`You get about` is `68% − 21¢`, rounded.** It gives all twelve drawn numbers exactly. The true fee is Coinflow's; one constant changes it.
23. **`Most of what you pay goes to Pixel Fern` is left out.** It is false for a 99¢ extra, where the maker gets 46¢. If the owner wants the line, it can show from $1.99 up.
24. **Buying off doesn't stop joining the free beta.** `sign_ups` does that.
25. **One game's store off uses the `reports` power**, so Checkers have it: the mockup ties it to reports.
26. **Limits**: 10 purchases a minute for each person; 60 achievements, and 60 reports of stats and events, a minute for a play; 20 kit messages a second; 60 maker changes a minute; 10 membership changes an hour.
27. **Proposed words** (Gate 6):
    - The Store room, while buying is `off`: `Players will see your store when buying opens.`
    - Studio inbox: `Frog Island passed our check` (the mockup's words for a game) and `We sent Frog Island back`. `send` with nothing to send: `There's no change to send. Change it first.`
    - A lost answer: `We couldn't tell if that went through. Check again to finish it: you won't pay twice.`, with `Check again` and `Checking`
    - Before signing in to buy: `Then Frog Island stays with your account. After you sign in, you go straight back to buying it.` (the mockup's)
    - In previews: `Pick a test card`, `A card that works`, `A card that's turned down`, `Say yes`, `Say no`
    - A wrong amount: `Something went wrong with this payment. Ask Help.`
    - Test: `This is a test. Nobody pays.`
    - A change while the card is open: `This extra changed since you opened it. Check it before you pay.` and `This isn't in the store any more.`
    - Joining first, over a game: `You have to join Ruken to buy this. Joining closes Moss Runner.` and `Stay in the game`
    - A started payment for an older version: `This extra changed after you started to pay. You pay the price from then.`
    - A check of a season that ended while it waited: `This season is already over. Send it back so its maker can pick a new last day.`
    - A check of an achievement while none can be earned: `Ruken doesn't take achievements yet. This one can wait, or you can send it back.`
    - A game its maker took off, in the Store room, on an extra and as the answer to `send`: `Your game is off Ruken, so its store is too. Put the game back first.`
    - The Store room and one extra: `No name yet`, `No picture`, `Your change`, `Delete this change`, and `Pick a day from today to a year from now.` More than 60 changes a minute: `Wait a minute and try again.`
    - The notes in a maker's own test: `Only a test. Nothing is kept.`
    - The Achievements room and one achievement: `Back to Achievements`, `Delete this achievement`, `Your change to it is deleted too.` on the card that retires one with a change beside it and in the terminal's question, the tile's `12 live · 2 waiting for a check` (drawn as `12 · 2 waiting for a check`), and `Your game is off Ruken, so nobody can check this. Put the game back first.`
    - The kit page: `Pause and sound`; its tile's `Achievements, the buy card`, or `The buy card, pause and sound` in production; `What you set up didn't load`; `Find each achievement's code` and `Find each extra's code`; `coin-keeper is an example. Put your own code there.`; the names a screen reader says for its buttons, `Guide: The buy card`, `Stop it: Best time` and `Start it again: Best time`; the notes inside two of the lines, `stop your game, or let it go on` and `turn your sound off, or on again`; and what each line is for: `Put this where a player earns it.`, `Put this on a buy button in your game. Ruken asks the player before they pay.`, `This is true once the player has it. It's false until Ruken answers, so ask each time you need to know.`, `Put this where it happens.`, `Send a score or a time as a whole number.`, `Stop your game while paused is true.` and `Turn your sound off while muted is true. Ruken shows a Sound button once your game has this line.`
    - An achievement few people have, from the 50th player on: `Fewer than 10 players have it` in the note over the game and in the terminal's list, and `Fewer than 10 have it` on the game's page, in the Achievements room and on one achievement
    - Stats and events on the kit page: `Your stats and events`, `Which is better?`, `Start it again`, `Stop Best time?` with `Nothing more is kept for it. Its numbers stay in Numbers, and you can start it again.` and `Keep it going`; and `You can't add stats and events yet.` while Ruken keeps none
    - `ruken kit`: `No stats or events yet.`, `Nothing more is kept for it. Its numbers stay in Numbers, and you can add its code again to start it again. Type its code (best-time) to go on:` and `Your game has no stat or event of that kind with that code, so nothing was changed.` An AI tool that must confirm a code now says only `Set confirm to the same code.`, because stopping one can be undone
    - A check with nothing to play: `There's no version of this game to play, so it can't go in yet. Send it back, or wait for the game's files.`
    - Free cancel: `Your membership ends now. Everything you bought stays yours. Join again any time.`
    - A refund, for the member: `Your money couldn't go back, so nothing changed. Try again later, or ask Help.`, `A refund has started, and isn't finished yet.`, `It goes back to how you paid. Another payment covers these days, so you stay a member. Extras and season passes can't be refunded.` and `Another payment covers these days, so you're still a member.`
    - A refund, for staff: `The payment couldn't go back. Ask again.` and `Their membership ends now, unless another payment covers today or later.`
    - Privacy: `What you buy. We keep what you bought, when, and what it cost. If you delete your account we keep the sale without your name, so the people who made it can be paid.`
    - Privacy: `Achievements and scores. A game can tell us what you earned, your best scores and your best times. We keep them with your account until you delete it. The maker sees only totals. Your friends can see what you just earned, unless you turn that off in Settings.`
    - Privacy: `What happens in a game. If "Shows what people like" is on, a game can tell us when something happens, like when you reach a level. We keep the game, what happened, the day and how many times, with your account. The maker sees only totals, never your name.`
    - Privacy: `Your choice is for the browser you're using. If you turn "Shows what people like" off, we stop there at once. If you're signed in, we also delete everything games told us this way about your account.`
    - The switch `Shows what people like`, in the cookie card and on Cookies: `Which screens people use, and what happens in the games you play.` Today's `never who you are` can't stay: an event is kept with the account.
    - Cookies, under `How long they last`: `Your choices are for this browser. Pick again on another phone or computer. Turning off "Shows what people like" while you're signed in also deletes what games told us happened while you played. What you earned and your best scores stay.`
    - Cookies, in the list of what Ruken keeps in the browser, because N3's mark is new there: `Deleting we still owe you. If deleting what games told us didn't finish, we remember to try again.` and `Until it's done, or you clear this browser.` In production there is none before `COVERED_SINCE` is set.
    - Both parts on deleting are true once N3 has merged (section 4.4), and only for someone signed in, which is why they say so. The commit that sets `COVERED_SINCE` needs N3 first.
    - **For the owner: people with an older yes are asked once more.** Built, and off until `COVERED_SINCE` is set. From then on an answer is saved as `v3`, and a `v2` yes to this switch counts as not answered, so the cookie card opens for them once, as it did for a `v1` yes. "Finds what breaks" keeps its answer there, and this switch starts off, as it does in Settings. A `v2` no stays a no and asks nothing.
    - **The day `COVERED_SINCE` is set**, all of this goes in one commit, after the owner's yes:
        1. The date, in `src/features/shell/consent.ts` and nowhere else, no day before the one the words go live.
        2. The Privacy, switch and Cookies lines above, with `rk_events_owed` in the list on Cookies and no `NOT LIVE YET` mark that names the store left over any of them. The words can't merge before the date, also not under a mark: `covered.test.ts` fails when they speak of games while it is `null`.
        3. `PRIVACY_CHANGED` and `COOKIES_CHANGED`, on that day or later.
        4. No test needs a new cookie. The ones that say yes to events write it with `consentValue`, so it turns into `v3` by itself. The `v2` cookies left in `telemetry.pw.ts` and `phone.ts` are an older yes, which still counts for screens, and older noes.
        5. The part of the journey `an older yes to Shows what people like is asked about once more when that switch speaks of games` in which the card opens runs only from then on, so look at it then.
    - Privacy: `What a game learns. A game can ask which of its own extras you have. It never gets your name or your account.`
28. **Slice 9 starts when Slice 8 has merged.** This is the owner's rule (`owner-rules.md` lines 5 and 372), and the queue row's. Starting a unit sooner needs the owner's word; A and C are the two that share no file with Slice 8.
29. **The file check lets the kit's own address through**, and only that one. Otherwise every maker who follows the guide would be told their game talks to a website they didn't list.
