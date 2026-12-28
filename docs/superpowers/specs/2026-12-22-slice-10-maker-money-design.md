# Slice 10: Maker money — design and plan

Roadmap "Slice 10: Maker money" in `docs/superpowers/plan.md` (lines 172–180; queue row line 237, lane 3, waits on "slice 9 merged; Maker money mockups approved"): who shares a game's money, the ledger, the makers' pool, monthly statements, a bank or a wallet, payouts, the public split page, questions about a line, Bring a fan, Ruken's own money, and the staff money rooms. It is written on top of the Slice 9 spec (`2026-12-22-slice-9-store-design.md`, on `main`) and takes what Slices 8 and 9 handed on: the money rooms, the `payouts` switch, `$… to you` in the Store room, and `Payments`.

The slice has five parts. **The books**: every payment, refund and dispute becomes a balanced entry in one ledger, to the cent. **The month**: play time shares the pool, a month closes, a person at Ruken checks it against the provider, and statements become final. **The studio's side**: Money, a statement, shares, a way to be paid, Bring a fan. **Payday**: one list, two people, one payout for each person. **Ruken's side**: what came in, what is owed, held money, disputes, and Ruken's own cash-out.

**No money moves anywhere in this slice.** Coinflow, the bank, the ID check, the tax form and USDC sit behind three ports. In production each adapter is `off`; in local, CI and previews each is a fake. In production there is no Money page until shares or Bring a fan open there, and then it says `No money yet`. No one can add a bank, and no money row is written. **Shares and the public split page are shut there until the owner's date for their Privacy line, and Bring a fan until the date for its own.** The owner approved the words of both lines on 2026-12-22 (decision 43). One gate holds asking, the split page and the shares line together, and a second one holds everything of Bring a fan (section 5). They say who gets what, and nobody earns anything until a provider is on.

Picture of record: `docs/mockups/player/studio.html` (`#money`, `#statement`, `#cashout`, `#addpay`, `#pwp`, `#tax`, `#bringfan`, `#splitview`, `#shares`, `#sharesyes`) and `staff.html` (`#rmoney`, `#payrun`, `#heldpay`, `#disputes`, `#canpay`, `#mclose`, `#rcash`, `#pay1`). States: `docs/superpowers/map/studio.md` (the Money machine) and `map/staff.md` (`SecondYes`, `PaydayPage`, `MonthClose`, `CashOut`). References, as `AGENTS.md` asks: a statement follows Xbox's order history, the money rooms follow the staff rooms of Slice 8.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where they disagree or are silent, section 15 says which reading was taken; each is the owner's to overturn.

**Words used here.** A *studio* is one maker's account and its games; teams come with slice 4b. A *month* is a calendar month in Chicago time. *Cents* are whole US cents. *The provider* is Coinflow, or the fake standing in for it.

## Outcome

- **Every cent has a place.** A payment, a refund, a dispute, a share, a hold and a payout are each one entry that adds up to zero. What the ledger says Coinflow holds can be compared with what Coinflow says.
- **Extras.** Tax and payment fees come off first, then 70% goes to the maker and 30% to Ruken.
- **The makers' pool.** Half of each membership goes in. Each member's part goes to the games that member played, by their own hours.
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

- **2026-12-22**: "Ruken games stay out the share". Hours on a game Ruken itself publishes count for nothing in the pool, and other makers share all of it (section 3.3, step 4).
- **2026-12-22 19:26 UTC**: "V1s way and they're approved". The first half answers how the makers' pool is shared (decision 3). The second approves the Privacy lines about shares and Bring a fan (decisions 43 and 44).
- **`2026-12-21T02:17:42Z`** (`owner-rules.md` line 397): "Keep database migrations additive and rehearse them first. Spend $0. Make no live vendor account, fee, secret or irreversible changes."
- **2026-12-17 05:42 UTC**: with no answer, the recommended choice is taken; approvals for production data, production secrets, external spend and irreversible actions still apply.
- **2026-12-12 05:42 UTC** (line 363): "until the first hire, the owner's one yes is enough for every step that needs two people; each asks "Sure?" and the record marks it "done alone"."
- **2026-12-12 04:59 UTC** (line 356): "payouts are bank or USDC only, for makers, creators and Ruken's own cash out; no Bitcoin or Solana (replaces 2026-12-06 20:20 UTC)."
- **2026-12-12 02:59 UTC** (line 329): "statements final on the 10th, paid on the 15th, once owed $25".
- **2026-12-12 02:54 UTC** (line 327): "a maker who brings a fan gets half that fan's makers' share for their first 12 months".
- **2026-12-05 09:12 and 09:17 UTC** (lines 75 and 77): Quarterly and Yearly are on the join page, "greyed out … until paid plans start". So a payment for longer than a month will come, and section 2.6 says what it does.
- **2026-12-11 19:33 UTC** (line 298): "50% of each membership goes into the makers' pool; Ruken keeps 30% of each extras sale (makers keep 70%)."
- **2026-12-05 16:46 UTC** (line 100): "tax and payment fees off the top, then 70% to the maker, 30% to Ruken."
- **2026-12-04 21:53 and 2026-12-12 14:01 UTC** (lines 5 and 372): "we work in order this time strictly"; parallel builders take "independent items of the same slice only, never items of another slice". **So Slice 10 starts when Slice 9 has merged.**
- `plan.md` line 689, still open: "new spend V1 listed (Coinflow live payouts, …). Spend stays $0 until each is asked." It is asked in section 15 and nothing here needs the answer.

**`ruken.io` is live**, so Slice 8's six rules for the live database hold here unchanged: every migration strictly additive; expand, then use; no constraint, trigger or index added to a table that already exists; each migration one transaction with `SET LOCAL lock_timeout = '5s'`; each rollback file refuses while a table it drops holds a row; spend is $0.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Every unit of section 12: everything in this spec, with every vendor behind a port and its `off` or `fake` adapter | Starts when Slice 9 has merged (section 12), then proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **One: `zod`, exactly `4.6.6`, on the server only**, for data that comes from outside, in new code. Better Auth already brings that version, so nothing new is downloaded. Dates use the Temporal polyfill already in the app, sums are whole numbers, a statement's file is plain CSV | Approved by the owner on 2026-12-24. Unit B1 adds it, and a test keeps it out of every file a browser loads. A unit that finds it needs another package stops and asks |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, new cron or secret. Two job paths join the two cron lines that already run (section 7.1) | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** Coinflow payouts and their contract, its bank form and ID check, its messages, a tax-form company, any wallet or bank of Ruken's, any real payout, dispute answer or tax filing | One owner card, "real payouts", listed in section 15. The way to build without it is the fakes |
| **Gate 4: production data** | Six create-only migrations reach the live database by the existing deploy. No backfill, and no change to an existing table but one more index on `Statement`. The V1 money tables this slice reuses may hold old rows; counting them on the live database is a read that needs the owner's word | The migrations are covered by the automatic deploy rule and the overnight directive. The count, and a rollback file run against tables that hold rows, are the owner's |
| **Gate 5: screens no approved mockup draws** | The box for the 6-digit code on presses that send money; the staff room for statement questions; the plays behind a held share; the provider's bank and tax forms inside our page; a maker under 18; the join page that names a maker; the lines for a late month and for beta fans; the card for a payout nobody can explain | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | **Approved 2026-12-22:** the Privacy lines `Who shares your studio's money` and `Who brought you`. The landing's line about Bring a fan is the owner's own (2026-12-12). **Not approved:** every Privacy line about Coinflow, tax or payouts, the other words marked "proposed" in decision 44, and any change to the maker agreement or the Terms. **The dates on the legal pages are the owner's.** Units D3 and G each need one from them, named in section 15. No other unit moves one: `COOKIES_CHANGED` and `TERMS_CHANGED` stay as they are | D3 and G each merge shut and wait for their date behind a gate of their own (section 5). The provider's lines ship with E2 and show only where a provider is on. The rest is owed to the owner before Slice 12, with the lines of Slices 7 to 9 |
| **Unchanged** | Every existing migration byte-equal; no column, index or trigger on a table an earlier migration made; `/feed`'s first load under 153,600 B; every field and word an existing `/api/v1` call answers today; `/webhooks/coinflow` answers `404`; `ExtraPurchase`, `MembershipCharge` and `MembershipRefund` keep their only writers | Tested (sections 9 and 10) |

This spec PR changes two files: this one, and `owner-rules.md`, which gains the owner's answer of 2026-12-22. It does not edit `plan.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-22 UTC, read only)

**This repository at `main` `d752607`.** Slice 8 is part merged. Slice 9 is a plan, so everything named from it is a name in its spec, not code.

- **V1's ledger is already in the live schema.** `prisma/schema/money.prisma` and five migrations from `20261114140000_ledger` to `20261114180000_final_month_lines` hold `LedgerPeriod`, `JournalEntry`, `JournalLine`, `PlayDayRun`, `PlayDay`, `PoolRun`, `PoolShare` and `Statement`. The database itself refuses an entry that does not add up to zero, an entry or line in a final month, a month that goes backwards, and any `UPDATE` or `DELETE` of a journal row. It does not refuse `TRUNCATE`.
- **Two SQL functions there can be used by new tables**: `reject_append_only_change('<Table>')`, and `guard_forward_only('<Table>', '<moves>', '<columns>')`, which lets a row change only when its `state` moves the way it is told.
- **`JournalLine_maker_check`** wants a line with a `makerUserId` to be exactly `maker:<id>:payable`, and no other account to start with `maker:`.
- **What V1 made for Stripe can't hold a Coinflow payment**: `PaymentPosting`, `StripeFeeRun`, `StripeFeeRow`, `FeePosting` and `StripeReversal` are keyed by Stripe ids. `StatementLine.source` has no word for a sale. All six stay unused.
- **Only one line of code reads the ledger today**: `hasMoney()` in `src/features/accounts/repository.ts` line 20, for whether a phone number may be used again. Nothing writes it, and nothing writes `PlayDay`.
- **V2 runs on V1's live database**, so these tables may hold V1 rows. Nobody has counted them.
- **V1's money code** is not in this repository. It is in V1's, at commit `fc1b05c`, with about 3,800 lines and 6,400 lines of tests. Its sums, calendar, play days, journal and month steps don't depend on Stripe and are carried over (Units B2 to C3). It shared the pool by each member's own hours, and so does this spec (`makers-pool.ts` there; decision 3).
- **`src/features/play/`**: `PlaySession.basis` is `member`, `free_game`, `staff`, `own_game` or `playtest`. `PlayBeat` rows say when the person was there. `LONGEST_COUNTED_GAP_MS` and `PLAY_SESSION_LIFE_MS` (24 hours) are exported by `play.ts`. The purge deletes no play session.
- **Bring a fan has columns and no code.** `CheckoutIntent` and `MembershipStart` both have `broughtByUserId`, `arrivalPath` and `arrivedAt`. Nothing in `src/` reads or writes them. `safeNext()` lets a `/join/…` address survive signing in.
- **Jobs.** `cloudflare/worker.ts` maps the cron `17 9 * * *` to `/jobs/purge-accounts` and `0 * * * *` to three paths. It runs each path in order, keeps the failures and throws at the end, so one failed path doesn't stop the next.
- **The purge.** `purgeDueAccounts()` in `src/features/accounts/deletion.ts` finishes each request whose 14 days are over. An account in the wait is `pending_deletion` and signed out; signing in within the 14 days brings it back, and nothing does after. `finishDeletion()` keeps the `User` row as a tombstone. It deletes `AccountHold` rows. **`purgeOne()` deletes the person's photo, banner and removed games' files before it calls `finishDeletion()`**, and `purgePreviewAccounts()`, which the preview seed runs, goes through the same function.
- **`src/features/accounts/credentials.ts`** already checks a password with its limits and gives a signed proof that lasts ten minutes in that one session.
- **`src/features/staff/jobs.ts`**: `POWERS`, `ROOMS`, `TICKS` (`money` gives only `refund_yes`) and `may()`. Nobody acts on their own account. A room is one power and one address, `/staff/<room>`: `roomAt()` reads only the second part of an address, and the room list shows only first-level pages. **`src/features/staff/totp.ts`** `matches()` checks a 6-digit code and refuses one already used; `store/access.ts` keeps the last used step, and counts wrong codes under `staff:code:<userId>`: five in 15 minutes lock the door for 15.
- **Slice 8's `StaffAsk`** is the one machine for a second yes: `POST /api/staff/asks`, `PUT /api/staff/asks/[id=id]`. The server refuses an answer from the asker; while solo the asker's `Sure?` answers it. **`solo` in `store/access.ts` counts only other Owners and Leads**, so it stays true for an Owner who has hired a Money person. The money rooms were left to this slice (its section 14.2), and so was V1's fresh code on money presses (its decision 4).
- **The Studio.** `/studio` has one page. Rooms for one game are under `/make/[game]`. `RESERVED_GAME_SLUGS` in `src/features/games/fields.ts` line 10 has no `money`, so `/make/money` could be somebody's game; `/studio/money` can't. The parity test reads only `src/routes/make` and `src/routes/api/make`.
- **The live words.** The landing page says "Statements are final on the 10th of each month and paid on the 15th, once you're owed $25." and "Tax and payment fees come off first." (`src/lib/words/site/en.ts` lines 65 to 70). The maker agreement (`src/features/games/library/maker-agreement-v4.txt`) says "You keep 70% of each sale of an extra. Card fees and tax come off first." and "Half of every membership goes into a pool, shared by how long members play each game." No legal page names Bring a fan or where payout details are kept. **The Privacy page covers nothing about shares**: "If you make games" lists a maker's page, games, GitHub, agreement and reports, and "Deleting your account" says what stays is "payments, play time, which agreement a maker agreed to, and that texts went out" (`src/lib/words/legal/en.ts` lines 215 to 224 and 282). Slice 6 left two things for this slice: the landing's approved line about Bring a fan, because "V2 has no arrival record yet", and the help answer `When do I get paid?` (its sections 2.2 and 14).
- **Tests that hold this plan's edges**: `tests/architecture.test.ts` (layers, barrels, repositories), `tests/feed-private-boundary.test.ts`, `tests/library-names.test.ts`, `tests/features-map.test.ts`.

**What Slice 9 gives this slice** (names from its spec): `ExtraPurchase` (one row a sale, with `priceCents`, `providerPaymentId`, `boughtAt`), written only by `settle()`; `MembershipCharge` (`cents`, `periodStart`, `periodEnd`, `paidAt`); `MembershipRefund` (one for each charge at most, `cents`, `at`); `GameExtra.offAt`; and `take-home.ts`, whose `You get about` is `68% − 21¢`.

### What `main` has now (read at `e17a3664`, 2026-12-24 UTC)

Slices 8 and 9 have merged. Every name this spec takes from them is there but for the rows below. Where a row and the text above or below it differ, the row counts.

| This spec says | `main` has | Who it touches |
|---|---|---|
| `othersWho(tx, power, userId)`, new, says who is alone (8.4) | `aloneWith(powers, whose, db)` and `atWork(db)` in `src/features/staff/store/alone.ts` already count everyone at work with a power, by job or by tick, before their first sign-in too. Use `atWork`, and add no second rule | I1 and every money press |
| The asks route takes the ledger before the ask's row (2.5) | `settleAsk()` runs its `lock` first, and then `stillOnStaff()` locks two `User` rows when the ask is about an account. So a money ask is never about an account, or the ledger would be held while a `User` row is locked, the other way round from the purge | I1, I2, I4 to I7 |
| `purgeOne()` deletes files before `finishDeletion()`, so `mayGo` is asked before `accountFiles()` (8.3) | `purgeOne()` starts with a transaction of its own: `startPurge()` ends the days in which the person can come back, and `leaveGames()` takes their games down. So `mayGo` is asked before that one | J |
| The purge takes the ledger right after its `User` lock (2.5) | `finishDeletion()` then locks `MakerPage`, the posts and every `Game` of the maker, `FOR UPDATE`. A `MoneyIn` row names a game, so its insert waits for that lock. The ledger has to come before `MakerPage` | J |
| Buying, joining and refunding hold the `User` row `FOR UPDATE` | Starting to buy and joining do. `settle()` and a refund hold it `FOR NO KEY UPDATE`. The rule stays: none of them takes the ledger | C4 |
| `MembershipCharge` is written by Slice 9 | The table, its reads and its refunds are there. **Nothing in `src/` writes a charge yet**: paid launch brings that. The seeds and the tests write them | C1, L |
| `MembershipRefund` | Its id is the id of a `MembershipRefundIntent`, saved before the provider is asked. One that is still an intent hasn't gone back, so only `MembershipRefund` rows are posted | C1 |
| The hourly line has three paths | Five. `/jobs/staff-ai` and `/jobs/look-posts` wait for an AI, so they come last, after `/jobs/payouts` | H2 |
| A matcher is a file in `src/params/` | It also needs its line in `src/params/index.ts` | B1 |
| Staff rooms are files under `src/features/staff/` | Each room also has its server half and its browser barrel in `src/features/staff/rooms/` | I1 to I7, F2 |
| The landing's words about pay are in `src/lib/words/site/en.ts` | They are, and the makers' pages say the same in `src/lib/words/makerpages/en.ts`: fees first, half of every membership, shared by how long people play | G |
| The schema goes in `prisma/schema/money.prisma` | It does. `tests/v1-copies.test.ts` held that file to V1's bytes, so Unit A takes the pin away. V1's migrations stay pinned | A |

**What Units A and A2 add to section 9.** A month has a CHECK for its shape in every table that keeps one, not only in `MoneyIn`. `StudioLine.aboutPeriod` is the month a fix puts right, because its line on the statement reads `A fix to October`. A payment's parts can't be below zero, but for Ruken's, which is when the fee was more than the price. `SharePart.askId` and `SplitVersion.askId` have foreign keys, because they name a `ShareAsk` and nothing deletes one; the plain `askId` of 9.1 is the `StaffAsk` of `PayRun` and `MoneyHold`. A split with no shares at all is refused too. An answer to a question is at most 1,000 letters. Unit A is two PRs, money in and then shares, because together they pass 950 lines. A bank has no network either, only its token.

**What Unit B1 adds to sections 6, 10 and 12.**

- `answers.ts` **(new)** reads each answer of a port with `zod` before anything believes it. A call that fails, or an answer that can't be read, becomes the port's own word for "not known": `unsure` or `Down`. So `send()` never answers no by accident, and callers need no `try`. Only `costs()` throws, `NoAnswer`: its `wait` is the provider's own word for a fee it doesn't know yet, and a month closes without a payment that waits. `off` still throws, because calling it is a mistake of ours.
- **A form's address is `https`**, or it is `Down`. The fake's may be a page of ours.
- **Each dispute is read by itself.** One that can't be read is passed on as `{ unread: true }`, beside the others, because each has a date to answer by. The log says how many there were, with no id. If none can be read, it is `Down`.
- **Nothing here stops a call after 20 seconds.** That limit is for whoever makes the call: `payday.ts` (H2), or the real adapter. One that ran out is `unsure` for a send and `Down` for a look.
- `Month` is in `calendar.ts`, where Unit B2 made it, and `ports.ts` takes it from there.
- `Found.reason` is one of the four words `refused` has, and not any text, because `bank` and `wallet` mark that way as refused.
- A refund in `report()` has the id of the payment it gave back: a payment is given back once, whole.
- **The fakes' stories.** A bank token ends in the story, as `fake-bank:refused` does, and a wallet in four characters that every kind of address may have: `refused` (`dead`), `unsure` (`fade`), `seen` (`feed`), `back-early` (`bead`), `back-late` (`cafe`), `failed-late` (`deaf`), `stuck` (`beef`). Any other is paid. A payout costs 25¢, and nobody disputes a payment. `unsure` goes by the `PayoutCall` rows with `send`, so `payday.ts` writes one before each call, as 7.4 says.
- **`person()` and `state()` of the fakes read `PayoutWay` and `PayoutPerson`**, because a fake keeps nothing. So Unit E2's test form writes those rows itself.
- Rule 8 lets `store/fake-rows.ts` read a token and an address too, and rule 4 lets `answers.ts` hand `send` on.
- B1 has Units B2, B3 and W joined into it, so it is the one place the next units start from.

**What Unit C1 adds to sections 2 and 7.**

- A refund waits for the provider's fee for giving it back (`refundFeeCents`), as a payment waits for its own. Both entries are then posted together.
- An entry that moves nothing isn't written, because the database wants two lines. So a payment whose fee was its whole price has a `MoneyIn` row and no entry.
- `MoneyBack.lostCents` is all that went to `platform:costs` for a refund: the card fee, and a fan's part that a maker who left isn't owed any more. A loss that is turned round goes back to the same places.
- A maker is gone when their account is deleted, or when the sale names `ruken-custodian`. Someone past their last day is still paid for a sale, and no more is taken from them than they are still owed (2.5).
- Every month up to the last closed one counts as closed, also one with no row. So nothing opens an older month again.
- The whole job begins nothing new after 8 minutes, payments none after 4, refunds none after 6 and disputes none after 7, and the provider gets 20 seconds for each answer (7.1). After 3 in a row with no answer a step ends. What wasn't reached is counted as `left`, logged, and its step is named in `failed`. The next day goes on, in another order: by a hash of the id and the day, so the same three payments with no answer don't hold up the others for good. While a month is due to close, payments from before its end go first, until its 10th.
- A payment or refund that doesn't fit the books is logged with its id and why, and its step is named in `failed`, so the run shows as failed until someone looks.
- Books with an entry and no `MoneyIn` row are older books too (2.5). So no fix can be posted before the first payment.
- A refund of another amount than its charge can't be written: the database's key holds both to one amount. The check is there for a payment that was posted with another one.

**What Unit C2 adds to sections 2, 3 and 7.**

- **A month with an entry this feature didn't write doesn't close.** The job names the month, logs it, and shows as failed until someone looks. Such an entry has a key that begins with none of the words in 2.3, or names an old invoice. Section 2.5 already refuses a month from before the first payment; this one covers the same month or a later one. V1 wrote three keys that begin with a word of ours: `release:`, which always names its invoice, and `pool:` and `carry:`, which name none but were only written as their month went final. A final month never closes again, so no such entry is missed here.
- **What a closed month's pool is shared by stays as it was.** Its payments, what went back and its hours are the ones of that month or an earlier one, and nothing is dated into a closed month. A payment found later counts in the open month, and it covers days from that month on only, so its earlier days count nowhere.
- **One cut-off for a payment given back between closing and final**, the same for C3 and I4: it stays in its month's shares, with its member's hours, and makes no fan's part, because the refund already took all of its 470 from the next pool. `poolOf()` does this for both. Once the month was shared, it answers with the pool of its `PoolRun`, the games of its `PoolShare` rows and the fans of its `fan` lines, so running `sharePool()` again gives the same cents.
- **C3 compares the provider's list against `MoneyIn`**, not against the journal: a payment whose fee was its whole price has a row there and no entry.
- A payment for longer than 31 days whose fee was its whole price has nothing to split. It is told by its parts, so it is never looked at again and needs no mark. One with a refund that still waits for its fee is not split either.
- Such a payment goes into the month of the day after its last day, or the earliest open one after that, also when the job is late. A day that two of someone's longer payments touch belongs to the first.
- A maker who brought a member gets the fan's part of a payment made, or split, on or before their own last day.
- Play is added up in the database, so no beat is loaded into the job. Whoever is on staff on a day plays for Ruken that day, whatever the play says. A run adds up 40 days at most. A day is read before the ledger is locked, because nothing about a finished day changes, and the lock is held only to write its rows. A day that fails ends the step, and the days after it wait.
- **A month waits for its payments until the 10th.** While a sale or a membership payment of that month was left or got no answer in this run, the month stays open. From the 10th on it closes without them. The run says which they are, shows as failed, and they count in the next month. One of an earlier month is named each time and holds up nothing, or a payment that never gets an answer would hold every month to its 10th. Neither does a payment the provider answered `wait` for, or a refund.
- **A call that fails is no answer.** `answers.ts` throws `NoAnswer` when `costs()` fails or can't be read, as one that runs out of time does. So the step shows as failed, three in a row end it, and the month waits.
- **A shared month's makers are the ones its `PoolShare` rows name.** C3 writes there who made each game as the month went final. `poolOf()` reads a leaver's last day by that row, so it gives the same cents after they are purged and Ruken holds the game.
- **J holds the purge of someone who can't be paid until their last month is final.** Otherwise the people who share their studio would lose their part of it.
- **Disputes run before `later`**, and no payment for longer than 31 days is split on a day when `disputes` is in `failed`.
- **Before a payment for longer than 31 days is sold, `PlayDay` needs an index by member and day**, because `poolOf()` then reads up to a year of one member's days. The unique key starts with the day. It is an index on a table that is already there, so it is a step of its own with the owner's yes: `CREATE INDEX "PlayDay_userId_day_idx" ON "PlayDay"("userId", "day");`
- What asks the provider begins nothing after 7 of the 8 minutes, so play is added up and months close also when it is slow.

**What Unit C3 adds to sections 3 and 7.**

- **`checkMonth()` is in `daily.ts`**, because it begins with the job's own steps that post, and asks the provider with the job's own time limit. The comparing is `compareMonth()` in `store/months.ts`, under the ledger's lock, after the provider has answered. The steps get one minute, because someone waits. A check of a month that hasn't closed is refused, and nothing is written when the provider can't say.
- **A check needs an answer about every payment.** Only one the provider said `wait` for in this very run may excuse a gap. When a payment from before the check is neither in the books nor answered for, because the minute ran out, the call failed or it couldn't be posted, the check answers `down` and writes nothing: its price could hide a shortage. What was posted stays, so the next check goes on from there. One payment that came as two excuses nothing either.
- **The check is as old as what it read**: it takes its time once it holds the ledger's lock.
- **Money that moves during a check is never a difference.** No lock is held while the provider answers, so someone can buy or be paid back meanwhile, and the daily job can post. Then its answer is about another moment. `compareMonth()` sees it by a payment or a refund that isn't posted and is newer than the run, or by a line of `coinflow:held` or a refund that wasn't there before the provider was asked. It writes nothing, and `checkMonth()` posts and asks once more. When that happens twice, the check answers `moved`, and I2 says `Money moved while we checked. Try again in a minute.` Both looks share the one minute for posting.
- **On busy days that isn't enough.** At about 10,000 sales a day one lands every 9 seconds, and a provider that takes that long to answer would find money moving both times, so most checks would fail twice. Nothing is built for it now. The fix then is to ask the provider about a fixed moment that has passed, as midnight, for the report and for what it holds, and to compare that with the books' own lines up to the same moment. If it can only say what it holds now, the check runs at the quietest hour and keeps its answer for the people.
- **By id goes by the day it happened, in Chicago**, as our own row has it. So a real provider's own time has to be the one in `paidAt`, `boughtAt`, `at` and `openedAt`, or a payment at midnight on the last day is on one list only. A payment that is on one list twice counts twice.
- **A payment or a refund over 14 days old with no fee stops every month**, whichever month it is of, and no longer excuses the sum.
- **At most three payouts nobody can explain excuse a gap.** With ten, some of them add up to most small amounts by chance, and a real shortage could hide. The sum must then fit without them. When more than one answer fits, the one with the fewest payouts counts.
- **The last answer of a payout is its newest `PayoutCall` that isn't `asking` or `down`.** H2 and H3 write those two words, as the fakes' tests already do: `asking` before a call, and `down` when a look got no answer.
- The row keeps the cents of the payouts taken as gone and as back, with the fee that made them fit. Their ids, and the payments and refunds that wait, are in what `checkMonth()` answers, with the cents of each kind. **Both people have to see them before the second yes**: I2 keeps that answer in the ask's `payload`, because the row has no ids. `differences` holds 200 at most, and then how many more there are.
- **`makeFinal(tx, month, now)` belongs in the transaction of the second yes**, under the ledger's lock, as `addFix()` does. The asks route writes the record's line in that same transaction, so `makeFinal()` writes none. It throws `FinalRefused` with the reason, and then no yes is kept. `finalProblem()` gives the first person the same reason, before anyone is asked.
- **A maker who is gone and is owed nothing has no statement.** What their game sold after that is Ruken's, so the lines add up to 0. A maker who is here has one, also at 0.
- `carry:<month>` is an entry of the month that ends, though it names the next month's pool. So it never makes the next month's check too old.
- **What each studio is owed is posted as one write, and its lines as another** (`postEntries()`), however many studios there are. One by one, a month of about 1,500 studios would run out of its 60 seconds, with everyone waiting for the ledger.
- `readStatement()` checks the hash. F1 and F2 read every statement through it.

**What Unit D1 adds to sections 5, 8 and 9.**

- **Asking takes the ledger's lock**, and reads the clock and the accounts after it. A purge holds the same lock, so an ask names nobody whose purge is running. An answer takes the ask's row and not the ledger's lock.
- Someone who can't be added gets the maker one answer, `person`, whatever the reason. So nobody learns that they were blocked, or that an account is on hold. Someone who shares already isn't looked at again.
- **Only the asker learns of a no.** To the others in the ask that person hasn't answered yes yet.
- `Ask again` keeps the asker's own yes. After a take-back only the asker can open the ask, and it shows nobody's answers.
- An agreed ask still shows what each person had before it.
- The split page's names follow this: the maker always; anyone else only as an adult, with a listed page, not on hold, and with no block either way with the reader.
- 20 presses an hour count asks and answers together. The routes of D2 and D3 ask `takeShareChange()` first.
- The asker can't answer no to their own ask. They take it back.
- **What J must do about shares.** In `closeMoney()`, under the ledger's lock, it finds every open `ShareAsk` where the person is the studio's maker **or** has a part. The maker may have no part, so both are asked. It locks those rows `FOR UPDATE`, in the order of their ids, and reads their state after the wait. For each one still open it deletes **all** its parts and sets `taken_back` and `endedAt`. An answer holds the same row, so this meets it in one order only. J does the same when it writes `MoneyLeaving`: an ask that names someone who is leaving can never get its last yes. Old splits, their shares and the parts of agreed asks stay. `splitsOf()` gives a leaver's part to the maker by `MoneyLeaving.lastDay`, or by `DeletionRequest.purgedAt` where there is no such row, so J keeps both.

**What Unit C4 adds to sections 2, 8 and 12.**

- **Its step comes after payments and refunds, and before `later`**, and begins nothing after 7 minutes, so `later`, `play` and `months` still get their turn. A day on which the provider can't say which disputes there are, or lists one that can't be read, shows as failed, because each has a date to answer by. `later` doesn't run on a day when `disputes` is in `failed`: a long payment could have a dispute that has no row. One that doesn't fit the books holds it up too, until a fix settles it.
- It asks for the last 90 days, and further back while an older dispute isn't decided.
- **A dispute the provider calls `answered` though nobody here answered it** has no `answer` and no `answeredAt`.
- **The fee for a dispute is posted once**: the first one the provider names, whenever it does. One named after the last move is only in the books, because the row changes only when the dispute moves. Another fee later is a `books` fix.
- A dispute the provider says was opened later than now is written as opened now, so no month begins early.
- One to give back is asked again after everything is posted, so a provider that doesn't answer holds up no other dispute.
- A dispute of another amount than its payment, or whose id came with another payment before, is left alone and shown. So is one whose payment no sale and no charge has, or whose payment a fix settled, because neither ever comes into the books. One whose payment isn't posted yet waits.
- **A loss that is turned round is read back from its own entry**, so each place gets exactly what it gave. If the maker's account is gone by then, their part is Ruken's, in `platform:costs`, and there is no line.
- Of two disputes on one payment, the first one lost takes the makers' part and the other costs Ruken alone. The makers' part comes back with the first.
- **Days that a lost dispute ends are worked out from what is still paid for.** Every day the job looks at each person with a lost payment whose days aren't over, and ends what no other payment covers. So a run that stopped is finished the next day, and someone who joined again keeps their new days. The look leaves out anyone who paid again after their last loss and still has that payment. A renewal of theirs that fails has its 7 days, which no payment covers. `endLostDays()` in `membership` and a refund share that rule.
- **Giving back is two calls.** `agreeToGiveBack()` runs inside the transaction of the second yes, after both codes, and `giveDisputeBack()` runs after it. The second reads the kept row and asks nobody without it, so no order of calls can ask the provider first. A press that comes too late throws `DisputeOver`, which I5 answers with `409`. `canGiveBack()` is the check for whoever asks.
- `fightDispute()` and `giveDisputeBack()` give the provider 20 seconds, and an answer that never comes is `unsure`.
- **An answer to fight is claimed before the provider is asked.** The claim is a `DisputeFight` row, one at a time for each dispute, and what the caller keeps with it is in the same transaction. So of two people at one moment only one sends, and nobody can agree to give back what is being fought. The claim ends with the provider's answer: `done` writes the dispute `answered`, `too-late` ends the claim, and `unsure` keeps it.
- **A claim nobody is sure of holds for 60 seconds**, longer than the call can take, also when the run that made it died. After that the next press asks the provider what it has. When it shows the dispute as open, the words never got there and another answer can go. When it shows it as answered, the claim was the answer. When it doesn't say, nothing is sent (`unknown`). The daily job settles one the same way when it hears `answered`. When the first thing it hears is what the bank decided, the claim ends too and the dispute shows the answer that was sent: nobody will ask about it again.
- **`moved` is an answer of its own**: the provider has the words to fight, and meanwhile the dispute ended here. The row stays as it is, and the dispute's id is logged.
- **A fix is refused** before the first payment, for a maker whose account is gone, about a month that hasn't begun, and when it takes more from someone who left than they are still owed. `fixProblem()` says which, before the ask and again with the yes.
- **What doesn't fit is settled by the yes to a fix about it.** The ask's kind is `money_fix`, its subject's kind is `money_odd` and the subject's id is the one the daily job named. No new table and no new column: `notSettled()` reads the answered ask. **A dispute is settled as it was**: with its amount, as it stood, and for one reason. `postDisputes()` never posts one that a fix settled, also when its sale comes in late, because the fix put its money right already. When any of the three changes it is named again, and a person looks. A `books` fix of 0 cents moves nothing and only settles, for a row with no money of its own. A row that is settled is still logged each day, and no longer makes the run fail. The month's check doesn't look for it by its id any more, and it excuses no gap, but the sum still counts its money. When a payment came as two, the one that is in the books is still looked for, with its own amount. So a row whose money did move needs a fix of that amount, and if it moves again later the check names it. Only payments, refunds and disputes are settled this way. What the job says about a month never is.
- **What I5 has to do.** Its routes ask `moneyOn()` first and answer `404` without it. An ask about money, and its answer, run with the times of `inLedger()` and not the 5 seconds of any other transaction, because a month going final is waited for. A fix is refused when it is 0 with nothing that doesn't fit as its subject, when its maker doesn't exist, and when its subject's id isn't one the daily job names. After `too-late` on a give-back the page never says that the money went back: only a dispute that is `lost` says so.

**What Unit E1 adds to sections 4, 6 and 7.**

