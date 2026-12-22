# Slice 9: Store — design and plan

Roadmap "Slice 9: Store" in `docs/superpowers/plan.md` at `main` `666abd0` (lines 163–170; queue row line 235, lane 3, waits on "slice 8 merged; Store mockups approved"): the store on the game page, the buy card, Extras while playing, making an extra, achievements a game reports, the Ruken hooks, cancel and join again, and refunds for membership only. It also takes what Slice 8's section 14.2 handed on: the `buying` switch, one game's store turned off, and the store and membership parts of the staff account page.

The slice has five parts. **The store**: extras and season passes on a game's page, bought once and kept. **The kit**: one script line that lets a game report an achievement, a stat or an event, and ask Ruken to open the buy card. **Making**: a maker adds an extra or an achievement on a short form, and a person at Ruken plays it before anyone sees it. **What a person has**: the extras they own, and their membership in Settings. **Ruken's side**: the checks, the buying switch, and one game's store off.

**No money moves anywhere in this slice.** Payments are a fake adapter in local, CI and previews, and `off` in production. In production a maker can make extras and have them checked, players see them with their prices, and nobody can buy one until the owner opens paid launch.

Picture of record: `docs/mockups/player/game.html` (`#store`, `#store.buy`), `play.html` (`#extras`, `#xbuy`, `#xgame`, `#xgot`, `#ach`), `profile.html` (`.smem`, `.owned`), `studio.html` (`#r-store`, `#x-kind` to `#x-one`, `#r-ach`, `#a-new`, `#kit`) and `staff.html` (`#game1`, `#switches`). References, as `AGENTS.md` asks: the store and Extras follow Xbox Game Pass's add-on list; the buy card follows the app's own Card; the Store room follows the Studio rooms already on `main`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. The mockup's words win over any slip here. Where sources disagree or are silent, section 15 says which reading was taken; each is the owner's to overturn.

## Outcome

- **The store.** A game's page has a store tile, and `/g/<game>/store` lists its season pass and extras with prices. What a person owns says `You have this`.
- **Buying.** One card: how you pay, the total, Pay. One purchase for each person and extra, whatever is pressed twice, retried or open in two tabs. The price is worked out on the server. In production the card is not offered and the page says buying isn't open yet.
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
- `plan.md` line 688, still open: "Slice 9: whether extras take real money before public launch (membership stays $0)." **Recommended: no.** This spec is built so that the answer costs nothing (decision 1).

**`ruken.io` is live**, so Slice 8's six rules for the live database hold here unchanged: every migration strictly additive; expand, then use; no constraint or index added to a table that already exists; each migration one transaction with `SET LOCAL lock_timeout = '5s'`; each rollback file refuses while a table it drops holds a row; spend is $0.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to P: everything in this spec, with payments behind a port and its `off` or `fake` adapter | Proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **None is needed.** `kit.js` is one hand-written file; prices, dates and codes use `Intl` and the Temporal polyfill already in the app | A unit that finds it needs a package stops and asks |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, cron or secret. `static/kit.js` is served by the assets directory the app already deploys | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** a Coinflow account and its live keys, the hosted card form, saved cards, wallets, opening `/webhooks/coinflow`, any price charged to anyone, and any real refund. `CoinflowAdapter.createCheckout` keeps throwing | One owner card, "paid launch", listed in section 15. The way to build without it is the `fake` adapter |
| **Gate 4: production data** | Three create-only migrations reach the live database by the existing deploy. No backfill, no change to an existing table | Covered by the automatic deploy rule and the overnight directive, for those three files as specified here. A rollback file run against tables that hold rows is a production delete and needs the owner's word |
| **Gate 5: screens no approved mockup draws** | The staff case for an extra or achievement; the buy card's `unsure` state and its test line; the guide lines on the kit page, and adding a stat or event there; stats and events in Numbers; the price list while buying isn't open; a free member's cancel question | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy lines; the words marked "proposed" in decision 27; any change to the maker agreement or Terms for selling. **The legal dates do not move in this slice**: `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED` and `OWNER_READ` stay as they are and `tests/features/pages/signed.test.ts` stays green | Owed to the owner before Slice 12, with Slice 7's and 8's lines |
| **Unchanged** | V1's 31 migrations and every `FROM_V1` file byte-equal; no column on, and no index put on, a table an earlier migration made; `/feed`'s first load under 153,600 B; every field and word an existing `/api/v1` call answers today; the `PRIVATE` contract; `/webhooks/coinflow` answers `404`; `NoticeKind`, `GamePart` and `PlayBasis` keep their values | Tested (sections 9 and 10) |

This spec PR changes one file. It does not edit `plan.md`, `owner-rules.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-22 UTC, read only)

**This repository at `main` `666abd0`.**

- **Slice 8.** Its Units A and B are on `main` (the four migrations, `record`, the staff barrels, the door). `t3/slice8-c1-powers`, `c2-shell`, `d1-writes`, `g1-lookup`, `g2-account`, `h1-checks` and `h2-queue` are pushed and not merged. No branch is up yet for E, F, I, J, K, L or M. Where this spec names something from those branches it says so.
- **`src/features/membership/ports.ts`** has `Refunds { name: "off" | "fake" | "coinflow"; payments(userId); refund(paymentId, key) }`. Unit L of Slice 8 writes `fake-refunds.ts`, `refundsOf(root)` and the rule in `src/features/staff/refunds.ts`: a refund goes through alone when it is one payment and the member has no `refund.done` line in the record in the last 12 months.
- **`src/features/membership/payment.ts`** has `PaymentProvider`, with `amountCents: 0` and `plan: "monthly"` in its type, so it cannot price an extra. `fakeCardToken` turns a card number ending `0002` into `fake-declined`; `fake-coinflow.ts` takes crypto only with the token `approved`. `coinflow.ts` throws on `createCheckout`. `src/routes/webhooks/coinflow` answers `404` always.
- **`src/features/membership/repository.ts`** `complete()` locks the payer's `User` row `FOR UPDATE`, finds a completed intent again by `providerSessionId`, and joins again **only when the state is `ended`**. A paid membership that was cancelled stays `canceling` after its last day, so today that person could not join again. Nothing writes `canceling` yet; Unit I must fix this before it does.
- **`src/features/membership/access.ts`** `premiumAccess`: a beta member is a member only while `active`; a paid one while `active` or `canceling` and before `currentPeriodEnd`.
- **`WebhookInbox`** has a unique `deliveryId` and a CHECK allowing `stripe`, `coinflow` and `fake`. `MembershipPayment` needs Stripe ids (`NOT NULL`), so it cannot hold a payment from any other provider.
- **`src/features/play/`**: `mayPlay()` is the one rule for who may play; it refuses with `missing`, `not-out`, `sign-in`, `age-check` or `join`. `startPlay()` hands the page a session id and a token, and only the token's hash is kept. `recordBeat()` compares it in constant time and ends a session after `PLAY_SESSION_LIFE_MS`. `PlayRepository.session(id)` returns only the hash and the start.
- **`src/features/play/bridge.ts`** `gameBridge()` accepts one message, `ruken:ready`, from the frame's exact origin and window, and sends `ruken:pause`, `ruken:resume`, `ruken:restart` and `ruken:mute`. `tests/features/play/bridge.test.ts` line 14 and `tests/journeys/play-edges.pw.ts` line 41 use `ruken:achievement` as a message that must be ignored; both change in Unit C.
- **`src/features/play/gate.ts`** serves every game file with `frame-ancestors` naming only Ruken's own origin, so the only page that can hold a game is Ruken's. It sets no `script-src`, so a game may load `kit.js`.
- **`src/routes/play/[slug]/+page.svelte`** hands the reviews to the paused card through `setContext("play-reviews", …)`; `PlayCard.svelte` reads it. `play` imports no feature above it.
- **Achievements.** `GameAchievement` (unique on game and code, with `hidden` and `retired`) and `PlayerAchievement` (unique on achievement and person) are on `main`; `gamePage()` in `src/features/games/repository.ts` reads them where `retired` is false, and `achievement()` in `page.ts` gives `null` for the percent below 50 players. Nothing writes `PlayerAchievement` but the seed. `src/features/profiles/repository.ts` line 115 already shows a person's friends one achievement earned this week, never a secret or retired one, so the first real one appears there with no new code.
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
| `/feed` | 152,796 B, 804 B under its 153,600 B limit |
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
| `/g/[slug]/store` | The store page. `?buy=<code>` opens the buy card on that extra | D, E |
| `/me/owned` (on `main`, empty) | What you own | H |
| `/settings/membership` (a new section of `/settings/[section]`) | Membership | I |
| `/make/[game]/store`, `/make/[game]/store/[extra=id]`, `/make/[game]/store/[extra=id]/[step=extrastep]` | The Store room, one extra, its five questions | K |
| `/make/[game]/achievements`, `/make/[game]/achievements/[award=id]`, `…/[award=id]/[step=awardstep]` | The Achievements room, one achievement, its three questions | L |
| `/make/[game]/kit` | The Ruken kit | L |
| `/staff/store/[listing=id]` | One extra or achievement to check. Not under `/staff/games/`, where a game could be called `store` | M |
| `/kit.js` | The kit, a static file | C |

| Command | Body | Unit |
|---|---|---|
| `GET /api/games/[slug]/extras` | — | G |
| `POST /api/extras/[extra=id]/buy` | `{ method, token?, version }` | E |
| `POST /api/play/report` | `{ session, token, kind, code, value? }` | F, N |
| `POST /api/membership/cancel`, `/keep`, `/refund` | `{}` | I |
| `POST /api/make/[game]/extras`; `PATCH`, `DELETE /api/make/[game]/extras/[extra=id]`; `PUT …/picture`; `POST …/state` with `send`, `take-off`, `put-back` | the fields of 6.1 | K |
| `POST /api/make/[game]/achievements`; `PATCH`, `DELETE …/[award=id]`; `POST …/state` with `send`, `retire` | the fields of 6.2 | L |
| `POST /api/make/[game]/signals`; `DELETE …/[signal=id]` | `{ kind, code, name, lowerIsBetter? }` | N |
| `POST /api/staff/listings/[listing=id]` | `{ version, decision, reasons?, note? }` | M |
| `POST /api/staff/games/[slug]/store` | `{ off, why? }` | O |

Each `api/make` command has a twin under `/api/v1/games/[game]/`, addressed by the extra's or achievement's code. `[extra=id]`, `[award=id]`, `[signal=id]` and `[listing=id]` use the matcher on `main` (`src/params/id.ts`). `extrastep.ts` and `awardstep.ts` are new matchers. `code` is checked in `src/routes/api/v1/api.server.ts` before a key is read.

**Consent.** `src/features/shell/consent-routes.ts` gains the new `/make/[game]/…` pages in `show`. `/g/[slug]/`, `/me/`, `/settings/` and `/staff/` are covered by prefix; `/play/[slug]` stays `defer`. No new cookie. Events a game reports are kept only for a person who said yes to "Shows what people like" (section 4.4).

## 2. The store on the game page

### 2.1 What a person sees

- **The tile** (`GamePageScreen.svelte`, a new `store` snippet): `Extras from Pixel Fern`, the season pass first with its last day, then up to three extras, then `All 5 extras`. A game with no extras draws `No extras yet` / `Pixel Fern hasn't added any.`
- **The page** `/g/<game>/store`: the pass on top with `Pay once. It never renews, and it's yours to keep.`; `More extras` under it; each with its picture, name, what players get, price and one button. The last line is `Extras can't be refunded, so check before you buy.`
- **One button each**: `Buy · $2.99`, or `You have this`. A pass past its last day says `This season is over. Everyone who bought it keeps every level.` and has no button; an owner still sees `You have this`.
- **Failed**: `The store didn't load`, with Try again. The rest of the game page is not affected.

