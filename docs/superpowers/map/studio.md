# Studio (Maker studio, Creator studio, money)

Part of the [component and architecture map](README.md). Mockup: `studio.html` (336 states in the Studio gallery, plus the studio money and creator earnings states that moved here from the money gallery on 2026-12-12, PRs 70 and 71). The "+" on the menu bar opens Studio, and Studio holds both Maker studio and Creator studio (owner, 2026-12-06 21:25 UTC). Slices: `makers` (roadmap slice 4), `store` (slice 9), `money` (slice 10), `creators` (slice 10a). Proposed addresses: `/studio`, `/studio/games`, `/studio/g/<game>/...`, `/studio/team`, `/studio/money/...` and `/studio/creator/...`.

Studio is where things are made and sent to Ruken. Everything a maker or creator sends is checked before members see it, so most screens end in "Send for a check" and most rows carry a state mark. It is built from whole screens, not cards: one question per screen while adding, one list per screen while running a game.

## Components

Shared: AppShell, TopRow, MenuBar, LanguageButton, Card (for small questions over a screen), Dim, Toast (with Undo), Button, IconButton, Tabs, Chips, Switch, ChoiceList, TextField, TextArea, PriceList, DayPicker, TimePicker, Face, PersonRow, Skeleton, Spinner, FailedState, EmptyState, ShowMore, ClipPlayer, ShareCard, ReportCard, SignInAskCard, AppealCard, VerifiedInfoCard, GamepadHelpCard, GamepadKeyboard, HintRow, FocusRing.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **StudioHome** | the front door: Studio inbox count, Add a game, Post a fan clip, Link your stream | `#home` (`.newmem`, `.signedout`) |
| **QuestionScreen** | one question, Back and Next, with "Finish later" and "Throw this draft away" | `.scr.q` |
| **StateMark** | the mark on a row: Live, Comes out <day>, Waiting for a check, Sent back, Not finished, Retired, Hidden, In the feed | row tags |
| **GameRow** | a game with its state and one line of news | `#games` rows |
| **StudioSwitcher** | "Your studios": each with your role, and Start a new studio | `#games.switchp` (`features/studio/team`) |
| **GameHome** | one game: what is still needed before it comes out, good ideas, then its rooms | `#live` (`.prelaunch`) |
| **CheckList** | "Check it, then send": every answer with Change, Try it first, the machine's report, Send for a check | `#check` |
| **MachineReport** | "Our machine checked it": what it found, with the websites the game uses | `#autocheck` |
| **FixList** | "needs 2 small fixes": each fix with Fix it, then Send it again | `#sentback` |
| **FileSource** | where the game's files are: GitHub (pick a project) or a .zip; made with; versions players pick from | `#q-files` |
| **ClipSlots** | upright clips, wide clips, pictures, each with a count and a most | `#q-clips`, `#clips` |
| **ContentQuestions** | "What's in <game>?": eight topics, each a choice, which sets the age mark | `#q-age` |
| **VersionList** | versions with Go back to this, Go forward to this, Send to everyone; the versions players pick from | `#versions` |
| **TryFirst** | "Try it first": a link to try the game on a phone before it is checked. It works for 7 days, for the maker and the playtesters | `#preview` |
| **PlaytesterLists** | Asking, Invited, Playing; Let <name> play, No, Stop, Take back | `#testers` |
| **StoreList**, **ExtraPage**, **BundleMaker**, **SaleMaker** | the game's store: extras and the pass with what sold, a bundle, a sale with days and percent off | `#r-store`, `#x-one`, `#bundle`, `#sale` |
| **AchievementList** and **AchievementPage** | each with how many players have it, the name the game uses (Copy), Retire | `#r-ach`, `#a-one` |
| **NumbersPage** | charts for one game by 7 days, 28 days, 12 months, since it came out: each day, from the feed to playing, each clip, who comes back beside games like it, where players came from, what they played on where they live, what made the money and how the review score moved; every count of players to the nearest 10; Get a spreadsheet; Share while nobody has played | `#r-numbers` |
| **ReviewAnswers** | the game's reviews with Answer, Change my answer, Report | `#r-reviews` |
| **TalkTools** | the game's talks with Pin it, Close it, Open it again, Answer | `#r-talks` |
| **LanguageCheck** | look over the words Ruken's AI wrote in another language, line by line | `#langs`, `#langcheck` |
| **TeamPage** | people, who can do what, invites, Show me on the page, Leave | `#team` (`features/studio/team`) |
| **HeldStudio** | a studio Ruken paused: until when, why (for its Owners) and asking for another look | (`features/studio/team`) |
| **JoinStudio** | an invite, and saying yes or no to it | `#joinstudio` (`features/studio/team`) |
| **MoveGame** | moving a game someone already has into a studio they are an Owner of: which game, which studio, what changes (`/studio/move`) | not drawn (`features/studio/team`) |
| **GameLooks** | one game for someone who sees its numbers and changes nothing | `#live` (`features/studio`) |
| **StudioPage** | the studio's own rooms: Team, Help from Ruken, Verified tick, Money, AI helpers and keys, What we tell you about, History | `#studiohome` |
| **StudioInbox** | Everything, Needs you, News; money rows for whoever shares a studio's money | `#inbox` |
| **HistoryList** | every change, by who, with Undo on the ones that can be undone | `#history` |
| **KeysPage** | AI helpers and keys: make a key, remove one, what an AI helper's ask looks like | `#agent` |
| **KitPage** | the Ruken kit: get the Godot package, the guide | `#kit` |
| **MoneyPage** | how you're paid, who gets a share, creator pool, Bring a fan, statements | `#money` |
| **Statement** | one month: what the studio made line by line, each with Ask, then how it was shared out; Save as a file | `#statement` |
| **PayoutChoice** | "How do you want your money?": Cash to a bank or USDC to a wallet | `#cashout` |
| **PayoutSetup** | where we pay you (Coinflow checks it), then "Is it you?" (password, or a texted code), then the tax form | `#addpay`, `.pwp`, `#tax` |
| **SharesEditor** | change who gets what; everyone has to say yes | `#shares`, `#sharesyes` |
| **CreatorPool** | pay creators on or off, how much of what the games make, how it splits between fan clips and streams | `#cpool` |
| **SplitView** | "How <studio>'s money is shared", in pictures: an extra, a member's play, inside the studio | `#splitview` |
| **BringAFan** | your link, the fans you brought | `#bringfan` |
| **CreatorHome** | your fan clips with their state, your streams, what you earned | `#c-home` |
| **FanClipSteps** | Which game is it, add your clip, say something, sent for a check | `#c-pick`, `#c-up`, `#c-say`, `#c-sent` |
| **StreamLink** | link Twitch or Kick; unlink | `#c-link` |
| **CreatorEarnings** and **CreatorStatement** | what you earned, where it came from, how you're paid, statements | `#c-earn`, `#c-stmt` |

