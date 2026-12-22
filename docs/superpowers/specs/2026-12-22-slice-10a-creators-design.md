# Slice 10a: Creators — design and plan

Roadmap "Slice 10a: Creators" in `docs/superpowers/plan.md` (lines 182–193; queue row line 239, lane 3, waits on "slice 10 merged; Creators mockups approved"): fan clips from any member, live streams from Twitch and Kick, a creator's page and studio, creator pay out of the maker's part, and the "playing now" pulse. It is written on top of the Slice 10 spec (`2026-12-22-slice-10-maker-money-design.md`) and takes what earlier slices handed on: the fan clips queue and its two switches (Slice 8), and the creator pool, `What you earned` and creators' statements (Slice 10).

The slice has five parts. **Fan clips**: a member uploads a clip, a person or an approved check passes it, and then others see it. **Streams**: a creator links Twitch or Kick, and Ruken shows that they are live while they play a Ruken game. **Where they show**: the feed, the game page, a profile, and one address for each. **Creator pay**: a maker may give part of what their games make to the creators who bring new players, on Slice 10's ledger and payouts. **The pulse**: how many people are playing a game now, when its maker wants it shown.

**What opens in production when this merges: the pulse, and nothing else.** Fan clips, streams, the record of who brought a player, and creator pay each sit behind a gate that is shut there. The addresses answer `404`, no button leads to them, and no row is written. Each gate opens by the owner's word, in a small PR of its own (section 2). Fan clips have the longest list, because children may be in them.

**No money moves anywhere in this slice.** It adds no way to pay anyone. Creator pay is lines on Slice 10's ledger, paid by Slice 10's payday, whose provider is `off` in production and a fake elsewhere.