### 2.2 What is on sale

One function, `onSale(extra, game, now)` in `src/features/store/shop.ts`, decides it, and both the read and the purchase call it: the game is `live`; `offAt` is null; the pass's `lastDay` has not ended in Chicago; the game has no `GameStoreOff` row. A read touches `GameExtra`, which holds only what a person at Ruken accepted. A waiting or refused version lives in `ExtraDraft` and is never read for a player.

`storeOf(slug, viewer)` gives rows of `{ code, id, kind, name, says, picture, priceCents, version, lastDay, owned }` and one state for the store: `open`, `not-open` (the payments adapter is `off`), `paused` (Ruken turned buying off), or `store-off` (this game's store). It uses the game page's own age rule: an 18+ game's extras reach only an age-checked grown-up, and a 13 to 15 year old never sees a 16+ game's.

The game page adds one query, in the same `Promise.all` as the reviews and talks slots.

### 2.3 While buying isn't open

With the `off` adapter each row keeps its price and shows no button, and the page says once `Buying isn't open yet.` (proposed words). A game with no extras draws no store tile at all, so today's live pages do not change until a maker adds one (decision 2).

## 3. Buying

### 3.1 Who can buy

A person can buy an extra when `mayPlay()` would let them play its game now and it is not their own game. That one rule brings the sign-in, age, release and membership checks with it, and a free game's extras can be bought by anyone signed in.

| `mayPlay` says | What Buy does |
|---|---|
| `sign-in` | The sign-in card (`SignInAskCard.svelte`), with `next=/g/<game>/store` |
| `join` | `/join?next=/g/<game>/store` |
| `age-check` | The age check on `main` (`GrownUpGate.svelte`) |
| `missing`, `not-out` | No store is drawn |
| basis `own_game` | No Buy; the maker tries it in a test play (section 6.4) |

After signing in or joining, the person is back at the store, not in a purchase. An account Ruken has paused reads as signed out (Slice 8 F), so it cannot buy.

### 3.2 The card

`BuyCard.svelte` gains three lines and keeps its look: what players get, `Moss Runner opened this.`, and `This can't be refunded.` beside `Coinflow keeps your card safe.` They come in as props from `src/lib/words/store/`, because the card's own words are in `en.ts`, which gains nothing. The machine gains a way out of `offline` (`retry`, `otherCard`) and one new state, `unsure`; its drawing in `map/components.md` and `arrows.test.ts` change with it. Everything else drawn is there: Apple Pay and Google Pay, a card, `Pay with crypto` (that wording is the owner's), the total, `Paying`, declined, wallet said no.

- One main button, `Pay $2.99`.
- Paid: `Frog Island is yours`, the maker's line of what they get, `Play it now`, `Back to the store`.
- No saved cards: that needs a real provider. The mockup's `We'll keep this card for next time.` is not shown.
- While `paying` there is no close button.
- **Never say nothing was taken when we don't know.** The drawn line `No connection, so nothing was taken.` shows only when the device was offline before the request left. If the request left and no answer came back, the card is `unsure`: `We couldn't tell if that went through. Try again: you won't pay twice.` (proposed words). That retry sends the same `Idempotency-Key`; if the payment had landed, it finds it and says `Frog Island is yours`. A try after a decline sends a new key.

### 3.3 The payments port

```ts
// src/features/store/ports.ts (new)
export type Pay = { method: "card" | "apple_pay" | "google_pay" | "crypto"; token?: string };
export type PaidEvent = { deliveryId: string; sessionId: string; paymentId: string; cents: number };

export interface StorePayments {
  readonly name: "off" | "fake" | "coinflow";
  /** The provider's session for one checkout. The same checkout always gets the same session. */
  open(checkout: { id: string; cents: number }): Promise<{ sessionId: string }>;
  pay(sessionId: string, how: Pay, key: string): Promise<{ paid: PaidEvent } | { refused: "declined" | "wallet_no" | "unavailable" }>;
}
```

`storePaymentsOf(root)` picks by `root.auth.production`, as `providerOf` in `membership.ts` does: `off` in production, `fake` elsewhere. `src/features/store/fake-payments.ts` follows the rules on `main`: a card ending `0002` is declined, crypto needs `approved`, and a session and payment id are made from the checkout's own id, so paying one checkout twice gives one `deliveryId`. **`coinflow` stays a name in the type.** Its adapter is the paid-launch unit's, and nothing in this slice imports `coinflow.ts` for an extra.

`off` is refused before any row is written.

### 3.4 One purchase, whatever happens

`POST /api/extras/[extra=id]/buy`:

1. The strict Origin guard, a signed-in viewer, the shape, and the limit `api:buy:<userId>` (10 a minute).
2. **Open** (one transaction): lock the buyer's `User` row `FOR UPDATE`, as `complete()` does. Already owned: answer `yours`. Read `GameExtra` and its game again and apply `onSale` and the rule of 3.1. If `version` is not the one on the row, answer `changed` with the new price, and nothing is charged. Find the person's open `ExtraCheckout` for this extra and version, or make one with `priceCents` copied from the row; one left open on an older version is `closed` first. The request never carries a price.
3. **Pay**, outside the transaction, with the `Idempotency-Key` as the attempt's key.
4. **Settle** (one function, `settle(event)`): keep the event in `WebhookInbox` first, on its unique `deliveryId`. Then in one transaction lock the inbox row and leave if `processedAt` is set; find the checkout by `providerSessionId`, never by a user id in the event; check the amount; add the `ExtraPurchase`; mark the checkout `paid` and the event processed.

The database holds the promise, not the code around it: `ExtraPurchase` is unique on `(userId, extraId)`, on `checkoutId` and on `providerPaymentId`, and `ExtraCheckout` allows one open row for each person and extra. An event whose person already owns the extra, whose amount is wrong, or whose session nobody knows writes no purchase and keeps its reason in `WebhookInbox.error`, for a person to look at. A checkout that was open when an extra left the store, or that was closed for a newer version, still settles if its payment arrives: the person paid, so it is theirs.

`WebhookInbox` belongs to `membership`, so `membership/repository.ts` gains `keepPaymentEvent()` and `takePaymentEvent(tx, …)` (both new), and its own `receive()` calls the first.

### 3.5 Owning is the purchase row

There is no second "owned" table. A person owns an extra when an `ExtraPurchase` row says so, and that table takes no `UPDATE`, `DELETE` or `TRUNCATE`. So ownership survives a retry, a cancelled or refunded membership, an extra taken out of the store, a season's end, a game taken off or down, a block or a mute, and the maker leaving. When the buyer's own account is purged the row stays as a money fact against a tombstone nobody can sign in to, which is what Settings already says: "your saves, reviews and anything you bought are gone for good".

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
```