- **The bank form's end asks for a proof too.** `PUT /api/money/pay/bank` takes the proof that `openBank()` answered. It lasts an hour, because a form takes longer than the 10 minutes of any other proof. Without it, someone with only a stolen session could make the provider's newest bank the one that is paid.
- **A yes about a wallet names the wallet.** `PUT /api/money/pay/confirm` takes the way's id. If another wallet was saved in between, the yes is not for that one.
- **H1 asks the ID check again before it makes a list.** The check can end hours after the form does, and nothing tells Ruken. So `buildPayday()` first asks the provider about each person who is owed and whose check isn't `passed`, before it takes any lock. E2 asks too, with `look()`, when the page opens.
- **Four functions the row doesn't name**, because E2 has only screens and addresses. `useAgain()` goes back to a way saved before, as a new row, so the 10th counts for it too. For one that was refused it needs `tryAgain: true`. `openTax()` opens the tax form and keeps which one. It takes a `pay` proof too, so a stolen session can't open a tax form in someone's name. `look()` asks the check and the form again. `fillTestForm()` is behind the test form of the fakes, and is refused with a real provider.
- **A bank form is no choice between ways they already have.** The provider answers with the last bank it knows, so a form that is finished late, or left unfinished, can name an old one. If another way was saved after it, nothing is saved and the answer is `older`. Going back to it is `useAgain()`.
- **No form makes a bank that said no good again.** If the newest row of the bank the provider names is refused, nothing is saved and the answer is `refused`, whether or not there is a newer way. The ID check is kept. The screen then says `That bank said no last time. Add another one, or try it again.` with `Try this bank again`, which is `useAgain()` with `tryAgain` and a proof of its own, and writes the fresh row. Another bank is saved as always, and so is a wallet that is typed again.
- **One place can have more than one row, and a payday may use any of them.** So `markWay(tx, wayId, …)` writes a refusal, or a question from staff, on every row of that bank or wallet that exists at that moment. **H2, H3 and I7 use it and never write `refusedAt` or `confirmAskedAt` themselves.** It locks the ways, so it comes after the ledger, the run and the payout. **H2 and H3 call it only when a payout's state moves**, in that same transaction, so a look that says the same again can't refuse a bank they have since said to try again. Its `false` is no error: the way is gone, or was refused already. **I7 takes the ledger first**, as everything that marks a way does. A yes about a wallet also goes on every row of it, and a wallet that is saved again keeps its open question.
- **Only `ways.ts` may take what writes from `store/ways.ts`**, because those functions ask for no proof. `money.ts` passes on `waysOf()`, `checksOf()` and `markWay()`, and a test refuses any other name and anything more that `ways.ts` would export.
- **What counts.** Ten changes an hour, and a bank is one only once it is saved. Bank forms that are opened (20), forms that are finished (30), tax forms that are opened (20) and looks (60) each have a count of their own.
- **A code someone asks for while signed in counts apart from forgot-password's.** Both have the same limits: 1 in 30 seconds, 3 in 15 minutes and 10 an hour. Counted together, forgot-password would refuse a stranger just after the number's owner asked for a code, and only someone with an account can do that. Ten wrong codes still pause both, because it is the same code, and anyone can type wrong ones for any number, with or without an account.
- `gone` is the answer to every press of an account that has started to leave. A way's `addedAt` is always later than the one before it.
- **`hasMoney()` counts the new books.** Anything earned, owed, held, listed, sent or paid, a saved way to be paid, or a share in someone else's studio keeps a texted code from opening an account whose number may have a new owner. The code then goes to the email they pay with, or waits for help. The rows are read in `accounts/repository.ts`, because the money feature is above accounts and loads it. They are one query, so an account with none of them costs no more than before, with payments off too.

**What Unit H1 adds to sections 7 and 12.**

- **Asking the provider and making the list are two calls.** `askForPayday()` in `payday.ts` runs before any transaction. `buildPayday()` takes what it heard and runs inside the ask's own transaction. So nobody is asked under a lock, and there is no list while the provider is `off`.
- **Both the ID check and the tax form are asked about again**, for each person whose answer can matter: with a good check and a good form, the list would pay them. That goes for someone whose account is closed and waits for its last pay too. One that wasn't good last time is asked about first, and then **a good one that was last said over 30 days ago**.
- **Five are asked at once, for 40 seconds at most, in another order at each press.** So nobody is left out for good by a few who get no answer. What the five hear is written one after another, as a request has one connection. `askForPayday()` says about how many nothing new is known, as `notAsked`: there was no time to ask, no answer came, or it couldn't be kept. **Someone who can't be asked about, or whose answer can't be kept, keeps what was said last**, and holds up nobody. An answer older than what was written meanwhile is dropped. Only an unknown balance refuses the list.
- **The balance has a time.** `askForPayday()` answers `heardAt` with it, and `buildPayday()` refuses one that is over two minutes old.
- **The month is the newest final one.** So a payday that was missed is paid with the next month's.
- **The hash covers the month, and each person's id, cents and way.** A way's row can't be edited, so its id says where the money goes. The yes adds up the payouts themselves again, and compares them with what was agreed and with the run.
- **A list says no in one way**, `PaydayRefused`, with the reason: `off`, `down`, `no-month`, `already`, `nobody`, `old`, `short` with the cents that are missing, `over`, `own` and `changed`. A second press of `Start payday` gets `already`, and the page shows the first one's list.
- **What a leaver isn't paid yet** (proposed, decision 49) is their part of every studio's month that isn't final and is below zero, by the shares of that month. A month above zero doesn't make up for one below it, because it can still go down. What was kept back too much is paid once that month is final. `peopleOwed()` works it out for the list, the send and the page alike.
- **Stop, a No, a take-back and a newer list end a run in one place.** The run is `stopped`, what is `ready` is `left_out` with the reason `stopped`, and an ask that still waits is `taken_back`. A newer list also ends one that was only asked for and has nobody left on it, as after a purge. A newer list that is refused, as when the money is short, leaves the older one as it was.
- A deleted account that is still owed something shows `no-way`, not `under-18`: its birthday is gone with it.

**What H2 and I3 have to know from H1.**

- **H2 reads `peopleOwed(tx, clock, userId)`** at each send, puts the listed way in place of `ways`, and asks `payState(…, "send")`. Nobody in the answer means nothing is owed. It sends the smaller of `owedCents` and what was listed.
- **A run can be `stopped` while a payout of it is still `sending`.** H2 settles that payout and leaves the run as it is. Only an `approved` run becomes `done`.
- **A list stays as it was made.** Another way, a refusal, a question about a wallet, a hold on some of the money or a suspension changes nothing on it. H2 looks at each person again when it sends.
- **I3 lets `PaydayRefused` leave the transaction**, and turns it into an answer outside. Nothing may return early after `buildPayday()`, because the list would then be kept without its ask.
- **`agreed` is what the second person's page showed them**, sent back with their yes, and never read again from the run. `changed` tells them to say No and make a new list.
- **I3 shows `notAsked`** when it isn't 0. The same press again reaches others. `old` means: press again.
- **I3 picks the ask's id first** and gives it to `buildPayday()`, because the run keeps it and can't be changed. `makeAsk()` takes no id today.
- **The ledger's lock comes before the ask's row and before `stillOnStaff()`**, and an ask about money runs with the times of `inLedger()`. That is only for an ask with no account as its subject, as payday's is. For one with an account, `stillOnStaff()` locks `User` rows, and those come before the ledger. `makeAsk()` has no place for a lock yet, and `settleAsk()` has.
- H1 writes no line in the staff record. I3 writes one for each press, and one for each month in `closed`, whose list the new one ended. `why` is stored as it is given, so I3 cleans it as it does an ask's.

**What Unit H2 adds to section 7.4.**

- **Three steps, two transactions.** `setAside()` takes one payout and answers what to send. `sendNext()` sends it with no lock held. `settlePayout()` writes down the answer. Only a `ready` payout can be set aside, so of two runs at one moment one gets it, and one that is `sending` is never sent again here.
- **Nobody with a `ready` payout has another one `sending`.** The index `Payout_open_key` allows one of the two for a person, so `in-flight` can't come up at a send. `setAside()` still leaves such a payout `ready`, as a guard.
- **`left_out` keeps the word of `payState()`** as its reason, `failed` keeps whose fault it was or `short`, and what a stopped run leaves out keeps `stopped`.
- **An hour answers `500`** for an error of ours, for `short`, for three in a row with no clear answer, for **five refusals in a row**, for **an hour in which everyone it asked about was refused for one reason, two people or more**, for **an answer that can't be right** (`odd`: `seen` on a first call, or another payout's number), and when the 8 minutes are over. All but the first and the all-refused hour end the hour at once. One refusal, refusals beside one that was sent, or more than a hundred that are due, are no failure. The answer and the logs hold counts and a payout's id, and nothing about a person.
- **What an answer is called in `PayoutCall`**: `asking` before the call, in the transaction that sets the money aside, and then `sent:<number>`, `refused:<fault>`, `short`, `seen` or `unsure`. All have `what: send`.
- **The number of another payout is not believed.** The answer is written down and logged, and the payout stays `sending`.
- **After five refusals in a row the rest stay `ready` and the run `approved`**, because it is then more likely what we ask than five people's banks. "In a row" means with nothing sent in between: an unclear answer doesn't break it. Those five are `failed` and owed again, and **none of their banks or wallets is marked**, so nothing has to be undone: a list made after a Stop pays them on the same way.
- **The same goes for an hour of two or more in which every clear answer was a refusal for one reason.** Four people or fewer never reach five in a row. A bank and a wallet are one reason here: when both are refused at once, it is as likely how we send to either.
- **A refusal doesn't end the list by itself.** Once the hour is over, `endHour()` weighs what was refused, marks the banks, and ends a list with nothing left on it. It is `done`, or **`stopped` when any of its refusals were likelier our mistake**, also from an earlier hour, **or when nothing on it was ever sent**, also when all of it was refused, left out or lost to silence. So the month can have a new list, and those people don't wait for the next one. An hour begins with the same for a list that a run which stopped half way left with nothing on it. It also weighs each list that goes on and has a refusal, by `listsRefused()`: when an hour stopped while someone was being asked, whoever it refused is told at the next hour, whatever becomes of the other one.
- **A bank or wallet that was refused on two lists is marked, whatever the others were told**, or two people with bad banks would be refused for ever and never know.
- **So a refused bank or wallet is marked at the end of the hour's run**, and not with the refusal, and only on rows that were there when it was refused.
- **One function weighs refusals, `weigh()`, and it is asked wherever a list ends**: at the end of an hour, at a Stop, a No, a take-back or a newer month's list, when the money runs short, and when the last payout is left out or is explained by a look or a written answer. So a run that stopped half way leaves no refusal that nobody weighs. While the provider is being asked about someone else on the list it only waits, because that answer can change what the others say. That payout's answer then asks it again.
- **Refused on two lists for `person` or `other`** marks nothing, as no bank or wallet is to blame. `refusedTwice()` finds these people: two lists or more, with nothing sent to them since. The hour's answer counts them as `refusedTwice` and logs the number, which is no failure of the hour. `payState()` calls them `pay-no` and never `ready`, so their own page doesn't promise a day. **They stay on the list**, with that state, because only another try finds out that it was put right. The first payout that is sent ends it.
- **An answer is written down at a second try** when the first one fails. After that the payout stays `sending` for the looks.
- **No real provider is turned on before H3 is in.** Until then nothing looks at a payout that stays `sending`.

**What H3 and I6 have to know from H2.**

- **A second try writes its own `asking` row before the call.** `settlePayout()` counts those rows: with more than one, it writes down `refused` or `short` and moves nothing. H3 also has to look for `seen` among the rows before it tries again or believes `none`.
- **`settlePayout()` answers `kept` when nothing moved**, also for a payout that was settled meanwhile. A different number for one that has a number is then only in `PayoutCall`.
- **H3's look-ups join `/jobs/payouts` after `sendNext()`**, and have what is left of the same 8 minutes. The one `.send(` in `payday.ts` has to serve the second tries too, because a test allows only one.
- **A run ends when its last payout moves**, and that is written where it moves, in `movePayout()`, but for a first refusal, which waits for the end of the hour. `endIfLast()` says whether it is `done` or `stopped`. J's `finish()` asks it too when it leaves out someone who goes, so what was refused on the list is weighed there as well, and a list on which nothing was sent is `stopped`.
- **A payout with no person is Ruken's cash-out**, and the same three functions send it. What is different about it is under Unit I6.

**What Unit H3 adds to sections 7.1, 7.4 and 7.5.**

- **`payHour()` is one hour of `/jobs/payouts`**: `sendNext()`, then `lookUpPayouts()`, in the same 8 minutes, of which the last 2 are for the looks. It answers `{ did: { sends, looks, unexplained, refusedTwice }, failed }`, and what the looks failed at begins with `look-`. `unexplained` is how many payouts nobody can explain, the same as on the Payday page. It is logged too, and is no failure of the hour. An hour that stopped sending, for whatever a person should look at, sends nothing a second time either. The looks go on. Only an error with one payout stops nothing but that payout. **Three second tries in a row with no clear answer** end the tries of that hour, and it says `look-silent`.
- **A look asks about `sending` first and then about `sent`**, each in another order every hour, and leaves alone what was sent in the last 2 minutes. Three in a row with no answer end it. An error, an answer that can't be read and 20 seconds of silence are all `down`.
- **One place moves a payout after its money was set aside**, `movePayout()`: the first call's answer, a second try and a look all go through it. It takes one drawn move after another, each with its entry, in one transaction. `movesTo()` is the table of 7.5 and `notFound()` is step 4, and neither reads anything.
- **A look is written down once, with its answer**, and not before it is asked. It moves no money, so one that stopped half way only has to be asked again. A send still has both rows. The answers are `sent`, `paid`, `failed`, `stuck`, `returned`, `none` and `down`, with nothing behind them, so C3 finds `stuck` as it is.
- **Each row of a payout is at least a thousandth of a second later than the one before**, so the last answer is the last also when two servers' clocks differ.
- **A second number for the same key** is a row of its own, `number:<number>`, written once and before the answer. **The number of another payout** is `another:<number>`: nothing moves, the job answers `500`, and no silence settles that payout any more.
- **After a second try was told `refused` or `short`, that is the reason kept when a day of silence settles it.** With no such word the reason is `not-sent`. No bank or wallet is marked then, because the answer was about a second try.
- **A second try isn't sent to a bank or a wallet that was refused since, or that staff asked about**, as `setAside()` doesn't either. Tries stop 23 hours after the first, because a key is only sure to be remembered for 24.
- **A payout the provider first calls failed, and then pays after a new list was made, can still pay someone twice.** The daily looks make that rare, because they find a change within a day. The books show it: the person then owes the second payment back, and it comes out of their next months.
- **The provider's fee is posted once, at the first look that names one.** Another fee later changes nothing, and a fix puts it right.
- **A failure found by a look marks the bank or the wallet at once.** The rule of five in a row is for the first calls only.
- **The daily looks are the last step of `/jobs/money`**, named `payouts`, until its 8th minute. They ask about one that was paid for 30 days, and about one that failed or came back for 75, counted from its end and again from its letter. `LOOK_DAYS` in `money/looks.ts` is the only place that names those days. A payout that never arrived is paid again on the next payday, a month later, and 75 days reach some weeks past that, so one that Coinflow finds then is still heard of. Every one is asked about each day, not once a week: few payouts fail, and those that did are asked about before the paid ones. When nobody answers about one on its last day, it is asked about each day until somebody does. **Someone due whose pay only waits for such an answer** doesn't lose a day by it: the hour asks once more, and with an answer sends their pay as usual. After three in a row with no answer it asks about no more of them that hour. `posted` counts those that moved.
- **A deleted person's bank or wallet goes as soon as nothing can be sent to it any more**, by `dropWays()`: when their payout leaves `sending`, whoever finds the answer, and also while nobody knows what became of it, once its key can't go again. A payout of theirs that is left out at the send, by a Stop or by a newer list asks it too. `dropWays()` does nothing until the account is `deleted`, which it isn't yet when `mayGo()` says yes. So J's `finish()` calls the rule itself, `dropWaysOfLeaver()`, after it has left out what is `ready` and has ended those lists. It keeps only a way that such a payout may still be sent to, and none beside it.
- **A second try waits half an hour after the one before it**, so two jobs at once never both try.
- **The row of a written answer says what the search said then**, as in `never-sent sent` or `came-back stuck <number>`. So `stillWritten()` reads from the rows alone whether it still counts. It ends the first time the search says something else, and doesn't begin again when the search goes back.
- **What `It came back` marks** is the bank or the wallet the payout went to, and that is its reason too.

**What I3 and I6 have to know from H3.**

- **`askAbout()` is `Ask Coinflow again`**, and also what both presses of a written answer do first, outside any transaction. It writes down what the search says, and moves the payout when the table says so. It answers where the payout stands then: `state`, `turn` and `search`.
- **At the first press** I3 calls `askAbout()`, then `writtenProblem()` inside the ask's transaction, and keeps the payout's id, the answer, the number and what `askAbout()` answered with the ask. **At the second** it calls `askAbout()` again, and then `coinflowSaid()` in the transaction of the yes, with what was kept.
- **Both throw or answer a `WrittenProblem`**: `off`, `down`, `state`, `early`, `number`, `old` and `changed`. `changed` is the `409`, and I3 takes the ask back then. An answer about another payout is one like any other: at the second press it is `changed` when it is new, and the letter is then entered against it. When the hour hears `down` between the second look and the yes, the yes says that, and the ask still waits. `old` means the search was asked over two minutes ago: press again. `number` also comes when the payout has a number and the answer names another one that the search never gave for it. After `askAbout()` I3 shows where the payout stands, so someone whose press moved it sees that.
- **`unexplained()` is the list for the Payday page**: `sending` for over a day, `sent` for over 14, and `paid` with `stuck` as its only answer for over 14 days in a row. A payout the search answers about with another payout's number is on it at once, also when it failed or came back.
- **What the provider writes can be entered against `another:X`**, or one payout it never explains would keep its person unpaid, and every cash-out back, for good. For one that failed or came back, `It arrived` moves it by `sent` and `paid`, and `It was never sent` and `It came back` leave it where it is, because its money is back already. It counts as explained until the search says anything but that same `another:X`, for `unsettled()`, for `oddPayouts()` and for every look. While it goes on saying that, `It arrived` can still be entered over an older letter for one that failed or came back, because the search never says so itself then: the newest letter counts. `It came back` says nothing about a bank or wallet that was saved again after the money was back. The number in the letter is asked for whenever we hold one, and X itself never counts, because it is about the other payout. No page shows X.
- **`It arrived` takes one that is `paid` and `stuck` off that list and moves no money.** It takes the same two people, codes, reason and number as `It came back`. It counts only against the `stuck` it was written about. When the search then says anything but `stuck` or `paid`, or `stuck` after that, the payout is back on the list at once, and `It arrived` can be entered again. One it calls `failed` or `returned` moves as the table says.
- **`turn` is 0 for a payout whose money never came back.** `sentAt` is when it last went, `paidAt` and `endedAt` are empty again once it is on its way after all, and so is `reason`.
- **Before a second list in the same month, I3 warns** that refusing the same people again marks their bank or wallet, however many they are, and says how many were refused on the first. It asks `find` about each of those people first, with `askAbout()`: one the provider has after all is then `sent`, and isn't on the new list. The list shows everyone with `pay-no` on top, as someone has to ask Coinflow about them.
- **A cash-out is looked up like any other payout.** `movePayout()` takes its money from `platform:drawn` and brings it back there.

**What Unit I1 adds to sections 1, 2.5 and 8.4.**

- **`freshCode(tx, who, typed)` is the one check of the six numbers.** The door uses it too, so both count on one key and write the same two lines in the Record. It answers `wrong`, `used`, `locked` or nothing. `used` is a right code that somebody signed in or pressed with already. A press says so, because the person has the app in hand and the next numbers will do. The door says `wrong` for it, as before.
- **A press answers `409` with `{ code }` when the numbers didn't count.** The card stays open with empty boxes, and nothing was asked or answered. A yes with no six digits is `400`.
- **The numbers are looked at last before anything is written**: after the seat, and after the ask is known to wait still. So nobody uses up numbers on an ask that someone else has answered. When the yes itself can't be done, the whole transaction is taken back, and the same numbers work again.
- **Whether they are right is known before the press waits for the ledger.** Wrong ones are counted and refused at once, also while a long job has the ledger. Right ones go by when they came in, so they don't run out in the queue. They are still used up inside the ledger's turn, once.
- **Every ask about money says whose money it is**, in the `first` of its payload: the maker of a fix, the studio of a held payout and everyone on that month's statement, everyone who shares the studio of a dispute given back. Nobody says yes to their own while somebody else can, whoever asked. The type of `askAboutMoney()` asks for it, so I2 to I6 can't forget it. It is empty for a month, a payday's list and a cash-out. **One yes on a payday may still cover the person's own payout**, as section 7.3 says.
- **`We tell Theo` in `#moneyq` is left out**, because a tick sends nobody anything today.
- **`askAboutMoney()` takes the ledger's turn first, and refuses an ask about an account.** For someone alone it keeps the ask and its yes in one transaction, with one set of numbers and one `Sure?`. When somebody else can say yes by then, the ask is kept and waits for them. It answers the ask's id, and whether it is done.
- **An ask about money ends with whoever made it.** When they are ended or paused, or their job or tick can't ask for it any more, a yes is refused, says why and takes the ask back, and the list of a payday or a cash-out ends with it. The numbers aren't used up. Somebody else can ask again at once. Someone who only has another job that can ask for it too changes nothing. It is looked at before Coinflow is asked, and again inside the yes and inside the take-back, so an ask whose maker is back by then goes on. A refund and turning payouts back on end with their asker too, since a yes to either lets money leave. They have `withAsker` and not `money`: `money` also means that there is no such ask without a provider and that the ledger is locked first, which can't be for an ask about an account. Every other kind of ask still outlives whoever made it.
- **A kind of ask is about money when its line in `KINDS` has `money`**, and `money.code` says that its yes takes the numbers. I2 to I6 each add their kind there. The payday's kind is `PAYDAY_ASK`, `money_payday`, beside `FIX_ASK`.
- **A lost phone locks the person's row on staff before the code app**, because a press holds them in that order.
- **`/staff/money` is on its own branch**, and follows `#rmoney`. It shows last month, this month and the year so far. `booksOf()` reads the ledger in one statement, and `wentOf()` adds it up. Money in is what people paid. With what came back from disputes, it is the same amount, to the cent, as: what was given back, what was put aside less what was split or given back of it, the makers' part, Ruken's part, tax and fees, other costs, what was given back a second time, and fixes to the books.
- **What people paid is read from `MoneyIn`**, because a payment whose fee was its whole price has no entry. Everything else is read from the journal, but for the card fees and what was given back, which are in `MoneyIn` and `MoneyBack`.
- **Every part is read from its own entries.** None is what is left of the others, so a new kind of entry that nobody added to `booksOf()` makes the parts not add up, and the test fails. An earlier version took the costs as the rest, and could never be wrong.
- **Only a `transfer` whose key begins with `payout:` counts as paid.** I4's holds post as `correction`, as section 9 says, never as `transfer`: held money moves between two accounts of what makers are owed, and is still owed.
- **What makers are owed for a month** is their part, less what goes on to the next month's pool, plus what came from the one before. At zero or less there is no payday.
- **A dispute from an earlier month that nobody has decided** has its own words on every month and on the year, so it never drops out of sight.
- **`Ruken keeps` is after every fee and cost**, a fix for a maker too. The mockup took the provider's fees off alone.
- **A year's `Owed to makers` is what they were paid in it and what they are owed now.** Makers are paid in January for December, so the months of a year don't say it alone. What is on its way to them counts as paid.
- **`Paid on …` shows until that day, and after it only when two people agreed to that payday.**
- **Not built from `#rmoney`:** the two answers of Ruken's AI, the creators' part, and `Save as a file`. I2 adds the list of money rooms, with the first room there is to open.
- **The Money tick says what it opens.** With a provider its card is `#moneyq`. Without one it stays `Say yes to refunds`, which is all it does then.

**What Unit I2 adds to sections 1, 3.4, 3.5 and 8.4.**

- **An ask to make a month final has one shape, and the seed writes the same.** Its kind is `money_final`, its `subjectKind` is `month`, its `subjectId` is the month as `2026-08`, and its why is `It agrees with Coinflow.` Its payload is the whole answer of `checkMonth()` as JSON, with the id of the `MonthCheck` in `id`, and an empty `first`, because a month is nobody's own money. So `gone` and `back` in it name each payout that the check took as gone or back.
- **Both people see the same thing before the second yes**: what the provider holds, what our books say, the money that waits, and each payout nobody can explain, with whose it is, its amount, and whether it counts as gone or back. The page reads that from the ask, never from a newer check.
- **Asking checks once more.** A `MonthCheck` keeps sums and no payout ids, so a page that is opened again can't name them, and the ids are never taken from the browser. `…/final` therefore runs the check again, and the ask keeps that answer. If the new check differs, nothing is asked and the page shows the differences. **When it takes more as known than the person read, they read that first**: a payout that wasn't named to them, or a higher sum of what waits or was guessed. The body says which payouts the page named, in `saw`. The check that this press makes has its own line in the Record.
- **The yes needs the very check that the ask has.** It answers `409` when that isn't the newest one, when it is 24 hours old, and when anything was posted into the month since. While an ask waits, nobody can check that month again, because a new check would leave the ask with an old one. To check again, the ask is taken back or refused first, and the page says so when the ask's check is too old. `compareMonth()` looks for an open ask under the ledger's lock before it writes a check, so a check that began before the ask was kept answers `asked` and writes nothing.
- **The bodies are `{ last }` and `{ check, saw, alone }`, not `{}`.** Each is the id of the check that the person saw, or null when there was none. So two presses at once ask the provider once, and nobody asks on a check they didn't see.
- **Someone alone closes with one press.** `alone` in the body is what their page said. The ask and the yes are one transaction, and the Record has both lines, the second one `done alone`. When someone else can say yes by then, the ask waits for them. Their own ask from before still has its own yes. Nothing asks for the six numbers, because no money leaves.
- **Whoever may see the money sees that a yes is waited for**, also someone who can't give it.
- **A final month names its payouts from the ask that was agreed to**, so nothing about it changes when the page is opened again.
- **The page waits 75 seconds for a yes to a month and 225 for the Close press**, and when no answer came it reads the month again before it says so.
- **A check has a line in the Record**, `month.check`, with whether it agreed and how many things differed. A yes has `month.final`, with the id of its check.
- **`Owed to makers` is the same sum as on `/staff/money`**: their part, less what goes on to the next month's pool, plus what came from the one before.
- **The list of money rooms has only rooms that exist.** Now that is one row, `Close November 2026`. Each later unit adds its own.
- **Not as `#mclose` draws it:** no card from Ruken's AI, a month is named with its year, the card doesn't count the statements before they are written, and Coinflow's tile says what it holds, because that is what the check compares.
- **The file is for whoever does Ruken's books**, so its button says `Save the books as a file`, and no page names an accountant. It is there once a month is final, for everyone who may see the money, and each time one is saved the Record says so (`month.file`).
- **What is in it:** first each payment and each time money was given back, with its price and card fee, and then every line of the journal for that month. The first part is there because no entry has a fee, and a payment that was all fee has no entry. What was paid adds up to `Money in` less `Given back`, and what moved adds up to zero. It has ids and amounts, and no names. What happened and the accounts are written as the books have them, such as `refund` and `coinflow:held`.
- **The Day column is a day in Chicago.** On a payment it is the day it was paid, and on money that went back the day it went back, was lost, or was won again. On a line of the journal it is the day the entry was written, which the daily job does later: a payment of 30 November can have its lines on 1 December, in the file of November. The month a row belongs to is the file's own month.
- **The rows go out as a stream**, 2,000 at a time, so a long month is never all in memory. The line in the Record is written first, with how many rows there are. The rows are read by work in the background, with a database connection of its own, because the request's own one is closed as soon as it answers. When reading stops half way, the answer breaks, and the page says that the file wasn't saved.
- **`Save as a file` of `#rmoney` is left out.** This file has the same month, line by line.

**What Unit I5 adds to sections 1, 8.1 and 8.4: disputes.**

- **An ask to give a dispute back has one shape, and the seed writes the same.** Its kind is `money_give_back`, its `subjectKind` is `dispute`, its `subjectId` is our own id of it, and its why is what the person typed. Its payload is `{ cents, first }`. `first` is who paid and everyone who shares the studio it was paid to in the month the loss would be written in. For a membership it is the studio that brought the member, once that studio has its part.
- **Coinflow is told only after both yeses are kept**, each with its own six numbers. When it stops after that, or Coinflow isn't sure, the daily job tells it again. The room never says that money went back before the bank does.
- **Where the money comes from is said before each yes**: every place with its amount, and the month of the maker's statement. `lossNow()` reads it with the same sums that write a loss, and writes nothing. The ask doesn't keep it, because the month can close before the bank decides. The page and the ask both show it as it is now, and say which month follows. Once it is lost, `lossOf()` reads it back from the loss's own entry.
- **Fighting one takes one person and no numbers**, because no money leaves. The words are at most 500 characters. They go to Coinflow once the dispute is claimed. The line `dispute.fight` is written with the claim, so what was sent is in the record also when Coinflow was too late or isn't sure. It keeps the words with personal details blotted out, and the page reads them back from there. `unsure` leaves the dispute open and asks the person to send it again, since nobody else does. The field says not to write anyone's name.
- **Someone whose own money it is doesn't fight it while somebody else on staff can.** Alone they may, and the line says `done alone`.
- **While an ask to give it back waits, nobody can fight it**, and while an answer to fight may be at Coinflow, nobody can ask to give it back or say yes to it. An ask whose dispute the bank decided stays until it is taken back or refused, and its yes answers `409`.
- **Whose money it is is worked out again with the yes**, by the shares of that moment. Whoever is in the ask's `first` or in that list can't say yes. A fix does the same.
- **`alone` is in the body**, as for a month: it is what their page said, and one press then asks and says yes.
- **A dispute whose payment waits for its fee has no row here**, so the list reads those from Coinflow, for at most 5 seconds. When Coinflow doesn't answer, the page says that there can be more, and never that there are none.
- **The list has what ended in the last 90 days**, and the membership refunds of this month and the last, with who made them. A second refund that waits for this person's yes is a row that opens the Desk, because someone in Money can't open an account.
- **Played time counts whole days in Chicago**, from the day they paid. So the page says `from that day on`, and that today isn't counted yet.
- **Not as `#disputes` draws it:** each dispute has its own page. Ruken AI drafts nothing, and there is no play log to open or attach. `Open the payment` is I7's.

**What Unit I5 adds to sections 1 and 8.4: a fix.**

- **An ask for a fix keeps the fix.** Its kind is `money_fix`. Its payload is `{ makerUserId, cents, about, says, first }` for a maker and `{ cents, first }` for the books, with `settles` when it is about something that doesn't fit. `settles` is that row as it was: what, why, its amount, its number, its payment and how the dispute stood. The yes looks once more whether it still doesn't fit, and answers `409` when it does by then. `says` is what the person typed as the why, with personal details blotted out, and it is what the maker reads. `first` is the maker and everyone who shares their studio in the month the fix is written in.
- **Its subject says what it is about**: `money_odd` with the id the daily job named, or `money_fix` with `books`, or with `fix-` and the maker's id. So one fix waits at a time for each studio, one for the books, and one for each thing that doesn't fit. The maker's own id isn't used, because nobody could then answer about themselves when they are alone.
- **`{ …, look: true }` says what a fix would do and keeps nothing.** It answers every sum, from where to where, the month of the maker's next statement, what they read there, and whether anybody else can say yes. The card with the numbers shows that, and so does the ask, before each yes. The month isn't kept, because it can close before the yes.
- **No provider is told of a fix.** The entry, the maker's line, the yes and the record's line are one transaction.
- **`alone` and `last` are in the body.** `last` is the newest ask for a fix that the page knew of, and an older one is refused. Without it a press whose answer was lost, by someone alone, could be made twice.
- **A month has to be final** to be put right on a maker's statement.
- **What doesn't fit is read when the page opens** by `oddMoney()`, with the rules of the daily job, and nothing is written. It asks Coinflow for its disputes for at most 5 seconds. When Coinflow doesn't answer, the page says that there can be more, and a fix can't settle one that isn't listed.
- **The mockup has no form for a fix**, only the line under a closed month. The way to the form is in the list of money rooms, under a final month, and under a check that found something to put right.

**What Unit I3 adds to sections 1, 7.3 and 8.4: payday.**

- **An ask for a payday has one shape.** Its kind is `money_payday`, its `subjectKind` is `payday`, its `subjectId` is the payday's first day, and its payload is `{ first: [] }`. What it comes to is read from its list by `askId`, so an ask with no subject works too.
- **The yes sends back the list it was shown**: `{ count, cents, hash }`. Another list answers `409`, and no numbers are used up.
- **Every start sends the list the page showed**, alone or not. The list is made again in the same transaction, after the provider was asked. When it is another one by then, nothing is kept, the page shows the new sum, and they look again. So nobody asks for or says yes to a sum they didn't see.
- **Before a second list the provider is asked about everyone whose pay was refused or came back on a list of that payday that stopped.** `askAboutRefused()` does it, outside any transaction, and it comes before `askForPayday()`. One without an answer stops the start, and so does running out of its 45 seconds. **It also asks about every payout of another payday that never arrived**: for 75 days after it ended, and, however old, one with a letter and one whose person was sent nothing since. A bank can be put right a year later, and only then does that money go out again. When nobody answers about one of those, only its own person is left out, and stays out until somebody does. Once the second list is there, the same goes for one that was refused on the first: while nobody answers about it, its person's pay on the second waits. Someone asked about in the last 10 minutes isn't asked about again, so the next press goes on from there.
- **An answer about another payout keeps only that person off the list**, and everyone else's payday starts. While a payout of theirs that failed or came back has such an answer as its last one, of whatever month it is, they count as `in-flight`: nobody knows what became of that money, so a second pay could be a pay twice. Staff read `We're asking Coinflow about their last pay`. Each start asks about them again, after everyone else and only while there is time. Any answer about their own payout puts them back, and so does what two people enter from Coinflow's letter.
- **A no and a take-back end the list with its ask**, in one transaction. A stop does the same the other way round. An older month's list that a new one replaces gets its own `payday.stop` line, by whoever started the new one.
- **Stop takes one person, a why and no numbers**, and works on any list that isn't over. The line keeps how many were left out and how many were on their way.
- **The page has the newest final month's payday**, and `?list=` with a list's id opens any other. Who stopped a list is read from the record, since the list itself only has a why.
- **Payouts in Set up is a switch like the others**: one person turns it off, and two turn it on. While it is off a payday can be started and agreed to, and nothing is sent. So whoever turns it on reads that a list that was agreed to can go out within the hour. Where there is no provider there is no switch, and nobody asks for it.
- **Not as `#payrun` draws it:** what Ruken's AI says of it isn't built. `Look at these first`, `Hold one person`, a person's account and who can't be paid are I7's.
- **A payout nobody can explain has its card in Payday**, above the numbers, on the newest payday whatever list it was on. No mockup draws it. It stays for 14 days after its answer was entered. Someone who was paid is a link to the same card, because money can come back at any time, and `?payout=` with a payout's id opens it.
- **`Ask Coinflow again` takes one person, no why and no numbers.** What Coinflow says is written down, and it can move the payout. When Coinflow doesn't answer, no line goes in the record.
- **The ask for a written answer has one shape.** Its kind is `money_said`, its `subjectKind` is `payout`, its `subjectId` is the payout's id, and its payload is `{ said, number, stands, cents, first }`: `said` is `arrived`, `never-sent` or `came-back`, `stands` is what `askAbout()` said at the ask, and `first` has the person it was paid to.
- **Coinflow is asked right before both presses, outside any transaction.** When it doesn't answer, nothing is entered and the ask stays. When it says something else than at the ask, the ask is taken back in the name of who said yes, with the reason, and no numbers are used up.
- **Both people see what the search said last**, on the card, in the form and on the ask: that it still says `sent` or `paid`, or doesn't find it. For `It was never sent` they also read that we have a number for that payout, when we do, because Coinflow gives one when it takes a payout. Then the number in Coinflow's letter goes with that answer too, and is checked as with the other two. **Our number is on no page**, so nobody can copy it into an answer. Nothing else stops them: the search can be wrong, and Coinflow's letter is what counts.
- **The press sends what the page said of the search**, and one that hears something else writes nothing down. Someone alone asks and says yes with one press, so nobody else would see that it changed.

**What Unit I4 adds to sections 2.4, 8.1 and 8.4: held money.**

