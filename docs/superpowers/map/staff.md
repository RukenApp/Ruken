# The staff portal

Part of the [component and architecture map](README.md). Mockup: `staff.html` (333 states in the gallery, with Ruken's own money). Approved by the owner 2026-12-12 06:41 UTC ("Gold"). Its hashes are listed in the comment at the top of the mockup's `<main>`. Slices: `staff` (roadmap slice 8), `money` for Ruken's own money rooms (slice 10). Address: `/staff`, with one path per room (`/staff/<room>`).

The mockup draws more than Slice 8 built. [What is built](#what-is-built) says which is which, and the [Slice 8 spec](../specs/2026-12-21-slice-8-staff-design.md) holds the rules. The rest of this page describes the mockup, and says where the build differs.

A real company's back office for a very small team, which may be one person. The rule on every screen: **the AI reads, sorts, drafts and warns, says how sure it is, and is in the record; a person decides anything about money, a ban for good, or the law. The AI may hold, never release.** On a game it may also turn down an obvious no. It never lets one in: a person plays every game that gets in (owner, 2026-12-22).

## What is built

Slice 8 built these rooms, and Slices 9 and 10 added to them. The server asks who may open a room on every read and every press.

| Room | Address | Opens for |
|---|---|---|
| Desk | `/staff/desk` | everyone |
| Look up, and the one account page | `/staff/find`, `/staff/accounts/<id>` | everyone but Read only |
| Owner | `/staff/owner` | the Owner |
| Child safety | `/staff/child-safety` | the Owner |
| To check | `/staff/games` | Owner, Lead, Checker |
| Money, only where there is a payment provider | `/staff/money`, and under it `/close`, `/payday`, `/people`, `/disputes`, `/disputes/<dispute>`, `/fix`, `/payments/<payment>`, `/questions` | Owner, Lead, Money, Read only |
| Held payouts, only where there is a payment provider | `/staff/money-held` | Owner, Lead, Checker, Money |
| The plays behind a share, only where there is a payment provider | `/staff/money-held/plays` | Owner, Lead, Checker, Money |
| Reports, with asks to look again | `/staff/reports`, `/staff/reports/look-again` | Owner, Lead, Checker |
| Held | `/staff/held` | Owner, Lead, Checker |
| Safety | `/staff/safety` | Owner, Lead, Checker |
| Set up | `/staff/set-up` | Owner, Lead |
| Our AI | `/staff/ai` | Owner, Lead, Checker |
| Staff | `/staff/people` | Owner, Lead |
| My first week, Practice | `/staff/first-week`, `/staff/practice` | everyone |
| How we do it | `/staff/how` | everyone reads; Owner and Lead change a page |
| Record | `/staff/record` | everyone sees their own lines; Owner, Lead and Read only see all |

A tick adds one room's powers to a job: To check, Reports and safety, Help, Money, The whole record, Set up. Reports and safety opens Look up too, because a strike is given on the account. No tick gives the Owner room or the Staff room.

**What Slice 9 added:**

- To check also lists extras and achievements. Each opens at `/staff/store/<id>`: what is asked beside what players have now, and Play it yourself, with the extra locked and then unlocked, or the achievement's note. Under an extra's picture stand our AI's word and the button to lock it, as under a game's. A yes asks once, and needs a person who played it since it was sent. A no needs a reason, and staff can tell the maker more. A game's languages stand in one row once two or more wait, and open together at `/staff/games/<game>/languages`: one yes lets them all in, each with its own answer, and any of them can still go back alone.
- Set up turns buying off for everyone, with a why. Turning it back on needs a second yes.
- One game's store can be turned off with a why and on again, on the game's case in To check and on its reports. The games whose store is off are over the list of reports, for whoever may turn one on again. What people bought stays theirs.
- An account shows whether someone is a member and how many extras they bought. Which ones comes after a why.

**What Slice 10 added.** All of it is built and shut: production has no payment provider, so it has neither room, and every address of them answers `404`.

- Money says where the money went, and leads to closing a month, Payday, Who can be paid, Ruken's own cash-out, disputes, a fix of the books and what makers ask about a statement. One payment has a page of its own. It names who paid at once only when there is a dispute, and otherwise after a why.
- Money that goes out, comes back or puts the books right takes two people, and the second types the six numbers of their code app. Someone who is truly alone at work can do it alone, and the Record says `done alone`. Nobody says yes to their own money while someone else can.
- Held payouts is a room of its own, so a Checker sees it and nothing else of Money. One person can hold money. Paying it after all, or giving it to the makers' pool, takes two.
- Ruken's cash-out takes only what is Ruken's own, from final months. Two people agree to it, and one can stop it until it is sent. The owner says where it goes, which takes a second person, and what Ruken keeps back.
- Set up turns payouts off for everyone with one press and a why. Turning them on again needs a second yes.
- Read only sees Money and presses nothing. Help sees none of it.

**Slice 10a.** Held lets a checker show a waiting clip or send it back. Clip review in Held and appeals stay off while `PEOPLE_LOOK_SINCE` is `null`. In Set up, the fan clip and live stream switches stay behind `uploads` and `streams` respectively.

Reports opens `/staff/reports/clip/<post>` for a clip or stream. Staff can take it down, put it back or lift a stream stop. A child safety lock keeps the case for the Owner. With production gates shut, staff can still answer an outstanding report. The staff lock switch stays shut.

Money questions, held plays and payday include the creator's part on previews. Production payouts stay off.

**Drawn, not built yet:** Help, Law, Tell people, Numbers, countries, editing the rule book, verified ticks, age checks, AccessCheck, SideBySide, the staff game page beyond the case in To check, a text to staff (when they are added, or sign in somewhere new), and the AI's account summaries and drafted answers. Section 14.2 of the spec says where each one goes.

**Built, off on the live site:** the AI (its findings, its hide, its send-backs, the Ask box and the morning brief), refunds (built whole, with a made-up provider on previews), buying and the store's switches, and the place for an outside check of pictures, which has no service behind it. Each waits for its own card or slice. Until then people decide everything. New pictures and banners show at once, and links are checked by Ruken's own rules about the address.

### Locks: accounts first, then the post

A press that decides something and tells people about it writes a row for each of them, and each row holds that person's account. Asking to delete an account holds the account first, then the posts that person wrote, answered, liked or voted on. So a press on a post or a help message holds every account it will tell, then the post (`holdTold` in `src/features/actions/repository.ts`). If a new report lands in between, the press answers `409` and the person looks again. `tests/features/staff/hide.pg.ts` has the two meet. A new press that tells people keeps this order.

## Components

Shared with the members' app: Card (for every question), Dim, Toast (with Undo), Button, IconButton, Tabs, Chips, Switch, ChoiceList, TextField, TextArea, SearchField, CodeField, PasswordField, Face, PersonRow, Skeleton, Spinner, FailedState, EmptyState, ShowMore, ClipPlayer, MediaViewer, ChatThread, MessageBox, LanguageButton, GamepadHelpCard, GamepadKeyboard, HintRow, FocusRing. The staff portal uses the same tokens and the same card.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **StaffShell** | the room list on the left from 1000px wide; on a phone or tablet a Rooms button slides it in. Back returns to the staff page you came from, or to the room when no staff page came before | `.kside`, `.kmenu` |
| **RoomList** | the mockup draws Desk, Look up, Owner, To check, Help, Games, Money, Safety, Law, Tell people, Numbers, Set up, Staff, Record; the rooms that exist are in [What is built](#what-is-built); a room shows only to a job that may use it | `.kside` |
| **MeCard** | "You": your job, sign out | `.meq` |
| **Desk** | the greeting, "Waiting now" (what needs you, by room; drawn as "This morning"), your first week, and "While it's just you" for a solo founder | `#desk` |
| **AskAI** | a box on the Desk and on Numbers: ask our AI a question about Ruken; it answers with where it looked, says when it can't, and rests when it is close to its limit | `.askai`, `.asking`, `.asknone`, `.asknorole`, `.aioff` |
| **AIFinding** | "What our AI found": what it saw, how sure it is, what it would do; one line under "Your call" when it found nothing | blocks titled "What our AI found", "Ruken AI" (staff read "Our AI") |
| **Queue** | a list of things to decide, with Yours, Everything, and a count; rows can be picked many at once | `#toreview`, `#reports`, `#holdp`, `#fanclips`, `#ticks`, `#helpq`, `#odd` |
| **CaseScreen** | one thing to decide: the facts, the AI's finding, the person's side, then "Your call" with two or three buttons | `#review1`, `#report1`, `#tick1`, `#odd1`, `#age1` |
| **SideBySide** | two pages or games next to each other, for a copy or an impersonator | "Side by side" |
| **AccountPage** | one person or one studio, drawn once and used by every "Open their account": about, membership, people, games, money, what happened, personal details, staff notes, stop or hold | `#acct` (`.coview`) |
| **WhyGate** | personal details stay hidden until the staff member says why they need them; the why goes in the record | `.whyq`, `.whypick`, `.seen` |
| **StaffNote** | a note on an account, a game or a payment, seen only by staff | `.noteq`, `.noted` |
| **GamePage** (staff) | a game: versions, what changed a lot, reports, store, where it is, why it's down, who looks after it | `#game1` |
| **PaymentPage** | one payment: what it was for, where each part of it went, its dispute, Coinflow's number, and who paid, whose account opens only after a why. Staff's notes and the card aren't built | `#pay1` |
| **SecondYes** | an ask that waits for a second person: "<name> asks: ...?" with Yes and No, and who can't answer it (never the asker) | `.asked`, `.yes2`, `.no2`, `.confirmask` |
| **ReasonCard** | a question card that needs a reason picked or typed before its button works | `.backp`, `.offq`, `.outq`, `.holdq` |
| **Payday** | this payday: how they asked to be paid, two people every time, stopped, the ones that didn't go through, one that nobody can explain (ask Coinflow again, and what it answered), all of them, and the lists before it. "Look at these first" is three plain counts and no AI: a game played mostly by new accounts, a wallet saved just before the 10th, and pay over five times the last | `#payrun` |
| **WhoCanBePaid** | everyone who is owed money: who can't be paid yet and why, who is under the least, whose money is held, who is ready and who left. One press asks someone whether a new wallet is theirs. Reminders and year-end tax forms aren't built | `#canpay` (`.none`, `.ready`) |
| **RukenMoney** | money in, what Ruken keeps, what makers are owed and where the money went, for last month, this month or the year. Its AI answers aren't built | `#rmoney` |
| **MonthClose** | close a month: our books beside what Coinflow holds, what is known and fine, then two people. Past months are under it, and a final one saves its books as a file. What Ruken's AI says of it isn't built | `#mclose` |
| **Disputes** and **DisputeCase** | what a bank asks back: the first to answer first, what we know of each, the answer to the bank by one person, or giving it back with two, and where that money comes from before either yes. Also this month's and last month's membership refunds. Ruken AI's draft and the play log aren't built | `#disputes` (`.dsent`, `.won`, `.lost`), `#giveq` |
| **FixForm** | add a fix line: a maker's next statement or Ruken's own books, every sum it moves before either yes, and what doesn't fit the books | one line of `#mclose`; it draws no form |
| **HeldMoney** | money that isn't paid yet: whose it is, who held it, what its maker reads, our own note, and which accounts it came from (**HeldAccounts**: when each was made, its hours and what it brought, and no name). Paying it after all, or giving it to the makers' pool, takes two people and the six numbers. A Checker sees it and has no buttons | `#heldpay`, `#letgoq`, `#fakeq` |
| **HeldPlays** | the plays behind a game's share: a month, a studio and a game, then the accounts, each with when it was made, its hours and what it brought, and no name until someone says why (**WhoseIs**). Tick some and hold what they brought, or hold the whole game's share or month. Whoever shares that money isn't let in while somebody else can look | not drawn; `.holdq` for the card |
| **CashOut** | cash out Ruken's share: what is ready and what it is made of, how much, to Ruken's bank or USDC wallet, two people and the six numbers, one person to stop it before it is sent, and those before it. One that nobody can explain is here as on Payday, and so is a link to each payout that holds it up. For the owner it also has where the money goes, which takes a second person, and what Ruken keeps back | `#rcash` (`.usdc`, `.all2`, `.toomuch`, `.asked`, `.theirs`, `.sent`, `.saidno`, `.cfail`) |
| **SwitchBoard** | the big off switches: fan clip uploads, new sign-ups, buying, payouts, new games, live streams, the AI helper, the AI game check; and one game or one store. Built: one game's store (on the game's case and its reports, not in Set up), new sign-ups, buying, payouts, new games, the AI game checker, the AI's send-backs, the AI's hide | `#switches` |
| **CountryList** | where Ruken is open, with each country's languages, texts and money | `#countries`, `.onectry` |
| **RuleBook** | strikes, what always needs a person, and the words we send (reasons for games, fan clips, reports; Help's saved answers) | `#rulesr` |
| **AIPage** | what the AI may do alone (quick calls), what it drafts, what it never does; its limit; this week's spot checks | `#ourai` |
| **UpNow** | is everything working: each outside service, and what is off because of it | `#upnow` |
| **OwnerPage** | only the owner: your week, who does what, where Ruken's money goes, hand a room to someone | `#owner` |
| **StaffList** and **StaffPerson** | the team; one person's job, what they can do, sign-ins, worth a look, stop access | `#people`, `#person1` |
| **AccessCheck** | a regular look at who can do what, ticked off one by one | `#access` |
| **Onboarding** and **Practice** | a new person's first week: steps, practice calls judged against the team's real calls, then "Let Rae work alone?" | `#onboard`, `#practice`, `#myweek` |
| **HowWeDoIt** | the staff handbook by room, with suggested changes the owner accepts or not | `#howto` |
| **Record** | everything anyone did, the AI too: by money, by AI, by look-ups, sign-ins; save as a file; and the members' numbers to publish | `#record` |
| **NoticeMaker** | Tell people: a notice to everyone, to makers, or to one game's players, with a warning on risky words | `#tell` |
| **LawDesk** | asks for a copy of someone's data, asks to delete, copyright notices, police asks, things being kept safe | `#law` |

## Who is looking

One account has one job. The same screens are drawn for each (add the class to any screen).

| Job | In the mockup | Rooms and powers |
|---|---|---|
| Owner | Ava (no class) | every room; the only one for Owner; any second yes |
| Lead | Sam (`.vsam`) | every room but Owner; can press the switches; second yes |
| Checker | Theo (`.vtheo`) | To check, Reports, Held, Safety, Our AI's weekly checks, Look up; no money |
| Checker, first week | Rae (`.vrae`) | the same, but every call is looked over by someone else until "work alone" |
| Money | Noor (`.vnoor`) | Look up; answers an ask for a refund; Money, with Payday and Ruken's cash-out, and Held payouts |
| Help | Kai (`.vkai`) | Look up; gives back one payment alone, and asks Money for a second. The Help room comes with slice 11 |
| Read only | Lena, the accountant | sees the whole Record and Money; presses nothing |

A solo founder holds every job (`.solo`), and the Desk says what that means ("While it's just you"). When nobody else on staff may answer a second yes or an ask to look again, the same person may. That is a second press, and the Record says `done alone`. No wait is built.

## State machines

### Staff sign-in

```mermaid
stateDiagram-v2
  [*] --> password
  password --> code: the code app's six numbers
  code --> desk
  code --> code: wrong code (.codebad)
  code --> locked: too many tries (.locked)
  code --> lost: Lost your phone? (.lostp, .lostsent: a Lead or the owner resets it)
  password --> setUp: first time, set up your code app (.setup)
  password --> out: "You're not on staff any more" (.out)
```

As built: a separate staff sign-in on top of the member's own, 12 hours at most, ended after 30 minutes without use, and ended at once by signing out of Ruken, a reset, a pause or leaving staff. Five wrong codes in 15 minutes lock it for 15 minutes. A Lead or the Owner resets a lost code app, and only the Owner resets a Lead's. Nobody on staff can reset the Owner's: [Owner lost their phone](../owner-lost-phone.md) says how. The Owner's very first time is in [Owner's first sign-in to staff](../owner-first-sign-in.md). The back-up codes the mockup draws for the Owner are not built.

### A thing to check (a game, a change, a fan clip, a tick, a hidden picture)

```mermaid
stateDiagram-v2
  [*] --> aiLooks: sent from Studio
  aiLooks --> sentBackByAI: a game with an obvious problem, when the AI is on
  aiLooks --> queue: everything else
  sentBackByAI --> queue: an ask to look again
  queue --> taken: a checker takes it (.took, .mine)
  taken --> letIn: Let it in (.letin)
  taken --> sentBack: Send it back, with a reason from the rule book (.backp, .sentbk)
  taken --> notIn: Say no
  letIn --> lookedOver: a first-week checker's call is looked over (.rae, "Look over Rae's call")
  sentBack --> lookedOver
  lookedOver --> [*]
  letIn --> [*]
  sentBack --> [*]
```

This is a game's path. The mockup lets the AI pass quick calls alone; that is not built, and the owner's rule of 2026-12-22 is that a person plays every game that gets in. With the AI off, as on the live site, every game goes straight to the queue.

A picture or a banner is not in this queue: it shows at once, and waits in Held only when a picture check says no or isn't sure, when our AI hid it later, or when a lock turned out to be wrong. No picture check is switched on. A link that breaks Ruken's own rules waits in Held. A person can lock a picture that could harm a child, also one that is up and that our AI has a card about, and it then leaves Held for Child safety. They can lock a post the same way, in Held, on a report, or on its page once staff took it down, a private message on its report, a name, a line or a link that our AI has a card about in Held, and a clip or a picture of a game or of an extra on its case, once the Privacy page covers it (`POST_LOCK_SINCE`). Until then they hide a post and tell the owner, leave a name, a line, a message or a game as it is for the owner, and send the address of a link to the owner and keep it out. Someone who may want to hurt themselves comes before all of these, on a card that waits for a person whatever becomes of the post; it isn't switched on. Every picture there is blurred until it is tapped, and `Let it show` can't be pressed until the picture has been seen; `Keep it out` and the lock always can.

An ask to look again goes to a person who did not make the first call, unless nobody else on staff may answer it. It can be asked once for each decision.

### A report

Queue, then one case: what they said, what the AI found (or that it hasn't looked), then Take it down or Leave it up. A strike is given from the person's account, and a reported page, post or help message has `Open their account` for whoever wrote it. Many reports on pages can be decided at once (`.actmany`). Strikes lead to a suspension; a ban for good is a person's call with a second yes. A ban keeps a scrambled copy of the phone number and nothing else, and no face (`#banned`). A Lead or the Owner can lift a suspension (`.liftq`). Skip, on a reported page, goes back to the list and decides nothing. Asking the reporter for more is not built.

### Second yes (money, a ban for good, the big switches, a notice to everyone)

```mermaid
stateDiagram-v2
  [*] --> drafted
  drafted --> asked: the first person asks, with why
  asked --> approved: a second person with the right job says yes
  asked --> refused: says no, with why
  asked --> takenBack: the asker takes it back
  approved --> running: sending (.sending)
  running --> done
  running --> partFailed: some didn't go through (.pfail)
  running --> stopped: Stop, after its question (.stopq)
  done --> [*]
```

Used today by: closing an account for good, a refund that needs Money, a higher AI limit, turning new sign-ups, buying or payouts back on, closing a month, giving money back on a dispute, a fix of the books, what Coinflow answered about a payout nobody can explain, cashing out Ruken's share (`#rcash`), another place for Ruken's money, payday (`#payrun`: "Pay $18,931.14 to 471 people?"), and what becomes of held money: paying it after all, or giving it to the makers' pool (`#heldpay`). The rest of the drawing waits for its slices: closing many accounts for good, a notice to everyone, letting a staff member start and say yes to money, publishing the members' numbers.

### A payout that looks wrong

As drawn, the AI may hold it (`.held`) and say what it saw. As built, a person holds it and the AI has no part: `Look at these first` on Payday points at three plain counts, and the plays behind a share show which accounts it came from. A person clears it or confirms it was fake, and either needs the second yes. Everyone with a part of it reads why in Money, and can ask about it there.

### A help chat

```mermaid
stateDiagram-v2
  [*] --> aiAnswers: the member asks Ruken
  aiAnswers --> closed: answered
  aiAnswers --> queue: the AI passes it on, or the member asks for a person, or two days pass
  queue --> taken: Help takes it (.took)
  taken --> drafted: the AI drafts an answer from the rule and the chat so far
  drafted --> sent: Help changes it or not, then sends (.edited, .sentc)
  taken --> refundAsk: asks Money to refund (.refund)
  taken --> handed: handed to another room (.handed)
  sent --> closed
  taken --> closed: Close without an answer, after its question
```

### A big switch

On, then "Turn <thing> off?" with a why (ReasonCard), busy, off (and every screen in the members' app that depends on it says so), then turning it back on: asked, second yes, on. Only the owner or a Lead can press one (`.locked` for others). A broken outside service can turn one off by itself and says so on Up now (`.broken`); that part is not built. Of the switches built, only new sign-ups and buying need the second yes to come back on. The others take one more press.

### A staff member

Added (invite sent, `.unsent` if the text failed), first week, working alone, job changed, paused, lost their phone (reset), taken off staff with a why (`.gone`). Leaving hands each of their rooms to someone ("Who takes Law?"); as built, the Owner gives a room to someone from the Owner room. The text is not built: a new person sees that they are on staff at `/staff/sign-in`.

### The law desk

Each ask is its own small case: a copy of someone's data (the AI gathers it, a person looks, then it is sent), delete an account, a copyright notice (take down or keep, the other side told), a police ask (answered by the owner only), keep someone's things safe for a while and stop keeping them, and a child safety report (always a person, reported where the law says).

Only the last one is built, as a room of its own, Child safety. The file is locked away, the Owner reports it to the CyberTipline by hand and types the report's number, and the case is kept with no end. Words that our AI locks go to the same room, and so do a clip or a picture of a game or of an extra in its store that our AI locks, or a person from its case. When it isn't harm, a picture goes back to Held, a post goes back up, and a game's clip or picture goes back in its game, or on its extra. Something its owner took away while our AI looked at it has a case too, and never goes back. When the lock was a mistake and nothing was reported, who they are is cleared from it 7 days later. The other asks reach the Owner through Help on the site and are done by hand until the law desk has its own unit.

## Page flow

- In: only the staff sign-in. Nothing in the members' app links here.
- Inside: every name, game and payment anywhere opens its one page (AccountPage, GamePage, PaymentPage); Back returns to where you were. Look up finds people, studios, games, clips and payments by name, phone or a typed question ("96 failed buys on Tuesday").
- Out: "See it on Ruken" opens the members' app in a new tab; "How we decide, for members" shows the public page on `site.html#decide`. That page is not live, and nothing links to it.

## What it needs from the server

This list is the mockup's, and its names group the work by job. In the code, `record`, `childsafety` and `staff` are features of their own, reports and strikes live with the things they are about (`reviews`, `talks`, `profiles`, `accounts`), and the Second yes machine is `src/features/staff/rooms/asks.ts`.

`staff`: sign-in with a code app, jobs and what each may do (checked on the server for every read and every press, never only hidden on the screen), the Desk's counts, staff people, access checks, onboarding and practice. `record`: an append-only line for every press, look-up, AI call and sign-in, with who and why; export. `moderation`: queues, take, decide, look over, strikes, suspensions, bans, held pictures. `checks`: the other end of Studio's "Send for a check". `help`: chats, AI drafts, saved answers, hand-offs. `lookup`: search and the three one-pages, with the WhyGate on personal details. `ruken-money`: money in and out, payday with its asks, held payouts, disputes and refunds, who can be paid, month close, cash-out, tax forms. `safety`: the AI's odd-play findings, age checks. `law`: the asks and what is kept safe. `tell`: notices and the texts Ruken sends. `numbers`: charts and Ask AI. `setup`: switches, countries, rules, the AI's limits and spot checks, up now. `approvals`: the one Second yes machine, used by every room above.

## Not drawn or not settled

- The staff portal's pages draw a person's address as `ruken.io/fastfrog` with no @. The owner picked the @ shape (card, 2026-12-12 06:59 UTC), so these are to be redrawn as `ruken.io/@fastfrog`.
- Settled by Slice 8: the member's own sign-in, then a separate staff session with a short life.
- Settled by Slice 8: "Sure" is 90 or more out of 100, "Fairly sure" 60 to 89, "Not sure" less. The AI acts alone only from 95. Once the Owner lets it, that goes for new posts too, and it stops itself when staff put back more than 1 in 10. No data is behind these numbers yet; the weekly checks in Our AI are what should move them.
- Settled by Slice 8, where the mockup says one thing in two ways: staff read "Our AI" and never "Ruken AI"; the list of asks to look again is "Look again"; what waits for a second person is "Needs a second yes"; and a day is "December 25, 2026", or "Friday, December 25" for the day decisions go out.