## What Slice 9 built

The Studio lives at `/make`, not at the proposed `/studio`.

| Drawn | Address | Built as |
|---|---|---|
| **StoreList** (`#r-store`) | `/make/<game>/store` | `StoreRoom`: each extra with its state and how many sold. It says why no player sees them: buying isn't open yet, Ruken turned this store off, or the maker took the game off Ruken |
| `#x-kind`, `#x-more`, `#x-price` | `/make/<game>/store/new`, `/make/<game>/store/<extra>/<step>` | `ExtraQuestion`: what it is, its name, what it says and its picture, its price. The fifth step is the extra's own page. A season pass has a last day at most 365 days away |
| **ExtraPage** (`#x-one`) | `/make/<game>/store/<extra>` | `ExtraScreen`: every answer with Change, Send for a check, take out and put back, and Delete for one players never had |
| **AchievementList**, **AchievementPage** (`#r-ach`, `#a-new`, `#a-one`) | `/make/<game>/achievements`, `/new`, `/<achievement>`, `/<achievement>/<step>` | `AchievementsRoom`, `AchievementQuestion` and `AchievementScreen`, with Retire. In production they open and send none until the Privacy lines are live |
| **KitPage** (`#kit`) | `/make/<game>/kit` | `KitPage`: the one script line, a guide for each thing a game can tell Ruken with the game's own codes, and `KitSignals`, which adds, stops and starts stats and events |
| Achievements, stats and events in **NumbersPage** (`#r-numbers`) | `/make/<game>/numbers` | three cards. A group under 10 people has no number |