- **What is still owed of a month is found in the lines of what a person is owed.** A payout names no month, so it pays the oldest one first. A month that ended below zero is made up by the next pay. A hold takes only what is left of its own month, never another month's money.
- **Holding takes `owed` too**: what the page said is still owed of that month. When it is another amount by now, nothing is held, and the page is read again. So the same press sent twice holds once.
- **A game's holds never add up to more than its share.** Those that were let go don't count. What ticked accounts brought is rounded down, once for all of them together. Each press ticks at most 100 accounts.
- **A hold keeps which accounts were ticked**, in `MoneyHoldAccount`, with its hours and the cents it brought. One that a `held` or `fake` hold of that game and month names already is left out of the next, so nobody's plays are held twice. When every ticked account is held, the press answers `This money is held already.` All of it is read and written under the ledger's lock, so of two people who tick the same account at once only the first holds it. A hold of a whole share names no account.
- **What a hold covers is kept apart from what it took**, in `MoneyHoldCover`. It takes less when some of the money was sent already. What was sent is covered all the same, so the next press doesn't take it from those who weren't paid yet: when a friend with 15 percent has theirs, the maker never loses more than their own 85. What a payout brings back after that can only be held with the whole month.
- **Those ids stay as long as the hold does**, also after it ended and after the account was deleted: a hold is part of the books, and `PlayDay` keeps the same ids. **No page of a maker ever shows them**, nor how many there were. Staff read when each account was made, its hours and what it brought, on the hold and on the ask to end it, and no name or id. The record says how many there were.
- **What each account brought is worked out again** from the same payments and plays, by the same sums that shared the month. When the shares don't come out as they were written down, nobody can tick accounts any more. All of a game's share, or all of the month, can still be held.
- **Whoever would have nothing taken isn't named in the hold**, and nobody there reads that something is held.
- **A maker reads one of three fixed reasons**, and nothing that a person wrote: free words could accuse someone, name a player or say how we look. `MoneyHold.says` keeps its key: `plays`, `studio` or `check`. Whoever holds also writes a note of at most 300 characters. Only staff read it. It is the `why` of the line `hold.make`, with personal details blotted out, and is kept nowhere else. The box asks for no names.
- **Everyone it was taken from reads how it ended.** After `pay` it is owed to them again, and that month says that a part waits until a payday takes it along. After `fake` their Money says for 90 days that it went back to the makers' pool. The month's row and its statement always say it, and that row never reads as paid.
- **Money can't be paid to an account that is gone, and that holds up nobody else.** Paying a hold gives everyone who is still there their own part. The part of someone who deleted their account becomes a hold of its own, for the same plays and with the same note, and `MoneyHoldCover.restOfId` names the first one. It says that it is the part of someone who left, and not whose. It can go to the pool, and asking to pay it answers `409`. That rest covers all the plays the first hold did, so nobody can hold those plays again for the others: after that only the whole month can be held. The owner has to say what else can become of it. When someone leaves between the ask and the yes, the yes answers `409`, because it would move less than both people agreed to. Until then the ask says that it has to be asked again, and has no yes.
- **Staff who share the money read nothing of who is behind it**: no note and no accounts, on the hold and on the ask, and they can't hold it. Someone else at work who may hold or move money does that. Someone truly alone can, and the line of their hold is marked `done alone`. **Whose money a hold is, is the studio's and everyone's on that month's statement**, also of someone who was paid already and so has no part in it. The Record leaves the note out for the same people, on the page and in a saved file. The note itself stays.
- **Fake plays that turn out to be real are put right with a fix.** Money that went to the pool was shared by every maker, so it never comes back out of it. Two people add a fix to the maker's next statement (Unit I5), of the cents the hold took from them, and say why. Ruken pays it. Whoever shares the studio gets their part of that line by the shares of the month it is written in.
- **Known limit: whoever left the shares bears their part of a loss for good.** A fix, and a dispute that is given back, go by the shares of the month they are written in, never by those of the month they are about. So someone who bore a part of the loss and left the shares since gets nothing of it back, and whoever came after them does. The sum is right. Two people can put it right with a fix.
- **Known limit: which month a payout paid isn't kept.** It is worked out from the entries, the oldest month first. So what one month is still owed can be wrong when a payout that came back was paid again and then turns out to have arrived after all, or when one was listed before another came back and sent after. What someone is owed in all is right to the cent, and a hold never takes more than that. Only the month a hold can take it from, and what is said of that month, can be another one.
- **An ask to end a hold is `money_hold_paid` or `money_hold_fake`.** Its `subjectKind` is `hold`, its `subjectId` is the hold's id, and its payload is `{ cents, first }`. `cents` is what the yes will move, and `first` the studio and everyone on that month's statement. The ask says which studio and month it is of, and its lines in the record say whether it was to pay it or to give it to the pool. One hold has one open ask, whichever of the two it is.
- **Asking to end one needs `money_move` as well as answering.** A Checker holds, and then reads that somebody asked and nothing more. The money tick has `money_move` and not `money_hold`: with it someone answers on the Desk, and the room stays shut.
- **`alone` is in the body**, as for a dispute.
- **The page promises no day.** Money that is let go is owed again, and goes on the next payday that person can be paid on: they may be owed less than $25, have no way to be paid, or payday may be paused.
- **Not as `#heldpay` draws it:** `Open the case` comes with I3, asking for another look with F2, and Ruken AI says nothing here. The plays behind a share are a page of their own, `/staff/money-held/plays`, with the same power as the room.
- **That page picks a month, a studio and a game**: the last 12 final months, the 50 biggest shares of one, and all of one studio's by its address. Then it lists the accounts behind the game's share, 100 at a time and at most 1,000, the ones who brought the most first. What a hold comes to is worked out with the sums the press uses.
- **An account there has no name**, only when it was made, its hours and what it brought. The page has no account's id either: a row has a key made from the month, the game and the account with the server's own secret, and holding sends those keys. One that is held already says so and can't be ticked.
- **Whose it is has a press of its own**, `account.whose`. It writes the look down with its why, and in the same transaction reads the name. It answers the name and a link to the account, and nothing else: no phone number, no sign-in places and no extras. The record lists it with the look-ups. It isn't counted as opening someone's details. The account of someone who left has no name, so its row says that it is gone and has no press.
- **Nobody opens the plays of a studio whose money is partly their own** while someone else at work may hold or move money: the page says so, and the press answers `409`. Someone truly alone can, and the line of their look is marked `done alone`.
- **The ask to end a hold links to the plays behind it**, for those who may open them.
- **When the shares don't come out the same any more**, no account can be ticked, and the page says that a whole share can still be held.

**What Unit I7 adds to sections 7.7, 8.1 and 8.4: who can be paid.**

- **Everyone who is owed money is in one of four lists:** `Can't be paid yet`, `Under $25`, `Ready` and `Left Ruken`. The lists come from `peopleOwed()`, as the payday's do, so their counts are the counts on Payday and on Ruken's money. Someone Coinflow refused twice is on the payday's list all the same, so they are under `Ready`. Held money isn't owed, so `Held` is a list by itself with that part of it, and one person can be there and in another list. Those below zero have a tile of their own.
- **Someone whose account is gone is no longer counted under `Can't be paid yet`**, there or on Payday, because nobody can put that right. Their money is still owed.
- **Only the newest wallet can be asked about**, and only when it was saved from 14 days before the 10th on, nobody asked before, no payout to it was refused, and its owner isn't under 18, suspended or leaving. Those are the ones who can say yes on their own page (`asksAbout()`). The press looks again in the ledger's turn. A wallet that was asked about once is never asked about again.
- **And only when this payday goes to it.** For a wallet from the 10th or later the page says that this payday still goes to their bank, or to the wallet before it, and the press answers the same. The other way round, `Look at these first` can name a wallet that nobody can ask about, because its owner saved something newer or is leaving: it says so, and links to holding that person's money.
- **Nobody asks about their own wallet** while someone else at work has `money_move`. Someone truly alone can, and the line is marked `done alone`.
- **Asking is one person's press, `{ ask: true }`, with `money_move`.** An empty body is refused, as at every other press. Its line is `money.confirm`, about the account, with no amount and no wallet. It answers how they stand now, because something else can keep them from being paid too. The person isn't paid until they say yes, so the next list is without them. A list that was asked for or agreed to before that stays as it is, and the send leaves them out, because it looks again at everyone it pays.
- **`Look at these first` is the three queries of 7.7**, shown while a list can be started or waits for its yes. A new account is one made less than 30 days before the month ended. A share that somebody held, or held and let go, was looked at, so it isn't pointed at again. While a list waits for its yes, the wallets and amounts are those of that list. A share that is partly the reader's own is only counted, by the rule of the plays page. Someone who never got a payout isn't "over five times" anything.
- **A payment's page says where all four parts went:** tax, Coinflow's fee, the maker or the pool, and Ruken. While a dispute is open or answered, the maker's, the pool's and Ruken's parts say that they wait on it. **Who paid is named only when the payment has a dispute.** For any other their name is behind `Show the name`, which takes a why, writes `account.whose` with it, and answers the name and a link to the account. That is only for those with `look_up`, so `read_only` has no such press. Opening a payment writes no line, like the other money rooms. A dispute links to it.
- **Not as `#canpay` draws it:** no reminders by text, no `Ask Help`, no year-end tax forms and nobody who looks after the list. Search is there from 13 people on.
- **Not as `#pay1` draws it:** the number is our own id, beside Coinflow's. There is no card, no staff notes and no link to the game. The account page has no link to a payment, because what someone bought is behind a why there.

**What Unit E2 has to know from E1.**

- **`sent` has to be true.** When a phone's number may have changed hands, the code goes to the person's email, and waits for help when there is none. Today `sure()` answers `sent` for all three. E2 makes it say which, so the screen never says `The 6 numbers we texted` about an email, or about nothing at all. The answer goes only to someone who is signed in, and forgot-password goes on saying the same for everyone.
- **The email says what the code is for.** It reads `Your code to choose a new password is …` now, and the same code also says it's you before a change to how you're paid. E2 changes the line so it is true for both.
- **A wallet's own checksum catches most typing slips.** An address with both small and capital letters carries one in its letters (EIP-55), so E2 checks it on the server, before anything is saved, and a wrong one answers `address`. One written all in small letters or all in capitals has none and is taken, so it is still shown again in full. The check needs Keccak-256, which is not the SHA3-256 that Node and Workers have. E2 writes that small hash itself, with no new dependency, and tests it on the published values of both. The addresses in `ways.pg.ts` are made up and don't pass, so they change with it. The two in `scripts/seed-money.ts` are written all in small letters, so there is no checksum in them, and E2's form would take them.

**What Unit I6 adds to sections 1, 7 and 8.4: Ruken's cash-out.**

- **`rukenReady()` is the sum, and `rukenBooks()` reads all of it in one statement.** Each maker's account counts by itself and never below zero, so one who owes Ruken makes nobody else's money look free. A studio that lost money in an open month hides behind the others in that month's one account, so what it lost is put back into that account before the account counts.
- **What others owe Ruken comes off Ruken's own part**: a maker below zero, also on a closed account, where the debt can stay for good, and a studio's loss in an open month. Ruken has put that money in already. Without this, what an open month earned could hide the debt, and that month can still lose it again.
- **What is ready always leaves enough for Coinflow's fees**: the largest fee it ever took for one payout, once for this cash-out, once for each person who is owed, on a list or not, and once for each payout that was sent and has no fee in the books yet. Before the first fee that is `FIRST_FEE_CENTS` in `cash-out.ts`, a guess of one dollar. The page shows it as a line of the sum.
- **The sum is worked out four times**: at the ask and before the yes with what Coinflow says it holds, inside the yes, and when the money is set aside. What Coinflow holds is also asked right before the send. With no answer nothing is sent that hour.
- **Before the ask and before the yes, Coinflow is asked about each cash-out that failed or came back in the last 75 days, about each with a letter, about each with no cash-out sent since, and about every payout with an odd answer, however old.** A cash-out it has after all is out of what is ready then, and an old odd answer can explain itself. The hour asks about all of them too, right before it sends one. Without an answer about one, or without the time to ask about each, the cash-out waits for the next hour. A maker's own payout that nobody answers about holds up no cash-out, but what its maker would owe if it went after all comes off Ruken's part. While they are still owed that much, that is nothing: its money counts as theirs. Once they were paid again it is what they were paid twice, less what they have earned since. So but for Coinflow's fee, no answer that comes later makes less ready than there was without it.
- **An answer about another payout stops every cash-out**, for whichever payout it came, to a send or to a search, until a later search explains it or two people enter what Coinflow wrote about it. `oddPayouts()` names them, and the page links to each and says to write to Coinflow. The place and the sum are looked at first, so one that couldn't go anyway ends and doesn't wait for that.
- **A cash-out goes last in the hour**, after everyone's pay, so it never holds that up. Whatever ends the hour early leaves the cash-out for the next one. When it only has to wait, second tries of makers' pay go on: `cash-out-silent` when Coinflow can't say in time what it holds, and `look-cash-out-odd` when its search answers about another payout. An answer to its send counts for everyone: `odd` can mean that Coinflow mixes up keys, and `short` that it holds too little for the next one too, so either stops second tries for that hour. A refusal of one counts toward no row of refusals.
- **When less is ready at the yes, or the owner chose another place, the yes says so and the ask is taken back.** When that comes out only at the send, the payout is `left_out` and the page says why. Between the two the page says that it won't go, and never that it goes out next.
- **One person can stop it until it is sent**, with a reason and no numbers: whoever may ask or say yes. Turning payouts off is still the brake for everything at once. Once it is sent nobody can call it back.
- **Another one can be asked for as soon as Coinflow has the one before**, on the page as on the server. While nobody knows whether it went, there is no other.
- **Coinflow's fee for it is a cost of the month it is sent in.** The page has no estimate of it, because nobody knows the fee before it is sent, but it says that enough stays for it.
- **Ruken's bank is the one that Coinflow has for Ruken itself**, under the name `ruken`, and no form of ours asks for it. A wallet is typed, and has to pass its own checksum. The two stand beside each other, and a cash-out names one of them. A new one of a kind ends only a cash-out that waits to go to the old one of that kind.
- **A new place takes the owner's numbers once and a second person's yes.** That person reads the whole address, and so does the owner who asked. Everyone else who may see the money gets its last four. It is in the ask until that is answered and in `RukenWay`, and nowhere else: an answered ask keeps the last four, and no other page, no line of the Record, no log and no error has it.
- **What is kept back is changed by the owner alone, with one press.** It can only change how much of Ruken's own money is ready. With nothing saved, nothing is kept back.
- **Where the money goes and what is kept back are on the Cash out page**, and not in the Owner room as `#rcash` says.
- **A cash-out nobody can explain is on the Cash out page** with the same two presses as one on Payday, and takes the same two people. Its ask says it is Ruken's.
- **Both of the owner's presses have `money_move` at their address and ask for the owner inside**, because every address about money has a power that begins with `money_`.

**What Unit E2 adds.**

- **A bank is asked "Is it you?" before Coinflow's form, and a wallet after it was shown again.** `#addpay` draws the bank's fields on our page and the password on Save. The fields are Coinflow's, in a frame, so there is no Save of ours to ask on, and nobody should give a bank to a form that then can't be saved. `openBank()` needs the proof for the same reason.
- **A form that is done comes back to `/studio/money/pay/done`** in its frame. The page around it reads the frame's address, which it can only do for a page of ours, and then asks the server. The frame can't take the page around it away. A frame that shows nothing for 20 seconds counts as down.
- **A frame that shows the browser's own error page looks like one that loaded.** It says `load` as a good one does, and our page may not read it. So the person sees the browser's error, and `Close the form` takes them back. The real adapter should use whatever message Coinflow's form sends once it is ready, if it sends one.
- **`No banks in your country yet` isn't built.** Only Coinflow knows which countries it pays to, and the fake has none. It is part of the real Coinflow adapter: an answer of its own to a form that can't take their bank, with words of its own that point to a wallet.
- **Nobody under 18 is sent to a form that asks who they are.** `openBank()` and `openTax()` answer `young`, also for someone who never said when they were born, and the pages say `We can't pay people under 18 yet.` where a day would be. A wallet asks nobody who they are, so it can be saved. This holds until the owner and Coinflow say how they are paid (decision 18).
- **These pages go back to Money**: `HOME` in `src/features/studio/money/ask.ts` is `/studio/money`, and the link says `Back to Money`, as a statement's does. Done and Save go there too.
- **The server alone knows that `…/pay/done` and `…/pay/test-form` are pages inside a page** (`src/features/shell/machine-routes.ts`). `consent-routes.ts` is in the feed's first load.
- **`saveWallet()` with no proof is the check of an address.** It answers `address` for a slip and `expired` for one that can be right, and saves nothing. So the server's checksum is the only one, and the browser has no copy.
- **`refused` and `older` name the bank** (`way`, `kind`, `last4`), because `useAgain()` needs to be told which.
- **`Open the form` for the ID check opens the bank's form on How you're paid.** That page never calls `finishBank()`, only `look()`, so what the form says of a bank there changes nothing.
- **A code says which way it went**: `sent` with the end of the number, `emailed`, or `unsent` when it waits for help. Forgot-password still says one thing to everyone.
- **The saved page says the Studio inbox has it too** (Unit K1). `add.told` (`We told you in your Studio inbox too.`) is shown once a way is saved, while the inbox has its row. A bank or wallet saved over 90 days ago and saved again is no change, so it isn't said then.
- **`Your next pay` is F1's `nextPay()`**: the amount, the day and the way together. When it is null the page names no day, also when nothing is owed, payday is paused or a statement is late, so the two pages never promise different days. A payday counts as already set only when it is the day `nextPay()` names. So nothing is set for someone who isn't on its list, and for nobody while no day is sure.
- **The pages about how someone is paid go back to the Studio when Money doesn't open for them.** The delete card can send them there, and a link of their own.
- **The two Privacy lines are written and gated** by `moneyOn()`. The owner has not read them, and no date moves.
- **The tax form's page asks one thing: where they pay tax.** `#s-tax` draws a name, a tax number and an address on our page. They are typed in the tax company's form, so our button is `Open the form` and a done form shows no rows of them. It is a branch of its own, `t3/slice10-e2-tax`.
- **The place is kept when the form is opened**, before it is sent. So a done form says `Where you said you pay tax`, which is true also when a change was left half way.
- **Closing the form says so too.** Ruken isn't told whether a form was sent, left half way or closed. So a first form says `The form isn't done yet` with what to do, and a change of a done one says `If you didn't send the new form, the old one stays.` After `Change`, `Keep it as it is` goes back.
- **No page says the day the tax form was done.** `#s-tax` draws `Done on 3 November.` Ruken keeps only `taxAt`, which moves with every answer, and the payday list needs it to: an older answer must not write over a newer one (H1). The day needs a column of its own, and so does the same day on the Money page (F1).
- **A form that came back and isn't done** says so in words that fit both reasons, because the port can't tell a form that is being read from one that was left.

**What Unit F1 adds to sections 1, 4 and 12.**

- **While nobody can be paid and neither shares nor Bring a fan are open, `/studio/money` is `404` to everyone and the Studio's home shows no row**, with no query. That is production today. From the day `SHARES_SINCE` names, Money opens there for whoever 4.1 lets in, also a maker nobody shares with yet, because the button to ask is only there. It is then in its `off` state: `No money yet`, the asks and who gets a share, with no way to add a bank. Statements and the pay addresses stay `404` until someone can be paid.
- **`moneyPage()` in `store/statements.ts` is all that the page is given**, and it answers null for someone Money doesn't open for. Besides those of 4.1, it opens for someone who shares a studio's money no more but has a statement that names them: what they earned stays theirs to read. Such a person sees no open month and no shares. It also opens for someone whose share ended, while a month they shared isn't final: they see those months, and no shares.
- **While nobody can be paid, Money reads the shares, and who was brought once Bring a fan is open, and nothing else.** A statement or a balance that is in the database then is V1's. Its hash isn't one of ours, and what it says isn't about anyone's pay.
- **`nextPay()` is someone's next pay and its day**, or null when no day can be promised. E2 writes `Your next pay` from it. Money, a statement and payday read the same facts, by `payeesOf()` and `peopleOwed()` in `store/payday.ts`. So someone who is leaving reads what payday pays them, without what open months take from it. Someone Coinflow refused twice reads that, and no day.
- **What others are told of someone is worked out on the server**: `no-way`, `waits` or nothing, and nothing at all while they are owed nothing, or are only asked and have no part yet. The page's data has nobody's id, and a sharer who came later in the year gets no sum for the year.
- **An open month shows only to those who share that month**, and every month that isn't final has a tile, not only this one. `This month so far` is the studio's extras and fans together, before it is shared out.
- **A day is promised only when it can be kept.** `Coming from` needs a `ready` pay and a payday that isn't paused, and no statement may be late, also one of an earlier month: no later month can go final before that one. Once a month has its payday list, whoever isn't on it is promised the next payday. The same goes for `You're paid from` when a bank came too late: with no sure day the card says `Your money waits`. Someone under 18 is given no payday at all, and their page has a line of its own without one, and no word about a pause. **Every day is a "from"**, because people at Ruken press the buttons. **Once a payday is over and someone's pay didn't go**, Money and the statement say `Payday is late. Your money is safe, and we'll tell you when it's sent.` No day is named while that payday can still go out. When it was stopped the next payday is named beside it.
- **`Waiting` always has its reason on the page**: a card, the pause, or the month whose statement is late, also when that month made them nothing. The last pay is `Paid on`, while nothing newer is owed. One that left and isn't there after its payday is `On its way`, and one nobody knows about has no day.
- **A part that is held never reads as paid.** That month then says `part of your share waits`, on its row and in the statement, also after it was let go, until a later pay takes it along. One that went back to the pool has a line of its own in both (Unit I4).
- **A month reads as paid only by the payout that had its money**: the first one listed after the month was final. A later pay says nothing of it while that one is on its way. When that one comes back, the month is owed again, also when a later month was paid meanwhile, and only a pay listed since then pays it. The same goes for what a hold let go: a list that was made, or sent, while it was held went without it.
- **An ask someone has answered doesn't stand first any more.** It goes under everything else, with what they said: `You said yes` or `You said no`.
- **Nothing is said of the pay of someone who left**, and someone who shares a studio's money no more reads nothing about the others' pay of today.
- **`Ruken keeps` has the percent that game's sales had**, from their own rows, and not every rate the month knew.
- **What the mockup's Money has and isn't here**: the makers' pool of Slice 10a. Bring a fan is G's, on its card. The buttons to ask for shares and the link to the public page are D3's, on its card.
- **Statements that shared something out to someone are found inside their JSON, with no index.** That reads each studio's rows, which is fast enough for the first years: a statement is one row for a studio and month. Once `/studio/money` is slow, a table of the people of each statement, or a GIN index on `document`, is the fix.
- **Nothing here offers a bank unless the page is given E2's address** (`pay` on `MoneyPage`). `src/routes/studio/money/+page.svelte` gives it only while someone can be paid. `How you're paid` also shows for someone who saved a bank or a wallet and is owed nothing yet, and has the row `Tax form done` once it is.
- **`paused` reads the `payouts` switch** that I3 will write, as H2 does.
- **`/studio` and all under it ask for consent by one rule** in `consent-routes.ts`, which every page loads. So later units only add their addresses to its test.
- **A statement and its file are on a branch of their own**, on top of the first. The file is here and not in F3, because F1's journey saves it. `statementPage()` answers null for an address that never was and for someone else's statement, and both are `404`.
- **A statement says a day only as Money does.** `Paid on` is the day the reader's own part arrived, from the first pay after that month, and `Coming from` needs a next pay that nothing is in the way of. The reader's own way stands under their name, and `your share waits` while something is in the way. Of the others it has only the two words, and never that they were paid.
- **A line is opened for what it means.** A game's name is on its lines only when the statement has more than one game. `Ask` comes with F2, and `data-statement="late"` with it.
- **The file has the page's lines, its total and each person's part.** Its amounts are plain numbers, so a spreadsheet can add them up. It uses the same cells as the staff record's file (`src/lib/csv.ts`). A stranger who asks for it gets `401`, because a sign-in page would be saved as the file. The page says `Saving` and not that it was saved, because only the browser knows that. A file whose statement didn't load is `503`, and what the database said about it is told to nobody.


**What Unit L adds to sections 9 and 10.**

- **The seed is one transaction, written once.** The first payment is the mark that it is all in, because nothing can delete that row. **A preview whose books began without it gets none of it**, with a `::warning::` in the job, because nothing may go into a month from before its first. The rest of the seed goes on. So the preview has to be seeded before `/jobs/money` first runs there.
- **The app's own code makes the books**: it posts, closes, fixes, shares and makes final, one month after the other, each with the date it would have had. Five things are written as rows: the month's check, because a later refund on the preview would make a real one differ; the held part and the payday, whose code doesn't exist yet; the dispute, because `store/disputes.ts` needs Svelte; and the ways to be paid. A test runs the real check on the seeded months, and holds the dispute's rows and entries to what `postDisputes()` writes.
- **Plain Node loads it**, as the preview runs it, and a test starts it that way. So nothing it imports may reach a Svelte file, and no class it loads has a field in its constructor's parameters. `daysMissing()` moved from `store/play-days.ts` to `store/months.ts` for that. J keeps `stopSelling()` out of `store/` for the same reason.
- **There is a person for each of 14 states**, and they stay so: `off` is the port and no row, and `pay-no` takes two lists that refused someone, where the seed has one payday. Six can sign in, at `(312) 555-0136` to `0141`, as Lantern (60 and 40 with Wilhelmina), Wilhelmina, Kite, Harbor (ten people), Acorn (owes) and Pebble (nothing yet). A way saved after the 10th, someone under 18 and a dispute to answer are dated 2099.
- **What the seed writes for code that comes later is what that code writes**, because the shared preview keeps the first version for good. Whoever finds that it has to be another way changes it here too, before a preview has been seeded.
  - `listHash` of a payday is the SHA-256 of the month and then a line `["<user id>",<cents>,"<way id>"]` for each payout, those lines sorted as text, all joined by line breaks. H2's `sumUp()` makes the same.
  - `payout:<id>:start` is of the kind `transfer`, in the open month, as H2 posts it.
  - `hold:<id>` is of the kind `correction`, and so are `hold:<id>:paid` and `hold:<id>:fake`. I4 uses that kind.
  - The `payload` of a `money_fix` ask is what `addFix()` takes: `makerUserId`, `cents`, `about` and `says` for a maker, and `cents` alone for the books. I5 keeps the same. It has a subject only when it settles something that doesn't fit.
  - The payday's ask is of the kind `money_payday`, about the `payday` of its day, as `2026-09-15`, and its payload is an empty `first`, because a payday is nobody's own money. I3 writes the same.
  - **The ask to give the dispute back** is open: the Money person asked on October 21, and nobody has said yes. It has the shape that I5 writes, with its one line in the record.
  - **The ask to make a month final** is of the kind `money_final`. Its subject's kind is `month` and the subject's id is the month, as `2026-08`. Its `payload` is all that `checkMonth()` answered, with the `id` of the `MonthCheck`. I2 writes the same. The seed has one for August and one for September, asked by the Money person and agreed by the Owner.
  - **Each of these asks has its two lines in the staff record**, in the room `money`: `ask.make` with the reason, by who asked, and then what was done, by who agreed. That is `month.final` with the check's id in its `detail`, as I2 writes it, `payday.approve` for the payday and `money.fix` for the fix. The payload of a final month's ask also has `first`, empty, as every ask about money says whose it is. I3 and I5 use those two names, or change them here before a preview is seeded.
- **Someone who has a membership already keeps it**, because a tester can join as one of the seed's people before the money is put in.
- **The six players who paid have a membership that ended**: one when the money went back, and the others with the last days they paid for, in November. So nobody in the seed is a member with no payment.
- **A month going final asks the database the same number of things for 5 studios as for 500**, and a test counts them.

**What Unit J adds to sections 8, 9 and 12.**

- `leavers(on)` in `store/leaving.ts` gives the purge its two functions, `mayGo` and `closeMoney`. The job and `scripts/seed-preview.ts` pass them, because accounts is below money.
- **`stopSelling()` is in `accounts/repository.ts`, not in `store`.** The purge's own transaction uses it too, and the preview seed loads `leaving.ts` with Node alone, which can't load the store's or the games' files.
- **The first yes is for good.** `mayGo` answers yes at once for someone no money names, and who saved no way to be paid, while money is off. For everyone else it runs `startPurge()`, takes the ledger, ends the open asks, takes their extras out of the store, and only then asks whether they have to wait. On a yes it closes their money in that same transaction: listed payouts are left out, and their ways, check, tax state and questions are deleted. All of that is before a file goes. So a sale that lands afterwards, a payout that failed and turns out to have been sent, or a file that fails and is deleted the next day can't turn the yes into a no and leave half an account. `closeMoney()` still asks again at the end, and says yes again because there is no way left to pay them.
- **Either answer closes the way back**, so a sign-in that began inside the 14 days can't bring back someone whose money is closed or whose last day is written down.
- **A payout that is `sending` or `sent` waits for everyone**, also for someone who can't be paid, because it can still come back. It counts only while its way is there. Only the purge deletes a way, so a way that is gone means the yes was given. It too ends at 80 days.
- A wallet the person never said is theirs and a tax form that isn't done count as can't be paid. An ID check that still runs doesn't.
- **A suspension that ends, or an 18th birthday, before the last payday inside the 80 days waits too.** One that is still in the way as that payday begins is "can't be paid", so nobody waits, or is promised pay, for a payday that never comes.
- **A studio's month needs its maker until it is final.** Ruken holds the games of a maker who is gone, and those drop out of the pool. So `mayGo` also says no while a month up to their last day isn't final and, in that month, their studio was shared or a member who paid played its games. This holds for someone who can't be paid, and for someone who gave all of it to others. It keeps nobody for a studio they only have a part in, and nobody while money is off, when no month goes final. It also covers the month before their last one, when that isn't final yet. Everyone else goes as before.
- **If day 80 comes first, the purge goes all the same.** That needs a month that is final more than five weeks late. Its games are Ruken's by then, so the sharers get nothing for play in that month, and no part of a fan the maker brought: each member's part goes to the other games they played (3.3). Sales already in the books still name the maker, so the sharers keep their part of those. A sale that isn't in the books yet is Ruken's (8.2).
- Only the first ask asks this, and a yes is kept when the purge comes back for a file that failed. One gap is left: someone who waited for other money, got their yes, and had a file fail can be held again if play up to their last day is added up late. The 80 days still end it.
- **While money is off no `MoneyLeaving` row is written.** Someone a `MoneyIn` or `Payout` row names still waits, and the 80 days count from the day they asked.
- Open asks end twice: in `mayGo`, and again in `closeMoney()`. The maker of an ask may have no part in it, so asks are found by both, locked in id order, and read again.
- A payout that was only listed gets the `reason` `gone`.
- `hasMoney()` is E1's, which counts more than J did: a share in someone else's studio is enough, also before anyone paid that studio. So its people lose the texted code from the day they share. J counted such a share only once the studio had a `MoneyIn` row.
- **The delete card** asks `lastPayOf()`. It also speaks to someone whose money is from last month and not final yet, so its line is `You earned money we haven't paid yet.` Who can be paid reads until when they can change their mind, in place of the day the account goes away, because the pay may come later. They also read that it can take up to 80 more days, and that the account goes after that even if we couldn't pay them. Someone with no way, an undone tax form, an unconfirmed wallet or an ID check they never began reads what to do first, with a button to it. Someone whose check still runs reads that we pay them if it passes. Held money, a debt, an account on hold and a check that failed get `leaving.cant`: that there is money we haven't paid, and no promise. The paused page's own delete card says the same. **When a month that isn't final has already lost money, the card names no sum**, because payday pays less once the 14 days are over, and all of it on a payday inside them. When the loss takes all that is owed, it is `leaving.cant` too. **Someone who is promised no pay and whose account may still stay past that day** also reads `Deleting your account can take up to 80 more days.`: their studio's month needs them, a payout is still on its way, or money of theirs is looked at or still comes in. Someone who is owed nothing and is only kept for the people who share gets the day, the line about those people, and this one. Someone who is owed nothing and whose last payout is on its way gets the day and this one.
- **Once they have asked**, Settings says the same lines in its banner in place of today's, with no button, because only an account they keep can do anything first.
- **Who shares a studio is read in one place**, D1's `splitsOf()`, by leaving too. It knows the last day of everyone who left, so the part of a sharer who is gone keeps nobody waiting, and counts for the maker it went to. `leaves` tells it the last day of someone whose own isn't written down yet, for the delete card and for the first ask.

**What Unit D2 adds to sections 5 and 10.**

- **One page for everyone in an ask.** Whoever asked opens the same address and sees what `#shares.asked` draws: `Waiting for everyone`, with each answer, `Ask again` after a no, and `Take it back` at any time. `data-ask` is `yes` for them while the ask is open. D3's page of all shares can link here and needs no waiting card of its own.
- **Someone who is signed out gets `404` too while there is no such ask.** With one, they are sent to sign in and come back. So the address tells them only whether an ask with that id exists. The command answers them `401` either way, before it looks.
- **The command needs a viewer, and that is how it refuses a closed or held account**: `locals.viewer` is null for both.
- **An ask that was taken back is gone for the others.** So the page says `This ask is over. It changed nothing.` to them only when they had it open and press. Opened again, it is `404`. Whoever asked reads the same line. `#sharesyes.gone` draws `Mia took this ask back`, and `#shares` has `Ask taken back. Old shares stay.` Neither fits, because an ask also ends when someone in it closes their account (what J must do), and then their share can change.
- **A yes that waited for a take-back** gets `404` and not `over`: by then the ask isn't theirs to see.
- **The answer to a press brings the ask as it is after it**, so the page never loads again. An ask that ended in that moment is `404` to the press, and the page says that it is over in place of the site's error page.
- **`Ask again` sends what the asker saw everyone say.** It wipes every answer, so when one has changed since then it does nothing and answers `changed`. The page says first that everyone else has to answer again.
- **An ask whose shares newer ones replaced says so**: `Newer shares took the place of these.` That holds from the month the newer ones start in. Until then the older ones count, and their line stays.
- **Someone whose account went on hold gets `403`**, here and from the commands for how they are paid, and the page takes them to `/held`. They aren't signed out, so nothing tells them that they are.
- **Two people with one name have their Ruken address after it**, `Sam · @sam`, everywhere a studio's shares are shown. `called()` in `store/shares.ts` does it, for Money and statements too, through `namesOf()`.
- **The studio and the person who asked have one name here**, the name on the maker's page. The mockup has Mia and Pixel Fern. `shareAskFor()` never gives a person's own name when they have a page.
- **The page goes back to Money**, or to the Studio for someone Money may not open for: an ask that is over for them, or shares they are no longer in. The mockup goes back to the Studio inbox, where the row is (Unit K1).
- **It doesn't wait for payouts**, and says `Nobody pays yet: Ruken is free in the public beta.` until someone can be paid. It needs no gate of its own: while D3's is shut nobody can have been asked.

**What Unit D3 adds to sections 4 and 5.**