It sends `ruken:ready` when the page has loaded, as the sample game does by hand. A call before Ruken answers is kept and sent after. Outside Ruken every call does nothing and `owns` is false, so a game still runs from a maker's own folder. The address never changes and its messages stay version `ruken: 1`; a new kit must keep every old call working.

It posts to `window.parent` with the target `*` and accepts only messages whose `source` is `window.parent`. That is safe because the gate's `frame-ancestors` lets only Ruken hold a game, and because a message holds only codes and numbers.

### 4.2 The bridge

`gameBridge()` gains `read(event): GameMessage | null`. It keeps today's checks (exact origin, exact window, `ruken: 1`) and parses each message into a closed type or drops it:

| From the game | Fields | To the game | Fields |
|---|---|---|---|
| `ruken:ready` | — | `ruken:owned` | `codes`: this game's extras this person owns |
| `ruken:achievement` | `code` | `ruken:buy-card` | `open` |
| `ruken:stat` | `code`, `value` | `ruken:pause`, `resume`, `restart`, `mute` | as on `main` |
| `ruken:event` | `code` | | |
| `ruken:buy` | `code` | | |

A code is `^[a-z0-9]+(-[a-z0-9]+)*$`, at most 40 letters (`src/features/games/codes.ts`, new, shared by the bridge, the makers' forms and the server). A stat is a whole number between −1,000,000,000 and 1,000,000,000. The page drops anything past 20 messages a second.

**That is all a game ever gets back**: codes of its own extras, and whether the card is open. No name, id, age, country, price paid or achievement list; and no answer to a report, so a game cannot learn whether anyone is signed in or which codes exist.

### 4.3 Reporting

`POST /api/play/report` takes the play session's id and token, the kind, the code and, for a stat, a value.

- The strict Origin guard, then the shape and 1,000 bytes at most, then a signed-in viewer. The beat's exemption from Origin is not widened.
- `provenSession(input)` **(new, in `sessions.ts`)** is the token check `recordBeat()` does today, moved into one place and also returning `gameId`, `userId` and `basis`. The session's person must be the viewer. **The game and the person come from that row and never from the message.**
- Limits, keyed on the session: 60 achievements, 60 stats and 60 events a minute.
- A code the maker has not listed for that game answers `204`, the same as one kept.
- Only a `member` or `free_game` play is kept. In an `own_game`, `staff` or `playtest` play the note still shows and nothing is written, so a maker sees that it works and no count is bent (decision 10).

An achievement is added with `skipDuplicates` on the unique pair. The first time answers `{ title, percent }` for the note; every other time `204`. If the connection drops, the page keeps the unsent codes for the rest of this play and sends them when it returns.

**The known limit.** A person can call this address from their own browser and give themselves an achievement or a stat. It touches only their own row, nothing is paid for it, and no leaderboard reads it. V1 took the same view.

### 4.4 Stats and events

A maker lists what a game may report: a stat (`Best time`, lower or higher is better) or an event (`Level 3 done`). `GameSignal` holds both. They are added and stopped on the kit page, under `Events for Numbers`, or with `ruken kit add` and `kit stop`. Only the maker sees them, so no check is needed.

- **A stat** keeps one row for each person: their best value. It is part of their account, kept for everyone signed in.
- **An event** is kept only when the person said yes to "Shows what people like", read on the server from `rk_consent`. It is one row for each person, event and day with a count. No device, country, age band or time of day.
- **The maker sees totals only**: how many people, how many times, the middle value. Any group under 10 shows as `few`, as `numbers.ts` does today. No row about one person is shown, so no made-up name for them is needed (decision 11).

### 4.5 The note

`PlayNote.svelte` **(new, in `play`)**: one line at the top edge, never over the middle, never taking the focus, gone after 5 seconds, `role="status"`. An achievement: `12%` big, its name, `12% of players have it`; below 50 players `New` and `New game, so no numbers yet`. An extra just bought: `Frog Island is yours`. Two at once wait their turn.

### 4.6 A retired achievement

`gamePage()` also returns a retired one to a person who earned it, marked `Retired`; nobody else sees it and a report of its code changes nothing. The word goes in `src/lib/words/gamepage/`, not `en.ts`.

## 5. Extras while playing

- `Extras` on the paused card (`PlayCard.svelte`, a new `extras` panel) shows only when the game has something on sale or this person owns something. Offline it is dimmed.
- `/play/[slug]` hands `PlayScreen` a context, `play-store`: the owned codes, whether to show the button, and the two pieces to draw. The owned codes are one query, streamed: the game never waits for it. A failed read is tried once more, then the game is told an empty list, and buying or opening Extras reads it again.
- The panel (`ExtrasList.svelte`) reads `GET /api/games/[slug]/extras` when it opens; states: loading, ready, `Extras didn't load`. `Keep playing` is always there; `The whole store` opens the store page.
- Buy opens the buy card over the paused game. After paying, the game is told the new list and resumes with the note.
- **A game asking** (`ruken:buy`): Ruken pauses the game and opens the card with `Moss Runner opened this.` The person presses Pay on Ruken's own card, outside the game's frame, so a game can neither press it nor draw over it. The ask is ignored when a card is already open, when the code isn't on sale or is owned, and for 10 seconds after the person closed one.
- `ExtrasList` and `BuyCard` load on the tap that opens them, never with the page.

## 6. Making

### 6.1 An extra

The Store room lists what a game sells: name, kind, sold count, price, and `In the store`, `Waiting for a check`, `Sent back`, `Not finished`, `Season over` or `Out of the store`. Empty: `Nothing in the store yet`. Then `Players can't get refunds on extras, so we check each one before it goes in the store.`

Five questions, one screen each, saved at every step, `Finish later` on each:

1. **Kind**: `Something to keep`, or a season pass with `Until which day?` (31 January, 31 March, 30 June, another day; at most 365 days ahead).
2. **Name**, 40 letters. Its code is made from the name, shown to copy, and fixed once sent.
3. **What do players get?**, 300 letters, and a picture. The picture uses the path pictures use today: `pictureInfo`, `storeUpload`, `PICTURE_MAX_BYTES`, a random key.
4. **How much?**, picked from twelve prices, each with `You get about`. Nobody types a price. `takeHome(cents)` in `src/features/store/take-home.ts` is worked out, never stored.
5. **Check it, then send**: `Send for a check`.

One extra's screen: what is in the store now, its code with Copy, how many sold, `Change` for each part, and `Take it out of the store`, which works at once with an Undo; buyers keep it. `Put it back in the store` needs no check, because what goes back is what was accepted. A change is a new draft beside the accepted row: players keep seeing and buying the accepted one until a person accepts the change. At most 20 extras in a game's store, counted under the game's row lock. An extra can be sent once its game has been sent, so there is a version to play; changing one that is waiting takes it back to `Not finished`, and each send adds one to its `version`.

Not shown: `$… to you` totals (Slice 10's), and the buttons `Put things on sale`, `Make a bundle` and `See each country's price` (section 14.2).

### 6.2 An achievement, and the kit page

The Achievements room: `64%` or `New`, name, how to earn it, its code with Copy, and `Live`, `Waiting for a check`, `Not finished` or `Retired`. Three questions: name (with its code), how to earn it (80 letters), and whether it is a secret. One achievement: change its words, or `Retire`. No icons (owner's rule).

`/make/[game]/kit`: the script line with Copy, then a row each for Achievements, The buy card and Events for Numbers, saying whether the game uses it yet. `Guide` opens the one line of code for it in place, with Copy. `Saves on every device` and the engine packages are not shown (section 14.2).

Both rooms are tiles on `GameHome.svelte`.

### 6.3 The check

An extra or an achievement goes through the Check machine of `map/studio.md`: draft, waiting, accepted or sent back.

- Rows join the queue in `/staff/games`, after games. `/staff/store/[listing=id]` shows the name, picture, words, price and kind, beside the version that is out when it is a change.
- **The checker plays it.** The game runs in the frame the game case uses (`GameFrame.svelte`, with an address from `reviewLook`), with a control for `Locked` and `Unlocked`. Ruken sends the game `ruken:owned` without and then with the code, so the checker sees it unlock and lock. For an achievement, the note shows when the game reports the code. Nothing is bought and nothing is kept.
- The version played is the newest one waiting for a check, or the live one.
- **Accept** or **Send back** with reasons from a fixed list (`src/features/checks/library/listing-reasons.json`, new) and a note of up to 500 letters. Either works at once; there is no decision day, as for a change to a live game.
- An extra never holds a game's release, and a release never waits for an extra (`owner-rules.md` line 271).
- The maker sees the state and the reason on the row and on the extra's screen.

`decideListing()` in `src/features/checks/repository.ts` runs one transaction: lock the game, lock the draft, refuse an old `version`, add the `ListingCheck` row, and call `acceptExtra(tx, …)` or `acceptAchievement(tx, …)`, which write the accepted row and delete the draft; then `appendRecord(tx, …)`.

### 6.4 The maker's own test

`/make/[game]/play` is where a maker plays before sending. It gets the same `play-store` context with `test: true`: the extras are the maker's drafts as well as the accepted ones, all locked. Buying opens the same card with `This is a test. Nobody pays.` (proposed words); Pay marks it owned in this browser tab only. No request is sent and no row is written.

### 6.5 The terminal and MCP

As `plan.md` lines 667 and 668 name them, plus what the screens can do:

`ruken achievements`, `achievements add`, `achievements change`, `achievements send`, `achievements retire`; `ruken extras`, `extras add`, `extras change`, `extras picture`, `extras send`, `extras take-off`, `extras put-back`; and `ruken kit`, `kit add` and `kit stop` for stats and events. `extras` prints `You get about $1.82` beside each price. Each has its MCP tool and parity row.

## 7. What a person has

### 7.1 What you own

`/me/owned` lists every purchase, newest first: name, `Season pass` or `Extra`, the game, the day it was bought, and Play. For a game that is off Ruken: `Night Lap, not on Ruken any more`, and no Play. Under the list: `Yours on every phone, tablet and computer you sign in on.` It shows a blocked or muted maker's extras too (`owner-rules.md` line 323). A game now above the person's age is left out until they are old enough; they still own it. No sums, no receipts: those come with real money.

`OwnedScreen.svelte` takes rows; `src/features/you/you.ts` gains `owned(viewer)`, which joins `ownedExtras()` from `store` with `gameCards()`.

### 7.2 Membership in Settings

A Membership row in Settings opens `/settings/membership`.

| What they have | What it says | Buttons |
|---|---|---|
| Free member | `You're a member`, `Free in the public beta`, `After launch it's $9.99 a month. Nothing is charged unless you say yes.` | Cancel membership |
| Paid member (previews only) | `$9.99 a month`, the next payment's day | Ask for your money back; Cancel membership |
| Cancelled, days left | `You're a member until 11 January`, `Nothing more is charged. Everything you bought stays yours.` | Keep my membership |
| Not a member | `Join Ruken to play` | Join Ruken, or Join again |

- **Cancel** asks once. A paid one goes `canceling` until `currentPeriodEnd`. A free one has no paid days left, so it ends now, and the question says so: `Your membership ends now. Everything you bought stays yours. Join again any time.` (proposed words).
- **Keep my membership** puts `canceling` back to `active` while the days last.
- **Join again** is `/join`, as for a new member. `complete()` treats a `canceling` membership past its last day as ended (the gap in the facts above).
- Extras, saves, reviews and achievements are untouched by every arrow here.

`Restore purchases`, `Change card`, a failed card and the app-store rows are not drawn: they need Slice 11 or real money.

### 7.3 The refund: membership only

- `Only membership can be refunded. Extras and season passes can't.` No address, command or staff press refunds an extra.
- A member may take back **the payment for the days they are in now, once in 12 months** (decision 15). The button is there only then, so nobody is asked and refused.
- `POST /api/membership/refund` finds the payment itself: the request names none.
- One function, `refundMembership()` **(new, in `membership.ts`)**, does the work for the member and for Slice 8's staff press alike. It checks the payment under the `User` row's lock; calls the port with a key made from the payment's own id, so two tabs or a retry are one refund; then in one transaction adds the `MembershipRefund` row and ends the membership. If the Worker stops between the two, the next try gets `already` from the port and finishes the job.
- The member's own refund writes a `refund.done` record line with `actor: "system"` in that transaction, so Slice 8's rule counts it when Help is asked for a second one. A staff refund writes the presser's line, as Slice 8 has it.
- Unit I2 moves `fake-refunds.ts` from its seeded list to `MembershipCharge` and `MembershipRefund`, and points the staff press at `refundMembership()`. **Production keeps `off`**, whose `payments()` is empty, so the button is never there.

## 8. Ruken's side

- **The `buying` switch** joins `/staff/set-up`. Off is one press with a reason; back on needs a second person, through `StaffAsk`, as `#switches` says. The route reads `switches()` and hands the store `paused`; members see `Buying is off for a bit.` It stops every purchase of an extra. It does not stop joining the free beta, which buys nothing and has its own switch, `sign_ups`.
- **One game's store off**: on the staff's page for a game, `Turn its store off` with a reason, and back on. `GameStoreOff` holds one row while it is off. Players see the extras they own; the maker's Store room says `Your store is off while we look at reports.` Power: `reports`.
- **The account page** (Slice 8's `AccountPage.svelte`) gains two rows: how many extras the person owns, and the membership's state. The extras' names open with the other personal details, behind its WhyGate. No price or payment is shown; Slice 10's money rooms are for that.
- Ruken turning buying off by itself when Coinflow stops answering comes with Coinflow (Gate 3).

New record actions: `listing.accept`, `listing.send_back`, `game.store_off`, `game.store_on`, and the switch's own two. Their rows go in `tests/features/staff/presses/store.ts` (new), joined by one line in `presses.ts`.

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Three folders, all in Unit A, after `20261223090300_slice8_desk`. Each opens `BEGIN; SET LOCAL lock_timeout = '5s';` and ends `COMMIT;`. Each only creates.

**`20261224090000_slice9_kit`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `AchievementDraft` | `id`, `gameId`, `achievementId?`, `code`, `title`, `description`, `hidden`, `state` (`DraftState`: `draft`, `waiting`, `sent_back`), `version`, `sentAt?`, `createdAt`, `updatedAt` | unique `(gameId, code)`; unique `achievementId`; CHECK lengths and the code's shape; CHECK `sentAt` set unless `draft` |
| `GameSignal` | `id`, `gameId`, `kind` (`SignalKind`: `stat`, `event`), `code`, `name`, `lowerIsBetter`, `stopped`, `createdAt` | unique `(gameId, kind, code)`; CHECK code and name |
| `PlayerStat` | `signalId`, `userId`, `best`, `at` | primary key `(signalId, userId)`; CHECK `best` in range; index `userId` |
| `PlayerEvent` | `signalId`, `userId`, `day`, `times` | primary key `(signalId, userId, day)`; CHECK `times > 0`; index `userId` |

**`20261224090100_slice9_store`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `GameExtra` | `id`, `gameId`, `code`, `kind` (`ExtraKind`: `keep`, `pass`), `name`, `says`, `priceCents`, `pictureKey?`, `lastDay?`, `version`, `position`, `offAt?`, `acceptedAt`, `createdAt`, `updatedAt` | unique `(gameId, code)`; CHECK `priceCents` in the twelve; CHECK `lastDay` set exactly for a `pass`; index `(gameId, position)` |
| `ExtraDraft` | `id`, `gameId`, `extraId?`, `code`, `kind`, `name`, `says`, `priceCents?`, `pictureKey?`, `lastDay?`, `state`, `version`, `sentAt?`, `createdAt`, `updatedAt` | unique `(gameId, code)`; unique `extraId`; CHECK a sent one has every part |
| `ExtraCheckout` | `id`, `userId`, `extraId`, `extraVersion`, `priceCents`, `provider`, `providerSessionId`, `state` (`ExtraCheckoutState`: `open`, `paid`, `closed`), `openedAt`, `paidAt?` | unique `providerSessionId`; unique `(userId, extraId)` where `state = 'open'`; CHECK `provider` in `coinflow`, `fake` |
| `ExtraPurchase` | `id`, `userId`, `extraId`, `gameId`, `checkoutId`, `provider`, `providerPaymentId`, `priceCents`, `boughtAt` | unique `(userId, extraId)`, `checkoutId`, `providerPaymentId`; triggers refuse `UPDATE`, `DELETE` and `TRUNCATE`; index `(gameId, boughtAt)` |
| `ListingCheck` | `id`, `gameId`, `kind` (`ListingKind`: `extra`, `achievement`), `listingId`, `code`, `version`, `decision` (`ListingDecision`: `accepted`, `sent_back`), `reasons`, `note?`, `byId`, `at` | unique `(listingId, version)`; the same triggers; CHECK `note` 500 |
| `GameStoreOff` | `gameId`, `why`, `byId`, `at` | primary key `gameId` |

**`20261224090200_slice9_membership_money`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `MembershipCharge` | `id`, `userId`, `provider`, `providerPaymentId`, `cents`, `periodStart`, `periodEnd`, `paidAt` | unique `providerPaymentId`; triggers; CHECK `cents > 0`; index `(userId, paidAt)` |
| `MembershipRefund` | `id`, `chargeId`, `userId`, `cents`, `at` | unique `chargeId`; triggers; index `(userId, at)` |

- Every foreign key is `ON DELETE RESTRICT` and sits on a new table. `ListingCheck.listingId` and the two `byId` columns are plain ids: a draft is deleted when it is accepted, and staff leave.
- `ExtraPurchase` is what Slice 10's ledger will read, one row for each sale with its price in cents. No split or fee is stored: Slice 10 sets those.
- `GameExtra` stands apart from `ExtraDraft` so that no read for a player can reach something unchecked, and so that a purchase always points at a row that was accepted.
- **An older Worker is unharmed.** It knows none of these tables. `GameAchievement` gains rows, never a column. `WebhookInbox` gains rows with `provider: 'fake'`, which its CHECK already allows, and only outside production.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/slice9_membership_money.sql`, `slice9_store.sql` and `slice9_kit.sql`, run in that order. Each is one transaction: `LOCK TABLE … IN ACCESS EXCLUSIVE MODE`, a `DO` block that raises `slice9 rollback refused: "<Table>" holds rows`, then the drops, with no `CASCADE` and no `IF EXISTS`. `slice9_kit` goes last because `ExtraDraft` uses its `DraftState`.

`tests/scripts/slice9-migrations.pg.ts` follows `slice8-migrations.pg.ts` step by step:

1. Every migration up to `20261223090300_slice8_desk`, with rows in `User`, `Game`, `GameAchievement`, `PlayerAchievement`, `PremiumMembership` and `WebhookInbox`.
2. The three new files. Every earlier table's columns, constraints and rows are unchanged.
3. The statement reader (`statementsOf`, `audit`) passes each file: creates only, each on a table the same file makes.
4. Each CHECK, unique key and partial index refuses what it should.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on the four append-only tables.
6. The Worker at `666abd0`'s own queries still run: a join, a game page, an achievement read.
7. Each rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, the three rollbacks leave the schema equal to step 1; the migrations then run again.
9. A held lock on `Game` makes the migration fail within 5 seconds and change nothing.

### 9.3 Leaving, purge and append-only

| Rows | When the person leaves | When a maker leaves |
|---|---|---|
| `PlayerAchievement` | deleted (as today) | stay |
| `PlayerStat`, `PlayerEvent` | deleted | stay |
| `ExtraCheckout` | unpaid ones deleted; paid ones stay | stay |
| `ExtraPurchase` | stays: a money fact against the tombstone's id | stays: buyers keep what they bought |
| `GameExtra` | — | stays, and `offAt` is set, so nothing new is sold with nobody to pay (decision 17) |
| `ExtraDraft`, `AchievementDraft` | — | deleted, for live and removed games |
| `GameSignal` | — | `stopped` is set |
| `ListingCheck`, `GameStoreOff`, `MembershipCharge`, `MembershipRefund` | stay | stay |

Pictures: `accountFiles()` learns the keys on `GameExtra` and `ExtraDraft`, so a waiting picture on a handed-over game goes and an accepted one stays. A removed game's folder goes whole, as today; What you own shows no picture. Objects are deleted before the rows, as now.

The purge ships (Unit J) before any unit that lets a live member or maker write a row it must clean.

### 9.4 The preview seed

`scripts/seed-store.ts` **(new)**, called by one line in `scripts/seed-preview.ts`, on accounts of its own: a game with a pass and three extras, one of them out of the store; a pass whose season is over; a member who owns two extras, one for a game that left; a waiting extra, a sent-back one and an unfinished one; a waiting and a retired achievement; a stat and an event with 12 people; a paid member with one charge, one who cancelled with days left, and one who was refunded. It upserts by fixed ids and never updates or deletes through an append-only delegate; `tests/scripts/seed.test.ts` learns the four new names. No game seeded today changes, so no journey on `main` does.

## 10. Feature architecture, layers, words, rules and security invariants

```text
static/kit.js                                   new
src/params/extrastep.ts, awardstep.ts           new
src/features/games/codes.ts                     new: the code's shape, and a code made from a name
src/features/play/PlayNote.svelte               new
src/features/kit/                               new
  kit.ts, kit.browser.ts, ports.ts, repository.ts
  reports.ts       what a game reports, kept or not
  making.ts        achievements: draft, send, retire
  signals.ts       stats and events: list, stop, totals
  reporter.ts      in the browser: send, keep, send again
src/features/store/                             new
  store.ts, store.browser.ts, ports.ts, repository.ts
  shop.ts          onSale, storeOf, ownedExtras
  buying.ts        open, pay, settle
  payments.ts      storePaymentsOf, and off
  fake-payments.ts
  making.ts        extras: draft, send, take off, put back
  take-home.ts     the twelve prices and what the maker gets
  StoreTile.svelte, StorePage.svelte, ExtraRow.svelte, BuyFlow.svelte, ExtrasList.svelte
src/features/studio/                            new files
  StoreRoom.svelte, ExtraScreen.svelte, ExtraQuestion.svelte
  AchievementsRoom.svelte, AchievementScreen.svelte, AchievementQuestion.svelte, KitPage.svelte
src/features/checks/listings.ts, library/listing-reasons.json      new
src/features/staff/ListingCase.svelte                              new
src/features/membership/MembershipSettings.svelte                  new
src/lib/words/store/, src/lib/words/selling/                       new: {en,index,shape}.ts each
```

**Every name this slice adds.** The files in the tree above, and the test, story and seed files that sections 9, 10 and 13 name; the twelve tables and six enums of 9.1; and the functions `onSale`, `storeOf`, `ownedExtras`, `storePaymentsOf`, `settle`, `takeHome`, `provenSession`, `keepPaymentEvent`, `takePaymentEvent`, `acceptExtra`, `acceptAchievement`, `decideListing`, `refundMembership`, `gameBridge().read` and `you.owned`.

**Every name that is Slice 8's and not on `main` yet.** On its open branches: `staffLoad`, `staffPress`, the powers in `jobs.ts`, `AccountPage.svelte`. In its spec only: `refundsOf`, `fake-refunds.ts`, `src/features/staff/refunds.ts`, `switches()`, `/staff/set-up` and `tests/features/staff/switches.pg.ts`. If one lands under another name, the unit that uses it follows the code.

### Layers

`LAYERS` in `tests/architecture.test.ts` gains `src/features/kit` and `src/features/store`, in that order, between `gamefiles` and `checks`. `BARRELS` gains both.

| Feature | May import (features) | Imported by |
|---|---|---|
| `kit` | `record`, `accounts`, `games`, `play`, `actions` | `store`, `checks`, `studio`, `staff`, routes |
| `store` | `record`, `accounts`, `membership`, `games`, `play`, `actions`, `kit` | `checks`, `you`, `studio`, `staff`, routes |

### Words

Two areas, so a player's page never loads a maker's words: `src/lib/words/store/` (players: the tile, the page, Extras, notes, what you own, membership in Settings) and `src/lib/words/selling/` (makers and the check). Prices are written with `Intl.NumberFormat`, in US dollars. `src/lib/words/gamepage/` gains `Retired`.

### Architecture rules

1. "classifies every repository": `kit` and `store` join `exceptions`, as "A person's own reports; makers' totals" and "Own purchases; prices are public".
2. Both feed walks refuse `features/kit`, `features/store`, `words/store` and `words/selling`.
3. `ExtraDraft` and `AchievementDraft` are read only in the function names the test lists, all for the maker or staff. A player's read naming a draft table fails.
4. `extraPurchase.create` appears once in `src/`, inside `settle`. No file calls `update` or `delete` on `extraPurchase`, `listingCheck`, `membershipCharge` or `membershipRefund`.
5. `fake-payments.ts` is imported only by `payments.ts`, behind `root.auth.production`; the production-root test asserts `off`.
6. No `.ts` file under `src/features/store/` calls `fetch` or imports `coinflow.ts`. The Svelte pieces call Ruken's own addresses only.
7. `kit.js` names no address, cookie or storage, and is under 2,048 B gzip.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **A game can never give anyone a purchase.** The kit has no call for it, the bridge has no type for it, and only `settle` writes one, from a payment event.
2. **A game can never speak for a person.** The person is the signed-in viewer and must match the session row.
3. **A game can never touch another game.** `gameId` comes from the session row, and a code is looked up only inside it. `ruken:owned` holds only that game's codes.
4. **A game learns nothing else.** The two messages of 4.2 are the whole list, and a report's answer goes to Ruken's page, never into the frame.
5. **The price is the server's.** No request, message or query string carries one. An old version answers `changed` and takes nothing.
6. **Every payment event is handled once**, by the inbox row's lock and three unique keys, also under two at once.
7. **An event never names the buyer.** The checkout does.
8. **Only a person pays.** A game can open the card; it cannot press Pay.
9. **Production cannot buy.** `off` refuses before a row is written, and `/webhooks/coinflow` stays `404`.
10. **Nothing unchecked reaches a player**, by table (rule 3), and a waiting picture answers `private, no-store` with `vary: Cookie` to its maker and staff, and `404` to anyone else.
11. **Age holds in the store.** Reads and purchases use the game's own age rules.
12. **A refund never takes an extra**, and an extra is never refunded.
13. **Card details stay on the device.** Only the simulated outcome crosses the network, as `fakeCardToken` was written for.
14. **Events need the person's yes**; a maker never sees a person or a group under 10.
15. Every command: strict Origin first, limits before the transaction, `private, no-store`. Logs hold no code a person earned, no price and no payment id.
16. A maker changes only their own game, through `ownGameOr404`; another's answers `404`.

### State attributes (`data-state`)

| Where | States |
|---|---|
| `data-store="tile"`, `"page"` | `ready`, `none`, `not-open`, `paused`, `store-off`, `failed` |
| `data-extra` (one row) | `buy`, `owned`, `season-over`, `not-open` |
| `BuyCard` | the payment machine's states |
| `data-extras` (while playing) | `loading`, `ready`, `failed` |
| `data-play-note` | `hidden`, `achievement`, `new`, `owned` |
| `data-you="owned"` | `ready`, `empty`, `failed` |
| `data-membership` | `free`, `paid`, `canceling`, `none`, `asking-cancel`, `asking-refund`, `refunded`, `busy`, `failed` |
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
| `/feed` first load | 152,796 B | 153,600 B (unchanged) | Rule 2. The unit prints the number; the expected change is 0 B |
| `/g/[slug]` first load | 214,765 B | **218,000 B** | The tile and its words only. The store page is its own route; the buy card loads on the tap |
| `/play/[slug]` first load | 183,331 B | **186,000 B** | The bridge, the note and the reporter only. Extras and the buy card load on the tap |
| `/kit.js` | — | **2,048 B** | Unit test |
| Time to a playable game | — | no request added before the frame's address is known | The owned codes are streamed |
| Game page server work | — | one query, beside the others | `.pg.ts` counts queries |

`tests/journeys/site/store-budget.pw.ts` (new) measures the two pages as `feed-budget.pw.ts` measures the feed. The numbers above come from the build's import graph, so Unit C prints the browser's reading on `main` first; if it differs, the limit becomes that reading plus 3,300 B for the game page and 2,700 B for play.

## 11. Acceptance criteria

1. A game page shows its extras, prices and what the person owns, and still loads whole when the store read fails.
2. Two presses, two tabs, a retry after a lost connection and an event sent twice each end in one purchase.
3. A request holding a price is refused by shape; an old version answers the new price and takes nothing.
4. A declined card says so and takes nothing; Try again works. A lost answer never claims that nothing was taken.
5. After buying in a game, the game is told within the same play and the person is back in it.
6. `kit.js` works on a page with nothing else added, and does nothing outside Ruken.
7. A message from another window, another origin, with an unknown type, a bad code or 21 a second changes nothing.
8. A report with someone else's session, an ended one or a wrong token writes nothing.
9. An achievement shows its note once, counts once, says `New` below 50 players, and a retired one stays with its owner.
10. An event from a person who did not say yes leaves no row.
11. A maker makes and sends an extra in five steps on a 360 px phone, and the same from `npx ruken` and MCP.
12. A change waits while the old version stays on sale at the old price.
13. A checker sees an extra unlock and lock, and nothing is bought.
14. Taking an extra out, ending a season, cancelling, a refund, a game taken down and a maker leaving each leave a buyer's extra in What you own.
15. Cancel, keep and join again work from Settings; a paid member who cancelled can join again after the last day.
16. A membership payment is refunded once, ends the membership and leaves every extra.
17. Buying turned off stops every purchase at once, and needs two people to come back.
18. In production's `root`, no path writes an `ExtraCheckout` or an `ExtraPurchase`.
19. Each migration runs on a copy with rows and rolls back empty; each rollback refuses with rows.
20. Every new page passes axe, keys only and pad only, at four layouts in both engines, and every budget holds.

## 12. Plan: ordered PR-sized units

```mermaid
flowchart TD
  A[A Database] --> B[B Folders, words, ports, seed]
  C[C The kit and the bridge]
  B --> D[D The store on the game page]
  D --> E[E Buying]
  C --> F[F Achievements a game reports]
  B --> F
  E --> G[G Extras while playing]
  F --> G
  E --> H[H What you own]
  B --> I1[I1 Cancel, keep, join again]
  I1 --> I2[I2 The refund]
  A --> J[J Leaving]
  J --> K1[K1 An extra: service and terminal]
  D --> K1
  K1 --> K2[K2 An extra: Studio]
  K2 --> L1[L1 An achievement: service and terminal]
  F --> L1
  L1 --> L2[L2 An achievement and the kit page: Studio]
  L2 --> M1[M1 The check]
  M1 --> M2[M2 The maker's test]
  G --> M2
  L2 --> N[N Stats and events]
  M1 --> O[O Ruken's switches]
  E --> O
  I2 --> P[P Close]
  H --> P
  N --> P
  M2 --> P
  O --> P
```

**Three lanes.** Lane 1, the player: D → E → G → H. Lane 2, the kit and membership: C → F → I1 → I2 → N. Lane 3, makers and Ruken: J → K1 → K2 → L1 → L2 → M1 → M2 → O. A and B come first and P last. At most three PRs are open at once.

### What each unit waits for in Slice 8

| Unit | Waits for in Slice 8 | Why |
|---|---|---|
| **A** | nothing: its Unit A is on `main` | new files, and relation fields in `prisma/schema/` |
| **C** | nothing | `bridge.ts` and `static/` are in no Slice 8 unit |
| **B** | **C**; and not while **M** is open | `tests/architecture.test.ts` is C's; the seed files are M's last pass |
| **D, E, H, I1** | nothing more than B | no shared file, but `membership.ts`, where Slice 8's L adds one export beside I1's lines |
| **F, G** | **D** | `src/features/play/play.ts` and `repository.ts` |
| **I2** | **L** | `refundsOf`, `fake-refunds.ts` and the refund rule |
| **J** | **F** | `src/features/accounts/repository.ts` |
| **K1, L1** | **F** | `packages/ruken/` and `src/routes/api/v1/`: H, E, then F; the media route is H's |
| **K2, L2, N** | **F** | `src/features/studio/`, `src/routes/make/`, `src/routes/api/make/`: E, then F |
| **M1** | **C, D, E, I** | the shell, the record in `checks`, and `CaseScreen.svelte` and `ToCheck.svelte`, which I changes last |
| **M2** | nothing more than M1 and G | the test play is theirs by then |
| **O** | **G, F, L, J** | `AccountPage.svelte`; `/staff/set-up` and `switches()` |
| **P** | **M** | the seed, `plan.md` and the feature map |

So **A and C can start today; B follows Slice 8's C, and D, E, H and I1 follow B.** Lane 3 cannot start before Slice 8's F.

### The units

Sizes are changed lines, estimated.

| Unit | What | Merges after | Size; split if larger | Proof |
|---|---|---|---|---|
| **A** | Three migrations, `prisma/schema/kit.prisma` and `store.prisma` (new), additions to `membership.prisma`, relation fields, three rollback files, `slice9-migrations.pg.ts`. No code reads any of it | — | 950; rehearsal apart | the nine steps of 9.2 |
| **B** | Both feature folders with empty barrels; `LAYERS`, `BARRELS`, rules 1 to 7; both words areas whole; `ports.ts`, `payments.ts` with `off` and `fake`; `take-home.ts`; `codes.ts`; `scripts/seed-store.ts` and its place in the seed tests | A | 950; seed apart | the twelve take-homes; production's adapter is `off`; each rule under its mutation; the seed twice gives equal rows |
| **C** | `static/kit.js`; `gameBridge().read`; the sample game on the kit; the two tests that used `ruken:achievement` as unknown; `store-budget.pw.ts` with `main`'s numbers | — | 500 | `kit.js` in a fake window; each refusal of 4.2; every play journey still green |
| **D** | `storeOf`, `onSale`; the tile and its slot files in `src/routes/g/[slug]/`; the store page with every state of 2.1 and 2.3 | B | 800; tile / page | unit test of each clause of `onSale`; `.pg.ts` for age, block, take-down and one query; stories at four layouts; axe |
| **E** | `buying.ts`; `POST /api/extras/[extra=id]/buy`; `keepPaymentEvent` and `takePaymentEvent`; `BuyCard.svelte` and `payment.ts`; `BuyFlow.svelte`; the sign-in, join and age turns | D | 950; server / card | `.pg.ts`: two at once, an event twice, a wrong amount, an unknown session, an extra taken out mid-purchase; route tests of every refusal; `off` writes nothing; journeys |
| **F** | `provenSession`; `kit/reports.ts` and `repository.ts`; `POST /api/play/report` for achievements; `reporter.ts`; `PlayNote.svelte`; retired ones on the game page | B, C | 800 | `.pg.ts`: another's session, an ended one, a code twice, test plays write nothing; the pop at 49 and 50 players; journey with the sample game |
| **G** | `GET /api/games/[slug]/extras`; `ExtrasList.svelte`; the `extras` panel; `ruken:owned`, `ruken:buy` and `ruken:buy-card`; the 10-second rule | E, F | 800 | a game asks and only the card opens; bought in play, told in play; offline; the play budget; keys and pad |
| **H** | `ownedExtras`; `you.owned`; `OwnedScreen.svelte` with rows | E | 350 | `.pg.ts`: a game gone, a blocked maker, an age raised; stories; journey |
| **I1** | `/settings/membership`; `cancel` and `keep` in `membership`; `complete()` after the last day; the Settings row | B | 650 | `.pg.ts` for each arrow, with two at once; a free cancel ends now; join again adds one `MembershipStart`; journeys |
| **I2** | The refund: `refundMembership`, `fake-refunds.ts` on the two tables, the staff press using it, `POST /api/membership/refund`, the question and its states, the record line | I1 | 450 | the rule at 12 months to the day; two at once make one refund; a stop between the port and the row is finished by the next try; extras still owned; Slice 8's staff rule counts it; `off` shows no button |
| **J** | The purge of 9.3 and `accountFiles` | A | 350 | `.pg.ts`: a buyer leaves, a maker leaves with live and removed games; nothing left that names either |
| **K1** | `store/making.ts`; pictures through the media route; `/api/v1/games/[game]/extras…`; the CLI, MCP and parity rows; `code` in `api.server.ts` | J, D | 950; service / terminal | `.pg.ts`: another's game, 20 extras, a code used twice, a change beside the accepted row; the parity and pack tests |
| **K2** | The Store room, the five questions, one extra, `/api/make/[game]/extras…`; the tile on `GameHome.svelte`; consent routes | K1 | 950; room / questions | stories of every state; a season's last day in Chicago; the journey on 360x640 |
| **L1** | `kit/making.ts`; `/api/v1/…/achievements…`; the CLI, MCP and parity rows | K2, F | 700 | `.pg.ts`: change beside the live one; retire keeps earners; parity |
| **L2** | The Achievements room, three questions, one achievement, the kit page, their browser commands | L1 | 850; rooms / kit page | stories; the code copied is the code the server takes; journey |
| **M1** | `checks/listings.ts`, `decideListing`; the queue rows; `/staff/store/[listing=id]` with Locked and Unlocked; the press and its manifest file; the reasons | L2 | 950; decide / case | `.pg.ts`: an old version refused, accept writes one row and one record line, a failed line rolls back; a job without `to_check` gets `404`; journey |
| **M2** | The test context on `/make/[game]/play` | M1, G | 350 | no request leaves the page on a test buy; no row after it |
| **N** | `signals.ts`; the two kinds on `/api/play/report`; adding and stopping them on the kit page and with `ruken kit`; `Most earned`, `Rarest`, stats and events in Numbers | L2, J | 800; report / Numbers | no row without the yes; 9 people show `few` and 10 a number; the best value under two at once |
| **O** | `buying` in `/staff/set-up` with `StaffAsk`; `GameStoreOff` and its press; two rows on the account page | M1, E | 700 | off stops a purchase already on the card; back on needs a second person; `404` without the power |
| **P** | Privacy lines with the four legal values unmoved; `features.md` whole; `plan.md` ticks; `map/play.md`, `map/game.md`, `map/studio.md`; the last seed pass; section 13 in full | all | 500 | every journey on a line; `signed.test.ts` untouched and green |

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice9-migrations.pg.ts` | A |
| `tests/architecture.test.ts`, `src/lib/words/store/`, `src/lib/words/selling/` | B; a later unit changes a word only with the review saying so |
| `scripts/seed-store.ts`, `scripts/seed-preview.ts`, `tests/scripts/seed.pg.ts`, `seed.test.ts` | B, P |
| `static/kit.js`, `src/features/play/bridge.ts`, `tests/support/sample-game/` | C |
| `src/features/play/sessions.ts`, `repository.ts`, `play.ts`, `PlayNote.svelte`, `src/routes/api/play/report/` | F; N (`report` only) |
| `src/features/play/PlayScreen.svelte`, `src/routes/play/[slug]/` | F, G, M2 |
| `src/features/play/PlayCard.svelte` | G |
| `src/features/games/GamePageScreen.svelte`, `src/routes/g/[slug]/` | D |
| `src/features/games/repository.ts` (`gamePage`), `page.ts`, `AchievementsList.svelte`, `src/lib/words/gamepage/` | F |
| `src/features/store/shop.ts` | D, H |
| `src/features/store/repository.ts` | D, E, H, K1, M1, O |
| `src/features/store/buying.ts`, `src/lib/ui/BuyCard.svelte`, `src/lib/machines/payment.ts`, `tests/lib/machines/arrows.test.ts`, `map/components.md` section 9 | E |
| `src/features/kit/repository.ts` | F, L1, M1, N |
| `src/features/membership/repository.ts` | E, I1, I2 |
| `src/features/membership/membership.ts`, `fake-refunds.ts`; `src/routes/settings/`, `src/features/accounts/settings.ts`, `SettingsScreen.svelte` | I1, I2 |
| `src/features/accounts/repository.ts`, `deletion.ts` | J |
| `src/features/you/`, `src/routes/me/owned/` | H |
| `src/routes/media/[...key]/`, `packages/ruken/`, `src/routes/api/v1/` | K1, L1, N |
| `src/features/studio/`, `src/routes/make/`, `src/routes/api/make/`, `src/features/shell/consent-routes.ts` | K2, L2, M2 (`[game]/play`), N |
| `src/features/checks/` | M1 |
| `src/features/staff/`, `src/routes/staff/`, `src/routes/api/staff/`, `tests/features/staff/presses/store.ts` | I2 (`refunds.ts` only); M1, O |
| `docs/superpowers/features.md` | each unit, under its own sub-heading |
| `src/features/pages/legal/`, `src/lib/words/legal/`, `plan.md`, the rest of `map/` | P |
| `src/lib/words/en.ts`, `shape.ts`, `src/features/pages/changed.ts`, `src/features/pages/legal/signed.ts`, `cloudflare/`, `wrangler.jsonc`, `.github/` | nobody |

`membership/repository.ts` is the one file lanes 1 and 2 share: E adds two functions, I1 changes `complete()`. Whichever is ready first goes first and the other rebases. `store/repository.ts` is written as one section for each unit, so lanes 1 and 3 add and do not edit; the row's order settles a clash.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline; limits before the transaction; `private, no-store`; no Prisma outside a repository; layer direction; no word outside a words module; tests that fail for the right reason.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A | creates only; the triggers; each rollback refusing with rows; the partial unique index | — |
| B | production's adapter is `off`; each rule under its mutation; the feed's number unmoved | — |
| C | exact window and origin; nothing in `kit.js` that waits on Ruken to run a game | — |
| D | one `onSale` for read and purchase; no draft reachable | tile and page against `game.html#store`; a 40-letter name at 360 |
| E | the lock order; the event handled once; no price from the client; no buyer from the event | the card against `#store.buy` and each payment state; Pay in view at 844x390 |
| F | person and game from the session row; nothing kept in a test play | the note against `#ach` and `#ach.anew`: top edge, never the middle |
| G | nothing but codes into the frame; a game cannot nag | Extras against `#extras`; back to the game in one press |
| H | a gone game, a raised age, a blocked maker | the list against `.owned` |
| I1, I2 | `complete()` after the last day; one refund; the membership ending in the refund's transaction | each state against `.smem`; the questions reading calm |
| J | purge order against `RESTRICT`; a buyer's row kept with nothing personal | — |
| K1, L1 | another maker's game; the accepted row unmoved by a draft; V1's words unchanged | — |
| K2, L2 | the parity test; the last day in Chicago | five and three questions against `#x-kind` to `#x-one` and `#a-new`; one main action a screen |
| M1, M2 | version, lock and record in one transaction; nothing bought in a check | the case beside the game case: Locked and Unlocked plain to a new hire |
| N | the yes read on the server; groups under 10 | Numbers with stats added, still easy to read |
| O | off before the card's Pay; two people to turn on | the switch and one game's store against `#switches` and `#game1.storeq` |
| P | the four legal values not in the diff | the long reads with their new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `onSale` clause by clause; `take-home.ts` on the twelve; `codes.ts`; the payment machine; `kit.js` in a fake window; `bridge.ts`; the refund rule | pure logic |
| Route tests | every new handler: Origin, sign-in, shape, size, limit, replay, status, headers; that no answer to a stranger holds a draft | section 1 |
| Postgres (`.pg.ts`) | buying, reporting, making, deciding, cancelling, refunding, leaving | invariants 1 to 12 |
| Postgres, two at once | two purchases; one event twice; a purchase against a take-out; two decisions; two cancels; two refunds; two bests | writes under load |
| Migration and rollback | `slice9-migrations.pg.ts` | section 9 |
| Architecture | the seven rules, each with its mutation | section 10 |
| No spend | the production-root test; a `fetch` stub that fails on any host but the app's own | Gate 3 |
| Parity | `tests/packages/ruken-parity.test.ts`, `ruken-pack.test.ts`, `ruken-v1-golden.test.ts`, `tests/api/v1-cli.pg.ts` | the terminal and MCP |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page, card and state; a keys-only and a pad-only purchase, and an extra made with keys | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts`, `store-budget.pw.ts` | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Store (slice 9)`:

- the store: `tests/journeys/store/store.pw.ts` › `a game's extras and season pass show with their prices`, `a season that ended says so`, `the store says when buying isn't open`
- buying: `tests/journeys/store/buy.pw.ts` › `a member buys an extra once`, `a declined card takes nothing and can be tried again`, `a signed-out person signs in and comes back to the store`, `an extra is bought with keys alone`, `an extra is bought with a gamepad`
- playing: `tests/journeys/store/extras-playing.pw.ts` › `an extra bought while playing unlocks in the game`, `a game opens the buy card and only the person can pay`
- achievements: `tests/journeys/store/achievements.pw.ts` › `a game reports an achievement and the note shows once`, `a retired achievement stays with those who earned it`
- what you own: `tests/journeys/you/owned.pw.ts` › `what you own stays after a game leaves Ruken`
- membership: `tests/journeys/store/membership.pw.ts` › `a member cancels and joins again`, `a paid member keeps their membership`, `a membership payment is refunded and extras stay`
- making: `tests/journeys/studio/extras.pw.ts` › `a maker adds a season pass and sends it for a check`, `a maker takes an extra out and puts it back`, `a maker tries an extra and nobody pays`; `tests/journeys/studio/achievements.pw.ts` › `a maker adds a secret achievement`, `a maker copies the kit's line`
- numbers: `tests/journeys/studio/signals.pw.ts` › `a maker sees how many people finished a level`
- Ruken: `tests/journeys/staff/listings.pw.ts` › `a checker sees an extra unlock and accepts it`, `a sent-back extra tells its maker why`; `tests/journeys/staff/store-off.pw.ts` › `one game's store is turned off and on`

Turning `buying` off and on is proved in `tests/features/staff/switches.pg.ts` (Slice 8 J's), on its own database, and in a story: a journey that turned it off on the shared preview would fail every purchase running beside it.

## 14. Plan coverage

### 14.1 The roadmap's lines

| Line in `plan.md` | Where |
|---|---|
| 164: The store on the game page: DLC, and subscriptions (a season pass bought once) | section 2; Unit D |
| 165: The buy card from the game page, from Extras while playing, or opened by the game; back in the game with it unlocked | sections 3 and 5; Units E, G |
| 166: Making an extra on one short form; staff check it, playing to see it unlocks | sections 6.1, 6.3; Units K1, K2, M1 |
| 167: Extras, purchases and who owns what; the way a game reports an achievement | sections 3.5, 4.3, 9; Units A, E, F |
| 168: Hooks: achievements, stats, anonymous player analytics, the buy card request, one script; `New` until about 50 | section 4; Units C, F, G, N |
| 169: Cancel and join again; no refunds for extras or passes | sections 7.2, 7.3; Units I1, I2 |
| 170: Membership in Settings: what you have, cancel, join again, the refund | sections 7.2, 7.3; Units I1, I2 |
| 431, 536: Extras button while playing, and a game opening the card | section 5; Unit G |
| 447: Achievements; `New` in the pop-up | sections 4.5, 4.6; Unit F |
| 449, 534, 535: The store, DLC and passes | section 2; Unit D |
| 507: Make store extras and achievements | sections 6.1, 6.2; Units K, L |
| 508: Achievements and stats a game reports; anonymous analytics (marked "Needs") | section 4.4; Unit N, Gate 5 |
| 533: Cancel and join again | section 7.2; Unit I1 |
| 537: Refunds only for membership | section 7.3; Unit I2 |
| 545: Making an extra (marked "Needs", drawn since in `studio.html`) | Units K1, K2 |
| 617, 630: The data; a change to a live extra or achievement held for a check | section 9; Units A, K, L, M1 |
| 667, 668: The CLI's `achievements` and `extras`, with the "you get" share | section 6.5; Units K1, L1 |
| 474: Extras and passes you own | section 7.1; Unit H |
| 481: Membership in Settings | Unit I1 |
| 479: Studio inbox rows for sales | section 14.2 |
| 688: Whether extras take real money before public launch | decision 1 |

From Slice 8's section 14.2: the `buying` switch and one game's store off (Unit O); `Refunds` on real tables (Unit I2), with `coinflow` left at Gate 3.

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
| Leaderboards | After public launch (`plan.md` line 680) |
| Per-player rows under a made-up name | Out until drawn (decision 11) |
| `New DLC` notices to followers | Slice 11, with the others |
| App-store prices, `Restore purchases`, buying in the phone apps | Slice 11 |
| The staff's page for a game beyond one store's switch (`#game1`), and `SideBySide` | Out. A change shows the old and new values in the check. The rest belongs with Slice 10's money rooms |
| Payments in the staff rooms (`#pay1`) | Slice 10 |
| Gifts | After public launch |

## 15. Recommended defaults and open owner decisions

Under the overnight directive and the rule of 2026-12-17 05:42 UTC, each default below is taken; none waits for a yes, and each can be changed in code.

### Items that need the owner, by gate

| Gate | Item | Money or sign-in | What happens meanwhile |
|---|---|---|---|
| **Gate 1** | None | — | — |
| **Gate 2** | None | — | — |
| **Gate 3** | **Paid launch, one card**: a Coinflow merchant account; live keys and the webhook secret; opening `/webhooks/coinflow`; the hosted card form and saved cards; the real fee behind `You get about`; sales tax; the $9.99 membership; the day extras can first be bought; what to do with a person who was charged twice | **MONEY, SIGN-IN** (Coinflow, Cloudflare secrets) | `fake` in previews, `off` in production |
| **Gate 3** | A real membership refund (`coinflow` in `Refunds`), and Ruken turning buying off by itself when Coinflow stops | **MONEY** | `off`; nobody has paid |
| **Gate 4** | (a) Three create-only migrations on the live database. (b) A rollback file once its tables hold rows | — | (a) proceeds; (b) roll back the Worker, or fix forward |
| **Gate 5** | The staff case for an extra or achievement; the buy card's `unsure` state and its test line; the kit's guide lines, and adding a stat or event there; stats and events in Numbers; the store while buying isn't open; a free member's cancel question | — | Each merges on Opus's design review |
| **Gate 6** | The Privacy lines and proposed words of decision 27 | — | Shipped with the four legal values unmoved; the owner reads them before Slice 12 |
| **Gate 6, before the first real sale** | Whether a 13 to 17 year old needs a parent's tick to buy, and whether EU and UK buyers need a tick giving up their 14 days. V1's lawyer answers asked for both; V2's card draws neither. Also the Terms and the maker agreement for selling extras | **MONEY** (legal) | Nobody can buy, so nothing is owed yet |

### Decisions taken at their recommended default

1. **Extras take no real money before public launch.** It answers `plan.md` line 688 with the choice that costs nothing and can be changed by one card. Makers can still get extras checked and ready.
2. **While buying isn't open, players see extras and prices with no button.** The other choice is to hide the store in production. Showing it lets a maker see their page as it will be. A game with no extras shows no store tile until then.
3. **Two features, `kit` and `store`.** The map has one, `store`. What a game reports and what a person buys share no table, and two folders let two lanes run.
4. **Owning is the purchase row.** One table fewer, and no way for the two to disagree.
5. **Anyone who can play the game now can buy its extras.** V1 said members only. V2 has free games, and refusing a free game's player would be odd. An ended membership keeps its extras, and playing a members' game needs joining again.
6. **A maker can't buy their own extra.** They have the test play.
7. **A price or words that changed since the page loaded stop the purchase** and show the new ones.
8. **The person comes back to the store after signing in or joining**, not into a payment, as V1 ruled.
9. **A game asking for the card is ignored for 10 seconds after the person closed one.** No source sets a number; it stops nagging without breaking a real button.
10. **Test plays, playtests and staff plays keep nothing.** Percentages mean players.
11. **Makers see totals, never a row about one player.** V1 planned rows under a made-up name. No V2 screen draws them; totals keep the promise of "anonymous" more simply. Keeping one row for each person, event and day lets rows come later.
12. **An extra's files are not locked at the gate.** V1 asked for it. Someone who digs could unlock an extra in their own browser. Closing that needs a database for the games Worker, which is a new binding (Gate 2), or a new play address at each purchase, which would download the game again. Recommended: later, if a maker asks.
13. **An event needs the analytics yes; a stat and an achievement don't**, as V1 ruled: they are part of the person's own account.
14. **Cancelling a free membership ends it now.** `premiumAccess` gives a beta member no paid days to run out.
15. **A member can refund the payment for the days they are in, once in 12 months, by themselves.** The mockup draws the button and no limit; this uses the staff rule's own limit. A second goes to Help, by the rule of Slice 8.
16. **A refund ends the membership at once**, as the mockup says.
17. **When a maker's account is purged, their extras leave the store.** The game stays up and buyers keep what they have. Selling on would take money with nobody to pay.
18. **Putting an extra back needs no check.** V1 asked for one; the mockup shows none, and what goes back is what was accepted.
19. **Every change is checked, the price too**, as `#x-one` says.
20. **A decision on an extra works at once**, not on decision day.
21. **Twenty extras a game; a season of at most 365 days, in Chicago time**, sold until the end of its last day.
22. **`You get about` is `68% − 21¢`, rounded.** It gives all twelve drawn numbers exactly. The true fee is Coinflow's; one constant changes it.
23. **`Most of what you pay goes to Pixel Fern` is left out.** It is false for a 99¢ extra, where the maker gets 46¢. If the owner wants the line, it can show from $1.99 up.
24. **Buying off doesn't stop joining the free beta.** `sign_ups` does that.
25. **One game's store off uses the `reports` power**, so Checkers have it: the mockup ties it to reports.
26. **Limits**: 10 purchases a minute for each person; 60 achievements, stats and events a minute each for a play; 20 kit messages a second; 60 maker changes a minute; 10 membership changes an hour.
27. **Proposed words** (Gate 6):
    - Store: `Buying isn't open yet.`
    - A lost answer: `We couldn't tell if that went through. Try again: you won't pay twice.`
    - Test: `This is a test. Nobody pays.`
    - Free cancel: `Your membership ends now. Everything you bought stays yours. Join again any time.`
    - Privacy: `What you buy. We keep what you bought, when, and what it cost. If you delete your account we keep the sale without your name, so the people who made it can be paid.`
    - Privacy: `Achievements and scores. A game can tell us what you earned and your best scores. Your friends may see what you earned this week.`
    - Privacy: `What happens in a game. If you said yes to "Shows what people like", a game can tell us when you reach a level. The maker sees only totals, never you.`
    - Privacy: `What a game learns. A game can ask which of its own extras you have. It never gets your name or your account.`
28. **Slice 9 starts beside Slice 8, not after it.** The queue row says it waits for "slice 8 merged". Units A and C share no file with Slice 8. If the queue's order should hold, nothing here changes but the dates.
