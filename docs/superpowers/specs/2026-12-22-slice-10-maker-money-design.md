# Slice 10: Maker money — design and plan

Roadmap "Slice 10: Maker money" in `docs/superpowers/plan.md` (lines 172–180; queue row line 237, lane 3, waits on "slice 9 merged; Maker money mockups approved"): who shares a game's money, the ledger, the makers' pool, monthly statements, a bank or a wallet, payouts, the public split page, questions about a line, Bring a fan, Ruken's own money, and the staff money rooms. It is written on top of the Slice 9 spec (`2026-12-22-slice-9-store-design.md`) and takes what Slices 8 and 9 handed on: the money rooms, the `payouts` switch, `$… to you` in the Store room, and `Payments`.

The slice has five parts. **The books**: every payment, refund and dispute becomes a balanced entry in one ledger, to the cent. **The month**: play time shares the pool, a month closes, a person at Ruken checks it against the provider, and statements become final. **The studio's side**: Money, a statement, shares, a way to be paid, Bring a fan. **Payday**: one list, two people, one payout for each person. **Ruken's side**: what came in, what is owed, held money, disputes, and Ruken's own cash-out.

**No money moves anywhere in this slice.** Coinflow, the bank, the ID check, the tax form and USDC sit behind three ports. In production each adapter is `off`; in local, CI and previews each is a fake. In production a maker sees `No money yet`, can agree shares, and can use a Bring a fan link. No one can add a bank, and no ledger row is written.

Picture of record: `docs/mockups/player/studio.html` (`#money`, `#statement`, `#cashout`, `#addpay`, `#pwp`, `#tax`, `#bringfan`, `#splitview`, `#shares`, `#sharesyes`) and `staff.html` (`#rmoney`, `#payrun`, `#heldpay`, `#disputes`, `#canpay`, `#mclose`, `#rcash`, `#pay1`). States: `docs/superpowers/map/studio.md` (the Money machine) and `map/staff.md` (`SecondYes`, `PaydayPage`, `MonthClose`, `CashOut`). References, as `AGENTS.md` asks: a statement follows Xbox's order history, the money rooms follow the staff rooms of Slice 8.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where they disagree or are silent, section 15 says which reading was taken; each is the owner's to overturn.

**Words used here.** A *studio* is one maker's account and its games; teams come with slice 4b. A *month* is a calendar month in Chicago time. *Cents* are whole US cents. *The provider* is Coinflow, or the fake standing in for it.

## Outcome

- **Every cent has a place.** A payment, a refund, a dispute, a share, a hold and a payout are each one entry that adds up to zero. What the ledger says Coinflow holds can be compared with what Coinflow says.
- **Extras.** Tax and payment fees come off first, then 70% goes to the maker and 30% to Ruken.
- **The makers' pool.** Half of each membership goes in. Each month it is shared by the hours members played each game.
- **Statements** go final from the 10th, once a person at Ruken has checked the month and a second one has said yes. A final statement never changes; a mistake found later is a line on the next one.
- **Money** in the Studio shows what is coming, each month's statement, who shares it, and how you are paid. Any line can be asked about.
- **Shares** change only when everyone they touch says yes, and start the month after.
- **Being paid** is a bank, added on Coinflow's own form, or USDC to a wallet. From $25, on the 15th.
- **Payday** needs two people. One person gets one payout for each payday, whatever is pressed twice, answered late, or cut off half way.
- **Bring a fan**: `ruken.io/join/@pixelfern`. Half of that fan's part of the pool goes to the maker for 12 months.
- **Ruken's money**: what came in, what Ruken keeps, what is owed, and a cash-out that can't touch what makers are owed.

Not here: real payouts, real tax forms and the provider's messages (Gate 3); creator pay (Slice 10a); texts about money (Slice 11); teams (slice 4b).

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **`2026-12-21T02:17:42Z`** (`owner-rules.md` line 397): "Keep database migrations additive and rehearse them first. Spend $0. Make no live vendor account, fee, secret or irreversible changes."
- **2026-12-17 05:42 UTC**: with no answer, the recommended choice is taken; approvals for production data, production secrets, external spend and irreversible actions still apply.
- **2026-12-12 05:42 UTC** (line 363): "until the first hire, the owner's one yes is enough for every step that needs two people; each asks "Sure?" and the record marks it "done alone"."
- **2026-12-12 04:59 UTC** (line 356): "payouts are bank or USDC only, for makers, creators and Ruken's own cash out; no Bitcoin or Solana (replaces 2026-12-06 20:20 UTC)."
- **2026-12-12 02:59 UTC** (line 329): "statements final on the 10th, paid on the 15th, once owed $25".
- **2026-12-12 02:54 UTC** (line 327): "a maker who brings a fan gets half that fan's makers' share for their first 12 months".
- **2026-12-11 19:33 UTC** (line 298): "50% of each membership goes into the makers' pool; Ruken keeps 30% of each extras sale (makers keep 70%)."
- **2026-12-05 16:46 UTC** (line 100): "tax and payment fees off the top, then 70% to the maker, 30% to Ruken."
- **2026-12-04 21:53 and 2026-12-12 14:01 UTC** (lines 5 and 372): "we work in order this time strictly"; parallel builders take "independent items of the same slice only, never items of another slice". **So Slice 10 starts when Slice 9 has merged.**
- `plan.md` line 689, still open: "new spend V1 listed (Coinflow live payouts, …). Spend stays $0 until each is asked." It is asked in section 15 and nothing here needs the answer.

**`ruken.io` is live**, so Slice 8's six rules for the live database hold here unchanged: every migration strictly additive; expand, then use; no constraint, trigger or index added to a table that already exists; each migration one transaction with `SET LOCAL lock_timeout = '5s'`; each rollback file refuses while a table it drops holds a row; spend is $0.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Units A to M: everything in this spec, with every vendor behind a port and its `off` or `fake` adapter | Starts when Slice 9 has merged (section 12), then proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **None is needed.** Dates use the Temporal polyfill already in the app, sums are whole numbers, a statement's file is plain CSV | A unit that finds it needs a package stops and asks |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, new cron or secret. Two job paths join the two cron lines that already run (section 7.1) | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** Coinflow payouts and their contract, its bank form and ID check, its messages, a tax-form company, any wallet or bank of Ruken's, any real payout, dispute answer or tax filing | One owner card, "real payouts", listed in section 15. The way to build without it is the fakes |
| **Gate 4: production data** | Three create-only migrations reach the live database by the existing deploy. No backfill, no change to an existing table. The V1 money tables this slice reuses may hold old rows; counting them on the live database is a read that needs the owner's word | The migrations are covered by the automatic deploy rule and the overnight directive. The count, and a rollback file run against tables that hold rows, are the owner's |
| **Gate 5: screens no approved mockup draws** | The box for the 6-digit code on presses that send money; the staff room for statement questions; the plays behind a held share; the provider's bank and tax forms inside our page; a maker under 18; the join page that names a maker; the lines for a late month and for beta fans | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy lines; the words marked "proposed" in decision 44; any change to the maker agreement or the Terms. **The legal dates do not move in this slice**: `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED` and `OWNER_READ` stay as they are and `tests/features/pages/signed.test.ts` stays green | Owed to the owner before Slice 12, with the lines of Slices 7 to 9 |
| **Unchanged** | Every existing migration byte-equal; no column, index or trigger on a table an earlier migration made; `/feed`'s first load under 153,600 B; every field and word an existing `/api/v1` call answers today; `/webhooks/coinflow` answers `404`; `ExtraPurchase`, `MembershipCharge` and `MembershipRefund` keep their only writers | Tested (sections 9 and 10) |