- **One gate, shut in production by default**: `SHARES_SINCE` in `src/features/money/shares.ts` (section 5).
- **`/studio/money/shares` is only the form.** It starts from the shares of next month, or from the open ask when there is one. The waiting card is D2's page of that ask.
- **A maker can change an ask, after a no or at any time.** `POST /api/money/shares` takes `instead`, the ask they change, and `agreed`, the ask that the newest agreed shares came from, both as the page knew them. That ask is taken back and the new one made in one transaction, and only when nothing is wrong with the new one. When the open ask or the agreed shares aren't the ones the page knew of, the answer is `open` with its id, and nothing changes.
- **`studioShares()` gives each person once**, with what they have now and from next month on. Addresses are only in `shareForm()`, which is the maker's alone.
- **The maker is told when an ask ended without them.** Nothing kept says whether they took it back or someone in it closed their account, and keeping that would name a fact no Privacy line names. So one line fits both. It stands on `Who gets a share` for 30 days, or until they ask again: `Your last ask is over. It changed nothing. An ask ends when you take it back, or when someone in it can't be asked any more.`
- **A no holds for 7 days for someone who doesn't share yet.** The same maker can't ask that person again until the 8th day after it in Chicago, by `Ask again` or by a new ask, with these percents or others. Someone who shares already can be asked again from the next day, or a studio's shares would stand still for a week over one percent. The answer is `wait`, with who said no and the day, and the maker reads `Leo said no. You can ask again on January 20.` and nothing more of why. It is worked out from the answers, with no new column.
- **Someone who doesn't answer is asked once a day**, whether they share already or not. After a take-back the same maker can ask them again from the next day in Chicago. The answer is `today`, and the maker reads `You already asked Leo today. You can ask again tomorrow.` A change to an ask that is still open is no second ask: that person has one ask to answer, before and after.
- **One maker can ask 5 different people a day who don't share yet** (`FRESH_A_DAY`), over all of that day's asks, taken back or not. So one ask can't name more than 5 new people. The answer is `fresh`.
- **So an ask that is taken back keeps its parts while those three rules need them, and no longer.** A no goes on the 8th day after it, and everyone else's part on the day after the ask. While an ask is open, a no in it stays, however long that is. No reader shows them to anyone, not even to the asker. The hourly job deletes them (`forgetAsks()`). What is kept in the end is still only who said yes. **The Privacy line has to say this before `SHARES_SINCE` is set.** It says `who said yes`, and nothing of a no, which is kept as long as its ask is open and until the 8th day after it, or of who was asked. The owner reads the line with that in it, and their yes covers it (section 15).
- **A block ends the open ask** between the maker and the person, whoever of the two blocked, unless they share that studio's money already. Then both still need a way to change it. A block between two people who are only asked by the same maker ends nothing. `endBlockedAsks()` runs after the block is saved, and a yes or an `Ask again` looks once more. When it fails, that is logged and the block stands. Money leaves such an ask out. A maker can't ask someone they blocked. The maker reads the same line as after a take-back, so it tells nobody of a block.
- **Someone under 18 can be asked only by a friend** (both follow each other) **or by someone they share a studio's money with.** Everyone else gets `person`. Someone whose age isn't known counts as under 18.
- **`Ask again` keeps to the rules of a new ask** for those who don't share yet: their page is up, they are not on hold, and under 18 they are a friend or share money with the maker. If one of these isn't so any more, the ask ends as a block ends it.
- **Someone in the 14 days before their account goes** can't be asked: a new person is `person`, and one who shares already is `leaving`. An open ask with them says that it can't finish, and takes no yes until they stay.
- **The row and the ask show the asker's Ruken address**, because two studios can have one name.
- **Who can see a share is said as it is.** Only the maker's friends can while the maker is under 18, and the line begins with `For now`, because a birthday changes that. There is no page without a game out and the maker's own page up. Someone under 18 reads that they show there as `A team member`. **That holds after their birthday too, until they say yes to their name**: it shows only after a yes they gave at 18 or over to shares that were agreed.
- **The form keeps someone who said no to losing their share**, with the share they have.
- **Money's page gets no maker's user id.** `sharesOnMoney()` names a studio by its `handle`. It gives the ids apart, in `whose`, for the server alone. While an ask is open, `people` also has those it would add. `under` then has a place for each of them, and it is empty: they have no part yet, so nothing is said of their pay.
- **The split page asks the profile's own rules first**, through `openPageOf()` in `profiles`, and then for the shares. A wrong address, a page that is down, a block, a maker under 18 whose friend the reader isn't, and a studio with no game out all get the same `404`. Someone who closed their account is `A team member` there like anyone without an open page, so it doesn't say that they left.
- **The split page leaves two drawn sentences out**: the creator pool's 10%, which isn't built, and the one about bringing someone, which comes with Unit G. It says `Every studio with a game out and its own page up has one`, that half of every membership goes into the pool after tax and payment fees, and that nobody pays yet.
- **The split page asks search engines to leave it out** (`x-robots-tag: noindex`), because it names people beside their shares. For a maker under 18 it says that for now only their friends can see it.
- **On Money**, `ShareAsks` stands first with the asks that wait for the reader, and once more at the end with those they answered. `SharesCard` is there once for each studio, with who waits for what through `under`. `moneyPage()` calls `sharesOnMoney()` itself, so the names and those lines come from one read.
- **An account that closes takes its own answer out of every open ask it is in** (J), and the ask ends. In an ask of its own, every answer goes. The others' answers in someone else's ask stay as after a take-back, because a no and who was asked today still count, and `forgetAsks()` deletes them in time.

**What Unit G adds to section 5.3.**

- **A gate of its own, shut in production by default**: `FANS_SINCE` in `src/features/money/fans.ts` (section 5).
- **The maker is kept only when the join counts for them**: someone's first membership ever, and not the maker's own. Someone who came over from V1 has a membership and no start, so a membership of any kind means they were a member already. The rows were first meant to hold every arrival, with the rules applied later. The line says `so we can pay them`, and a second join pays nobody.
- **`arrivalPath` is `/join`, with no address in it.** The row can't be changed, and a maker's Ruken address would stay in it after they leave.
- **The page names the maker only when joining from there would count.** For an address nobody has, a maker with no game out, whose page is down or who is banned or suspended now, a block between the two, the maker's own visit, and someone who was a member before, it is the plain join page at the same address. It doesn't say which of these it is. The name is the one that stands with the maker's games for anyone, so a maker under 18 has a link too.
- **`/join/pixelfern` goes to `/join/@pixelfern`** with `308`, and keeps where the person was going.
- **The two sentences on the join page come from the server**, so `/join` loads none of the money pages' words. The first stands above the plans, and the one about the money under the buttons. The mockup has neither, so the owner reads both.
- **Only the beta's join carries the maker.** `checkout()`, the path for real payments, isn't called by any page yet. Whoever opens it hands it the maker as `joinBeta()` gets it, and asks `bringing()` first.
- **None of V1's starts counts for a maker** (decided 2026-12-24; for the owner, question 3 of section 15). V1 kept who brought someone too, but its money isn't in these books, and our words say `Fans who join now`. The rule is the start's `provider`: V1's are all `stripe`, and nothing writes that any more (`OF_NOW` in `store/months.ts`). It holds for the page, the month's own sums and the wait for a last pay. In production it leaves the same starts as "from `FANS_SINCE` on", because a join keeps no maker while the gate is shut. It is still someone's first start, so a member of V1 who joins again brings nobody.
- **A maker's old link stops with their old address**, and counts for whoever takes that address next. While makers have links, both places where a maker changes it say so: `/make/page/address` and Settings. Nothing keeps old addresses.
- **What Ruken tells PostHog has no address in it.** PostHog adds the page's address to each event, and the visit's first one, which can be a maker's link. `shell/analytics.ts` sends a short list of properties and nothing else, and doesn't ask for feature flags, because that question carries the first address too.
- **What the maker sees** is `fansOf()`: how many, the money of each month whose statement was made, to the cent what those statements say of fans, also when a refund or a lost dispute took a part back or a dispute that was won returned it, the first day on which the 12 months of a fan end, and how many ended. The first payment starts them, by Chicago days, as in the month's own sums. It holds nobody's id or name. With one fan, the maker may guess who it is, as the approved line allows: `They see how many people joined, never who.`
- **On Money**, `FansCard` stands under the maker's own studio, between how they're paid and the statements, also while there is no money yet. The page reads `fansOf()` only while `fansOpen(root)`, and until then it has no word about fans. From that day on Money and its row on the Studio's home are there, also before shares open. Someone who only shares a studio's money has no card, and nothing of its fans is sent to them.
- **For the join with C.** `bringerOf()` reads the same rows. Its rules, the first start and never their own, stay: they also hold for rows from before.
- **Differences from the mockup**: the address has an `@`, as every maker's address on Ruken; `Share` is `Share your link`, and opens the library's own card, without `Save the picture`; months have their year; `Fans who join now count from their first payment.` stands there while nobody can be paid; more than one month is a list, `Month by month`; without a working link the page says when there is one; the last line also says `You see how many joined, never who.`

### What the provider's public pages say

Read on 2026-12-22, with no account and nothing about Ruken sent. They shape the ports. Everything here is confirmed with Coinflow before real money (section 15).

| Fact | Page | What it shapes |
|---|---|---|
| A payout can come from the same Coinflow Balance that receives checkout money. It is hosted by Coinflow, on Solana, funded by USDC or a wire, with no wallet for us to run | `docs.coinflow.cash/guides/payouts/source-of-funds-for-payouts/coinflow-wallet`; `…/understand-your-flow-of-funds/merchant-payout/configuring-your-settlement-settings` | "USDC in the middle" needs no wallet, key or crypto code of ours (section 6.1) |
| A payout call carries our own person id, an idempotency key, an amount and either a bank token or a wallet address. **Coinflow does not check a wallet address: "if it is wrong… the funds are gone"** | API reference, `POST /merchant/withdraws/payout/delegated` | Ruken must keep a wallet address itself, and must show it twice |
| A key used twice is **refused with `409`**, not answered again. **The same `409` can also mean `Withdraw Already Pending`**, another payout to that person. Not enough money answers `402`; `503` means try again at once | `…/beyond-payouts/payout-api-error-codes` | A lost answer is looked up, never guessed (section 7.4). `seen` is an answer of its own, and the adapter gives it only when it can tell the two apart |
| Payouts can be searched, and each row carries our key and its status | API reference, `GET /merchant/withdraws` | `find(key)` in the port |
| **`Withdraw Success` means "submitted to the bank"**, not that it arrived, and no status says it did. The API has only `pending`, `completed`, `failed` and `in_review`. A payout that comes back shows it in other fields: `returnStatus` from `pending_return` to `return_completed`, `returnedAt`, `awaitingProviderReturnAt` | `…/webhooks/withdraw-webhooks`; API reference (`WithdrawStatus`, `WithdrawFailedReturnStatus`, `WithdrawalResponse`) | The adapter puts the two together (section 6.2). `paid` means handed over. A payout can come back, or be called `failed`, before or after that, and counts as back only once the money is |
| Messages can arrive more than once, and are tried for about 18 hours | `…/webhooks/withdraw-webhooks`, `…/configuring-webhooks` | This slice asks instead of listening; a message will only be a reason to ask |
| The payee pays the payout fee unless the contract says the merchant does. The rates are in the contract | `…/payout-scenarios/understanding-payout-fees` | The fee is a number the port returns, never one we write down |
| Every person passes an ID check before the first payout: the last four of a US SSN, or a photo ID. No age limit is stated on the pages read | `…/kyc-verification/what-is-kyc` | No ID check of our own (`owner-rules.md`, 2026-12-11 19:23 UTC: "maker payout ID check only if Coinflow doesn't do its own") |
| The bank form is a hosted page in a frame; its session lasts 30 minutes | `…/implementation-methods/bank-authentication-ui` | `bankForm()` returns an address |
| One page lists Canada; the list of countries does not | `…/beyond-payouts/understanding-payout-speeds` against `…/payout-methods/available-countries` | A question for Coinflow |
| A refund comes out of the balance and costs an extra fee. A dispute has an answer-by date, and can be answered or accepted. **A lost one can be turned round later**: its row has no word for won or lost, only `responded`, `accepted`, `decidedAt`, `decidedLostAt` and `reversed` | `…/refunds/about-refunds`; API reference, `/merchant/chargebacks` | Lost fees are a cost of Ruken's; `answer()` in the port; a dispute can move from lost to won and back (section 8.1). **Accepting one can't be undone**, so both people are checked before it is asked |
| The balance page gives one number. Some fees can be billed later on an invoice, and part of a payment can be held in reserve | API reference, `GET /merchant/withdraws/payout/balance`; `…/payout-scenarios/understanding-payout-fees`; `…/webhooks/checkout-webhooks` | `held()` has a third number, `owedCents`; what fills each is a question for Coinflow |
| No page read mentions a W-9, a W-8 or a 1099 | — | A tax form is its own port, with nobody behind it yet |

US rules moved after the mockup was drawn: the $600 line on the staff screen is out of date. The IRS says the threshold for some payments is $2,000 and may change each year from 2027, that royalties keep $10 (`irs.gov/instructions/i1099mec`), and that 1099-K is $20,000 and 200 payments (`irs.gov/newsroom`, the 1099-K questions). Which form a game maker gets is for the tax-form company to say in writing, so no number is built in.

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
| `/studio/money` | Money: this month so far, the last statements, who shares, how you're paid | F1; rows added by D3, E2, G |
| `/studio/money/statements/[statement=id]`, and `…/file` | One month's statement; the same as a CSV file | F1 |
| `/studio/money/shares/[ask=id]`; `/studio/money/shares` | One ask, with Yes and No; who shares it, and asking for new shares | D2; D3 |
| `/studio/money/pay`, `/studio/money/pay/add`, `/studio/money/tax` | How you're paid; add a bank or a wallet; the tax form. `404` while the provider is `off` | E2 |
| `/studio/money/pay/test-form` | The fakes' bank and tax form. `404` in production | E2 |
| `/studio/money/pay/done` | What a form comes back to, inside its frame. `404` while the provider is `off` | E2 |
| `/studio/money/fans` | Bring a fan | G |
| `/join/[handle=at]` | The join page, from one maker's link. `/join/pixelfern` with no @ answers `308` to it | G |
| `/[handle=at]/money` | The public split page | D3 |
| `/staff/money` | Ruken's money, and the list of money rooms | I1 |
| `/staff/money/payments/[payment=id]` | One payment | I7 |
| `/staff/money/close` | Close a month | I2 |
| `/staff/money/disputes`, `/staff/money/disputes/[dispute=id]`, `/staff/money/fix` | Disputes; a fix line | I5 |
| `/staff/money-held`, `/staff/money-held/plays` | Held money; the plays behind one game's share of one month. A room of its own, because a Checker opens it and not `/staff/money` (section 8.4) | I4 |
| `/staff/money/payday` | Payday | I3 |
| `/staff/money/people` | Who can and can't be paid | I7 |
| `/staff/money/cash-out` | Ruken's cash-out | I6 |
| `/staff/money/questions` | Questions about a statement line | F2 |

| Command | Body | Unit |
|---|---|---|
| `PUT /api/money/shares/[ask=id]`; `POST /api/money/shares` | `{ answer: "yes" \| "no" \| "again" \| "take_back" }`; `{ people: [{ handle, percent }], instead, agreed }` | D2; D3 |
| `POST /api/money/sure` | `{ password }`, or `{ text: true }`, or `{ code }`; answers a ten-minute proof | E2 |
| `POST /api/money/pay/bank`; `PUT /api/money/pay/bank` | `{ proof }`, answers the form's address and an hour-long proof; `{ proof }` with that one, when the form is done | E2 |
| `PUT /api/money/pay/wallet`; `PUT /api/money/pay/confirm` | `{ address, proof }`; `{ way, proof }` | E2 |
| `PUT /api/money/pay/again` | `{ way, proof, tryAgain }`, for one they saved before | E2 |
| `POST /api/money/tax` | `{ where: "us" \| "other", proof }`, answers the form's address | E2 |
| `POST /api/money/questions` | `{ statement, line, says }` | F2 |
| `POST /api/membership/checkout` (on `main`) | gains `from?`, a maker's address | G |
| `POST /api/staff/money/months/[month=month]/check`, `…/final` | `{ last }`, the check the person saw or null; `{ check, saw, alone }`, which makes a `StaffAsk` | I2 |
| `POST /api/staff/money/months/[month=month]/file` | `{ save: true }`, answers the books of a final month as a CSV file | I2 |
| `POST /api/staff/money/payday`; `PUT /api/staff/money/payday/[run=id]` | `{ code, alone, list }`, where `list` is `{ count, cents, hash }` as the page showed it; `{ stop: true, why }` | I3 |
| `PUT /api/staff/money/payouts/[payout=id]` | `{ look: true }`, or `{ coinflowSays: "arrived" \| "not_sent" \| "came_back", reference, why, code, alone, search }`, which makes a `StaffAsk` (section 7.4). `reference` is `null` for a `not_sent` that we have no number of, and `search` is what the page said of Coinflow's search | I3 |
| `POST /api/staff/money/people/[id=id]/confirm` | `{ ask }`: ask them to confirm a new wallet, on every row of it (`markWay()`); answers `{ why }` | I7 |
| `POST /api/staff/money/payments/[payment=id]` | `{ why }`; answers `{ name, href }` of who paid | I7 |
| `POST /api/staff/money/holds`; `PUT …/holds/[hold=id]` | `{ studio, month, game?, people?, reason, note, owed }`, with the keys of the ticked rows as `people`; `{ end: "pay" \| "fake", why, code, alone }` | I4 |
| `PUT /api/staff/money/disputes/[dispute=id]` | `{ fight }`, or `{ giveBack: true, why, code, alone }`, which makes a `StaffAsk` | I5 |
| `POST /api/staff/money/plays` | `{ studio, month, game, account, why }`; answers `{ name, href }` | I4 |
| `POST /api/staff/money/fixes` | `{ against: "maker" \| "books", studio?, about?, cents, why, odd? }` with `look: true` or `{ code, alone, last }`; `odd` is the id of a row that doesn't fit, which the yes settles | I5 |
| `PUT /api/staff/money/reserve`, `/way`; `POST /api/staff/money/cash-out`; `PUT /api/staff/money/cash-out/[run=id]` | `{ costsCents, backCents }`; `{ kind, address?, code, alone }`; `{ cents, way, code, alone }`; `{ stop: true, why }` | I6 |
| `PUT /api/staff/money/questions/[question=id]` | `{ answer }` | F2 |

A second yes is always Slice 8's `PUT /api/staff/asks/[id=id]`, which gains the money kinds and an optional `code`. `month.ts` is one new matcher (`2027-03`). Every other `[…=id]` uses `src/params/id.ts`.

**A unit that has no screen ships no address.** D1, E1, H1 and the server half of every other unit export functions and tests only. The commands above ship with the screen that calls them.

**While `payoutsOf(root)` is `off`, `/studio/money/pay…`, `/studio/money/tax` and `/api/money/{sure,pay,tax}` answer `404`.** A wallet needs no provider to save, and `POST /api/money/sure` could send a real text, so a hidden button is not enough. Production is `off` until Gate 3.

**While `takingsOf(root)` or `payoutsOf(root)` is `off`, every staff address about money answers `404`, page and command, and the room list doesn't name the two rooms.** Otherwise a `books` fix would post an entry in production, a check would keep a `MonthCheck`, and `/way` would store Ruken's wallet. One function, `moneyOn(root)`, says which it is. No route asks it: a power that begins with `money_` is closed while it says no (`access()` in `rooms/shell.ts`), and an ask about money can't be answered then. A test holds every `/staff/money…` and `/api/staff/money…` route to such a power. An earlier version of this line showed the pages with their numbers and no press.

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
| `membership:later` | − | What is left, after tax and fees, of a payment for longer than 31 days, until its last day has passed (section 2.6) |
| `platform:revenue:extras`, `platform:revenue:premium` | − | Ruken's part of each |
| `maker:<userId>:payable` | − | What one person is owed. Plus means they owe it back from later months |
| `held:<holdId>` | − | Money held while someone looks (section 7.7) |
| `payouts:sending` | − | Money on its way to someone, not yet taken by the provider |

### 2.2 How one payment is split

`src/features/money/rules.ts` is a dated list. A row says from which month it counts, and holds: makers' part of an extra (70%), pool's part of a membership (50%), fan's part (50%) and months (12), the most play counted (3 hours a day for each game) and the least paid ($25). **A new rate is a new row that starts in a later month**; a test refuses a change to a row whose month has begun. A payment uses the row of the Chicago month it was paid in, and keeps that row's number.

| Step | An extra | A membership |
|---|---|---|
| 1. Take off | tax, then the payment fee | tax, then the payment fee |
| 2. Makers | 70% of what is left, to the nearest cent; half a cent goes to the maker | 50% of what is left, rounded down, into the pool |
| 3. Ruken | the rest | the rest, so an odd cent is Ruken's |

The four parts always add up to the price paid. If fees are more than the price, makers get nothing and Ruken takes the loss.

**Why fees first.** The owner said both "tax and payment fees off the top, then 70% to the maker" (2026-12-05 16:46 UTC) and "Ruken keeps 30% of each extras sale" (2026-12-11 19:33 UTC), and the drawn statement takes 30% of the full price. The first is what every price in the Studio already promises, what the maker agreement and the landing page say, and the only one where a 99¢ extra doesn't cost Ruken money. With a full 70% of 99¢ and the fee behind the price list, Ruken would lose 3¢ a sale. Decision 1.

**For memberships the ground is thinner.** The newest owner line says "50% of each membership goes into the makers' pool", `#rmoney` takes every fee from Ruken's part, and the maker agreement says "Half of every membership goes into a pool" with no word about fees. Only the landing page says fees come off first. Decision 2.

What each reading gives, with the fake's fee:

| One payment | Fees first (built) | The newest line as it reads |
|---|---|---|
| $9.99 membership: the pool / Ruken | $4.70 / $4.70 | $4.99 / $4.41 |
| $4.99 extra: the maker / Ruken | $3.19 / $1.36 | $3.49 / $1.06 |
| 99¢ extra: the maker / Ruken | $0.46 / $0.20 | $0.69 / −$0.03 |
| 1,000 members for a month: the pool | $4,700 | $4,990 |

**The owner must choose before the first real month** (section 15). Either answer is one function in `sums.ts`.

**Against the price list.** With the fee behind that list (2.9% + 30¢), nine of the twelve prices give the listed number, $4.99 gives one cent more, and $29.99 and $39.99 give one cent less. `You get about` allows for that.

### 2.3 Everything that moves the ledger

`Dr` is a plus line, `Cr` a minus line. Every key is unique in the database, so nothing is posted twice.

| What happens | Entry | Key |
|---|---|---|
| An extra is sold | Dr `coinflow:held` price − fee; Cr `tax:owed`, `studios:<month>`, `platform:revenue:extras` | `extra:<purchase id>` |
| A membership is paid | Dr `coinflow:held` price − fee; Cr `tax:owed`, `pool:premium:<month>`, `platform:revenue:premium` | `membership:<charge id>` |
| A membership is paid for longer than a month | Dr `coinflow:held` price − fee; Cr `tax:owed`, `membership:later` | `membership:<charge id>` |
| Its last day has passed, it was not given back, and no dispute on it is open | Dr `membership:later`; Cr `pool:premium:<month>`, `platform:revenue:premium` | `later:<charge id>` |
| A membership payment is refunded | Dr `tax:owed`, `pool:premium:<this month>`, `platform:revenue:premium`, and `platform:costs` for the lost fee; Cr `coinflow:held` the full price. If a fan's part of it was already on a final statement, that much comes from `studios:<this month>` instead of the pool, as a line for the maker who brought them. One still in `membership:later` comes from there, and no pool moves (2.6). One whose dispute was already lost costs Ruken alone (2.5) | `refund:<refund id>` |
| A dispute opens | Dr `bank:disputed`; Cr `coinflow:held` | `dispute:<id>:opened` |
| Ruken wins, the first time it is decided | the opposite | `dispute:<id>:won` |
| Ruken loses, or gives the money back | Dr the maker's part from `studios:<this month>` (or the pool), Ruken's part, `tax:owed`, and `platform:costs` for the lost fee; Cr `bank:disputed`, or `coinflow:held` if it had been won, as nothing is in `bank:disputed` then. A payment still in `membership:later` is taken from there, and no pool moves | `dispute:<id>:lost:<turn>` |
| A lost dispute is reversed | Dr `coinflow:held` the full price; Cr each place that loss was taken from, in the open month, with a `StudioLine` giving the maker's part back. What came from `membership:later` goes back there. If the payment was refunded in between, all of it is Ruken's, and there is no line | `dispute:<id>:reversed:<turn>` |
| The provider's own fee for a dispute, or for giving money back | Dr `platform:costs`; Cr `coinflow:held` | `dispute:<id>:fee`, `refund:<id>:fee` |
| The pool is shared | Dr `pool:premium:<month>`; Cr `studios:<month>` | `pool:<month>` |
| Nobody played, or the pool is below zero | what is left moves to the next month's pool | `carry:<month>` |
| A studio's month is shared out | Dr `studios:<month>`; Cr each person's `maker:<id>:payable` | `release:<month>:<studio>` |
| Money is held | Dr each person's payable; Cr `held:<hold>` | `hold:<id>`, of the kind `correction` |
| It is let go | the opposite | `hold:<id>:paid`, of the kind `correction` |
| It was fake play | Dr `held:<hold>`; Cr `pool:premium:<open month>` | `hold:<id>:fake`, of the kind `correction` |
| A payout starts | Dr payable; Cr `payouts:sending`, for what is sent and not what was listed (7.4) | `payout:<id>:start` |
| The provider takes it | Dr `payouts:sending`; Cr `coinflow:held` | `payout:<id>:sent` |
| The provider refuses it | Dr `payouts:sending`; Cr payable | `payout:<id>:refused` |
| The provider had it, it failed, and the money is back; or the bank sent it back | Dr `coinflow:held`; Cr payable | `payout:<id>:failed:<turn>`, `payout:<id>:returned:<turn>` |
| One we wrote down as failed or returned is on its way out, or went, after all | Dr payable; Cr `coinflow:held` | `payout:<id>:arrived:<turn>` |
| The provider's payout fee | Dr `platform:costs`; Cr `coinflow:held` | `payout:<id>:cost` |
| Ruken cashes out | as a payout, with `platform:drawn` in place of the payable | the same keys |
| A fix, for a maker | `studios:<open month>` against `platform:costs`, either way | `fix:<ask id>` |
| A fix, for the books | `coinflow:held` against `platform:costs`, either way | `fix:<ask id>` |

### 2.4 One month, worked to the cent

Ten members pay $9.99. The first came from Pixel Fern's link. Two people buy a $4.99 extra in Moss Runner. The fee is the fake's. Moss Runner and Bog Bash are Pixel Fern's; Hop Lab is another maker's. The hours each member played:

| Member | Moss Runner | Bog Bash | Hop Lab | Their part, after the fan's |
|---|---|---|---|---|
| 1, the fan | 6 | 2 | | 235 |
| 2 | 20 | 10 | | 470 |
| 3 | 12 | | 4 | 470 |
| 4 | 12 | | | 470 |
| 5 | | 18 | | 470 |
| 6, 7, 8 and 9 | | | 2, 3, 5 and 9 | 470 each |
| 10 | | | | 470, with no hours behind it |
| **All** | **50** | **30** | **23** | **4,465** |

| | Cents |
|---|---|
| Memberships: 10 × 999, less 10 × 59 in fees | 9,400: pool 4,700, Ruken 4,700 |
| The fan's part: half of that fan's 470 | 235 to Pixel Fern; 4,465 left for the games |
| Members 1 to 9, each to the games they played | Moss Runner 1,312.08; Bog Bash 685.42; Hop Lab 1,997.50 |
| Member 10's 470, by everyone's hours, 50 / 30 / 23 of 103 | 228.16; 136.89; 104.95 |
| Each game, rounded once at the end | 1,540 / 822 / 2,103, which add up to 4,465 |
| Extras: 2 × 499, less 2 × 44 in fees | 910: makers 638, Ruken 272 |
| **Pixel Fern's statement** | extras sold 998, fees −88, Ruken's 30% −272, pool 2,362, fan 235: **3,235** |
| Shared 85 / 15 | 2,750 / 485 |
| Hop Lab's statement | 2,103 |
| **The provider holds** | 10,310 = owed to makers 5,338 + Ruken 4,972 |

**Hop Lab has the fewest hours and earns the most**, because five members played it and four of them played nothing else. By hours over all games it would have had 997.

On payday one person is paid: 2,750. The 485 and Hop Lab's 2,103 are under $25 and wait.

Next month that fan's payment is refunded: 999 goes out, from the new month's pool 235, from Pixel Fern 235, from Ruken 470, and 59 of lost fee is Ruken's cost. If a card company takes one $4.99 back instead: 499 is 319 from Pixel Fern, 136 from Ruken, and 44 of lost fee.

Unit B3 holds this month as a test, with these numbers written out.

### 2.5 Rules for posting