A change to an extra or an achievement that is out waits beside it, and players keep the old one until a person at Ruken says yes. One that was sent back shows why, in the room, on its page and in the Studio inbox. The terminal, its AI tools and the API do all of it too.

**Drawn, not built:** **BundleMaker**, **SaleMaker**, prices in other countries (`.ctryp`), the Godot package and every other engine's, and `Saves on every device`. What the maker earned came with Slice 10. [Section 14.2 of the Slice 9 spec](../specs/2026-12-22-slice-9-store-design.md#142-scope-rulings-drawn-or-planned-and-not-built-here) says where each goes.

## Files and versions (Slice 4b)

| Drawn | Address | Built as |
|---|---|---|
| **FileSource** (`#q-files.zip`) | `/make/<game>/files` | `FilesQuestion`: On GitHub or On my computer. `ZipUpload` sends the .zip in parts of 10 MB, so a lost connection costs one part, and it is checked as soon as it is here |
| New version (`#r-version`) | `/make/<game>/versions/new` | `NewVersion`: what players have, what is newest on GitHub or a .zip, and the news that goes out with it |
| **VersionList** (`#versions`) | `/make/<game>/versions` | `VersionsRoom`: every version that was sent, with Go back to this and Go forward to this |

Room (`src/features/gamefiles/room.ts`): all files of one maker's games take up at most 20 GB together, with every copy still there and every .zip that waits for its other games. A maker brings in new files at most 60 times an hour, refused ones too, where a .zip counts as it starts and again as it lands, and has at most 100 games. Once a day the job that empties deleted accounts also takes away copies nobody can open: one that never became a game's, after a day, and one that was never sent and that newer files took the place of, after 30 days. A program for a computer or a phone (`.exe`, `.apk` and the like) is refused.

Players get an older version again right away, as a person checked it before. Three kinds can't come back without a new check: one that no player ever had, one that was let in for older players than the game is for now, and one from before Slice 4b, as nobody wrote down who it was for. A version that waits for a check goes on waiting.

The versions players pick from ([design](../specs/2026-12-28-slice-4b-versions-players-pick-design.md)):

| Drawn | Address | Built as |
|---|---|---|
| The list (`#versions.editions`, `#q-files.edition`) | `/make/<game>/versions` | `EditionList`, under the versions that were sent, with what each still needs. `GameHome` lists them too |
| Add a version | `/make/<game>/versions/add` | `EditionQuestion`: its name, what's different and who it's for |
| One version (`.adult`, `.classic`) | `/make/<game>/versions/<version>`, and `/words`, `/files` and `/ages` under it | `EditionScreen`: how it stands with a check, its answers, Try it, Send it for a check and Throw it away. `EditionQuestion` asks each part |

**Drawn, not built here:** `Only playtesters have this` with Send to everyone.

## What Slice 10 built

Built, shut: production answers `404` for every address here until Ruken can pay people. Sharing and Bring a fan each have a gate of their own as well. Previews run all of it on made-up money.