This spec PR changes one file. It does not edit `plan.md`, `owner-rules.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-22 UTC, read only)

**This repository at `main` `35a63e8`, with the Slice 9 spec on `t3/slice9-spec`.** Slice 8 is part merged. Slice 9 is a plan, so everything named from it is a name in its spec, not code.

- **V1's ledger is already in the live schema.** `prisma/schema/money.prisma` and five migrations from `20261114140000_ledger` to `20261114180000_final_month_lines` hold `LedgerPeriod`, `JournalEntry`, `JournalLine`, `PlayDayRun`, `PlayDay`, `PoolRun`, `PoolShare` and `Statement`. The database itself refuses an entry that does not add up to zero, an entry or line in a final month, a month that goes backwards, and any `UPDATE` or `DELETE` of a journal row. It does not refuse `TRUNCATE`.
- **Two SQL functions there can be used by new tables**: `reject_append_only_change('<Table>')`, and `guard_forward_only('<Table>', '<moves>', '<columns>')`, which lets a row change only when its `state` moves the way it is told.
- **`JournalLine_maker_check`** wants a line with a `makerUserId` to be exactly `maker:<id>:payable`, and no other account to start with `maker:`.
- **What V1 made for Stripe can't hold a Coinflow payment**: `PaymentPosting`, `StripeFeeRun`, `StripeFeeRow`, `FeePosting` and `StripeReversal` are keyed by Stripe ids. `StatementLine.source` has no word for a sale. All six stay unused.
- **Only one line of code reads the ledger today**: `hasMoney()` in `src/features/accounts/repository.ts` line 20, for whether a phone number may be used again. Nothing writes it, and nothing writes `PlayDay`.
- **V2 runs on V1's live database**, so these tables may hold V1 rows. Nobody has counted them.
- **V1's money code** is not in this repository. It is in V1's, at commit `fc1b05c`, with about 3,800 lines and 6,400 lines of tests. Its sums, calendar, play days, journal and month steps don't depend on Stripe and are carried over (Units B2 to C3). It shared the pool by each member's own hours, and this spec does not (decision 3).
- **`src/features/play/`**: `PlaySession.basis` is `member`, `free_game`, `staff`, `own_game` or `playtest`. `PlayBeat` rows say when the person was there. `LONGEST_COUNTED_GAP_MS` and `PLAY_SESSION_LIFE_MS` (24 hours) are exported by `play.ts`. The purge deletes no play session.
- **Bring a fan has columns and no code.** `CheckoutIntent` and `MembershipStart` both have `broughtByUserId`, `arrivalPath` and `arrivedAt`. Nothing in `src/` reads or writes them. `safeNext()` lets a `/join/…` address survive signing in.
- **Jobs.** `cloudflare/worker.ts` maps the cron `17 9 * * *` to `/jobs/purge-accounts` and `0 * * * *` to three paths. It runs each path in order, keeps the failures and throws at the end, so one failed path doesn't stop the next.
- **The purge.** `purgeDueAccounts()` in `src/features/accounts/deletion.ts` finishes each request whose 14 days are over. An account in the wait is `pending_deletion` and signed out; signing in within the 14 days brings it back, and nothing does after. `finishDeletion()` keeps the `User` row as a tombstone. It deletes `AccountHold` rows.
- **`src/features/accounts/credentials.ts`** already checks a password with its limits and gives a signed proof that lasts ten minutes in that one session.
- **`src/features/staff/jobs.ts`**: `POWERS`, `ROOMS`, `TICKS` (`money` gives only `refund_yes`) and `may()`. Nobody acts on their own account. **`src/features/staff/totp.ts`** `matches()` checks a 6-digit code and refuses one already used; `store/access.ts` keeps the last used step.
- **Slice 8's `StaffAsk`** is the one machine for a second yes: `POST /api/staff/asks`, `PUT /api/staff/asks/[id=id]`. The server refuses an answer from the asker; while solo the asker's `Sure?` answers it. The money rooms were left to this slice (its section 14.2), and so was V1's fresh code on money presses (its decision 4).
- **The Studio.** `/studio` has one page. Rooms for one game are under `/make/[game]`. `RESERVED_GAME_SLUGS` in `src/features/games/fields.ts` line 10 has no `money`, so `/make/money` could be somebody's game; `/studio/money` can't. The parity test reads only `src/routes/make` and `src/routes/api/make`.
- **The live words.** The landing page says "Statements are final on the 10th of each month and paid on the 15th, once you're owed $25." and "Tax and payment fees come off first." (`src/lib/words/site/en.ts` lines 65 to 70). The maker agreement (`src/features/games/library/maker-agreement-v4.txt`) says "You keep 70% of each sale of an extra. Card fees and tax come off first." and "Half of every membership goes into a pool, shared by how long members play each game." No legal page names Bring a fan, public shares or where payout details are kept. Slice 6 left two things for this slice: the landing's approved line about Bring a fan, because "V2 has no arrival record yet", and the help answer `When do I get paid?` (its sections 2.2 and 14).
- **Tests that hold this plan's edges**: `tests/architecture.test.ts` (layers, barrels, repositories), `tests/feed-private-boundary.test.ts`, `tests/library-names.test.ts`, `tests/features-map.test.ts`.

**What Slice 9 gives this slice** (names from its spec): `ExtraPurchase` (one row a sale, with `priceCents`, `providerPaymentId`, `boughtAt`), written only by `settle()`; `MembershipCharge` (`cents`, `periodStart`, `periodEnd`, `paidAt`); `MembershipRefund` (one for each charge at most, `cents`, `at`); `GameExtra.offAt`; and `take-home.ts`, whose `You get about` is `68% − 21¢`.

### What the provider's public pages say

Read on 2026-12-22, with no account and nothing about Ruken sent. They shape the ports. Everything here is confirmed with Coinflow before real money (section 15).

| Fact | Page | What it shapes |
|---|---|---|
| A payout can come from the same Coinflow Balance that receives checkout money. It is hosted by Coinflow, on Solana, funded by USDC or a wire, with no wallet for us to run | `docs.coinflow.cash/guides/payouts/source-of-funds-for-payouts/coinflow-wallet`; `…/understand-your-flow-of-funds/merchant-payout/configuring-your-settlement-settings` | "USDC in the middle" needs no wallet, key or crypto code of ours (section 6.1) |
| A payout call carries our own person id, an idempotency key, an amount and either a bank token or a wallet address. **Coinflow does not check a wallet address: "if it is wrong… the funds are gone"** | API reference, `POST /merchant/withdraws/payout/delegated` | Ruken must keep a wallet address itself, and must show it twice |
| A key used twice is **refused with `409`**, not answered again. Not enough money answers `402`; `503` means try again at once | `…/beyond-payouts/payout-api-error-codes` | A lost answer is looked up, never guessed (section 7.4) |
| Payouts can be searched, and each row carries our key and its status | API reference, `GET /merchant/withdraws` | `find(key)` in the port |
| **`Withdraw Success` means "submitted to the bank"**, not that it arrived. A payout can be returned later | `…/webhooks/withdraw-webhooks`; API reference (`returnStatus`, `returnedAt`) | A `paid` payout can still come back |
| Messages can arrive more than once, and are tried for about 18 hours | `…/webhooks/withdraw-webhooks`, `…/configuring-webhooks` | This slice asks instead of listening; a message will only be a reason to ask |
| The payee pays the payout fee unless the contract says the merchant does. The rates are in the contract | `…/payout-scenarios/understanding-payout-fees` | The fee is a number the port returns, never one we write down |
| Every person passes an ID check before the first payout: the last four of a US SSN, or a photo ID. No age limit is stated on the pages read | `…/kyc-verification/what-is-kyc` | No ID check of our own (`owner-rules.md`, 2026-12-11 19:23 UTC: "maker payout ID check only if Coinflow doesn't do its own") |
| The bank form is a hosted page in a frame; its session lasts 30 minutes | `…/implementation-methods/bank-authentication-ui` | `bankForm()` returns an address |
| One page lists Canada; the list of countries does not | `…/beyond-payouts/understanding-payout-speeds` against `…/payout-methods/available-countries` | A question for Coinflow |
| A refund comes out of the balance and costs an extra fee. A dispute has an answer-by date, and can be answered or accepted | `…/refunds/about-refunds`; API reference, `/merchant/chargebacks` | Lost fees are a cost of Ruken's; `answer()` in the port |
| No page read mentions a W-9, a W-8 or a 1099 | — | A tax form is its own port, with nobody behind it yet |

US rules moved after the mockup was drawn: the $600 line on the staff screen is out of date. The IRS says the threshold for some payments is $2,000 and may change each year from 2027, that royalties keep $10 (`irs.gov/instructions/i1099mec`), and that 1099-K is $20,000 and 200 payments (`irs.gov/newsroom`, the 1099-K questions). Which form a game maker gets is a tax adviser's answer, so no number is built in.

## Boundaries

- `src/features/money/` **(new)** holds the ledger, the month, statements, shares, ways to be paid, payouts, holds and disputes. `store` and `membership` don't know it exists: they write their rows as Slice 9 says, and `money` reads them.
- **Buying never waits for the books.** `settle()` posts nothing. The daily job reads new purchases and charges and posts them.
- `accounts` can't import `money`, so the purge's route hands it one question to ask: may this person go yet (section 8.3).
- Studio screens are in `src/features/studio/money/`, staff screens in `src/features/staff/money/`. Both call `money` through its barrel.
- `src/lib/words/en.ts` and `shape.ts` gain nothing: they are in the feed's first load.
- The games Worker, `/feed`, the frame and the play page don't change.

## 1. Addresses, jobs and consent

| Address | What | Unit |
|---|---|---|
| `/studio/money` | Money: this month so far, the last statements, who shares, how you're paid | F1; rows added by D2, E2, G |
| `/studio/money/statements/[statement=id]`, and `…/file` | One month's statement; the same as a CSV file | F1 |
| `/studio/money/shares`, `/studio/money/shares/[ask=id]` | Who shares it; one ask, with Yes and No | D2 |
| `/studio/money/pay`, `/studio/money/pay/add`, `/studio/money/tax` | How you're paid; add a bank or a wallet; the tax form | E2 |
| `/studio/money/pay/test-form` | The fakes' bank and tax form. `404` in production | E2 |
| `/studio/money/fans` | Bring a fan | G |
| `/join/[handle=at]` | The join page, from one maker's link. `/join/pixelfern` with no @ answers `308` to it | G |
| `/[handle=at]/money` | The public split page | F3 |
| `/staff/money` | Ruken's money, and the list of money rooms | I1 |
| `/staff/money/payments/[payment=id]` | One payment | I1 |
| `/staff/money/close` | Close a month | I2 |
| `/staff/money/disputes`, `/staff/money/disputes/[dispute=id]`, `/staff/money/fix` | Disputes; a fix line | I5 |
| `/staff/money/held`, `/staff/money/held/plays` | Held money; the plays behind one game's share of one month | I4 |
| `/staff/money/payday`, `/staff/money/people` | Payday; who can and can't be paid | I3 |
| `/staff/money/cash-out` | Ruken's cash-out | I6 |
| `/staff/money/questions` | Questions about a statement line | F2 |

| Command | Body | Unit |
|---|---|---|
| `POST /api/money/shares`; `PUT /api/money/shares/[ask=id]` | `{ people: [{ handle, percent }] }`; `{ answer: "yes" \| "no" \| "again" \| "take_back" }` | D2 |
| `POST /api/money/sure` | `{ password }`, or `{ text: true }`, or `{ code }`; answers a ten-minute proof | E2 |
| `POST /api/money/pay/bank`; `PUT /api/money/pay/bank` | `{ proof }`, answers the form's address; `{}` when the form is done | E2 |
| `PUT /api/money/pay/wallet`; `PUT /api/money/pay/confirm` | `{ address, proof }`; `{ proof }` | E2 |
| `POST /api/money/tax` | `{ where: "us" \| "other" }`, answers the form's address | E2 |
| `POST /api/money/questions` | `{ statement, line, says }` | F2 |
| `POST /api/membership/checkout` (on `main`) | gains `from?`, a maker's address | G |
| `POST /api/staff/money/months/[month=month]/check`, `…/final` | `{}`; final makes a `StaffAsk` | I2 |
| `POST /api/staff/money/payday`; `PUT /api/staff/money/payday/[run=id]` | `{ code }`; `{ stop: true, why }` | I3 |
| `POST /api/staff/money/people/[id=id]/confirm` | `{}`: ask them to confirm a new wallet | I3 |
| `POST /api/staff/money/holds`; `PUT …/holds/[hold=id]` | `{ studio, month, game?, people?, why }`; `{ end: "pay" \| "fake", why, code }` | I4 |
| `PUT /api/staff/money/disputes/[dispute=id]` | `{ fight }` or `{ giveBack: true }` | I5 |
| `POST /api/staff/money/fixes` | `{ against: "maker" \| "books", studio?, cents, about, why, code }` | I5 |
| `PUT /api/staff/money/reserve`, `/way`; `POST /api/staff/money/cash-out` | `{ costsCents, backCents }`; `{ kind, address?, code }`; `{ cents, code }` | I6 |
| `PUT /api/staff/money/questions/[question=id]` | `{ answer }` | F2 |

A second yes is always Slice 8's `PUT /api/staff/asks/[id=id]`, which gains the money kinds and an optional `code`. `month.ts` is one new matcher (`2027-03`). Every other `[…=id]` uses `src/params/id.ts`.

**A unit that has no screen ships no address.** D1, E1, H1 and the server half of every other unit export functions and tests only. The commands above ship with the screen that calls them.

**Consent.** `src/features/shell/consent-routes.ts` gains `/studio/money…`, `/join/[handle=at]` and `/[handle=at]/money`. `/staff/` is covered by prefix. No new cookie: the maker of a Bring a fan link travels in the address (section 5.3).

## 2. The books

### 2.1 Accounts

An entry is a set of lines that add up to zero. Plus is what Ruken has or has spent. Minus is what Ruken owes or has earned.

| Account | Side | What it holds |
|---|---|---|
| `coinflow:held` | + | What the provider holds for Ruken |
| `bank:disputed` | + | Taken back by a card company while a dispute is open |
| `platform:costs` | + | Card fees lost on money given back, dispute fees, payout fees |
| `platform:drawn` | + | What Ruken has cashed out |
| `tax:owed` | − | Sales tax taken from buyers and not passed on yet |
| `studios:<month>` | − | The makers' part of one month, not shared out yet. Zero once the month is final |
| `pool:premium:<month>` | − | One month's makers' pool. Zero once the month is final |
| `platform:revenue:extras`, `platform:revenue:premium` | − | Ruken's part of each |
| `maker:<userId>:payable` | − | What one person is owed. Plus means they owe it back from later months |
| `held:<holdId>` | − | Money held while someone looks (section 7.7) |
| `payouts:sending` | − | Money on its way to someone, not yet taken by the provider |

### 2.2 How one payment is split

`src/features/money/rules.ts` is a dated list. A row says from which month it counts, and holds: makers' part of an extra (70%), pool's part of a membership (50%), fan's part (50%) and months (12), the most play counted (3 hours a day for each game), and the least paid ($25). **A new rate is a new row that starts in a later month**; a test refuses a change to a row whose month has begun. A payment uses the row of the Chicago month it was paid in, and keeps that row's number.

| Step | An extra | A membership |
|---|---|---|
| 1. Take off | tax, then the payment fee | tax, then the payment fee |
| 2. Makers | 70% of what is left, to the nearest cent; half a cent goes to the maker | 50% of what is left, rounded down, into the pool |
| 3. Ruken | the rest | the rest, so an odd cent is Ruken's |

The four parts always add up to the price paid. If fees are more than the price, makers get nothing and Ruken takes the loss.

**Why fees first.** The owner said both "tax and payment fees off the top, then 70% to the maker" (2026-12-05 16:46 UTC) and "Ruken keeps 30% of each extras sale" (2026-12-11 19:33 UTC), and the drawn statement takes 30% of the full price. The first is what every price in the Studio already promises, what the maker agreement and the landing page say, and the only one where a 99¢ extra doesn't cost Ruken money. With a full 70% of 99¢ and the fee behind the price list, Ruken would lose 3¢ a sale. Decision 1.

**It never pays less than the price list says.** With the fee behind that list (2.9% + 30¢), this gives the listed number for eleven of the twelve prices and one cent more at $4.99.

### 2.3 Everything that moves the ledger

`Dr` is a plus line, `Cr` a minus line. Every key is unique in the database, so nothing is posted twice.

| What happens | Entry | Key |
|---|---|---|
| An extra is sold | Dr `coinflow:held` price − fee; Cr `tax:owed`, `studios:<month>`, `platform:revenue:extras` | `extra:<purchase id>` |
| A membership is paid | Dr `coinflow:held` price − fee; Cr `tax:owed`, `pool:premium:<month>`, `platform:revenue:premium` | `membership:<charge id>` |
| A membership payment is refunded | Dr `tax:owed`, `pool:premium:<this month>`, `platform:revenue:premium`, and `platform:costs` for the lost fee; Cr `coinflow:held` the full price. If a fan's part of it was already on a final statement, that much comes from `studios:<this month>` instead of the pool, as a line for the maker who brought them | `refund:<refund id>` |
| A dispute opens | Dr `bank:disputed`; Cr `coinflow:held` | `dispute:<id>:opened` |
| Ruken wins | the opposite | `dispute:<id>:won` |
| Ruken loses, or gives the money back | Dr the maker's part from `studios:<this month>` (or the pool), Ruken's part, `tax:owed`, and `platform:costs` for the lost fee; Cr `bank:disputed` | `dispute:<id>:lost` |
| The provider's own fee for a dispute, or for giving money back | Dr `platform:costs`; Cr `coinflow:held` | `dispute:<id>:fee`, `refund:<id>:fee` |
| The pool is shared | Dr `pool:premium:<month>`; Cr `studios:<month>` | `pool:<month>` |
| Nobody played, or the pool is below zero | what is left moves to the next month's pool | `carry:<month>` |
| A studio's month is shared out | Dr `studios:<month>`; Cr each person's `maker:<id>:payable` | `release:<month>:<studio>` |
| Money is held | Dr each person's payable; Cr `held:<hold>` | `hold:<id>` |
| It is let go | the opposite | `hold:<id>:paid` |
| It was fake play | Dr `held:<hold>`; Cr `pool:premium:<open month>` | `hold:<id>:fake` |
| A payout starts | Dr payable; Cr `payouts:sending` | `payout:<id>:start` |
| The provider takes it | Dr `payouts:sending`; Cr `coinflow:held` | `payout:<id>:sent` |
| The provider refuses it | Dr `payouts:sending`; Cr payable | `payout:<id>:refused` |
| The provider had it and it failed, or the bank sent it back | Dr `coinflow:held`; Cr payable | `payout:<id>:failed`, `payout:<id>:returned`: two keys, because one payout can do both |
| One we wrote down as failed did arrive | Dr payable; Cr `coinflow:held` | `payout:<id>:arrived` |
| The provider's payout fee | Dr `platform:costs`; Cr `coinflow:held` | `payout:<id>:cost` |
| Ruken cashes out | as a payout, with `platform:drawn` in place of the payable | the same keys |
| A fix, for a maker | `studios:<open month>` against `platform:costs`, either way | `fix:<ask id>` |
| A fix, for the books | `coinflow:held` against `platform:costs`, either way | `fix:<ask id>` |

### 2.4 One month, worked to the cent

Ten members pay $9.99. One of them came from Pixel Fern's link. Members play Moss Runner 50 hours, Bog Bash 30 (both Pixel Fern's) and Hop Lab 23. Two people buy a $4.99 extra in Moss Runner. The fee is the fake's.

| | Cents |
|---|---|
| Memberships: 10 × 999, less 10 × 59 in fees | 9,400: pool 4,700, Ruken 4,700 |
| The fan's part: half of that fan's 470 | 235 to Pixel Fern; 4,465 left to share by hours |
| By hours, 50 / 30 / 23 of 103 | 2,167 / 1,301 / 997, which add up to 4,465 |
| Extras: 2 × 499, less 2 × 44 in fees | 910: makers 638, Ruken 272 |
| **Pixel Fern's statement** | extras sold 998, fees −88, Ruken's 30% −272, pool 3,468, fan 235: **4,341** |
| Shared 60 / 40 | 2,605 / 1,736 |
| Hop Lab's statement | 997 |
| **The provider holds** | 10,310 = owed to makers 5,338 + Ruken 4,972 |

Next month that fan's payment is refunded: 999 goes out, from the new month's pool 235, from Pixel Fern 235, from Ruken 470, and 59 of lost fee is Ruken's cost. If a card company takes one $4.99 back instead: 499 is 319 from Pixel Fern, 136 from Ruken, and 44 of lost fee.

Unit B3 holds this month as a test, with these numbers written out.

### 2.5 Rules for posting

- **One lock.** Every transaction that posts takes `lockLedger()` first, a Postgres advisory lock. Then a pay run, then a payout, always in that order. Money code never locks a `User` row, so it can't wait on a purchase or a purge that waits on it.
- **No call to a provider while a lock is held.**
- **Same key, same lines.** The entry keeps a hash of its lines. A second post with the same key and lines answers "done already". With other lines it throws, posts nothing, and the Money room shows it.
- **A fact goes in its own month while that month is open, and in the earliest open one after that.** A payment made in March and found on 9 April, after March closed, counts in April, with March's rates. *The open month* below means that earliest one.
- **A payment waits until its fee is known.** It isn't guessed. A refund or a dispute waits for its payment.
- **One payment is given back once by makers.** `MoneyBack` has one row for each payment. A payment both refunded and then lost in a dispute costs Ruken the second time, not the maker. *Given back* below means that row exists.
- **Nobody who has left is charged.** When a refund or a lost dispute would take money from a maker who is gone or past their last day, Ruken bears that part.
- **It won't start on books it didn't begin.** If the live tables hold a V1 month from before the first payment, the job posts nothing and says so, until the owner has said what those rows are (section 15).
- **Anything that doesn't fit is left alone and shown**: a refund whose amount isn't its payment's, a payment nobody knows, a sale with no game. The room lists it with its id. A `fix` with two people puts it right.

## 3. The month

### 3.1 The calendar

| When, Chicago time | What | By |
|---|---|---|
| Every day, 09:17 UTC | New payments, refunds and disputes are posted; yesterday's play is added up | the daily job |
| From the 8th | Last month closes. Later payments and play go to the open month | the daily job |
| From the 8th | The month is checked against the provider | a person at Ruken |
| From the 10th | Statements go final | one person asks, a second says yes |
| As the 10th begins | Ways to be paid are fixed for this payday | nobody |
| After final | The payday list is made, and a second person says yes | two people |
| **The 15th**, or the next working day when that is a weekend or a US bank holiday | Payouts go out | the hourly job |

If the 10th comes and a month isn't final, the Money page says so (proposed words: `November's statement is late. Your money is safe, and we'll tell you when it's final.`). No one is paid from a month that isn't final. Months close and go final in order, and a month closes only when every one of its days has been added up.