- **One lock.** Every transaction that posts takes `lockLedger()`, a Postgres advisory lock, before any other lock but the purge's first.
- **One order everywhere:** `DeletionRequest` (only the purge), `User` (the end of the purge, `FOR NO KEY UPDATE`; an answer to an ask, 12's D2), the ledger, `StaffAsk`, `StaffCodeApp`, `PayRun`, `Payout`. `mayGo` holds the request and no `User` row. The end of the purge takes the ledger right after its `User` lock, before it changes anything else, because it rewrites `email` and `phoneNumber`, and a change to a unique column stops every insert that names the person. The asks route takes the ledger before the ask's row for a money kind.
- **Nothing that holds a `User` row `FOR UPDATE` takes the ledger, and nothing that holds the ledger locks a `User` row.** Buying, joining and refunding hold that row, and post nothing. Ending a membership after a lost dispute needs it, so that is a second transaction, after the ledger's has committed (section 8.1).
- **No call to a provider while a lock is held.**
- **Same key, same lines.** The entry keeps a hash of its lines. A second post with the same key and lines answers "done already". With other lines it throws, posts nothing, and the Money room shows it.
- **A fact goes in its own month while that month is open, and in the earliest open one after that.** A payment made in March and found on 9 April, after March closed, counts in April, with March's rates. *The open month* below means that earliest one.
- **A payment waits until its fee is known.** It isn't guessed. After 14 days the month's check calls it a difference (3.4), so it can't wait unseen. A refund or a dispute waits for its payment.
- **One payment is given back once by makers.** `MoneyBack` has one row for each time a payment turns: an odd turn gives it back (a refund, or a lost dispute), an even one is a lost dispute reversed. *Given back* below means the newest row is not a `reversed`.
- **A dispute can turn as often as the card companies like.** `MoneyDispute` has a `turn`, which goes up with each move that changes who bears the money, so each loss and each reversal has a key of its own. When the payment was already refunded, a lost dispute costs Ruken and not the maker, and neither it nor its reversal writes a `MoneyBack` row: the payment stays given back. A refund after a lost dispute costs Ruken alone and writes no `MoneyBack` row, and a later reversal then pays back only Ruken.
- **Someone who left pays back no more than they are still owed** (proposed, for the owner: decision 49). When a refund or a lost dispute takes money from a maker past their last day, it comes out of what they are still owed: their payable, their part of money that is held, and what their studio made in months that aren't final. Ruken bears what is above that, and all of it once the account is gone. Without this, someone could sell to friends, leave, and have every sale disputed. One function answers it for both, `takenFrom()`.
- **It won't start on books it didn't begin.** If the live tables hold a V1 month from before the first payment, or an entry while no payment was ever posted, the job posts nothing and says so, until the owner has said what those rows are (section 15).
- **Anything that doesn't fit is left alone and shown**: a refund whose amount isn't its payment's, a payment nobody knows, a sale with no game. The room lists it with its id. A `fix` with two people puts it right, and its yes settles the row, so the daily job stops failing for it.

### 2.6 A payment for longer than a month

Slice 9 sells only months, and the join page draws Quarterly and Yearly as "Later". A member can take back "the payment for the days they are in now" (Slice 9, section 7.3), so a yearly payment could be refunded whole in its twelfth month, after eleven months of it had been paid out.

**So it waits whole.** A payment whose period is longer than 31 Chicago days goes to `membership:later` when it is paid. Days are counted, not hours, because a clock change adds one. 5 March to 5 April touches 32 dates. The count is the Chicago date it ends less the date it starts, so that is 31. A payment that lasts no more than 31 times 24 hours is never longer, even when the clocks going forward carry its end past midnight into a 32nd day. Its last day is the date it ends. The day after its last day, the daily job splits it as any other, by the rates of the month it was paid in, into the pool of the open month. It waits longer while a dispute on it is open. Neither makers nor Ruken can be paid from it before then, and a refund before then touches no pool.

**Its hours wait with it.** Days covered by such a payment count for nothing in the month they are played. When the payment reaches the pool, the makers' half goes to the games that member played over all the days it paid for, by their own hours in each. So a year's money is shared once, by that year's hours. If it is given back, those hours never count. They are never part of everyone's hours (3.3) either, so nobody can steer other members' money for eleven months and then take their own back.

One year, worked: a member pays on 5 March 2027 for the year that ends on 5 March 2028, and plays Hop Lab 90 hours and Moss Runner 10 hours in it. On 6 March 2028 the payment is split, and in March 2028's pool nine tenths of the makers' half goes to Hop Lab and one tenth to Moss Runner, whatever that member plays in March. Had they taken it back in February 2028, no maker would have been paid from it and no maker would owe anything. A game whose maker left before that March is left out, and its hours with it.

What it costs makers is time, not money. The other way, an equal part each month and a refund only of the months not begun, pays makers sooner and needs a different refund rule from the owner. Decision 47.

## 3. The month

### 3.1 The calendar

| When, Chicago time | What | By |
|---|---|---|
| Every day, 09:17 UTC | New payments, refunds and disputes are posted; a payment for longer than a month whose last day has passed is split; yesterday's play is added up | the daily job |
| From the 8th | Last month closes. Later payments and play go to the open month | the daily job |
| From the 8th | The month is checked against the provider | a person at Ruken |
| From the 10th | Statements go final | one person asks, a second says yes |
| As the 10th begins | Ways to be paid are fixed for this payday | nobody |
| After final | The payday list is made, and a second person says yes | two people |
| **The 15th**, or the next working day when that is a weekend or a US bank holiday | Payouts go out | the hourly job |

If the 10th comes and a month isn't final, the Money page says so (proposed words: `November's statement is late. Your money is safe, and we'll tell you when it's final.`). No one is paid from a month that isn't final. Months close and go final in order, and a month closes only when every one of its days has been added up. Until the 10th it also waits for a payment the job couldn't ask about.

### 3.2 Adding up play

Each finished Chicago day is added up once into `PlayDay`, one row for each member and game. Carried from V1:

- Only `member` plays, by someone with no staff role. A free game played free, a maker's own play, a playtest and staff play count for nothing.
- **A moment counts once for each member**, whatever tabs and games they have open. It goes to the part that begins first, then to the earlier beat, and then to the lower game id, so nobody has more hours in a day than the day has. V1 did this only for two tabs of one game, and counted two games open at once in full. At most 3 hours a day for each game.
- A day is 23 or 25 hours long when the clocks change, and a play that crosses midnight is cut there.
- It starts on the day of the first membership charge. Beta play counts for no money, as there is none.

### 3.3 Sharing the pool

**Each paying member's part goes to the games that member played, by their own hours.** It is V1's way and the only rule: "V1s way" (owner, 2026-12-22 19:26 UTC). One pure function, `sharePool()`, does it for one month:

1. **The pool** is what `pool:premium:<month>` holds, with anything carried in. At zero or below, all of it carries to the next month and nobody gets a share.
2. **Fans first.** For each membership payment that reached that month's pool and was not given back, whose member a maker brought who is still here, and paid less than 12 months after that member's first payment: half of its pool part, rounded down, goes to that maker, whatever the fan played. If the pool holds less than the fans' total, the fans' part is cut in proportion, by the same largest-remainder rule, and a tie goes to the lower payment id.
3. **Which hours count.** A day's play counts when a paid period of at most 31 days covers that day and its payment was not given back, by a `MoneyBack` row of this month or an earlier one. Someone on a free membership adds no hours, so accounts made for nothing can't move the pool. The hours of a longer payment wait for it (section 2.6).
4. **Which games count.** Not those of a maker who left before this month, which Ruken holds, and not a leaving maker's after their last day (section 8.3). Not a game Ruken itself publishes, either: "Ruken games stay out the share" (owner, 2026-12-22). The member's part then goes to the other games they played, and none of it to Ruken.
5. **What is left of each payment's part follows its own member's hours**, over the games they played in the month whose pool it reached. Several payments by one person in one month follow the same hours, so together they are one payment of the sum, and giving one back takes out only that one.
6. **Money with no hours behind it goes by everyone's hours**: all that count this month, over all games. That is the part of a member who paid and played nothing that counts; what carried in, when it is above zero; and what came back to the pool without a payment of this month behind it, which is fake-play money and an earlier payment's reversed dispute. An earlier payment counts here only if it was given back when the month began and isn't when the month ends: lost and won back inside one month, it moves nothing. V1 did the same: a member who played nothing follows everyone else's play, and carried money is shared "only by play". It never feeds a fan's part. A carry below zero makes the pool smaller for every game in proportion, as money given back does (step 7), and as V1 had it.
7. **One rounding.** Each game's sum is kept in billionths of a cent, as V1 kept it. What the pool holds after the fans is then shared in proportion to those sums, each rounded down; the cents left over go one each to the largest remainders, and a tie goes to the lower game id. The shares add up to the pool exactly. Money given back from earlier months has made the pool smaller, so every share is smaller in proportion.
8. **Nobody played**: all that is left after the fans carries over.

**Where this isn't V1's code to the letter.** A fan's part is exactly half of its payment's, to the cent, because a refund takes exactly that back (2.3); V1 let other people's refunds shrink it. And the last paid days of a member who didn't pay again count towards everyone's hours; V1 dropped them.

**What follows from it.** Someone who pays on the 30th and first plays on the 2nd paid in a month they didn't play, so that part goes by everyone's hours, as in V1. Only step 6 lets one account move other members' money; decision 3 has the numbers.

**The live words still hold.** The maker agreement's "shared by how long members play each game", the landing page's "shared by how long people play" and "Half to makers, by play time", and the Privacy page's "Members' play time decides how their money is shared between makers" are all true of this rule: hours decide, each member's for their own money. None needs a change for it. The agreement could say it more plainly when the owner next opens it (section 15).

`PoolRun` and `PoolShare` keep the inputs: the pool, what carried, and one row for each game that counted, with its hours, its sum and its cents, also when that is 0. The same inputs always give the same shares.

### 3.4 Checking a month

`POST …/check` first posts anything new, as the daily job does. Then it asks the provider for the month's payments, refunds and disputes, and for what it holds now. If money moved meanwhile, it does both once more, and after a second time it says that money moved. Then it compares:

- **By id**, for everything that happened in that month whichever month it was posted in: on one list and not the other, or with another amount. A payment or a refund waiting for its fee is named, and is not a difference for its first 14 days.
- **By sum**: what the provider has ready and coming, less what it will still bill Ruken for, against `coinflow:held`. They must be equal, but for four things, which the page names:
  1. **A payout `sending` for over a day either left whole or didn't leave.** So the provider's may be lower only by whole payouts like that, each with a fee of at most the most a payout has cost so far. Until one has cost anything that is 0, so the first that left with a fee is a difference until it is explained. The provider states no highest fee we could use (6.1).
  2. **A payout we count as gone, whose last answer is `stuck`, is either back whole or isn't.** So the provider's may be higher only by whole payouts like that, each with its own fee or without it.
  3. **A refund still waiting for its fee has left the provider and not our books.** So the provider's may be lower by exactly the price of each such refund, for its first 14 days, and by what giving it back cost only once the provider has said it.
  4. After those, it may be higher by no more than the price of the payments still waiting for their fee.

  **Any other gap is a difference**: with a payout of $1,862 still `sending`, a shortage of $500 stops the month. So does a payment or a refund that has waited over 14 days for its fee. A payout `sending` for under a day stops the check too, because the next look will most likely settle it. An older one doesn't, so one payout nobody can explain never stops everyone's month.

The answer is a `MonthCheck` row, kept for good, with the cents of the payouts it took as gone, of those it took as back, and of what was waiting. It `agrees` when there is no difference, and `differences` is then exactly `[]`, because the database refuses anything else. So what only waits is never in it: the price of the waiting payments is `waitingCents`, and that of the waiting refunds, with any cost the provider said, is a column of its own, `waitingBackCents`. The room shows our number, the provider's, and each difference. It can be asked again at any time.

### 3.5 Making it final

The first person presses `Close November?`, the drawn name for making it final; a second says yes. The yes does everything in one transaction, or nothing:

1. Lock the ledger. Refuse unless the month is `closed`, every earlier month is final, today is the 10th or later, and the newest check is under 24 hours old, agrees, and no entry has gone into this month since.
2. Write the fan lines, share the pool, and post both.
3. For each studio with any line this month, write its statement, and post its share-out to the people who share it.
4. Check that `studios:<month>` and `pool:premium:<month>` are both zero, and that the statements add up to what was shared out. If not, undo everything and say so.
5. Move the month to `final`, last, because the database then refuses any more entries in it. The record line is the ask's own, in the same transaction.

A second press finds the month final and answers the same thing. A crash leaves the month `closed`, and the yes can be pressed again.

### 3.6 A statement

One `Statement` row for each studio and month, with the whole thing as JSON: lines, total, who shares it and the rates used. It holds ids, not names; the page looks the names up. The database refuses to change it, and its hash is checked when it is read.

| Line | From | Key |
|---|---|---|
| `Extras sold · 64 sales` | the full prices | `sales:<game>` |
| `Tax and payment fees` * | as posted | `fees:<game>` |
| `Ruken keeps 30%` | as posted | `ruken:<game>` |
| `Makers' pool · from members who played 1,240 hours` * | the game's share | `pool:<game>` |
| `Bring a fan · 4 fans` | the fans' parts | `fans` |
| `A fan got their money back` * | a refund or a lost dispute that took a fan's part back | `fan-back:<id>` |
| `Taken back by a card company` * | a lost dispute | `dispute:<id>` |
| `A card company gave it back` * | a lost dispute that was reversed | `dispute-back:<id>` |
| `A fix to October` * | a fix line, with its reason | `fix:<id>` |

The six with a * are proposed words. Then each person's percent and cents. The total is shared by whole percents, rounded down, with the cents left over going to the largest remainders and a tie to the lower person id. A total below zero is shared the same way, and comes off what each person earns later. Nobody is ever asked to pay money back.

**The drawn statement has no line for fees**, and its pool sum uses the full $9.99. Fees first needs the line. It is a small change to an approved picture (Gate 5).

**The drawn pool line needs other words, in the same place.** `Makers' pool · 1,240 hours played` counts the right hours, but the hours no longer set the amount: two games with the same hours can get very different money. So the line says whose money it is, and opening it says why (proposed): `Each member's part goes to the games they played, by their own hours. Money from members who played nothing is shared by everyone's hours.` The drawn answer under it, "Your part follows your share of all the hours played: 1,240 of 63,200", isn't true any more, and neither is the split page's "Each game gets the part of it that matches the hours members played" (section 4.4).

## 4. The Studio's side

### 4.1 Money (`/studio/money`)

For any maker, and anyone who shares a studio's money, from the last yes on: "Only Owners and people with a share see this." Money also opens for anyone an open `ShareAsk` names, and shares waiting for your answer are its first row (Unit D3). The Studio's home shows the way to Money to all of them, so someone who never made a game can find an ask long before the inbox has a row for it (Unit K1). Until they share, they see the ask and no amount. For everyone else it shows what you are owed now, this month so far, how you are paid, the last statements by studio, who shares it, and Bring a fan. Each row appears with the unit that brings its page.

- **`December so far` counts extras and fans only**, and says `The makers' pool is added from the 10th.` (proposed). A pool number before the month ends would be a guess.
- `Final from 10 January` and `Coming from 15 January` use the real calendar, holidays too.
- Anything stopping your pay is one card on top, from the one rule in 6.4. Held money has its own line, with its reason and `Ask`: "The maker is told and can ask for another look" (`map/staff.md`). The ask is a `StatementQuestion` on that month's statement (section 4.2).
- **Others in a split see only `waits until Leo adds a bank or wallet`, or `Leo's share waits` for every other reason** (proposed). Being under 18, suspended, or refused by a check is told to nobody else. The server sends the others one of those two words and never the state.
- While the provider is `off`, Money says `No money yet` and shows no way to add a bank or a wallet, and those addresses answer `404` (section 1). While shares aren't open either, Money itself is `404`.

### 4.2 A line that looks wrong

`Ask` beside a line, or beside held money, opens a box of up to 500 letters, for 90 days after the statement went final. It makes a `StatementQuestion`, with the line's key from section 3.6, or `held:<hold id>`. A person at Ruken answers once, at `/staff/money/questions`; the answer shows under the line and in the Studio inbox. No answer time is promised: "never promise how long a check takes … say "We'll tell you soon" instead" (owner's card, 2026-12-05 16:49 UTC). If the maker was right, a fix line follows, with its two people. Ten questions a day for each person. While one about a line waits, that person can't ask about the same line again; once it is answered they can. Everyone sees only their own. A part of the money has the key `person:<its place in the document>`. Staff don't answer about their own money while someone else can. Only someone with a part in held money can ask about it, while it is held and once its month has a statement. After that the question and its answer are at the end of that statement. The terminal shows both and asks only about lines.

Help chats come with Slice 11, so these questions have their own small room until then.

**The Studio inbox** (Unit K1) reads each money row from the thing itself, as it does the answers about extras, so nothing is written for it. What waits for the person is in a panel on top, under `Needs you`: shares to answer, a bank or wallet that said no, a wallet to confirm and a tax form to fix. It stays until it is put right. The rest is with the other news for 90 days: a final statement, pay that was sent, a changed way, held money and what came of it, new shares, and an answer. A row that isn't true any more is gone: a pay that came back, held money that went out with a later pay, shares that others took the place of before they began. Only the newest changed way is named, because the row says `Now`. What stops a pay follows `wayState()`, the rule of the page where it is put right, so it shows also at $0, while another pay is on its way, and to someone who owes. The four kinds are read apart, and so is each statement: what can't be read is logged and says so on the page, and the others show. The inbox isn't marked as seen then, because it may load the next time. A statement that isn't as it was written never will. It is logged by its id as fatal, a person has to look at it, and the inbox is marked as seen. Money and `/staff/money/questions` read each statement apart by the same rule. Money says that one is missing and gives no sum of that year, and the staff page says how many questions are about it. The Studio's home counts them with one read of each table and opens no statement. The rows of players who need help keep their own list and its paging.

### 4.3 The file

`Save as a file` gives the statement as CSV, with names as they are today. A name that starts with `=`, `+`, `-` or `@` gets a `'` in front, so a spreadsheet can't run it.

### 4.4 The public split page (`/@pixelfern/money`)

"It shows shares, never amounts." The makers' 70% and how it is split, how a membership reaches makers, and each person's percent. It exists for any maker with a game out, and follows the profile's own rules for who can see whom. A person with no public page, or under 18, shows as `A team member` (proposed). No answer on this address holds an amount. Two of its sentences are not the drawn ones. Under `When members play` it says (proposed): `Half of every membership goes into the makers' pool. Each member's part goes to the games they played, by how long they played each one.` The drawn sentence about bringing someone comes with Unit G.

### 4.5 In the Store room and Numbers

Slice 9's Store room gains `$389.26 to you after fees` beside each extra's count, there and on the extra's own page, and Numbers gains `You earned`, with `From extras, after fees` under it and the change over the same time before. Both come from posted sales, less what was given back, and are the reader's own part by each month's shares. Someone with no share in a month sees no amount of it, and Numbers has no `You earned` for someone who has none at all, or for a game whose first sale isn't posted yet. Numbers shares each month's sales of a game out once. An extra's own amount can be a cent off from that, and from the statement, which shares the whole studio's month out once, with play and fans in it. `All` counts everything the game ever earned, also from before it was taken off and came back. A sale shows no amount until its money is posted, usually within a day. While nobody can be paid neither shows. When they don't load, Numbers says so and the Store room leaves them out.

### 4.6 In the terminal

`ruken money` says what Money says: what is in the way, what comes and when, what each studio made so far, and its statements. `ruken money statement <statement>` reads one, and `ruken money shares` says who shares. Each has an AI tool that does the same. They are for whoever's key it is, and answer `404` while their page does. `money shares` says why someone else's share waits, in the two ways Money does. To change something, the person signs in on the page (decision 38). Until its 90 days are over, each line of a statement has a number there, its lines first and then who shares it, and `ruken money ask <statement> <line number> <question>` asks about one. It is the only thing here that sends anything. What was asked and answered shows under its line. Bring a fan isn't in it yet.

**An older computer can't read pay.** While money is on, the page that lets a computer in says `It can see what you earn too.` One that was let in before `MONEY_SINCE` reads nothing of money, and is told to run `npx ruken sign-in` again. The key's own `createdAt` says when that was, so there is no new column. The unit that turns money on in production sets `MONEY_SINCE` in the same commit, to at least ten minutes after it is live: with no date there, no computer reads any.

## 5. Shares and fans

Shares and Bring a fan don't wait for payouts: they open in production during the free beta, each on its own date. The owner approved both Privacy lines on 2026-12-22; Unit D3 brings the first and Unit G the second, each in the PR that first stores what it describes (decisions 43 and 44).

**The gate for shares.** `SHARES_SINCE` in `src/features/money/shares.ts` is the UTC day the live Privacy page first says `Who shares your studio's money`. It is `null` until the owner gives that day. `sharesOpen(root)` reads it, and nothing else does. In production, while it is `null`:

- `POST /api/money/shares` and `/studio/money/shares` answer `404` to everyone, so nobody can ask;
- `/@…/money` answers `404`, and nothing links to it;
- the Privacy page doesn't have the line;
- `Who gets a share` offers no `Share the money` and no `Change shares`.

Local, CI and previews are always open, because nobody real is there. **Opening it is one commit, with the owner's yes of that day**: `SHARES_SINCE` and `PRIVACY_CHANGED` to that day and `OWNER_READ` to the time of the yes (section 15). `tests/features/money/shares-open.test.ts` fails when `SHARES_SINCE` is set and the Privacy date hasn't moved to it, and `signed.test.ts` when that date moves without the yes. Answering an ask that exists isn't gated, so shutting the gate again strands nobody. A press for an ask that doesn't exist writes nothing there, and neither does a block.

**The gate for Bring a fan.** `FANS_SINCE` in `src/features/money/fans.ts` is the UTC day the live Privacy page first says `Who brought you`. It is `null` until the owner gives that day. `fansOpen(root)` reads it, and nothing else does. In production, while it is `null`:

- `/join/@…`, `/join/…` without the `@`, and `/studio/money/fans` answer `404` to everyone;
- a join keeps nothing about who brought anyone, whatever the press sends, and looks no maker up;
- the Privacy page doesn't have the line, For makers doesn't have the owner's line, and the split page doesn't have the sentence about bringing someone.

Opening it is one commit too, with the owner's yes of that day: `FANS_SINCE` and `PRIVACY_CHANGED` to that day and `OWNER_READ` to the time of the yes. `tests/features/money/fans-open.test.ts` holds them together. The two gates can open on one day with one yes, because a yes covers the whole page. Shutting this one again takes the links and the lines away. Who was brought before that stays, and still counts for its maker.

### 5.1 Who shares it

- **A studio's money is split by whole percents that add up to 100**, at least 1 each, at most 10 people. With no split made, all of it is the maker's.
- **People are added by their Ruken address.** The mockup says "To share the money, add people in Team first." Teams come with slice 4b, so until then the address is the way in. Someone who blocked the maker, whom the maker blocked, or whose account is closed or on hold, can't be added. Someone under 18 can be added only by a friend, or by someone they share money with.
- **Only the studio's maker asks.** With 4b, an Owner.

### 5.2 Everyone says yes

1. The maker sends the new shares. One `ShareAsk` is open for a studio at a time; the database holds that.
2. **Everyone in the old split or the new one must say yes**, someone losing their share too. The asker's own yes is given by asking. Each person sees old and new side by side, and who will see their share: `Anyone can see your name and your share on Pixel Fern's money page, but never how much.` (proposed words). While shares are shut that page isn't there, so an ask that is still open says nothing of who can see it.
3. A person can change their answer while the ask is open. A no leaves the old shares as they are. The maker can ask again, which clears every answer, or take it back. Then nobody sees the ask's `SharePart` rows any more, and they are deleted: a no on the 8th day after it, the rest on the day after the ask. Until then they hold who said no, so the maker can't ask someone new again for 7 days. So what is kept in the end is who said yes, as the Privacy line says. It doesn't yet say that a no is kept while the ask is open and until the 8th day after it, and it must before shares open.
4. The last yes, in one transaction holding the ask's row, writes a `SplitVersion` that starts **the month after**, by the server's clock in Chicago. So no month that has begun ever changes shares, and none that is final can.
5. Two last answers at once: one waits for the other, and the second sees every answer. A take-back and a last yes: whichever holds the row first wins, and the other is told.

A split is never edited. The newest version whose first month has come is the one that counts.

### 5.3 Bring a fan

- **The link** is `ruken.io/join/@pixelfern`, for any maker with a game out. The page is the join page with one line naming the maker.
- **No cookie.** The maker stays in the address through signing up and the age question, because `safeNext()` keeps a `/join/…` address. The join press sends it, the server looks the maker up again, and `joinBeta()` writes the three columns that already exist on `CheckoutIntent` and `MembershipStart`. They are written only when this join counts for the maker, so nothing is kept that the Privacy line's `so we can pay them` doesn't cover.
- **Who counts**: someone whose first membership ever starts from that link. "Someone who was already a member doesn't count." Not the maker themselves. The link in the address when they join wins; nothing is remembered from an earlier visit.
- **It works during the beta**, when nobody pays. The 12 months are counted from the fan's first payment, so a fan who joins the free beta is worth something when paying starts (decision 9).
- **The maker sees** how many fans and what they brought, by month. Never who.
- It "comes from the makers' pool, never from the fan".
- **Makers read the approved line on For makers**: `Bring a fan, and for their first 12 months half of their makers' share is yours, whatever they play.` "It … gets one line on the landing" (owner's card, 2026-12-12 02:54 UTC). Since the new public pages, `/` is for players and `/for-makers` holds what makers read, so the line stands there, under `Two ways to get paid.` It ships in Unit G, with the row on Money, the Privacy line and the split page's sentence about bringing someone. The page shares the link with the library's own `ShareCard` and `QRBox`.
- **Who brought whom is kept for good.** `MembershipStart` takes no `UPDATE` or `DELETE`, so when a fan deletes their account their row stays, against a tombstone with no name. The approved line `Who brought you` doesn't say so, and the shares line does (section 15).
- A maker who joins from their own link under a second account pays $9.99 to get about $2.35 back, and a refund takes that back, so the link can't be milked.

## 6. Being paid

### 6.1 How the money sits, and what is not known

"All money is held as USDC in the middle" (owner, 2026-12-06 20:20 UTC), and "no Bitcoin or Solana" to cash out (2026-12-12 04:59 UTC). What the provider's pages say fits this with no crypto code of ours: checkout money settles into a **Coinflow Balance**, held as USDC by Coinflow, and a payout leaves from it to a bank as dollars or to a wallet as USDC. Ruken holds no key and signs nothing. Solana here is the network that USDC sits on, not the coin the owner ruled out.

- The books are in cents. One cent is one hundredth of a USDC. No exchange rate appears anywhere.
- "Until payday your money waits as USDC, a digital dollar" is true only once settlement to that balance is switched on (Gate 3).
- **What it costs is not public.** Payout rates are in Coinflow's contract. The port returns the fee it was charged, and Ruken pays it (decision 14). No screen says "about $10" until a real number is known.
- A company can hold other people's money only under rules that differ by place. Whether Coinflow's licence covers Ruken's makers is a question for the owner, before real money (section 15).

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
  /** Every dispute opened, decided or turned round since then, as it stands now: a lost one that was reversed is `won`. */
  disputes(since: Date): Promise<(ProviderDispute | { unread: true })[] | Down>;
  /**
   * Fight it with these words, or give the money back. The same answer twice is one answer. A real adapter cancels its own call well inside
   * the 60 seconds that an answer to fight is claimed for: after them another one may be sent.
   */
  answer(disputeId: string, how: { fight: string } | { giveBack: true }): Promise<"done" | "too-late" | "unsure">;
  /** All of one month's payments, refunds and disputes, to compare with ours. */
  report(month: Month): Promise<{ id: string; kind: "payment" | "refund" | "dispute"; cents: number }[] | Down>;
}

export type Way = { bank: string } | { usdc: string; network: string };
export type Found =
  /**
   * `sent`: the provider has it and hasn't handed it on yet. `paid`: it handed the money to the bank or the network,
   * which is not proof that it arrived. `failed` and `returned`: the money is back in Ruken's balance.
   * `stuck`: it failed, and nothing says the money is back.
   */
  | { id: string; status: "sent" | "paid" | "failed" | "returned" | "stuck"; reason?: string; feeCents?: number }
  | { none: true } | Down;

/** Money going out. */
export interface Payouts {
  readonly name: "off" | "fake" | "coinflow";
  /** Where a person gives the provider their bank and proves who they are. */
  bankForm(person: string, back: string): Promise<{ url: string } | Down>;
  /** What the provider knows of them. The token means nothing to anyone else. */
  person(person: string): Promise<
    { check: "none" | "waiting" | "passed" | "failed"; bank: { token: string; last4: string; country: string } | null } | Down>;
  /** What the provider holds for Ruken: ready to send, on its way in, and what it will still bill Ruken for. */
  held(): Promise<{ readyCents: number; comingCents: number; owedCents: number } | Down>;
  /**
   * The same key sends money at most once. `refused` means nothing left and nothing will.
   * `short`: the balance is too low, and nothing left. `seen`: this very key was used before, so an earlier call got
   * there. A refusal that could mean something else too is `unsure`, as is anything less certain. Whoever waits stops after 20
   * seconds, and that stops no call: a real adapter cancels its own by then, so nothing is sent once its answer counts as `unsure`.
   */
  send(payout: { key: string; person: string; to: Way; cents: number }): Promise<
    { sent: string } | { refused: "bank" | "wallet" | "person" | "other" } | { short: true } | { seen: true } | { unsure: true }>;
  /**
   * What became of a key. `none` means that the provider was never asked to send it, and a day of that has the money paid again. So a search
   * that is behind, reads one page of many or can't be sure answers `down`, never `none`.
   */
  find(key: string): Promise<Found>;
}

/** The form the law wants before the first payout. Ruken never holds a tax number. */
export interface TaxForms {
  readonly name: "off" | "fake";
  form(person: string, where: "us" | "other", back: string): Promise<{ url: string } | Down>;
  state(person: string): Promise<{ state: "none" | "done" | "fix" } | Down>;
}
```

**What Coinflow shows, and which word the adapter gives.** Its `failed` alone doesn't say where the money is, so the return fields decide. Where they don't, the answer is `stuck`, which moves no money by itself. Each row matches one line of this table and no other.

| Coinflow's row for a payout | `find` answers |
|---|---|
| `pending` or `in_review` | `sent` |
| `completed`, with no return or one that hasn't finished | `paid` |
| `completed`, with `return_completed`, or with `returnedAt` and no `returnStatus` | `returned` |
| `failed`, with either of those | `failed` |
| `failed`, with a return that hasn't finished, or no word about one | `stuck` |
| no row for this key | `none` |
| an error, or a row it can't read | `Down` |

| Coinflow's row for a dispute | `disputes` answers |
|---|---|
| `reversed` | `won`, whatever else it says |
| `decidedLostAt`, or `accepted` with `decidedAt` | `lost` |
| `decidedAt` with neither | `won` |
| none of these; `responded` or `accepted`; neither | `answered`; `open` |

These are read from the public pages and are confirmed with Coinflow before real money (section 15).

`takingsOf(root)`, `payoutsOf(root)` and `taxFormsOf(root)` pick by `root.auth.production`, as `storePaymentsOf` does. **`coinflow` stays a name.** No file imports a real adapter, because there is none.

The fakes keep no memory. A fee is 2.9% of the price, to the nearest cent, plus 30¢, and tax is 0. `report`, `held` and `find` answer from our own rows, so a preview's books always agree; a test hands in a stand-in that doesn't. The fake's bank and tax forms are one test page, `404` in production. What a payout does is written in the fake bank's token or the wallet's last letters: it goes through, is refused, is `unsure` once, answers `seen`, comes back before or after it was paid, is called failed after it was paid, or fails with no word about the money. So tests for lost answers use a stand-in that remembers each key and counts what it sent, as Slice 9's do.

### 6.3 A bank or a wallet

- **First, is it you.** Your password, or the 6 numbers we text you. `credentials.ts` already does the first and the limits of both. It gains one purpose, `pay`, and answers a proof that lasts ten minutes in this session. No way to be paid is saved or changed without it.
- **A bank** is added on Coinflow's own form in a frame, and Coinflow checks who you are there. Ruken keeps a token, the last four numbers and the country.
- **A wallet** is an address you type. Coinflow does not check it and keeps nothing, so **Ruken must keep it**, and the drawn line "Coinflow does the paying, so Ruken never keeps your details" is true only for a bank. The wallet screen gets its own line (proposed: `We keep this address so we can pay you. Only people who run payday can see it.`). The shape is checked, it is shown again in full, and you press `Yes, that's mine` (proposed). "Check it twice. Money sent to a wrong address can't come back."
- **One network, named on the screen.** The drawing shows a `0x…` address. Which network is a choice with Coinflow (Gate 3); in the fake it is one constant.
- **The 10th decides.** A way saved before midnight on the 10th, Chicago time, is used on this payday. Later ones start with the next: "A change made before the 10th counts for that month's payday." A change is a new row, so the way a payday was made with is never lost.
- **A changed way is always told** to the person, in the Studio inbox (Unit K1). A text comes with Slice 11.
- **"Your bank said no."** That way is not used again until the person says so. `Fix it` opens How you're paid. There they add another bank or wallet, or press `Try this bank again`, which asks `Is it you?` and saves it as a new row. Finishing or leaving the bank's form never does that by itself. The money goes on the next payday (decision 16).

### 6.4 Can this person be paid now?

One pure rule, `payState()`, first match wins. The Studio, the payday list, the staff's list of people and the send all use it. Only the person and staff ever see it (section 4.1).

| State | When | What the person sees |
|---|---|---|
| `off` | the provider is `off` | `No money yet` |
| `suspended` | an active `AccountHold` | why, as Slice 8 tells them |
| `in-flight` | an earlier payout is still `sending` (7.4) | `We're asking Coinflow about your last pay` (proposed) |
| `owes` | owed below zero | the amount comes off what you earn next |
| `nothing` | owed zero | `No money yet`, or the last pay |
| `under-18` | under 18 (section 8.2) | your money is safe; we can't pay it yet (proposed) |
| `no-way` | no bank or wallet | `Add one` |
| `bank-no` | the bank or the wallet refused the last payout on this way, or it came back | `Your $353.04 is safe with us. Check your bank, and we send it again once it's fixed.` |
| `confirm` | staff asked them to confirm a new wallet | `Is this wallet yours?` (proposed) |
| `checking`, `check-no` | the provider's ID check | `Coinflow is checking`, or what to do |
| `tax` | no tax form, or one to fix | `One more thing: the tax form` |
| `next-time` | the way came on or after the 10th | `15 December is already set`, and `A change now starts on 15 January.` |
| `small` | under $25 | `Paid once you're owed $25` |
| `pay-no` | refused on two lists, and not for the bank or the wallet, with nothing sent since. The list has them all the same | `Coinflow said no to your pay twice` (proposed) |
| `ready` | none of these | `Paid on 15 December` |

Held money is taken out of what is owed before this rule runs, and shown on its own line with its reason. A leaving person's last pay has no $25 rule.

### 6.5 The tax form

"The law says we need this before we pay you." The drawing has a form on our own page, with an SSN box and `Ending 4417`. **Ruken keeps no tax number, whole or in part.** The form is a tax company's, in a frame, behind the `TaxForms` port; Ruken keeps `us` or `other`, and `done` or `fix`. "Your pay doesn't stop while we check a changed form" holds: once `done`, only `fix` stops pay. Who that company is, and who files forms at the end of a year, is Gate 3.

## 7. Payday

### 7.1 Two jobs, on the two cron lines that already run

| Path | On | Does |
|---|---|---|
| `/jobs/money` **(new)** | `17 9 * * *`, before `/jobs/purge-accounts` | post payments, refunds, disputes; split longer payments whose last day has passed; look at late payouts; add up play; close a month from the 8th |
| `/jobs/payouts` **(new)** | `0 * * * *`, before the two that wait for an AI | look up payouts in flight; send the next ones |

Each step runs on its own: one that fails is counted and the next still runs, and the path then answers `500` so Cloudflare shows it. **`/jobs/money` begins nothing new after 8 minutes**, as Cloudflare gives it and the purge after it 15 minutes together. Payments end after 4 of them, refunds after 6 and disputes after 7, so each has time of its own. It gives the provider 20 seconds for each answer and ends a step after 3 in a row without one, says how many it left, and goes on the next day. **The job only stops waiting at 20 seconds, so the real adapter cancels its own call by then**, as a call that hangs keeps a connection the purge needs. In the worker, a job that throws doesn't stop the next one. **With the adapters `off`, both answer `{ idle: true }` before any query.** The job secret guards both, as it does the others. The worker stays at two crons.

### 7.2 The states of a payout

```mermaid
stateDiagram-v2
  [*] --> ready: on the list
  ready --> left_out: stopped, a No, or nothing left to send
  ready --> sending: money set aside, about to call
  sending --> sent: the provider has it
  sending --> failed: refused, short, or never got there
  sent --> paid: handed to the bank or the network
  sent --> failed: it failed, and the money is back
  sent --> returned: the bank sent it back
  paid --> returned: the bank sent it back, or it failed after all
  failed --> sent: it is on its way after all
  returned --> sent: it is on its way after all
```

- `sending` means **we don't know**. It ends only on the provider's word: its answer, its search, or its written answer (7.4).
- `paid` means the provider says it handed the money to the bank or the network. No provider we read says more.
- **The port answers `failed` or `returned` only when the money is back in the balance, and `sent` or `stuck` until then**, so nobody is owed money that is still on its way back.
- **A payout is `paid` only once the provider has said `completed`, or has answered in writing that it arrived.** One we wrote down as failed or returned goes back to `sent` first. So a call that was refused can't end `paid` because a row for it exists.
- **A look that finds a later state walks each drawn move and posts each entry, in one transaction.** One found `returned` while we still had `sending` goes `sent`, then `returned`, with both entries.
- **A payout has a `turn`**, which goes up each time its money comes back or turns out to have gone after all. It ends the keys of those entries, so a provider that changes its mind twice is posted twice.

**A pay run** is `asked`, `approved`, then `done`, or `stopped` from either of the first two.

- A No or a take-back moves the run to `stopped` and its payouts to `left_out`, in the same transaction, so a new list can be made at once.
- Stop takes back an ask that is still open.
- A run ends when none of its payouts is `ready` or `sending`, in the transaction that ends the last of them, or at the end of the hour when that was a refusal. It is `done`, or `stopped` when nothing on it was sent or people were refused for what is likelier our mistake, so the month can have a new list.
- **A new list closes an older one.** If an earlier payday's run still has a payout `ready`, making the new list stops that run first. What it would have paid is still owed, so it is in the new list. One still `sending` stays with its own run.

### 7.3 Making the list

A person with `money_move` presses `Start payday`:

1. **Before the lock**: ask the provider about people whose ID check wasn't passed last time, and what it holds ready.
2. **In one transaction under the ledger's lock**: read what each person is owed from the final months, run `payState()`, and write the run, one `ready` payout for each payable person with the way it will use, and the `StaffAsk`. The amount is the server's. One payout covers all studios a person shares in.
3. **Refuse** if a run for this payday is already asked, approved or done; if no month is final; if the provider doesn't answer; if it is another list than the page showed; or if the total is more than it holds ready.
4. The page shows the total, the count, who can't be paid and why, and `Look at these first` (7.7).

**The second person says yes** to a list with a count, a total and a hash; if any of it is not what is stored, the answer is `409`. The yes sends nothing. It lets the hourly job send from the 15th on, so a yes on the 11th is safe and changes nothing until then.

**Nobody's press alone pays themselves**, once there are two. One asks and the other says yes, so each one's own payout has someone else's hand on it. **While the owner is truly alone, their one yes is enough, their own payout included**: "until the first hire, the owner's one yes is enough for every step that needs two people" (line 363). It takes a fresh code and `Sure?`, and the record says `done alone` (decision 25). Section 8.4 says what alone means.

**Stop** works at any moment, by one person with a reason: every payout still `ready` becomes `left_out`, and none starts after it. One already `sending` can't be called back, and the page says so; it is not sent a second time either (7.4). A stopped payday can be started again in the same month: the new list is made from what is owed then, so nobody already paid is on it.

### 7.4 One payout, whatever happens

`/jobs/payouts` is the only thing that sends money. It takes up to 100 payouts an hour, and stops for that hour after 6 of its 8 minutes, when 3 new ones in a row get no clear answer, when 5 in a row are refused, or at an answer that can't be right. New ones go before second tries, so one payout nobody can explain never holds up the rest. For each one:

1. **Set it aside** (one transaction). Lock the ledger, the run, then the payout.
   - If the run isn't `approved`, its day hasn't come, or the `payouts` switch is off, **change nothing: the payout stays `ready`**.
   - If the run may go on but the person has an `AccountHold`, their way was refused or is gone, they were asked to confirm a wallet and haven't, their ID check or tax form no longer stands, or nothing is owed to them any more, mark it `left_out` with the reason. That is `payState()` again, without its rules about the 10th and $25.
   - **What open months already take from a leaver is left out here too, as it is from the list** (proposed, decision 49), because a refund can come between the two.
   - **The amount sent is what they are still owed, never more than the listed amount.** It is `left_out` only when nothing is left. So a $412 hold on someone listed for $1,862 sends the other $1,450.
   - Keep the amount as `sentCents`, post `payout:<id>:start`, move it to `sending`, commit.
2. **Send**, outside any transaction, with **the payout's own id as the key** and 20 seconds to answer.
3. **Write down the answer** (one transaction, the same locks, only if it is still `sending`):
   - `sent`: post `payout:<id>:sent`, keep the provider's id.
   - `refused`: post `payout:<id>:refused`, `failed`. The money is owed again. If it was the bank or the wallet, that way is marked as refused at the end of the hour's run, on every row of the same place (`markWay()`), unless five in a row were refused, or everyone in that hour for one reason, for which a bank and a wallet count as one. One refused on two lists is marked all the same.
   - `short`: the same, and the run stops. It isn't the person's fault, and their way stays good.
   - `seen`: this key got there before. Keep that, and go on to step 4.
   - `unsure`, an error, or no answer: it stays `sending`.
4. **Look before trying again.** Each hour, for every payout `sending` for over 2 minutes, ask `find(key)`:
   - found: write down what it says, walking each move.
   - `none`, and `sending` for over 30 minutes: send again **with the same key**. Only in the first 23 hours, while the run is approved, the switch is on, the person has no hold and their bank or wallet is still good, and never once the key was `seen`.
   - `none`, at least 24 hours after the last try, with no other answer since, and the key was never `seen`: the provider never had it. A look that got `down` is no answer. Post `payout:<id>:refused`, `failed`, with the last reason heard.
   - `down`: leave it.
5. **Keep looking.** `sent` ones are asked about each hour. `paid`, `failed` and `returned` ones are asked about daily, `paid` for 30 days and the other two for 75, because a bank can send money back days later and a failure can turn out to have gone out. The second table of 7.5 says what each answer does. **Once a payout is `paid`, a `failed` from the provider counts as `returned`**: the money is back either way. When one fails or comes back because of the bank or the wallet, that way is marked as refused, whenever it happens. After those days a late return shows as a difference in the next month's check, and `Ask Coinflow again` on that payout looks once more.

**Three rules keep one payout one payout.**

- **Only the first call's answer is taken at its word.** When a second try is answered `refused` or `short`, that says nothing about the first call, which may have gone through before the balance ran low. It is kept, no more tries are made, and the looks decide.
- **`none` never settles a payout whose key was ever answered `seen`.** It stays `sending` and is shown.
- **A second key is used only after a sure no.** A payout that failed stays failed for good. The person is on the next payday's list with a new payout, a new id and so a new key, and only because the money went back to what they are owed.

Each send writes a `PayoutCall` before it is made and another with its answer, so a Worker that stops in between leaves a try that can be seen. A look writes only its answer.