| Drawn | Address | Built as |
|---|---|---|
| **MoneyPage** (`#money`) | `/studio/money` | `MoneyPage`: an ask that waits for you, your own pay and what is in its way, then each studio whose money you share, with its open months, its statements, and what is held. Two people who share a studio each see their own pay, and of the other only that their share waits, or that it waits until they add a bank or wallet |
| **Statement** (`#statement`) | `/studio/money/statements/<statement>`, and `/file` | `StatementPage`: each line with how it was worked out, `LineAsk` beside it, how the total was shared, and Save as a file |
| **PayoutSetup**, **PayoutChoice** (`#addpay`, `#cashout`, `.pwp`) | `/studio/money/pay`, `/studio/money/pay/add` | `PayPage`, `AddWay` and `SureCard`: a bank in Coinflow's own form or a USDC wallet, after a password or a code |
| `#tax` | `/studio/money/tax` | `TaxPage`: where someone pays tax, then the form at whoever files it |
| **SharesEditor** (`#shares`, `#sharesyes`) | `/studio/money/shares`, `/studio/money/shares/<ask>` | `SharesPage` to ask, and `ShareAskPage` to answer: old and new shares side by side. It counts from the next month, once everyone said yes |
| **BringAFan** (`#bringfan`) | `/studio/money/fans`, and the link itself, `/join/@<name>` | `FansPage` and `FansCard` |
| **SplitView** (`#splitview`) | `/@<name>/money` | the public page: whose shares, and no amount |
| Money rows in **StudioInbox** (`#inbox`) | `/make/inbox` | `notices.ts`: a final statement, pay that was sent, a bank that said no, a changed way, held money, shares and an answer |

What someone earned also stands in the Store room and in Numbers. The terminal, its AI tools and the API read the same money and change none of it.