### 3.2 Adding up play

Each finished Chicago day is added up once into `PlayDay`, one row for each member and game. Carried from V1:

- Only `member` plays, by someone with no staff role. A free game played free, a maker's own play, a playtest and staff play count for nothing.
- Two tabs open at once count once. At most 3 hours a day for each game.
- A day is 23 or 25 hours long when the clocks change, and a play that crosses midnight is cut there.
- It starts on the day of the first membership charge. Beta play counts for no money, as there is none.

### 3.3 Sharing the pool

One pure function, `sharePool()`, for one month:

1. **The pool** is what `pool:premium:<month>` holds, with anything carried in. At zero or below, all of it carries to the next month and nobody gets a share.
2. **Fans first.** For each membership payment posted that month and not given back, whose member a maker brought who is still here, and paid less than 12 months after that member's first payment: half of its pool part, rounded down, goes to that maker. If the pool holds less than the fans' total, the fans' part is cut to fit.
3. **Which hours count.** A day's play counts when a paid period covers that day and its payment was not given back. Someone on a free membership adds no hours, so accounts made for nothing can't move the pool.
4. **Which games count.** Not those Ruken holds for a maker who left, and not a leaving maker's after their last day (section 8.3). Leaving them out gives their part to the others.
5. **The rest is shared by hours over all games.** Each share is rounded down; the cents left over go one each to the largest remainders, and a tie goes to the lower game id. The shares add up to the pool exactly.
6. Nobody played: all of it carries over.

`PoolRun` and `PoolShare` keep the inputs: the pool, what carried, each game's seconds and cents. The same inputs always give the same shares.

### 3.4 Checking a month

`POST …/check` first posts anything new, as the daily job does. Then it asks the provider for the month's payments, refunds and disputes, and for what it holds now, and compares:

- **By id**, for everything that happened in that month whichever month it was posted in: on one list and not the other, or with another amount. A payment still waiting for its fee is named, and is not a difference.
- **By sum**: what the provider has ready and coming, against `coinflow:held`. They must be equal. While payments wait for a fee, the provider's may be higher, by no more than the price of those. A payout still `sending` stops the check, and the page says which one it waits for, because nobody knows yet which side it is on.

The answer is a `MonthCheck` row, kept for good. The room shows our number, the provider's, and each difference. It can be asked again at any time.

### 3.5 Making it final

The first person presses `Close November?`, the drawn name for making it final; a second says yes. The yes does everything in one transaction, or nothing:

1. Lock the ledger. Refuse unless the month is `closed`, every earlier month is final, today is the 10th or later, and the newest check is under 24 hours old, agrees, and no entry has gone into this month since.
2. Write the fan lines, share the pool, and post both.
3. For each studio with any line this month, write its statement, and post its share-out to the people who share it.
4. Check that `studios:<month>` and `pool:premium:<month>` are both zero, and that the statements add up to what was shared out. If not, undo everything and say so.
5. Move the month to `final`, last, because the database then refuses any more entries in it. Write the record line.

A second press finds the month final and answers the same thing. A crash leaves the month `closed`, and the yes can be pressed again.

### 3.6 A statement

One `Statement` row for each studio and month, with the whole thing as JSON: lines, total, who shares it and the rates used. It holds ids, not names; the page looks the names up. The database refuses to change it, and its hash is checked when it is read.

| Line | From | Key |
|---|---|---|
| `Extras sold · 64 sales` | the full prices | `sales:<game>` |
| `Tax and payment fees` * | as posted | `fees:<game>` |
| `Ruken keeps 30%` | as posted | `ruken:<game>` |
| `Makers' pool · 1,240 hours` | the game's share, with the pool and all hours beside it | `pool:<game>` |
| `Bring a fan · 4 fans` | the fans' parts | `fans` |
| `A fan got their money back` * | a refund or a lost dispute that took a fan's part back | `fan-back:<id>` |
| `Taken back by a card company` * | a lost dispute | `dispute:<id>` |
| `A fix to October` * | a fix line, with its reason | `fix:<id>` |

The four with a * are proposed words. Then each person's percent and cents. The total is shared by whole percents, rounded down, with the cents left over going to the largest remainders and a tie to the lower person id. A total below zero is shared the same way, and comes off what each person earns later. Nobody is ever asked to pay money back.

**The drawn statement has no line for fees**, and its pool sum uses the full $9.99. Fees first needs the line. It is a small change to an approved picture (Gate 5).

## 4. The Studio's side

### 4.1 Money (`/studio/money`)

For any maker, and anyone who shares a studio's money: "Only Owners and people with a share see this." It shows what you are owed now, this month so far, how you are paid, the last statements by studio, who shares it, and Bring a fan. Each row appears with the unit that brings its page.

- **`December so far` counts extras and fans only**, and says `The makers' pool is added on the 10th.` (proposed). A pool number before the month ends would be a guess.
- `Final on 10 January` and `Coming on 15 January` use the real calendar, holidays too.
- Anything stopping your pay is one card on top, from the one rule in 6.4. Held money has its own line, with its reason.
- While the provider is `off`, every maker sees `No money yet` and no way to add a bank.

### 4.2 A line that looks wrong

`Ask` beside a line opens a box of up to 500 letters, for 90 days after the statement went final. It makes a `StatementQuestion`. A person at Ruken answers once, at `/staff/money/questions`; the answer shows under the line and in the Studio inbox. No answer time is promised: "never promise how long a check takes … say "We'll tell you soon" instead" (owner's card, 2026-12-05 16:49 UTC). If the maker was right, a fix line follows, with its two people. Ten questions a day for each person.

Help chats come with Slice 11, so these questions have their own small room until then.

### 4.3 The file

`Save as a file` gives the statement as CSV, with names as they are today. A name that starts with `=`, `+`, `-` or `@` gets a `'` in front, so a spreadsheet can't run it.

### 4.4 The public split page (`/@pixelfern/money`)

"It shows shares, never amounts." The makers' 70% and how it is split, how a membership reaches makers, and each person's percent. It exists for any maker with a game out, and follows the profile's own rules for who can see whom. A person with no public page, or under 18, shows as `A team member` (proposed). No answer on this address holds an amount.

### 4.5 In the Store room and Numbers

Slice 9's Store room gains `$389.26 to you` beside each extra's count, and Numbers gains `You earned`. Both come from posted sales and say `after fees`. Someone who may only see numbers, and has no share, does not see them.

## 5. Shares and fans

### 5.1 Who shares it

- **A studio's money is split by whole percents that add up to 100**, at least 1 each, at most 10 people. With no split made, all of it is the maker's.
- **People are added by their Ruken address.** The mockup says "To share the money, add people in Team first." Teams come with slice 4b, so until then the address is the way in. Someone who blocked the maker, or whose account is closed or on hold, can't be added.
- **Only the studio's maker asks.** With 4b, an Owner.

### 5.2 Everyone says yes

1. The maker sends the new shares. One `ShareAsk` is open for a studio at a time; the database holds that.
2. **Everyone in the old split or the new one must say yes**, someone losing their share too. The asker's own yes is given by asking. Each person sees old and new side by side, and `People can see your share on this studio's money page` (proposed words).
3. A person can change their answer while the ask is open. A no leaves the old shares as they are. The maker can ask again, which clears every answer, or take it back.
4. The last yes, in one transaction holding the ask's row, writes a `SplitVersion` that starts **the month after**, by the server's clock in Chicago. So no month that has begun ever changes shares, and none that is final can.
5. Two last answers at once: one waits for the other, and the second sees every answer. A take-back and a last yes: whichever holds the row first wins, and the other is told.

A split is never edited. The newest version whose first month has come is the one that counts.

### 5.3 Bring a fan

- **The link** is `ruken.io/join/@pixelfern`, for any maker with a game out. The page is the join page with one line naming the maker.
- **No cookie.** The maker stays in the address through signing up and the age question, because `safeNext()` keeps a `/join/…` address. The join press sends it, the server looks the maker up again, and `joinBeta()` writes the three columns that already exist on `CheckoutIntent` and `MembershipStart`.
- **Who counts**: someone whose first membership ever starts from that link. "Someone who was already a member doesn't count." Not the maker themselves. The link in the address when they join wins; nothing is remembered from an earlier visit.
- **It works during the beta**, when nobody pays. The 12 months are counted from the fan's first payment, so a fan who joins the free beta is worth something when paying starts (decision 9).
- **The maker sees** how many fans and what they brought, by month. Never who.
- It "comes from the makers' pool, never from the fan".
- **The landing gets its approved line back**: `Bring a fan, and for their first 12 months half of their makers' share is yours, whatever they play.` "It … gets one line on the landing" (owner's card, 2026-12-12 02:54 UTC). It is true once this unit records who brought whom. The page shares the link with the library's own `ShareCard` and `QRBox`.
- A maker who joins from their own link under a second account pays $9.99 to get about $2.35 back, and a refund takes that back, so the link can't be milked.

## 6. Being paid

### 6.1 How the money sits, and what is not known

"All money is held as USDC in the middle" (owner, 2026-12-06 20:20 UTC), and "no Bitcoin or Solana" to cash out (2026-12-12 04:59 UTC). What the provider's pages say fits this with no crypto code of ours: checkout money settles into a **Coinflow Balance**, held as USDC by Coinflow, and a payout leaves from it to a bank as dollars or to a wallet as USDC. Ruken holds no key and signs nothing. Solana here is the network that USDC sits on, not the coin the owner ruled out.

- The books are in cents. One cent is one hundredth of a USDC. No exchange rate appears anywhere.
- "Until payday your money waits as USDC, a digital dollar" is true only once settlement to that balance is switched on (Gate 3).
- **What it costs is not public.** Payout rates are in Coinflow's contract. The port returns the fee it was charged, and Ruken pays it (decision 14). No screen says "about $10" until a real number is known.
- A company can hold other people's money only under rules that differ by place. Whether Ruken needs a licence, or Coinflow's covers it, is a question for the owner's lawyer before real money.

### 6.2 The three ports

```ts
// src/features/money/ports.ts (new)
type Down = { down: true };

/** Money that came in, as the provider sees it. */
export interface Takings {
  readonly name: "off" | "fake" | "coinflow";
  /**
   * What was kept from one payment and the tax inside it, and what giving it back cost, once it was given back.
   * `wait`: the provider doesn't know yet.
   */
  costs(payment: { id: string; cents: number }): Promise<{ feeCents: number; taxCents: number; refundFeeCents?: number } | { wait: true }>;
  /** Every dispute opened or decided since then, as it stands now. */
  disputes(since: Date): Promise<ProviderDispute[] | Down>;
  /** Fight it with these words, or give the money back. The same answer twice is one answer. */
  answer(disputeId: string, how: { fight: string } | { giveBack: true }): Promise<"done" | "too-late" | "unsure">;
  /** All of one month's payments, refunds and disputes, to compare with ours. */
  report(month: Month): Promise<{ id: string; kind: "payment" | "refund" | "dispute"; cents: number }[] | Down>;
}

export type Way = { bank: string } | { usdc: string; network: string };
export type Found =
  | { id: string; status: "sent" | "paid" | "failed" | "returned"; reason?: string; feeCents?: number }
  | { none: true } | Down;

/** Money going out. */
export interface Payouts {
  readonly name: "off" | "fake" | "coinflow";
  /** Where a person gives the provider their bank and proves who they are. */
  bankForm(person: string, back: string): Promise<{ url: string } | Down>;
  /** What the provider knows of them. The token means nothing to anyone else. */
  person(person: string): Promise<
    { check: "none" | "waiting" | "passed" | "failed"; bank: { token: string; last4: string; country: string } | null } | Down>;
  /** What the provider holds for Ruken: ready to send, and on its way in. */
  held(): Promise<{ readyCents: number; comingCents: number } | Down>;
  /**
   * The same key sends money at most once. `refused` means nothing left and nothing will.
   * `short`: the balance is too low, and nothing left. Anything less certain is `unsure`.
   */
  send(payout: { key: string; person: string; to: Way; cents: number }): Promise<
    { sent: string } | { refused: "bank" | "wallet" | "person" | "other" } | { short: true } | { unsure: true }>;
  /** What became of a key. `none`: the provider has never seen it. */
  find(key: string): Promise<Found>;
}

/** The form the law wants before the first payout. Ruken never holds a tax number. */
export interface TaxForms {
  readonly name: "off" | "fake";
  form(person: string, where: "us" | "other", back: string): Promise<{ url: string } | Down>;
  state(person: string): Promise<{ state: "none" | "done" | "fix" } | Down>;
}
```

`takingsOf(root)`, `payoutsOf(root)` and `taxFormsOf(root)` pick by `root.auth.production`, as `storePaymentsOf` does. **`coinflow` stays a name.** No file imports a real adapter, because there is none.

The fakes keep no memory. A fee is 2.9% of the price, to the nearest cent, plus 30¢, and tax is 0. `report`, `held` and `find` answer from our own rows, so a preview's books always agree; a test hands in a stand-in that doesn't. The fake's bank and tax forms are one test page, `404` in production. What a payout does is written in the fake bank's token or the wallet's last letters: it goes through, is refused, is `unsure` once, or comes back after it was paid. So tests for lost answers use a stand-in that remembers each key and counts what it sent, as Slice 9's do.

### 6.3 A bank or a wallet

- **First, is it you.** Your password, or the 6 numbers we text you. `credentials.ts` already does the first and the limits of both. It gains one purpose, `pay`, and answers a proof that lasts ten minutes in this session. No way to be paid is saved or changed without it.
- **A bank** is added on Coinflow's own form in a frame, and Coinflow checks who you are there. Ruken keeps a token, the last four numbers and the country.
- **A wallet** is an address you type. Coinflow does not check it and keeps nothing, so **Ruken must keep it**, and the drawn line "Coinflow does the paying, so Ruken never keeps your details" is true only for a bank. The wallet screen gets its own line (proposed: `We keep this address so we can pay you. Only people who run payday can see it.`). The shape is checked, it is shown again in full, and you press `Yes, that's mine` (proposed). "Check it twice. Money sent to a wrong address can't come back."
- **One network, named on the screen.** The drawing shows a `0x…` address. Which network is a choice with Coinflow (Gate 3); in the fake it is one constant.
- **The 10th decides.** A way saved before midnight on the 10th, Chicago time, is used on this payday. Later ones start with the next: "A change made before the 10th counts for that month's payday." A change is a new row, so the way a payday was made with is never lost.
- **A changed way is always told** to the person, in the Studio inbox (Unit K1). A text comes with Slice 11.
- **"Your bank said no."** That way is not used again until the person goes through `Fix it`, which saves a way again as a new row. The money goes on the next payday (decision 16).

### 6.4 Can this person be paid now?