**A payout nobody can explain** is `sending` for over a day, `sent` for over 14, or `paid` with nothing but `stuck` as its answer for over 14. It is not paid twice and not lost, because it sits in the ledger, and it holds up only that person: other people's months and paydays go on (3.4). The Payday page shows it (proposed: `We're asking Coinflow about this one`). A person at Ruken writes to Coinflow, and **two people then enter what Coinflow answered**, each with a fresh code. They give a reason, and for the first and the third answer Coinflow's own number for that payout:

| Written answer | From `sending` | From `sent` | From `paid` |
|---|---|---|---|
| `It arrived` | `sent`, then `paid` | `paid` | stays `paid`, and is off the list |
| `It was never sent` | `failed` | `failed` | can't be entered |
| `It came back` | `sent`, then `returned` | `returned` | `returned` |

- **The server takes this only for a payout like that.** The one other thing it takes is `It came back` for any that is `paid`, at any time, for a return Coinflow's search never shows.
- **It asks `find` before each of the two presses**, outside the transaction, and keeps the answer. If `find` now says something the second table of 7.5 acts on, that is written down instead. If the payout has moved since the ask, or `find` says something else than it did then, the yes gets `409` and the ask is taken back. If `find` is `down`, the press says so and nothing is entered. The number of another payout is an answer like any other, and what the provider writes about it can be entered. Both people see what it said last.
- **A written answer stays until Coinflow's search changes.** After one, a look moves the payout only when `find` no longer answers what it did when that answer was entered. So a search that goes on saying `sent` about a payout that never went doesn't undo it the next day, and one that changes is believed. The written answer and each `find` are `PayoutCall` rows, so this is read from what is stored.

Decision 30.

### 7.5 When it stops half way, and what ends each state

| It stops | What is stored | What happens next |
|---|---|---|
| Before the list is written | nothing | press again |
| After the yes, before any send | `approved`, all `ready` | the first hour of the 15th starts |
| After setting money aside, before the call | `sending`, no provider row | looked up: `none`; sent again after 30 minutes, same key |
| After the call, before the answer is written | `sending`, provider has it | looked up: `sent` |
| After the 40th of 90 | 40 done, 50 `ready` | the next hour takes the other 50 |
| The balance runs short at the 41st | the 41st `failed` for `short`, 49 `left_out`, run `stopped` | top up, start payday again: the list is the 50 still owed |
| The first call went through, its answer was lost, and the second is told `short` | `sending`, one call unanswered, one refused | not believed; looked up: `sent` |
| The second call is told the key was `seen`, and the search says `none` | `sending` | never sent again, never settled by silence; two people enter Coinflow's answer |
| `paid`, or still `sent`, then the bank returns it or Coinflow calls it failed | `returned`, or `failed` if it was never `paid`; owed again | if it was the bank or the wallet, that way is marked as refused; next payday |
| `failed` or `returned`, then it went out after all | `sent`, then `paid`, and what is owed goes down again | if they were paid again meanwhile, the extra shows as owed back, and the room names it |
| The first call is refused or told `short`, and Coinflow keeps a `failed` row with no word about the money | `failed`, owed again | looked up: `stuck`; nothing moves, and the next payday pays it |
| The next payday comes with one still `sending` | its money is not in what is owed | the person is left off that list, so nothing more goes out until the first one is explained |

**What the provider says, against what we wrote.** H3 proves every box, in any order:

| We wrote | It says `sent` | `paid` | `failed` | `stuck` | `returned` | `none` |
|---|---|---|---|---|---|---|
| `sending` | `sent` | `sent`, `paid` | `sent`, `failed` | `sent` | `sent`, `returned` | step 4: a second try, then `failed` after a day; never once the key was `seen` |
| `sent` | nothing | `paid` | `failed` | nothing, and it is shown after 14 days | `returned` | nothing: it had it before. Shown after 14 days |
| `paid` | nothing: it was handed over already | nothing | `returned` | nothing, and it is shown after 14 days | `returned` | nothing |
| `failed` | `sent`: it is on its way after all | `sent`, `paid` | nothing | nothing, because it is owed already and this never says the money went out | nothing: it is owed already | nothing |
| `returned` | `sent`: the same | `sent`, `paid` | nothing | nothing: the same | nothing | nothing |

`Down` changes nothing anywhere. After a written answer, a box counts only once the answer differs from the one kept with it (7.4). `ready` and `left_out` were never sent, so nobody asks about them.

**Every state has an end:**

| State | What ends it | The longest it can last |
|---|---|---|
| run `asked` | a yes, a No, a take-back, Stop | until the next payday's list, which stops it |
| run `approved` | its last payout ending, Stop, a short balance | until the next list, or until its last `sending` one ends |
| `ready` | its day coming, Stop, the next list, the purge | the same |
| `sending`, never got there | a `none` a day after the last try | 48 hours, if the provider answers its looks |
| `sending`, `seen` or the provider silent | the provider's search, or its written answer | until two people enter that answer; only that person waits |
| `sent` | an hourly look, or after 14 days the written answer | the same |
| `left_out` | it is an end: the money is owed | — |
| `paid`, `failed`, `returned` | they are ends, unless the provider says otherwise later. Then the table above moves them, as often as it changes. A `paid` one that is `stuck` ends with the written answer | `paid` is looked at for 30 days and the others for 75, and by hand after |

**What can happen, and when:**

| | Run `asked` | `approved`, payout `ready` | `sending` | `sent` or later |
|---|---|---|---|---|
| A yes on the 11th | `approved`; nothing is sent before the 15th | — | — | — |
| A No, or a take-back | `stopped`, all `left_out`; a new list at once | too late, `409`; Stop does it | — | — |
| Stop | `stopped`, all `left_out` | the same for what is still `ready` | no second try; looks go on | nothing |
| The `payouts` switch goes off | a yes still counts; nothing is sent | stays `ready`; the first hour after it is on again goes on | no second try; looks go on, and tries too if it is on again inside the 23 hours | looks go on |
| The `buying` switch goes off | nothing | nothing | nothing | nothing: payday pays what is already final |
| Some of their money is held | the list stands | the rest is sent, or `left_out` if none is left | what is set aside can't be held | only money that came back can be |
| The person is suspended or banned | the list stands | `left_out` | no second try; `none` for a day ends it | nothing |
| Their way is refused or gone | the list stands | `left_out` | the send says so itself | marked as refused |
| They save a new bank | next payday | next payday; this one keeps its way | the same | the same |
| `409`, key used before | — | — | `seen`: looked up, never settled by silence | — |
| It comes back before we saw `paid` | — | — | `sent`, then `returned`, in one go | `sent` to `returned` |
| They are purged (8.3) | waits | waits; at day 80, `left_out` | waits; at day 80 the way is kept while the same key may go again | nothing. Money that comes back stays owed to the tombstone, and is listed |

### 7.6 Two at once

| Two of | What holds it |
|---|---|
| `Start payday` pressed twice | one run for each payday, by a unique index; the second answers the first |
| Two yeses, or a yes and a No | the ledger, then the ask's row; the second sees it answered |
| A yes and a Stop | the ledger, which both take first; then the run is `stopped` either way, or the yes finds its ask taken back |
| Two hourly jobs, or one that runs long | the payout's row: only one moves it from `ready` to `sending` |
| Stop and a send | the run's row: the send that got it first goes, the next finds the run stopped |
| A hold and a send | the ledger's lock: whichever is first. Then either the money is gone and can't be held, or the send takes what is left |
| Two runs of the daily job | the ledger's lock and one key for each fact; `PlayDayRun` has one row a day |
| Two final presses | the ledger's lock; the second sees `final` |
| Final and a late refund | the lock: the refund goes in the month that is open when it gets it |
| A changed bank and the list | the list keeps the way it was made with; a change after the 10th waits a month |
| A purge and the daily job | the purge holds its `User` row in a way that lets the job's rows be written, then waits for the ledger (2.5) |
| A purge and a payout | the purge waits until nothing is in flight (section 8.3); past 80 days the way outlives the purge while the payout may go again (9.3) |
| Two cash-outs by Ruken | one open Ruken run, by a unique index |

### 7.7 Held money

"Money from suspected fake play is held and the maker told plainly; if fake it goes back to the makers' pool next month, if not it is paid next payday" (owner's card, 2026-12-12 04:53 UTC).

- **Holding takes one person** with `money_hold`, one of three fixed reasons the maker will read, a note for staff, and a final month. They hold a whole studio's month, or one game's pool share, or the part of it that came from accounts they tick. The server works out the cents: what those accounts brought to that game, which is their own payments' parts and their hours' part of the money that goes by everyone's hours (3.3). It runs `sharePool()` again as the month stood when it went final: the fans' parts come from that month's `fan` lines, and only `MoneyBack` rows of that month or earlier count. It takes the games in that month's `PoolShare` rows, and refuses if the shares don't come out the same. The ticked accounts' part of the game's sum, times the game's cents, is rounded down.
- It is taken from each sharer's payable by their percent. **Only what is still owed can be held.** Money already sent is never asked back.
- **Letting it go, or calling it fake, takes two**, the second with `money_move`. Fake money goes into the open month's pool, for everyone.
- The maker can ask for another look, with `Ask` beside the line (section 4.2).
- `Look at these first` on the Payday page is three plain queries, not an AI: over half of a game's paid hours from accounts under 30 days old; a wallet saved in the 14 days before the 10th; an amount over five times the person's last pay. They only point. A person decides.
- **Lifting a suspension pays nobody.** The mockup says "Their $100 stays held until two people pay it". A suspended person is not payable, and the next payday, which two people agree, is what pays them.

## 8. When things go wrong or change

### 8.1 Disputes

The daily job asks for disputes. A new one takes the money out of `coinflow:held` at once, and gets its `MoneyDispute` row, as soon as its payment is posted. One for a payment that waits for its fee waits with it, and the room lists it meanwhile. Staff see who, what, how much, the answer-by date, and what we know: when it was bought and whether it was played. `Send the answer` takes one person. **`Don't fight it, give it back` takes two**, with a fresh code each: `map/staff.md` lists it among the presses that need a second yes, though the picture draws one (decision 48). If the dispute has ended before the second yes, the answer is `409`.

**To fight, the dispute is claimed first**, the provider is asked outside a transaction, and `answered` is written after. **To give back, the yes commits first**, with both people and both codes checked and the dispute `answered`; only then is the provider asked, outside a transaction, because accepting a dispute can't be undone. If it stops in between, or the answer is `unsure`, the daily job asks again for as long as the provider still shows the dispute as open: the same answer twice is one answer. `too-late` is said on the page and changes nothing. **Only the provider's own later word that a dispute is won or lost moves the ledger.**

**A lost dispute can be turned round, and a won one lost after all, as often as it happens.** Each turn writes its own entry in the open month, which undoes the one that took the money or gave it back, a `MoneyBack` row with the next turn, and a `StudioLine` for the maker: a $4.99 win gives them their $3.19 back. If the dispute had cost Ruken alone, because the payment was refunded already, only Ruken gets it back, and there is no `MoneyBack` row and no line. The same goes for a payment refunded after the dispute was lost: from the refund on, every turn is Ruken's alone (2.5).

| We wrote | It says `open` or `answered` | `won` | `lost` |
|---|---|---|---|
| `open` | nothing; `answered` is written | `won` | `lost`, turn 1 |
| `answered` | nothing; while it says `open`, one to give back is asked again each day | `won` | `lost`, turn 1 |
| `won` | nothing moves, and the room shows it | nothing | `lost`, the next turn |
| `lost` | nothing moves, and the room shows it | `won`, the next turn | nothing |

A dispute that is gone from the provider's list changes nothing. If money moves while it says neither, the month's check names it. Every state ends when the provider decides, and an open one holds up nobody's pay.

A buyer keeps the extra: "no refunds for extras", and a dispute doesn't change what they have (decision 12). A lost dispute on a membership payment ends those days, as a refund does. That takes the person's `User` lock, so it is a transaction of its own after the ledger's (2.5). The daily job does it again if it stopped in between, and it changes nothing the second time. Days that ended don't come back if the dispute is reversed; the person can join again.

### 8.2 Each case, and what the ledger does

| Case | What happens | The ledger |
|---|---|---|
| **A refund** (membership only) | Ruken and the pool give back what they got from it, in the month it happens. Ruken bears the lost fee | 2.3. If the payment is from this same month, no fan line is ever made for it |
| **A dispute** | Money leaves when it opens. Won: it comes back. Lost: the maker and Ruken each give back their part, on the open month's statement, and Ruken bears the fees. Reversed later: each gets it back, in the month that is open then | 2.3 |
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
| **A payment for three months or a year** | It waits whole until its last day has passed (section 2.6) | `membership:later`, then as any payment |
| **A rate changes** | A new dated row from a later month, after the owner says so and makers are told | old payments keep the old rate |
| **Coinflow's fee was not what we posted** | A `books` fix, two people; Ruken bears it | `coinflow:held` against `platform:costs` |
| **A mistake on a final statement** | A fix line on the open month's, naming the old one, as drawn: "This can't be undone; a mistake is fixed on next month's statement." | `studios:<open month>` against `platform:costs` |
| **A sale lands after its maker is gone** | Only possible after the 80 days of 8.3. Ruken holds the game then, so the maker's part is Ruken's too | all of what is left to `platform:revenue:extras`; shown on the Money page |
| **A refund or lost dispute lands after its maker's last day** | It comes out of what they are still owed (proposed, decision 49). Ruken bears the rest | as any other, with what they aren't owed to `platform:costs` |
| **A refund or lost dispute lands after its maker is gone** | Nobody is left to take it from | their part to `platform:costs` |

### 8.3 Leaving