**Drawn, not built:** `Remind` with its text (Slice 11). [Section 14.2 of the Slice 10 spec](../specs/2026-12-22-slice-10-maker-money-design.md#142-scope-rulings-drawn-or-planned-and-not-built-here) says where each goes.

## What Slice 10a built

Production keeps the gates shut. On a preview, + opens `/studio`. A creator with something left can still Delete or Unlink after a gate shuts.

| Where | What opens |
|---|---|
| `/studio/creator` | **CreatorHome** with your clips, streams and earnings |
| `/studio/creator/post`, `/studio/creator/clip/<post>` | **PostSteps** picks a game, uploads and sends. **ClipPage** shows the check, the reason if sent back, and the way to replace or delete the clip. |
| `/studio/creator/streams` | **StreamsPage** links Twitch or Kick and asks before Unlink. The provider returns to `/studio/creator/streams/back/<place>`. Only previews have a stand-in provider. |
| `/make/<game>#in-feed` | **InFeed** holds **GameCard** for Fan clips (on at first) and the Playing now switch (off at first). The first switch also controls streams of the game. |
| `/studio/money/creators`, then `/<ask>` | **CreatorPool** sets the share and the split. **PoolAskPage** takes each answer. Everyone must agree before it starts next month. |
| `/studio/creator/earned`, then `/<month>` | **EarnedPage** and **EarnedMonth** are the drawings CreatorEarnings and CreatorStatement. Open a month, download its file or ask about a line. Payouts are off. |

## State machines

### One thing sent to Ruken (a game, a change, an update, an extra, an achievement, a fan clip, a language)

This one machine is the heart of Studio. Build it once (the Check machine in `components.md`, its server side in `moderation`) and give every kind of thing the same marks and words.

```mermaid
stateDiagram-v2
  [*] --> notFinished: started, "Finish later"
  notFinished --> thrownAway: Throw this draft away, after its question
  notFinished --> waiting: Send for a check
  waiting --> sentBack: small fixes (#sentback)
  sentBack --> waiting: Send it again
  sentBack --> lookAgain: Don't agree? Ask us to look again
  waiting --> notIn: didn't get in (#notin)
  notIn --> lookAgain
  lookAgain --> waiting
  waiting --> passed: passed the check
  passed --> comesOut: a game with a day picked (#live.prelaunch)
  passed --> live
  comesOut --> live: the day comes (#golive, "You're in.")
  live --> offRuken: Take it off Ruken, after its question
  offRuken --> live: Put it back on Ruken
  live --> retired: an achievement retired; players who have it keep it
```

A change by someone who "can edit" first needs an Owner's OK (`#okchange`: Yes, send it for a check, or Send it back to Leo).

### Adding a game

```mermaid
stateDiagram-v2
  [*] --> studioName: first time only (#q-maker)
  studioName --> name: #q-name (its address is checked and another offered if taken)
  [*] --> name
  name --> line: #q-line
  line --> files: #q-files
  files --> clips: #q-clips
  clips --> about: #q-about
  about --> kind: #q-kind
  kind --> facts: #q-facts
  facts --> whatsIn: #q-age
  whatsIn --> when: #q-when
  when --> deal: #agree (the maker deal)
  deal --> check: #check
  check --> waiting: Send for a check (#check.waiting)
```

| Step | Its machine | Drawn states |
|---|---|---|
| Name | Form + Check | typing, taken, the address offered |
| Files | Upload, or a link to GitHub | GitHub not linked, pick a project, copying (`.copy`), copy failed; .zip going up (`.zgoing`), failed, no `index.html` inside |
| Clips | Upload + Check per clip | none yet, going up, Stop, failed, the most reached |
| When | Choice + DayPicker + TimePicker | right away, on a day I pick, another time (`.timep`) |
| Check | Loader + Command | the machine's report clean or with one thing to fix, websites the game uses (`.sitesp`), sending, didn't send |

Every step keeps its answers on "Finish later" (`#games.saved`), and each answer can be changed alone later from the Game page room (`.onechange`).

### Running a game

Each room under the game's home is a Loader with an empty state, plus Commands with Undo where a tap changes something members see.

| Room | Hash | What is in it |
|---|---|---|
| Game page | `#r-page`, `#r-post`, `#clips` | About, What's new (post, change, delete an update), clips and pictures, good to know; "Send changes for a check" |
| Make it yours | on the game page itself (`game.html#edit`) | colours, font, banner |
| Store | `#r-store`, `#x-kind`, `#x-more`, `#x-price`, `#x-one`, `#bundle`, `#sale` | add an extra or a pass in steps, price with "You get about", prices around the world (`.ctryp`), take out and put back, bundle, sale |
| Achievements | `#r-ach`, `#a-new`, `#a-one` | add in three steps (name, how, secret or not), retire |
| Versions | `#versions`, `#r-version` | send a new version, go back to an older one after its question (`.rollq`), versions players pick from |
| Playtesters | `#testers` | invite friends or by link, let in, say no, stop one after its question |
| Languages | `#langs`, `#langcheck` | add a language, look over the AI's words, take one off |
| Numbers | `#r-numbers` | charts; no numbers yet, with Share; money or reviews that didn't load; spreadsheet being made, ready, failed |
| Reviews | `#r-reviews` | answer, change the answer, report |
| Talks | `#r-talks` | pin (one moves the other down), close and open, answer, report |
| Kit | `#kit` | how the game tells Ruken about buys and achievements |

### The studio and its team

```mermaid
stateDiagram-v2
  [*] --> invited: Invite someone (#team.invitep)
  invited --> onTeam: Join (#joinstudio)
  invited --> [*]: No thanks, or the invite is taken back
  onTeam --> onTeam: role changed (#team.rolep): can see numbers, can edit, Owner
  onTeam --> [*]: removed after its question, with Undo
  onTeam --> leaving: Leave (#team.leavep)
  leaving --> [*]: an Owner who leaves picks who takes over, or gives the games to Ruken, or takes them off
```

Verified tick (`#verify`): pick maker or studio tick, finish the list (photo ID, a link on your website or an email from it, two-step sign-in), ask, then waiting, got it, not this time, not yet, turned off, ask us to look again.

### Money

```mermaid
stateDiagram-v2
  [*] --> nothingYet: #money.nothing
  nothingYet --> needsPay: money is coming, no way to pay you yet
  needsPay --> addPay: Add one (#addpay)
  addPay --> isItYou: Save (.pwp: password, or a texted code)
  isItYou --> checking: Coinflow is checking (.paywait)
  checking --> addPay: didn't work (.payfail), or Coinflow is down (.cfdown)
  checking --> needsTax: saved, "One more thing: the tax form"
  needsTax --> ready: Sign and send (#tax, United States or somewhere else)
  ready --> paid: paid from the 15th
  paid --> ready: next month
```

- Each person on the team has their own way to be paid and their own tax form; a share waits until its person is set up. An Owner can remind them (`#money.reminded`) once Slice 11 sends texts.
- Changing shares or the creator pool is asked of everyone and needs every yes (`#shares.asked`, `#sharesyes`, `#cpool.leoask`); it can be taken back while it waits.
- A statement line can be asked about (`.lineqp`); the ask goes to staff's own room for it, and the answer comes to the Studio inbox.
- Creator earnings use the same PayoutChoice, PayoutSetup and tax form (`.cr`), on their own pages (`#c-earn`, `#c-stmt`).

### Creator studio

```mermaid
stateDiagram-v2
  [*] --> pickGame: Post a fan clip (#c-pick)
  pickGame --> pickGame: this game doesn't take fan clips (.coff)
  pickGame --> addClip: #c-up (going up, Stop, failed, done)
  addClip --> say: #c-say
  say --> waiting: Send for a check (#c-sent)
  waiting --> inFeed: passed (#c-clip)
  waiting --> sentBack: #c-clip.cback, Pick another video or Ask us to look again
  inFeed --> hidden: the maker turned fan clips off (#c-clip.chid)
  inFeed --> [*]: Delete clip
```

Streams: link Twitch or Kick by saying yes on their site (`#c-link.lkwait`), then live streams of Ruken games show in the feed and on the game page; Unlink after its question.

## Page flow

- In: the "+" on the menu bar, "Edit in studio" and "Post a fan clip" on a game page, "How to ask for a tick" on a profile, a Studio inbox row, an invite in the member inbox, "Add your game" on the landing page (signed out: `#home.signedout`, then Sign in first).
- Out: See it on Ruken (the game page), See it in the feed, the member inbox, Help, the maker deal on `site.html`, GitHub, Twitch and Kick to say yes, the Ruken kit's guide.

## What it needs from the server

`studio`: my studios and roles, a studio's games with states, a game's draft answers saved step by step, the studio inbox, history with undo, notify choices. `checks`: send, state, the machine's report, fixes, look again. `files`: link GitHub, list projects, copy a version, take a .zip, versions, roll back, preview links. `media`: clip and picture uploads. `store`: extras, pass, bundle, sale, prices by country. `achievements`: add, retire. `playtests`: asks, invites, stop. `languages`: AI words, look over, send. `numbers`: charts and the spreadsheet. `reviews` and `talks`: the maker's tools. `team`: invites, roles, leave and hand over, the verified tick ask. `keys`: make and remove keys, AI helper asks. `maker-money`: what is coming, statements, shares and their asks, the creator pool, Bring a fan, payout choice and setup through Coinflow, tax forms. `creators`: my fan clips, post one, my stream links, my earnings.

## Not drawn or not settled

- Studio draws a studio's address as `ruken.io/cloudhop` with no @; the owner picked the @ shape (card, 2026-12-12 06:59 UTC), so these screens are to be redrawn as `ruken.io/@cloudhop`.
- Settled by Slice 10: money is paid as cash to a bank or as USDC to a wallet, and as nothing else (owner, 2026-12-12 04:59 UTC). What holding it as USDC costs is in Coinflow's contract, which nobody has yet.
- The owner's Twilio registration for texts (slice 11) is outside this map.