One pure rule, `payState()`, first match wins. The Studio, the payday list, the staff's list of people and the send all use it.

| State | When | What the person sees |
|---|---|---|
| `off` | the provider is `off` | `No money yet` |
| `suspended` | an active `AccountHold` | why, as Slice 8 tells them |
| `in-flight` | an earlier payout is still `sending` (7.4) | `We're asking Coinflow about your last pay` (proposed) |
| `owes` | owed below zero | the amount comes off what you earn next |
| `nothing` | owed zero | `No money yet`, or the last pay |
| `under-18` | under 18 (section 8.2) | your money is safe; we can't pay it yet (proposed) |
| `no-way` | no bank or wallet | `Add one` |
| `bank-no` | the last payout on this way was refused or came back | `Your $353.04 is safe with us. Check your bank, and we send it again once it's fixed.` |
| `confirm` | staff asked them to confirm a new wallet | `Is this wallet yours?` (proposed) |
| `checking`, `check-no` | the provider's ID check | `Coinflow is checking`, or what to do |
| `tax` | no tax form, or one to fix | `One more thing: the tax form` |
| `next-time` | the way came on or after the 10th | `15 December is already set`, and `A change now starts on 15 January.` |
| `small` | under $25 | `Paid once you're owed $25` |
| `ready` | none of these | `Paid on 15 December` |

Held money is taken out of what is owed before this rule runs, and shown on its own line with its reason. A leaving person's last pay has no $25 rule.

### 6.5 The tax form

"The law says we need this before we pay you." The drawing has a form on our own page, with an SSN box and `Ending 4417`. **Ruken keeps no tax number, whole or in part.** The form is a tax company's, in a frame, behind the `TaxForms` port; Ruken keeps `us` or `other`, and `done` or `fix`. "Your pay doesn't stop while we check a changed form" holds: once `done`, only `fix` stops pay. Who that company is, and who files forms at the end of a year, is Gate 3.

## 7. Payday

### 7.1 Two jobs, on the two cron lines that already run

| Path | On | Does |
|---|---|---|
| `/jobs/money` **(new)** | `17 9 * * *`, before `/jobs/purge-accounts` | post payments, refunds, disputes; look at late payouts; add up play; close a month from the 8th |
| `/jobs/payouts` **(new)** | `0 * * * *`, after the three there now | look up payouts in flight; send the next ones |

Each step runs on its own: one that fails is counted and the next still runs, and the path then answers `500` so Cloudflare shows it. **With the adapters `off`, both answer `{ idle: true }` before any query.** The job secret guards both, as it does the others. The worker stays at two crons.

### 7.2 The states of a payout

```mermaid
stateDiagram-v2
  [*] --> ready: on the list
  ready --> left_out: stopped, held or no longer payable
  ready --> sending: money set aside, about to call
  sending --> sent: the provider has it
  sending --> failed: refused, short, or never got there
  sent --> paid: the provider says it reached the bank or wallet
  sent --> failed: the provider says it failed
  paid --> returned: the bank sent it back
  failed --> paid: it arrived after all
```

`sending` means **we don't know**. It has no way out but the provider's own word: found, refused, or, once we have stopped trying, a full day of `none`.

A pay run is `asked`, `approved`, then `done`, or `stopped`.

### 7.3 Making the list

A person with `money_move` presses `Start payday`:

1. **Before the lock**: ask the provider about people whose ID check wasn't passed last time, and what it holds ready.
2. **In one transaction under the ledger's lock**: read what each person is owed from the final months, run `payState()`, and write the run, one `ready` payout for each payable person with the way it will use, and the `StaffAsk`. The amount is the server's. One payout covers all studios a person shares in.
3. **Refuse** if a run for this payday is already asked, approved or done; if no month is final; if the provider doesn't answer; or if the total is more than it holds ready.
4. The page shows the total, the count, who can't be paid and why, and `Look at these first` (7.7).

**The second person says yes** to a list with a count, a total and a hash; if any of it is not what is stored, the answer is `409`. The yes sends nothing. It lets the hourly job send from the 15th on.

**Nobody pays themselves.** With two people, one asks and the other says yes, so each one's own payout has someone else's hand on it. While the owner is alone, their own payout is left off the list with that reason (decision 25).

**Stop** works at any moment, by one person with a reason: every payout still `ready` becomes `left_out`, and none starts after it. One already `sending` can't be called back, and the page says so; it is not sent a second time either (7.4). A stopped payday can be started again in the same month: the new list is made from what is owed then, so nobody already paid is on it.

### 7.4 One payout, whatever happens

`/jobs/payouts` is the only thing that sends money. It takes up to 100 payouts an hour, and stops for that hour after 8 minutes, or when 3 new ones in a row get no clear answer. New ones go before second tries, so one payout nobody can explain never holds up the rest. For each one:

1. **Set it aside** (one transaction). Lock the ledger, the run, then the payout. Go on only if the run is `approved` and its day has come, the payout is `ready`, the `payouts` switch is on, the person has no `AccountHold`, their way has not been refused since, and they are still owed at least this much. Otherwise mark it `left_out` with the reason. Post `payout:<id>:start`, move it to `sending`, commit.
2. **Send**, outside any transaction, with **the payout's own id as the key** and 20 seconds to answer.
3. **Write down the answer** (one transaction, the same locks, only if it is still `sending`):
   - `sent`: post `payout:<id>:sent`, keep the provider's id.
   - `refused`: post `payout:<id>:refused`, `failed`. The money is owed again. If it was the bank or the wallet, that way is marked as refused.
   - `short`: the same, and the run stops. It isn't the person's fault, and their way stays good.
   - `unsure`, an error, or no answer: **write nothing**. It stays `sending`.
4. **Look before trying again.** Each hour, for every payout `sending` for over 2 minutes, ask `find(key)`:
   - found: write down what it says.
   - `none`, and `sending` for over 30 minutes: send again **with the same key**, but only while the run is approved, the switch is on and the person has no hold. The provider refuses a key it has seen, so if the first call was only slow this can't pay twice; that refusal is an `unsure`, and we look again.
   - `none` at every look for 24 hours after a stop, the switch or a hold ended the trying: the provider never had it. Post `payout:<id>:refused`, `failed`.
   - `down`: leave it.
5. **Keep looking.** `sent` ones are asked about each hour. `paid` and `failed` ones are asked about daily for 30 days, because a bank can send money back days later and a failure can turn out to have arrived. A `failed` one the provider now has counts as `paid`.

**A second key is used only after a sure no.** A payout that failed stays failed for good. The person is on the next payday's list with a new payout, a new id and so a new key, and only because the money went back to what they are owed.

**A payout nobody can explain** stays `sending`: not paid twice, and not lost, because it sits in `payouts:sending` and shows on the Payday page after a day (proposed: `We're asking Coinflow about this one`). No button here can settle it by hand. That is a real-money question (Gate 3).

### 7.5 When it stops half way

| It stops | What is stored | What happens next |
|---|---|---|
| Before the list is written | nothing | press again |
| After the yes, before any send | `approved`, all `ready` | the next hour starts |
| After setting money aside, before the call | `sending`, no provider row | looked up: `none`; sent again after 30 minutes, same key |
| After the call, before the answer is written | `sending`, provider has it | looked up: `sent` |
| After the 40th of 90 | 40 done, 50 `ready` | the next hour takes the other 50 |
| The balance runs short at the 41st | the 41st `failed` for `short`, 49 `left_out`, run `stopped` | top up, start payday again: the list is the 50 still owed |
| The `payouts` switch goes off | nothing new starts; look-ups go on | on again needs two people |
| `paid`, then the bank returns it | `returned`, owed again | that way is marked as refused; next payday |
| `failed`, then it arrives | `paid`, and what is owed goes down again | if they were paid again meanwhile, the extra shows as owed back, and the room names it |
| The next payday comes with one still `sending` | its money is not in what is owed | the person is left off that list, so nothing more goes out until the first one is explained |

### 7.6 Two at once

| Two of | What holds it |
|---|---|
| `Start payday` pressed twice | one run for each payday, by a unique index; the second answers the first |
| Two yeses | the ask's row; the second sees it answered |
| Two hourly jobs, or one that runs long | the payout's row: only one moves it from `ready` to `sending` |
| Stop and a send | the run's row: the send that got it first goes, the next finds the run stopped |
| A hold and a send | the ledger's lock: whichever is first; then either the money is gone or there isn't enough owed and it is `left_out` |
| Two runs of the daily job | the ledger's lock and one key for each fact; `PlayDayRun` has one row a day |
| Two final presses | the ledger's lock; the second sees `final` |
| Final and a late refund | the lock: the refund goes in the month that is open when it gets it |
| A changed bank and the list | the list keeps the way it was made with; a change after the 10th waits a month |
| A purge and a payout | the purge waits until nothing is in flight (section 8.3); past 80 days the way outlives the purge until the payout ends (9.3) |
| Two cash-outs by Ruken | one open Ruken run, by a unique index |

### 7.7 Held money