"Money owed is paid out first" (owner's card, 2026-12-06 19:29 UTC). The staff mockup shows the same: "a payout is still owed, so it waits for payday on 15 December, then deletes."

- **Asking to delete.** The card says what is owed, and that it is paid first. With no way to be paid, or one the bank has refused, it says `Add a way to be paid first, or we can't pay you`; an undone tax form, an unconfirmed wallet and an ID check that never began get a line and a button like it. Someone with a way reads `If your bank says no after that, we can't pay you.` Someone under 18 is told we can't pay them later (proposed words). Nothing is blocked. **These lines show only to someone who is owed money or has earned some that isn't final, and never while the provider is `off`.** Everyone else sees today's card.
- **After 14 days** the purge asks `mayGo(userId)`, one of two functions its route is handed. **It is asked before `accountFiles()` or any file goes, under the ledger's lock, and its yes closes their money there and then.** It is asked again inside `finishDeletion()`. The second, `closeMoney(tx, userId)`, runs right after the `User` lock, takes the ledger's, asks again, and deletes what 9.3 lists if any of it is new; a no there undoes the whole transaction, and tomorrow's run asks again. `purgePreviewAccounts()` does the same.
- **If money is coming**, `money` writes `MoneyLeaving` with today as the last day, takes their extras out of the store, and answers no. The account stays closed and signed out, as in the 14 days. Their games stay up and earn nothing for them from then on. **People who shared that studio's money earn nothing from it after that day either.** The owner's rule hands the games to the studio, and a studio can only outlive its maker once teams exist (slice 4b).
- **It answers yes** when their last month is final, nothing is owed or on its way, and no checkout for one of their extras is still `paying`; or when they can't be paid, because there is no way, **their bank said no and they are signed out, so they can't fix it**, the check failed, or their account is on hold or they are under 18 and still will be on the last payday of the wait; or after **80 days**. **It never answers yes before day 80 while a month up to their last day isn't final and their studio was shared or played by paying members in it**, also for someone who can't be paid, or the people who share the studio would lose their part. Money held for a look counts as owed. The longest honest wait is 79: a last month that starts today, its payday missed, and the next one.
- **Then the purge** does what it does now, and deletes the wallet or bank token, the check and tax states, open asks and the text of their questions. Purchases, entries, statements, old splits and payouts stay, against a tombstone with no name.
- **Money nobody can be paid** stays owed to the tombstone, and `/staff/money/people` lists it. Ruken never keeps it by a rule. What happens to it in the end is the owner's question (section 15).
- With the provider `off`, no `MoneyIn` or `Payout` row that names the person and no way they saved, `mayGo` answers yes at once, so no deletion waits in production. Turning a real provider back to `off` is never how payouts are paused: the switch is. **`closeMoney()` runs there all the same**, because shares and asks are real rows in production from Unit D3 on. Someone who leaves while the provider is `off` gets no `MoneyLeaving` row, so `sharesFor()` treats an account that is gone as it treats that row: their part is the studio's maker's.

### 8.4 Ruken's rooms

New powers in `jobs.ts`: `money_see` (Owner, Lead, Money, Read only), `money_hold` (Owner, Lead, Checker, Money), `money_move` (Owner, Lead, Money). The `money` tick adds the first and last. The room `money` opens with `money_see`. **A second room, `money_held`, opens with `money_hold`**, because a Checker can hold money and has no `money_see`. It holds `/staff/money-held` and `/staff/money-held/plays`, and nothing else.

- **Alone means nobody else could say yes.** For every ask in this slice the server counts, inside the press's transaction, the other active staff whose job or tick has the power the ask needs. If there is one, the asker's own `Sure?` is refused. `locals.staff.solo` counts only Owners and Leads, so no money press reads it. So an owner who hires one Money person stops being alone the moment that person is added, before their first sign-in. The count is `atWork(tx)`, which `src/features/staff/store/alone.ts` has, and `money`'s functions are told its answer as `alone`.
- **What each ask needs of the second person**: a payday, a final month, letting held money go or calling it fake, a fix, a dispute given back, what Coinflow answered, and a cash-out need `money_move`. `payouts` back on needs `set_up`, as Slice 8's switches do.
- **A fresh code.** V1's rule was "money actions need a second person and a fresh code from an authenticator app". Slice 8 left it to this slice. So each press that can let money leave takes the 6 digits, and so does its yes: a payday, held money let go, a fix, a dispute given back, what Coinflow answered, and a cash-out. A new way for Ruken takes them once. The code is checked and used up by `totp.ts`, in the same transaction as the press. While the owner is alone, one code and one `Sure?` do both halves.
- **A wrong code counts on the staff door's own key**, `staff:code:<userId>`: 5 in 15 minutes locks both. The count is saved even though the press fails, so the code is looked at before anything is written, and a wrong one ends the transaction with only the count and a record line in it.
- **Ruken's money** (`#rmoney`): by month or year, money in, tax and fees, Ruken's part of each, given back, what is owed to makers, what was paid. All from the ledger, so the rows add up. Its list of money rooms shows a number where something waits.
- **One payment** (`#pay1`): one payment, its split, what became of it, and who paid, behind a why unless there is a dispute.
- **Close a month** (`#mclose`): the check, the differences, final, the past months, and a file of the books with ids and no names.
- **Who can be paid** (`#canpay`): counts by `payState()`, then the list. No line about `$600`; that number is out of date, and the year-end part waits for the tax-form company's written answer.
- **Cash out** (`#rcash`): what Ruken can take is its part from final months, less costs, less what it has taken, less what the owner keeps back for running costs and refunds. If the open month has already lost money, that comes off too, and it is never more than the provider holds beyond what is owed to others. **What makers are owed is in other accounts and can't be in this sum**, and so is what waits in `membership:later`. `rukenReady()` is worked out again at the yes and when the money is set aside. If it is less than the amount asked, the payout is `left_out`, the run ends, and the page says how much there is now. Then the same run, the same second yes, the same job and the same rules as a payday, with one payout on it. "Only the owner can change where Ruken's money goes."
- **The `payouts` switch** joins `/staff/set-up`. One press turns it off, with a reason; on again needs a second yes. Makers then see `Payday is paused. Your money is safe.`
- **A reason names nobody.** Reasons for a hold, a dispute, a fix, a stop and the switch stay after an account is deleted, and nothing can find a name in them. So every box for one says `Don't write anyone's name here.` (proposed words). The unit that ships the box ships the line.

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Six folders, after `20261225100200_slice9_membership_money`: the first two in Unit A, the third in A2, the fourth in I5, the fifth in I4, the last in K1. Each opens `BEGIN; SET LOCAL lock_timeout = '5s';` and ends `COMMIT;`. Each only creates.

**Amounts are whole US cents**: `INTEGER` for one payment, `BIGINT` for sums. *Append-only* means triggers that refuse `UPDATE`, `DELETE` and `TRUNCATE`. *Forward-only* means `guard_forward_only`, plus one that refuses `TRUNCATE`.

**`20261226090000_slice10_money_in`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `MoneyIn` | `id`, `kind` (`extra`, `membership`), `sourceId`, `paymentId`, `gameId?`, `makerUserId?`, `period`, `cents`, `taxCents`, `feeCents`, `makersCents`, `rukenCents`, `rules`, `laterUntil?`, `at` | append-only; unique `(kind, sourceId)`, unique `paymentId`; CHECK `laterUntil` only on a `membership`; CHECK the four parts add up to `cents`; CHECK game and maker set exactly for an `extra`; CHECK the month's shape; **a final month takes no more**, by V1's `reject_entry_into_final_period()`, here and on the next two; index `(makerUserId, period)`, `(period)` |
| `MoneyBack` | `id`, `moneyInId`, `turn`, `kind` (`refund`, `dispute`, `reversed`), `refId`, `period`, `cents`, `taxCents`, `makersCents`, `fanCents`, `rukenCents`, `lostCents`, `at` | append-only; unique `(moneyInId, turn)`; CHECK `turn` 1 or more, and `reversed` exactly on the even ones; CHECK the five parts add up; a trigger refuses a turn with none before it, a refund turned round, and more `cents` than were paid |
| `StudioLine` | `id`, `makerUserId`, `period`, `kind` (`fan`, `fan_back`, `dispute`, `dispute_back`, `fix`), `refId`, `cents`, `gameId?`, `says?`, `aboutPeriod?`, `at` | append-only; unique `(kind, refId)`, where `refId` is the `MoneyBack` row for the middle three; CHECK `cents <> 0`, above zero for `fan` and `dispute_back`, below for `fan_back` and `dispute`; CHECK `aboutPeriod` set exactly on a `fix`, and no later than `period`; index `(makerUserId, period)` |
| `MoneyDispute` | `id`, `providerDisputeId`, `moneyInId`, `cents`, `feeCents`, `reason`, `respondBy`, `state` (`open`, `answered`, `won`, `lost`), `turn`, `answer?` (`fight`, `give_back`), `openedAt`, `answeredAt?`, `endedAt?` | forward-only, with `lost` to `won` and `won` to `lost` among its moves; written once its payment is posted; unique `providerDisputeId`; CHECK `answer` and `answeredAt` set together; index `(state, respondBy)` |
| `MonthCheck` | `id`, `period`, `oursCents`, `theirsCents`, `waitingCents`, `waitingBackCents`, `goneCents`, `backCents`, `entries`, `differences` JSON, `agrees`, `byId?`, `at` | append-only; CHECK `agrees` is false when `differences` lists any; index `(period, at)` |

**`20261226090100_slice10_money_shares`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `ShareAsk` | `id`, `studioUserId`, `state` (`open`, `agreed`, `taken_back`), `askedAt`, `endedAt?` | forward-only; partial unique `studioUserId` where `open` |
| `SharePart` | `askId`, `userId`, `percent`, `answer?` (`yes`, `no`), `answeredAt?` | primary key `(askId, userId)`; CHECK 0 to 100, where 0 is someone losing their share; CHECK that an answer has its time; index `userId`. After a take-back, a no is deleted on the 8th day after it, and the rest on the day after the ask |
| `SplitVersion` | `id`, `studioUserId`, `fromPeriod`, `askId`, `at` | append-only; unique `askId`; index `(studioUserId, fromPeriod)` |
| `SplitShare` | `versionId`, `userId`, `percent` | append-only; primary key `(versionId, userId)`; CHECK 1 to 100; a deferred trigger that a version's percents add up to 100; index `userId` |
| `StatementQuestion` | `id`, `statementId`, `lineKey`, `userId`, `says`, `askedAt`, `answer?`, `answeredById?`, `answeredAt?` | CHECK lengths; CHECK the three answer columns set together; index `(userId, askedAt)`; partial index where unanswered |

**`20261226090200_slice10_money_out`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `PayoutWay` | `id`, `userId`, `kind` (`bank`, `usdc`), `token?`, `address?`, `network?`, `last4`, `country?`, `addedAt`, `refusedAt?`, `confirmAskedAt?`, `confirmedAt?` | CHECK a bank has a token and no address, a wallet an address and network and no token; a trigger lets only `refusedAt`, `confirmAskedAt` and `confirmedAt` change, so a new way is a new row; index `(userId, addedAt)` |
| `PayoutPerson` | `userId`, `check` (`none`, `waiting`, `passed`, `failed`), `checkAt?`, `taxWhere?`, `tax` (`none`, `done`, `fix`), `taxAt?` | primary key `userId` |
| `PayRun` | `id`, `kind` (`makers`, `ruken`), `period`, `state` (`asked`, `approved`, `done`, `stopped`), `askId`, `count`, `totalCents`, `listHash`, `startsOn`, `why?`, `createdById`, `createdAt`, `approvedAt?`, `endedAt?` | forward-only; partial unique `period` where `makers` and not `stopped`; partial unique one `ruken` run `asked` or `approved`; CHECK `count` and `totalCents` above zero |
| `Payout` | `id`, `runId`, `userId?`, `wayId`, `cents`, `sentCents?`, `state` (7.2), `turn`, `providerId?`, `reason?`, `sendingAt?`, `sentAt?`, `paidAt?`, `endedAt?`, `createdAt` | forward-only on the moves of 7.2; unique `(runId, userId)`; partial unique `userId` where `ready` or `sending`; partial unique `runId` with no `userId`, so a cash-out is one payout; unique `providerId`; CHECK `cents > 0`; CHECK `sentCents > 0 AND sentCents <= cents`, and that it is set in every state but `ready` and `left_out`; CHECK a `providerId` when `sent`, `paid` or `returned`; a trigger keeps `sentCents` and `providerId` as they are once set; a trigger gives a `makers` run's payout a `userId` and a `ruken` run's none; index `(state, sendingAt)` |
| `PayoutCall` | `id`, `payoutId`, `what` (`send`, `find`, `written`), `answer`, `at` | append-only; index `(payoutId, at)` |
| `MoneyHold` | `id`, `studioUserId`, `period`, `gameId?`, `cents`, `says`, `state` (`held`, `paid`, `fake`), `byId`, `askId?`, `at`, `endedAt?` | forward-only; CHECK `cents > 0`; at `COMMIT` its parts add up to `cents`; index `(state)`, `(studioUserId, period)` |
| `MoneyHoldPart` | `holdId`, `userId`, `cents` | append-only; primary key `(holdId, userId)`; CHECK `cents > 0`; at `COMMIT` they add up to the hold's `cents` |
| `RukenReserve` | `id`, `costsCents`, `backCents`, `byId`, `at` | append-only; CHECK both 0 or more. The newest counts |
| `RukenWay` | `id`, `kind`, `token?`, `address?`, `network?`, `last4`, `byId`, `at` | append-only; the CHECK of `PayoutWay`. The newest counts |
| `MoneyLeaving` | `userId`, `lastDay`, `at` | append-only; primary key `userId` |

**`20261226090300_slice10_dispute_fight`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `DisputeFight` | `id`, `disputeId`, `state` (`sending`, `unsure`, `done`, `too_late`, `never`), `at` | forward-only; partial unique `disputeId` where `sending` or `unsure`. It holds no words and no person: those are in the record |

**`20261226090400_slice10_held_accounts`**

| Table | Columns | Rules |
|---|---|---|
| `MoneyHoldCover` | `holdId`, `cents`, `restOfId?` | append-only; primary key `holdId`; unique `restOfId`; CHECK `cents > 0` |
| `MoneyHoldAccount` | `holdId`, `userId`, `cents`, `seconds` | append-only; primary key `(holdId, userId)`; CHECK `cents >= 0`, `seconds >= 0`; at `COMMIT` a hold has none, or they add up to the `cents` it covers |

**`20261226090500_slice10_money_reads`** has no table. It adds one index each to `Statement` (on who is in its `document`), `Payout` (`userId`) and `MoneyHoldPart` (`userId`), which the Studio inbox reads by person.

- Every foreign key is `ON DELETE RESTRICT` and on a new table. Staff columns, `askId`, `wayId` (a `PayoutWay`, or a `RukenWay` on a cash-out), `refId` and `sourceId` are plain ids: a way is deleted at the purge, and staff leave.
- **Reused as they are**: `LedgerPeriod`, `JournalEntry`, `JournalLine`, `PlayDay`, `PlayDayRun`, `PoolRun`, `PoolShare` (`play` rows only) and `Statement`. Nothing is added to them but the one index on `Statement`. `JournalEntry.kind` uses the ten words it has: sales and memberships are `payment`; refunds `refund`; disputes `chargeback`; the pool `pool_share` and `pool_carry`; share-outs `release`; payouts and cash-outs `transfer`; payout fees `payout_cost`; holds and fixes `correction`.
- **`cents` is what was listed and `sentCents` what was sent.** The hash covers the first; the ledger, `send()` and every page after sending use the second.
- **A row changes only when its `state` moves**, in a forward-only table. So each look at a payout is a `PayoutCall` row and not a counter on the payout.
- **An older Worker is unharmed.** It knows none of the new tables, and writes none of the old ones. `hasMoney()` starts answering yes for people who are owed, which is what it is for.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/slice10_money_reads.sql`, `slice10_held_accounts.sql`, `slice10_dispute_fight.sql`, `slice10_money_out.sql`, `slice10_money_shares.sql` and `slice10_money_in.sql`, run in that order. Each is one transaction: `LOCK TABLE … IN ACCESS EXCLUSIVE MODE`, a `DO` block that raises `slice10 rollback refused: "<Table>" holds rows`, then the drops, with no `CASCADE` and no `IF EXISTS`. `slice10_money_reads.sql` only takes its three indexes off, so it has no rows to refuse. **But for that index, they never touch V1's money tables**, so after a first real entry the way back is the old Worker, not a rollback file: the journal keeps what happened.

**The Worker goes back first, then the tables.** From Unit J on the purge reads these tables on every run, also while money is off. With the tables gone first, every deletion would fail until the older Worker is up.

**Once real rows exist, no Worker from before Unit J runs with the purge job on.** That one knows none of these tables. It would delete someone who is still owed money, and leave their open asks, their way to be paid and their questions behind. Real rows begin with D3's shares. So going back stops at J, or the purge job is switched off first and stays off until J is back.

`tests/scripts/slice10-migrations.pg.ts` follows `slice9-migrations.pg.ts` step by step. Unit A writes it for the first two files, A2 adds the third to each step, I5 the fourth, and I4 the fifth. The sixth, which has no table, has a test of its own there:

1. Every migration up to `20261225100200_slice9_membership_money`, with rows in `User`, `Game`, `ExtraPurchase`, `MembershipCharge`, `MembershipRefund`, and V1's `LedgerPeriod`, `JournalEntry`, `JournalLine`, `PlayDay` and `Statement`.
2. The five files with tables. Every earlier table's columns, constraints, triggers and rows are unchanged.
3. The statement reader passes each file: creates only, each on a table the same file makes.
4. Each CHECK, unique key, partial index and deferred trigger refuses what it should: parts that miss by a cent, shares of 99, a second open ask, a second makers' run for a month, a second payout `sending` to one person, more sent than listed, a `reversed` on an odd turn, a way with both a token and an address.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on every append-only table; each move that 7.2 doesn't draw refused on `Payout`, and each like it on the others.
6. The older Worker's writes still go in, before the new tables and after them: a purchase, a payment and its refund, a hold, and the last write of a deleted account. They are SQL written out in the rehearsal. It doesn't run that Worker.
7. Each rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, the five rollbacks leave the schema equal to step 1; the migrations then run again.
9. A held lock on `User` makes the migration fail within 5 seconds and change nothing.

### 9.3 Leaving, purge and append-only

| Rows | When the person is purged |
|---|---|
| `PayoutWay` | deleted. It holds a wallet address or a bank token. One that a payout still `sending` may go to again is kept for that, 23 hours at most, and whatever ends that wait deletes it |
| `Payout` still `ready`, at day 80 | `left_out`, and its run ends if it was the last: `done`, or `stopped` when nothing on it was sent |
| `PayoutPerson` | deleted. The tax company keeps its own form |
| `StatementQuestion` they asked | deleted, with its answer |
| `ShareAsk` still `open` that names them | taken back, and its `SharePart` rows deleted |
| Older `SharePart` rows, `SplitVersion`, `SplitShare` | stay: who had what share is part of the books. The page shows `Someone who left` |
| `Statement`, `JournalEntry`, `JournalLine`, `PoolShare`, `PlayDay` | stay: ids only |
| `MoneyIn`, `MoneyBack`, `StudioLine`, `MoneyDispute`, `DisputeFight`, `MoneyHold`, `MoneyHoldPart`, `MoneyHoldCover`, `MoneyHoldAccount` | stay |
| Every other `Payout`, `PayoutCall`, `PayRun` | stay. They hold no bank number and no address |
| `MoneyLeaving` | stays, so no later month pays a studio for days after they left |
| `MembershipStart.broughtByUserId` | stays, for both sides |

`mayGo` deletes these when it says yes, before any file goes. `closeMoney()` deletes what is left of them inside `finishDeletion()`, after the `User` lock Slice 9 gives it and the ledger's, and before the tombstone. **It ships (Unit J) before any unit that lets a person write a row it must clean**: J merges before D1, E1 and F2. **J also widens `hasMoney()`** in `src/features/accounts/repository.ts`, which says whether an account has anything to do with money. Today it counts a payer and a journal line. It must count a share in someone else's studio and a saved way to be paid too, because someone may have either before their first cent. The rows of `20261226090100_slice10_money_shares` are the first real ones in production, from Unit D3 on, so from then its rollback refuses and undoing it is the owner's word (Gate 4).

### 9.4 The preview seed

`scripts/seed-money.ts` **(new)**, called by one line in `scripts/seed-preview.ts`, on accounts of its own. It goes through `postEntry()`, so a seeded ledger adds up or the seed fails.

- **Unit L**: a studio of two people at 60 and 40, with two final months and one closed one; one shared by ten; two of one person each, one of whom owes; a maker with nothing yet; payments, a refund, a fix, an open share ask and a brought fan; an open dispute, a held share, August's payday with one payout still `sending`, and someone for each `payState()` a row can make. The screens of F1, E2 and the staff's rooms need them before M.
- **Unit M**, once the code that posts them has merged: a payday with `paid`, `failed` and `returned` payouts, a question waiting, and Ruken's bank with one cash-out that arrived. The payday is September's, because August has its run, and it was stopped half way: Lantern and Wilhelmina are left out and still owed theirs, so a preview can start a new list. Three new people share a new game for it, so nobody from Unit L changes. It leaves Kite's payout as it is.
- **All of it is in the one transaction of Unit L, with that one mark**, and Unit M has none of its own: no preview had Unit L's part yet. The cash-out goes before October closes, so it makes no month. $67.16 is ready after it.
- **What the seed loads must run in plain Node**, which takes out types and nothing else. So an error class there writes its fields out, and what `store/looks.ts` writes is written by hand. `tests/scripts/seed.test.ts` starts it that way.
- **It doesn't go stale.** Its months are fixed, in the past, and it only inserts. It never makes the current month.
- **No journey presses Final, a hold, a payday's yes, a fix or a cash-out on the shared preview, and none answers Kite's open ask about shares or takes it back.** They change the whole preview's books, or end the only open ask there is, and can't be undone. They are proved in Postgres tests on their own databases, and drawn in stories.

## 10. Feature architecture, layers, words, rules and security invariants

```text
src/params/month.ts                             new
src/features/money/                             new
  money.ts, money.browser.ts
  ports.ts         the three ports
  answers.ts       what a provider answered, read with zod
  adapters.ts      takingsOf, payoutsOf, taxFormsOf, moneyOn, and off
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

**Every name this slice adds.** The files in the tree, and the test, story and seed files that sections 9, 10 and 13 name; the twenty-three tables of 9.1 and an enum for each list of words there; the powers `money_see`, `money_hold`, `money_move` and the rooms `money` and `money_held`; and the functions `postEntry`, `lockLedger`, `postPayments`, `postRefunds`, `takenFrom`, `releaseLater`, `rollUpPlay`, `closeMonths`, `checkMonth`, `makeFinal`, `sharePool`, `studioTotals`, `statementOf`, `sharesFor`, `payState`, `wayFor`, `askForPayday`, `askAgain`, `buildPayday`, `approvePayday`, `stopPayday`, `peopleOwed`, `whoIsPaid`, `notChecked`, `sendNext`, `payoutsDue`, `setAside`, `settlePayout`, `endHour`, `tryAgain`, `dropWays`, `movePayout`, `payHour`, `lookUpPayouts`, `keepLook`, `payoutsOut`, `payoutsEnded`, `movesTo`, `notFound`, `askAbout`, `standsAt`, `writtenProblem`, `movesWritten`, `lastSearch`, `stillWritten`, `doubtsPaid`, `unexplained`, `coinflowSaid`, `lostPayouts`, `lostPays`, `pressPayout`, `saidAsks`, `saidOf`, `saidOver`, `enterSaid`, `holdMoney`, `endHold`, `postDisputes`, `fightDispute`, `settleFight`, `unknownFight`, `claimFight`, `endFight`, `keepFight`, `canGiveBack`, `agreeToGiveBack`, `giveDisputeBack`, `endLostDays`, `fixProblem`, `addFix`, `notSettled`, `settledAs`, `settledOf`, `stillOdd`, `mayGo`, `closedMonths`, `monthDue`, `lastCheck`, `finalLooks`, `finalStops`, `payoutsWith`, `closeRoom`, `closeRow`, `checkTheMonth`, `askForFinal`, `saveBooks`, `countBooks`, `bookPages`, `finalAsks`, `finalWith`, `agreedCheck`, `booksIn`, `listsRefused`, `keepMonthCheck`, `takeMonth`, `closeMoney`, `stopSelling`, `freshCode`, `askAboutMoney`, `isMoney`, `booksOf`, `monthsAt`, `anyPaid`, `wentOf`, `rukenMoney`, `poolOf`, `bringerOf`, `rukenReady`, `takeShareChange`, `splitsOf`, `askForShares`, `answerShares`, `shareAskFor`, `studioShares`, `sharedWith`, `publicSplit`, `everyoneOwed`, `everyoneHeld`, `leftOf`, `newWallets`, `bigPays`, `youngShares`, `asksAbout`, `askAboutWallet`, `keepWalletAsk`, `askToConfirm`, `whoRoom`, `whoRow`, `paymentCase`, `paymentRoom`, `takingsOf`, `payoutsOf`, `taxFormsOf` and `moneyOn`.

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
5. The fakes are imported only by `adapters.ts`, behind `root.auth.production`. `tests/features/money/adapters.test.ts` asserts `off` for all three.
6. No `.ts` file under `src/features/money/` calls `fetch`, or imports `coinflow.ts` or anything that signs for a wallet.
7. Money is whole cents: no `parseFloat`, `toFixed`, or `/ 100` under `src/features/money/` but in the one function that writes an amount, and the ones in `sums.ts`.
8. `address` and `token` of a way are read only in `store/ways.ts`, `store/payday.ts` and `store/fake-rows.ts`, and the staff list gets the last four letters.
9. No file under `src/features/staff/money/`, `src/routes/staff/money/`, `src/routes/staff/money-held/` or `src/routes/api/staff/money/` reads `solo`.
10. No file a browser loads imports `zod`.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **Every entry adds up to zero, and every fact is posted once.** The database holds both.
2. **What is owed to makers can't be spent by Ruken**: it is in other accounts, and the cash-out sum doesn't read them.
3. **No amount comes from a browser**, but the cash-out and a fix, and both are checked on the server against the books.
4. **One key for one payout, for ever.** The key is the row's id. A new payout is made only after the old one's money came back.
5. **`sending` ends only on the provider's word**: its answer to the first call, its search, or its written answer, entered by two people (7.4). No wait ends it without asking, and silence never ends one whose key was `seen`.
6. **Two people for money that leaves**, by `StaffAsk`: the server refuses the asker's own answer while anyone else on staff could give it (8.4). Only an owner who is truly alone answers their own, and the line says `done alone`. Once there are two, nobody's press alone pays themselves.
7. **A fresh code for the same presses**, used once. Wrong ones count with the staff door's, and five lock both.
8. **A list can't change between the ask and the yes**: a hash of who, how much and where.
9. **Production sends nothing, posts nothing and shows no way to add a bank.** `off` answers before a query. The pay pages, their commands, and every page and command of the staff money rooms answer `404` there. Shares and the split page open there on one date of the owner's, and Bring a fan on another. While nobody pays, they hold no money and no amount.
10. **A person sees only money they share**, by a query on their own id. A studio's statement goes to its maker and to those with a share in that month. Everyone else gets `404`. Why someone's pay waits is told to them and to staff, never to the others in a split.
11. **The split page never holds an amount**, or the name of anyone else under 18. (Its own maker's name is in the address, and their profile's rules decide who can open it.)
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
| `data-pay-way` | `pick` (a bank, and its form isn't open yet), `is-it-you`, `form`, `address`, `twice`, `checking`, `saved`, `down`, `failed` |
| `data-fans` | `none`, `some` |
| `data-when`, `data-agrees` (staff, Close a month) | `open`, `closed`, `final`; `true`, `false`. An ask that waits is a card on the page |
| `data-cash-out` (staff) | `none`, `asked`, `next`, `gone`, `paid`, `failed`, `returned`, `less`, `way`, `stopped` |
| `data-payday`, `data-payout` | `not-yet`, `ready`, `asked`, `approved`, `sending`, `short`, `stopped`, `done`; `asking-coinflow`, `asked`, `arrived`, `not-sent`, `came-back`, `changed` for one nobody can explain |
| `data-held`, `data-dispute` | the id of what is held; the state of a dispute |

### Keys, the pad, layouts and engines

- Four layouts in design order: 820x1180, 360x640, 844x390, 1440x900, in Chromium and macOS WebKit. A statement is one column of lines at 360, with the cents always in view and no sideways scroll.
- Amounts line up on the right. A minus is a minus sign and never only a colour.
- Keys and pad work every page, with the library's own fields. The provider's frame is theirs; Tab goes in and out of it. `Close the form` is the way out, by keys, pad or touch. Escape isn't: pressed inside the frame it never reaches our page, so it does nothing outside it either.
- A 40-letter studio name, `$100,000.00`, and ten people in a split fit at 360.

### Budgets

| Page | Today | Limit | How |
|---|---|---|---|
| `/feed` first load | 152,796 B on `main` | 153,600 B (unchanged) | Rule 2. No unit touches a file the feed loads. Each unit's build prints the number; the expected change is 0 B |
| `/g/[slug]`, `/play/[slug]` | Slice 9's limits | the same | No unit touches them |
| `/join` | measured by Unit G on `main` | that number plus 500 B | The maker's line comes from the server, and its words from the route's own area |
| Money pages | — | `/studio/money`, and a statement, each at most 20,000 B over `/studio` | Unit F1 measures `/studio` first |
| `/jobs/money` | — | one month's final under 20 seconds with 500 studios and 50,000 play rows, on the test database | `.pg.ts`, in Unit L; a longer time means splitting the job, not a bigger limit |

## 11. Acceptance criteria

1. The month in 2.4 comes out to the cent from rows, through the job, the check, final and a payday, and the ledger adds up to zero at each step.
2. For 10,000 made-up months, the statements plus Ruken's part plus fees and tax equal what came in, and no cent is lost or made.
3. The same purchase, charge, refund or dispute seen twice, by two jobs at once, or after a crash is one entry.
4. A payment that comes in after its month closed counts in the open month. One whose fee isn't known counts nowhere until it is, and is shown.
5. A refund takes back what each side got, and a fan's part with it. A refund and a lost dispute on one payment, in either order, cost the maker once. A lost dispute that is reversed gives each side back what it lost, to the cent, and one won, lost, won and lost again posts each turn once.
6. A month can't go final early, out of order, with a difference, with an old check, or with one person while someone else could say yes. A payout `sending` for over a day, one that is `stuck`, and a payment waiting under 14 days for its fee are named and don't stop it. A gap that isn't a whole such payout with its fee stops it, and so does a cent more than the waiting payments' price.
7. A final statement can't be changed by any code path, and a fix shows on the next one with its reason.
8. Shares change only when everyone old and new has said yes, from the next month, also when the last two yeses come at once or midnight falls between them. Someone who never made a game finds their ask from the Studio's home.
9. Each paying member's part of the pool goes to the games they played, by their own hours; money with no hours behind it goes by everyone's. The pool counts only paid members' hours, at most 3 a day for each game, and none by staff, makers on their own games, or testers. A payment for longer than 31 days reaches no pool, and no one's pay, before its last day has passed, then follows that member's hours over all of its days; taken back before then, neither it nor its hours ever moved a cent.
10. A fan counts only on a first membership, for 12 months from their first payment, and never for the maker themselves.
11. No way to be paid is added or changed without the password or a texted code. One added on the 10th or later isn't used until the next payday.
12. A payday needs two people and a fresh code from each. Nobody's press alone pays themselves, but for an owner who is truly alone: an Owner with one Money person on staff is refused their own `Sure?` on every money ask. Five wrong codes lock the presses and the door.
13. For each row of 7.5 and 7.6, with a provider that counts what it sends, one person gets one payout for one payday, or none.
14. A lost answer is looked up. A second send uses the same key. No code path makes a second payout while one is `sending`, a key that was `seen` is never settled by silence, and a refusal of the second call never settles the first. A payout whose first call was refused never ends `paid` unless Coinflow later says `completed`, or answers in writing that it arrived. A written answer stays while Coinflow's search says the same, and is refused when the payout or the search has changed between the two presses.
15. A payout that comes back, or is called failed, before or after we saw `paid`, is owed again once the money is back; its way isn't used until the person fixes it, and the next payday pays it.
16. A yes before the 15th, or the switch off and on again, loses nobody their pay. Stop and a No free the month for a new list. A suspension stops a payout that has not started, and a hold on part of the money sends the rest. Every state in 7.5 ends, and every answer the provider can give in every state has one result.
17. A dispute is given back only after both people and both codes are checked, and never by one of them. Held money is said plainly to the maker, goes to the pool or the person with two yeses, and never exceeds what is still owed.
18. A maker who leaves gets their last pay before their account is deleted, or the reason why not, and the purge never waits over 80 days. No file of theirs goes before the purge may go.
19. A maker under 18 sees all of it and is not paid, and the others in their split are told only that their share waits.
20. Ruken's cash-out can't be more than its own part, whatever the open month did before the ask, the yes or the send.
21. The public split page holds no amount in its page or data, and no name of anyone else under 18.
22. In production's `root`, both jobs answer `idle` with no query, and no path writes a money row. The maker's Money page is `404` while both `SHARES_SINCE` and `FANS_SINCE` are `null`, and says `No money yet` from the first of the two days on; `/studio/money/statements…`, `/studio/money/pay…`, `/studio/money/tax`, `/api/money/{sure,pay,tax}`, `/staff/money…`, `/staff/money-held…` and every command under `/api/staff/money/` answer `404`, no text is sent, and no staff room list names a money room. The delete card is today's for anyone. While `SHARES_SINCE` is `null`, asking for shares and `/@…/money` answer `404` there, and nothing links to them. While `FANS_SINCE` is `null`, `/join/@…` and `/studio/money/fans` answer `404` there, a join keeps nothing of who brought anyone, and no page speaks of it. The Privacy page has `Who shares your studio's money` from the day `SHARES_SINCE` names and `Who brought you` from the day `FANS_SINCE` names, word for word as approved, and no line about Coinflow, tax or payouts.
23. Each migration runs on a copy with rows and rolls back empty; each rollback refuses with rows.
24. Every new page passes axe, keys only and pad only, at four layouts in both engines, and every budget holds.

## 12. Plan: ordered PR-sized units

```mermaid
flowchart TD
  A[A Database: money in, shares] --> A2[A2 Database: money out]
  A2 --> B1[B1 Folder, ports, fakes]
  B1 --> W[W Words]
  B1 --> B2[B2 Sums, dates, rates]
  B2 --> B3[B3 The month, worked out]
  B2 --> C1[C1 The ledger and money in]
  C1 --> C2[C2 Play days and closing]
  C1 --> J[J Leaving]
  W --> J
  J --> J2[J2 Most of an account goes at the first no]
  J2 --> M
  J --> D1[D1 Shares: server]
  B3 --> D1
  C2 --> C3[C3 The check and final]
  D1 --> C3
  D1 --> E1[E1 Ways to be paid: server]
  C3 --> L[L The preview seed]
  E1 --> L
  L --> C4[C4 Disputes and fixes: server]
  C4 --> H1[H1 The payday list]
  H1 --> H2[H2 Sending]
  H2 --> H3[H3 Looking again]
  L --> F1[F1 Money and a statement]
  F1 --> D2[D2 Shares: the answer]
  D2 --> D3[D3 Shares: the ask, the split page]
  D3 --> E2[E2 Ways to be paid: screens]
  E2 --> G[G Bring a fan]
  C4 --> G
  G --> F3[F3 The file, the Store room]
  L --> I1[I1 The door and Ruken's money]
  I1 --> I2[I2 Close a month]
  I2 --> I5[I5 Disputes and a fix]
  C4 --> I5
  I5 --> I4[I4 Held money]
  I4 --> I3[I3 Payday]
  H3 --> I3
  I3 --> I7[I7 Who can be paid, one payment]
  E2 --> I7
  I7 --> I6[I6 Ruken's cash-out]
  I6 --> F2[F2 Questions]
  F3 --> F2
  F2 --> K1[K1 The Studio inbox]
  F2 --> K2[K2 The terminal and MCP]
  K1 --> M[M Close]
  K2 --> M
```

**Three lanes**, after A, A2 and B1 in a row. Lane 1, the books and payday: B2 → C1 → C2 → C3 → L → C4 → H1 → H2 → H3. Lane 2, the makers: W, B3 → J → D1 → E1, then from L on F1 → D2 → D3 → E2 → G → F3. Lane 3, Ruken, from L on: I1 → I2 → I5 → I4 → I3 → I7 → I6 → F2, then K1 and K2, and M last. J2 fits in any lane that is free after E1, and is in before the owner's "real payouts" card. At most three PRs are open at once.

**Nothing reaches people half built.** `main` deploys by itself, so:

- A server unit with no screen exports functions and no address (section 1).
- The books come before the screens that show them, and F1 brings the first link to `/studio/money`. Each later page adds its own row there.
- **Nothing can be asked before someone can answer it.** F2 ships the Ask button and the staff's room for it together, and I7 asks someone to confirm a wallet only after E2 lets them.
- **Nothing can be paid before it can be stopped.** H1, H2 and H3 have no press. The hourly job finds no approved run until I3 ships start, yes and stop in one PR, with the `payouts` switch. H2 alone would leave a lost answer unlooked at, and nothing can be sent until H3 has merged.
- J comes before every row it cleans.
- **A Privacy line and what it describes are one PR.** D3 brings everything that line names at once: asking, the percents, who said yes, and the public page. D2 before it brings only the page where someone answers, and nobody can have been asked, so its address answers `404` for everyone. G does the same for Bring a fan. How you're paid shows only while the payouts port is not `off`. So no page describes something that isn't there, and nothing is stored that no page describes.
- **D3's gate and G wait for the owner's date** (section 15). D3 merges shut, so the lane behind it doesn't stand still. The owner is told when G's review starts and says yes on the day it merges.
- F1 draws held money and a paused payday from the first day, though nobody can hold or pause until I4 and I3.

### What each unit builds on in Slices 8 and 9

**Slice 10 starts when Slice 9 has merged.** The owner's rule is "independent items of the same slice only, never items of another slice" (line 372), in order "strictly" (line 5), and the queue row says the same. Starting a unit earlier needs the owner's word.

| Unit | Slices 8 and 9 | What it uses |
|---|---|---|
| **A, C1** | 9 A, E1, I2 | the migrations it follows; `ExtraPurchase`, `MembershipCharge`, `MembershipRefund` |
| **B1** | 9 B1, M3 | `tests/architecture.test.ts` with `store` in it |
| **J** | 9 J, I1 | `finishDeletion()` with the `User` lock; taking a leaver's extras out of the store: `stopSelling()`, which lives in accounts |
| **E1** | — | `credentials.ts`, on `main` |
| **G** | 9 I1 | `src/features/membership/repository.ts` |
| **F3** | 9 K2, N | `StoreRoom.svelte`, `NumbersRoom.svelte` |
| **I1 to I7, F2** | 8 C, G, J, K, L; 9 O | the staff shell, `WhyGate`, `StaffAsk`, `switches()`, the tick, `/staff/set-up` |
| **C4** | 9 I2 | ending a membership after a lost dispute, as a refund does |
| **K2** | 9 M2, N | `packages/ruken/`, `src/routes/api/v1/` |
| **L, M** | 9 B2, P | the seed files, `plan.md` and the feature map |

### The units

Sizes are changed lines, estimated, tests and stories included. **No unit goes over 950**; one that would is split where the last words of its size say. They were measured against Slice 8, whose 24 tables took 502 lines of SQL, 168 of rollback and 621 of rehearsal: that is why the database is two units here. V1's tests for the parts carried over are long, so B2 and B3 bring the ones that fail for a real reason, not all of them.

| Unit | What | Merges after | Size; split if larger | Proof |
|---|---|---|---|---|
| **A** | The first two migrations, their part of `prisma/schema/money.prisma` and the relation fields, two rollback files, `slice10-migrations.pg.ts`. No code reads any of it | — | 850; shares apart | the nine steps of 9.2, on ten tables |
| **A2** | The third migration, its schema, its rollback file and its part of the rehearsal | A | 800; schema apart | the nine steps again, with all three; every move of 7.2 allowed and every other refused; more sent than listed refused |
| **B1** | The feature folder: both barrels whole and every file empty; `LAYERS`, `BARRELS`, rules 1 to 9; `ports.ts`, `adapters.ts` with `off`, the three fakes and the rows they answer from; `month.ts` in `src/params` | A2 | 770; fakes apart | production's three adapters are `off`, and so is `moneyOn`; each fake answer by its token, `seen`, `stuck`, a return before `paid` and a `failed` after it too; each rule under its mutation |
| **W** | Both words areas, whole | B1 | 450 | the shape tests; no words area in the feed's first load |
| **B2** | `sums.ts`, `calendar.ts`, `rules.ts`, carried from V1 | B1 | 700 | the twelve prices at fees first: nine equal to the list, one a cent more, two a cent less; leftovers and ties; a below-zero total; both clock changes; payday on a Saturday, on Presidents' Day and in a leap February; a begun month's rates can't be edited |
| **B3** | `month.ts`, `split.ts`, `pay-state.ts`: pure. | B2 | 880; pay-state apart | the month of 2.4 and the year of 2.6; 10,000 random months lose no cent; V1's own cases; a member who played nothing, only a held game, or paid twice; money carried in above zero, and below it with a game that has hours and no payment behind them; the two tables of decision 3 come out as printed; every row of 6.4 and its order; an empty, a zero and a below-zero pool; fans' part over the pool, with a tie |
| **C1** | `store/ledger.ts`, `store/incoming.ts`: payments and refunds; `daily.ts`, `/jobs/money` and its line in `worker.ts` | B2 | 920; refunds apart | `.pg.ts`: twice, two at once, a stop between any two steps, an unknown fee, a refund on the same day as its payment, one before it, a wrong amount, a late one, a yearly payment that reaches no pool; `off` makes no query |
| **C2** | `store/play-days.ts`; closing in `store/months.ts`, and `poolOf` there: each payment's part with its member's hours, and everyone's; `releaseLater` in `store/incoming.ts` | C1 | 880; the release apart | `.pg.ts`: two tabs, midnight, staff, a tester, a free member; 40 days behind; two jobs at once; a month doesn't close with a day missing; a yearly payment on its last day, the day after, with a clock change inside its 31 days, with a dispute open, and refunded in its twelfth month after a year of heavy play, which moves nobody's cent; a payment given back before and after its month |
| **J** | `store/leaving.ts` with `mayGo` and `closeMoney`; the purge of 9.3; both callers of `purgeOne()`; the line on the delete card | C1, W | 860; card apart | `.pg.ts`: owed and payable, owed with no way, a way the bank refused, a share in someone else's studio, a payout at each state of 7.2, a checkout still `paying`, day 80; **no file deleted while the answer is no**; a purge against the daily job, a payout and a share's last yes, with no deadlock; nothing personal left; with `off` and no row, today's purge and today's delete card unchanged; the card for someone owed, someone who earned this month, and someone with neither; with `off` and a share or an open ask, those cleaned; a sale between the two asks, and a file that fails and then a sale, both end deleted; a maker who can't be paid is kept until a shared or played month is final, and never past day 80; today's purge suites pass with `off` |
| **J2** | **Most of an account goes at the first no.** Today someone who waits for a last pay stays whole for up to 80 days. With J2 the first no deletes what paying them doesn't need: photo, banner, page, links, handle, reviews, talks, messages, help threads, follows, friends, saves, wishlist, tastes, achievements, age-check attempts, parent asks, GitHub, email and phone. What is needed to pay stays until they are paid: the account and its name, the birthday, a hold, the ways, the check and tax states, and the money rows. Their games stay as 8.3 says. The purge's own steps are used, in two parts, and a second run of the first part changes nothing. The card and the `When you leave` Privacy line then say so. **In before any provider is turned on** | J, E1 | 700; the card and words apart | `.pg.ts`: after the first no nothing in the list is left, and the pay still goes out; a locked file stays; a file that fails, then the next day; the number and email are free for someone else; what is left goes at the yes; with `off`, today's purge |
| **D1** | `shares.ts`, `store/shares.ts` | J, B3 | 700 | `.pg.ts`: the last two yeses at once, a yes against a take-back, midnight at a month's end, a changed answer, someone who left or blocked, 99 and 101 |
| **C3** | `checkMonth`, `makeFinal`, `store/statements.ts` | C2, D1 | 950; check apart | `.pg.ts`: each refusal of 3.5; a payout `sending` for an hour, and for two days; $1,862 `sending` and $500 missing is a difference, and $1,862 with its fee isn't; two `sending`, one gone; one `stuck` that is back, and one that isn't; a payment with no fee for 13 days, and for 15; a cent more than its price; a payment whose fee was its whole price, which has no entry; a refund on the 9th, between closing and final, which stays in its month's shares and makes no fan's part; a refund with no fee for 13 days, which is named and lets the provider's sum be lower by exactly its price, a cent less than that, and one for 15 days; a bill still owed; a stop after each step leaves nothing; two presses; a late refund against final; the ledger equals the statements |
| **E1** | `ways.ts`, `store/ways.ts`; the `pay` proof in `credentials.ts` | D1 | 800; proof apart | `.pg.ts`: no proof, an old one, another session's, another purpose's; the 10th at midnight; a refused way; the provider down; a bank form finished twice, and late; a bank with three rows that is refused; a refused bank and a form left unfinished, with a newer wallet and with none, and then the press that tries it again |
| **L** | `scripts/seed-money.ts`, its line and its two seed tests: Unit L's part of 9.4, which adds a month's rows before that month goes final; the time budget of section 10, in a `.pg.ts` of its own | C3, E1 | 640 | a final month inside its budget; the seed twice gives equal rows; the ledger adds up; no seeded month is the current one |
| **C4** | `disputes.ts`, `store/disputes.ts`, `store/fixes.ts` | L | 930; fixes apart | `.pg.ts`: every box of the table in 8.1; opened, won, lost, given back; **a wrong second code, and a stop after the yes, each before the provider is asked**; lost then reversed gives $3.19 back on a $4.99 sale; won, lost, won, lost; lost after a refund, and refunded after a loss, each then reversed, with no `MoneyBack` row for the second; lost and reversed while the payment waits in `membership:later`; a dispute for a payment not posted yet writes no row; a membership ended in its own transaction, and again after a stop; a fix each way and for nobody; a sale of a maker past their last day, lost while more, less and nothing is still owed, and lost once they are gone (proposed, decision 49); an `unsure` answer changes nothing |
| **F1** | `/studio/money` and the statement; the Studio home's row, for everyone 4.1 lets in; consent routes | L | 860; statement apart | stories of each `data-money` and `data-pay`; another's statement is `404`; someone only an open ask names gets in, sees no amount, and is out again when it is taken back; someone else's state reaches a sharer as one of two words, read from the page's data; `off` shows no way to add a bank; journey |
| **D2** | The page where one ask is answered, with old and new side by side, and its command, which refuses a closed or held account itself, because `answerShares()` doesn't look. It takes the ask's row and no person's: whoever closes an account ends their open asks under that same row, and a yes counts for nothing while someone in the ask is closing theirs | F1 | 480 | a yes while one of them is asking to leave; stories for asker, sharer and someone losing a share; `404` for a stranger, and for everyone while nobody has asked; two devices |
| **D3** | Who shares it, and asking; the rows on Money, with an ask that waits for you first; the asker told when someone in an open ask closes their account; the public split page and its consent route; **the Privacy line `Who shares your studio's money`, word for word**; one gate for all of it, shut in production until the owner's date (section 5); `signed.test.ts`' first test on dates of its own | D2 | 820; split page apart | journey with two people, one of whom never made a game, and one no (they find the ask from the Studio's home); the gate shut by default; no amount in the split page or its data; under 18, blocked, no page; the approved line compared letter by letter |
| **H1** | `buildPayday`, `approvePayday`, `stopPayday` in `store/payday.ts` | C4 | 900; stop apart | `.pg.ts`: every `payState()` on one list; two presses; a list changed before the yes; the asker's own yes refused unless `alone`, and then with their own payout on the list; a No, a take-back and a Stop each free the month; a new list closes last month's; money short; one person in three studios; a leaver's list keeps back what open months already take from them (proposed, decision 49); **an account deleted while the provider answers about its ID check: the save looks in its own transaction whether the account is deleted, and then writes nothing** |
| **H2** | `payday.ts`, `sendNext`, `settlePayout`; `/jobs/payouts` and its line in `worker.ts` | H1 | 800; settling apart | `.pg.ts` with a provider that counts sends: **a yes on the 11th, and the switch off then on, send everyone once**; $412 held out of $1,862 sends $1,450; a refused way, a suspension and a wallet to confirm between list and send; each first answer; a leaver whose fan is refunded between the list and the send, who is sent that much less (proposed, decision 49); a stop and the switch against a send; no lock held during a call |
| **H3** | `lookUpPayouts`, second tries, walking the moves, `coinflowSaid`; a different Coinflow number for a payout that already has one goes in `PayoutCall` | H2 | 950; `coinflowSaid` apart | **a payout that turns out to have been sent is written down for someone who is leaving or gone too, as the money really left, and a way that is gone is no error**; every box of the four tables of 7.5, and every row of 7.6; **the bank token of someone who was deleted while their payout was `sending` is gone once it ends, however it ends**; **a payout the first call refused, whose row then reads `failed` with no return field, stays `failed`**, and one whose row reads `pending` is `sent` and not `paid`; `paid` then `failed`; `returned` then `paid`, twice over; **a written "never sent" while the search goes on saying `sent` for 30 days, and one where it changes between the two presses**; `came back` marks the way; a day of `down` is no answer; `seen` then 48 hours of `none` stays `sending`; a second call told `short` after a first that went through; a return before `paid`; a `failed` one that arrives, then comes back; a thousand random orders of crash, retry and late answer, after which every payout has ended or waits for Coinflow's written answer |
| **E2** | How you're paid, add a bank or wallet, the tax form, and their commands; its Privacy line | D3 | 930; tax apart | stories of each `data-pay-way`, a bank that said no and `Try this bank again` among them; the address shown twice; the provider down and back; **with `off`, `404` on every pay address, no text sent**, no Privacy line, which is why the Privacy page gains a server load; journey for each kind |
| **G** | The link page, `/join/[handle=at]`, the three columns, `store/fans.ts`; the row on Money; the owner's line for makers; the split page's sentence; **the Privacy line `Who brought you`, word for word**; the gate, shut in production until the owner's date (section 15) | D3 | 820; join apart | `.pg.ts`: a first membership, a second one, the maker's own, a gone maker, V1's members; a maker's address nobody has; the approved line compared letter by letter; the address after signing in; `/join`'s stories unmoved but the line; both budgets; journey |
| **F3** | A statement's file; `to you` in the Store room and `You earned` in Numbers | G | 480 | a name starting with `=`; a sharer with no share sees no amount |
| **I1** | The powers, both rooms, the `money` tick; `freshCode`, and the asks route for money kinds, with `atWork` to say who is alone; `/staff/money`; `CodeBox.svelte`; both rooms' names in the staff words | L | 880; `/staff/money` apart | each job against each address; **an Owner alone, with a Lead, with a Money person, with someone ticked `money`, with one paused**; five wrong codes on a press lock the door too; the count kept when the press fails; sums equal the ledger; with `off`, `404` for every staff money page and command, and neither room in the list; stories |
| **I2** | Close a month: check, final, past months, the file of the books | I1 | 800 | the ask and its answer through `StaffAsk`; an Owner with a Money person refused their own; a difference and an unsure amount drawn; the 9th; `409` when the check is old; stories |
| **I5** | Disputes, one dispute, a fix line | I2, C4 | 860; fix apart | an answer too late; a give-back that needs two, one with a wrong second code, and one whose dispute has ended; a fix with one person and a code used twice; an Owner with a Money person refused their own; stories |
| **I4** | `holds.ts`, `store/holds.ts`, Held money and the plays behind it; a hold leaves out anyone whose part is 0 | I5 | 900; plays apart | `.pg.ts`: a part by ticked accounts; more than is owed; a hold after some was paid, one on money that came back, and one after a fan's payment of that month was given back later, which finds 1,540 / 822 / 2,103 again; a refund on the 9th, before final, by the same cut-off as C3; fake to the open month; two ends at once; a Checker opens the room, holds, and can't let go; an Owner with a Money person refused their own; the maker reads the reason |
| **I3** | Payday: start, yes, stop; the card for a payout nobody can explain; the `payouts` switch | I4, H3 | 930; the switch apart | the press manifest; an Owner with a Money person refused their own; an owner truly alone is paid too, and the record says `done alone`; stop in the middle; the switch both ways; `Ask Coinflow again`; the three written answers, with two people, and a `409` when the search changed; stories of each `data-payday` and `data-payout` |
| **I7** | Who can be paid, asking someone to confirm a wallet, `Look at these first` on Payday; one payment, and the links to it | I3, E2 | 850; payment apart | the counts equal the list; a confirm that is asked, answered and in time; the three queries; the payment behind `WhyGate`; stories |
| **I6** | Ruken's cash-out, what is kept back, where it goes | I7 | 850 | `.pg.ts`: more than there is; an open month that loses money before the ask, the yes and the send; two at once; an Owner with a Money person refused their own, and the owner alone; it goes through H2's one sender |
| **F2** | Ask and its answer, both sides, beside a statement's line and beside held money | I6, F3 | 750 | 90 days to the day; ten a day; one answer; a stranger's statement; journey from ask to answer |
| **K1** | Money rows in the Studio inbox: a final statement, paid, bank said no, a changed way, held, shares to answer, an answer; the count on the Studio home | F2 | 550 | each row once; nothing for someone with no share; nobody told of another's reason; paging unmoved |
| **K2** | `ruken money`, `money statement`, `money shares`, `money ask`; `/api/v1/money…`; the MCP twins | F2 | 650 | a key sees only its owner's; no command, route or tool changes shares, a bank or a tax form; the pack and golden tests |
| **M** | Unit M's part of the seed and the journey that needs it; the help answer `When do I get paid?`; the Privacy lines read once more, with no legal date moved; `features.md` whole; `plan.md` ticks; `map/studio.md`, `map/staff.md`; section 13 in full | K1, K2 | 850; the seed apart | the seed twice gives equal rows; every journey on a line; `signed.test.ts` untouched and green |

Thirty-five units, about 28,000 lines.

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice10-migrations.pg.ts` | A, A2 |
| `tests/architecture.test.ts`; both barrels; `ports.ts`, `answers.ts`, `adapters.ts`, the three fakes, `store/fake-rows.ts`; `src/params/month.ts`; `zod` in `package.json` and `pnpm-lock.yaml` | B1 |
| `src/lib/words/money/`, `src/lib/words/moneydesk/` | W; a later unit changes a word only with the review saying so |
| `sums.ts`, `calendar.ts`, `rules.ts` | B2 |
| `month.ts`, `split.ts`, `pay-state.ts` | B3 |
| `store/ledger.ts` | C1 |
| `store/incoming.ts` | C1, C2, C4 |
| `daily.ts` | C1, C2, C3, C4, H3 (the daily looks, and a way kept past the purge) |
| `src/routes/jobs/money/` | C1 |
| `cloudflare/worker.ts` (`JOBS` only) | C1, H2 |
| `store/play-days.ts` | C2 |
| `store/months.ts` | C2, C3 |
| `store/leaving.ts`; `src/features/accounts/repository.ts`, `deletion.ts`, `accounts.ts`; `src/routes/jobs/purge-accounts/`; the delete card in `src/features/accounts/`, `src/features/pages/HeldDelete.svelte` and their routes; `last-pay.ts`, `LastPayLines.svelte` | J, J2 |
| `shares.ts`, `store/shares.ts` | D1 |
| `store/statements.ts` | C3, F1 |
| `ways.ts`, `store/ways.ts`, `src/features/accounts/credentials.ts` | E1 |
| `scripts/seed-preview.ts` | J, L |
| `scripts/seed-money.ts`, `tests/scripts/seed.pg.ts`, `seed.test.ts` | L, M |
| `disputes.ts`, `store/disputes.ts`, `store/fixes.ts` | C4 |
| `payday.ts` | H1, H2, H3, I6 (a cash-out's own way and account) |
| `src/routes/jobs/payouts/` | H2 |
| `store/payday.ts` | H1, H2, H3, I6 |
| `looks.ts`, `store/looks.ts` | H3 |
| `src/features/studio/money/MoneyPage.svelte`, `src/routes/studio/` (but `…/statements/`), `src/features/shell/consent-routes.ts` | F1, D2, D3, E2, G, F2 |
| `StatementPage.svelte` and its route's `…/statements/` | F1, F3 (the file), F2 |
| `src/features/studio/StudioHome.svelte` | F1, K1 |
| `ShareAskPage.svelte` | D2 |
| `SharesPage.svelte` | D3 |
| `src/routes/api/money/shares/` | D2, D3 |
| `PayPage.svelte`, `AddWay.svelte`, `TaxPage.svelte`, `src/routes/api/money/{sure,pay,tax}/` | E2 |
| `fans.ts`, `store/fans.ts`, `FansPage.svelte`; `src/routes/join/`; `src/routes/api/membership/checkout/` | G |
| `src/features/membership/` | C4, G |
| `SplitPage.svelte`, `src/routes/[handle=at]/money/` | D3, G (its sentence) |
| `StoreRoom.svelte`, `NumbersRoom.svelte` and their loads | F3 |
| `src/features/staff/jobs.ts`, `store/access.ts` there; `src/lib/words/staff/`; `tests/features/staff/jobs.test.ts`; `RukenMoney.svelte`'s frame, `CodeBox.svelte` | I1 |
| `RukenMoney.svelte`'s list of rooms, `store/desk.ts`, `src/routes/staff/money/`, `src/routes/staff/money-held/`, `src/routes/api/staff/money/`, `src/routes/api/staff/asks/`, `src/features/staff/store/asks.ts`, `tests/features/staff/presses/money.ts` | I1, I2, I5, I4, I3, I7, I6, F2 |
| `MonthClose.svelte` | I2 |
| `Disputes.svelte`, `LossLines.svelte`, `FixForm.svelte`, `FixLines.svelte`, `store/odd.ts` | I5 |
| `DisputeCase.svelte` | I5, I7 (its link to the payment) |
| `holds.ts`, `store/holds.ts`, `HeldMoney.svelte`, `HeldPlays.svelte` | I4 |
| `Payday.svelte` | I3, I7 |
| `/staff/set-up` | I3 |
| `WhoCanBePaid.svelte`, `PaymentPage.svelte` | I7 |
| `cash-out.ts`, `store/cash-out.ts`, `CashOut.svelte` | I6 |
| `questions.ts`, `store/questions.ts`, `MoneyQuestions.svelte`, `src/routes/api/money/questions/` | F2 |
| `src/features/studio/StudioInbox.svelte`, `src/routes/make/inbox/` | K1 |
| `packages/ruken/`, `src/routes/api/v1/money/` | K2 |
| `docs/superpowers/features.md` | **the one exception**: each unit with a journey, under its own sub-heading; M reads it whole |
| `src/features/pages/long-read.ts`, `src/features/pages/legal/` (but `signed.ts`), `src/lib/words/legal/`, `src/routes/privacy/` | D3, E2, G, M |
| `src/features/pages/changed.ts` (`PRIVACY_CHANGED` only), `src/features/pages/legal/signed.ts` (`OWNER_READ` only), `tests/features/pages/signed.test.ts` | D3, G |
| `src/lib/words/site/`, the landing in `src/features/pages/`, `src/routes/+page.server.ts` | G |
| `src/lib/words/help/` and its article, `plan.md`, `map/` | M |
| `src/lib/words/en.ts`, `shape.ts`, `src/features/store/buying.ts`, `wrangler.jsonc`, `.github/`, anything else in `package.json` | nobody |

Every row but `features.md` is in merge order by the graph, so no two of its units are ever open at once. In `features.md` two units may be open together; each touches only the lines under its own sub-heading. Files under `src/features/money/` are named without the folder. A unit that finds it needs a file its row does not give it hands the change to the unit that has it.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline; limits before the transaction; `private, no-store`; no Prisma outside `store/`; layer direction; no word outside a words module; tests that fail for the right reason; no provider called while a lock is held.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A, A2 | creates only; parts that must add up; each move `Payout` may make; nothing on a V1 table | — |
| B1 | production's three adapters are `off`; each rule under its mutation; the feed's number unmoved | — |
| W | no word that promises a time or an amount; nothing in the feed's load | the words a maker reads when their pay waits |
| B2, B3 | who gets the odd cent, every time; whose hours a cent follows, and that no other rule is left;  the last hour of a month in Chicago; a tie | — |
| C1 | the lock first; the same fact twice; nothing posted with a guessed fee; `settle()` untouched | — |
| C2, C3 | nothing gets into a month after its check; what an unsure payout may and may not hide; all or nothing; the month goes final last | — |
| C4 | makers give one payment back once, and get it back once; only the provider's word ends a dispute; nothing asked of the provider before both codes are checked; no `User` lock under the ledger's | — |
| J | **no file gone before the answer**; no purge while money can still move; no purge that waits for ever; the order of locks | the delete card reads calm, and is today's while `off` |
| J2 | nothing goes that the pay needs, and nothing stays that it doesn't; a locked file is never deleted | the card says what goes at once and what waits |
| D1 | the ask's row locked before counting; next month by the server's clock | — |
| E1 | a proof tied to session, person and purpose; an address in no log | — |
| H1 | the hash covers who, how much and where; the asker's own payout; a month that can always get a new list | — |
| H2 | nothing that waits is marked `left_out`; the same key; the amount sent; no second sender | — |
| H3 | **every order of crash, retry and late answer**; `seen`; only the first answer taken at its word; an answer that takes back an earlier one; that a written answer lasts; that nothing is `paid` on less than `completed`; that each state ends | — |
| L | a ledger that adds up; nothing that expires | — |
| F1 | `404` for a stranger; no promise we can't keep while `off` | Money and the statement against `#money` and `#statement`; the fees line; long names at 360 |
| D2 | what each side may see; `404` until someone has asked | the ask against `#sharesyes`; plain to someone who has never seen one |
| D3 | the approved line, letter by letter, and nothing stored that it doesn't name; no amount in the split page's data; the date is the owner's | who shares it against `#shares`; the split page against `#splitview`, with its new sentence |
| E2 | `404` while `off`, and no text sent; the proof before any change; the frame's address from the server | the wallet's warning against `#addpay`; the address readable at 360 |
| G | the approved line, letter by letter; who the server says brought them; a first membership only; the date is the owner's | the join page with one more line; `#bringfan` |
| F3 | CSV cells; who may see an amount | the two rooms with their new number |
| I1 | **who counts as alone**; no page and no command while `off`; the wrong-code count kept when the press fails; each job against each address; the ledger as the only source | a number a new hire can read, against `#rmoney` |
| I2 | an old check; one transaction; `done alone` | the differences plain, against `#mclose` |
| I5 | a code used twice; the sign of a fix; two people to give back | one main action a screen, against `#disputes` |
| I4 | more held than owed; one account held twice; two ends at once | what a maker reads after each end, against `#heldpay` |
| I3 | no way to send but the job; stop against send; what the written answer may move | the two presses can't be mistaken for each other, against `#payrun`; the card for a payout nobody can explain is plain and calm |
| I7 | reasons reach staff only; no wallet asked about that can't be confirmed | the list against `#canpay`, the payment against `#pay1` |
| I6 | makers' money and what waits outside the sum; the sum worked out three times | what is set aside is as plain as what is ready, against `#rcash` |
| F2 | whose statement; one answer | the box beside the line, against `.lineqp` |
| K1, K2 | rows for sharers only; a key that can't move money | the rows beside the rest of the inbox |
| M | the four legal values not in the diff | the long reads with their new lines |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | sums, dates, rates, `sharePool`, `studioTotals`, `statementOf`, `sharesFor`, `payState`, `wayFor`, `rukenReady`; the fakes; CSV cells | pure logic; criteria 1 and 2 |
| Made-up months | 10,000 random months from a fixed seed: fees, refunds, disputes that turn, fans, splits, carries, yearly payments | no cent lost or made |
| Route tests | every new handler: Origin, sign-in, power, shape, size, limit, replay, status, headers; **with production's `root`**, that no address of section 1 writes a money row, and that the pay ones and every staff money page and command answer `404` | section 1; criteria 21 and 22 |
| Postgres (`.pg.ts`) | posting, closing, checking, final, sharing, ways, payday, sending, holding, disputes, leaving, cash-out | invariants 1 to 15 |
| Postgres, two at once | every row of 7.6 | writes under load |
| Payouts in any order | a stand-in provider that remembers keys and counts sends, and 1,000 random orders of crash, retry, late answer, `seen`, `short`, `stuck`, return, an answer taken back, a written answer, stop, switch and hold; at the end each payout has ended or waits for a written answer | criteria 13 to 16 |
| Migration and rollback | `slice10-migrations.pg.ts` | section 9 |
| Architecture | the nine rules, each with its mutation | section 10 |
| No spend | `tests/features/money/adapters.test.ts`; a `fetch` stub that fails on any host but the app's own | Gate 3 |
| Terminal | `ruken-pack.test.ts`, `ruken-v1-golden.test.ts`, `tests/api/v1-cli.pg.ts` | K2 |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page and state; shares and a bank added with keys only and pad only | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts`, and a new `money-budget.pw.ts` | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Maker money (slice 10)`:

- money: `tests/journeys/money/money.pw.ts` › `a maker sees what they earned and when it's paid`, `a maker with nothing yet sees no money, and can add a bank or share already`, `a statement adds up and saves as a file`
- shares: `tests/journeys/money/shares.pw.ts` › `two people agree new shares and they start next month`, `one no keeps the old shares`
- being paid: `tests/journeys/money/pay.pw.ts` › `a maker adds a bank after their password`, `a maker adds a wallet and sees it twice`, `a maker sends the tax form`
- fans: `tests/journeys/money/fans.pw.ts` › `a fan joins from a maker's link and the maker sees one more`, `someone who was a member already doesn't count`
- the split page: `tests/journeys/money/split.pw.ts` › `anyone sees shares and no amounts`
- questions: `tests/journeys/money/questions.pw.ts` › `a maker asks about a line and reads Ruken's answer`
- Ruken: `tests/journeys/staff/money.pw.ts` › `a Money person sees what came in and one payment`, `a Checker opens held money and its maker reads why` (Unit M, with its seed), `Help can't open the money rooms`

Closing a month, a hold, payday, a fix, a cash-out and the `payouts` switch have no journey: each would change the shared preview's books for everything else running (section 9.4).

### What proves each line, read by Unit M

Every file below is in the tree. **None of them has run on the joined branch yet**: the Mac runs them. Paths without a folder are in `tests/features/money/`.

| Layer | Proved by |
|---|---|
| Unit | `sums`, `calendar`, `rules`, `month`, `split`, `pay-state`, `adapters`, `wallet-address`, `went`, `holds`, `looks`, `last-pay`, `pay-page`, `cash-out` (`rukenReady`), each `.test.ts`; CSV cells in `tests/features/studio/statement-file.test.ts` |
| Made-up months | `made-up-months.test.ts`; the same idea on real tables, with staff's acts in any order, in `adds-up.pg.ts` |
| Routes | `money-routes`, `pay-routes`, `shares-routes`, `share-ask-routes`, `shares-open`, `fans-open`, `split-page`; in `tests/features/staff/`: `powers.pg.ts`, `presses.pg.ts`, `money-asks.pg.ts` and each room's own. Production, over every address on disk: `shut.pg.ts` |
| Postgres | `incoming`, `play-days`, `months`, `final`, `whole-month`, `disputes`, `fixes`, `shares`, `ways`, `payday`, `sending`, `looks`, `holds`, `pairs`, `leaving`, `fans`, `questions`, `news`, `cash-out`, each `.pg.ts`; in `tests/features/staff/`: `close-month`, `disputes-room`, `fixes-room`, `holds-room`, `plays-room`, `payday-room`, `payments`, `who-paid`, `money-questions`, `ruken-money`, `cash-out-room`, `switches` |
| Two at once | each row of 7.6 in the file of its own subject. Two cash-outs: `cash-out.pg.ts` › `is one at a time, also when two press at once` and `cash-out-room.pg.ts` › `is asked for once when two people press at one moment` |
| Payouts in any order | `looks.pg.ts` › `a thousand orders of crash, retry, late answer, stop, pause and hold` |
| Migration and rollback | `tests/scripts/slice10-migrations.pg.ts` |
| Architecture | `tests/architecture.test.ts` |
| No spend | `tests/features/money/adapters.test.ts`, `tests/architecture.test.ts`, and `shut.pg.ts` with a `fetch` that fails |
| Terminal | `tests/packages/ruken-pack.test.ts`, `ruken-parity.test.ts`, `ruken-v1-golden.test.ts`; `tests/api/v1-cli.pg.ts`, `v1-money.pg.ts` |
| Stories | `StudioMoney`, `StudioMoneyPay`, `StudioShares`, `StudioShareAsk`, `StudioStatement`, `StudioFans`, `SplitPage`, `StaffMoney`, `StaffCashOut`, all in the catalogue's own test |
| Journeys | the titles above, and shares, a bank and a wallet with keys alone, and shares and a wallet with a gamepad alone |
| Accessibility | axe on every story above and in the journeys, but only where `AXE_PATH` names an axe file |
| Budget | `feed-budget`, `money-budget` and `store-budget` in `tests/journeys/site/`; `final-budget.pg.ts` |
| Invariant 18 | `tests/features/staff/desk.pg.ts`: the AI's brief gets nothing of the money rooms |

**What it still lacks:**

- **The `/join` budget** has no number and no test. The number has to be measured on `main`, and then the test is one line beside the others.
- **A bank with a gamepad alone can't be met.** The bank form is Coinflow's, in a frame, and a page can't reach into it. The page says so to someone on a gamepad, and that is tested in `tests/stories/studio-money-pay.pw.ts`. A wallet has no frame, so it can.
- **Axe isn't one of Ruken's packages**, so CI skips it and says nothing. Someone has to run it with `AXE_PATH`, or the owner says yes to the package.
- **The thousand random orders are of makers' payouts.** A cash-out goes through the same sender, and its crashes, late answers and second tries are tested one by one in `cash-out.pg.ts`.
- **`data-line` is only ever `plain`**, as a question is asked on a card of its own.

### Risks

| Risk | What holds it | What is left |
|---|---|---|
| Someone is paid twice | one key for ever, look before retry, `seen`, only the first answer taken at its word, `sending` ends only on the provider's word, a written answer checked against the search at both presses | the real provider's own handling of keys, asked in section 15; a wrong written answer, or a payout it calls returned and then sent. The daily looks find either, and the books show it |
| Someone is never paid | nothing leaves what is owed without an entry; every state ends; `sending` and unpayable people are on a list | an unexplained payout needs Coinflow's written answer and two people |
| Accounts made to farm play | an account's own part goes only to what it played, so it can't take another member's; only paid hours count; 3 hours a day for each game; holds | **the money that goes by everyone's hours**: with 1,000 members, a $9.99 account playing eight games all month can bring their makers $40 when one member in ten played nothing, and $108 when one in four did. The owner has the question (section 15). `Look at these first` points at it |
| A member takes their money back after their month is final | once in 12 months for each member (Slice 9); the fan's part comes back from the maker who got it | the rest comes from the open month's pool, so other makers give back the $4.70 that this member's games kept. Those games also keep what the member's hours brought them of the money that goes by everyone's hours, for free (section 15). V1 did the same |
| An unsure payout hides a real difference | it explains only its own whole amount and fee, never a part of it | a gap of exactly that amount, until the payout is explained |
| Our books and Coinflow's differ | the month can't go final | a difference nobody can explain stops everyone's pay until it is fixed. That is on purpose |
| A mistake on a final statement | a fix line, two people | it shows a month late |
| Adding up a day reads every play of that day, and no index on `PlaySession` starts with the time | it asks each game for its plays, by the index on the game and the time, before the ledger is locked. `play-days.pg.ts` times it on 100,000 plays and a million beats | an index on that live table is a change to an existing table, so it would be its own step with the owner's yes |
| The final transaction grows too long | a time budget in the tests | past it, split by studio under one asked month |
| The fee in the fake is not the real one | the port gives the number; nothing else knows it | `You get about` in Slice 9 may need its constant changed |
| A solo owner can pay alone, themselves too | the owner's own rule; a fresh code; the record says `done alone` | one person really can. It ends the moment someone who could say yes is added. An owner who pauses that person is alone again, and the record shows both |
| Money for a longer payment comes late | it is the makers' in the end, and never paid out and then taken back | makers wait up to a year for a yearly member's part (decision 47) |

## 14. Plan coverage

### 14.1 The roadmap's lines

| Line in `plan.md` | Where |
|---|---|
| 173: Splits: who shares a game's money and in what shares | sections 5.1, 5.2; Units D1 to D3. By studio, as the mockup draws it, not by game |
| 174: The ledger, the members' pool by play time, monthly statements | sections 2, 3; Units B2 to C3, F1 |
| 175: Connect your bank, what you're owed, payouts, the staff rooms with a second person | sections 6, 7, 8.4; Units E1, E2, H1 to H3, I1 to I7 |
| 176: The public split page and questions about a line | sections 4.2, 4.4; Units D3, F2 |
| 177: Bring a fan | section 5.3; Unit G |
| 178: Money held as USDC in the middle; bank or USDC | section 6.1; decision 32 and 33; Gate 3 |
| 179: Ruken's own money | section 8.4; Units I1, I6 |
| 180: The money screens | Units F1, D2, D3, E2 |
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
| **Nothing here needs an answer to start, but the order rule.** Slice 10 starts when Slice 9 has merged (`owner-rules.md` lines 5 and 372). Starting any unit sooner needs the owner's word. A, A2, B1, W, B2 and B3 share no file with Slice 9 but `tests/architecture.test.ts` and `prisma/` | Slice 10 waits |
| Worth a look early, though nothing waits for it: decisions 1, 2, 18 and 47, and the first question below, which decide who gets what, and when | The defaults are built. Each is one function; 18 is one line in `payState()` |

### Three questions that wait for the owner

What is built stays as approved until the owner answers, and no unit waits for either.

**1. Who gets the money of members who paid and played nothing?** V1's way, which is built, shares it by everyone's hours, so an account that plays a lot pulls it towards its own maker's games. The proposed way shares it in the same proportions as the members' own money. What one $9.99 account brings its makers in a month with 1,000 members, where everyone else who plays does so 10 hours:

| What the account does | V1's way: one in ten played nothing, one in four | The proposed way: the same two |
|---|---|---|
| Plays one game 3 hours every day | $9.36, $18.65 | $5.22, $6.27 |
| Plays five games 3 hours each, every day | $27.10, $71.29 | $5.22, $6.27 |
| Plays eight games, which fills the day | $39.55, $107.75 | $5.22, $6.27 |
| Pays on the 25th, plays five games for six days, and takes its money back after the 10th | $9.36, $18.65, **and it paid nothing** | $5.22, $6.27, and it paid nothing |
| Pays on the 12th, plays eight games until the month ends, and takes its money back after the 10th | $27.39, $72.13, and it paid nothing | $5.22, $6.27, and it paid nothing |

- **The proposed way ends the pull of hours.** Eight games bring what one does, and an account can't earn back the $9.99 it pays unless more than half of all members played nothing.
- **It makes the free part smaller and doesn't end it.** The month is final by then, so its makers keep the money, and what goes back to the member comes from the next month's pool, which is every maker's. A member can do that once in 12 months (Slice 9). Ending it takes another rule: a refund comes from the games that got that payment, as a fan's part already does.
- Neither is V1's way, so neither is built. The proposed way is one step in `sharePool()`. **An answer is needed before the first real month**, because a month keeps the rules it began with.

**2. Should `Who brought you` say that it is kept?** Who brought whom stays after an account is deleted, with no name, because `MembershipStart` can't be changed. The approved line about shares says so. `Who brought you` doesn't, and the page's own list of what stays doesn't name it. **The missing sentence**, which the shares line already has: `We keep it after you delete your account, without your name.` It isn't in the line, because the owner approved the line without it. If the owner agrees, it goes in with the commit that sets `FANS_SINCE`, which needs their yes anyway.

**3. Do fans that V1 kept count?** V1 wrote down who brought someone too. As built, those never count: what they paid then isn't in these books, and our words say `Fans who join now`. The other way pays a maker half of what such a member adds from their first payment to the new Ruken on, for 12 months. The page would then have to say so.

### When a PR is ready: the date the owner gives

The words are approved (2026-12-22 19:26 UTC). The day the page changed is still the owner's to set, and `signed.test.ts` fails when `PRIVACY_CHANGED` is later than the day of `OWNER_READ`. So the yes of 22 December covers the words and can't cover a later date.

| PR | What it needs from the owner | What it changes |
|---|---|---|
| **D3**'s gate, for shares and the split page. D3 itself merges without it | "The Privacy page changed on <the day it opens>": a yes given that same day, UTC, after reading the page as it then stands. **The shares line needs one more sentence first**, because a no is kept as long as its ask is open and until the 8th day after it, and who was asked until the day after the ask. Proposed, for the owner: `If someone says no, we keep that until the ask is over and 8 days have passed, so nobody asks them again too soon.` | `SHARES_SINCE` in `src/features/money/shares.ts`, to that day; `PRIVACY_CHANGED` in `src/features/pages/changed.ts`, to that day at 12:00 UTC; `OWNER_READ` in `src/features/pages/legal/signed.ts`, to the time of the yes |
| **G**'s gate, for Bring a fan. G itself merges without it | the same: a yes given on the day it opens, after reading the page. Question 2 above is best answered with it | `FANS_SINCE` in `src/features/money/fans.ts`, to that day, and the same two values |

`COOKIES_CHANGED` and `TERMS_CHANGED` stay: there is no new cookie, and no term changes. The landing has no date. **That yes covers the whole Privacy page**, so the owner also reads any line of Slices 7 to 9 that is on it by then without a yes. E2's lines need nothing until a provider is on, as nobody sees them.

### Privacy lines proposed, for the owner

Nothing on the Privacy page covers what these tables keep. Each line below is **proposed, for the owner**: none is approved, and none is on the page. **The first real row of each table waits for its line.** All of them wait for a real provider anyway, and nothing here is needed to build.

| What we keep | The line, proposed, for the owner | Its first real row waits |
|---|---|---|
| The bank's country, with the last 4 numbers or the wallet | `How you're paid. Coinflow keeps your bank details and checks who you are. We keep the last 4 numbers and your bank's country, or your wallet address, until you delete your account.` | `PayoutWay` |
| What the ID check said, and where the tax form stands | `If you can be paid. We keep whether your ID check passed, whether you pay tax in the US or somewhere else, and whether your tax form is done. We never see your ID or your tax number. We delete this when you delete your account.` | `PayoutPerson` |
| Earnings and payouts, after an account is deleted | `What you earn. We keep what you earned, what we paid you, and when. We keep it after you delete your account, without your name.` | `MoneyIn`, `MoneyBack`, `StudioLine`, `Payout`, `PayoutCall` |
| Questions about a statement | `Questions about your money. We keep what you ask about a statement, and our answer, until you delete your account.` | `StatementQuestion` |
| Why money is held | `Money we hold. If we hold some of your money, we keep how much, why, and how it ended. We keep it after you delete your account, without your name.` | `MoneyHold`, `MoneyHoldPart`, `MoneyHoldCover` |
| Whose plays were behind held money | `If we look at plays. When we hold a maker's money while we look at some plays, we keep which accounts played. No maker sees that. We keep it after you delete your account, without your name.` | `MoneyHoldAccount` |
| Why a payment was disputed | `If you ask your bank for your money back. We may answer the bank through Coinflow, and say what you bought, when, and how much you played it. We keep the reason your bank gives us, what we answered, and how it ended. We keep it after you delete your account, without your name.` | `MoneyDispute`, `DisputeFight` |
| What is kept when someone leaves | `When you leave. If we still owe you money, your account stays closed until we've paid you, for up to 80 days. After that we keep the day you left, without your name, so your studio's money is shared right.` | `MoneyLeaving` |

The first and the third take the place of the two lines of decision 44. The last also changes the live line "14 days later, we remove your details, except the records listed under Deleting your account".

### Before real money

One owner card, "real payouts", after Slice 9's "paid launch" card. Until all of it is answered, production stays `off` and nobody is paid or charged.

**One answer must come before the first real month begins, because a month keeps the rules it began with:**

| The owner must choose | Built now | The other answer |
|---|---|---|
| **Fees first, or not** (decisions 1 and 2) | tax and fees off, then 70/30 and half | the newest line as it reads: 70% and half of the full price, with every fee from Ruken's part |

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Coinflow, the account** | A payouts contract on the merchant account; checkout money settling to the Coinflow Balance; live keys and the message secret in Cloudflare | **MONEY, SIGN-IN** (Coinflow, Cloudflare) |
| **Coinflow, the price** | The rate for each kind of payout, ID check, refund and dispute, and `merchant` as the one who pays the payout fee | **MONEY** |
| **Coinflow, the answers** | **Keys:** does an idempotency key ever expire, and what does the search show for a refused one? How do we tell the two meanings of `409` apart? **Coming back:** how long can a payout come back, does it show on the payout, and does `failed` with no return field mean the money is back? Can `completed` turn into `failed`, or a return be taken back? **The balance:** what is "coming"? Are there reserves? Which fees are invoiced? Is money taken when a payout is asked for? **Disputes:** when does a dispute take the money, how is a won one shown, and a reversed one? What does an accepted dispute show once it is over, and does accepting twice do anything? **People:** is Canada paid? Is there a least age? **Wallets:** which network? **A payout it can't explain:** who answers, in writing, and how fast? **Leaving:** how do we ask for someone's record to be deleted there, what must be kept, and for how long? This is settled before real money, because our own purge can't reach it | an email or a call |
| **The real adapters** | One unit after the card, and never before H3 is in: three adapters, a live test with a few dollars, Coinflow's messages on `/webhooks/coinflow` | **MONEY** |
| **A tax company** | Who takes W-9s and W-8s, which year-end form makers get, and who files it. Coinflow's pages don't mention any of it. It is asked in writing which forms makers get each year and who files them | **MONEY, SIGN-IN** |
| **Sales tax** | Whether Coinflow, or someone else, works it out and pays it | **MONEY** |
| **Holding makers' money** | **May makers' money wait at Coinflow from the sale to the 15th under Coinflow's licence, or does Ruken need its own?** Now: nothing is held, as payouts are `off`. Once on, it waits in Ruken's Coinflow Balance until payday. Recommended: ask Coinflow in writing before signing, and keep payouts `off` until it says that its licence covers this, in every place where we pay makers | **MONEY**; proposed, for the owner |
| **Makers under 18** | **May makers under 18 be paid, alone or with a parent's yes?** The rule of 2026-12-12 04:14 UTC says "creators under 18 can earn and are paid like anyone; teens can have their own bank accounts" and doesn't name makers. Now: they sell and earn like anyone, and their pay waits until they are 18. If they delete their account and are still under 18 when its wait ends, it is never paid. Recommended: pay them like anyone, to a bank of their own, once Coinflow says in writing from what age and whether a parent has to agree. Until then their pay waits | proposed, for the owner, after Coinflow's answer |
| **Money nobody can be paid** | **What happens to it after a year?** Most US states have a law about money like this. Now: it stays owed for good, and nothing takes it. When the account is deleted, the name, phone number and bank go too, so we can't find the person later. Recommended: Ruken never keeps or spends it, and the owner looks at the list once a year. Before any of it moves, the owner reads the rule of the state it falls under | proposed, for the owner |
| **A banned maker's money** | **Is a maker who is banned for good still paid what they earned, and when?** Now: it stays theirs and waits with no end, as no payday pays an account on hold. If they delete their account, it is never paid. Recommended: what two people call fake play goes back to the pool, as the owner's rule says. The rest is paid once, on the first payday 120 days after the ban, so that late card disputes come off first. That is a change to `payState()` and to leaving, and no unit has it yet | proposed, for the owner |
| **Someone in their 14 days of leaving** | If a payday falls in those days, they are paid all they are owed from final months, as anyone is. Nothing is kept back for the open months until their last day is set (proposed: yes) | — |
| **How long deleting an account may wait** | The 80 days for a last pay, against privacy laws that ask for a month or 45 days. **The answer is J2**: at the first no most of an account goes at once, and only what is needed to pay stays until it is paid | proposed, for the owner |
| **The owner's words** | The maker agreement (fees on memberships, that each member's part goes to the games they played, the $25, shares, holds, disputes, Bring a fan, what happens on leaving), the Terms, the Privacy lines of decision 44 about Coinflow, tax and payouts, and their dates. The live Privacy line "14 days later, we remove your details, except the records listed under Deleting your account" stops being true once a last pay can hold up a deletion, and the agreement needs a line about fees if decision 2 stands | the owner |
| **Ruken's bank or wallet** | Where Ruken's own money goes, and how much to keep back | **SIGN-IN** |
| **The live database** | (a) A read-only count of rows in V1's eight money tables. If there are any, how they are treated comes before the first post. (b) A rollback file once its tables hold rows | the owner's yes |
| **A first payday together** | The first real check, final and payday done with the owner, one maker, one small amount | **MONEY** |
| **Gate 5: screens to look at** | The pool line's new words on a statement and on the split page; the code box; the questions room; the plays behind a held share; the frames for the bank and tax forms; under 18; the join page with a maker's name; the fees line on a statement; a late month; the line for beta fans; the card for a payout nobody can explain | — (each merges on Opus's review meanwhile) |

### Where two rules or pictures disagree

| This | And this | Taken |
|---|---|---|
| "tax and payment fees off the top, then 70%" (2026-12-05) | "Ruken keeps 30% of each extras sale" (2026-12-11); `#statement` takes 30% of the full price | Fees first (decision 1), until the owner chooses |
| "50% of each membership goes into the makers' pool" (2026-12-11); `#rmoney` halves $9.99 | the landing page: "Tax and payment fees come off first." | Fees first (decision 2), until the owner chooses |
| "cash, Bitcoin or Solana" (2026-12-06 20:20) | "bank or USDC only" (2026-12-12 04:59, which says it replaces it) | Bank or USDC |
| `#statement`'s answer and `#splitview`: the pool by all hours | V1: each member's money to the games they played | V1's way: the owner's answer of 2026-12-22 (decision 3). Both sentences change (sections 3.6 and 4.4) |
| `#odd1`: 41 accounts brought $412.40 of one game's share by their hours | By V1's way they bring at most their own parts, and their hours' part of what goes by everyone's | The room shows what they brought (section 7.7) |
| "Ruken never keeps your details" (`#addpay`); "The wallet address is wrong. Coinflow stopped it before sending." (`#payrun`) | Coinflow's pages: it doesn't check a wallet address, and the call needs it each time | Ruken keeps the address and says so (decision 32) |
| "Final on 10 January", "Coming on 15 January" and "We pay on the 15th" (`#money`, `#statement`) | Two people press final and payday, and either can be late | "from" the 10th and the 15th, and a line when a payday is late |
| `#money`: "we send it again once it's fixed" | `#payrun`: "goes on the next payday once they fix it" | Next payday (decision 16) |
| `#payrun`: "changed their wallet yesterday", for a pay on the 15th | `#cashout`: "A change made before the 10th counts for that month's payday." | The 10th decides (decision 17) |
| `plan.md`: "who shares a game's money" | `#shares`: one split for the studio, "Who gets what from Pixel Fern's money" | By studio (decision 22) |
| `#shares`: "add people in Team first" | Teams are slice 4b | By address (decision 22) |
| "everything in the maker studio must also work from the ruken CLI" (2026-12-05 16:58) | A key on a computer could send money elsewhere | The terminal reads and asks (decision 38) |
| `#disputes` draws one press to give money back | `map/staff.md`: "giving money back on a dispute" is one of the presses that need a second yes | Two people (decision 48) |
| "creators … are paid like anyone"; an owner who makes games | Slice 8: nobody acts on their own account | The owner's rule: while truly alone, one yes covers their own payout (decision 25) |
| V1: an answer in 10 business days | "never promise how long a check takes" | No time promised (decision 36) |
| `#splitview` draws `ruken.io/pixelfern/money` | "one address shape … with the @" (2026-12-12 06:59) | `/@pixelfern/money` |

### Decisions taken at their recommended default

1. **Extras: tax and fees first, then 70/30.** It is what the price list, the agreement and the landing page say, and a full 70% loses money on a 99¢ extra. A $4.99 extra gives the maker $3.19 this way and $3.49 the other (section 2.2). **The owner must choose before the first real month.**
2. **Memberships: tax and fees first, then half.** On $9.99 with the fake's fee it is $4.70 to the pool, not $4.99. An odd cent is Ruken's, as V1 ruled. This departs from the owner's newest line and from `#rmoney`. It gives the pool $4.70 instead of $4.99 for each $9.99, about 6% less. The maker agreement would need a line about fees. **The owner must choose before the first real month.**
3. **Each member's part of the pool goes to the games they played, by their own hours.** Not a default: the owner's answer of 2026-12-22 19:26 UTC, "V1s way". Section 3.3 has the whole rule. It rewards a small game with loyal players. Take a month where 1,000 members each put $4.70 in. Beside the members of these two games, the other 350 play 20 hours each:

    | Game | Its members | By V1's way | By hours over all games (not built) |
    |---|---|---|---|
    | A small one | 50, who play 6 hours each and nothing else | $235.00 | $45.05 |
    | A big one | 600, who play 20 hours each and 20 in other games | $1,410.00 | $1,801.92 |

    **A member who paid and played nothing**: their part goes by everyone's hours, as V1 did, so it stays with makers. That is the one place where hours still move other people's money. What one $9.99 account can bring its makers in a month, played 3 hours a day in each game, while everyone else who plays does so 10 hours a month:

    | Members | Everyone played | One in ten played nothing: one game, five games | One in four played nothing: one game, five games |
    |---|---|---|---|
    | 100 | $4.70 | $9.02, $20.48 | $17.44, $49.13 |
    | 1,000 | $4.70 | $9.36, $27.10 | $18.65, $71.29 |

    So an account can't take what another member's play earned, but with several games it can still earn back more than it pays. Eight games, which fill the day, bring $39.55 and $107.75 with 1,000 members. **Another way to share this money waits for the owner's word** (section 15, the first of the two questions).
4. **Only play by paying members counts.** The mockup says "the hours members played". Free members put nothing in, and their hours would steer the money that goes by everyone's.
5. **Games Ruken holds for a maker who left are left out**, so a member's part goes to the other games they played, and never to Ruken.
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
25. **While the owner is truly alone, their one yes is enough, their own payout included**, with a fresh code, and the record says `done alone`. That is the owner's own rule (line 363). Alone means nobody else on staff could say yes (section 8.4), which is stricter than Slice 8's `solo`.
26. **A fresh code on every press that lets money leave**, as V1 had.
27. **One person holds, two let go**, and only money still owed can be held.
28. **Three plain queries point at odd play**, with numbers of ours: half the hours from accounts under 30 days old, a wallet saved in the 14 days before the 10th, five times the last pay.
29. **We ask Coinflow; it doesn't tell us.** An hour's wait is nothing on a payday, and no address has to be opened.
30. **A payout we don't understand is settled only by what Coinflow answers in writing**: it arrived, it was never sent, or it came back. Two people enter it with a fresh code each, the search is asked before each press, and the answer stays until the search changes. With no way at all to settle one, that person could never be paid again.
31. **100 payouts an hour, 20 seconds for each call, a stop after 3 unclear answers or 5 refusals in a row, a look after 2 minutes, a second try after 30, tries for 23 hours, then a `none` a day later before it counts as never sent.** Limits for people: 20 share changes, 10 changes of how you're paid an hour; 10 questions a day.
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
43. **Shares and the split page open in production on the owner's date, by D3's gate, and Bring a fan on its own date, by G's**, each with its Privacy line and never without it. Not a default: the owner approved both lines on 2026-12-22 19:26 UTC ("they're approved"), and the landing line on 2026-12-12. During the free beta nobody earns anything by them; they say who will.
44. **Approved words**, to be used letter for letter:
    - Privacy, with D3: `Who shares your studio's money. We keep who shares it, each person's percent, and who said yes. Anyone can see your share on the studio's money page. We keep it after you delete your account, without your name.`
    - Privacy, with G: `Who brought you. If you join from a maker's link, we keep which maker it was, so we can pay them. They see how many people joined, never who.`

    **Proposed words** (Gate 6), not approved:
    - A late month: `November's statement is late. Your money is safe, and we'll tell you when it's final.`
    - A late payday: `Payday is late. Your money is safe, and we'll tell you when it's sent.`
    - Under 18: `Your money is safe. We can't pay people under 18 yet.` On the delete card: `We can't pay you before you're 18. If you delete your account, we can't pay you later.`
    - A wallet: `We keep this address so we can pay you. Only people who run payday can see it.`, `Yes, that's mine`, and when staff ask: `Is this wallet yours?`
    - Leaving: `We owe you $353.04. We pay it first, then delete your account.` and `Add a way to be paid first, or we can't pay you.` For last month's money: `You earned money we haven't paid yet. We pay it first, then delete your account.` Until when: `You can change your mind before January 5. After that, your saves, reviews and anything you bought are gone for good.` How long: `Paying you can take up to 80 more days. After that your account goes, even if we couldn't pay you.`
    - Leaving, something to do first: `Do your tax form first, or we can't pay you.` with `Open the tax form`; `Say your wallet is yours first, or we can't pay you.` with `Look at your wallet`; `Coinflow has to check who you are first, or we can't pay you.` with `Open Coinflow's form`. Once they have asked: `To do that, keep your account.`
    - Leaving, no promise: `There's money here that we haven't paid you.`, then `Coinflow is checking who you are. If the check passes, we pay you first, then delete your account.` or `We can't pay you right now. If you delete your account, you may not get this money.` When the account may stay longer all the same: `Deleting your account can take up to 80 more days.` (**for the owner to read**)
    - Lines on a statement: `Tax and payment fees`, `A fan got their money back`, `Taken back by a card company`, `A card company gave it back`, `A fix to October`, `Makers' pool · from members who played 1,240 hours`. Opening that line: `Each member's part goes to the games they played, by their own hours. Money from members who played nothing is shared by everyone's hours.` Under `December so far`: `The makers' pool is added from the 10th.`
    - Someone else's wait, in a split: `Leo's share waits`.
    - A deletion: `If your bank says no after that, we can't pay you.`
    - Shares: `People can see your share on this studio's money page.` On the split page, for someone with no page or under 18: `A team member`; under `When members play`: `Each member's part goes to the games they played, by how long they played each one.`
    - Beta fans: `Fans who join now count from their first payment.`
    - An unexplained payout: `We're asking Coinflow about this one.`, and to the person `We're asking Coinflow about your last pay.`
    - Privacy, once a real provider is on: `What you earn. We keep what you earned and what we paid you. We keep it after you delete your account, without your name.`
    - Privacy, once a real provider is on: `How you're paid. Coinflow keeps your bank details and checks who you are. We keep the last 4 numbers, or your wallet address, until you delete your account.`
45. **No Remind button** until it can send a text.
46. **Slice 10 starts when Slice 9 has merged.** The owner's rule, not a default.
47. **A payment for longer than 31 days waits whole until its last day has passed, and its hours wait with it.** It is shared then, by that member's own hours over all the days it paid for and by the rates of the month it was paid in. It is the simplest rule that never pays out money a member could still take back. Makers wait longer for it; the other way needs the owner to change what a yearly refund gives back (section 2.6). Nothing sells such a payment yet.
48. **Giving a dispute's money back takes two people**, as `map/staff.md` lists it, with a fresh code each, and Coinflow is asked only after both are checked.
49. **A maker who left pays back what they are still owed, and no more** (proposed, for the owner). A refund that takes back a fan's part, or a lost dispute on their own sale, comes out of what they are still owed. Ruken bears it only when nothing is owed or the account is gone. A payday's list and its send would both leave out of a leaver's pay what open months already take from them, or that money would be gone before those months are final. The other choice is that Ruken bears all of it from their last day on, and then someone could sell to friends, leave, and have every sale disputed.