Picture of record: `docs/mockups/player/feed-a-reels.html` (`#fresh.fanclip`, `#fresh.live`, `#fresh.playing`), `studio.html` (`#home`, `#c-home`, `#c-pick`, `#c-up`, `#c-say`, `#c-sent`, `#c-clip`, `#c-link`, `#live`, `#cpool`, `#c-earn`, `#c-stmt`, `#cashout.cr`, `#addpay.cr`, `#tax.cr`, `#splitview`), `game.html` (`#ruken.fans`), `profile.html` (the creator's page) and `staff.html` (`#fanclips`, `#report1.clip`, `#payrun`, `#switches`). States: `docs/superpowers/map/feed.md`, `game.md`, `profile.md`, `studio.md`, `staff.md`. References, as `AGENTS.md` asks: a fan clip follows Instagram Reels, the Creator studio follows the makers' Studio on `main`, a statement follows Xbox's order history, the staff room follows Slice 8's To check.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where they disagree or are silent, section 15 says which reading was taken; each is the owner's to overturn.

**Words used here.** A *creator* is any member who has posted a fan clip or linked a channel. A *post* is one fan clip or one live stream. A *channel* is a creator's Twitch or Kick name. A *place* is Twitch or Kick. The *creator pool* is what one studio gives its creators in a month; the *makers' pool* is Slice 10's. *Studio*, *month*, *cents*, *final* and *the open month* mean what they mean in Slice 10. "(proposed)" marks words the owner has not approved.

## Outcome

- **Fan clips.** Any member can post a clip of any game that allows it: 15 to 60 seconds, up to 95 MB. Nobody else sees it before it is passed. The creator hears either way, and can ask once for another look by a different person.
- **In the feed** the creator leads, the game's maker shows under it, and Play opens the game.
- **Streams.** A creator links a channel once. While they play a Ruken game on Ruken and are live, the feed, the game page and their profile say so, with Play, and Watch here or on Twitch or Kick.
- **A maker decides** whether fan clips and streams of their game show, and whether the pulse does. Turning clips off hides them; turning them on brings them back.
- **Creator pay.** A studio can give 5, 10, 15 or 20 percent of what its games make. Each game's part goes to creators by the new, paying players each one brought. Everyone who shares the studio's money must agree.
- **`What you earned`** shows each month, where it came from, and when it's paid. It uses the same bank or wallet, the same $25 and the same payday as makers.
- **The pulse**: `312 playing` beside a game's name, off until its maker turns it on.
- **Ruken** has a room for fan clips to check, reports on clips and streams, and two switches that turn uploads or streams off for everyone.

Not here: a real Twitch or Kick account, a real AI check, real pay (Gate 3); texts and pushes about any of it (Slice 11); the page with all fan clips of one game, which nobody has drawn.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-22 19:26 UTC**: "V1s way and they're approved". The makers' pool goes by each paying member's own hours, and shares, the split page and Bring a fan open with their Privacy lines. **It covers Slice 10's rows only.** What this slice keeps about people needs its own yes.
- **`2026-12-21T02:17:42Z`** (`owner-rules.md` line 397): "Keep database migrations additive and rehearse them first. Spend $0. Make no live vendor account, fee, secret or irreversible changes."
- **2026-12-17 05:42 UTC**: with no answer, the recommended choice is taken; approvals for production data, production secrets, external spend and irreversible actions still apply.
- **2026-12-12 05:42 UTC** (line 363): until the first hire, the owner's one yes is enough for every step that needs two people, and the record marks it "done alone".
- **2026-12-12 04:53 UTC** (card): money from suspected fake play is held, the maker is told plainly, and it goes back if it was fake.
- **2026-12-12 04:30 and 04:41 UTC** (cards): the AI passes the clear fan clips alone; a person sees the unsure ones, a new creator's first clip and every ask to look again. On reports the AI may hide a clearly bad post until a person looks, and nothing more.
- **2026-12-12 03:59 UTC** (line 337): "a game's creator pool is shared among its creators by the real players each brings: people who tapped Play from their fan clip or stream and then played 15 minutes or more."
- **2026-12-12 04:14 UTC** (line 338): "creators under 18 can earn and are paid like anyone; teens can have their own bank accounts."
- **2026-12-06 20:52 and 20:54 UTC** (lines 223, 225, 226): any member can post fan clips of any game, checked first; a maker can turn them off; uploads only; creators are paid out of the maker's cut; the maker decides if the pulse shows.
- **2026-12-04 21:53 and 2026-12-12 14:01 UTC** (lines 5 and 372): "we work in order this time strictly"; parallel builders take "independent items of the same slice only, never items of another slice". **So Slice 10a starts when Slice 10 has merged.**

**`ruken.io` is live**, so Slice 8's six rules for the live database hold here unchanged: every migration strictly additive; expand, then use; no constraint, trigger, index, column or enum value added to something that already exists; each migration one transaction with `SET LOCAL lock_timeout = '5s'`; each rollback file refuses while a table it drops holds a row; spend is $0.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Every unit of section 12, with every outside company behind a port and its `off` or `fake` adapter, and every gate of section 2 open outside production | Starts when Slice 10 has merged, then proceeds under the overnight directive. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **None is needed.** The upload is the browser's own, the player is Twitch's own page in a frame, and signing in to Twitch or Kick is two plain requests | A unit that finds it needs a package stops and asks |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, new cron or secret. One job path joins the hourly cron line that already runs, and the encoder and the file store are the ones in use | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** a Twitch app, a Kick app, their keys and terms, Twitch's or Kick's player in our page, an AI that checks clips, a child-safety matching service, and every real payout. Opening uploads also costs money for encoding and storage (section 3.8) | One owner card for each: "fan clips", "Twitch", "Kick", "creator pay", listed in section 15. The way to build without them is the fakes |
| **Gate 4: production data** | Three create-only migrations reach the live database by the existing deploy. No backfill, no change to an existing table | Covered by the automatic deploy rule and the overnight directive. A rollback file run against tables that hold rows is the owner's |
| **Gate 5: screens no approved mockup draws** | A creator's inbox rows; the one-look check of a new channel; the staff's locked clips; `Not here` when the phone is too narrow for Twitch's player; the line before Twitch's player loads; a creator's held money; the terminal's words | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy, Cookies and Terms lines, the rules for posting, a copyright address, and every word marked "(proposed)". **The legal dates do not move in this slice**: `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED` and `OWNER_READ` stay as Slice 10 leaves them and `tests/features/pages/signed.test.ts` stays green | **Each gate of section 2 stays shut in production until its line is approved.** A gate opens in the same PR as its line, and never without it |
| **Unchanged** | Every existing migration byte-equal; no column, index or trigger on a table an earlier migration made; the private ranker's contract; every field and word an existing `/api/v1` call answers; how a maker's own clips upload and encode; every sum of Slice 10 for a studio with no creator pool | Tested (sections 9 and 10) |

This spec PR changes one file. It does not edit `plan.md`, `owner-rules.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-22 UTC, read only)

**This repository, at the base of this branch.** Slice 8 is part merged. Slices 9 and 10 are plans (Slice 10's as of `4111851`), so everything named from them is a name in a spec, not code.

- **Clips today.** `src/features/games/clips.ts` holds `CLIP_MAX_BYTES = 30_000_000`, reads the whole body into the Worker's memory, checks the first bytes for MP4, MOV or WebM, and wants 15 to 60 seconds. `encodeClips()` asks the encoder container for the sizes; `ladders.ts` holds the key shapes (`clips/<public id>/<shape>-<16 hex>`), `LADDERS_PER_RUN = 30` and three tries. The original is kept beside its sizes for good.
- **The encoder** is `cloudflare/encoder/`, a container on a Durable Object, at most three at once. It writes the sizes, `poster.jpg` and `facts.json` with the length, width and height it measured itself. Outside production `fake-encoder.ts` answers.
- **If the original is missing, `makeLadder()` answers "gone" and empties the folder.** So an original can't be deleted without changing that rule for fan clips.
- **`src/routes/media/[...key]/+server.ts`** answers a clip's sizes as `public, max-age=31536000, immutable`, with no question asked. Pictures go through `pictureAccess()`, which can answer public, private or `404`.
- **The feed.** `createFeedService(deps)` in `src/features/feed/service.ts` takes ranked items and builds a page. The private ranker's contract is not ours to change. `FeedScreen.svelte` draws `FeedOverlay` and `ClipInfo`, and already loads `TasteCard` and `SendCard` only when they are needed. Marks are kept by game (`GameMark`), not by clip.
- **Playing.** `startPlay()` in `src/features/play/sessions.ts` makes a `PlaySession` with its basis. A page that is open says so every 30 seconds in `PlayBeat`, with `attentive` false when the person looked away. Nothing records where a player came from.
- **Age.** `ageBand()` calls someone whose age is unknown `under16`. `docs/superpowers/map/profile.md` line 17: for someone under 18, only friends see more than the name, address, counts and Follow.
- **Staff.** Slice 8 builds the To check queue with one finding, an answer and a look again, and says its queue "is what it will use" for fan clips. `Appeal.subjectKind` and `StaffSwitch.name` are free text, so both take new words with no migration. `ModerationNotice.kind` is a closed list, so creators need a notice table of their own.
- **Child-harm material.** Slice 8 writes: "A child safety report is always a person's and is the owner's today." There is no law desk, no matching service, and no rule for what is kept or who may look. **That is an open owner and legal decision**, and section 3.6 lists what waits for it.
- **There is no Content-Security-Policy on the app.** Only the games gate sends one (`src/features/play/gate.ts`). So a frame from another company needs no policy change today, and if a policy is ever added it must name that company.
- **Cookies.** The live page says: "Ruken has no cookies for ads, and none that follow you to other websites." `src/features/shell/consent.ts` asks about errors and visits only.
- **What `/feed` loads first**, on the branch that sets the new limit (`t3/feed-first-load`, measured from its build with a script that adds up the page's static scripts): 64 files, 125,250 bytes compressed. The limit there is 128,000. **About 2,750 bytes are free.**

### What the vendors' public pages say

Read on 2026-12-22. No account was made and nothing about Ruken was sent.

**Twitch, showing a stream in our page**

| What | Where |
|---|---|
| Only Twitch's own player, and it "should not be obscured in any way by other page elements". HTTPS, and the page's own address must be named as `parent` | [dev.twitch.tv/docs/embed](https://dev.twitch.tv/docs/embed/) |
| The player must be at least 400 by 300 pixels. Playing by itself needs that size and the player on the screen; "The exception is mobile devices, on which video cannot be played without user interaction" | [dev.twitch.tv/docs/embed/video-and-clips](https://dev.twitch.tv/docs/embed/video-and-clips/) |
| A site must "obtain authorization from the applicable Twitch end users before using their channels' content to market or promote a commercial product or service"; must not "modify, replace, interfere with, limit, block, cover, or obscure" the player; must not "target children under 13"; must keep a clear path to the source | [Twitch Developer Services Agreement](https://legal.twitch.com/en/legal/developer-agreement/), Schedule 1 |
| No player "in exchange for any compensation … from a content provider on a site … the content provider does not own" | the same |
| Copies of Twitch's data kept at most 24 hours, deleted when the person takes back their yes, never sold or passed on | the same |

**Twitch, knowing who is live**

| What | Where |
|---|---|
| 800 points a minute for one app | [dev.twitch.tv/docs/api/guide](https://dev.twitch.tv/docs/api/guide/) |
| It can call us when a stream starts, ends or changes. That needs an address of ours open to the web; it is free for people who said yes to our app | [manage-subscriptions](https://dev.twitch.tv/docs/eventsub/manage-subscriptions/) |
| An app that keeps someone's sign-in token must check it every hour | [validate-tokens](https://dev.twitch.tv/docs/authentication/validate-tokens/) |

**Kick**

| What | Where |
|---|---|
| Its player is a page, `player.kick.com/<name>`, with `autoplay` and `muted`. No least size is given | [help.kick.com](https://help.kick.com/en/articles/8010826-how-to-embed-your-kick-livestream) |
| The same rules about covering, permission, pay and 24 hours, **and not on a site that "target children under 16"** | [Kick developer terms](https://dev.kick.com/terms-of-service), Schedule 1 |
| Sign-in with proof of the request; up to 100 people asked about at once, with title, category, a mark for grown-up streams and how many watch; signed calls to us when a stream starts, ends or changes. No published limit on how often | [docs.kick.com](https://docs.kick.com) |

**Both** want 13 or older, and a parent's yes under 18. When asked with a plain request, `player.twitch.tv` set two cookies that last about 13 months, and `player.kick.com` set two of Cloudflare's, all allowed inside other sites' pages. How Twitch marks a stream for grown-ups, and what it sends when someone takes back their yes, was not confirmed; Gate 3 does.

**Cloudflare.** One request can carry at most 100 MB on the plan in use, and a Worker has 128 MB of memory ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Storage is $0.015 for a GB each month, and $0.0185 from 2027 ([R2](https://developers.cloudflare.com/r2/pricing/)); sending files out is free. Containers cost $0.00002 a second for a processor and $0.0000025 for a GB of memory ([containers](https://developers.cloudflare.com/containers/pricing/)).

### What the terms forbid that the mockup draws

| Drawn | The terms | Built |
|---|---|---|
| A stream playing without sound inside the feed, under Ruken's own buttons, words and glass (`#fresh.live`) | Covering the player is not allowed. A phone won't start it without a tap | **The feed shows the game's own clip**, with `LIVE`, how many watch, Play, and `Watch here`. Nothing of Twitch loads until someone asks for it |
| `Sound is on, tap to mute` and a `LIVE · Twitch` plate over the player (`.live.watch`) | The same | Both sit above and below the player. Twitch's own sound button is the sound button |
| Watch here on an upright phone | 400 pixels wide at least; phones are 360 to 430 | Where the page is under 400 wide, the button is `Watch on Twitch`, and a line says to turn the phone sideways to watch here (proposed) |
| The still of a stream that ended (`.live.ended`) | Copies kept 24 hours at most | The game's own clip as the still, with "Rosa was live on Twitch" |
| Watch here on Kick (`.kick`) | Not on a site for children under 16. Ruken takes members from 13 | **Kick is a link out only** until the owner and a lawyer say otherwise |
| Money for creators whose streams bring players | "No embeds in exchange for any compensation from a content provider" | Fits, as we read it: the creator pays Ruken nothing, and what pays them is a player's 15 minutes in the game, not the player window. **A lawyer should read this one**, so it is on the Twitch card |

## Boundaries

- `src/features/creators/` **(new)** holds posts, their files, checks, marks, reports, channels, streams, who brought a player, and the pulse. It knows nothing of money.
- `src/features/money/` gains the creator pool: two files of its own and one step inside the final month. It reads what `creators` wrote, as it reads `store` and `membership`.
- `games` keeps the encoder and the file rules. `play` doesn't change: the play route tells `creators` that someone arrived.
- The feed asks `creators` for posts through a function handed to it. The private ranker is not told, and its contract doesn't change.
- Creator studio screens are in `src/features/studio/creator/`, staff screens in `src/features/staff/`.
- `src/lib/words/en.ts` gains two short words, for the pulse. Everything else is in areas of its own.
- The games Worker and the game's frame don't change.

## 1. Addresses, jobs and consent

| Address | What | Unit |
|---|---|---|
| `/studio/creator` | Creator studio: your clips, your streams, what you earned | D1 |
| `/studio/creator/clip/[post=id]` | One clip of yours and its state | D1 |
| `/studio/creator/post` | Three steps: which game, the clip, your words | D2 |
| `/studio/creator/streams`; `/studio/creator/streams/back/[place]` | Link or unlink a channel; where Twitch or Kick sends the person back | H1 |
| `/studio/creator/earned`, `/studio/creator/earned/[month=month]`, and `…/file` | What you earned; one month; the same as CSV | K2 |
| `/studio/money/creators`; `…/creators/[ask=id]` | The creator pool; one ask about it, with Yes and No | K1 |
| `/c/[post=id]` | One post, on the feed's screen. What Share copies | E1 |
| `/staff/to-check/fan-clips`, `…/[post=id]`; `/staff/to-check/channels` | Clips to check; one clip; new channels to look at | C3; H1 |
| `/staff/reports/clip/[post=id]` | One reported clip or stream | E3 |

| Command | Body | Unit |
|---|---|---|
| `POST /api/creators/posts` | `{ game, bytes, type, says, mine: true }`; answers the new post's id | D2 |
| `PUT /api/creators/posts/[post=id]/file` | the clip itself | D2 |
| `PUT /api/creators/posts/[post=id]`; `DELETE` | `{ says }` while a draft, `{ send: true }`, or `{ lookAgain: "…" }`; delete | D2; D1 |
| `PUT /api/creators/posts/[post=id]/mark` | `{ kind: "like" \| "save" \| "repost", on }` | E2 |
| `POST /api/creators/watched` | `{ posts }`, up to 10 ids | E2 |
| `POST /api/creators/posts/[post=id]/report` | `{ reason, note? }` | E3 |
| `POST /api/creators/streams`; `DELETE /api/creators/streams/[place]` | `{ place }`, answers where to go; unlink | H1 |
| `POST /api/creators/on-air` | `{ session, token }`, from the play page | H2 |
| `GET /api/creators/stream/[post=id]` | is it still live, and how many watch | H3 |
| `PUT /api/make/[game]/creators` | `{ fanClips?, pulse? }` | G1 (`pulse`), F1 (`fanClips`) |
| `POST /api/money/creators`; `PUT /api/money/creators/[ask=id]` | `{ percent, clips }`; `{ answer: "yes" \| "no" \| "take_back" }` | K1 |
| `POST /api/money/creators/questions` | `{ month, line, says }` | K2 |
| `PUT /api/staff/creators/posts/[post=id]` | `{ pass: true }`, `{ sendBack: reason }`, `{ lock: true }`, `{ takeDown: reason }`, `{ putBack: true }` | C3, E3 |
| `PUT /api/staff/creators/channels/[channel=id]` | `{ pass }` or `{ refuse: reason }` | H1 |

`[place]` is a new matcher for `twitch` and `kick`. `[month=month]` is Slice 10's. Every other uses `src/params/id.ts`.

**One new job path, `/jobs/creators`, on the hourly cron line** (`0 * * * *`). It sweeps drafts, notices, stream titles and players who never counted (section 9.3). Fan clips are encoded by `/jobs/encode-clips`, which runs already. No live status is fetched by a job (section 4.2).

**Consent.** `/studio/creator…` and `/c/[post=id]` show the consent question as every page does. `/studio/creator/streams/back/[place]` is a `machine` route, as GitHub's is. `/studio/money/…` and `/staff/…` are covered already. No new cookie of ours: the sign-in to Twitch or Kick keeps its proof in a row for ten minutes and ties it to the person's session.

## 2. Gates

One file, `src/features/creators/gates.ts`, holds five plain values. In production all are false. Everywhere else all are true, and a test asserts both.

| Gate | What it shuts | What opens it, in the same PR |
|---|---|---|
| `uploads` | Posting, checking, showing, marking, sharing and reporting fan clips, everywhere: the screen, the API and the terminal | Everything in section 3.6, the Privacy line, the rules for posting, and the owner's yes to the cost |
| `streams` | Linking a channel, going on air, and every stream shown | A Twitch app under Ruken's own name, its Privacy line, a lawyer's look at the terms |
| `playerHere` | Twitch's player inside our page. While shut, `Watch here` is `Watch on Twitch` | The Cookies and Privacy lines about Twitch's player |
| `brings` | Keeping which post brought a new player | The Privacy line about it |
| `pool` | The creator pool, creators' statements and `What you earned` | `brings`, its Privacy line, and the maker agreement's words about it |

| Address or command | Open when |
|---|---|
| `/studio/creator`, `/c/…`, `mark`, `watched`, `report`, a game's `fanClips`, `/staff/reports/clip/…` | `uploads` or `streams` is, for posts of the kind that is open |
| `/studio/creator/post`, `/studio/creator/clip/…`, `/api/creators/posts` and `…/file`, `/staff/to-check/fan-clips…` | `uploads` |
| `/studio/creator/streams…`, `/api/creators/{streams,on-air,stream}`, `/staff/to-check/channels` | `streams` |
| `/studio/creator/earned…`, `/studio/money/creators…`, `/api/money/creators…` | `pool` |

- **No page links to a `404`.** The same `gate()` that answers an address decides whether anything points at it: the Creator tile, the buttons and rows of the Creator studio, the Creator pool card on Money, the split page's first line, inbox rows, the staff's nav, counts and two switches, and the terminal's help. `What you earned` links to `How you're paid` only while the payouts port is on, because that page is a `404` otherwise. A test walks every link on every page, with each gate shut in turn, and with the provider `off`.
- **A link ships with the page it opens**, so no unit points at one that hasn't merged.
- **Kick's player has no gate**, because no code loads it. Linking Kick is behind `streams` and a Kick app of its own.
- **Shut means shut on the server.** Every address and command above answers `404` before it reads a body, asks a query or takes a limit, and no job touches a row.
- **Opening order.** `streams` and `uploads` don't need each other. `brings` can open before `pool`, but then it keeps something nothing uses, so it shouldn't. `pool` never opens before `brings`.
- **In a preview** only an account whose email is on the test domain may upload (`TEST_EMAIL_DOMAIN`), because a preview's address is public and its clips would be seen by nobody at Ruken.
- **The pulse has no gate.** It keeps one new thing, a maker's switch, and shows a number that names nobody (section 6).

## 3. Fan clips

### 3.1 Who can post, and of what

| Person | Post a fan clip | Link a channel | What others see of them |
|---|---|---|---|
| Signed out | no: Sign in first | no | — |
| Age unknown | no: the age question first | no | — |
| 13 to 17 | yes | **no, until the owner and a lawyer say so** (section 4.6) | their nickname and the clip. No picture. Their page stays for friends only, and so do its Fan clips and its counts beyond today's |
| 18 and over | yes | yes | nickname, picture, page |
| On hold, gone, or closing the account | no | no | nothing: their posts are hidden at once |

- **Any member, any game that is out** and takes fan clips. Playing it first isn't asked. No game, no clip: every post names one.
- **Not a game they can't see.** Someone under 16 can't post a clip of a 16+ game, and nobody under 18 of an 18+ one.
- **Not where the maker and the person have blocked each other.** They read `You can't post a clip of this game` (proposed), which doesn't say why.
- A maker may post a fan clip of their own game. It earns them nothing (section 7.2).
- "Member" here is anyone signed in who is 13 or older. A paid or beta membership isn't needed, since no drawn screen asks for one.

### 3.2 The states of a fan clip

```mermaid
stateDiagram-v2
  [*] --> draft: a game picked
  draft --> making: the file is here, sent for a check
  making --> waiting: the sizes are made
  making --> failed: too short, too long, can't be read, or our fault
  waiting --> shown: passed
  waiting --> sent_back: not passed
  sent_back --> shown: looked at again
  shown --> taken_down: a report was right
  taken_down --> shown: put back, or looked at again
  waiting --> locked: it could harm a child
  sent_back --> locked
  shown --> locked
  taken_down --> locked
  draft --> deleted
  making --> deleted
  waiting --> deleted
  failed --> deleted
  sent_back --> deleted
  shown --> deleted
  taken_down --> deleted
```

- **Hidden isn't a state.** A shown clip is hidden while its game has fan clips off, its game is down or off, its creator is on hold or closing their account, or a report that it could harm a child waits for a person. It is worked out when asked, so it comes back by itself when the reason goes.
- **One function, `canSee(viewer, post)`, answers for every place**: the feed, the game page, a profile, `/c/`, marks, reports, the API and the file itself. It takes the state, what hides it, the viewer's age against the game's, blocks and mutes both ways with the creator and with the maker, and whether the creator is under 18.
- **`locked` has no way out in this slice.** Nobody opens it, no job deletes it, and the creator can't either. It waits for the owner's rule (section 3.6).
- **`failed` says whose fault it was.** `too-short`, `too-long` and `unreadable` come from the encoder's own measurement. Three tries that ended without one are `ours`: the creator reads `We couldn't get this clip ready. Try again.` (proposed), and it doesn't count towards their five a day.

### 3.3 The upload

1. **Which game is it?** (`#c-pick`) A search over games that are out. One that doesn't take clips shows and says `Moss Runner isn't taking fan clips` and can't be picked.
2. **Add your clip** (`#c-up`). The browser reads the length and refuses early. `POST /api/creators/posts` makes the draft and counts the limits; then `PUT …/file` sends the file as a stream. Going up, Stop, failed and Try again are as drawn. A stopped upload starts again from nothing.
3. **Say something** (`#c-say`), up to 100 letters, and one tick: `I made this, and I can use everything in it` (proposed). Without the tick it can't be sent.
4. **Sent for a check** (`#c-sent`). No time is promised.

- **At most 95 MB**, checked against the size the browser declares and again as the bytes pass through. The mockup says 1 GB: Cloudflare takes 100 MB at most in one request, and today's 30 MB would refuse most minutes filmed on a phone.
- **The file goes straight to storage**, never whole into memory: `putStream()` to `fan/<post id>/original`, of a type read from its first bytes. A half-sent file is deleted by the sweep.
- **The encoder's own measurement decides the length**, not the browser's. Under 15 or over 60 seconds is `failed`, with half a second of grace at the top.
- **The original is deleted once the sizes are recorded.** It holds where and when it was filmed, which phones write into every video, and it is about half of what a clip would cost to keep. The sizes carry none of that; a test reads the encoder's output for it. `makeLadder()` learns that for `fan/` a missing original with recorded sizes is done, not gone.
- **Makers' clips go first.** The hourly run asks for theirs, then for fan clips, one at a time and at most 6 an hour, so a flood of fan clips never holds up a game going out. That is 144 a day, over the daily limit of 100.
- **What the browser sends is hostile until measured.** The container opens it with no secret, no network but the Worker, and a time limit, as it does for makers.

### 3.4 The check

Nobody but the creator and staff sees a clip before this.

- **Three findings**, as drawn: Music, Right game, OK for kids. Each is `clear`, `not sure` or `not clear`.
- **In production no AI runs**, because the port `ClipJudge` is `off`, so **a person looks at every clip**. The fake answers from words in the clip's text, so previews and tests reach every state.
- **When an AI is on, it passes a clip alone only if all of this holds**: all three findings are clear, it isn't the creator's first clip, the creator is 18 or older, and it isn't a look again. Everything else is a person's. The owner's card names the first clip, the unsure ones and the looks again; **under-18 creators are added here** (decision 6).
- **The AI only passes or asks.** It never sends a clip back and never locks one.
- **The staff's room** (`#fanclips`) is Slice 8's To check with one more kind. The clip is blurred and silent until pressed. Under it are the game, the words, the findings, and whether it's a first clip. `Put it in the feed`, or `Send it back` with a reason: `Music we can't use`, `It isn't this game`, `It's someone else's video`, `It isn't OK for kids`, `It's too blurry`, and one more, `It shows who you are` (proposed), for a clip by someone under 18 with a face, a name, a school or a voice saying them.
- **A third press, `This could harm a child`**, locks it at once. It asks `Sure?` first, because nothing in this slice undoes it. No reason is asked, and nothing is told to the creator but that it can't be shown (section 3.6).
- **Nobody checks their own clip**, by Slice 8's rule. An owner who is truly alone may, and the record says `done alone`.
- **An older answer never wins.** An answer names the state it saw. If the clip moved meanwhile, it gets `409`.

**Look again.** Once for each clip, whether it was sent back or taken down, by a different person from the one who answered first: "You're a different person from Theo, so your answer is the last one." It is an `Appeal` row with a new subject word, `fan_clip`, which already allows one for each subject. While the owner is alone, they look again themselves and it is marked `done alone`.

**What the creator hears** is a row in their inbox: passed, sent back with the reason, taken down with the reason, hidden because the game's maker turned clips off, back again. Rows live 90 days.

### 3.5 Limits

| Limit | Number | Why |
|---|---|---|
| Being made at once, for one person | 1 | the encoder is shared |
| Waiting for a check, for one person | 3 | the room stays readable |
| New drafts, for one person | 3 an hour, 5 a day | |
| Kept, for one person | 100 | about 7 GB, or $0.13 a month |
| New clips a day, for all of Ruken | 100 | about $1.10 of encoding |
| Reports by one person | Slice 8's own limit | |

Each is counted by the server inside the transaction that makes the row, after two advisory locks taken in this order: one for the person, one for the day. So two tabs can't both be the fifth. Over one, the screen says which: `You've posted 5 clips today. Try again tomorrow.` (proposed). Over the shared one: `Lots of clips came in today. Try again tomorrow.` (proposed).

### 3.6 Children, and what must stay shut until the owner decides

**Handling material that harms a child is still an open owner and legal decision.** US law asks a service that knows of such material to report it, and to keep it safe for a set time; who does that at Ruken, and how, is not settled. Until it is, **`uploads` doesn't open**, and that keeps shut:

1. **Posting**: the three steps, their API, and the terminal's `fan-clips post`.
2. **Showing any fan clip anywhere**: the feed, a game's page, a profile, `/c/`, a share, the file's own address.
3. **An AI passing a clip alone.** It must not open even with uploads until the matching service below is chosen, because a clear finding for `OK for kids` is not a check for this.
4. **Deleting or purging a clip that has been locked.** The code refuses today, on purpose: neither keeping for ever nor deleting is ours to choose.
5. **Streams by anyone under 18.** A live stream can't be checked before others see it.

**What the owner's decision has to say**, so the last unit before opening can build it: who is told, and in what time; who at Ruken may look, and whether they must; what is kept, where, and for how long; what the creator is told; whether other clips by that person are locked too; what staff who saw it are offered; and which matching service looks at each upload before a person does.

**What is built now, so nothing is lost meanwhile**: the `locked` state; the press for it in the check and on a report; the clip hidden everywhere in that same moment, its file `404` for everyone, staff included; and one line in the record with the id, who and when, and no picture. The owner sees how many are locked.

### 3.7 Music, and other people's videos

- **The tick, the check and the reasons** above are the first line. `It's someone else's video` and `Music we can't use` are its words.
- **A report for "It's someone else's"** goes to the same queue. A clip taken down for it can bring a strike with Slice 8's reason `copied`.
- **Game sound is fine**: the clip is of a game whose maker lets clips be posted. A game with music its maker can't share is that maker's to turn clips off for, and the switch says so (proposed): `Turn this off if your game's music can't be shared.`
- **A copyright owner who isn't a member** needs an address to write to and a person registered to receive it. US law protects a service only when, among other things, it has both. Neither exists, so **both are on the "fan clips" card** (section 15).
- **A game's right to be shown** in others' clips is the maker's yes, in the maker agreement. It says nothing about fan clips today; new words are the owner's (Gate 6). Fan clips start **on** for every game, as the mockup draws. Makers are told in their inbox before `uploads` opens, so each has had time to turn them off.

### 3.8 What it costs

| | One clip | 100 a day for a month |
|---|---|---|
| Encoding: about 5 minutes on the size in use | $0.011 | $33 |
| Keeping: the sizes of a 60-second clip are about 71 MB | $0.0013 a month | $3.90 a month for each month of clips |
| Sending it to viewers | $0 | $0 |

Estimates, from Cloudflare's prices above and the sizes `ladders.ts` makes; Unit B2 measures a real one. In local and previews it is $0, because the encoder is a fake. **Opening `uploads` is new spend**, so it is on the owner's card.

### 3.9 Deleting

- **The creator deletes a clip at once**, with no question and no Undo, as the owner ruled. The row stays with no words and no file, so a report, a mark or a paid line still points at something. The files go right after the row commits; the sweep finishes any that a crash left.
- **A clip under an open report can be deleted too**, and the case closes by itself, except one whose report says it could harm a child. That one is locked instead, and the creator sees it gone.
- **Taking a clip down** needs one person with `reports`. It can be put back.

### 3.10 Reports

- **Anyone signed in can report** a clip or a stream, once each, and change what they said. The reasons are the report card's own, with `It's someone else's` among them. A stream's report also links to the place's own way to report, since only they can end it.
- **They go to Slice 8's reports queue**, as one case for each post (`#report1.clip`): the post, each reason and note with no reporter named, and how many came from accounts made today or from one address, as drawn. Then `Leave it up`, `Take it down` with a reason, or `This could harm a child`. Strikes are Slice 8's.
- **The count never acts.** Nine accounts from one address are a sign about the reporters. The one exception is invariant 5's: a report that it could harm a child (a reason of its own, proposed words `It could harm a child`) hides the post until a person has answered, once. Someone can misuse that to hide one clip for a while, or to end a live stream. That is the safer mistake.
- **An AI that hides a clearly bad clip until a person looks**, which the owner's card allows, isn't built. It comes with the real AI, behind the "fan clips" card.
- A stream taken down ends its post, and its channel goes back to `waiting` for a person's look.
- Reporters read `Thanks` and nothing about the outcome, as for games.

## 4. Streams

### 4.1 Linking a channel

The creator presses Link Twitch, says yes on Twitch's own site, and comes back (`#c-link`). We ask only for who they are. We keep the place, its id for them and their name there; **no token is kept**, so there is nothing to refresh, lose or check each hour.

- **The words before they go** say what they agree to (proposed): `We show your live stream on Ruken, beside the game you're playing, with your name and how many are watching.` That is the permission Twitch's and Kick's terms ask a site to have.
- **Each trip out has a one-use row** with a random state, a proof (PKCE), the person's session and ten minutes to live. Coming back with another person's session, twice, or late fails and links nothing.
- **One channel, one member.** `That Twitch is linked to another member.` One of each place for each member.
- **A person at Ruken looks at a new channel once** before its streams show: its name, its picture there, and whether it is what it says. A live stream can't be checked before others see it, so the channel is (decision 11, Gate 5). A changed name is looked at again. Nobody at Ruken looks at their own.
- **Unlink** asks first, as drawn, then ends any stream and deletes the row.
- **A yes taken back on Twitch's side** must delete what we hold. How we hear of it is part of Gate 3: either their call to us, which needs an open address, or asking about each channel once a day.

### 4.2 How Ruken knows a stream is of a Ruken game

**The creator is playing it, on Ruken, at that moment.** That is the answer to `plan.md` line 692's first question. Twitch and Kick have no category for most Ruken games, a title can say anything, and Ruken already knows who is playing what.

1. The play page of someone with a passed channel calls `POST /api/creators/on-air` when it opens and every two minutes, with its session id and that session's token. Nobody else's page makes the call.
2. The server checks the token, that the session is theirs, that its last beat was attentive, and that the game takes streams.
3. It asks the place's port whether that channel is live. At most once a minute for each person, whatever their tabs do.
4. **Live**: it makes or refreshes one `LiveStream` post, for this person, this channel, this start time and this game. **Not live**: it ends an open one.
5. **A stream counts as live while it was seen in the last 5 minutes.** So closing the game, closing the laptop or stopping the stream each end it within 5 minutes, and no job has to notice.

- **Changing game** ends the post for the old game and makes one for the new.
- **A stream marked for grown-ups** on Twitch or Kick isn't shown, whatever the game.
- **`Live on Twitch, but not on Ruken`** shows in the Creator studio with the reason, as drawn: `You're not playing a Ruken game that allows streams`.
- **The place is down**: nothing changes, and the stream fades after 5 minutes.
- **On a console or an app outside Ruken** we can't see them play, so it doesn't show. The Creator studio says so (proposed): `Play the game on Ruken while you stream, and your stream shows up here.`

### 4.3 The port

```ts
export type Place = "twitch" | "kick";
export interface Streams {
  readonly name: "off" | "fake" | Place;
  signIn(state: string, challenge: string): URL;
  /** `said-no`: the person pressed no there. `stale`: the code is used, late or not ours, so they start again. */
  who(code: string, verifier: string): Promise<{ id: string; name: string } | "said-no" | "stale" | "down">;
  /** One answer for each id asked. `gone`: the place no longer has this channel. */
  live(ids: readonly string[]): Promise<ReadonlyMap<string, Live | "not-live" | "gone"> | "down">;
}
export type Live = { startedAt: Date; title: string; watching: number | null; grownUps: "yes" | "no" | "unknown" };
```

**No answer has two meanings.** An id the place leaves out is `gone` or `not-live`, and the adapter must find out which. `gone` ends the stream and puts the channel back to `waiting`; `not-live` ends the stream only; `down` changes nothing. `unknown` for grown-ups is treated as `yes`, so it isn't shown. `ClipJudge` is the same: `not sure` is about the clip, `down` is about the service, and both go to a person.

`streamsOf(root, place)` hands out `off` in production and the fake elsewhere. The fake's sign-in is one page of ours that is `404` in production; a channel's name says what it does: live, ended, for grown-ups, or down.

### 4.4 In the feed, and Watch here

- **In the feed** (`#fresh.live`): the game's own clip, the creator's face and name, `LIVE`, `1.2k watching`, Like, Save, Repost and Share, `Play`, and `Watch here`. Nothing from Twitch loads.
- **`Watch here`** opens the viewer (`.live.watch`). Before Twitch's player loads for the first time in a visit it says (proposed): `Twitch plays this, and may keep cookies on your device.` with `Watch here` and `Open on Twitch`. That page isn't loaded, and none of its cookies are set, until they press. **`playerHere` shuts all of this**; then the button is `Watch on Twitch`.
- **The player** is `https://player.twitch.tv/?channel=<name>&parent=<our host>&muted=true&autoplay=true` in a frame with `allow="autoplay; fullscreen"`. It is never covered and never smaller than 400 by 300. While it is open, toasts, the consent question and the pad's hints sit below it, not over it. It starts without sound where the browser lets it start; elsewhere Twitch shows its own play button.
- **Under 400 wide** there is no player: `Watch on Twitch`, and `Turn your phone sideways to watch here.` (proposed). Turned, it appears.
- **Around it**: Back to the feed, the creator, Follow, the game by its maker, Play, `Open on Twitch`, and `Report this stream`.
- **The viewer asks Ruken every minute** whether it's still live. Ended: `Rosa's stream ended`, `Thanks for watching. Moss Runner is one tap away.`, and Play. Won't load: `This stream won't play`, with Try again.
- **Kick** is the same card with `Watch on Kick`, and no viewer.
- **A saved or shared stream that ended** (`.live.ended`): the game's clip, `Rosa was live on Twitch · ended 2 hours ago`, Play, and `Watch on Twitch`, which leads to their channel.

### 4.5 What we keep of a stream

The title and how many watch are the place's data. They are cleared within an hour of the stream's end, by the hourly sweep, and after 24 hours at most, and never sent to an AI, a maker's numbers or pay. What stays is ours: this person was live, from when to when, in this game, on this place.

### 4.6 Under 18

Twitch and Kick let 13 to 17 stream with a parent. Ruken's rule is that nobody sees a young person's page but their friends, and a live stream is a face and a voice nobody can check first. **So linking waits for 18** until the owner and a lawyer decide (section 15). They read `You can link a stream when you're 18.` (proposed). Watching isn't limited beyond the game's own age, and both players stay links or behind a press.

### 4.7 The switch

`live_streams` on `/staff/set-up` turns every stream off with one press, and `fan_clips` does it for uploads: "Fan clip uploads" stops new ones and leaves what is up. Each comes back on with one press and `Sure?`, as drawn. Each is a `StaffSwitch` row with a new name.

## 5. Where they show

### 5.1 In the feed

- **For you.** The ranker's page comes first and unchanged. Then, after every fifth clip, at most one post goes in, from a game on that same page and not the one beside it. A live stream before a fan clip; each creator once a page; none among the first four.
- **Which one** is picked by the page's own seed, so Back and a second load show the same. The ranker, its cursor and its contract don't change: the post is added after, and its key is `c.<post>~<the clip before it>`, which no other item can have.
- **Followed** also shows posts by people you follow, from the last 30 days, at most 20, newest first.
- **`/c/<post>`** opens the feed with that post first. A post you can't see is `404`, the same page whatever the reason.
- **Marks.** Like, Save and Repost on a post are its own, in `CreatorMark`, and not the game's. Follow follows the creator. Saved, Liked and Reposts on your page list posts beside games. A post that is hidden leaves those lists and comes back with it.
- **More** has the drawn rows: `Report this clip`, `Not interested`, and `Stop showing Rosa's clips` or `streams`, which is the mute that exists.
- **`Watched 2,310 times`** is a count for each day with no names. The posts' module sends one call when a post has played for 3 seconds, and the count buys nothing, so faking it is worth nothing. The mockup says `2,310 people watched it`; people would mean keeping who watched what (decision 14).

**What it costs the first load.** Measured on a copy of the feed's four files, built with the app's own bundler:

| | Script, compressed | Style |
|---|---|---|
| Loaded first, for everyone: the pulse, a hook for posts, `from` on Play, marks by post | +396 bytes | +77 bytes |
| Loaded only when a page holds a post: `CreatorInfo`, the viewer, the calls | 3,070 bytes | 466 bytes |

- **The rule: at most 700 bytes more on the first load** for this whole slice, against the 128,000 limit. Unit G1 may use 200 of them and E2 the rest. `feed-budget.pw.ts` holds the total, and each PR prints the difference.
- The posts' module is asked for as soon as a page with one is on its way, and that page waits for it. If it doesn't come, the page shows without its posts.
- Twitch's player is never part of the feed's own weight.

### 5.2 On a game's page

`#ruken.fans`: who is live now, then the newest fan clips, 12 at most, and `Post a fan clip`. With none: `No fan clips yet`, `Post the first one.` The maker sees `Fan clips and streams are on for your game.` and `Change`. With the switch off the tile is gone for others, and the maker sees that it's off. The tile loads after the page, like its neighbours. "All fan clips of a game" has no drawn page, so there is no `See all` (section 14).

### 5.3 On a profile

- **Fan clips** and **Streams**, two tabs, there only for someone who has posted or linked. Yours show their state; others see only what they can open.
- **Live now**: a ring on the face, a mark on the tab, and the stream on top, for as long as 4.2 says they are live.
- **Links** to their channel, from the row in `Streams`. The profile's own links stay as Slice 7 built them.
- **Someone under 18**: friends see the Fan clips tab. Anyone else sees the page as it is today, and a clip of theirs in the feed shows the nickname with no picture and a page that says no more than now. No clip count is shown to strangers.

### 5.4 The maker's switch

`#live`'s `In the feed` card, on `/make/<game>`: **`Fan clips and streams`**, one switch for both, as drawn. Off asks once (`#fanq`), then hides at once every clip and stream of that game; `Off. The 12 clips are hidden and streams don't show. Turn it on and they show again.` Clips in the check stay there and pass into hiding. Creators are told once a day at most, in one row for each game. **`Playing now`** is the second switch, off at first.

Any maker of a game can press either. The last press wins, and each is a line in the game's history.

## 6. Playing now

- **The number**: different people with an attentive beat in the last 3 minutes in this game. Signed-out players of a free game count by their session. Staff, the game's own maker and testers don't.
- **Off until the maker turns it on.** Then it shows beside the game's name in the feed, on a clip, a fan clip or a stream: a small mark and `312 playing`, read as `312 people playing now`.
- **It hides under 5.** The mockup hides it when nobody plays. One, two or three would tell a friend that one certain person is playing (decision 16). The maker's own card always shows them the true number.
- **One query for each page**, over the games on it that have it on, through the indexes that exist: sessions of the last 24 hours for each game, then their newest beat. The answer is kept 60 seconds in the Worker's memory. Unit G1 times it on a full table; past 20 milliseconds it is asked for after the page instead.
- It counts for nothing: not in the ranker, not in pay, not in the maker's numbers.
- **It stores nothing about people**, so it opens in production when it merges.

## 7. Creator pay

### 7.1 The deal a studio makes (`/studio/money/creators`)

- **How much**: Off, 5%, 10%, 15% or 20% "of what your games make". **Between clips and streams**: 70 and 30, half and half, or 30 and 70. These are the drawn choices, and the database allows no others.
- **It comes off the top, before shares**, so everyone who shares the studio's money gets a little less. So everyone must agree, by Slice 10's rules for a change of shares: everyone in the split now, and everyone in one that is agreed and hasn't started. Asking is the asker's own yes. A maker with no split decides alone. Money (`/studio/money`) opens for everyone an open question names, and the question is its first row. Someone who doesn't share yet sees the question and no amount.
- **It starts on the 1st of the next month**, by the server's clock in Chicago. Turning it off is the same kind of change: `Off from 1 January. Creators keep what they earned until then.` A month that has begun never changes. If a studio agrees twice in one month, the last one counts.
- **One question about money at a time for a studio.** While new shares are being asked, the pool can't be, and the other way round, because each asks people to agree to a sum the other would change. Both take one lock for the studio before they look.
- **Everyone can see it.** The split page's drawn first line, `First, 10% goes to the creator pool, for creators whose fan clips and streams bring players. What's left is shared:`, shows when there is a pool. It is a percent, never an amount.
- A studio's games are one deal, not a choice for each game, as drawn. **The money is still shared game by game.**

### 7.2 Who counts as a player brought

The owner's rule is real players who tapped Play and then played 15 minutes. The mockup adds that they were new to that game. In full:

1. **They tapped Play on a post.** The Play button carries the post's id to the play page. The server takes it only if this person can see that post now, and it is of this game.
2. **They are signed in as a member, and had never opened that game before.** Not the creator, not a maker of the game, not staff.
3. **They played it for 15 minutes on days that count**: the `PlayDay` seconds of Slice 10, on days covered by a payment of theirs. So only paying members count, the same ones whose play moves the makers' pool. Someone on the free beta counts from the first day they paid for, if that is within 30 days of the tap. The 15 minutes have to come within those 30 days too.

- **One player counts once for a game, ever**, for one creator: the post they came from first. The database holds that.
- **Their month is the later of two: the one they reach 15 minutes in, and the one whose pool their payment went into.** They are nearly always the same. The second is later when a payment waited for its fee, or was for longer than a month.
- **They count at that month's final.** If the clip is down or the payment is given back just then, they don't, and can still count at a later final while their row is kept, which is 90 days, once that is put right. But a month in which the studio had no pool, or the creator shared its money, is never made up for: the maker hadn't agreed to pay for those players.
- **Nothing about this can stop or slow a play.** The row is written after the play has started, with no lock of money's. If it fails, the game still opens and the creator misses one player.
- **A link made by hand works like the button**: the page can't tell. It brings the same new, paying player, so it is worth the same.

### 7.3 The sum

One pure function, `shareCreators()`, for one month and all studios:

1. **What a game made** is its lines on the studio's statement: the makers' part of extras after fees and Ruken's 30%, its part of the makers' pool, and lost or reversed disputes on its extras. Not fans, not fixes, which belong to no game.
2. **The game's part for creators** is that times the percent, rounded down. A game that made nothing, or less, gives nothing. If the studio's month as a whole, with every other line in it, is smaller than the sum of these, they are cut in proportion to it, and to nothing when it is zero or below. So creators are never paid from money the studio doesn't have.
3. **Clips' side** is the drawn percent of that, rounded down; streams' side is the rest. A side that brought nobody gives its part to the other. If neither did, all of it stays with the studio.
4. **Each side is shared equally by the players it counts**, so a creator's part goes by how many they brought.
5. **No player brings more than their own payment put into the makers' pool**, over all games together. At $9.99 that is $4.70. If their parts add up to more, each is made smaller by the same proportion, and what is left over stays with the studio. Section 7.5 says why.
6. **One rounding.** Each creator's parts of one side are added up in billionths of a cent and rounded down; the cents left go to the largest remainders, and a tie goes to the lower creator id. When step 5 cut nobody on a side, what is shared is the side's cents, to the last one. When it did, it is the sum of the parts, rounded down.

The same inputs always give the same answer, and it adds up: creators' cents plus what stays is what the game made.

**One month, worked.** Slice 10's month (its section 2.4), with a pool of 10%, 70 and 30, at Pixel Fern. Member 3 came to Moss Runner from Rosa's clip and member 4 from Kai's; member 2 from Rosa's stream; member 5 came to Bog Bash from Kai's clip.

| | Cents |
|---|---|
| Moss Runner made: extras 638 and pool 1,540 | 2,178 |
| Its part for creators: 10%, rounded down | 217: clips 151, streams 66 |
| Clips, two players: Rosa 75.5 and Kai 75.5 | Rosa 76, Kai 75. The odd cent goes to the lower id |
| Streams, one player | Rosa 66 |
| Bog Bash made 822; its part | 82: clips 57, streams 25. No stream brought anyone, so clips get it all: Kai 82 |
| No player's parts are over their own 470 | nothing is cut |
| **Rosa** and **Kai** | **142** and **157**, together 299 |
| Pixel Fern's statement was 3,235, and is now | 2,936 |
| Shared 85 / 15 | 2,496 / 440 |

And where the limit acts: a game makes $2,000.00 and one player was brought. 10% is $200.00. The creator gets $4.70 and $195.30 stays with the studio.

The mockup's own month comes out as drawn: $64.40, 26 players by clips and 12 by streams, and `rosaplays` with 11 by clips gets $19.07.

### 7.4 In the month's final, and what it posts

`makeFinal()` (Slice 10, section 3.5) gains one step, between sharing the pool and writing statements, inside the same transaction and under the same lock:

1. Read every player whose month (7.2) is this one or an earlier one and who isn't counted yet, with their post, its state, and the payment that covers the day they reached 15 minutes. **Left out for good**: one whose creator shared that studio's money in the player's month; one whose month had no pool at that studio; one who reached 15 minutes after the creator's or the maker's last day. **Left out for now**: a payment given back; a post that is taken down, sent back or locked; a studio with no pool this month.
2. Run `shareCreators()`. Write one `PlayerCounted` row for each player, with its cents. Its key is the game and the player, so a second one can't exist.
3. Read this month's `CreatorLine` rows about refunds and disputes (7.5). The daily job wrote them under the ledger's lock, one for each `MoneyBack` and game, and posted nothing.
4. For each studio with a part to give or a line of step 3, one entry, `creators:<month>:<studio>`, of the kind `release`: Dr `studios:<month>`, Cr each creator's `maker:<id>:payable`, with this month's lines taken off. An amount below zero turns its line round.
5. Write each creator's `CreatorStatement` for the month, which the database then refuses to change.
6. The studio's own statement gets one line, `creators`, below zero, as drawn: `Creator pool · 10% of what your games made ($644.00)`. Opening it shows each game. When something came back it gets `creators-back`. Then what is left is shared by percents as before.

Slice 10's checks stay as they are and still hold: `studios:<month>` ends at zero, the statements add up to what was shared, everything happens or nothing does, and the month goes final last.

**No account kind is new.** `JournalLine` wants a person's line to be `maker:<id>:payable`, and a creator's is. So one person who makes games, shares a studio and posts clips has **one sum owed, one $25, one payday and one payout**. That answers `plan.md` line 692's third question: the smallest creator payout is the makers' $25, over everything a person earned.

| Line on a creator's month (`#c-stmt`) | Key |
|---|---|
| `Moss Runner · 11 players by fan clips` | `clips:<studio>:<game>` |
| `Moss Runner · 2 players by streams` | `streams:<studio>:<game>` |
| `A player got their money back` (proposed) | `player-back:<line id>` |

`What you earned` (`#c-earn`) shows the month so far as players and not money, because the sum isn't known before final; the last months; how they're paid, which is Slice 10's own page; and the held amount with its reason. While the payouts port is `off` it says `No money yet`. **It never names a player.** The studio's page (`#cpool`) shows players brought, clips, streams and the top creators by name, since their posts are public.

### 7.5 What each event does to it

| What happens | To creators | To the ledger |
|---|---|---|
| **A refund before that month is final** | that player doesn't count | nothing |
| **A lost dispute before final, reversed after it** | the player counts at the next final, if their row is still kept | nothing |
| **A refund after it** | what that player brought comes off the creator's next statement, one line for each player, and goes back to the studio it came from. If the creator then owes, it comes off later pay; nobody is asked to send money | a `CreatorLine`, posted with the open month's final |
| **Either one, when the creator or the maker is gone** | nothing is taken back: nobody who has left is charged, and nobody is charged for them | nothing |
| **A lost dispute on a membership** | the same as a refund. If it is reversed, the opposite line, as often as it turns, and only when a line took something back before | the same |
| **A lost dispute on an extra** | nothing is taken from creators. That game made less in the open month, so its part for creators is smaller there, never below zero. Reversed: larger | Slice 10's lines |
| **A clip taken down or sent back before final** | its players don't count then. If it is put back within the 90 days their rows are kept, they count at the next final | nothing |
| **A clip taken down after final** | the pay stays. If the play or the clip was fraud, a person can hold it | nothing, or a hold |
| **A clip locked** | as taken down | the same |
| **The creator deletes the clip, or the maker turns clips off** | players already brought still count: the maker got them. No new ones | nothing |
| **A stream's creator unlinks, or its channel is refused later** | unlinked: as deleted. Refused: as taken down | nothing |
| **A creator on hold (7 or 30 days)** | posts hidden, so nobody new comes. What they are owed waits, as a maker's does | nothing |
| **A creator banned for good** | the same with no end. No rule takes the money; two people can call a part fake | nothing, or a hold |
| **A creator who leaves** | posts hidden at once. Players who reached 15 minutes by their last day still count at final. They are paid first, then deleted, by Slice 10's `mayGo()` and its 80 days | their last pay |
| **A player who deletes their account** | before final they don't count, as their rows are gone. After it nothing changes | nothing |
| **A creator under 18** | earns, sees it, and waits (7.7) | owed, not paid |
| **Someone in the studio's split posts a clip of its game** | it shows, and earns nothing from that studio | nothing |
| **The split changes** | nothing: creators come off the top | the rest is shared by the new percents |
| **The pool changes or goes off** | from the next month. A player who came in December and reaches 15 minutes in January counts by January's pool, so not at all if it is off. One who reached them in December counts at December's final, whatever comes after | nothing |
| **The maker leaves** | the pool pays for that studio's games up to the maker's last day, and nothing after | as Slice 10 |
| **The makers' pool carries over, or is empty** | the game made less, so its part is smaller or nothing | nothing |
| **A yearly payment** | its player waits with the payment, as their hours do in Slice 10 (2.6), and counts in the month it reaches the pool. The most they can bring is one month's part of it. Nothing sells one yet | nothing |
| **A payment still waiting for its fee** | its player waits with it, and is not lost | nothing |
| **A month's final is undone half way** | no row of this slice is left | all or nothing |

**Accounts made to farm it.** The danger is new here: with a small number of players brought, one player could be worth a great deal. In the example of 7.3, one friend with a $9.99 account would have brought $200. So:

- **The limit in 7.3, step 5, makes it a loss.** An account puts $4.70 in and can bring creators at most $4.70, over every game it opens, once for each game. Even if the same people also own one of the games it plays, that is $9.40 back for $9.99, beside the one hole Slice 10 already names (its decision 3).
- **A refund takes it back**, as with Bring a fan. What is left is someone who is paid, then has the money refunded, then walks away with what they owe: at most $4.70 for each paying account, once a year by a refund or by a card dispute that ends the membership, and nothing below $25. Slice 10 has the same hole for makers, at the same size.
- **Who counts** already leaves out free accounts, people who know the game, and the creator.
- **`Look at these first`** on Payday gets one more plain query: a creator whose counted players are, for more than half, accounts under 30 days old, or who had three or more players refunded.
- **A person can hold it**, next.

### 7.6 Held money

- **Holding, letting go and calling it fake use Slice 10's rows, rooms and presses**: one person holds, two decide, a fresh code, only what is still owed, and no press or command while `moneyOn(root)` says no. The hold is a `MoneyHold` with one `MoneyHoldPart`, the creator's. A row beside it, `CreatorHold`, says it is about a creator, and `CreatorHoldPlayer` which players. If less than their sum is still owed, each player's part of the hold is smaller in proportion.
- **It is one creator's pay from one studio in one month**, or from the players they tick there. The room shows how many players, how old their accounts are, and when each came. It is worked out from `PlayerCounted`, which has the cents.
- **Fake goes back to the studio it came from**, in the open month: Dr `held:<hold>`, Cr `studios:<open month>`, with a `CreatorLine` that only the studio's statement shows, in `creators-back`. The creator's money left what they're owed when it was held, so it isn't taken twice. The owner's card says "it goes back to the makers' pool next month"; that was about makers' own pool money. A creator's pay came out of one maker's part, so giving it to all makers would make that maker pay for the fraud (section 15). If the maker is gone, it does go to the pool.
- **A player is never taken back twice.** One whose payment was given back while their part was held already came off the creator's pay (7.5). So calling a hold fake first gives that player's cents back to the creator, in the same entry, and sends only the rest to the studio. After a hold was fake, a refund of one of its players, or a dispute on them reversed, moves only what the hold didn't reach, which is usually nothing. So a creator never gets paid again for play that was fake.
- **A hold on a studio's month** (Slice 10) reaches only what the studio kept. When it is worked out from ticked accounts, their part of a game's money is made smaller by what that game gave to creators, read from that month's final statement and not worked out again, or sharers would lose money they never had. It never touches creators.
- **The creator reads why**, and can ask about the line.

### 7.7 Under 18

The owner's rule is plain: "creators under 18 can earn and are paid like anyone." **They earn from the first day.** But no payout provider has said it takes someone under 18, and Slice 10's `payState()` has `under-18`, where pay waits. So until Coinflow and a lawyer answer, what a young creator earned is shown and safe, and is paid when they can be or when they turn 18. Then one line in `payState()` changes. That answers `plan.md` line 692's second question: yes, by the owner's rule; how, by the provider's.

- They see it in Slice 10's words: `Your money is safe. We can't pay people under 18 yet.` (proposed there).
- **Posting stays open to them, and the post step says it first** (proposed): `If this clip earns money, we can't pay you before you're 18.` While the answer is missing, telling them after would be unfair.
- Deleting the account gives it up, and the card says so before they press, as Slice 10's does.

### 7.8 Asking about a line

As Slice 10's: `Ask` beside a line, 90 days, one answer, the same staff room. A creator's questions are a table of their own, `CreatorQuestion`, because Slice 10's points at a studio's statement. The room reads both.

## 8. Two at once, and leaving

### 8.1 Two at once

| Two of | What holds it |
|---|---|
| Two tabs starting an upload | the person's advisory lock; the second counts the first |
| Two staff answering one clip; an answer and a delete | an update that names the state it saw; the second gets `409` |
| A pass and `This could harm a child` | the same; if the pass was first, the lock moves it from `shown` |
| The encoder finishing and a delete | the encoder's write needs `making`; on a deleted post it writes nothing and the sweep takes the files |
| Two hourly runs encoding one clip | the marks `ladders.ts` keeps today, and one fan clip at a time |
| Two people linking one channel | a unique key on the place and its id |
| Two play pages of one person on air | one open stream for each channel, by a partial unique index |
| One player tapping Play on two posts | one row for a game and a player; the first stays |
| A change of shares and a change of the pool | one advisory lock for the studio, taken before either ask's row |
| The last two yeses; a yes and a take-back; midnight between them | the ask's row; the month is read after the lock, from the database's clock |
| Two final presses, or final and a late refund | Slice 10's ledger lock. A refund that gets it first leaves the player out; one after makes a line in the open month |
| Final and a clip taken down | final reads the post's state inside its transaction. A take-down that commits first counts; one after changes nothing that was paid |
| Final and a purge of the creator | the ledger's lock: `closeMoney()` takes it, then asks `mayGo()` again |
| A hold and a payout | Slice 10's: the ledger's lock, and only what is still owed |

**One order of locks.** Slice 10's stays: `User` (the purge only), the ledger, `StaffAsk`, `StaffCodeApp`, `PayRun`, `Payout`. This slice adds two kinds, and neither is ever held with the ledger by anyone but the purge:

- A question's locks: the studio's advisory lock, then the row of `ShareAsk` or `PoolAsk`. The last yes writes a version and takes nothing more.
- A post's locks: the person's advisory lock, the day's, then `CreatorPost`.
- The purge has `User` and the ledger, then takes asks back and clears posts by plain updates in id order, without either advisory lock, **and before it rewrites the account's own row**. Until that rewrite, the rows other people's presses write about this person still go in, so a last yes or a staff answer that holds a row can finish and the purge waits for it, never the other way round.
- **Nothing on the play path, the feed or an upload takes the ledger.** No port is called while any lock is held.

### 8.2 Leaving

- **On asking to delete the account**, every post is hidden in that moment, because `canSee()` reads the account's state. Coming back within the 14 days brings them back.
- **`mayGo()` gets one more reason to wait**: a player this creator brought had reached 15 minutes by the last day, in a month that isn't final. With the gate `pool` shut, or no such row, it asks nothing new and answers as before.
- **`closeMoney()` also** takes back an open `PoolAsk` that names them and deletes the text of their questions.
- **The purge then** deletes their clips' files and rows' words, marks, reports they made, notices, channels, streams' titles, and rows of players who haven't counted, on both sides. What was counted stays with ids and no name.
- **A locked clip is not deleted**, and its row and file outlive the account until the owner's rule says otherwise. The Privacy line must say so (section 15).
- **The files go before the account does**, as today's purge has it, and only after `mayGo()` said yes.

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Three folders, after `20261226090200_slice10_money_out`, in Units A, A2 and A3. Each opens `BEGIN; SET LOCAL lock_timeout = '5s';`, ends `COMMIT;`, and only creates. *Append-only* and *forward-only* are Slice 10's, by the same two SQL functions.

**`20261229090000_slice10a_clips`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `CreatorPost` | `id`, `kind` (`clip`, `stream`), `creatorUserId`, `gameId`, `state` (3.2, and `live`, `ended` for a stream), `why?`, `createdAt`, `sentAt?`, `shownAt?`, `endedAt?`, `lockedAt?` | forward-only on the moves of 3.2 and `live` to `ended`; CHECK a state fits its kind; index `(gameId, state, shownAt)`, `(creatorUserId, createdAt)`, `(state, sentAt)`. The database refuses every move out of `locked` |
| `FanClip` | `postId`, `says?`, `failed?` (`too_short`, `too_long`, `unreadable`, `ours`), `mine`, `type`, `bytes`, `width?`, `height?`, `durationMs?`, `sizes?`, `encodedAt?`, `tries` | primary key `postId`; CHECK `says` to 100 letters; CHECK `bytes` 1 to 95,000,000; CHECK `durationMs` 15,000 to 60,500; CHECK `mine` true once a type is set |
| `CreatorCheck` | `id`, `postId`, `by` (`ai`, `person`), `staffId?`, `findings` JSON, `answer` (`pass`, `ask`, `send_back`, `lock`, `take_down`, `put_back`), `why?`, `doneAlone`, `at` | append-only; index `(postId, at)` |
| `CreatorMark` | `userId`, `postId`, `kind` (`like`, `save`, `repost`), `at` | primary key `(userId, postId, kind)`; index `(postId, kind)`, `(userId, kind, at)` |
| `CreatorReport` | `id`, `userId`, `postId`, `reason` (its own list, `child` among them), `note?`, `madeAt`, `changedAt`, `closedAt?`, `closedAs?` | unique `(userId, postId)`; partial index where open |
| `CreatorNotice` | `id`, `userId`, `kind` (`passed`, `sent_back`, `taken_down`, `hidden`, `back`, `channel_passed`, `channel_refused`), `postId?`, `gameId?`, `at` | index `(userId, at)` |
| `GameCreators` | `gameId`, `fanClips`, `pulse`, `byId`, `at` | primary key `gameId`. No row means clips on, pulse off |
| `PostDay` | `postId`, `day`, `watched`, `played` | primary key `(postId, day)`; CHECK both 0 or more. Counts, never who |

**`20261229090100_slice10a_streams_and_plays`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `CreatorChannel` | `id`, `userId`, `place` (`twitch`, `kick`), `placeUserId`, `name`, `check` (`waiting`, `passed`, `refused`), `checkedById?`, `why?`, `linkedAt` | unique `(userId, place)`, unique `(place, placeUserId)` |
| `ChannelAsk` | `id`, `userId`, `sessionId`, `place`, `stateHash`, `verifier`, `until`, `usedAt?` | unique `stateHash`; index `until` |
| `LiveStream` | `postId`, `channelId?`, `place`, `startedAt`, `seenAt`, `askedAt`, `title?`, `watching?`, `endedAt?` | primary key `postId`; partial unique `channelId` where not ended; index `seenAt` where not ended |
| `PlayerBrought` | `gameId`, `playerUserId`, `postId`, `at` | primary key `(gameId, playerUserId)`; index `postId`, `at` |

**`20261229090200_slice10a_creator_money`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `PoolAsk` | `id`, `studioUserId`, `percent`, `clips`, `state` (`open`, `agreed`, `taken_back`), `askedAt`, `endedAt?` | forward-only; partial unique `studioUserId` where `open`; CHECK `percent` in 0, 5, 10, 15, 20 and `clips` in 30, 50, 70 |
| `PoolAnswer` | `askId`, `userId`, `answer?` (`yes`, `no`), `answeredAt?` | primary key `(askId, userId)` |
| `PoolVersion` | `id`, `studioUserId`, `fromPeriod`, `percent`, `clips`, `askId`, `at` | append-only; unique `askId`; the same CHECKs; index `(studioUserId, fromPeriod)` |
| `PlayerCounted` | `gameId`, `playerUserId`, `creatorUserId`, `studioUserId`, `postId`, `kind`, `moneyInId`, `period`, `cents`, `at` | append-only; **primary key `(gameId, playerUserId)`**; CHECK `cents` 0 or more; index `moneyInId`, `(creatorUserId, period)`, `(studioUserId, period)` |
| `CreatorLine` | `id`, `creatorUserId`, `studioUserId`, `gameId`, `period`, `kind` (`player_back`, `player_again`, `fake`), `refId`, `cents`, `at` | append-only; unique `(kind, refId, gameId)`; CHECK `cents > 0`, the kind says which way; index `(creatorUserId, period)`, `(studioUserId, period)` |
| `CreatorStatement` | `id`, `creatorUserId`, `period`, `document` JSON, `totalsHash`, `at` | append-only; unique `(creatorUserId, period)` |
| `CreatorHold` | `holdId`, `creatorUserId` | append-only; primary key `holdId`, a `MoneyHold` |
| `CreatorHoldPlayer` | `holdId`, `gameId`, `playerUserId` | append-only; primary key all three; points at a `PlayerCounted` row; index `(gameId, playerUserId)` |
| `CreatorQuestion` | `id`, `statementId`, `lineKey`, `userId`, `says`, `askedAt`, `answer?`, `answeredById?`, `answeredAt?` | Slice 10's CHECKs; index `(userId, askedAt)`; partial index where unanswered |

- Twenty-one tables, and a new enum for each list of words. **No existing enum gains a value**, so creators have notices of their own.
- Every foreign key is `ON DELETE RESTRICT` and on a new table. Staff columns and `refId` are plain ids. `PlayerCounted.postId` is a plain id too: a post's row outlives it, but nothing should depend on that.
- **Reused as they are**: `Appeal` with `fan_clip`, `StaffSwitch` with `fan_clips` and `live_streams`, `MoneyHold`, `MoneyHoldPart`, `StaffAsk`, `JournalEntry` and `JournalLine`, `AiCall`, the record. Nothing is added to them.
- **An older Worker is unharmed.** It knows none of these tables, and writes only what it wrote before.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/slice10a_creator_money.sql`, `slice10a_streams_and_plays.sql` and `slice10a_clips.sql`, run in that order, each in Slice 10's shape: one transaction, `ACCESS EXCLUSIVE` locks, a refusal that names the table holding rows, then the drops, with no `CASCADE` and no `IF EXISTS`.

`tests/scripts/slice10a-migrations.pg.ts` follows `slice10-migrations.pg.ts` through its nine steps, and Units A2 and A3 add their files to it:

1. Every migration up to `20261226090200_slice10_money_out`, with rows in `User`, `Game`, `PlaySession`, `PlayDay`, `MoneyIn`, `MoneyBack`, `ShareAsk`, `SplitVersion`, `Statement`, `MoneyHold` and the journal.
2. The three new files. Every earlier table's columns, constraints, triggers and rows are unchanged.
3. The statement reader passes each file: creates only, each on a table the same file makes.
4. Each CHECK, unique key and partial index refuses what it should: 101 letters, a clip of 95,000,001 bytes, a stream in `waiting`, a pool of 12 percent, a second open ask, a second player for a game, a channel linked twice, a second open stream on one channel.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on each append-only table; each move 3.2 doesn't draw refused, every one out of `locked` among them.
6. The Worker of the last merged Slice 10 commit still runs its own queries: a play, a final month, a share change, a purge.
7. Each rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, the three rollbacks leave the schema equal to step 1; the migrations then run again.
9. A held lock on `User` makes the migration fail within 5 seconds and change nothing.

**After Unit G1 merges, `GameCreators` can hold rows in production.** From then the first rollback refuses there, and undoing it is the owner's word.

### 9.3 What is kept, for how long, and what a purge does

| Rows | While the account lives | When the person is purged |
|---|---|---|
| `CreatorPost`, `FanClip` | a draft not sent: 24 hours. A deleted clip: the row without words | files deleted, words cleared, state `deleted`; a locked one stays, file and all |
| `CreatorCheck`, `Appeal` | kept, as Slice 8 keeps its own | kept with ids; an appeal's words cleared |
| `CreatorMark` | until undone | theirs deleted |
| `CreatorReport` | kept | theirs deleted unless it is open; then its note goes and it stays until the case ends |
| `CreatorNotice` | 90 days | deleted |
| `CreatorChannel`, `ChannelAsk` | until unlinked; ten minutes | deleted |
| `LiveStream` | title and count: until it ends, 24 hours at most | the row stays with times only, and no channel |
| `PlayerBrought` | 90 days, and longer only while a month it could count in isn't final | deleted, for the player and for the creator |
| `PoolAsk`, `PoolAnswer` | kept: who agreed | an open one is taken back; an answered one stays |
| `PlayerCounted`, `CreatorLine`, `CreatorStatement`, `PoolVersion`, `CreatorHold`, `CreatorHoldPlayer` | kept: they are the books | stay, with ids and no name |
| `CreatorQuestion` | kept | deleted, with its answer |

`/jobs/creators` does the 24 hours, the 90 days and the ten minutes, a thousand rows a run, and deletes files left without a row under `fan/`. It never touches `locked`. **Unit J ships the purge before any address can write a row it must clean.**

### 9.4 The preview seed

`scripts/seed-creators.ts` **(new)**, called by one line in `scripts/seed-preview.ts`, on accounts of its own.

- **Unit L**: two creators over 18 and one of 15; a clip in each state but `locked`; one game with clips off and one with the pulse on; marks; a linked channel on each place, one waiting for its look; a stream that ended. The clip files are the samples `scripts/sample-clips.sh` already makes.
- **Unit L2**: a studio with a pool of 10%, one final month with players counted, its creators' statements, an open ask and a held part, all through `postEntry()` and `shareCreators()`, so a wrong sum fails the seed.
- **It doesn't go stale**: nothing is seeded as live now, or in the current month. A journey that needs a live stream starts one through the fake.
- No journey presses Final, a hold or `This could harm a child` on the shared preview.

## 10. Feature architecture, layers, words, rules and security invariants

```text
src/params/place.ts                             new
src/lib/ui/PlayingNow.svelte                    new: the mark. Not in creators, as the feed loads it first
src/features/creators/                          new
  creators.ts            the server barrel
  creators.browser.ts    the feed's lazy module, and nothing else
  gates.ts               the five gates of section 2
  ports.ts               Streams, and ClipJudge: the three findings, or down
  adapters.ts            streamsOf, clipJudgeOf, and off
  fake-streams.ts, fake-clip-judge.ts
  states.ts              the moves of 3.2, canSee, what hides a post: pure
  limits.ts              the numbers of 3.5: pure
  files.ts               keys under fan/, the upload, deleting
  posts.ts, checks.ts, marks.ts, reports.ts, notices.ts, channels.ts, on-air.ts, brought.ts, pulse.ts, sweep.ts
  feed-posts.ts          which post goes where on a page: pure
  CreatorInfo.svelte, StreamViewer.svelte, FanTile.svelte
  store/                 every file here may use Prisma
    posts.ts, checks.ts, marks.ts, reports.ts, notices.ts, channels.ts, on-air.ts, brought.ts, pulse.ts, settings.ts, leaving.ts
src/features/money/creators.ts                  new: shareCreators, creatorStatementOf: pure
src/features/money/creator-pool.ts              new: asking, answering
src/features/money/store/creators.ts            new: the final step, the lines, the reads
src/features/money/store/creator-pool.ts        new
src/features/studio/creator/                    new
  CreatorHome, ClipPage, PostSteps, StreamsPage, EarnedPage, EarnedMonth, GameCard (.svelte)
src/features/studio/money/CreatorPool.svelte, PoolAskPage.svelte     new
src/features/staff/creators/                    new
  FanClips, FanClipCase, ClipReport, NewChannels (.svelte)
src/lib/words/creators/, src/lib/words/creatordesk/   new: {en,index,shape}.ts each
```

**Every name this slice adds.** The files in the tree, and the test, story and seed files that sections 9 and 13 name; the twenty-one tables of 9.1 and an enum for each list of words there; and the functions `canSee`, `hiddenBy`, `gate`, `startClip`, `takeClipFile`, `sendClip`, `fanClipsToEncode`, `answerClip`, `askLookAgain`, `lockClip`, `markPost`, `reportPost`, `answerReport`, `linkChannel`, `finishLink`, `unlinkChannel`, `answerChannel`, `onAir`, `isLive`, `postsForPage`, `postForAddress`, `postsOfGame`, `postsOfPerson`, `broughtBy`, `playingNow`, `sweepCreators`, `closeCreator`, `streamsOf`, `clipJudgeOf`, `shareCreators`, `creatorStatementOf`, `askPool`, `answerPool`, `poolFor`, `lockQuestions`, `countPlayers`, `takeBackLines`, `earnedBy` and `holdCreator`.

**Every name that is not on `main` yet.** Slice 8's: `AiPort`'s real use, `Appeal`'s page, `/staff/to-check`, `/staff/set-up`, `WhyGate`, `switches()`. Slice 9's: `MembershipCharge`. Slice 10's: everything in `src/features/money/`, `MoneyIn`, `MoneyBack`, `MoneyHold`, `/studio/money`, `mayGo`, `closeMoney`. If one lands under another name, the unit that uses it follows the code.

### Layers

`LAYERS` in `tests/architecture.test.ts` gains `src/features/creators` after `src/features/sends` and before `src/features/feed`. `BARRELS` gains it. B1 writes both barrels whole and every file of `src/features/creators/` empty for the unit that fills it, as Slices 9 and 10 do.

| Feature | May import (features) | Imported by |
|---|---|---|
| `creators` | `record`, `accounts`, `people`, `games`, `play`, `actions` | `feed`, `profiles`, `inbox`, `you`, `money`, `studio`, `staff`, routes |
| `money` | as in Slice 10, and `creators` | as in Slice 10 |

The feed's own files import `creators` in two ways only: the server service through the server barrel, and the screen through `import("../creators/creators.browser.ts")` when a page holds a post.

### Words

`src/lib/words/creators/` for people, `src/lib/words/creatordesk/` for staff. `src/lib/words/en.ts` gains two entries, `312 playing` and its spoken form, since the pulse is in the feed's first load. Money lines go in Slice 10's `words/money/`.

### Architecture rules

1. The rule that only repositories reach Prisma names `src/features/creators/store/`. "Classifies every repository" lists it as "Posts through `canSee`; own drafts, marks and channels by person; staff by power".
2. Every function in `store/` that returns a post for someone to see takes a viewer. A function that doesn't is named in a short list with its reason: the encoder, the sweep, the final month, the purge.
3. Both feed walks refuse a static import of `features/creators` from the feed's first load, and refuse `words/creators`, `words/creatordesk` and `features/money` everywhere in it.
4. `player.twitch.tv` appears in one file, `StreamViewer.svelte`, and `player.kick.com` in none.
5. The fakes are imported only by `adapters.ts`, behind `root.auth.production`. The production-root test asserts `off` for both places and for `ClipJudge`, and all five gates false.
6. No file outside `adapters.ts`'s real ones, when they come, calls Twitch or Kick. No title or count of theirs is an argument of a `ClipJudge` call.
7. Every handler under `src/routes/api/creators/`, `src/routes/api/money/creators/`, `src/routes/studio/creator/` and `src/routes/c/` calls `gate()` before anything but the Origin guard.
8. `PlayerCounted` is written once in `src/`, in `money/store/creators.ts`, inside `makeFinal()`.
9. No file under `src/features/creators/` imports `features/money` or takes `lockLedger`.
10. A key under `fan/` is answered by `media` only through `canSee()`.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **Nobody but its creator and staff gets a fan clip, its picture, its words or its existence before it is passed**: not by page, feed, share, mark, search, API, terminal, or the file's own address.
2. **A file follows its post.** Before it is passed: `private, no-store`, to its creator and to staff with `reports`. After: `public, max-age=300`, never `immutable`. Hidden, taken down, locked or deleted: `404` from Ruken at once, and at most five minutes from a cache. No address holds the original.
3. **A locked clip is opened by nobody and deleted by nothing.**
4. A clip is passed only by a person who isn't its creator, by the owner alone and so marked, or by an AI under the four conditions of 3.4.
5. **No report count hides anything by itself**, so a crowd can't take a clip down. One report that says a clip could harm a child hides it until a person has looked, once for each clip: after a person has answered, later ones only queue.
6. A person under 18 is never named beyond their nickname, has no picture on a post, and links no channel.
7. We hold no Twitch or Kick token, and no more than a title and a count for 24 hours.
8. Nothing of Twitch or Kick loads in a page until the person presses, and never while `playerHere` is shut.
9. A creator never learns who watched, liked in private, or was brought. A maker never learns it either. Staff with `money_hold` see account ages and times, and names only behind Slice 8's `WhyGate`.
10. A player is counted once for a game, for ever, by a key in the database.
11. Every cent a creator gets left that studio in the same entry, and no studio pays more than its month made.
12. Nobody shares in a pool they had a say in: a creator in the studio's split earns nothing from it.
13. The on-air call proves the session by its token, tells only about the caller, and is limited to one question a minute to the place, whatever is sent.
14. Every command: strict Origin first, the gate, limits before the transaction, `private, no-store`, one `404` for all that isn't yours. Logs hold ids and counts, never a clip's words, a title or an amount with a person.
15. A creator pool's yes is every sharer's, and no person's yes counts for another. The owner alone at Ruken can end a hold or finish a month only as Slice 10 allows, and it says `done alone`.

### State attributes (`data-state`)

| Attribute | Values |
|---|---|
| `data-post` | `draft`, `making`, `failed`, `waiting`, `shown`, `sent-back`, `asked-again`, `answered`, `taken-down`, `hidden`, `locked` |
| `data-upload` | `empty`, `going-up`, `stopped`, `too-big`, `too-short`, `too-long`, `failed`, `done` |
| `data-stream` | `live`, `ended`, `starting`, `wont-play`, `too-narrow`, `asks-first` |
| `data-channel` | `none`, `asking`, `waiting`, `linked`, `on-air`, `not-here`, `refused`, `taken`, `down` |
| `data-pool` | `off`, `on`, `asked`, `to-answer`, `changing`, `shares-asked` |
| `data-earned` | `none`, `so-far`, `month`, `held`, `under-18`, and Slice 10's `data-pay` beside it |
| `data-fans` | `empty`, `some`, `live`, `off-maker` |
| `data-pulse` | `hidden`, `shown` |

### Keys, the pad, layouts and engines

Every page works by keys, by the pad and by touch, at 820 by 1180, 360 by 640, 844 by 390 and 1440 by 900, in Chromium and WebKit. The post steps keep one main button on the screen. On a feed item the order is Play, Watch here, the creator, then the marks, as on a game's clip. Twitch's frame takes keys only after someone steps into it, and Back always leaves it. The pulse isn't a control. Stories show each state in all four layouts.

### Budgets

| | Limit |
|---|---|
| `/feed` first load | at most 700 bytes compressed more than before this slice, inside the feed's own limit of the day |
| The posts' module | 5,000 bytes |
| `/studio/creator` | 153,600 bytes of the app's script, as other pages |
| A page's posts, in the database | two queries, 30 milliseconds on 10,000 posts |
| The step in the final month | 2 seconds for 1,000 studios and 50,000 players, inside Slice 10's time budget |

## 11. Acceptance criteria

1. In production's `root`, every address and command of section 1 but `PUT /api/make/[game]/creators` with `pulse` answers `404` with no query, `/jobs/creators` touches no row, and no page, row, switch or command's help points at one. The Privacy, Cookies and Terms pages are unchanged.
2. A member of 13 can post a clip of any game out that takes clips. Someone signed out, with no age, on hold, blocked by the maker, or too young for the game can't, and reads why.
3. A clip that isn't passed can't be reached by anyone but its creator and staff, by any address there is, its file's among them, whoever asks and whatever they send.
4. 14 seconds, 61 seconds, 95,000,001 bytes, a picture named `.mp4`, a file that lies about its size, a stopped upload and a sixth clip in a day each end plainly, and leave no file behind.
5. The place and time a phone writes into a video are in none of the files kept.
6. Each clip gets one check, by the right kind of judge, and one look again by someone else. Two answers at once: one counts.
7. A clip marked as harming a child is gone everywhere in that moment, opens for nobody, and outlives its deletion, its creator's account and every sweep.
8. A maker's switch hides and brings back every clip and stream of a game, at once. So do a hold and a deleted account, with no job.
9. The feed's own order and cursor are the same with and without posts. A page holds a creator once, a post never sits among the first four, and Back shows the same page.
10. A stream shows within a minute or so of someone with a passed channel playing a Ruken game live, and is gone within 5 minutes of either ending. No other game, no other person and no stream for grown-ups shows.
11. Twitch's player loads only after a press, never under 400 by 300, with nothing over it in any layout. Kick's never loads.
12. The pulse shows only where a maker turned it on, from 5 people, and equals the number counted by hand.
13. The month in 7.3 comes out to the cent, from rows, through the job, the final and a payday. So does the month the mockup draws.
14. For 10,000 made-up months, creators' cents plus what stays are what the games made; no player brings more than their payment put in; Slice 10's own checks hold.
15. The same player tapping two posts, twice, from two devices, in two months, is counted once.
16. A refund, a dispute and its reversal, before and after final, before and after a hold, and after the creator or the maker left, each do what 7.5 and 7.6 say, in any order. No player's cents are taken from a creator twice.
17. No creator is paid from a studio whose money they share. No pool starts without every yes, or in a month that has begun. New shares and a new pool can't be asked at once.
18. A creator who is also a maker gets one payout, and $25 is over both.
19. A creator under 18 sees what they earned and that it waits, and read so before they posted.
20. Deleting an account hides the posts at once, pays what is owed first, and then leaves no clip, word, mark, channel or notice. What stays is what 9.3 says.
21. `/feed`'s first load grows by 700 bytes at most, and loads nothing of `creators` on a page without a post.
22. Every line in 13's journey list passes in Chromium and WebKit, by keys and by pad where it says so.

## 12. Plan: ordered PR-sized units

```mermaid
flowchart TD
  A[A Database: clips] --> A2[A2 Database: streams and plays]
  A2 --> A3[A3 Database: creator money]
  A3 --> B1[B1 Folder, ports, gates]
  B1 --> W[W Words]
  B1 --> B2[B2 A clip's files]
  B1 --> I2[I2 The sums]
  W --> G1[G1 The pulse]
  W --> C1[C1 Posts: server]
  B2 --> C1
  C1 --> J[J Leaving]
  I2 --> J
  J --> C2[C2 The check: server]
  C2 --> C3[C3 The staff's room]
  G1 --> E1[E1 Posts in the feed: server]
  C1 --> E1
  E1 --> D1[D1 Creator studio]
  J --> D1
  D1 --> D2[D2 Post a fan clip]
  C3 --> D2
  D2 --> E2[E2 Posts in the feed: screen]
  D2 --> H1[H1 Link a channel]
  H1 --> H2[H2 On air]
  I1 --> H2
  H2 --> L[L Seed: posts]
  J --> I3[I3 The pool: agreeing]
  I3 --> I1[I1 Who brought a player]
  I1 --> I4[I4 The final month]
  I4 --> I5[I5 Held creator pay]
  I5 --> L2[L2 Seed: money]
  L --> L2
  E2 --> E3[E3 Reports]
  L --> E3
  E2 --> F1[F1 The game page]
  F1 --> F2[F2 The profile]
  H1 --> F2
  F2 --> H3[H3 Watch here]
  E3 --> H3
  L2 --> K1[K1 The pool: screens]
  K1 --> K2[K2 What you earned]
  H1 --> K2
  K2 --> K3[K3 The staff's money rooms]
  H3 --> N1[N1 Inboxes]
  K3 --> N1
  N1 --> N2[N2 The terminal and MCP]
  N2 --> M[M Close]
```

**Three lanes**, after A, A2, A3 and B1 in a row. Lane 1, clips and streams on the server: B2 → C1 → J → C2 → C3 → H1 → H2 → L → E3. Lane 2, what people see: W → G1 → E1 → D1 → D2 → E2 → F1 → F2 → H3. Lane 3, money: I2 → I3 → I1 → I4 → I5 → L2 → K1 → K2 → K3. Then N1, N2 and M. A lane waits where the graph says so. At most three PRs are open at once.

**Nothing reaches people half built.** `main` deploys by itself, so:

- **Everything but the pulse is behind a gate that is shut in production**, from B1's first line. A unit that merges changes nothing there.
- **The pulse is one unit**, G1: the number, the maker's switch and the mark ship together, and it is off for every game until its maker turns it on.
- **In previews too, the order protects people.** Nobody can send a clip (D2) before someone can check it (C3), hide it, or lock it. J ships before any address writes a row it must clean. E3's reports come before a stream can be watched in the page (H3).
- A server unit with no screen exports functions and no address.
- I1 writes who brought a player only while `brings` is open, so in production E2's `from` on Play is read by nobody.
- **A gate opens in a PR of its own after this slice**, with its line on the Privacy page and the owner's date. That PR holds the gate's value, the approved words and the two dates, and nothing else.

### What each unit builds on in Slices 8, 9 and 10

**Slice 10a starts when Slice 10 has merged**, and stays before Slices 11 and 12, as the owner's order says. That answers `plan.md` line 692's fourth question: it doesn't move, and the public launch doesn't wait for its gates, since it merges with them shut.

| Unit | What it uses |
|---|---|
| **A, A2, A3** | the migrations of 8, 9 and 10 it follows; `slice10-migrations.pg.ts` |
| **C2, C3, H1, E3** | 8: `/staff/to-check`, `Appeal`, the reports queue, `StaffSwitch`, strikes, the record; `done alone` |
| **J** | 10 J: `mayGo`, `closeMoney`; the purge |
| **I2, I4** | 10 B3, C2, C3: `studioTotals`, `statementOf`, `makeFinal`, the seconds that count |
| **I3** | 10 D1, D3: `shares.ts`, `sharesFor`, the split page |
| **I5** | 10 I4: `holds.ts`, `HeldMoney.svelte` |
| **K1, K2** | 10 F1, E2, F2: Money, How you're paid, questions |
| **K3** | 10 I3, I7: Payday, who can be paid |
| **N2** | 10 K2: `packages/ruken/`, `/api/v1/money` |

### The units

Sizes are changed lines, estimated, tests and stories included, against Slice 8's and Slice 10's. **No unit goes over 950**; one that would is split where the last words of its size say.

| Unit | What | Merges after | Size; split if larger | Proof |
|---|---|---|---|---|
| **A** | The first migration, `prisma/schema/creators.prisma`, relation fields, its rollback file, `slice10a-migrations.pg.ts`. No code reads any of it | — | 850; the rehearsal apart | the nine steps of 9.2 on eight tables; every move of 3.2, and none out of `locked` |
| **A2** | The second migration, its schema, rollback and part of the rehearsal | A | 600 | the nine steps with both |
| **A3** | The third, the same | A2 | 850; questions and holds apart | the nine steps with all three; a second player for a game refused |
| **B1** | Both barrels whole and every file empty; `LAYERS`, `BARRELS`, rules 1 to 10; `gates.ts`, `ports.ts`, `adapters.ts`, the fakes; `states.ts`, `limits.ts`; `place.ts` | A3 | 900; the fakes apart | production's gates shut and adapters `off`; `canSee` over every state, age, block, mute, switch and hold; each rule under its mutation |
| **W** | Both words areas whole, two words in `en.ts` | B1 | 550 | the shape tests; no `creators` words in the feed's first load; no word promises a time |
| **B2** | `files.ts`: keys, the streamed upload, deleting; `ladders.ts`, `clips.ts` and the encode job for `fan/`; `/media` through `canSee()` | B1 | 900; `/media` apart | 95 MB with little memory; a body longer than it said; a stop at each step; a missing original with recorded sizes; a maker's clip first; no place or time in what is kept; a maker's clip byte-equal to before; `404` the moment a post is hidden; **a real clip through the real container on a branch build, for its time and size** |
| **I2** | `money/creators.ts`: `shareCreators`, `creatorStatementOf` | B1 | 800 | the month of 7.3 and the mockup's; 10,000 random months; no players, one side, a tie, a game below zero, a studio below its games, one player in six games; the limit; the odd cent |
| **G1** | The pulse: `pulse.ts`, `PlayingNow.svelte`, the feed's service and overlay, `Playing now` on a game's card in the studio, its command and its history line | W | 700; the card apart | `.pg.ts`: 4 and 5 people, two tabs, staff, the maker, looked away, 20 ms on a full table; +200 bytes at most; stories; journey |
| **C1** | `posts.ts`: drafts, limits, sending, deleting, the maker's switch, `PostDay`, the limits of 3.5 under their locks; notices | B2, W | 900; notices apart | `.pg.ts`: each person of 3.1; five a day from two tabs; each move and each refused one; a delete against the encoder |
| **J** | `store/leaving.ts`; the purge of 9.3; `mayGo` and `closeMoney` extended; `/jobs/creators` and its line in `worker.ts` | C1, I2 | 850; the sweep apart | `.pg.ts`: nothing personal left; a locked clip stays, file and all; a file never goes before the answer; a player still to count makes it wait, and only until that month's final; with the gates shut, today's purge unchanged; a purge against a last yes, with no deadlock |
| **E1** | `feed-posts.ts`, the service's posts, Followed's, `/c/[post=id]` | G1, C1 | 850; `/c/` apart | the ranker's page byte-equal with no posts; the rules of 5.1 over 1,000 seeds; Back; a post the viewer can't see is `404`; two queries |
| **C2** | `checks.ts`: the four conditions, answers, look again, lock, `ClipJudge`'s use | J | 850; look again apart | `.pg.ts`: a first clip, a young creator, an unsure finding, a second look, the judge down; one's own clip; alone; two answers; a lock against a pass |
| **C3** | `/staff/to-check/fan-clips`, one clip, the switch `fan_clips` | C2 | 880; the switch apart | the press manifest; each job against each address; blurred until pressed; the switch both ways; stories against `#fanclips` |
| **D1** | The Creator tile and `/studio/creator`; one clip's page, delete, look again | E1, J | 800 | stories of each `data-post` against `#c-home` and `#c-clip`; another's clip is `404`; both empty states |
| **D2** | The three steps, their API, `Post a fan clip` | D1, C3 | 900; the API apart | journey from game to sent; Stop, too big, too long, offline and back; keys only, pad only; a post by API with the gate shut is `404` |
| **E2** | `CreatorInfo.svelte`, the lazy module, marks by post, `from` on Play, More's rows, `watched`; saved, liked and reposted posts on your page | D2 | 900; your page apart | stories against `#fresh.fanclip` in four layouts; the budget; a page whose module fails; a mark on a post isn't the game's |
| **H1** | `channels.ts`, `/studio/creator/streams` and the way back, the staff's look at a new channel | D2 | 920; the staff's look apart | a used, late, other person's and forged return; a taken channel; under 18; the place down; stories against `#c-link` |
| **H2** | `on-air.ts`, its command, the call from the play page, `live_streams` | H1, I1 | 800 | `.pg.ts`: two tabs, a changed game, looked away, an ended stream, for grown-ups, down; 5 minutes; a stranger's token; the play page unchanged for everyone else |
| **L** | `scripts/seed-creators.ts`: Unit L's part of 9.4 | H2 | 600 | the seed twice gives equal rows; nothing seeded is live |
| **E3** | `reports.ts`, the report card's two subjects, `/staff/reports/clip/[post=id]` | E2, L | 850; the case apart | a hundred reports hide nothing; one about a child hides at once, once; a case on a deleted clip; stories against `#report1.clip` |
| **F1** | `FanTile.svelte` on the game page; `Fan clips and streams` on the maker's card, with its question | E2 | 750 | on, off and on again; the tile with none, clips and a live stream; stories against `.t-fans`, `#live`, `#fanq` |
| **F2** | The profile's two tabs and `Live now` | F1, H1 | 850; Streams apart | a friend, a stranger and a visitor on a page of someone who is 15; blocked; stories against the creator's page |
| **H3** | Streams in the feed, `StreamViewer.svelte`, `/api/creators/stream` | F2, E3 | 920; the viewer apart | nothing of Twitch asked for before the press; its box measured in each layout and turned; nothing over it; ended, down, too narrow; Kick a link; an axe pass |
| **I3** | `creator-pool.ts`, `store/creator-pool.ts`; one lock for both questions in `store/shares.ts`; an open ask in `closeMoney` | J | 750 | `.pg.ts`: alone, two people, a no, a changed answer, a leaver; the last two yeses; midnight; shares asked meanwhile, both ways |
| **I1** | `brought.ts`, the play route | I3 | 550 | `.pg.ts`: two posts at once; a second visit; a visitor, a free member, staff, the maker, the creator; a hidden post; a made-up id; a failed write and the game still opens |
| **I4** | `store/creators.ts` in money, the step in `makeFinal()`, lines from refunds and disputes in the daily job, statements | I1 | 940; the lines apart | `.pg.ts`: the month of 7.3 from rows; every row of 7.5; **a payment whose fee came a month late, whose player still counts once**; a clip put back, and a dispute reversed, after the final that left its player out; a player from a month with no pool, who never counts; a stop after each step leaves nothing; two finals; a studio with no pool comes out byte-equal to Slice 10's; the time budget |
| **I5** | A hold on a creator's pay, in `holds.ts` and Held money; a studio's hold beside a pool | I4 | 850; the studio's side apart | `.pg.ts`: some players ticked, more than is owed, **a player refunded while held and then called fake, the other way round, and each then reversed**, fake to the studio, to the pool when the maker is gone, a hold on the studio beside it; an Owner with a Money person refused their own |
| **L2** | Unit L2's part of the seed | I5, L | 400 | the ledger adds up; no seeded month is the current one |
| **K1** | `/studio/money/creators`, one ask, the card on Money, the split page's first line, the studio's statement lines | L2 | 920; the ask apart | stories of each `data-pool` against `#cpool`; two people agree, and one no; no amount on the split page; journey |
| **K2** | `/studio/creator/earned`, one month, its file, Ask beside a line; `CreatorQuestion` in the staff's room | K1, H1 | 900; questions apart | stories against `#c-earn` and `#c-stmt`; another's month is `404`; under 18; a cell that starts with `=`; no player named anywhere in the page's data |
| **K3** | Payday's counts of makers and creators, the new `Look at these first`, who can be paid, held creator pay | K2 | 550 | the counts equal the list; someone who is both counts once; stories against `#payrun` |
| **N1** | Creators' rows in the inbox; an asked pool and a month's pay in the Studio inbox | H3, K3 | 650 | each row once; a row for a hidden post; paging unmoved |
| **N2** | `ruken fan-clips`, `fan-clips post`, `fan-clips delete`, `streams`, `streams unlink`, `set fan-clips`, `set playing-now`, `money creators`; `/api/v1/…`; the MCP twins | N1 | 850; `post` apart | a key sees only its owner's; `post` keeps to every limit; no command changes the pool or a bank; `streams link` opens the browser; the pack and golden tests |
| **M** | `features.md` whole, `plan.md` ticks, the maps, the help answer `How do I post a fan clip?` behind its gate; section 13 in full | N2 | 700 | every journey on a line; every gate still shut; the four legal values untouched |

Thirty-four units, about 26,800 lines.

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice10a-migrations.pg.ts` | A, A2, A3 |
| `tests/architecture.test.ts`; both barrels; `gates.ts`, `ports.ts`, `adapters.ts`, the fakes; `states.ts`, `limits.ts`; `src/params/place.ts` | B1 |
| `src/lib/words/creators/`, `src/lib/words/creatordesk/`, `src/lib/words/en.ts`, `shape.ts` | W; a later unit changes a word only with the review saying so |
| `files.ts`; `src/features/games/clips.ts`, `ladders.ts`; `src/routes/jobs/encode-clips/`; `src/routes/media/` | B2 |
| `src/features/money/creators.ts` | I2 |
| `pulse.ts`, `store/pulse.ts`, `src/lib/ui/PlayingNow.svelte` | G1 |
| `store/settings.ts`; `GameCard.svelte`; `src/routes/api/make/[game]/creators/`; `src/routes/make/[game]/` | G1, F1 |
| `src/features/feed/service.ts` | G1, E1, H3 |
| `src/features/feed/FeedOverlay.svelte`, `ClipInfo.svelte`, `FeedScreen.svelte`, `clip-actions.svelte.ts` | G1, E2, H3 |
| `posts.ts`, `store/posts.ts`, `notices.ts`, `store/notices.ts` | C1 |
| `store/leaving.ts`, `sweep.ts`; `src/routes/jobs/creators/`; `cloudflare/worker.ts` (`JOBS` only); `src/features/accounts/`; `src/routes/jobs/purge-accounts/` | J |
| `src/features/money/store/leaving.ts` | J, I3 |
| `feed-posts.ts`; `src/routes/c/`; `src/routes/api/feed/` | E1 |
| `src/features/shell/consent-routes.ts` | E1, D1 |
| `checks.ts`, `store/checks.ts` | C2 |
| `src/features/staff/creators/FanClips.svelte`, `FanClipCase.svelte`; `src/routes/staff/to-check/fan-clips/`; `src/routes/api/staff/creators/posts/` | C3, E3 (the API) |
| `/staff/set-up` | C3, H2 |
| `src/features/staff/` (its nav, counts and press manifests) | C3, H1, E3, I5, K2, K3 |
| `src/features/studio/StudioHome.svelte`, `ClipPage.svelte` | D1 |
| `CreatorHome.svelte` | D1, D2 (its button), H1 (its streams), K2 (its earnings) |
| `PostSteps.svelte`, `src/routes/studio/creator/post/`, `src/routes/api/creators/posts/` (but `mark`, `report`) | D2 |
| `CreatorInfo.svelte`, `creators.browser.ts`' content, `marks.ts`, `store/marks.ts`; `src/routes/api/creators/watched/`; `src/features/you/` | E2 |
| `channels.ts`, `store/channels.ts`, `StreamsPage.svelte`, `NewChannels.svelte`, their routes | H1 |
| `on-air.ts`, `store/on-air.ts`, `src/routes/api/creators/on-air/` | H2 |
| `src/routes/play/[slug]/` | I1, H2 |
| `scripts/seed-preview.ts`, `scripts/seed-creators.ts`, `tests/scripts/seed.pg.ts` | L, L2 |
| `reports.ts`, `store/reports.ts`, `ClipReport.svelte`, `src/routes/staff/reports/`; `ReportCard` in `src/lib/ui/` | E3 |
| `FanTile.svelte`, `src/routes/g/[slug]/` | F1 |
| `src/features/profiles/`, `src/routes/[handle=at]/` (but `money/`) | F2 |
| `StreamViewer.svelte`, `src/routes/api/creators/stream/` | H3 |
| `src/features/money/creator-pool.ts`, `store/creator-pool.ts`, `store/shares.ts` | I3 |
| `brought.ts`, `store/brought.ts` | I1 |
| `src/features/money/store/creators.ts` | I4, K1, K2 (their reads) |
| `src/features/money/store/months.ts`, `store/statements.ts`, `store/incoming.ts`, `store/disputes.ts` | I4 |
| `src/features/money/holds.ts`, `store/holds.ts`, `src/features/staff/money/HeldMoney.svelte`, `HeldPlays.svelte` | I5, K3 |
| `CreatorPool.svelte`, `PoolAskPage.svelte`, `MoneyPage.svelte`, `StatementPage.svelte`, `SplitPage.svelte`, their routes, `src/routes/api/money/creators/` (but `questions/`) | K1 |
| `EarnedPage.svelte`, `EarnedMonth.svelte`, their routes; `src/features/money/questions.ts`, `store/questions.ts`, `MoneyQuestions.svelte`; `src/routes/api/money/creators/questions/` | K2 |
| `src/features/staff/money/Payday.svelte`, `WhoCanBePaid.svelte`, `src/features/money/store/payday.ts` (its counts and the one query) | K3 |
| `src/lib/words/money/`, `src/lib/words/moneydesk/` | K1, K2, K3 |
| `src/features/inbox/`, `src/features/studio/StudioInbox.svelte`, `src/routes/inbox/`, `src/routes/make/inbox/` | N1 |
| `packages/ruken/`, `src/routes/api/v1/` | N2 |
| `src/lib/words/help/` and its article, `plan.md`, `map/` | M |
| `docs/superpowers/features.md` | **the one exception**: each unit with a journey, under its own sub-heading; M reads it whole |
| `src/features/pages/`, `src/lib/words/legal/`, `src/routes/privacy/`, `cookies/`, `terms/`, `wrangler.jsonc`, `.github/`, `package.json`, `src/features/feed/`'s ranker files | nobody |

Files under `src/features/creators/` are named without the folder. Every row but `features.md` and the staff's nav is in merge order by the graph. In the staff's folder C3, H1, E3 and I5, K2, K3 are two lanes that may be open together; each adds its own line to the nav, the counts and the manifest, and the second to merge takes the first's in.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline, then the gate; limits before the transaction; `private, no-store`; no Prisma outside `store/`; layer direction; no word outside a words module; tests that fail for the right reason; nothing outside called while a lock is held.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A, A2, A3 | creates only; no way out of `locked`; one player once for a game; nothing on an older table | — |
| B1 | `canSee` as the only door; every gate false in production's `root`; each rule under its mutation | — |
| W | no word that promises a time, or tells a creator why something was locked | the words a young creator reads |
| B2 | **every road to a file**; a maker's clip unchanged; memory at 95 MB; the original gone; what hostile bytes can do | — |
| I2 | who gets the odd cent; the limit over several games; that nothing is made or lost | — |
| G1 | the number under load; hidden under 5; the feed's bytes | the mark beside long names, against `#fresh.playing` |
| C1 | two tabs; a stop between the row and the file | — |
| J | **no file gone before the answer; a locked clip outlives everything**; no wait without an end; the order of locks | the delete card reads calm |
| E1 | the ranker's page and cursor untouched; one `404` | — |
| C2 | **no way for a clip to pass without a person or the four conditions**; one's own clip; an old answer | — |
| C3 | who may open it; the press manifest | blurred until pressed; one main action, against `#fanclips` |
| D1 | another's clip; what a deleted one still shows | each state against `#c-home`, `#c-clip`; long words at 360 |
| D2 | the API refuses what the screen refuses | the three steps against `#c-pick`, `#c-up`, `#c-say`; keys and pad |
| E2 | bytes on the first load; marks by post | the creator leads and the maker is still seen, against `#fresh.fanclip` |
| H1 | a forged or reused return; nothing kept but an id and a name | `#c-link` in each state |
| H2 | another person's session; how often a place is asked; the play page for everyone else | — |
| L, L2 | nothing that expires; a ledger that adds up | — |
| E3 | that counts hide nothing; the harm report; reporters unnamed | the case against `#report1.clip` |
| F1 | the switch hides at once, everywhere | the tile against `.t-fans`; the question against `#fanq` |
| F2 | **what a stranger sees of someone under 18** | the ring and tabs against the creator's page |
| H3 | nothing of Twitch before the press; the title goes nowhere else | nothing over the player; its box in four layouts and turned; the way back |
| I3 | two questions at once; the month by the database's clock | — |
| I1 | who counts as new; that a play never waits or fails | — |
| I4 | **counted once, paid once; every row of 7.5; all or nothing; the studio with no pool byte-equal** | — |
| I5 | where fake money goes; only what is owed; one person can't end one | — |
| K1 | no amount on the public page; who must agree | `#cpool` in each state; the sum plain to someone who shares |
| K2 | another's month; no player named in the data | `#c-earn` and `#c-stmt`; what under 18 reads |
| K3 | reasons reach staff only | the counts against `#payrun` |
| N1, N2 | a hidden post's row; a key that can't move money or skip the check | the rows beside the rest |
| M | every gate shut; the four legal values not in the diff | — |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `canSee`, the moves, limits, `postsForPage`, `shareCreators`, `creatorStatementOf`, keys, the fakes | pure logic; criteria 9, 13, 14 |
| Made-up months | 10,000 random months from a fixed seed, on top of Slice 10's: pools, sides, players in several games, refunds and disputes that turn | no cent lost or made; the limit |
| Route tests | every new handler: Origin, gate, sign-in, power, shape, size, limit, replay, status, headers; **with production's `root`, `404` and no query on each** | section 1; criterion 1 |
| Every door | one table of posts in every state, viewers of every kind, and every address, command and file that could show one; the answer must equal `canSee` | invariants 1 to 3, 6; criteria 3, 7, 8 |
| Postgres (`.pg.ts`) | posts, checks, marks, reports, channels, on air, brought, the pool, the final step, holds, leaving | invariants 4 to 13 |
| Postgres, two at once | every row of 8.1 | writes under load |
| Money in any order | 1,000 random orders of play, refund, dispute, reversal, take-down, put back, hold, leaving and final, for makers and creators together; at the end the ledger adds up and each player is counted at most once | criteria 14 to 18 |
| Migration and rollback | `slice10a-migrations.pg.ts` | section 9 |
| Architecture | the ten rules, each with its mutation | section 10 |
| Links | every link on every page, with each gate shut in turn and the provider `off`, leads to a page that answers | section 2 |
| No outside call | the production-root test; a `fetch` stub that fails on any host but the app's own; a journey that fails on any request to Twitch or Kick before the press | Gate 3 |
| The encoder | one real clip through the container on a branch build, by hand, noted in B2's PR | 3.3, 3.8 |
| Terminal | the pack, golden and `v1-cli` tests | N2 |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page and state; posting with keys only and pad only; captions are the creator's to burn in, and the page says when a clip has no sound | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts`, and the posts' module | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Creators (slice 10a)`:

- the pulse: `tests/journeys/creators/pulse.pw.ts` › `a maker turns Playing now on and the feed shows how many`, `with it off nothing shows`
- posting: `tests/journeys/creators/post.pw.ts` › `a member posts a fan clip and it waits for a check`, `a game that isn't taking clips says so`, `a clip that is too long is refused`
- the check: `tests/journeys/staff/fan-clips.pw.ts` › `a Checker passes a fan clip and it shows in the feed`, `one sent back is looked at again by someone else`
- the feed: `tests/journeys/creators/feed.pw.ts` › `a fan clip leads with its creator and Play opens the game`, `a shared clip opens first`, `a hidden clip is nothing here`
- the maker's switch: `tests/journeys/creators/switch.pw.ts` › `turning fan clips off hides them and on brings them back`
- the game and the profile: `tests/journeys/creators/pages.pw.ts` › `a game shows who is live and its clips`, `a creator's page has clips and streams`, `a stranger sees no more of someone under 18`
- streams: `tests/journeys/creators/streams.pw.ts` › `a creator links a channel and goes live by playing`, `Watch here asks first and covers nothing`, `a stream that ends says so`
- reports: `tests/journeys/creators/report.pw.ts` › `a member reports a fan clip and staff takes it down`
- the pool: `tests/journeys/money/creator-pool.pw.ts` › `everyone agrees and it starts next month`, `one no changes nothing`
- pay: `tests/journeys/money/earned.pw.ts` › `a creator sees who paid them, how much, and when it comes`

### Risks

| Risk | What holds it | What is left |
|---|---|---|
| A clip that harms a child is uploaded | the gate stays shut until the owner decides; nobody sees a clip before a person has; the lock | the person who looks has seen it. What they are offered is part of the owner's decision |
| A person at Ruken can't keep up with the checks | 100 clips a day for all of Ruken, 3 waiting for each person, the switch | with no AI, 100 clips are up to 100 minutes of video a day, so about two hours of one person's work |
| A clip passes that shouldn't have | reports, one press to take it down, strikes | it was seen until then |
| Someone's video or song is used | the tick, the reasons, the report, strikes | the law wants an address and a named person; both are on the card |
| A live stream shows something bad | only a passed channel, only over 18, Twitch's own rules, a report, the switch | nobody sees a live stream first. It is why `streams` is its own yes |
| Twitch or Kick changes its terms or shuts the app off | a port, a switch and a link out; pay never depends on their numbers | streams stop until it's settled |
| Twitch reads the pay rule another way than we do | the lawyer's look before `streams` or `pool` opens; streams' side can be left out of the pool by one constant | creators who stream earn nothing until then |
| Accounts made to bring players | the limit, new players only, paid players only, the take-back, the query, holds (7.5) | $4.70 for each account whose money is refunded after payday |
| The limit makes a big game with few creators pay less than its percent | it is the owner's to change: one number in `shareCreators()` | the maker keeps the rest, and the page says so |
| The final month takes longer | one step with a time budget, and it does nothing for a studio with no pool | past the budget, Slice 10's own way out: split by studio |
| Two features fight for the feed's last bytes | a limit for the slice, a number in each PR | about 2,000 bytes for everything after this |
| The pulse is slow on a busy game | the cache, a timed test, and a later request past 20 ms | up to a minute old |

## 14. Plan coverage

### 14.1 The roadmap's lines

| `plan.md` | Here |
|---|---|
| Names used everywhere (183) | Words above; `words/creators/` |
| The + opens Studio with both studios (184) | D1. The + and Maker studio are on `main` |
| Any member, any game, uploads only, small and fast (185) | 3.1, 3.3; B2, C1, D2 |
| Checked first; the inbox tells; reports to the queue (186) | 3.4, 3.10; C2, C3, E3, N1 |
| A maker can turn them off; the member is told (187) | 5.4, 3.3; F1, D2 |
| In the feed the creator leads, Play opens the game (188) | 5.1; E1, E2 |
| Streams in the feed: Watch here, Open on, Play; a creator links (189) | 4; H1, H2, H3. **"Plays muted" inside the feed isn't allowed by Twitch**, so it is the game's clip until Watch here |
| The creator's page: clips, streams, live now (190) | 5.3; F2 |
| The game page shows both (191) | 5.2; F1 |
| Creators paid from the maker's cut, when allowed (192) | 7; I1 to I5, K1, K2, K3 |
| The pulse (193) | 6; G1 |
| `set fan-clips`, `set playing-now`, `fan-clips…`, `streams…` in the terminal (669, 670) | N2 |

### 14.2 Scope rulings: drawn or planned, and not built here

| What | Ruling |
|---|---|
| "All fan clips of a game, live streams first" (plan section 3a, line 391) | No page is drawn. The game page shows 12, and there is no `See all`. When it is drawn, it is one page on `postsOfGame()` |
| A stream playing inside the feed (`#fresh.live`) | Not allowed (above). The game's clip stands in |
| Kick's player | Not until its age term is answered |
| "Save the last 30 seconds" in a game | The owner ruled it out |
| Texts and pushes when a clip passes or someone goes live | Slice 11 |
| `Inside Pixel Fern` with several members of a studio | Teams are slice 4b; shares by address work today |
| Search for clips or creators | Search finds games and people, as on `main` |
| Comments on a clip | Not drawn; talk is on the game's page |
| Subtitles made by Ruken | Not drawn; would send a clip's sound to a company |
| The switches for new games, the AI helper and the AI game check | Their own slices |
| Any change to the private ranker | Its contract doesn't change. Teaching it about posts is a later step with its own review |

## 15. Recommended defaults and open owner decisions

Under the overnight directive and the rule of 2026-12-17 05:42 UTC, each default below is taken; none waits for a yes to be built, and each can be changed before its gate opens.

### Before building

| Item | What happens meanwhile |
|---|---|
| **Nothing here needs an answer to start, but the order rule.** Slice 10a starts when Slice 10 has merged (`owner-rules.md` lines 5 and 372). Starting any unit sooner needs the owner's word. The pulse, G1, needs only A, A2, A3, B1 and W before it | Slice 10a waits |
| Worth a look early, though nothing waits for it: **decision 1** (the most one player can bring), **decision 9** (streams from 18) and **decision 2** (a creator pool's fake money), which depart from or add to the owner's lines | The defaults are built. Each is one rule in one function |

### Before it opens to people

One owner card for each gate. Until all of its card is answered, the gate stays shut and people see nothing of it.

**Card "fan clips" (`uploads`)**

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Material that harms a child** | Everything section 3.6 asks: who reports it and to whom, how fast, who may look, what is kept and for how long, what the creator is told, what staff are offered, and which matching service looks at every upload. One unit builds the answer | **MONEY, SIGN-IN**, and a lawyer |
| **Under 18** | Whether 13 to 17 may post in public at all, with what a clip may show of them, and whether a parent must agree. The rule today is "any member" | lawyer |
| **Copyright** | The address people write to, and a person registered with the US Copyright Office to receive it | **MONEY** (a small fee), **SIGN-IN**, and a lawyer |
| **Cost** | Up to about $33 a month of encoding at 100 clips a day, and about $4 a month more for each month of clips kept | **MONEY** |
| **Who checks** | About two hours a day at the full 100, until an AI that checks clips is chosen | the owner's time |
| **An AI that checks clips** | Which one, its price, and that a member's clip may be sent to it. Without it everything works, by hand | **MONEY, SIGN-IN** |
| **Words** | The Privacy line about fan clips, the rules for posting, the maker agreement's line about clips of a game, and the dates | the owner |

**Cards "Twitch" and "Kick" (`streams`, then `playerHere`)**

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **An app at each** | An account under Ruken's own name with two-step sign-in, an app, its key and its return address in Cloudflare | **SIGN-IN** |
| **Their terms** | Whether showing a member's stream beside a game Ruken earns from needs more than the member's yes; whether paying creators by players brought fits "no compensation"; the right to audit | lawyer |
| **Kick and under 16** | Kick's terms don't allow its player on a site for children under 16, and Ruken takes members from 13. Built: links only. Whether even linking is fine is the lawyer's | lawyer |
| **How we hear that someone took back their yes** | An address Twitch and Kick may call, or asking about each channel once a day. One unit, with the real adapters | the owner's yes to an open address |
| **How each marks a stream for grown-ups** | Confirmed against their real answers before the first stream shows | — |
| **Twitch's player in our page** | It sets cookies of its own that last about 13 months. The Cookies page says Ruken has none "that follow you to other websites", so the page needs a new line, and maybe the consent question a third row | the owner |
| **Under 18** | Whether 16 or 17 may link a channel, with a parent | lawyer |
| **Words** | The Privacy line about channels, and the dates | the owner |

**With `brings` and `pool`**

| Item | What the owner must decide |
|---|---|
| **Keeping who came from which post** | It is new, it is about people, and the yes of 2026-12-22 for `Who brought you` doesn't cover it. Its line is below |
| **The maker agreement** | That a studio may give part of its money to creators, that everyone in its split must agree, and what creators are promised |
| **An agreement for creators** | What they agree to when they post and when they earn. None exists |

### Before real money

All of Slice 10's "real payouts" card, and:

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Creators under 18** | Whether Coinflow pays someone under 18, alone or with a parent, and from what age; what the law asks of us. The owner's rule says yes | Coinflow, and a lawyer |
| **Creators' tax forms** | The same company and forms as makers. Whether creators in other countries can be paid | **MONEY**, and a tax adviser |
| **The most one player can bring** (decision 1) | Keep it at what their own payment put in, raise it, or drop it and rely on holds | the owner |
| **Fake creator money** (decision 2) | Back to the studio it came from, or to all makers as the owner's line about makers says | the owner |
| **Taking back from a creator after a refund** (decision 3) | Keep it as Bring a fan does, or let the maker bear it | the owner |
| **A banned creator's money** | Slice 10's open question about makers, for creators too | lawyer |
| **A first month together** | One studio with a pool, one creator, one small amount, with the owner | **MONEY** |

### Where two rules or pictures disagree

| This | And this | Taken |
|---|---|---|
| "a game's creator pool is shared among its creators by the real players each brings" (2026-12-12 03:59) | One friend's $9.99 account could take a whole month's pool of a game with few creators | Shared as the rule says, but no player brings more than their own payment put in; the rest stays with the maker (decision 1) |
| "people who tapped Play … and then played 15 minutes or more" (the same card) | `#cpool`: "were new to that game, and played 15 minutes or more" | The mockup, which is stricter and later |
| "if fake it goes back to the makers' pool next month" (2026-12-12 04:53) | A creator's pay came from one maker's part | Back to that maker's studio (decision 2) |
| "creators under 18 can earn and are paid like anyone" (2026-12-12 04:14) | No provider has said it can pay them; Slice 10 waits | They earn now and are paid once Coinflow and a lawyer say how (decision 4) |
| "any member can post" and "a creator links their Twitch or Kick" | A person under 18 has a page for friends only, and a live stream can't be checked first | They post, shown by nickname only. They link from 18 (decisions 8 and 9) |
| "the AI passes the clear ones alone" | A young creator's face, name or school in a clear clip | Under 18 always gets a person (decision 6) |
| `#c-up`: "Fan clips can be up to 1 GB" | 100 MB in one request at Cloudflare | 95 MB (decision 7) |
| `#fresh.live`: the stream plays without sound under our buttons; "plays muted" (plan line 189) | Twitch's and Kick's terms | The game's clip until Watch here (decision 10) |
| `.live.watch`: `Sound is on, tap to mute` over the player | The same | Outside it |
| `#fresh.live.kick`: Watch here | Kick's age term | `Watch on Kick` |
| `2,310 people watched it` | Counting people means keeping who watched | `Watched 2,310 times` (decision 14) |
| "When nobody is playing, the mark hides" | With one or two it tells on a person | Hidden under 5 (decision 16) |
| `#live` draws one switch, "Fan clips and streams" | "a maker can turn fan clips off", "a maker decides" about each | One switch, as drawn. The table can hold two later |
| `#c-home` for a creator who is live: "We only see that you're live and what you're playing" | We also read the title and how many watch | The words say so (section 4.1) |
| `Only makers 18+ send 18+ games`; anyone posts a clip of any game | An 18+ game's clip by someone younger | Nobody posts a clip of a game they're too young for |

### Decisions taken at their recommended default

1. **No player brings creators more than their own payment put into the makers' pool**, over all games in a month: $4.70 at $9.99. What is over stays with the studio. Without it, accounts made to farm would pay for themselves many times. It costs honest creators when a big game has few of them. The owner may set another number.
2. **Fake creator money goes back to the studio it came from.**
3. **A refund or a lost dispute takes back what that player brought**, from the creator's next pay, as Slice 10 does with a fan's part. A creator below zero owes it to later months, never by sending money.
4. **A creator under 18 earns from the first day, and is paid when the provider and a lawyer say how.** One line in `payState()`.
5. **The smallest payout is the makers' $25, and it is one sum**, over making, sharing and posting.
6. **A clip by someone under 18 always gets a person**, whatever an AI says.
7. **95 MB a clip**, streamed to storage, with the original deleted once the sizes are made.
8. **Someone under 18 shows by nickname only**, with no picture, and their page stays for friends.
9. **Channels from 18.**
10. **The feed never plays a stream.** Watch here does, on Twitch only, after a press, at 400 by 300 or more.
11. **A person looks at each new channel once.** The mockup draws no wait there. It says `waiting for a check`, as a clip does.
12. **Ruken knows the game because the creator is playing it on Ruken.** No category, no title, no call from Twitch or Kick, no token kept.
13. **At most one post after every fifth clip**, from a game on the same page, and never one of the first four.
14. **Watched counts times and not people.**
15. **Limits**: 1 being made, 3 waiting, 3 an hour, 5 a day and 100 kept for each person; 100 a day for all of Ruken.
16. **The pulse hides under 5 people**, counts the last 3 minutes, and is up to a minute old. It opens with this slice, off for every game.
17. **One look again for each clip**, for a sent-back or a taken-down one, by someone else. While the owner is alone, they look again themselves, marked `done alone`.
18. **Report counts never hide a clip.** One report that it could harm a child does, until a person has answered, once.
19. **A player counts once for a game, ever**, if they reach 15 minutes within 30 days of the tap, at the final of that month or, if later, of the month their payment reached the pool. If the clip was down or the payment given back just then, a later final can still count them, for 90 days.
20. **Only paying members count**, as for the makers' pool.
21. **Nobody in a studio's split earns from its creator pool**, and a maker earns nothing by clips of their own game.
22. **Extras and the makers' pool are "what your games make".** Fans and fixes aren't.
23. **New shares and a new pool can't be asked at the same time.**
24. **A creator who deletes their account stops at once and is paid first**, by Slice 10's rules and its 80 days.
25. **Clips start on for every game**, and makers are told before `uploads` opens.
26. **Posting needs no membership and no play first.** Any signed-in member of 13 or older may.
27. **Saved and shared streams show the game's clip**, since a still from Twitch may be kept 24 hours at most.
28. **From the terminal you can post, list and delete clips, unlink a channel and read your pay**, and set both switches. Linking opens the browser. The pool and a bank can't be changed there, as Slice 10 has it.
29. **Slice 10a stays after Slice 10 and before 11.** Public launch doesn't wait for its gates.
30. **Proposed words** (Gate 6), not approved, besides the ones marked in the sections above:
    - Privacy, with `uploads`: `Fan clips you post. We keep the clip, your words and how often it was watched, never by whom. A person or a checking tool looks at it before anyone else sees it. We delete where and when it was filmed. When you delete the clip or your account, it is gone. If a clip could harm a child, we keep it as the law asks.` The last sentence waits for the owner's decision, and names no time until there is one.
    - Privacy, with `streams`: `Your Twitch or Kick. If you link one, we keep its name and check if you're live while you play. We show your stream beside the game. Unlink it and we delete it.`
    - Privacy, with `brings`: `Which clip or stream brought you. If you tap Play on one and the game is new to you, we keep which one it was, so its creator can be paid. They see how many people came, never who. If it didn't count, we delete it after 90 days. If it did, we keep it after you delete your account, without your name.`
    - Privacy, with `pool`: `What creators earn. We keep what you earned, from which games, and what we paid you. We keep it after you delete your account, without your name.`
    - Cookies, with `playerHere`: `When you press Watch here, Twitch plays the stream and may keep its own cookies on your device. They are Twitch's, and Twitch can know you watched.`
    - A creator's rows: `Your fan clip is in the feed.`, `We couldn't put your fan clip in the feed.` with the reason, `Your fan clip came down.` with the reason, `Moss Runner turned fan clips off, so yours are hidden.`, `Your fan clips of Moss Runner are back.`
    - A locked clip, to its creator: `This clip can't be shown.` and nothing else.
    - The pool, where the limit acts: `One player can't bring more than their own membership paid in. What's over stays with you.`