"Money from suspected fake play is held and the maker told plainly; if fake it goes back to the makers' pool next month, if not it is paid next payday" (owner's card, 2026-12-12 04:53 UTC).

- **Holding takes one person** with `money_hold`, a reason the maker will read, and a final month. They hold a whole studio's month, or one game's pool share, or the part of it that came from accounts they tick. The server works out the cents: the game's share times those accounts' seconds over all its seconds.
- It is taken from each sharer's payable by their percent. **Only what is still owed can be held.** Money already sent is never asked back.
- **Letting it go, or calling it fake, takes two.** Fake money goes into the open month's pool, for everyone.
- `Look at these first` on the Payday page is three plain queries, not an AI: over half of a game's paid hours from accounts under 30 days old; a wallet saved in the 14 days before the 10th; an amount over five times the person's last pay. They only point. A person decides.
- **Lifting a suspension pays nobody.** The mockup says "Their $100 stays held until two people pay it". A suspended person is not payable, and the next payday, which two people agree, is what pays them.

## 8. When things go wrong or change

### 8.1 Disputes

The daily job asks for disputes. A new one takes the money out of `coinflow:held` at once. Staff see who, what, how much, the answer-by date, and what we know: when it was bought and whether it was played. `Send the answer` or `Don't fight it, give it back`. The answer goes to the provider first, outside a transaction; only its own later word that a dispute is won or lost moves the ledger. `too-late` and `unsure` say so and change nothing.

A buyer keeps the extra: "no refunds for extras", and a dispute doesn't change what they have (decision 12). A lost dispute on a membership payment ends those days, as a refund does.

### 8.2 Each case, and what the ledger does

| Case | What happens | The ledger |
|---|---|---|
| **A refund** (membership only) | Ruken and the pool give back what they got from it, in the month it happens. Ruken bears the lost fee | 2.3. If the payment is from this same month, no fan line is ever made for it |
| **A dispute** | Money leaves when it opens. Won: it comes back. Lost: the maker and Ruken each give back their part, on the open month's statement, and Ruken bears the fees | 2.3 |
| **A game taken down or off** | No new sales or play. What it earned before stays earned | nothing moves |
| **A maker suspended** | Their games follow Slice 8. What they are owed stays theirs and is not paid while the hold lasts | nothing moves |
| **A maker banned for good** | The same, with no end. It is never taken from them by a rule. Fake-play money can be held and sent back to the pool by two people. The rest waits for the owner's rule | nothing moves |
| **A maker deletes their account** | Section 8.3 | the last pay goes out first; after that nothing is earned |
| **A buyer or a fan deletes theirs** | The sale and the payment stay, with no name | nothing moves; a brought fan who is gone makes no more payments |
| **A maker under 18** | They sell, earn, share and see statements like anyone. **Their pay waits** until the owner and Coinflow say how (decision 18) | owed, not paid |
| **A person under 18 in someone's split** | The same, for their share only | owed, not paid |
| **A split changes** | From the month after the last yes | earlier months keep their shares |
| **Someone in a split leaves Ruken** | "The leaver's share stops at the end of the month", then goes to the studio's maker | from the next month |
| **A price changes** | The purchase row has the price that was paid | nothing |
| **A rate changes** | A new dated row from a later month, after the owner says so and makers are told | old payments keep the old rate |
| **Coinflow's fee was not what we posted** | A `books` fix, two people; Ruken bears it | `coinflow:held` against `platform:costs` |
| **A mistake on a final statement** | A fix line on the open month's, naming the old one, as drawn: "This can't be undone; a mistake is fixed on next month's statement." | `studios:<open month>` against `platform:costs` |
| **A sale lands after its maker is gone** | Only possible after the 80 days of 8.3. Ruken holds the game then, so the maker's part is Ruken's too | all of what is left to `platform:revenue:extras`; shown on the Money page |
| **A refund or lost dispute lands after its maker is gone** | Nobody is left to take it from | their part to `platform:costs` |

### 8.3 Leaving

"Money owed is paid out first" (owner's card, 2026-12-06 19:29 UTC). The staff mockup shows the same: "a payout is still owed, so it waits for payday on 15 December, then deletes."

- **Asking to delete.** The card says what is owed, and that it is paid first. With no way to be paid it says `Add a way to be paid first, or we can't pay you`, and someone under 18 is told we can't pay them later (proposed words). Nothing is blocked.
- **After 14 days** the purge asks `mayGo(userId)`, a function its route is handed. If money is coming, `money` writes `MoneyLeaving` with today as the last day, takes their extras out of the store, and answers no. The account stays closed and signed out, as in the 14 days. Their games stay up and earn nothing for them from then on. **People who shared that studio's money earn nothing from it after that day either.** The owner's rule hands the games to the studio, and a studio can only outlive its maker once teams exist (slice 4b).
- **It answers yes** when their last month is final, nothing is owed or on its way, and no checkout for one of their extras is still `paying`; or when they can't be paid, because there is no way, the check failed, their account is on hold or they are under 18; or after **80 days**. Money held for a look counts as owed. The longest honest wait is 79: a last month that starts today, its payday missed, and the next one.
- **Then the purge** does what it does now, and deletes the wallet or bank token, the check and tax states, open asks and the text of their questions. Purchases, entries, statements, old splits and payouts stay, against a tombstone with no name.
- **Money nobody can be paid** stays owed to the tombstone, and `/staff/money/people` lists it. Ruken never keeps it by a rule. What the law wants done with it is the owner's question (Gate 6).
- With the provider `off`, `mayGo` answers yes at once, so nothing changes in production.

### 8.4 Ruken's rooms

New powers in `jobs.ts`: `money_see` (Owner, Lead, Money, Read only), `money_hold` (Owner, Lead, Checker, Money), `money_move` (Owner, Lead, Money). The `money` tick adds the first and last. The room `money` opens with `money_see`.

- **A fresh code.** V1's rule was "money actions need a second person and a fresh code from an authenticator app". Slice 8 left it to this slice. So each press that can let money leave takes the 6 digits: start payday, its yes, letting held money go, a fix, a new way for Ruken, a cash-out and its yes. The code is checked and used up by `totp.ts`, in the same transaction as the press. While the owner is alone, one code and one `Sure?` do both halves.
- **Ruken's money** (`#rmoney`): by month or year, money in, tax and fees, Ruken's part of each, given back, what is owed to makers, what was paid. All from the ledger, so the rows add up. Its list of money rooms shows a number where something waits.
- **Payments** (`#pay1`): one payment, its split, what became of it, and the person behind Slice 8's `WhyGate`.
- **Close a month** (`#mclose`): the check, the differences, final, the past months, and a file for the accountant with ids and no names.
- **Who can be paid** (`#canpay`): counts by `payState()`, then the list. No line about `$600`; that number is out of date, and the year-end part waits for a tax adviser.
- **Cash out** (`#rcash`): what Ruken can take is its part from final months, less costs, less what it has taken, less what the owner keeps back for running costs and refunds. If the open month has already lost money, that comes off too, and it is never more than the provider holds beyond what is owed to others. **What makers are owed is in other accounts and can't be in this sum.** Then the same run, the same second yes, the same job and the same rules as a payday, with one payout on it. "Only the owner can change where Ruken's money goes."
- **The `payouts` switch** joins `/staff/set-up`. One press turns it off, with a reason; on again needs a second yes. Makers then see `Payday is paused. Your money is safe.`

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Three folders, all in Unit A, after `20261224090200_slice9_membership_money`. Each opens `BEGIN; SET LOCAL lock_timeout = '5s';` and ends `COMMIT;`. Each only creates.

**Amounts are whole US cents**: `INTEGER` for one payment, `BIGINT` for sums. *Append-only* means triggers that refuse `UPDATE`, `DELETE` and `TRUNCATE`. *Forward-only* means `guard_forward_only`, plus one that refuses `TRUNCATE`.

**`20261226090000_slice10_money_in`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `MoneyIn` | `id`, `kind` (`extra`, `membership`), `sourceId`, `paymentId`, `gameId?`, `makerUserId?`, `period`, `cents`, `taxCents`, `feeCents`, `makersCents`, `rukenCents`, `rules`, `at` | append-only; unique `(kind, sourceId)`, unique `paymentId`; CHECK the four parts add up to `cents`; CHECK game and maker set exactly for an `extra`; CHECK the month's shape; index `(makerUserId, period)`, `(period)` |
| `MoneyBack` | `id`, `moneyInId`, `kind` (`refund`, `dispute`), `refId`, `period`, `cents`, `taxCents`, `makersCents`, `fanCents`, `rukenCents`, `lostCents`, `at` | append-only; unique `moneyInId`; unique `(kind, refId)`; CHECK the five parts add up |
| `StudioLine` | `id`, `makerUserId`, `period`, `kind` (`fan`, `fan_back`, `dispute`, `fix`), `refId`, `cents`, `gameId?`, `says?`, `at` | append-only; unique `(kind, refId)`; CHECK `cents <> 0`, above zero for a `fan` and below for the next two; index `(makerUserId, period)` |
| `MoneyDispute` | `id`, `providerDisputeId`, `moneyInId?`, `cents`, `feeCents`, `reason`, `respondBy`, `state` (`open`, `answered`, `won`, `lost`), `answer?`, `openedAt`, `answeredAt?`, `endedAt?` | forward-only; unique `providerDisputeId`; index `(state, respondBy)` |
| `MonthCheck` | `id`, `period`, `oursCents`, `theirsCents`, `entries`, `differences` JSON, `agrees`, `byId?`, `at` | append-only; index `(period, at)` |

**`20261226090100_slice10_money_shares`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `ShareAsk` | `id`, `studioUserId`, `state` (`open`, `agreed`, `taken_back`), `askedAt`, `endedAt?` | forward-only; partial unique `studioUserId` where `open` |
| `SharePart` | `askId`, `userId`, `percent`, `answer?` (`yes`, `no`), `answeredAt?` | primary key `(askId, userId)`; CHECK 0 to 100, where 0 is someone losing their share; index `userId` |
| `SplitVersion` | `id`, `studioUserId`, `fromPeriod`, `askId`, `at` | append-only; unique `askId`; index `(studioUserId, fromPeriod)` |
| `SplitShare` | `versionId`, `userId`, `percent` | append-only; primary key `(versionId, userId)`; CHECK 1 to 100; a deferred trigger that a version's percents add up to 100; index `userId` |
| `StatementQuestion` | `id`, `statementId`, `lineKey`, `userId`, `says`, `askedAt`, `answer?`, `answeredById?`, `answeredAt?` | CHECK lengths; CHECK the three answer columns set together; index `(userId, askedAt)`; partial index where unanswered |

**`20261226090200_slice10_money_out`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `PayoutWay` | `id`, `userId`, `kind` (`bank`, `usdc`), `token?`, `address?`, `network?`, `last4`, `country?`, `addedAt`, `refusedAt?`, `confirmAskedAt?`, `confirmedAt?` | CHECK a bank has a token and no address, a wallet an address and network and no token; index `(userId, addedAt)` |
| `PayoutPerson` | `userId`, `check` (`none`, `waiting`, `passed`, `failed`), `checkAt?`, `taxWhere?`, `tax` (`none`, `done`, `fix`), `taxAt?` | primary key `userId` |
| `PayRun` | `id`, `kind` (`makers`, `ruken`), `period`, `state` (`asked`, `approved`, `done`, `stopped`), `askId`, `count`, `totalCents`, `listHash`, `startsOn`, `why?`, `createdById`, `createdAt`, `approvedAt?`, `endedAt?` | forward-only; partial unique `period` where `makers` and not `stopped`; partial unique one `ruken` run `asked` or `approved` |
| `Payout` | `id`, `runId`, `userId?`, `wayId`, `cents`, `state` (7.2), `providerId?`, `reason?`, `sendingAt?`, `sentAt?`, `paidAt?`, `endedAt?`, `createdAt` | forward-only on the moves of 7.2; unique `(runId, userId)`; partial unique `userId` where `ready` or `sending`; partial unique `runId` with no `userId`, so a cash-out is one payout; unique `providerId`; CHECK `cents > 0`; CHECK a `providerId` when `sent`, `paid` or `returned`; index `(state, sendingAt)` |
| `PayoutCall` | `id`, `payoutId`, `what` (`send`, `find`), `answer`, `at` | append-only; index `(payoutId, at)` |
| `MoneyHold` | `id`, `studioUserId`, `period`, `gameId?`, `cents`, `says`, `state` (`held`, `paid`, `fake`), `byId`, `askId?`, `at`, `endedAt?` | forward-only; CHECK `cents > 0`; index `(state)`, `(studioUserId, period)` |
| `MoneyHoldPart` | `holdId`, `userId`, `cents` | append-only; primary key `(holdId, userId)`; CHECK `cents > 0` |
| `RukenReserve` | `id`, `costsCents`, `backCents`, `byId`, `at` | append-only; CHECK both 0 or more. The newest counts |
| `RukenWay` | `id`, `kind`, `token?`, `address?`, `network?`, `last4`, `byId`, `at` | append-only; the CHECK of `PayoutWay`. The newest counts |
| `MoneyLeaving` | `userId`, `lastDay`, `at` | append-only; primary key `userId` |

- Every foreign key is `ON DELETE RESTRICT` and on a new table. Staff columns, `askId`, `wayId` (a `PayoutWay`, or a `RukenWay` on a cash-out), `refId` and `sourceId` are plain ids: a way is deleted at the purge, and staff leave.
- **Reused as they are**: `LedgerPeriod`, `JournalEntry`, `JournalLine`, `PlayDay`, `PlayDayRun`, `PoolRun`, `PoolShare` (`play` rows only) and `Statement`. Nothing is added to them. `JournalEntry.kind` uses the ten words it has: sales and memberships are `payment`; refunds `refund`; disputes `chargeback`; the pool `pool_share` and `pool_carry`; share-outs `release`; payouts and cash-outs `transfer`; payout fees `payout_cost`; holds and fixes `correction`.
- **A row changes only when its `state` moves**, in a forward-only table. So each look at a payout is a `PayoutCall` row and not a counter on the payout.
- **An older Worker is unharmed.** It knows none of the new tables, and writes none of the old ones. `hasMoney()` starts answering yes for people who are owed, which is what it is for.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/slice10_money_out.sql`, `slice10_money_shares.sql` and `slice10_money_in.sql`, run in that order. Each is one transaction: `LOCK TABLE … IN ACCESS EXCLUSIVE MODE`, a `DO` block that raises `slice10 rollback refused: "<Table>" holds rows`, then the drops, with no `CASCADE` and no `IF EXISTS`. **They never touch V1's money tables**, so after a first real entry the way back is the old Worker, not a rollback file: the journal keeps what happened.

`tests/scripts/slice10-migrations.pg.ts` follows `slice9-migrations.pg.ts` step by step:

1. Every migration up to `20261224090200_slice9_membership_money`, with rows in `User`, `Game`, `ExtraPurchase`, `MembershipCharge`, `MembershipRefund`, and V1's `LedgerPeriod`, `JournalEntry`, `JournalLine`, `PlayDay` and `Statement`.
2. The three new files. Every earlier table's columns, constraints, triggers and rows are unchanged.
3. The statement reader passes each file: creates only, each on a table the same file makes.
4. Each CHECK, unique key, partial index and deferred trigger refuses what it should: parts that miss by a cent, shares of 99, a second open ask, a second makers' run for a month, a second payout `sending` to one person, a way with both a token and an address.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on every append-only table; each move that 7.2 doesn't draw refused on `Payout`, and each like it on the others.
6. The Worker of the last merged Slice 9 commit still runs its own queries: a purchase, a refund, a purge.
7. Each rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, the three rollbacks leave the schema equal to step 1; the migrations then run again.
9. A held lock on `User` makes the migration fail within 5 seconds and change nothing.

### 9.3 Leaving, purge and append-only

| Rows | When the person is purged |
|---|---|
| `PayoutWay` | deleted. It holds a wallet address or a bank token. One with a payout still `sending` is kept for that payout, and the daily job deletes it when it ends |
| `PayoutPerson` | deleted. The tax company keeps its own form |
| `StatementQuestion` they asked | deleted, with its answer |
| `ShareAsk` still `open` that names them | taken back; their `SharePart` rows on it deleted |
| Older `SharePart` rows, `SplitVersion`, `SplitShare` | stay: who had what share is part of the books. The page shows `Someone who left` |
| `Statement`, `JournalEntry`, `JournalLine`, `PoolShare`, `PlayDay` | stay: ids only |
| `MoneyIn`, `MoneyBack`, `StudioLine`, `MoneyDispute`, `MoneyHold`, `MoneyHoldPart` | stay |
| `Payout`, `PayoutCall`, `PayRun` | stay. They hold no bank number and no address |
| `MoneyLeaving` | stays, so no later month pays a studio for days after they left |
| `MembershipStart.broughtByUserId` | stays, for both sides |

The purge deletes these inside `finishDeletion()`, after the `User` lock Slice 9 gives it, and before the tombstone. **It ships (Unit J) before any unit that lets a person write a row it must clean**: J merges before D1, E1 and F2.

### 9.4 The preview seed

`scripts/seed-money.ts` **(new)**, called by one line in `scripts/seed-preview.ts`, on accounts of its own. It goes through `postEntry()`, so a seeded ledger adds up or the seed fails.

- A studio of two people at 60 and 40, with two final months and one closed one; a second studio with one person. A maker with nothing yet. Payments, a refund, an open dispute, a held share, and a question waiting.
- People in each `payState()` that a row can make. A past payday with `paid`, `failed` and `returned` payouts, and no run open.
- An open share ask, and a brought fan.
- **It doesn't go stale.** Its months are fixed, in the past, and it only inserts. It never makes the current month.
- **No journey presses Final, a hold, a payday's yes, a fix or a cash-out on the shared preview.** They change the whole preview's books and can't be taken back. They are proved in Postgres tests on their own databases, and drawn in stories.

## 10. Feature architecture, layers, words, rules and security invariants

```text
src/params/month.ts                             new
src/features/money/                             new
  money.ts, money.browser.ts
  ports.ts         the three ports, and Month
  adapters.ts      takingsOf, payoutsOf, taxFormsOf, and off
  fake-takings.ts, fake-payouts.ts, fake-tax.ts
  sums.ts          percents and leftover cents
  calendar.ts      Chicago days, months, holidays, the four dates of a month
  rules.ts         the dated rates
  month.ts         sharePool, studioTotals, statementOf: pure
  split.ts         sharesFor a month, and what a change asks of whom
  pay-state.ts     payState, wayFor a payday
  daily.ts         the steps of /jobs/money
  payday.ts        the steps of /jobs/payouts
  shares.ts, ways.ts, questions.ts, fans.ts, holds.ts, disputes.ts, cash-out.ts
  SplitPage.svelte
  store/           every file here may use Prisma
    fake-rows.ts, ledger.ts, incoming.ts, play-days.ts, months.ts, statements.ts, disputes.ts, fixes.ts,
    shares.ts, ways.ts, payday.ts, holds.ts, desk.ts, cash-out.ts, questions.ts, fans.ts, leaving.ts
src/features/studio/money/                      new
  MoneyPage, StatementPage, SharesPage, ShareAskPage, PayPage, AddWay, TaxPage, FansPage (.svelte)
src/features/staff/money/                       new
  RukenMoney, PaymentPage, MonthClose, Disputes, DisputeCase, FixForm, HeldMoney, HeldPlays,
  Payday, WhoCanBePaid, CashOut, MoneyQuestions, CodeBox (.svelte)
src/lib/words/money/, src/lib/words/moneydesk/  new: {en,index,shape}.ts each
```

**Every name this slice adds.** The files in the tree, and the test, story and seed files that sections 9, 10 and 13 name; the twenty tables of 9.1 and an enum for each list of words there; the powers `money_see`, `money_hold`, `money_move` and the room `money`; and the functions `postEntry`, `lockLedger`, `postPayments`, `postRefunds`, `rollUpPlay`, `closeMonths`, `checkMonth`, `makeFinal`, `sharePool`, `studioTotals`, `statementOf`, `sharesFor`, `payState`, `wayFor`, `buildPayday`, `approvePayday`, `stopPayday`, `sendNext`, `settlePayout`, `lookUpPayouts`, `holdMoney`, `endHold`, `postDispute`, `addFix`, `mayGo`, `stopSelling`, `freshCode`, `bringerOf`, `rukenReady`, `takingsOf`, `payoutsOf` and `taxFormsOf`.

**Every name that is not on `main` yet.** Slice 8's: `AccountPage.svelte`, `WhyGate`, `switches()`, `/staff/set-up`, `/api/staff/asks`, `src/features/staff/refunds.ts`. Slice 9's: `ExtraPurchase`, `MembershipCharge`, `MembershipRefund`, `GameExtra`, `StoreRoom.svelte`, `store.ts`. If one lands under another name, the unit that uses it follows the code.

### Layers

B1 writes both barrels whole, and every file of the tree under `src/features/money/` empty for the unit that fills it, as Slice 9's B1 does. No later unit changes a barrel.

`LAYERS` in `tests/architecture.test.ts` gains `src/features/money` after `src/features/store`. `BARRELS` gains it.

| Feature | May import (features) | Imported by |
|---|---|---|
| `money` | `record`, `accounts`, `membership`, `games`, `play`, `store` | `studio`, `staff`, routes |

### Words

Two areas, so a maker's page never loads staff words: `src/lib/words/money/` (the Studio and its inbox, the split page, the join line) and `src/lib/words/moneydesk/` (staff). Money is written with `Intl.NumberFormat`, in US dollars, from cents, by one function. Dates are written from `calendar.ts`.

### Architecture rules

1. The rule that only repositories reach Prisma names `src/features/money/store/`, as it names staff's. No other file in `money` imports it. "Classifies every repository" lists it as "Own money by who shares it; staff by power; the split page has shares and no amounts".
2. Both feed walks refuse `features/money`, `words/money` and `words/moneydesk`.
3. `journalEntry.create` and `journalLine` writes appear once in `src/`, in `store/ledger.ts`. No file updates or deletes either.
4. `Payouts.send` is called once in `src/`, in `payday.ts`, and only `/jobs/payouts` calls `sendNext`, the function that holds it.
5. The fakes are imported only by `adapters.ts`, behind `root.auth.production`. The production-root test asserts `off` for all three.
6. No `.ts` file under `src/features/money/` calls `fetch`, or imports `coinflow.ts` or anything that signs for a wallet.
7. Money is whole cents: no `parseFloat`, `toFixed`, or `/ 100` under `src/features/money/` but in the one function that writes an amount, and the ones in `sums.ts`.
8. `address` and `token` of a way are read only in `store/ways.ts` and `store/payday.ts`, and the staff list gets the last four letters.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **Every entry adds up to zero, and every fact is posted once.** The database holds both.
2. **What is owed to makers can't be spent by Ruken**: it is in other accounts, and the cash-out sum doesn't read them.
3. **No amount comes from a browser**, but the cash-out and a fix, and both are checked on the server against the books.
4. **One key for one payout, for ever.** The key is the row's id. A new payout is made only after the old one's money came back.
5. **`sending` ends only on the provider's word** (7.2). No press ends it, and no wait without asking.
6. **Two people for money that leaves**, by `StaffAsk`: the server refuses the asker's own answer, and while solo the line says `done alone`. Nobody pays themselves.
7. **A fresh code for the same presses**, used once.
8. **A list can't change between the ask and the yes**: a hash of who, how much and where.
9. **Production sends nothing, posts nothing and shows no way to add a bank.** `off` answers before a query.
10. **A person sees only money they share**, by a query on their own id. A studio's statement goes to its maker and to those with a share in that month. Everyone else gets `404`.
11. **The split page never holds an amount**, or the name of someone under 18.
12. **A wallet address** is shown whole only to its owner. No log, record line, error or address bar holds it, nor a bank token.
13. **No tax number and no ID paper ever reaches Ruken.**
14. **A way to be paid can't be changed without the password or a texted code** in that session, and is told to its owner.
15. **Shares change only with every yes**, and only from a later month.
16. **A maker never learns which fan or player** a cent came from.
17. Every command: strict Origin first, limits before the transaction, `private, no-store`, `404` without the power. Logs hold ids and counts, never an amount with a person.
18. **The staff AI can't press anything here** ("read only", 2026-12-12 04:42 UTC). It gets no money page's data in this slice.

### State attributes (`data-state`)

| Where | States |
|---|---|
| `data-money="page"` | `nothing`, `coming`, `owed`, `paused`, `failed` |
| `data-pay` | the states of 6.4 |
| `data-statement` | `ready`, `late`, `failed` |
| `data-line` | `plain`, `asking`, `asked`, `answered` |
| `data-shares`, `data-ask` | `alone`, `shared`, `asked`; `mine-to-answer`, `yes`, `no`, `agreed`, `taken-back` |
| `data-way` | `is-it-you`, `form`, `address`, `twice`, `checking`, `saved`, `down`, `failed` |
| `data-fans` | `none`, `some` |
| `data-month` (staff) | `open`, `closed`, `differs`, `agrees`, `asked`, `final` |
| `data-payday` | `not-yet`, `ready`, `asked`, `approved`, `sending`, `short`, `stopped`, `done` |
| `data-hold`, `data-dispute` | `held`, `asked`, `paid`, `fake`; the four of `MoneyDispute` |

### Keys, the pad, layouts and engines

- Four layouts in design order: 820x1180, 360x640, 844x390, 1440x900, in Chromium and macOS WebKit. A statement is one column of lines at 360, with the cents always in view and no sideways scroll.
- Amounts line up on the right. A minus is a minus sign and never only a colour.
- Keys and pad work every page, with the library's own fields. The provider's frame is theirs; Tab goes in and out of it, and Escape closes our page around it.
- A 40-letter studio name, `$100,000.00`, and ten people in a split fit at 360.

### Budgets

| Page | Today | Limit | How |
|---|---|---|---|
| `/feed` first load | 152,796 B on `main` | 153,600 B (unchanged) | Rule 2. No unit touches a file the feed loads. Each unit's build prints the number; the expected change is 0 B |
| `/g/[slug]`, `/play/[slug]` | Slice 9's limits | the same | No unit touches them |
| `/join` | measured by Unit G on `main` | that number plus 500 B | The maker's line comes from the server, and its words from the route's own area |
| Money pages | — | `/studio/money` at most 20,000 B over `/studio` | Unit F1 measures `/studio` first |
| `/jobs/money` | — | one month's final under 20 seconds with 500 studios and 50,000 play rows, on the test database | `.pg.ts`; a longer time means splitting the job, not a bigger limit |

## 11. Acceptance criteria

1. The month in 2.4 comes out to the cent from rows, through the job, the check, final and a payday, and the ledger adds up to zero at each step.
2. For 10,000 made-up months, the statements plus Ruken's part plus fees and tax equal what came in, and no cent is lost or made.
3. The same purchase, charge, refund or dispute seen twice, by two jobs at once, or after a crash is one entry.
4. A payment that comes in after its month closed counts in the open month. One whose fee isn't known counts nowhere until it is, and is shown.
5. A refund takes back what each side got, and a fan's part with it. A refund and a lost dispute on one payment cost the maker once.
6. A month can't go final early, out of order, with a difference, with an old check, or with one person while two are on staff.
7. A final statement can't be changed by any code path, and a fix shows on the next one with its reason.
8. Shares change only when everyone old and new has said yes, from the next month, also when the last two yeses come at once or midnight falls between them.
9. The pool counts only paid members' hours, at most 3 a day for each game, and none by staff, makers on their own games, or testers.
10. A fan counts only on a first membership, for 12 months from their first payment, and never for the maker themselves.
11. No way to be paid is added or changed without the password or a texted code. One added on the 10th or later isn't used until the next payday.
12. A payday needs two people and a fresh code from each. Nobody's own yes covers their own payout.
13. For each row of 7.5 and 7.6, with a provider that counts what it sends, one person gets one payout for one payday, or none.
14. A lost answer is looked up. A second send uses the same key. No code path makes a second payout while one is `sending`.
15. A payout that comes back is owed again, its way isn't used until the person fixes it, and the next payday pays it.
16. Stop, the switch and a hold each stop every payout that has not started.
17. Held money is said plainly to the maker, goes to the pool or the person with two yeses, and never exceeds what is still owed.
18. A maker who leaves gets their last pay before their account is deleted, or the reason why not, and the purge never waits over 80 days.
19. A maker under 18 sees all of it and is not paid.
20. Ruken's cash-out can't be more than its own part, whatever the open month did.
21. The public split page holds no amount in its page or data, and no name of someone under 18.
22. In production's `root`, both jobs answer `idle` with no query. A maker can agree shares and bring a fan, and no other path writes a row of this slice. The Money page says `No money yet`.
23. Each migration runs on a copy with rows and rolls back empty; each rollback refuses with rows.
24. Every new page passes axe, keys only and pad only, at four layouts in both engines, and every budget holds.

## 12. Plan: ordered PR-sized units

```mermaid
flowchart TD
  A[A Database] --> B1
  A --> C1
  B1[B1 Folder, words, ports, rules] --> B2[B2 Sums, dates, rates]
  B2 --> B3[B3 The month, worked out]
  B2 --> C1[C1 The ledger and money in]
  C1 --> C2[C2 Play days and closing]
  C1 --> J[J Leaving]
  J --> D1[D1 Shares: server]
  B3 --> D1
  C2 --> C3[C3 The check and final]
  D1 --> C3
  D1 --> E1[E1 Ways to be paid: server]
  C3 --> L[L The preview seed]
  L --> C4[C4 Disputes and fixes: server]
  C4 --> H1[H1 The payday list]
  E1 --> H1
  H1 --> H2[H2 Sending]
  L --> F1[F1 Money, a statement, its file]
  E1 --> F1
  F1 --> D2[D2 Shares: screens]
  D2 --> E2[E2 Ways to be paid: screens]
  E2 --> G[G Bring a fan]
  C4 --> G
  G --> F3[F3 The split page and the Store room]
  L --> I1[I1 Ruken's money, a payment]
  I1 --> I2[I2 Close a month]
  I2 --> I5[I5 Disputes and a fix]
  C4 --> I5
  I5 --> I4[I4 Held money]
  I4 --> I3[I3 Payday and who can be paid]
  H2 --> I3
  E2 --> I3
  I3 --> I6[I6 Ruken's cash-out]
  I6 --> F2[F2 Questions]
  F3 --> F2
  F2 --> K1[K1 The Studio inbox]
  F2 --> K2[K2 The terminal and MCP]
  K1 --> M[M Close]
  K2 --> M
```

**Three lanes**, after A, B1 and B2 in a row. Lane 1, the books and payday: C1 → C2 → C3 → L → C4 → H1 → H2. Lane 2, the makers: B3 → J → D1 → E1 → F1 → D2 → E2 → G → F3. Lane 3, Ruken, from L on: I1 → I2 → I5 → I4 → I3 → I6 → F2, then K1 and K2, and M last. At most three PRs are open at once.

**Nothing reaches people half built.** `main` deploys by itself, so:

- A server unit with no screen exports functions and no address (section 1).
- The books come before the screens that show them, and F1 brings the first link to `/studio/money`. Each later page adds its own row there.
- **Nothing can be asked before someone can answer it.** F2 ships the Ask button and the staff's room for it together.
- **Nothing can be paid before it can be stopped.** H1 and H2 have no press. The hourly job finds no approved run until I3 ships start, yes and stop in one PR, with the `payouts` switch.
- J comes before every row it cleans.
- A Privacy line ships in the unit that first keeps what it describes: shares in D2, how you're paid in E2, who brought you in G.
- F1 draws held money and a paused payday from the first day, though nobody can hold or pause until I4 and I3.

### What each unit builds on in Slices 8 and 9

**Slice 10 starts when Slice 9 has merged.** The owner's rule is "independent items of the same slice only, never items of another slice" (line 372), in order "strictly" (line 5), and the queue row says the same. Starting a unit earlier needs the owner's word.

| Unit | Slices 8 and 9 | What it uses |
|---|---|---|
| **A, C1** | 9 A, E1, I2 | the migrations it follows; `ExtraPurchase`, `MembershipCharge`, `MembershipRefund` |
| **B1** | 9 B1, M3 | `tests/architecture.test.ts` with `store` in it |
| **J** | 9 J, I1 | `finishDeletion()` with the `User` lock; taking a leaver's extras out of the store, moved into one function `store` exports |
| **E1** | — | `credentials.ts`, on `main` |
| **G** | 9 I1 | `src/features/membership/repository.ts` |
| **F3** | 9 K2, N | `StoreRoom.svelte`, `NumbersRoom.svelte` |
| **I1 to I6, F2** | 8 C, G, J, K, L; 9 O | the staff shell, `WhyGate`, `StaffAsk`, `switches()`, the tick, `/staff/set-up` |
| **C4** | 9 I2 | ending a membership after a lost dispute, as a refund does |
| **K2** | 9 M2, N | `packages/ruken/`, `src/routes/api/v1/` |
| **L, M** | 9 B2, P | the seed files, `plan.md` and the feature map |

### The units

Sizes are changed lines, estimated, tests and stories included. No unit goes over about 950: one that would is split where the last words of its size say. V1's tests for the parts carried over are long, so B2 and B3 bring the ones that fail for a real reason, not all of them.

| Unit | What | Merges after | Size; split if larger | Proof |
|---|---|---|---|---|
| **A** | Three migrations, additions to `prisma/schema/money.prisma`, relation fields, three rollback files, `slice10-migrations.pg.ts`. No code reads any of it | — | 950; rehearsal apart | the nine steps of 9.2 |
| **B1** | The feature folder: both barrels whole and every file empty; `LAYERS`, `BARRELS`, rules 1 to 8; both words areas whole; `ports.ts`, `adapters.ts` with `off`, the three fakes and the rows they answer from; `month.ts` in `src/params` | A | 950; words apart | production's three adapters are `off`; each fake answer by its token; each rule under its mutation |
| **B2** | `sums.ts`, `calendar.ts`, `rules.ts`, carried from V1 | B1 | 700 | the twelve prices at fees first; leftovers and ties; a below-zero total; both clock changes; payday on a Saturday, on Presidents' Day and in a leap February; a begun month's rates can't be edited |
| **B3** | `month.ts`, `split.ts`, `pay-state.ts`: pure | B2 | 850; pay-state apart | the month of 2.4; 10,000 random months lose no cent; every row of 6.4 and its order; an empty, a zero and a below-zero pool; fans' part over the pool |
| **C1** | `store/ledger.ts`, `store/incoming.ts`: payments and refunds; `daily.ts`, `/jobs/money` and its line in `worker.ts` | A, B2 | 900; refunds apart | `.pg.ts`: twice, two at once, a stop between any two steps, an unknown fee, a refund on the same day as its payment, one before it, a wrong amount, a late one; `off` makes no query |
| **C2** | `store/play-days.ts` and closing in `store/months.ts` | C1 | 700 | `.pg.ts`: two tabs, midnight, staff, a tester, a free member; 40 days behind; two jobs at once; a month doesn't close with a day missing |
| **J** | `store/leaving.ts` with `mayGo`; the purge of 9.3; the purge route; the line on the delete card | C1 | 750; card apart | `.pg.ts`: owed and payable, owed with no way, a share in someone else's studio, a payout in flight, a checkout still `paying`, day 80; a purge and a payout at once; nothing personal left; with `off`, today's purge unchanged |
| **D1** | `shares.ts`, `store/shares.ts` | J, B3 | 700 | `.pg.ts`: the last two yeses at once, a yes against a take-back, midnight at a month's end, a changed answer, someone who left or blocked, 99 and 101 |
| **C3** | `checkMonth`, `makeFinal`, `store/statements.ts` | C2, D1 | 900; check apart | `.pg.ts`: each refusal of 3.5; a stop after each step leaves nothing; two presses; a late refund against final; the ledger equals the statements; the time budget |
| **E1** | `ways.ts`, `store/ways.ts`; the `pay` proof in `credentials.ts` | D1 | 800; proof apart | `.pg.ts`: no proof, an old one, another session's, another purpose's; the 10th at midnight; a refused way; the provider down; a bank form finished twice |
| **L** | `scripts/seed-money.ts`, its line and its two seed tests | C3 | 700 | the seed twice gives equal rows; the ledger adds up; no seeded month is the current one |
| **C4** | `disputes.ts`, `store/disputes.ts`, `store/fixes.ts` | L | 750 | `.pg.ts`: opened, won, lost, given back; lost after a refund; a dispute for a payment not posted yet; a fix each way and for nobody; an `unsure` answer changes nothing |
| **F1** | `/studio/money`, the statement, its file; the Studio home's row; consent routes | L, E1 | 950; file apart | stories of each `data-money` and `data-pay`; another's statement is `404`; a name starting with `=`; `off` shows no way to add a bank; journey |
| **D2** | The two shares pages and their commands; the row on Money; its Privacy line | F1 | 850; ask apart | stories for asker, sharer and someone losing a share; journey with two people |
| **H1** | `buildPayday`, `approvePayday`, `stopPayday` in `store/payday.ts` | C4, E1 | 850 | `.pg.ts`: every `payState()` on one list; two presses; a list changed before the yes; solo and the owner's own payout; a stop and a new list; money short; one person in three studios |
| **H2** | `payday.ts`, `sendNext`, `settlePayout`, `lookUpPayouts`; `/jobs/payouts` and its line in `worker.ts` | H1 | 950; looking up apart | `.pg.ts` with a provider that counts sends: every row of 7.5 and 7.6; no lock held during a call; a hold, a stop and the switch against a send; a thousand random orders of crash, retry and late answer |
| **E2** | How you're paid, add a bank or wallet, the tax form, and their commands; its Privacy line | D2 | 900; tax apart | stories of each `data-way`; the address shown twice; the provider down and back; journey for each kind |
| **G** | The link page, `/join/[handle=at]`, the three columns, `store/fans.ts`; the row on Money; the landing's line; its Privacy line | E2, C4 | 800; join apart | `.pg.ts`: a first membership, a second one, the maker's own, a gone maker, V1's members; the address after signing in; `/join`'s stories unmoved but the line; both budgets; journey |
| **F3** | The public split page; `to you` in the Store room and `You earned` in Numbers | G | 600; rooms apart | no amount in the page or its data; under 18, blocked, no page; a sharer with no share sees no amount |
| **I1** | The powers, the room, the `money` tick; `/staff/money` and one payment; `CodeBox.svelte` | L | 900; payment apart | each job against each address; sums equal the ledger; the payment behind `WhyGate`; stories |
| **I2** | Close a month: check, final, past months, the accountant's file | I1 | 800 | the ask and its answer through `StaffAsk`; a difference drawn; the 9th; `409` when the check is old; stories |
| **I5** | Disputes, one dispute, a fix line | I2, C4 | 800; fix apart | an answer too late; a fix with one person and a code used twice; stories |
| **I4** | `holds.ts`, `store/holds.ts`, Held money and the plays behind it | I5 | 900; plays apart | `.pg.ts`: a part by ticked accounts; more than is owed; a hold after some was paid; fake to the open month; two ends at once; the maker reads the reason |
| **I3** | Payday and Who can be paid: start, yes, stop, confirm a wallet, look at these first; the `payouts` switch | I4, H2, E2 | 950; people apart | the press manifest; a yes from the asker refused; stop in the middle; the switch both ways; the three queries; stories of each `data-payday` |
| **I6** | Ruken's cash-out, what is kept back, where it goes | I3 | 750 | `.pg.ts`: more than there is, a losing open month, two at once, the owner alone; it goes through H2's one sender |
| **F2** | Ask and its answer, both sides | I6, F3 | 700 | 90 days to the day; ten a day; one answer; a stranger's statement; journey from ask to answer |
| **K1** | Money rows in the Studio inbox: a final statement, paid, bank said no, a changed way, held, shares to answer, an answer; the count on the Studio home | F2 | 550 | each row once; nothing for someone with no share; paging unmoved |
| **K2** | `ruken money`, `money statement`, `money shares`, `money ask`; `/api/v1/money…`; the MCP twins | F2 | 650 | a key sees only its owner's; no command, route or tool changes shares, a bank or a tax form; the pack and golden tests |
| **M** | The help answer `When do I get paid?`; the Privacy lines read once more, with the four legal values unmoved; `features.md` whole; `plan.md` ticks; `map/studio.md`, `map/staff.md`; the last seed pass; section 13 in full | K1, K2 | 600 | every journey on a line; `signed.test.ts` untouched and green |

Twenty-nine units, about 23,150 lines.

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice10-migrations.pg.ts` | A |
| `tests/architecture.test.ts`; both barrels; `ports.ts`, `adapters.ts`, the three fakes, `store/fake-rows.ts`; `src/params/month.ts` | B1 |
| `src/lib/words/money/`, `src/lib/words/moneydesk/` | B1; a later unit changes a word only with the review saying so |
| `sums.ts`, `calendar.ts`, `rules.ts` | B2 |
| `month.ts`, `split.ts`, `pay-state.ts` | B3 |
| `store/ledger.ts` | C1 |
| `store/incoming.ts`, `daily.ts` | C1, C2 (`daily.ts`), C4 |
| `src/routes/jobs/money/` | C1 |
| `cloudflare/worker.ts` (`JOBS` only) | C1, H2 |
| `store/play-days.ts` | C2 |
| `store/months.ts` | C2, C3 |
| `store/leaving.ts`; `src/features/accounts/repository.ts`, `deletion.ts`; `src/routes/jobs/purge-accounts/`; the delete card in `src/features/accounts/` and its route; `src/features/store/selling-repository.ts`, `store.ts` | J |
| `shares.ts`, `store/shares.ts` | D1 |
| `store/statements.ts` | C3, F1 |
| `ways.ts`, `store/ways.ts`, `src/features/accounts/credentials.ts` | E1 |
| `scripts/seed-money.ts`, `scripts/seed-preview.ts`, `tests/scripts/seed.pg.ts`, `seed.test.ts` | L, M |
| `disputes.ts`, `store/disputes.ts`, `store/fixes.ts` | C4 |
| `payday.ts`, `src/routes/jobs/payouts/` | H2 |
| `store/payday.ts` | H1, H2 |
| `src/features/studio/money/MoneyPage.svelte`, `src/routes/studio/`, `src/features/shell/consent-routes.ts` | F1, D2, E2, G, F3 (consent only) |
| `StatementPage.svelte` and its route's `…/statements/` | F1, F2 |
| `src/features/studio/StudioHome.svelte` | F1, K1 |
| `SharesPage.svelte`, `ShareAskPage.svelte`, `src/routes/api/money/shares/` | D2 |
| `PayPage.svelte`, `AddWay.svelte`, `TaxPage.svelte`, `src/routes/api/money/{sure,pay,tax}/` | E2 |
| `fans.ts`, `store/fans.ts`, `FansPage.svelte`; `src/routes/join/`; `src/routes/api/membership/checkout/` | G |
| `src/features/membership/` | C4, G |
| `SplitPage.svelte`, `src/routes/[handle=at]/money/`; `StoreRoom.svelte`, `NumbersRoom.svelte` and their loads | F3 |
| `src/features/staff/jobs.ts`, `store/access.ts` there; `RukenMoney.svelte`'s frame, `PaymentPage.svelte`, `CodeBox.svelte` | I1 |
| `RukenMoney.svelte`'s list of rooms, `store/desk.ts`, `src/routes/staff/money/`, `src/routes/api/staff/money/`, `src/routes/api/staff/asks/`, `src/features/staff/store/asks.ts`, `tests/features/staff/presses/money.ts` | I1, I2, I5, I4, I3, I6, F2 |
| `MonthClose.svelte` | I2 |
| `Disputes.svelte`, `DisputeCase.svelte`, `FixForm.svelte` | I5 |
| `holds.ts`, `store/holds.ts`, `HeldMoney.svelte`, `HeldPlays.svelte` | I4 |
| `Payday.svelte`, `WhoCanBePaid.svelte`, `/staff/set-up` | I3 |
| `cash-out.ts`, `store/cash-out.ts`, `CashOut.svelte` | I6 |
| `questions.ts`, `store/questions.ts`, `MoneyQuestions.svelte`, `src/routes/api/money/questions/` | F2 |
| `src/features/studio/StudioInbox.svelte`, `src/routes/make/inbox/` | K1 |
| `packages/ruken/`, `src/routes/api/v1/money/` | K2 |
| `docs/superpowers/features.md` | each unit, under its own sub-heading |
| `src/features/pages/legal/` (but `signed.ts`), `src/lib/words/legal/` | D2, E2, G, M |
| `src/lib/words/site/`, the landing in `src/features/pages/` | G |
| `src/lib/words/help/` and its article, `plan.md`, `map/` | M |
| `src/lib/words/en.ts`, `shape.ts`, `src/features/pages/changed.ts`, `src/features/pages/legal/signed.ts`, `src/features/store/buying.ts`, `wrangler.jsonc`, `.github/`, `package.json` | nobody |

Every row is in merge order by the graph, so no two of its units are ever open at once. Files under `src/features/money/` are named without the folder. A unit that finds it needs a file its row does not give it hands the change to the unit that has it.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline; limits before the transaction; `private, no-store`; no Prisma outside `store/`; layer direction; no word outside a words module; tests that fail for the right reason; no provider called while a lock is held.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A | creates only; parts that must add up; each move `Payout` may make; nothing on a V1 table | — |
| B1 | production's three adapters are `off`; each rule under its mutation; the feed's number unmoved | — |
| B2, B3 | who gets the odd cent, every time; the last hour of a month in Chicago; a tie | — |
| C1 | the lock first; the same fact twice; nothing posted with a guessed fee; `settle()` untouched | — |
| C2, C3 | nothing gets into a month after its check; all or nothing; the month goes final last | — |
| C4 | makers give one payment back once; only the provider's word ends a dispute | — |
| J | no purge while money can still move; no purge that waits for ever; the order of locks with a payout | the delete card reads calm |
| D1 | the ask's row locked before counting; next month by the server's clock | — |
| E1 | a proof tied to session, person and purpose; an address in no log | — |
| H1 | the hash covers who, how much and where; the asker's own payout | — |
| H2 | **every order of crash, retry and late answer**; the same key; nothing but the provider ends `sending`; no second sender | — |
| L | a ledger that adds up; nothing that expires | — |
| F1 | `404` for a stranger; CSV cells; no promise we can't keep while `off` | Money and the statement against `#money` and `#statement`; the fees line; long names at 360 |
| D2 | what each side may see | the ask against `#sharesyes`; plain to someone who has never seen one |
| E2 | the proof before any change; the frame's address from the server | the wallet's warning against `#addpay`; the address readable at 360 |
| G | who the server says brought them; a first membership only | the join page with one more line; `#bringfan` |
| F3 | no amount in the page's data | the split page against `#splitview` |
| I1 | each job against each address; the ledger as the only source | a number a new hire can read, against `#rmoney` and `#pay1` |
| I2 | an old check; one transaction; `done alone` | the differences plain, against `#mclose` |
| I5 | a code used twice; the sign of a fix | one main action a screen, against `#disputes` |
| I4 | more held than owed; two ends at once | the reason a maker reads, against `#heldpay` |
| I3 | no way to send but the job; stop against send | the two presses can't be mistaken for each other, against `#payrun` |
| I6 | makers' money outside the sum | what is set aside is as plain as what is ready, against `#rcash` |
| F2 | whose statement; one answer | the box beside the line, against `.lineqp` |
| K1, K2 | rows for sharers only; a key that can't move money | the rows beside the rest of the inbox |
| M | the four legal values not in the diff | the long reads with their new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | sums, dates, rates, `sharePool`, `studioTotals`, `statementOf`, `sharesFor`, `payState`, `wayFor`, `rukenReady`; the fakes; CSV cells | pure logic; criteria 1 and 2 |
| Made-up months | 10,000 random months from a fixed seed: fees, refunds, disputes, fans, splits, carries | no cent lost or made |
| Route tests | every new handler: Origin, sign-in, power, shape, size, limit, replay, status, headers; **with the `off` adapters**, that Money, the split page and both jobs write nothing and offer no bank | section 1; criteria 21 and 22 |
| Postgres (`.pg.ts`) | posting, closing, checking, final, sharing, ways, payday, sending, holding, disputes, leaving, cash-out | invariants 1 to 15 |
| Postgres, two at once | every row of 7.6 | writes under load |
| Payouts in any order | a stand-in provider that remembers keys and counts sends, and 1,000 random orders of crash, retry, late answer, stop and hold | criteria 13 to 16 |
| Migration and rollback | `slice10-migrations.pg.ts` | section 9 |
| Architecture | the eight rules, each with its mutation | section 10 |
| No spend | the production-root test; a `fetch` stub that fails on any host but the app's own | Gate 3 |
| Terminal | `ruken-pack.test.ts`, `ruken-v1-golden.test.ts`, `tests/api/v1-cli.pg.ts` | K2 |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page and state; shares and a bank added with keys only and pad only | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts`, and a new `money-budget.pw.ts` | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Maker money (slice 10)`:

- money: `tests/journeys/money/money.pw.ts` › `a maker sees what they earned and when it's paid`, `a maker with nothing yet sees no money and nothing to fill in`, `a statement adds up and saves as a file`
- shares: `tests/journeys/money/shares.pw.ts` › `two people agree new shares and they start next month`, `one no keeps the old shares`
- being paid: `tests/journeys/money/pay.pw.ts` › `a maker adds a bank after their password`, `a maker adds a wallet and sees it twice`, `a maker sends the tax form`
- fans: `tests/journeys/money/fans.pw.ts` › `a fan joins from a maker's link and the maker sees one more`, `someone who was a member already doesn't count`
- the split page: `tests/journeys/money/split.pw.ts` › `anyone sees shares and no amounts`
- questions: `tests/journeys/money/questions.pw.ts` › `a maker asks about a line and reads Ruken's answer`
- Ruken: `tests/journeys/staff/money.pw.ts` › `a Money person sees what came in and one payment`, `a Checker opens held money and its maker reads why`, `Help can't open the money rooms`

Closing a month, a hold, payday, a fix, a cash-out and the `payouts` switch have no journey: each would change the shared preview's books for everything else running (section 9.4).

### Risks

| Risk | What holds it | What is left |
|---|---|---|
| Someone is paid twice | one key for ever, look before retry, `sending` ends only on the provider's word | the real provider's own handling of keys; asked in section 15 |
| Someone is never paid | nothing leaves what is owed without an entry; `sending` and unpayable people are on a list | an unexplained payout needs Coinflow and a person |
| Accounts made to farm play | only paid hours count; 3 hours a day; holds; refunds shrink the pool | a ring of paying accounts playing one game all day can still win from a small pool. The Payday page points at it |
| Our books and Coinflow's differ | the month can't go final | a difference nobody can explain stops everyone's pay until it is fixed. That is on purpose |
| A mistake on a final statement | a fix line, two people | it shows a month late |
| Adding up a day reads every play of that day, and no index on `PlaySession` starts with the time | it runs once a day, at a quiet hour, and Unit C2 times it on a full table | an index on that live table is a change to an existing table, so it would be its own step with the owner's yes |
| The final transaction grows too long | a time budget in the tests | past it, split by studio under one asked month |
| The fee in the fake is not the real one | the port gives the number; nothing else knows it | `You get about` in Slice 9 may need its constant changed |
| A solo owner can pay alone | the owner's own rule; a fresh code; the record says `done alone`; their own payout is left off | one person really can. It ends with the first hire |

## 14. Plan coverage

### 14.1 The roadmap's lines

| Line in `plan.md` | Where |
|---|---|
| 173: Splits: who shares a game's money and in what shares | sections 5.1, 5.2; Units D1, D2. By studio, as the mockup draws it, not by game |
| 174: The ledger, the members' pool by play time, monthly statements | sections 2, 3; Units B2 to C3, F1 |
| 175: Connect your bank, what you're owed, payouts, the staff rooms with a second person | sections 6, 7, 8.4; Units E1, E2, H1, H2, I1 to I6 |
| 176: The public split page and questions about a line | sections 4.2, 4.4; Units F2, F3 |
| 177: Bring a fan | section 5.3; Unit G |
| 178: Money held as USDC in the middle; bank or USDC | section 6.1; decision 32 and 33; Gate 3 |
| 179: Ruken's own money | section 8.4; Units I1, I6 |
| 180: The money screens | Units F1, D2, E2 |
| 545 to 552: Topic 10's rows | the same units |
| 691: How money sits as USDC and what that costs | section 6.1. How: answered from public pages. What it costs: only Coinflow's contract says (section 15) |
| 689: New spend | section 15, before real money |

From Slice 8's section 14.2: the money rooms, held pay, disputes, Ruken's cash-out, one payment, the `payouts` switch and the fresh code. From Slice 6's: the landing's line (G) and `When do I get paid?` (M). From Slice 9's: `$… to you`, `You earned`, dispute handling and Studio inbox money rows.

### 14.2 Scope rulings: drawn or planned, and not built here

| Drawn or planned | Ruling |
|---|---|
| The creator pool, creators' earnings and their pay (`#cpool`, `#c-earn`, `#c-stmt`) | Slice 10a, on this slice's rails. A statement has no creator line until then |
| Texts: `paid`, `Your bank said no`, `Remind Leo` (`#money.reminded`) | Slice 11. The Remind button isn't drawn until it does something |
| `Add people in Team first`, roles, handing a studio over | Slice 4b. Until then people are added by address |
| Statement questions in the Help rooms (`#helpq`, `#chat1`) | Their own small room now; Slice 11 moves them |
| Coinflow's messages (`/webhooks/coinflow`) | Shut, `404`. This slice asks each hour. Gate 3 can add them as a reason to ask sooner |
| Year-end tax forms and `$600 or more` in `#canpay` | Out: the number is out of date and the filing is Gate 3 |
| `Checked by Ruken AI` in `#mclose`, and AI findings on fake play (`#odd`) | Out: the AI is `off`. Three plain queries point instead |
| `Take back lumi's 12 invite rewards` (`#odd1`) | Out with that room. A fan is worth nothing until they pay, and a refund takes it back. A fix line does the rest by hand |
| Pausing a payday from the odd-play room | The hold does it for one person; Stop does it for all |
| A company bank check, country lists for payouts (`#countries`) | Out. Countries are code; which ones Coinflow pays is Gate 3 |
| Prices in other currencies, sales tax by place | Out: tax is a number the port returns, 0 for now |
| Paying at once when a bank is fixed | Next payday (decision 16) |

## 15. Recommended defaults and open owner decisions

Under the overnight directive and the rule of 2026-12-17 05:42 UTC, each default below is taken; none waits for a yes, and each can be changed in code before real money moves.

### Before building

| Item | What happens meanwhile |
|---|---|
| **Nothing here needs an answer to start, but the order rule.** Slice 10 starts when Slice 9 has merged (`owner-rules.md` lines 5 and 372). Starting any unit sooner needs the owner's word. A, B1, B2 and B3 share no file with Slice 9 but `tests/architecture.test.ts` and `prisma/` | Slice 10 waits |
| Worth a look early, though nothing waits for it: decisions 1, 2, 3 and 18, which decide who gets what | The defaults are built. 1 to 3 are one row in `rules.ts` or one function; 18 is one line in `payState()` |
| Worth a look before Unit G merges: the Privacy line about who brought you, and Bring a fan on the landing before anyone pays (decisions 43 and 44) | Both ship as proposed, with the legal dates unmoved |

### Before real money

One owner card, "real payouts", after Slice 9's "paid launch" card. Until all of it is answered, production stays `off` and nobody is paid or charged.

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Coinflow, the account** | A payouts contract on the merchant account; checkout money settling to the Coinflow Balance; live keys and the message secret in Cloudflare | **MONEY, SIGN-IN** (Coinflow, Cloudflare) |
| **Coinflow, the price** | The rate for each kind of payout, ID check, refund and dispute, and `merchant` as the one who pays the payout fee | **MONEY** |
| **Coinflow, the answers** | Does an idempotency key ever expire, and what does the search show for a refused one? How long can a payout come back? Is money taken when a payout is asked for, and when a dispute opens? Is Canada paid? Is there a least age? Which network for a wallet? What to do with a payout it can't explain? | an email or a call |
| **The real adapters** | One unit after the card: three adapters, a live test with a few dollars, Coinflow's messages on `/webhooks/coinflow` | **MONEY** |
| **A tax company** | Who takes W-9s and W-8s, which year-end form makers get, and who files it. Coinflow's pages don't mention any of it | **MONEY, SIGN-IN**, and a tax adviser |
| **Sales tax** | Whether Coinflow, or someone else, works it out and pays it | **MONEY** |
| **Holding makers' money** | Whether Ruken needs a licence to hold it between the sale and the 15th, or Coinflow's covers it | **MONEY** (lawyer) |
| **Makers under 18** | Whether they can be paid, with a parent or alone. The rule of 2026-12-12 04:14 UTC says "creators under 18 can earn and are paid like anyone; teens can have their own bank accounts" and doesn't name makers | lawyer, and Coinflow |
| **Money nobody can be paid** | What to do with it after a year or more; most US states have a law | lawyer |
| **A banned maker's money** | Paid, or kept after fraud, and how long it waits | lawyer |
| **How long deleting an account may wait** | The 80 days for a last pay, against privacy laws that ask for a month or 45 days | lawyer |
| **The owner's words** | The maker agreement (fees on memberships, the $25, shares, holds, disputes, Bring a fan, what happens on leaving), the Terms, the Privacy lines of decision 44, and their dates | the owner |
| **Ruken's bank or wallet** | Where Ruken's own money goes, and how much to keep back | **SIGN-IN** |
| **The live database** | (a) A read-only count of rows in V1's eight money tables. If there are any, how they are treated comes before the first post. (b) A rollback file once its tables hold rows | the owner's yes |
| **A first payday together** | The first real check, final and payday done with the owner, one maker, one small amount | **MONEY** |
| **Gate 5: screens to look at** | The code box; the questions room; the plays behind a held share; the frames for the bank and tax forms; under 18; the join page with a maker's name; the fees line on a statement; a late month; the line for beta fans | — (each merges on Opus's review meanwhile) |

### Where two rules or pictures disagree

| This | And this | Taken |
|---|---|---|
| "tax and payment fees off the top, then 70%" (2026-12-05) | "Ruken keeps 30% of each extras sale" (2026-12-11); `#statement` takes 30% of the full price | Fees first (decision 1) |
| "50% of each membership goes into the makers' pool" (2026-12-11); `#rmoney` halves $9.99 | the landing page: "Tax and payment fees come off first." | Fees first (decision 2) |
| "cash, Bitcoin or Solana" (2026-12-06 20:20) | "bank or USDC only" (2026-12-12 04:59, which says it replaces it) | Bank or USDC |
| `#statement`: the pool by all hours | V1: each member's money to the games they played | By all hours (decision 3) |
| "Ruken never keeps your details" (`#addpay`); "The wallet address is wrong. Coinflow stopped it before sending." (`#payrun`) | Coinflow's pages: it doesn't check a wallet address, and the call needs it each time | Ruken keeps the address and says so (decision 32) |
| `#money`: "we send it again once it's fixed" | `#payrun`: "goes on the next payday once they fix it" | Next payday (decision 16) |
| `#payrun`: "changed their wallet yesterday", for a pay on the 15th | `#cashout`: "A change made before the 10th counts for that month's payday." | The 10th decides (decision 17) |
| `plan.md`: "who shares a game's money" | `#shares`: one split for the studio, "Who gets what from Pixel Fern's money" | By studio (decision 22) |
| `#shares`: "add people in Team first" | Teams are slice 4b | By address (decision 22) |
| "everything in the maker studio must also work from the ruken CLI" (2026-12-05 16:58) | A key on a computer could send money elsewhere | The terminal reads and asks (decision 38) |
| V1: an answer in 10 business days | "never promise how long a check takes" | No time promised (decision 36) |
| `#splitview` draws `ruken.io/pixelfern/money` | "one address shape … with the @" (2026-12-12 06:59) | `/@pixelfern/money` |

### Decisions taken at their recommended default

1. **Extras: tax and fees first, then 70/30.** It is what the price list, the agreement and the landing page say, and a full 70% loses money on a 99¢ extra. **Yours to overturn.**
2. **Memberships: tax and fees first, then half.** On $9.99 with the fake's fee it is $4.70 to the pool, not $4.99. An odd cent is Ruken's, as V1 ruled.
3. **The pool is shared by hours over all games**, as the statement draws. V1 split each member's own money among the games that member played, which rewards a small game with loyal players more and is harder to farm. One function; the change is easy before the first month and hard after.
4. **Only play by paying members counts.** The mockup says "the hours members played". Free members would dilute the pool for nothing.
5. **Games Ruken holds for a maker who left are left out**, so their part goes to the other makers and never to Ruken.
6. **A month is a Chicago calendar month**, and a late fact counts in the month that is open.
7. **Final is a press by two people**, as `#mclose` draws, not automatic on the 10th.
8. **On a weekend or US bank holiday the 15th moves to the next working day**, as V1 ruled.
9. **A fan's 12 months start with their first payment**, not the day they joined. From joining, a beta fan would be worth nothing.
10. **The link works only in the address.** V1 kept it in a cookie for 400 days. A new cookie would need the cookie page, its date and maybe a yes, so a fan who comes back another day without the link doesn't count.
11. **A refund takes the fan's part back** from the maker who brought them. Otherwise joining and refunding would pay.
12. **A buyer who wins a dispute keeps the extra.** Taking it back would need a purchase that can be undone, which Slice 9 rules out.
13. **Ruken bears every lost card fee and dispute fee.** The mockup shows it for one ("Ruken paid the $15.00 bank fee"); V1 had makers pay half.
14. **Ruken pays the payout fee**, so a maker gets the amount the statement says. Coinflow's default is the other way round.
15. **$25 is for each person over all their studios**, and a leaver's last pay has no least.
16. **When a bank says no, the money goes on the next payday**, not at once.
17. **The way to be paid is fixed at midnight as the 10th begins, Chicago time.**
18. **A maker under 18 earns, and their pay waits.** The owner's line is about creators. Holding is the choice that can be undone.
19. **A banned maker's money stays theirs and waits.** No rule takes it.
20. **Deleting waits for the last pay, 80 days at most**, and earning stops on the last day, for the people who shared that studio too.
21. **A studio below zero owes it to later months.** Nobody is asked to send money.
22. **Shares are for a whole studio, in whole percents, up to ten people, added by address, from the month after the last yes.**
23. **When someone in a split leaves, their part goes to the studio's maker** until new shares are agreed.
24. **The split page shows names only for people with a public page**, and never someone under 18.
25. **While the owner is alone, their own payout is left off the list.** The owner's rule lets one yes stand for two people; Slice 8's says nobody acts on themselves. It is paid after the first hire, or when the owner says otherwise.
26. **A fresh code on every press that lets money leave**, as V1 had.
27. **One person holds, two let go**, and only money still owed can be held.
28. **Three plain queries point at odd play**, with numbers of ours: half the hours from accounts under 30 days old, a wallet saved in the 14 days before the 10th, five times the last pay.
29. **We ask Coinflow; it doesn't tell us.** An hour's wait is nothing on a payday, and no address has to be opened.
30. **No button settles a payout we don't understand.**
31. **100 payouts an hour, 20 seconds for each call, a stop after 3 unclear answers, a look after 2 minutes, a second try after 30.** Limits for people: 20 share changes, 10 changes of how you're paid an hour; 10 questions a day.
32. **Ruken keeps a wallet address**, deleted at the purge.
33. **One network for wallets**, named on the screen.
34. **Tax forms are a company's, and Ruken keeps no tax number.** The drawn form's SSN box isn't built, and no $600 line.
35. **No ID check of our own**, as the owner said.
36. **Questions about a line have their own room until Slice 11**, for 90 days, one answer each, no time promised.
37. **Money lives at `/studio/money`**, as a game could be named `money`.
38. **From the terminal you can read money and ask about a line, not change shares, a bank or a tax form.** The person needs their password for those, and a key on a computer doesn't prove it's them.
39. **V1's ledger is used again.** It is already in the live database and stricter than anything new would be. Six other tables V1 made stay unused.
40. **`December so far` leaves the pool out**, and says so.
41. **Ruken cashes out only from final months**, less what the owner keeps back.
42. **A fix goes on the next statement** and names the month it is for.
43. **Shares and Bring a fan work in production from the day they merge**, though no money moves. Fans who join the beta can't be counted later. It also means G is the first unit that keeps something new about people in production, so its Privacy line is worth the owner's early look.
44. **Proposed words** (Gate 6):
    - A late month: `November's statement is late. Your money is safe, and we'll tell you when it's final.`
    - Under 18: `Your money is safe. We can't pay people under 18 yet.` On the delete card: `We can't pay you before you're 18. If you delete your account, we can't pay you later.`
    - A wallet: `We keep this address so we can pay you. Only people who run payday can see it.`, `Yes, that's mine`, and when staff ask: `Is this wallet yours?`
    - Leaving: `We owe you $353.04. We pay it first, then delete your account.` and `Add a way to be paid first, or we can't pay you.`
    - Lines on a statement: `Tax and payment fees`, `A fan got their money back`, `Taken back by a card company`, `A fix to October`. Under `December so far`: `The makers' pool is added on the 10th.`
    - Shares: `People can see your share on this studio's money page.` On the split page, for someone with no page or under 18: `A team member`.
    - Beta fans: `Fans who join now count from their first payment.`
    - An unexplained payout: `We're asking Coinflow about this one.`, and to the person `We're asking Coinflow about your last pay.`
    - Privacy: `If you make games. We keep what you earned, who you share it with, and what we paid you. We keep it after you delete your account, without your name.`
    - Privacy: `How you're paid. Coinflow keeps your bank details and checks who you are. We keep the last 4 numbers, or your wallet address, until you delete your account.`
    - Privacy: `Who brought you. If you join from a maker's link, we keep which maker it was, so we can pay them. They see how many people joined, never who.`
45. **No Remind button** until it can send a text.
46. **Slice 10 starts when Slice 9 has merged.** The owner's rule, not a default.
