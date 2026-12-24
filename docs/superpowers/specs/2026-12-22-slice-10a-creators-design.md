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
- **The pulse**: `310 playing` beside a game's name, off until its maker turns it on, and never shown under 10.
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
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, new cron or secret. One job path joins the hourly cron line that already runs. The file store is the one in use, and so is the encoder: its Durable Object class gets one more method and one more named object, which needs no new binding and no new migration tag (section 3.3) | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** a Twitch app, a Kick app, their keys and terms, Twitch's or Kick's player in our page, an AI that checks clips, a child-safety matching service, and every real payout. Opening uploads also costs money for encoding and storage (section 3.8) | One owner card for each: "fan clips", "Twitch", "Kick", "creator pay", listed in section 15. The way to build without them is the fakes |
| **Gate 4: production data** | Three create-only migrations reach the live database by the existing deploy. No backfill, no change to an existing table | Covered by the automatic deploy rule and the overnight directive. A rollback file run against tables that hold rows is the owner's |
| **Gate 5: screens no approved mockup draws** | A creator's inbox rows; the one-look check of a new channel; the staff's locked clips; `Not here` when the phone is too narrow for Twitch's player; the line before Twitch's player loads; a creator's held money; the terminal's words | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy, Cookies and Terms lines, the rules for posting, a copyright address, and every word marked "(proposed)". **The legal dates do not move in this slice**: `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED` and `OWNER_READ` stay as Slice 10 leaves them and `tests/features/pages/signed.test.ts` stays green | **Each gate of section 2 stays shut in production until its line is approved.** A gate opens in the same PR as its line, and never without it |
| **Unchanged** | Every existing migration byte-equal; no column, index or trigger on a table an earlier migration made; the private ranker's contract; every field and word an existing `/api/v1` call answers; how a maker's own clips upload and encode; every sum of Slice 10 for a studio with no creator pool | Tested (sections 9 and 10) |

This spec PR changes one file. It does not edit `plan.md`, `owner-rules.md`, `cutover.md` or `rollback.md`.

## Facts read for this spec (2026-12-22 UTC, read only)

**This repository, at `main` `d7124b1`.** Slice 8 is part merged. Slices 9 and 10 are plans, so everything named from them is a name in a spec, not code.

- **Clips today.** `src/features/games/clips.ts` holds `CLIP_MAX_BYTES = 30_000_000`, reads the whole body into the Worker's memory, checks the first bytes for MP4, MOV or WebM, and wants 15 to 60 seconds. `encodeClips()` asks the encoder container for the sizes; `ladders.ts` holds the key shapes (`clips/<public id>/<shape>-<16 hex>`), `LADDERS_PER_RUN = 30` and three tries. The original is kept beside its sizes for good.
- **The encoder** is `cloudflare/encoder/`, a container on a Durable Object, at most three at once. Each clip has an object of its own, and `stream()` answers at once and works later, so **asking for six clips starts six**. It writes the sizes, `poster.jpg` and `facts.json` with the length, width and height it measured itself. Outside production `fake-encoder.ts` answers, and keeps the bytes it was sent as each size, with whatever a phone wrote into them.
- **If the original is missing, `makeLadder()` answers "gone" and empties the folder.** So an original can't be deleted without changing that rule for fan clips.
- **`src/routes/media/[...key]/+server.ts`** answers a clip's sizes as `public, max-age=31536000, immutable`, with no question asked. (Once `POST_LOCK_SINCE` opens, by the AI moderation spec's Units J2a and H17: `public, max-age=3600, stale-while-revalidate=86400`, after one question about a lock.) Pictures go through `pictureAccess()`, which can answer public, private or `404`.
- **The feed.** `createFeedService(deps)` in `src/features/feed/service.ts` takes ranked items and builds a page. The private ranker's contract is not ours to change. `FeedScreen.svelte` draws `FeedOverlay` and `ClipInfo`, and already loads `TasteCard` and `SendCard` only when they are needed. Marks are kept by game (`GameMark`), not by clip.
- **Playing.** `startPlay()` in `src/features/play/sessions.ts` makes a `PlaySession` with its basis. A page that is open says so every 30 seconds in `PlayBeat`, with `attentive` false when the person looked away. The first such message comes 30 seconds after the start. **Nobody plays signed out, free games included.** Nothing records where a player came from, and **five places would lose it**: `src/routes/play/[slug]/+page.server.ts` sends someone to sign in or join with the page's path and not its query; `destination()` in `src/features/feed/share.ts` does the same for a Play pressed while signed out; `GameLink.svelte`, the Play on `/join/done` and on `/join` for a member, builds `/play/<game>` anew; `GrownUpGate.svelte` asks to come back to the path and `?checked=1`; and the fake age check, `fake-age-check.ts` and its route, comes back only to `/g/<game>?checked=1`. The rest of the way carries an address whole: `safeNext()`, the sign-in and sign-up sheets, `/join`'s own pages, the membership's `returnTo`, the route that starts an age check, and what Didit is handed to come back to.
- **An 18+ game is a `404` to someone signed out, and asks for the age check before it asks anyone to join** (`may-play.ts`). So nobody meets sign-in and the age check on one Play, and it takes two people to walk every step.
- **Age.** `ageBand()` calls someone whose age is unknown `under16`. `docs/superpowers/map/profile.md` line 17: for someone under 18, only friends see more than the name, address, counts and Follow. The live Privacy page says the same: "Others see just your name, address, counts and Follow."
- **Staff.** Slice 8 builds the To check queue with one finding, an answer and a look again, and says its queue "is what it will use" for fan clips. `Appeal.subjectKind` and `StaffSwitch.name` are free text, so both take new words with no migration. `ModerationNotice.kind` is a closed list, so creators need a notice table of their own.
- **Child-harm material.** Slice 8 writes: "A child safety report is always a person's and is the owner's today." There is no law desk, no matching service, and no rule for what is kept or who may look. **That is an open owner and legal decision**, and section 3.6 lists what waits for it.
- **Previews are open.** Their addresses are public, and so are the test accounts' sign-ins, in `scripts/seed-preview.ts`.
- **Search engines.** Only pages on other hosts than the public one get `x-robots-tag: noindex`. `/sitemap.xml` and `/help` are made from one list of articles, and the terminal's commands, its help and its MCP tools are files in the npm package, which can't know a gate.
- **Small numbers.** The Studio's Numbers shows `Fewer than 10` for a week under 10 people. The Privacy page says "Only friends can see what you're playing now".
- **There is no Content-Security-Policy on the app.** Only the games gate sends one (`src/features/play/gate.ts`). So a frame from another company needs no policy change today, and if a policy is ever added it must name that company.
- **Cookies.** The live page says: "Ruken has no cookies for ads, and none that follow you to other websites." `src/features/shell/consent.ts` asks about errors and visits only.
- **What `/feed` loads first**, by the test on the branch that sets the new limit (`t3/feed-first-load`, still changing): the limit is 128,000 bytes compressed, the comment beside it says "never raise it", and it counts every script that comes until half a second passes with no more, so one that comes late counts too. **About 1,490 bytes are free**, as this plan's reviewer measured. `FeedScreen.svelte` asks for a second page only once the person has moved on from the first clip and is two from the end, which that test never does. The first page has every live game once, up to 50 clips.

### What the vendors' public pages say

Read on 2026-12-22. No account was made and nothing about Ruken was sent.

**Twitch, showing a stream in our page**

| What | Where |
|---|---|
| Only Twitch's own player, and it "should not be obscured in any way by other page elements". HTTPS, and the page's own address must be named as `parent` | [dev.twitch.tv/docs/embed](https://dev.twitch.tv/docs/embed/) |
| The player must be at least 400 by 300 pixels. Playing by itself needs that size and the player on the screen; "The exception is mobile devices, on which video cannot be played without user interaction" | [dev.twitch.tv/docs/embed/video-and-clips](https://dev.twitch.tv/docs/embed/video-and-clips/) |
| A site must "obtain authorization from the applicable Twitch end users before using their channels' content to market or promote a commercial product or service"; must not "modify, replace, interfere with, limit, block, cover, or obscure" the player; must not "target children under 13"; must keep a clear path to the source | [Twitch Developer Services Agreement](https://legal.twitch.com/en/legal/developer-agreement/), Schedule 1 |
| No player "in exchange for any compensation … from a content provider on a site … the content provider does not own" | the same |
| Copies of Twitch's data kept "for only a twenty-four hour time period without further sharing it with third parties"; deleted when the person takes back their yes (section VI, F) | the same |
| Nobody under 13. From 13 until someone is an adult, only while a parent or guardian supervises and agrees | [Twitch Terms of Service](https://legal.twitch.com/en/legal/terms-of-service/), section 2 |

**Twitch, knowing who is live**

| What | Where |
|---|---|
| `is_mature` on a stream "is deprecated and returns only false" | [Get Streams](https://dev.twitch.tv/docs/api/reference/streams) |
| A channel's `content_classification_labels`, such as `MatureGame`, `Gambling` and `DrugsIntoxication`, for up to 100 channels in one request | [Get Channel Information](https://dev.twitch.tv/docs/api/reference/channels), [the labels](https://dev.twitch.tv/docs/api/reference/ccls) |
| 800 points a minute for one app | [dev.twitch.tv/docs/api/guide](https://dev.twitch.tv/docs/api/guide/) |
| It can call us when a stream starts, ends or changes. That needs an address of ours open to the web; it is free for people who said yes to our app | [manage-subscriptions](https://dev.twitch.tv/docs/eventsub/manage-subscriptions/) |
| An app that keeps someone's sign-in token must check it every hour | [validate-tokens](https://dev.twitch.tv/docs/authentication/validate-tokens/) |

**Kick**

| What | Where |
|---|---|
| Its player is a page, `player.kick.com/<name>`, with `autoplay` and `muted`. No least size is given | [help.kick.com](https://help.kick.com/en/articles/8010826-how-to-embed-your-kick-livestream) |
| The same rules about covering, permission, pay and 24 hours, **and not on a site that "target children under 16"** | [Kick developer terms](https://dev.kick.com/terms-of-service), Schedule 1 |
| Who is live, for "a maximum of 100 user IDs" in one request, with the title, the category, `has_mature_content` and how many watch | [docs.kick.com/apis/livestreams](https://docs.kick.com/apis/livestreams), `GET /public/v1/users/livestreams` |
| Sign-in with proof of the request; signed calls to us when a stream starts, ends or changes. No published limit on how often | [docs.kick.com](https://docs.kick.com) |
| Nobody under 13. Under 18 only "with the supervision of a parent or legal guardian and their consent" | [Kick Terms of Service](https://kick.com/terms-of-service) |

**What both players set was seen, and no page we found says it.** A plain request to `player.twitch.tv` on 2026-12-22 set `unique_id` and `unique_id_durable`, which last about 13 months, and `server_session_id`; one to `player.kick.com` set Cloudflare's `__cf_bm` and `_cfuvid`. All are allowed inside other sites' pages. **Not confirmed:** what either sends when someone takes back their yes; and whether Kick's live check answers the app's own token. Its page lists the app's and a person's side by side, and doesn't say more. Gate 3 finds out both.

**Cloudflare.** One request can carry at most 100 MB on the plan in use, and a Worker has 128 MB of memory ([limits](https://developers.cloudflare.com/workers/platform/limits/)). Storage is $0.015 for a GB each month, and $0.0185 from 2027 ([R2](https://developers.cloudflare.com/r2/pricing/)); sending files out is free. Containers cost $0.00002 a second for a processor and $0.0000025 for a GB of memory ([containers](https://developers.cloudflare.com/containers/pricing/)). A Durable Object's alarm may run for 15 minutes ([limits](https://developers.cloudflare.com/durable-objects/platform/limits/)).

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
- `games` keeps the encoder and the file rules. `play` doesn't change: the play route tells `creators` that someone arrived. The way through sign-in, joining and the age check keeps the post's id, which is one small change each in the play route, `membership`, `games` and `accounts`.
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
| `/staff/to-check/fan-clips`, `…/[post=id]`; `/staff/to-check/channels` | Clips to check; one clip; new channels to look at | C3; H4 |
| `/staff/reports/clip/[post=id]` | One reported clip or stream | E3 |
| `/studio/creator/streams/fake/[page]` | Outside production only: the fake's sign-in, channel and player pages | H1; H3 |

| Command | Body | Unit |
|---|---|---|
| `POST /api/creators/posts` | `{ game, bytes, type, says, mine: true }`; answers the new post's id | D2 |
| `PUT /api/creators/posts/[post=id]/file` | the clip itself | D2 |
| `PUT /api/creators/posts/[post=id]`; `DELETE` | `{ lookAgain: "…" }`, `{ says }` while a draft, or `{ send: true }`; delete | D1 (`lookAgain`, delete), then D2 |
| `PUT /api/creators/posts/[post=id]/mark` | `{ kind: "like" \| "save" \| "repost", on }` | E2 |
| `POST /api/creators/watched` | `{ posts }`, up to 10 ids | E2 |
| `POST /api/creators/posts/[post=id]/report` | `{ reason, note? }` | E3 |
| `POST /api/creators/streams`; `DELETE /api/creators/streams/[place]` | `{ place }`, answers where to go; unlink | H1 |
| `POST /api/creators/on-air` | `{ session, token }`, from the play page | H2 |
| `GET /api/creators/stream/[post=id]` | is it still live, and how many watch | H3 |
| `PUT /api/make/[game]/playing-now`; `PUT /api/make/[game]/fan-clips` | `{ on }` each. Two addresses, so each has one gate and neither has to read its body to know which | G1; F1 |
| `POST /api/money/creators`; `PUT /api/money/creators/[ask=id]` | `{ percent, clips }`; `{ answer: "yes" \| "no" \| "take_back" }` | K1 |
| `POST /api/money/creators/questions` | `{ month, line, says }` | K2 |
| `PUT /api/staff/creators/posts/[post=id]` | `{ pass: true }`, `{ sendBack: reason }`, `{ lock: true }`, `{ takeDown: reason }`, `{ putBack: true }` | C3, E3 |
| `PUT /api/staff/creators/channels/[channel=id]` | `{ pass }` or `{ refuse: reason }` | H4 |

`[place]` is a new matcher for `twitch` and `kick`. `[month=month]` is Slice 10's. Every other uses `src/params/id.ts`.

**One new job path, `/jobs/creators`, on the hourly cron line** (`0 * * * *`). It sweeps drafts, notices, stream titles and players who never counted (section 9.3). Fan clips are encoded by `/jobs/encode-clips`, which runs already. No live status is fetched by a job (section 4.2).

**Consent.** `/studio/creator…` and `/c/[post=id]` show the consent question as every page does. `/studio/creator/streams/back/[place]` is a `machine` route, as GitHub's is. `/studio/money/…` and `/staff/…` are covered already. No new cookie of ours: the sign-in to Twitch or Kick keeps its proof in a row for ten minutes and ties it to the person's session.

## 2. Gates

One file, `src/features/creators/gates.ts`, holds five plain values. In production all are false. Everywhere else all are true, and a test asserts both.

| Gate | What it shuts | What opens it, in the same PR |
|---|---|---|
| `uploads` | Posting, checking, showing, marking, sharing and reporting fan clips, everywhere: the screen, the API and the terminal | Everything in section 3.6, the Privacy line, the rules for posting, and the owner's yes to the cost |
| `streams` | Linking a channel, going on air, and every stream shown | A Twitch app under Ruken's own name, its Privacy line, a lawyer's look at the terms |
| `playerHere` | Twitch's player inside our page. While shut, `Watch here` is `Watch on Twitch` | The Cookies and Privacy lines about Twitch's player, and a look at the real player in each layout |
| `brings` | Keeping which post brought a new player | The Privacy line about it |
| `pool` | The creator pool, creators' statements and `What you earned` | `brings`, its Privacy line, the maker agreement's words about it, and **the owner's one answer to two things** (section 15): who gets the money of members who played nothing, which is Slice 10's first question, and the most one player can bring, which is decision 1. Neither holds without the other |

| Address or command | Open when |
|---|---|
| `/studio/creator`; `/c/…`; `/api/creators/watched`, and `mark` and `report` on a post; `PUT /api/make/[game]/fan-clips`; `/staff/reports/clip/…`; `PUT /api/staff/creators/posts/…` | `uploads` or `streams` is. With one open, a post of the other kind is `404` |
| `/studio/creator/post`, `/studio/creator/clip/…`; `/api/creators/posts` and the rest under it; `/staff/to-check/fan-clips…`; the `fan_clips` switch; `/media/fan/…`; `/api/v1/fan-clips…` | `uploads` |
| `/studio/creator/streams…`; `/api/creators/streams…`, `/api/creators/on-air`, `/api/creators/stream/…`; `/staff/to-check/channels`; `PUT /api/staff/creators/channels/…`; the `live_streams` switch; `/api/v1/streams…` | `streams` |
| `/studio/creator/earned…` and its file; `/studio/money/creators…`; `/api/money/creators…`, its questions among them; `/api/v1/money/creators` | `pool` |
| `/play/<game>` | always, as today. The post's id in it is read, and who came is written, only while `brings` is; its on-air call is made only while `streams` is |
| `PUT /api/make/[game]/playing-now` and the terminal's `set playing-now` | always |
| `/studio/creator/streams/fake/…` | never in production |
| What this slice adds to pages that exist: `/feed`, `/g/…`, `/@…`, `/me`, `/inbox`, `/make/inbox`, `/make/<game>`, `/studio/money`, `/@…/money`, `/staff` with its nav and counts, Held money, Payday and the questions room | the page answers as before and leaves the part out while its gate is shut |
| `/help/…`, `/sitemap.xml`, the terminal's other commands and their MCP twins | nothing of this slice is there until the PR that opens the gate brings it |

- **One table in `gates.ts` holds the rows above by route**, and rule 7 of section 10 walks every route file. One that reaches `creators` or the creator pool and isn't in the table fails.
- **No page links to a `404`.** The same `gate()` that answers an address decides whether anything points at it: the Creator tile, the buttons and rows of the Creator studio, the Creator pool card on Money, the split page's first line, inbox rows, the staff's nav, counts and two switches. `What you earned` links to `How you're paid` only while the payouts port is on, because that page is a `404` otherwise. A test walks every link on every page, with each gate shut in turn, and with the provider `off`.
- **A link ships with the page it opens**, so no unit points at one that hasn't merged.
- **Kick's player has no gate**, because no code loads it. Linking Kick is behind `streams` and a Kick app of its own.
- **Shut means shut on the server.** Every address and command above answers `404` before it reads a body, asks a query or takes a limit, and no job touches a row. The one exception: with one of `uploads` and `streams` open, an address both use reads the post's kind first.
- **Opening order.** `streams` and `uploads` don't need each other. `brings` can open before `pool`, but then it keeps something nothing uses, so it shouldn't. `pool` never opens before `brings`.
- **Outside production, only the repository's own sample clips can be sent**: `tests/support/maker-clip.mp4`, 16 seconds, and the two of 3 seconds in `src/stories/clips/`, known by size and SHA-256 in `samples.ts`. A preview's address and its test sign-ins are public, and its encoder keeps a file as it came, so any other rule would let anyone put anything there. Another file is refused before it is stored: `Only Ruken's sample clips can be sent here.` (proposed, never seen in production). A test works the numbers out again from the files, and reads that they hold no place or time.
- **The pulse has no gate.** It keeps one new thing, a maker's switch, and shows a number that names nobody (section 6).
- **What a gate's own PR brings**, so nothing in public speaks of a shut door:

| The PR that opens | Its value, the approved words and the two dates, and |
|---|---|
| `uploads` | the help answer `How do I post a fan clip?`, which puts it in the sitemap; `ruken fan-clips`, `fan-clips post`, `fan-clips delete`, `set fan-clips`, and their MCP twins |
| `streams` | `ruken streams`, `streams unlink`, `set fan-clips` if it isn't there yet, and their twins |
| `pool` | `ruken money creators` and its twin |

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
  making --> failed: too short, too long, too slow, can't be read, or our fault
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

- **Hidden isn't a state.** A shown clip is hidden while its game has fan clips off, its game is down or off, its creator is on hold or closing their account, the maker and the creator have blocked each other, the game's age is now above the creator's, or a harm report on it hides it until a person answers (for a stream, on any stream of that creator's; section 3.10 says when one stops hiding). It is worked out when asked, so it comes back by itself when the reason goes. The rules for posting in 3.1 therefore hold for what is already up: a block or a new age rating that comes after the clip hides it, as one before it would have refused it.
- **A stream has four states**: `live`, `ended`, `taken_down` and `locked`. It goes from `live` to `ended`; from either to `taken_down` or `locked`; from `taken_down` to `ended` when it is put back, or to `locked`. Taking it down or locking it ends it too, so the channel has no open stream left. One taken down never goes live again: going live anew makes a new post, once its channel is passed again.
- **One function, `canSee(viewer, post)`, answers for every place**, for clips and streams alike: the feed, the game page, a profile, `/c/`, marks, reports, the API and the file itself. It takes the state, what hides it, the viewer's age against the game's, blocks and mutes both ways with the creator and with the maker, and whether the creator is under 18.
- **`locked` has no way out in this slice.** Nobody opens it, no job deletes it, and the creator can't either. It waits for the owner's rule (section 3.6).
- **`failed` says whose fault it was.** `too-short`, `too-long` and `unreadable` come from the encoder's own measurement, and `too-slow` from its 10 minutes (3.3): the creator reads `This clip took too long to get ready. Try another one.` (proposed), and it counts towards their five. Three tries that ended without one are `ours`: the creator reads `We couldn't get this clip ready. Try again.` (proposed), and the first one in a day doesn't count towards their five. Later ones do, so a file that breaks the encoder can't be sent for ever.

### 3.3 The upload

1. **Which game is it?** (`#c-pick`) A search over games that are out. One that doesn't take clips shows and says `Moss Runner isn't taking fan clips` and can't be picked.
2. **Add your clip** (`#c-up`). The browser reads the length and refuses early. `POST /api/creators/posts` makes the draft and counts the limits; then `PUT …/file` sends the file as a stream. Going up, Stop, failed and Try again are as drawn. A stopped upload starts again from nothing.
3. **Say something** (`#c-say`), up to 100 letters, and one tick: `I made this, and I can use everything in it` (proposed). Without the tick it can't be sent.
4. **Sent for a check** (`#c-sent`). No time is promised.

- **At most 95 MB**, checked against the size the browser declares and again as the bytes pass through. The mockup says 1 GB: Cloudflare takes 100 MB at most in one request, and today's 30 MB would refuse most minutes filmed on a phone.
- **The file goes straight to storage**, never whole into memory: `putStream()` to `fan/<post id>/original`, of a type read from its first bytes. A half-sent file is deleted by the sweep.
- **The encoder's own measurement decides the length**, not the browser's. Under 15 or over 60 seconds is `failed`, with half a second of grace at the top.
- **The original is deleted once the sizes are recorded.** It holds where and when it was filmed, which phones write into every video, and it is about half of what a clip would cost to keep. The sizes carry none of that; a test reads the encoder's output for it. What is lost with it, for a clip that turns out to harm a child, is on the owner's card (section 15). `makeLadder()` learns that for `fan/` a missing original with recorded sizes is done, not gone.
- **Fan clips are made one at a time, on a line of their own.** Today every clip has a Durable Object of its own, so six asked for at once would start together and fill all three containers. `ClipEncoder` gets one more method, `line(keys)`, used on one object with a fixed name, `fan-clips`:
  - It keeps the keys in its own storage in the order they came, and drops one it already has. Its alarm takes the first, makes its sizes in its one container, takes it off the list, and sets the next alarm. So two are never made at once, whoever asks, and makers' clips always have the other two containers. A maker's clip that finds none free waits as it does today.
  - A try is written down before the container starts. A clip that fails goes to the end of the list, and after three tries it is given up as `failed`; one of the wrong length, or out of time, after the first. When no container is free, the line looks again after 5 minutes and counts no try.
  - Sending a clip puts it on the line. The hourly `/jobs/encode-clips` puts on whatever still waits, and writes down what is done, as it does for makers.
  - It is the class, the binding and the migration tag that are there now, so `wrangler.jsonc` doesn't change. At about 5 minutes each, the line makes the 100 a day in under 9 hours.
- **What the browser sends is hostile until measured.** The container opens it with no secret and no network but the Worker, as it does for makers.
- **No one clip holds up the line.** Today `server.ts` measures a file and then makes every size whatever its length, with no limit on time: 95 MB can hold hours of one still picture. For a fan clip the line asks for three things more:
  - **The length first.** A file that isn't 15 to 60.5 seconds is refused right after it is measured, before any size is made, as `too-short` or `too-long`.
  - **The length again, on what was made.** A file can say 30 seconds and hold 5 minutes: made with today's `ffmpegArgs()`, one we tried came out at 5 minutes. So each size stops at 61 seconds, the smallest one is measured, and one over 60.5 is refused as `too-long` with nothing kept. The length written down is the one measured there.
  - **10 minutes in all**, from the moment the line asks to the last size. Then the program is stopped, whatever it is doing. This is for a file that is very slow to read, whatever its length. The clip is `failed` as `too-slow` **at once, without the other two tries**, since it would take as long again. If the container itself says nothing, the line stops waiting a minute later; with the start, that stays under the 15 minutes an alarm may run.
  - A hundred clips that each used all 10 minutes would take under 17 hours, so even they fit in a day.
  - **The container is still destroyed after each clip**, however it ended, so nothing of one person's file is there for the next.
  - A maker's clip is asked for as today, with none of the three, so nothing changes for makers.

### 3.4 The check

Nobody but the creator and staff sees a clip before this.

- **Three findings**, as drawn: Music, Right game, OK for kids. Each is `clear`, `not sure` or `not clear`.
- **In production no AI runs**, because the port `ClipJudge` is `off`, so **a person looks at every clip**. The fake answers from words in the clip's text, so previews and tests reach every state.
- **When an AI is on, it passes a clip alone only if all of this holds**: all three findings are clear, a person has passed a clip of this creator's before and none was taken down in the last 90 days, the creator is 18 or older, and it isn't a look again. Everything else is a person's. The owner's card names the first clip, the unsure ones and the looks again; **under-18 creators are added here** (decision 6).
- **The AI only passes or asks.** It never sends a clip back and never locks one.
- **The staff's room** (`#fanclips`) is Slice 8's To check with one more kind. The clip is blurred and silent until pressed. Under it are the game, the words, the findings, whether it's a first clip, and how many of this person's clips were sent back or taken down before, since the same file can be posted again as a new clip. `Put it in the feed`, or `Send it back` with a reason: `Music we can't use`, `It isn't this game`, `It's someone else's video`, `It isn't OK for kids`, `It's too blurry`, and one more, `It shows who you are` (proposed), for a clip by someone under 18 with a face, a name, a school or a voice saying them.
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
| New stream posts, for one channel | 20 a day | going back and forth between two games makes a new post each time |
| Kept, for one person | 100 | about 7 GB, or $0.13 a month |
| New clips a day, for all of Ruken | 100, of which at most 50 from people who never had one passed | about $1.10 of encoding |
| Reports by one person | Slice 8's own limit | |

**Twenty accounts could use up the 100 a day, so half of it is kept.** At most 50 a day come from people who have never had a clip passed. New accounts can fill that half, and with 3 waiting each it takes 17 of them while the checks are behind; no number of them can take the half kept for people whose clips have passed. A draft with no file after an hour gives its place in Ruken's 100 back, so the day can't be used up with nothing. It still counts towards that person's own 3 an hour and 5 a day. One press turns uploads off. What is left: on such a day, new people wait until tomorrow.

A day is Chicago's, as in Slice 10. A deleted clip still counts, so deleting and posting again gives nobody more. The 3 waiting and the 3 an hour hold across midnight.

Each is counted by the server inside the transaction that makes the row, after two advisory locks taken in this order: one for the person, one for the day. So two tabs can't both be the fifth. Over one, the screen says which: `You've posted 5 clips today. Try again tomorrow.` (proposed). Over the shared one: `Lots of clips came in today. Try again tomorrow.` (proposed).

### 3.6 Children, and what must stay shut until the owner decides

**Handling material that harms a child is still an open owner and legal decision.** US law asks a service that knows of such material to report it, and to keep it safe for a set time; who does that at Ruken, and how, is not settled. Until it is, **`uploads` doesn't open**, and that keeps shut:

1. **Posting**: the three steps, their API, and the terminal's `fan-clips post`.
2. **Showing any fan clip anywhere**: the feed, a game's page, a profile, `/c/`, a share, the file's own address.
3. **An AI passing a clip alone.** It must not open even with uploads until the matching service below is chosen, because a clear finding for `OK for kids` is not a check for this.
4. **Deleting or purging a clip that has been locked.** The code refuses today, on purpose: neither keeping for ever nor deleting is ours to choose.
5. **Streams by anyone under 18.** A live stream can't be checked before others see it.

**What the owner's decision has to say**, so the last unit before opening can build it: who is told, and in what time; who at Ruken may look, and whether they must; what is kept, where, and for how long; what the creator is told; whether other clips by that person are locked too; what staff who saw it are offered; **whether the time and place a phone wrote into the original are kept for such a clip**, since today they are deleted once the sizes are made, often before anyone has looked; and which matching service looks at each upload before a person does.

**What is built now, so nothing is lost meanwhile**: the `locked` state; the press for it in the check and on a report; the clip hidden everywhere in that same moment, its file `404` for everyone, staff included (a copy a browser already has can last its five minutes); and one line in the record with the id, who and when, and no picture. The owner sees how many are locked.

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

Estimates, from Cloudflare's prices above and the sizes `ladders.ts` makes; Unit B3 measures a real one. If every clip used all its 10 minutes, encoding would be about $66. In local and previews it is $0, because the encoder is a fake. **Opening `uploads` is new spend**, so it is on the owner's card.

### 3.9 Deleting

- **The creator deletes a clip at once**, with no question and no Undo, as the owner ruled. The row stays with no words and no file, so a report, a mark or a paid line still points at something. The files go right after the row commits; the sweep finishes any that a crash left.
- **A clip under an open report can be deleted too**, and the case closes by itself, except one whose report says it could harm a child. That one is locked instead, and the creator sees it gone. **Closing the account does the same**: the purge first locks every clip and stream with such a report that nobody has answered, and only then deletes (section 8.2). `locked` has no way out here, so a harmless clip that somebody reported wrongly is then kept after its creator deleted it. What happens to those is on the owner's card.
- **Taking a clip down** needs one person with `reports`. It can be put back.

### 3.10 Reports

- **Anyone signed in can report** a clip or a stream, once each, and change what they said until a person has answered it. The reasons are the report card's own, with `It's someone else's` among them. A stream's report also links to the place's own way to report, since only they can end it.
- **They go to Slice 8's reports queue**, as one case for each post (`#report1.clip`): the post, each reason and note with no reporter named, and how many came from accounts made today or from one address, as drawn. Then `Leave it up`, `Take it down` with a reason, or `This could harm a child`. Strikes are Slice 8's.
- **The count never acts.** Nine accounts from one address are a sign about the reporters. The one exception is invariant 5's: a *harm report*, one that says a post could harm a child (a reason of its own, proposed words `It could harm a child`), hides the post until a person has answered, once for each post. Someone can misuse that to hide a clip for a while, or to end a live stream. That is the safer mistake, and it has an end.
- **The guard, the same for clips and streams: once one of a person's harm reports is answered `Leave it up`, none of their others hides anything**, those already waiting among them, until one of theirs is found right, which is the post taken down or locked. So the newest answer to any of a person's harm reports decides, and filing several before the first answer gains nothing after it. `hiddenBy` works this out each time it is asked, for `canSee()` and for the on-air call alike, and nothing is stored, so a post comes back by itself. Those reports still wait for a person, at the top of the queue, and a clip under one is still locked and not deleted (3.9). Someone with many accounts can still hide a creator until each account has had its first answer; the case shows how often this creator's posts were hidden that way before.
- **On a stream, a harm report that hides holds all the creator's streams and not one post**, whether it is about the live one or an old one. While it hides, no new stream post is made for that channel or for their other one, and one that is live is hidden with it. So changing game, stopping and starting again, and the other place don't bring it back. The hold ends when no harm report hides them any more. After `Leave it up`, the next call from the play page shows the stream again; taken down or locked, and their channels wait for a person's look, as below. Their fan clips aren't touched.
- **An AI that hides a clearly bad clip until a person looks**, which the owner's card allows, isn't built. It comes with the real AI, behind the "fan clips" card.
- **A stream can be taken down or locked like a clip**, live or over. It leaves the feed, the game page, the profile, `/c/` and people's saved lists, and its players don't count (section 7.4). That channel goes back to `waiting` for a person's look, and so does their other one, so no new stream of that creator shows until then.
- Reporters read `Thanks` and nothing about the outcome, as for games.

## 4. Streams

### 4.1 Linking a channel

The creator presses Link Twitch, says yes on Twitch's own site, and comes back (`#c-link`). We ask only for who they are. We keep the place, its id for them and their name there; **no token is kept**, so there is nothing to refresh, lose or check each hour.

- **The words before they go** say what they agree to (proposed): `We show your live stream on Ruken, beside the game you're playing, with your name and how many are watching.` That is the permission Twitch's and Kick's terms ask a site to have.
- **Each trip out has a one-use row** with a random state, a proof (PKCE), the person's session and ten minutes to live. Coming back with another person's session, twice, or late fails and links nothing.
- **One channel, one member.** `That Twitch is linked to another member.` One of each place for each member.
- **A person at Ruken looks at a new channel once** before its streams show: its name, its picture there, and whether it is what it says. A live stream can't be checked before others see it, so the channel is (decision 11, Gate 5). A changed name, which each answer about who is live carries, is looked at again. Nobody at Ruken looks at their own. **Unlinking doesn't wipe the slate**: the room says when this person had a channel refused or a stream taken down before, from the record, which outlives the channel's row.
- **Unlink** asks first, as drawn, then ends any stream and deletes the row. While a stream of that channel is locked, or has an unanswered report that it could harm a child, the row is kept out of sight instead, because it is all that says whose stream it was. That channel can't be linked again meanwhile, by anyone.
- **A yes taken back on Twitch's side** must delete what we hold. How we hear of it is part of Gate 3: either their call to us, which needs an open address, or asking about each channel once a day.

### 4.2 How Ruken knows a stream is of a Ruken game

**The creator is playing it, on Ruken, at that moment.** That is the answer to `plan.md` line 692's first question. Twitch and Kick have no category for most Ruken games, a title can say anything, and Ruken already knows who is playing what.

1. The play page of someone with a passed channel calls `POST /api/creators/on-air` once its first "still here" message is answered, about 30 seconds after the start, and then every two minutes, with its session id and that session's token. Nobody else's page makes the call.
2. The server checks the token, that the session is theirs, that its last beat was attentive, and that the game takes streams.
3. It asks the place's port whether that channel is live. At most once a minute for each channel, whatever their tabs do: one update of the channel's `askedAt`, which only one call can win. **A call that loses uses the answer that is stored**: the open stream's start, title and count, so a second game gets its post without another question. With no open stream it changes nothing.
4. **Live**: it makes or refreshes one `LiveStream` post, for this person, this channel, this start time and this game. **Not live**: it ends an open one.
5. **A stream counts as live while it was seen in the last 5 minutes.** So closing the game, closing the laptop or stopping the stream each end it within 5 minutes, and no job has to notice.

- **Changing game** ends the post for the old game and makes one for the new.
- **While a harm report hides their streams, none of this makes a post**, whatever the game or the place (section 3.10). The Creator studio says `Someone at Ruken is looking at your stream first.` (proposed).
- **A stream marked for grown-ups** on Twitch or Kick isn't shown, whatever the game. On Twitch that is any of the channel's `content_classification_labels`, until the owner says which are fine, and never `is_mature`, which always says no. On Kick it is `has_mature_content`.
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
  /** The channel's own page, and the player for a frame on `host`. No frame: the place's player isn't used. */
  pages(name: string, host: string): { channel: URL; frame: URL | null };
}
export type Live = { name: string; startedAt: Date; title: string; watching: number | null; grownUps: "yes" | "no" | "unknown" };
```

**No answer has two meanings.** An id the place leaves out is `gone` or `not-live`, and the adapter must find out which. `gone` ends the stream and puts the channel back to `waiting`; `not-live` ends the stream only; `down` changes nothing. `unknown` for grown-ups is treated as `yes`, so it isn't shown. `ClipJudge` is the same: `not sure` is about the clip, `down` is about the service, and both go to a person.

`streamsOf(root, place)` hands out `off` in production and the fake elsewhere. The fake's sign-in is one page of ours that is `404` in production; a channel's name says what it does: live, ended, for grown-ups, or down. **Its player and its channel page are ours too**, so no preview, test or story ever loads anything of Twitch's or Kick's. What Twitch's real player does in each layout is looked at once, by hand, before `playerHere` opens.

### 4.4 In the feed, and Watch here

- **In the feed** (`#fresh.live`): the game's own clip, the creator's face and name, `LIVE`, `1.2k watching`, Like, Save, Repost and Share, `Play`, and `Watch here`. Nothing from Twitch loads.
- **`Watch here`** opens the viewer (`.live.watch`). Before Twitch's player loads for the first time in a visit it says (proposed): `Twitch plays this, and may keep cookies on your device.` with `Watch here` and `Open on Twitch`. That page isn't loaded, and none of its cookies are set, until they press. **`playerHere` shuts all of this**; then the button is `Watch on Twitch`.
- **The player** is the address the port gives, in a frame. The fake gives our own page. Twitch's adapter, when it comes, gives `https://player.twitch.tv/?channel=<name>&parent=<our host>&muted=true&autoplay=true`, and Kick's gives none. The frame has `allow="autoplay; fullscreen"`. It is never covered and never smaller than 400 by 300. While it is open, toasts, the consent question and the pad's hints sit below it, not over it. It starts without sound where the browser lets it start; elsewhere Twitch shows its own play button.
- **Under 400 wide** there is no player: `Watch on Twitch`, and `Turn your phone sideways to watch here.` (proposed). Turned, it appears.
- **Around it**: Back to the feed, the creator, Follow, the game by its maker, Play, `Open on Twitch`, and `Report this stream`.
- **The viewer asks Ruken every minute** whether it's still live. Ended: `Rosa's stream ended`, `Thanks for watching. Moss Runner is one tap away.`, and Play. Won't load: `This stream won't play`, with Try again.
- **Kick** is the same card with `Watch on Kick`, and no viewer.
- **A saved or shared stream that ended** (`.live.ended`): the game's clip, `Rosa was live on Twitch · ended 2 hours ago`, Play, and `Watch on Twitch`, which leads to their channel.

### 4.5 What we keep of a stream

The title and how many watch are the place's data. They are cleared within an hour of the stream's end, by the hourly sweep, and after 24 hours at most, and never sent to an AI, a maker's numbers or pay. A stream taken down or locked keeps to the same 24 hours, as the terms say; whether the law wants more for one that is locked is on the owner's card. What stays is ours: this person was live, from when to when, in this game, on this place.

### 4.6 Under 18

Twitch and Kick let 13 to 17 stream with a parent. Ruken's rule is that nobody sees a young person's page but their friends, and a live stream is a face and a voice nobody can check first. **So linking waits for 18** until the owner and a lawyer decide (section 15). They read `You can link a stream when you're 18.` (proposed). Watching isn't limited beyond the game's own age, and both players stay links or behind a press.

### 4.7 The switch

`live_streams` on `/staff/set-up` turns every stream off with one press, and `fan_clips` does it for uploads: "Fan clip uploads" stops new ones and leaves what is up. Each comes back on with one press and `Sure?`, as drawn. Each is a `StaffSwitch` row with a new name.

## 5. Where they show

### 5.1 In the feed

- **For you.** The ranker's page comes first and unchanged. **The first page of a visit has no post at all.** On each page after it, after every fifth clip, at most one post goes in, from a game on that same page and not the one beside it. A live stream before a fan clip; each creator once a page; and a post already shown in this visit is dropped by the screen, or a small set of posts would come round on every page.
- **Which one** is picked by the page's own seed, so Back and a second load show the same. The ranker, its cursor and its contract don't change: the post is added after, and its key is `c.<post>~<the clip before it>`, which no other item can have.
- **What that costs**: the first page has every live game once, up to 50 clips, so with 50 games someone meets their first fan clip after 50. It keeps the first load small and lets every game go first. If it turns out to be too late, posts can be asked for at the person's first move instead, which is one more address (decision 13).
- **Followed** also shows posts by people you follow, from the last 30 days, at most 20, newest first.
- **`/c/<post>`** opens the feed with that post first. A post you can't see is `404`, the same page whatever the reason. **Every answer under `/c/` carries `x-robots-tag: noindex`**, whoever the creator is, and none is in the sitemap. Its link preview shows the game and `A fan clip on Ruken` (proposed), and never the creator's name or picture.
- **Marks.** Like, Save and Repost on a post are its own, in `CreatorMark`, and not the game's. Follow follows the creator. Saved, Liked and Reposts on your page list posts beside games. A post that is hidden leaves those lists and comes back with it.
- **More** has the drawn rows: `Report this clip`, `Not interested`, and `Stop showing Rosa's clips` or `streams`, which is the mute that exists.
- **`Watched 2,310 times`** is a count for each day with no names. The posts' module sends one call when a post has played for 3 seconds, and the count buys nothing, so faking it is worth nothing. The mockup says `2,310 people watched it`; people would mean keeping who watched what (decision 14).

**What it costs the first load.** Measured on a copy of the feed's four files, built with the app's own bundler:

| | Script, compressed | Style |
|---|---|---|
| Loaded first, for everyone: the pulse, a hook for posts, `from` on Play, marks by post | +396 bytes | +77 bytes |
| Loaded only when a page holds a post: `CreatorInfo`, the viewer, the calls | 3,070 bytes | 466 bytes |

- **The rule: at most 700 bytes more on the first load** for this whole slice, of the about 1,490 that are free under the 128,000 limit, which never goes up. Unit G1 may use 200 of them and E2 the rest. That leaves about 790 for everything after. If less than 700 is free when G1 starts, the slice's share is what is free less 200, and E2 moves more into the posts' module. `feed-budget.pw.ts` holds the total, and each PR prints the difference.
- **How the posts' module stays out of the first load.** The test counts late scripts too, so waiting isn't enough: nothing may ask for it. The first page has no post, and only the answer to a later page can name one. That page is asked for once the person has moved on and is two clips from the end. The module is then loaded by `import()` in that answer's handler, and the page waits for it. It isn't preloaded, and it isn't in the list `src/lib/ui/ahead.ts` fetches early. If it doesn't come, the page shows without its posts. A test opens `/feed` with posts waiting, plays the first clip, and fails if any script of `creators` was asked for. `/c/` and Followed may start with a post and load it at once; they aren't the page the limit measures.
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

Any maker of a game can press either. The last press wins, and `GameCreators` keeps who pressed last and when.

## 6. Playing now

- **The number**: different people with an attentive beat in the 3 minutes that end 10 seconds before the last five-minute mark on the clock (12:00, 12:05 and so on), in this game. The 10 seconds are for a beat that was on its way at the mark: it can't change an answer already given. Everyone who plays is signed in. Staff, the game's own maker and testers don't count.
- **It is rounded down**: to ten, and from 1,000 to a hundred. So 312 people show as `310 playing`, read as `About 310 people playing now` (proposed).
- **Off until the maker turns it on.** Then it shows beside the game's name in the feed, on a clip, a fan clip or a stream: a small mark and the number.
- **It hides under 10, for everyone.** The mockup hides it when nobody plays. A small number tells on people: a game with one regular would say when that person is playing, and the Privacy page says "Only friends can see what you're playing now". **The maker's own card says `Fewer than 10` there**, in the Studio's own words for it, and the same rounded number above.
- **Watching it can't follow one person.** Beats are only ever added, so the count at a mark is the same whoever asks, from whichever server and however often: there is no fresher number to compare with. It moves at most once in 5 minutes, by whole tens. When it does cross from 9 to 10 and back, it says that somebody came or went among ten people and not who. What is left is in the risks.
- **One query for each page**, over the games on it that have it on, through the indexes that exist: sessions of the last 24 hours for each game, then their newest beat before those 10 seconds. The answer is kept in the Worker's memory until the next mark. Unit G1 times it on a full table; past 20 milliseconds it is asked for after the page instead.
- It counts for nothing: not in the ranker, not in pay, not in the maker's numbers.
- **It stores nothing about people**, so it opens in production when it merges.

## 7. Creator pay

### 7.1 The deal a studio makes (`/studio/money/creators`)

- **How much**: Off, 5%, 10%, 15% or 20% "of what your games make". **Between clips and streams**: 70 and 30, half and half, or 30 and 70. These are the drawn choices, and the database allows no others.
- **It comes off the top, before shares**, so everyone who shares the studio's money gets a little less. So everyone must agree, by Slice 10's rules for a change of shares: everyone in the split now, and everyone in one that is agreed and hasn't started. Asking is the asker's own yes. A maker with no split decides alone. Money (`/studio/money`) opens for everyone an open question names, and the question is its first row. Someone who doesn't share yet sees the question and no amount.
- **It starts on the 1st of the next month**, by the server's clock in Chicago. Turning it off is the same kind of change: `Off from 1 January. Creators keep what they earned until then.` A month that has begun never changes. If a studio agrees twice in one month, the last one counts.
- **One question about money at a time for a studio.** While new shares are being asked, the pool can't be, and the other way round, because each asks people to agree to a sum the other would change. Both take one lock for the studio before they look. **What is agreed and hasn't started shows on the other's question**, so nobody says yes to a sum they can't see: a question about shares says `From 1 January, 10% goes to the creator pool first.` (proposed), and one about the pool names the shares that start then.
- **Everyone can see it.** The split page's drawn first line, `First, 10% goes to the creator pool, for creators whose fan clips and streams bring players. What's left is shared:`, shows when there is a pool. It is a percent, never an amount.
- A studio's games are one deal, not a choice for each game, as drawn. **The money is still shared game by game.**

### 7.2 Who counts as a player brought

The owner's rule is real players who tapped Play and then played 15 minutes. The mockup adds that they were new to that game. In full:

1. **They tapped Play on a post.** The Play button carries the post's id to the play page, `/play/<game>?from=<post>`. The server takes it only if this person can see that post now, and it is of this game. **The id lives through signing in, joining and the age check**: most people a clip brings aren't members yet. The play page puts its whole address in `next`, and the feed's own Play does so when someone is signed out. The Play on `/join/done` and `/join` opens `next` itself when that is a play address. The age check comes back to the address it left, with `checked=1` set in it, not added, so a second try doesn't carry it twice, and the fake one takes `/play/<game>` with those two words as it takes `/g/<game>`, and nothing else. Nothing is written until the game opens for them.
2. **They are signed in as a member, and had never opened that game before**: no session of theirs in it is older than the one just started. A row that was swept away uncounted doesn't make them new again, because sessions are kept. Not the creator, not a maker of the game, not staff.
3. **They played it for 15 minutes on days that count**: the `PlayDay` seconds of Slice 10, on days covered by a payment of theirs. So only paying members count, the same ones whose play moves the makers' pool. Someone on the free beta counts from the first day they paid for, if that is within 30 days of the tap. The 15 minutes have to come within those 30 days too. **A payment that stands given back covers no days**, so someone who took their money back and pays again counts by the new payment, if they play 15 minutes on its days.

- **One player counts once for a game, ever**, for one creator: the post they came from first. The database holds that.
- **Their month is the later of two: the one they reach 15 minutes in, and the one whose pool their payment went into.** They are nearly always the same. The second is later when a payment waited for its fee, or was for longer than a month.
- **They count at that month's final.** If the clip is down or the payment is given back just then, they don't, and can still count at a later final while their row is kept, which is 90 days, once that is put right. But a month in which the studio had no pool, or the creator shared its money, is never made up for: the maker hadn't agreed to pay for those players.
- **Nothing about this can stop or slow a play.** The row is written after the play has started, with no lock of money's. If it fails, the game still opens and the creator misses one player.
- **A link made by hand works like the button**: the page can't tell. It brings the same new, paying player, so it is worth the same.

### 7.3 The sum

One pure function, `shareCreators()`, for one month and all studios:

1. **What a game made** is its lines on the studio's statement: the makers' part of extras after fees and Ruken's 30%, its part of the makers' pool, and lost or reversed disputes on its extras. Not fans, not fixes, which belong to no game, and not what came back from creators, or the same cents would be shared again.
2. **The game's part for creators** is that times the percent, rounded down. A game that made nothing, or less, gives nothing. If the studio's month as a whole, with every other line in it, is smaller than the sum of these, they are cut in proportion to it, each rounded down, and to nothing when it is zero or below; the cents that leaves stay with the studio. So creators are never paid from money the studio doesn't have.
3. **Clips' side** is the drawn percent of that, rounded down; streams' side is the rest. A side that brought nobody gives its part to the other. If neither did, all of it stays with the studio.
4. **Each side is shared equally by the players it counts**, so a creator's part goes by how many they brought.
5. **No payment brings creators more than it put into the makers' pool, ever**: over all games and all months together. At $9.99 that is $4.70. For each payment the function is handed what `PlayerCounted` already holds against it, in every month, and what is left is the most its player can bring now. If their parts add up to more, each is made smaller by the same proportion, and what is over stays with the studio. Section 7.5 says why.
6. **One rounding rule: down, and a cent left over goes only where there is room.** Every player's part is rounded down. Then each creator's parts of one side are added up and rounded down, and the cents left on that side, up to the sum of its parts rounded down, go to the creators with the largest remainders, a tie to the lower creator id. What a creator got beyond their players' own cents goes on to those players, one cent each, the largest remainder first and a tie to the lower player id, **but only to one whose payment still has a whole cent left under step 5**. A cent that finds none stays with the studio. Games go in the order of their ids, clips before streams. `PlayerCounted` keeps each player's cents, so its rows add up to what the creator got, and no payment is ever over its limit, not by one cent.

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

And over two months: someone pays $9.99 on 20 December, plays that game for 15 minutes on 25 December and another on 5 January, each brought by a clip. Both days are covered by the one payment. December gives its creator $4.70. January gives the other nothing, because the payment has nothing left, and that player is counted there at zero.

The mockup's own month comes out as drawn: $64.40, 26 players by clips and 12 by streams, and `rosaplays` with 11 by clips gets $19.07.

### 7.4 In the month's final, and what it posts

`makeFinal()` (Slice 10, section 3.5) gains one step, between sharing the pool and writing statements, inside the same transaction and under the same lock:

1. Read every player whose month (7.2) is this one or an earlier one and who isn't counted yet, with their post, its state, and the payment that covers the day they reached 15 minutes. **Left out for good**: one whose creator shared that studio's money in the player's month; one whose month had no pool at that studio; one who reached 15 minutes after the creator's or the maker's last day. **Left out for now**: a payment given back; a clip or a stream that is taken down, sent back or locked, or that is hidden by a harm report on it until a person answers; a studio with no pool this month.
2. Add up what `PlayerCounted` holds against each payment, over every month. Run `shareCreators()` with what is left of each. Write one `PlayerCounted` row for each player, with its cents. Its key is the game and the player, so a second one can't exist.
3. For each player counted in an earlier final whose payment has turned since, ask `settlePlayer()` (7.5) what lines should have taken from the creator by now, and write the difference as one `CreatorLine`. **A line is written only here, in the entry that posts it**, so none ever waits, and none is dropped because somebody left in between. None is written when the creator or the maker is gone: nobody who has left is charged, and nobody is charged for them.
4. For each studio with a part to give or a line of step 3, one entry, `creators:<month>:<studio>`, of the kind `release`: Dr `studios:<month>`, Cr each creator's `maker:<id>:payable`, with those lines taken off. An amount below zero turns its line round.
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
| **A refund after it** | what that player brought comes off the creator's next statement, one line for each player, and goes back to the studio it came from. If the creator then owes, it comes off later pay; nobody is asked to send money | a `CreatorLine`, written and posted by the next final |
| **Either one, when the creator or the maker is gone** | nothing is taken back: nobody who has left is charged, and nobody is charged for them. *Gone* is a creator whose account has been cleared, or a maker whose last statement is final. A creator who has only asked to leave is charged until then, or their players could all be refunded in those weeks | nothing |
| **A dispute reversed after the maker is gone** | what a line took stays taken: the studio's money stays as posted, the creator doesn't get theirs back, and Ruken bears nothing new. That is at most $4.70 for each player, and it is the creator who is short. If it is the creator who is gone, there is nobody to pay | nothing |
| **They take their money back after they were counted, and pay again later** | not counted again: once for a game is once. Someone who took it back before they were counted can still count by the new payment | nothing |
| **Any of these before, during or after a hold** | the same end whatever came first: see `settlePlayer()` below | |
| **A lost dispute on a membership** | the same as a refund. If it is reversed, the opposite line at the next final, and only when a line took something back before. However often it turns, each final writes one line or none | the same |
| **A lost dispute on an extra** | nothing is taken from creators. That game made less in the open month, so its part for creators is smaller there, never below zero. Reversed: larger | Slice 10's lines |
| **A clip taken down or sent back before final** | its players don't count then. If it is put back within the 90 days their rows are kept, they count at the next final | nothing |
| **A harm report hides the post at final** | its players wait while it does, and count at the next final after it stops, within the same 90 days | nothing |
| **A clip taken down after final** | the pay stays. If the play or the clip was fraud, a person can hold it | nothing, or a hold |
| **A clip locked**; **a stream taken down or locked** | as a clip taken down | the same |
| **The creator deletes the clip, or the maker turns clips off** | players already brought still count: the maker got them. No new ones | nothing |
| **A stream's creator unlinks, or its channel is refused later** | unlinked: as deleted. Refused: its streams are taken down, and count as such | nothing |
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

**One function works out what should stand, so the order can't matter.** `settlePlayer()` reads four facts about one counted player: the cents they were counted at; whether their payment stands given back now; how much of them ended in a hold called fake; and **how much of that fake part did not go back to the creator, wherever it went**, to the studio or to the makers' pool. What lines should have taken from the creator is then:

- **given back**: their cents, less the fake part that didn't go back;
- **not given back**: the fake part, less the same. That is nothing, but where a line had taken the player off, the hold gave that part back, and the card company then turned round: the play was still fake.

The final writes the difference from the lines there are, `player_back` or `player_again`, and nothing when there is none. **A hold that ends as fake gives back only what a line has already taken** (7.6), and writes no line for the creator. Not "or will take": a line that hasn't been written may never come, because the maker can leave first.

| $4.70 counted in December's final on 10 January. No other line is posted before the next final unless it says so | The creator ends with | The studio gets back | The makers' pool |
|---|---|---|---|
| Refund on the 11th, hold on the 12th, fake on the 20th | $0 | $4.70, once | — |
| Hold, refund, fake; or hold, fake, refund | $0 | $4.70, once | — |
| Any of these, and the payment then stands again after all | $0 | $4.70: it was fake | — |
| Refund, hold, let go | $0 | $4.70, by the refund's line | — |
| The studio's month found fake, then the creator's hold, with a refund before or after it | $0 | — | $4.70, once |
| The maker leaves; then refund, hold, fake | $0 | — | $4.70, once |
| Refund, hold, fake; then the maker leaves before the next final | $0 | $4.70, once | — |
| Hold, refund, the line posted, the creator leaves, fake | $0: the line left them owing it, and the held part makes that good | $4.70, once | — |

**What the ends must be, said without that function**, so a test can check one against the other from the list of what happened alone. Take the last final at which both the creator and the maker were still there. If the payment stood given back then, the creator ends without any of that player's cents; if not, without what holds found fake, and nothing more. The makers' pool has each fake part that ended when the maker was gone or the studio's month had been found fake, and that no line had taken before. The studio has back everything else the creator lost.

**Accounts made to farm it.** The danger is new here: with a small number of players brought, one player could be worth a great deal. In the example of 7.3, one friend with a $9.99 account would have brought $200. So:

- **The limit in 7.3, step 5.** An account puts $4.70 in and can bring creators at most $4.70, over every game it opens and every month its payment covers.
- **That alone is not enough while the other hole is open.** The same account can also play its own maker's games, and Slice 10's first open question is how much that earns: today a member who played nothing has their money shared by everyone's hours. The two together, for one $9.99 account in a month with 1,000 members:

| What it plays, 3 hours a day in each | V1's way, as built: one in ten played nothing | One in four | Slice 10's proposed way: the same two |
|---|---|---|---|
| One game of its own | $9.36 + $4.70 = **$14.06** | $18.65 + $4.70 = **$23.35** | $5.22 + $4.70 = **$9.92**; $6.27 + $4.70 = **$10.97** |
| Five | $27.10 + $4.70 = **$31.80** | $71.29 + $4.70 = **$75.99** | the same as one |
| Eight, which fills the day | $39.55 + $4.70 = **$44.25** | $107.75 + $4.70 = **$112.45** | the same as one |

- **So the two are one decision for the owner, and we recommend both halves**: Slice 10's proposed way, and half of what a payment puts in, $2.35, as the most one player can bring. With both, an account loses money while fewer than 38 in 100 members played nothing. With Slice 10's half alone that is 11 in 100, and with $2.35 alone the pull of eight games is still there. The worked month of 7.3 and the mockup's come out the same at $2.35: no player in either brings more than $1.74. **Until the owner answers it stays $4.70, and `pool` stays shut** (section 2).
- **Their pay waits until the player can't take the money back.** A member may take back the payment for the days they are in, once in 12 months (Slice 9). Six accounts that pay on 12 December could be counted on 10 January and refunded on the 11th, and leave a creator $28.20 to walk away with. So Payday's list (Slice 10, section 7.3) takes each counted player off what a creator is owed, **once at most**. For one whose paid days aren't over, it is what still stands of them (not what is held or already taken off), given back or not. For any other, it is what the next final will take off, if their payment stands given back. `settlePlayer()` answers that, so the list and the final can't disagree. So someone owed $34.70, with one player of $4.70 refunded inside their paid days, is paid $30.00 and not $25.30. The $25 is asked after that. Someone who paid after the 10th or so is therefore paid for one payday later, and `What you earned` says so (proposed): `$4.70 of this comes on 15 February, when that player's month is over.`
- **Why the pay waits and not the counting.** Counting a player only at a later final would break two promises: a studio that turned its pool off meanwhile did agree to pay for that player's month, and there would be no month left to pay it from; and the player would be paid by another month's percent. So the sum is made as before, and nothing of Slice 10's month changes.
- **What is left**: a card company can take a payment back long after its days are over, and so can a refund that Ruken's staff allow later. The line still comes off, but a creator who was paid and left doesn't pay it. That is at most $4.70 for each account, it takes six to reach $25, and each needs a card company that sides with it. Slice 10 has the same hole for makers, at the same size.
- **Who counts** already leaves out free accounts, people who know the game, and the creator.
- **`Look at these first`** on Payday gets one more plain query: a creator whose counted players are, for more than half, accounts under 30 days old, or who had three or more players refunded.
- **A person can hold it**, next.

### 7.6 Held money

- **Holding, letting go and calling it fake use Slice 10's rows, rooms and presses**: one person holds, two decide, a fresh code, only what is still owed, and no press or command while `moneyOn(root)` says no. The hold is a `MoneyHold` with one `MoneyHoldPart`, the creator's. A row beside it, `CreatorHold`, says it is about a creator, and `CreatorHoldPlayer` which players. If less than their sum is still owed, each player's part of the hold is smaller in proportion: rounded down, the cents left to the largest remainders, ties to the lower player id. `CreatorHoldPlayer` keeps each part, so they add up to the hold. A player's part is never more than their cents less what an earlier hold found fake, and a player in an open hold can't go into another.
- **It is one creator's pay from one studio in one month**, or from the players they tick there. The room shows how many players, how old their accounts are, and when each came. It is worked out from `PlayerCounted`, which has the cents.
- **Fake goes back to the studio it came from**, in the open month: Dr `held:<hold>`, Cr `studios:<open month>`, with a `CreatorLine` that only the studio's statement shows, in `creators-back`. The creator's money left what they're owed when it was held, so it isn't taken twice. The owner's card says "it goes back to the makers' pool next month"; that was about makers' own pool money. A creator's pay came out of one maker's part, so giving it to all makers would make that maker pay for the fraud (section 15). If the maker is gone, it does go to the pool.
- **A player is never taken back twice, whichever came first.** When a hold ends as fake, each player's held part goes back to the creator, in the same entry, **only as far as lines have already taken it**: what lines took for that player, less what an earlier hold gave back. That is all of it when a final has taken the player off, and nothing when none has, even if the payment stands given back that day. The rest goes on to the studio, or to the pool, and the next final takes only what is still missing, which is usually nothing. So a creator is never paid again for play that was fake, and never pays for it twice. It holds when someone has gone, too: with the maker gone, no line will come, so the part goes to the pool and not to the creator; with the creator gone, a line that was posted left them owing it, so their part makes that good and the studio doesn't get it a second time.
- **A hold on a creator's pay and one on the studio it came from.** While the studio's month is held, the creator's hold for that month can't be ended: the room says to answer the studio's first. If the studio's was fake, the creator's fake part goes to the makers' pool and not to that studio. It has left the creator either way, so no line takes it again. If the studio is found fake only after that part went back to it, the month it went back to is the one to hold.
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
| Two hourly runs, or a send and a run, putting one clip on the line | the line keeps a key once, and one object works through it (section 3.3) |
| A report that a clip could harm a child, and its deletion or its creator's purge | the post's row is locked first by each. A report that is there when the delete looks locks the clip; one that comes after it finds nothing |
| Two tabs asking whether a channel is live | one update of `askedAt`, which one wins |
| Two people linking one channel | a unique key on the place and its id |
| A report that a stream could harm a child, and a new stream post for its creator | the post is made only if no such report hides their streams; one that slips in is hidden all the same, since `canSee()` asks about all their streams each time |
| Two play pages of one person on air | one open stream for each channel, by a partial unique index |
| One player tapping Play on two posts | one row for a game and a player; the first stays |
| A change of shares and a change of the pool | one advisory lock for the studio, taken before either ask's row |
| The last two yeses; a yes and a take-back; midnight between them | the ask's row; the month is read after the lock, from the database's clock |
| Two final presses, or final and a late refund | Slice 10's ledger lock. A refund that gets it first leaves the player out; one after makes a line in the open month |
| Final and a clip taken down | final reads the post's state inside its transaction. A take-down that commits first counts; one after changes nothing that was paid |
| Two finals, and one payment that covers play in both months | the ledger's lock: the second reads what the first counted, so the payment's limit holds over both |
| A refund and a hold, in either order; a hold's end and a final | the ledger's lock, and `settlePlayer()`, which reads what stands and not what happened first |
| The payday list and a refund on a payment's last day | the ledger's lock: the list reads which payments stand given back in the transaction that works out each sum |
| Final and a purge of the creator | the ledger's lock: `closeMoney()` takes it, then asks `mayGo()` again |
| A hold and a payout | Slice 10's: the ledger's lock, and only what is still owed |

**One order of locks.** Slice 10's stays: `User` (the purge only), the ledger, `StaffAsk`, `StaffCodeApp`, `PayRun`, `Payout`. This slice adds two kinds, and neither is ever held with the ledger by anyone but the purge:

- A question's locks: the studio's advisory lock, then the row of `ShareAsk` or `PoolAsk`. The last yes writes a version and takes nothing more.
- A post's locks: the person's advisory lock, the day's, then `CreatorPost`.
- The purge has `User` and the ledger, then takes asks back and clears posts by plain updates in id order, without either advisory lock, **and before it rewrites the account's own row**. Until that rewrite, the rows other people's presses write about this person still go in, so a last yes or a staff answer that holds a row can finish and the purge waits for it, never the other way round.
- **Nothing on the play path, the feed or an upload takes the ledger.** No port is called while any lock is held.

### 8.2 Leaving

- **On asking to delete the account**, every post is hidden in that moment, because `canSee()` reads the account's state. Coming back within the 14 days brings them back.
- **`mayGo()` gets one more reason to wait**: a player this creator brought had reached 15 minutes by the last day, in a month that isn't final. With the gate `pool` shut, or no such row, it asks nothing new and answers as before. **Pay that waits for a player's month to end makes them wait a payday longer**: 62 days at the most, and 93 if a payday is missed, which is past Slice 10's 80. So someone who is leaving is paid all of it on the last payday before their 80th day, whatever still waits, less what the next final would take off for a payment already given back. **If that payday is missed, they are not paid late by some other rule**: the account goes on its 80th day, the money stays owed to it with no name, and `/staff/money/people` lists it, as in Slice 10.
- **`closeMoney()` also** takes back an open `PoolAsk` that names them and deletes the text of their questions.
- **The purge first locks** every clip and stream of theirs with an unanswered report that it could harm a child, before any file or row goes. Their posts have been hidden since they asked, at least 14 days, so no new report can come in between. The case stays open for a person's answer.
- **The purge then** deletes their clips' files and rows' words, marks, reports they made, notices, channels, streams' titles, and rows of players who haven't counted, on both sides. What was counted stays with ids and no name.
- **A locked clip or stream is not deleted**, and its row, its file and the row of its channel outlive the account until the owner's rule says otherwise. The Privacy line must say so (section 15).
- **The files go before the account does**, as today's purge has it, and only after `mayGo()` said yes.

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Three folders, after `20261226090200_slice10_money_out`, in Units A, A2 and A3. Each opens `BEGIN; SET LOCAL lock_timeout = '5s';`, ends `COMMIT;`, and only creates. *Append-only* and *forward-only* are Slice 10's, by the same two SQL functions.

**`20261229090000_slice10a_clips`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `CreatorPost` | `id`, `kind` (`clip`, `stream`), `creatorUserId`, `gameId`, `state` (3.2, and `live`, `ended` for a stream), `why?`, `createdAt`, `sentAt?`, `shownAt?`, `endedAt?`, `lockedAt?` | forward-only on the moves of 3.2, a stream's own among them; CHECK a state fits its kind (a stream is `live`, `ended`, `taken_down` or `locked`); index `(gameId, state, shownAt)`, `(creatorUserId, createdAt)`, `(state, sentAt)`. The database refuses every move out of `locked` |
| `FanClip` | `postId`, `says?`, `failed?` (`too_short`, `too_long`, `too_slow`, `unreadable`, `ours`), `mine`, `type`, `bytes`, `width?`, `height?`, `durationMs?`, `sizes?`, `encodedAt?`, `tries` | primary key `postId`; CHECK `says` to 100 letters; CHECK `bytes` 1 to 95,000,000; CHECK `durationMs` 15,000 to 60,500; CHECK `mine` true once a type is set |
| `CreatorCheck` | `id`, `postId`, `by` (`ai`, `person`), `staffId?`, `findings` JSON, `answer` (`pass`, `ask`, `send_back`, `lock`, `take_down`, `put_back`), `why?`, `doneAlone`, `at` | append-only; index `(postId, at)` |
| `CreatorMark` | `userId`, `postId`, `kind` (`like`, `save`, `repost`), `at` | primary key `(userId, postId, kind)`; index `(postId, kind)`, `(userId, kind, at)` |
| `CreatorReport` | `id`, `userId`, `postId`, `reason` (its own list, `child` among them), `note?`, `madeAt`, `changedAt`, `closedAt?`, `closedAs?` | unique `(userId, postId)`; partial index where open; partial index `(userId, closedAt)` where the reason is `child`, for the guard of 3.10; no change once `closedAt` is set but for a purge |
| `CreatorNotice` | `id`, `userId`, `kind` (`passed`, `sent_back`, `taken_down`, `hidden`, `back`, `channel_passed`, `channel_refused`), `postId?`, `gameId?`, `at` | index `(userId, at)` |
| `GameCreators` | `gameId`, `fanClips`, `pulse`, `byId`, `at` | primary key `gameId`. No row means clips on, pulse off |
| `PostDay` | `postId`, `day`, `watched`, `played` | primary key `(postId, day)`; CHECK both 0 or more. Counts, never who |

**`20261229090100_slice10a_streams_and_plays`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `CreatorChannel` | `id`, `userId`, `place` (`twitch`, `kick`), `placeUserId`, `name`, `check` (`waiting`, `passed`, `refused`), `checkedById?`, `why?`, `linkedAt`, `askedAt?`, `unlinkedAt?` | unique `(place, placeUserId)`; partial unique `(userId, place)` where not unlinked. `unlinkedAt` is set only on a row that must stay (4.1) |
| `ChannelAsk` | `id`, `userId`, `sessionId`, `place`, `stateHash`, `verifier`, `until`, `usedAt?` | unique `stateHash`; index `until` |
| `LiveStream` | `postId`, `channelId?`, `place`, `startedAt`, `seenAt`, `title?`, `watching?`, `endedAt?` | primary key `postId`; partial unique `channelId` where not ended; index `seenAt` where not ended |
| `PlayerBrought` | `gameId`, `playerUserId`, `postId`, `at` | primary key `(gameId, playerUserId)`; index `postId`, `at` |

**`20261229090200_slice10a_creator_money`**

| Table | Columns | Rules in SQL |
|---|---|---|
| `PoolAsk` | `id`, `studioUserId`, `percent`, `clips`, `state` (`open`, `agreed`, `taken_back`), `askedAt`, `endedAt?` | forward-only; partial unique `studioUserId` where `open`; CHECK `percent` in 0, 5, 10, 15, 20 and `clips` in 30, 50, 70 |
| `PoolAnswer` | `askId`, `userId`, `answer?` (`yes`, `no`), `answeredAt?` | primary key `(askId, userId)` |
| `PoolVersion` | `id`, `studioUserId`, `fromPeriod`, `percent`, `clips`, `askId`, `at` | append-only; unique `askId`; the same CHECKs; index `(studioUserId, fromPeriod)` |
| `PlayerCounted` | `gameId`, `playerUserId`, `creatorUserId`, `studioUserId`, `postId`, `kind`, `moneyInId`, `period`, `cents`, `at` | append-only; **primary key `(gameId, playerUserId)`**; CHECK `cents` 0 or more; index `moneyInId`, `(creatorUserId, period)`, `(studioUserId, period)` |
| `CreatorLine` | `id`, `creatorUserId`, `studioUserId`, `gameId`, `playerUserId`, `period`, `kind` (`player_back`, `player_again`, `fake`), `refId` (a `MoneyBack` or a hold), `cents`, `at` | append-only; unique `(kind, refId, gameId, playerUserId)`; points at a `PlayerCounted` row; CHECK `cents > 0`, the kind says which way; index `(gameId, playerUserId)`, `(creatorUserId, period)`, `(studioUserId, period)`. No page or file shows `playerUserId` |
| `CreatorStatement` | `id`, `creatorUserId`, `period`, `document` JSON, `totalsHash`, `at` | append-only; unique `(creatorUserId, period)` |
| `CreatorHold` | `holdId`, `creatorUserId` | append-only; primary key `holdId`, a `MoneyHold` |
| `CreatorHoldPlayer` | `holdId`, `gameId`, `playerUserId`, `cents` | append-only; primary key the first three; CHECK `cents` 0 or more; points at a `PlayerCounted` row; index `(gameId, playerUserId)` |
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
4. Each CHECK, unique key and partial index refuses what it should: 101 letters, a clip of 95,000,001 bytes, a stream in `waiting`, a pool of 12 percent, a second open ask, a second player for a game, a channel linked twice, a second open stream on one channel, one player's line written twice for one refund.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on each append-only table; each move 3.2 doesn't draw refused, for a clip and for a stream, every one out of `locked` among them.
6. The Worker of the last merged Slice 10 commit still runs its own queries: a play, a final month, a share change, a purge.
7. Each rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, the three rollbacks leave the schema equal to step 1; the migrations then run again.
9. A held lock on `User` makes the migration fail within 5 seconds and change nothing.

**After Unit G1 merges, `GameCreators` can hold rows in production.** From then the first rollback refuses there, and undoing it is the owner's word.

### 9.3 What is kept, for how long, and what a purge does

| Rows | While the account lives | When the person is purged |
|---|---|---|
| `CreatorPost`, `FanClip` | a draft not sent: 24 hours. A deleted clip: the row without words | one with an unanswered report that it could harm a child is locked first; a locked one stays, file and all; every other: files deleted, words cleared, a clip's state `deleted`, a stream's `ended` |
| `CreatorCheck`, `Appeal` | kept, as Slice 8 keeps its own | kept with ids; an appeal's words cleared |
| `CreatorMark` | until undone | theirs deleted |
| `CreatorReport` | kept | theirs deleted unless it is open; then its note goes and it stays until the case ends |
| `CreatorNotice` | 90 days | deleted |
| `CreatorChannel`, `ChannelAsk` | until unlinked, or for as long as a stream of it is locked or has such a report; ten minutes | deleted, but for a locked stream's channel |
| `GameCreators` | kept while the game is: two switches, and who pressed last and when | stays, with the id and no name |
| `PostDay` | kept while the post's row is: counts for a day, never who | deleted with their posts, but for a locked one's |
| `LiveStream` | title and count: until it ends, 24 hours at most | the row stays with times only, and no channel unless it is locked |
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
  gates.ts               the five gates of section 2, and the table of routes behind them
  ports.ts               Streams, and ClipJudge: the three findings, or down
  adapters.ts            streamsOf, clipJudgeOf, and off
  fake-streams.ts, fake-clip-judge.ts
  states.ts              the moves of 3.2, canSee, what hides a post: pure
  limits.ts              the numbers of 3.5: pure
  files.ts               keys under fan/, the upload, deleting
  samples.ts             the repository's three sample clips by size and SHA-256: all that is taken outside production
  posts.ts, checks.ts, marks.ts, reports.ts, notices.ts, channels.ts, on-air.ts, brought.ts, pulse.ts, sweep.ts
  feed-posts.ts          which post goes where on a page: pure
  CreatorInfo.svelte, StreamViewer.svelte, FanTile.svelte
  store/                 every file here may use Prisma
    posts.ts, checks.ts, marks.ts, reports.ts, notices.ts, channels.ts, on-air.ts, brought.ts, pulse.ts, settings.ts, leaving.ts
src/features/money/creators.ts                  new: shareCreators, creatorStatementOf: pure
src/features/money/creator-pool.ts              new: asking, answering
src/features/money/store/creators.ts            new: the final step, the reads
src/features/money/store/creator-lines.ts       new: settlePlayer, what waits on the payday list
src/features/money/store/creator-pool.ts        new
src/features/studio/creator/                    new
  CreatorHome, ClipPage, PostSteps, StreamsPage, EarnedPage, EarnedMonth, GameCard (.svelte)
src/features/studio/money/CreatorPool.svelte, PoolAskPage.svelte     new
src/features/staff/creators/                    new
  FanClips, FanClipCase, ClipReport, NewChannels (.svelte)
src/lib/words/creators/, src/lib/words/creatordesk/   new: {en,index,shape}.ts each
cloudflare/encoder/durable-object.ts, src/lib/server/encoder.ts      one more method, line()
cloudflare/encoder/server.ts                    a length and a time limit, when the line asks for them
```

**Every name this slice adds.** The files in the tree, and the test, story and seed files that sections 9 and 13 name; the twenty-one tables of 9.1 and an enum for each list of words there; and the functions `canSee`, `hiddenBy`, `gate`, `startClip`, `takeClipFile`, `sendClip`, `fanClipsToEncode`, `answerClip`, `askLookAgain`, `lockClip`, `markPost`, `reportPost`, `answerReport`, `linkChannel`, `finishLink`, `unlinkChannel`, `answerChannel`, `onAir`, `isLive`, `postsForPage`, `postForAddress`, `postsOfGame`, `postsOfPerson`, `broughtBy`, `playingNow`, `sweepCreators`, `closeCreator`, `streamsOf`, `clipJudgeOf`, `shareCreators`, `creatorStatementOf`, `askPool`, `answerPool`, `poolFor`, `lockQuestions`, `countPlayers`, `settlePlayer`, `payWaits`, `isSample`, `ClipEncoder.line`, `earnedBy` and `holdCreator`.

**Every name that is not on `main` yet.** Slice 8's: `AiPort`'s real use, `Appeal`'s page, `/staff/to-check`, `/staff/set-up`, `switches()`. Slice 9's: `MembershipCharge`. Slice 10's: everything in `src/features/money/`, `MoneyIn`, `MoneyBack`, `MoneyHold`, `/studio/money`, `mayGo`, `closeMoney`. If one lands under another name, the unit that uses it follows the code.

### Layers

`LAYERS` in `tests/architecture.test.ts` gains `src/features/creators` after `src/features/sends` and before `src/features/feed`. `BARRELS` gains it. B1 writes both barrels whole and every file of `src/features/creators/` empty for the unit that fills it, as Slices 9 and 10 do.

| Feature | May import (features) | Imported by |
|---|---|---|
| `creators` | `record`, `accounts`, `people`, `games`, `play`, `actions` | `feed`, `profiles`, `inbox`, `you`, `money`, `studio`, `staff`, routes |
| `money` | as in Slice 10, and `creators` | as in Slice 10 |

The feed's own files import `creators` in two ways only: the server service through the server barrel, and the screen through `import("../creators/creators.browser.ts")` when a page holds a post.

### Words

`src/lib/words/creators/` for people, `src/lib/words/creatordesk/` for staff. `src/lib/words/en.ts` gains two entries, `310 playing` and its spoken form, since the pulse is in the feed's first load. Money lines go in Slice 10's `words/money/`.

### Architecture rules

1. The rule that only repositories reach Prisma names `src/features/creators/store/`. "Classifies every repository" lists it as "Posts through `canSee`; own drafts, marks and channels by person; staff by power".
2. Every function in `store/` that returns a post for someone to see takes a viewer. A function that doesn't is named in a short list with its reason: the encoder, the sweep, the final month, the purge.
3. Both feed walks refuse a static import of `features/creators` from the feed's first load, and refuse `words/creators`, `words/creatordesk` and `features/money` everywhere in it.
4. `player.twitch.tv` and `player.kick.com` appear in no file under `src/` but a real adapter of `Streams`, and this slice has none. The viewer takes its address from the port.
5. The fakes are imported only by `adapters.ts`, behind `root.auth.production`. The production-root test asserts `off` for both places and for `ClipJudge`, and all five gates false.
6. No file outside `adapters.ts`'s real ones, when they come, calls Twitch or Kick. No title or count of theirs is an argument of a `ClipJudge` call.
7. The table in `gates.ts` names every route of section 2 with its gates, and each handler there calls `gate()` before anything but the Origin guard. The rule walks **every** file under `src/routes/`, `/api/v1` and `/staff` among them: one that imports `features/creators`, `money/creators`, `money/creator-pool`, their stores or their words is in the table, or in a short list of pages that exist without them, each with the test that shuts its part. No word of `words/creators` is in `packages/ruken/`, `/help` or the sitemap while its gate is shut.
8. `PlayerCounted` is written once in `src/`, in `money/store/creators.ts`, inside `makeFinal()`, and `CreatorLine` once, in `money/store/creator-lines.ts`, by `settlePlayer()`, but for the `fake` line of a hold's end.
9. No file under `src/features/creators/` imports `features/money` or takes `lockLedger`.
10. A key under `fan/` is answered by `media` only through `canSee()`, and is handed to the encoder only through `line()`.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **Nobody but its creator and staff gets a fan clip, its picture, its words or its existence before it is passed**: not by page, feed, share, mark, search, API, terminal, or the file's own address.
2. **A file follows its post.** Before it is passed: `private, no-store`, to its creator and to staff with `reports`. After: `public, max-age=300`, never `immutable`. Hidden, taken down, locked or deleted: `404` from Ruken at once, and at most five minutes from a cache. No address holds the original.
3. **A locked clip is opened by nobody and deleted by nothing.**
4. A clip is passed only by a person who isn't its creator, by the owner alone and so marked, or by an AI under the four conditions of 3.4.
5. **No report count hides anything by itself**, so a crowd can't take a clip down. One harm report hides a post until a person has looked, once for each post: after a person has answered, later ones only queue. On a stream it hides all that creator's streams, and no new one shows meanwhile. Once one of a person's harm reports is answered `Leave it up`, none of theirs hides anything, those already waiting among them, until one is found right.
6. A person under 18 is never named beyond their nickname, has no picture on a post, and links no channel. No page under `/c/` is for search engines.
7. We hold no Twitch or Kick token, and no more than a title and a count for 24 hours.
8. Nothing of Twitch or Kick loads in a page until the person presses, never while `playerHere` is shut, and never outside production.
9. A creator never learns who watched, liked in private, or was brought. A maker never learns it either. Staff with `money_hold` see account ages and times, and names only behind Slice 8's `WhyGate`.
10. A player is counted once for a game, for ever, by a key in the database. A payment brings creators no more than it put into the makers' pool, to the cent, over all games and all months.
11. Every cent a creator gets left that studio in the same entry, and no studio pays more than its month made.
12. Nobody shares in a pool they had a say in: a creator in the studio's split earns nothing from it.
13. The on-air call proves the session by its token, tells only about the caller, and is limited to one question a minute to the place for each channel, whatever is sent.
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
| `data-pulse` | `hidden`, `shown`; on the maker's card also `few` |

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

1. In production's `root`, every address and command of section 1 but `PUT /api/make/[game]/playing-now` answers `404` with no query, `/jobs/creators` touches no row, and no page, row, switch, help answer, sitemap line or terminal command names one. The Privacy, Cookies and Terms pages are unchanged.
2. A member of 13 can post a clip of any game out that takes clips. Someone signed out, with no age, on hold, blocked by the maker, or too young for the game can't, and reads why.
3. A clip that isn't passed can't be reached by anyone but its creator and staff, by any address there is, its file's among them, whoever asks and whatever they send.
4. 14 seconds, 61 seconds, 95,000,001 bytes, a picture named `.mp4`, a file that lies about its size, a stopped upload and a sixth clip in a day each end plainly, and leave no file behind.
5. The place and time a phone writes into a video are in none of the files kept.
6. Each clip gets one check, by the right kind of judge, and one look again by someone else. Two answers at once: one counts.
7. A clip or stream marked as harming a child is gone from every answer of Ruken's in that moment, and from a browser that already had the file within five minutes. It opens for nobody, and outlives its deletion, its creator's account and every sweep. So does one with such a report that nobody had answered when the account was closed.
8. A maker's switch hides and brings back every clip and stream of a game, at once. So do a hold and a deleted account, with no job.
9. The feed's own order and cursor are the same with and without posts. The first page of a visit has no post and asks for no script of `creators`; a later page holds a creator once; no post comes twice in a visit; and Back shows the same page.
10. A stream shows within two minutes of someone with a passed channel playing a Ruken game live, and is gone within 5 minutes of either ending. No other game, no other person and no stream for grown-ups shows, and none of a creator whose streams a harm report hides (3.10), whatever game they change to.
11. The player loads only after a press, never under 400 by 300, with nothing over it in any layout. Kick's never loads.
12. The pulse shows only where a maker turned it on, from 10 people, equals the number counted by hand 10 seconds before the last five-minute mark and rounded down, and is the same for everyone who asks before the next. Under 10 the maker reads `Fewer than 10`.
13. The month in 7.3 comes out to the cent, from rows, through the job, the final and a payday. So does the month the mockup draws.
14. For 10,000 made-up months, creators' cents plus what stays are what the games made; no payment brings more than it put in, not by one cent, over all games and months; Slice 10's own checks hold.
15. The same player tapping two posts, twice, from two devices, in two months, is counted once.
16. A refund, a dispute and its reversal, before and after final, before and after a hold, after the studio's own month was found fake, and before and after the creator or the maker left, each do what 7.5 and 7.6 say, in any order. No player's cents are taken from a creator twice, none that were found fake stay with one, and no studio gets the same cents back twice. Nothing is paid out for a player who can still take their money back.
17. No creator is paid from a studio whose money they share. No pool starts without every yes, or in a month that has begun. New shares and a new pool can't be asked at once.
18. A creator who is also a maker gets one payout, and $25 is over both.
19. A creator under 18 sees what they earned and that it waits, and read so before they posted.
20. Deleting an account hides the posts at once, pays what is owed first, and then leaves no clip, word, mark, channel or notice. What stays is what 9.3 says.
21. `/feed`'s first load grows by 700 bytes at most, and loads nothing of `creators` on a page without a post.
22. Someone signed out who presses Play on a clip, signs in and joins opens that game with the post's id still there, and counts for its creator. So does an adult who isn't a member yet, presses Play on a clip of an 18+ game, passes the age check and then joins.
23. Outside production no file but the three samples is stored, and nothing of Twitch's or Kick's is asked for by any page.
24. However many fan clips are sent at once, one is made at a time, none for more than 10 minutes, and none of the wrong length at all.
25. Every line in 13's journey list passes in Chromium and WebKit, by keys and by pad where it says so.

## 12. Plan: ordered PR-sized units

```mermaid
flowchart TD
  A[A Database: clips] --> A2[A2 Database: streams and plays]
  A2 --> A3[A3 Database: creator money]
  A3 --> B1[B1 Folder, ports, gates]
  B1 --> W[W Words]
  B1 --> B2[B2 A clip's files]
  B2 --> B3[B3 The encoder's line]
  B1 --> I2[I2 The sums]
  W --> G1[G1 The pulse]
  W --> C1[C1 Posts: server]
  B3 --> C1
  C1 --> J[J Leaving]
  I2 --> J
  J --> C2[C2 The check: server]
  C2 --> C3[C3 The staff's room]
  G1 --> E1[E1 Posts in the feed: server]
  C1 --> E1
  E1 --> D1[D1 Creator studio]
  C2 --> D1
  D1 --> D2[D2 Post a fan clip]
  C3 --> D2
  D2 --> E2[E2 Posts in the feed: screen]
  I1 --> E2
  D2 --> H1[H1 Link a channel]
  H1 --> H4[H4 A look at a new channel]
  H4 --> H2[H2 On air]
  I1 --> H2
  H2 --> L[L Seed: posts]
  J --> I3[I3 The pool: agreeing]
  I3 --> I1[I1 Who brought a player]
  I1 --> I4[I4 The final month]
  I4 --> I6[I6 Taken back, and what waits]
  I6 --> I5[I5 Held creator pay]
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

**Three lanes**, after A, A2, A3 and B1 in a row. Lane 1, clips and streams on the server: B2 → B3 → C1 → J → C2 → C3 → H1 → H4 → H2 → L → E3. Lane 2, what people see: W → G1 → E1 → D1 → D2 → E2 → F1 → F2 → H3. Lane 3, money: I2 → I3 → I1 → I4 → I6 → I5 → L2 → K1 → K2 → K3. Then N1, N2 and M. A lane waits where the graph says so. At most three PRs are open at once.

**Nothing reaches people half built.** `main` deploys by itself, so:

- **Everything but the pulse is behind a gate that is shut in production**, from B1's first line. A unit that merges changes nothing there.
- **The pulse is one unit**, G1: the number, the maker's switch and the mark ship together, and it is off for every game until its maker turns it on.
- **In previews too, the order protects people.** Nobody can send a clip (D2) before someone can check it (C3), hide it, or lock it, and no stream shows (H2) before someone can look at its channel (H4). J ships before any address writes a row it must clean. E3's reports come before a stream can be watched in the page (H3).
- A server unit with no screen exports functions and no address.
- I1 writes who brought a player only while `brings` is open, so in production E2's `from` on Play is read by nobody.
- **A gate opens in a PR of its own after this slice**, with its line on the Privacy page and the owner's date. That PR holds the gate's value, the approved words, the two dates, and the help answer and terminal commands of section 2's last table, and nothing else.

### What each unit builds on in Slices 8, 9 and 10

**Slice 10a starts when Slice 10 has merged**, and stays before Slices 11 and 12, as the owner's order says. That answers `plan.md` line 692's fourth question: it doesn't move, and the public launch doesn't wait for its gates, since it merges with them shut.

| Unit | What it uses |
|---|---|
| **A, A2, A3** | the migrations of 8, 9 and 10 it follows; `slice10-migrations.pg.ts` |
| **C2, C3, H4, E3** | 8: `/staff/to-check`, `Appeal`, the reports queue, `StaffSwitch`, strikes, the record; `done alone` |
| **J** | 10 J: `mayGo`, `closeMoney`; the purge |
| **I2, I4** | 10 B3, C2, C3: `studioTotals`, `statementOf`, `makeFinal`, the seconds that count |
| **I3** | 10 D1, D3: `shares.ts`, `sharesFor`, the split page |
| **I6** | 10 C1, C3, H1: `MoneyBack` rows, the final, the payday list and what each person is owed |
| **I5** | 10 I4: `holds.ts`, `HeldMoney.svelte` |
| **K1, K2** | 10 F1, E2, F2: Money, How you're paid, questions |
| **K3** | 10 I3, I7: Payday, who can be paid |
| **G1, N2** | 10 K2: `packages/ruken/`, `/api/v1/money` |

### The units

Sizes are changed lines, estimated, tests and stories included, against Slice 8's and Slice 10's. **No unit goes over 950**; one that would is split where the last words of its size say.

| Unit | What | Merges after | Size; split if larger | Proof |
|---|---|---|---|---|
| **A** | The first migration, `prisma/schema/creators.prisma`, relation fields, its rollback file, `slice10a-migrations.pg.ts`. No code reads any of it | — | 850; the rehearsal apart | the nine steps of 9.2 on eight tables; every move of 3.2, and none out of `locked` |
| **A2** | The second migration, its schema, rollback and part of the rehearsal | A | 600 | the nine steps with both |
| **A3** | The third, the same | A2 | 850; questions and holds apart | the nine steps with all three; a second player for a game refused |
| **B1** | Both barrels whole and every file empty; `LAYERS`, `BARRELS`, rules 1 to 10; `gates.ts`, and the terminal's parity test reading it, so a press behind a shut gate needs no command until the PR that opens it; `ports.ts`, `adapters.ts`, the fakes; `states.ts`, `limits.ts`; `place.ts` | A3 | 920; the fakes apart | production's gates shut and adapters `off`; `canSee` over every state, age, block, mute, switch and hold; each rule under its mutation; a route that isn't in the table fails, tried with one under `/api/v1`, `/staff` and `/studio/money`; `/play/…` in the table with `brings`, and with it shut a post's id in the address is not read |
| **W** | Both words areas whole, two words in `en.ts` | B1 | 550 | the shape tests; no `creators` words in the feed's first load; no word promises a time |
| **B2** | `files.ts`: keys, the streamed upload, deleting; `samples.ts`; `/media` through `canSee()` | B1 | 750; `/media` apart | 95 MB with little memory; a body longer than it said; a stop at each step; outside production another file, one with a sample's size, and one with its name are each refused with nothing stored; the samples hold no place or time; `404` the moment a post is hidden, for clips in each state |
| **B3** | The encoder's line: `line()` in `cloudflare/encoder/durable-object.ts` and `ClipEncoder`; the length first and again after, and the 10 minutes, in `cloudflare/encoder/server.ts`; `ladders.ts`, `clips.ts`, the fake encoder and the encode job for `fan/` | B2 | 850; the job apart | **an hour of one still picture in a small file is refused with no size made; a file that says 30 seconds and holds 5 minutes is refused with nothing kept, and so is one that holds an hour; a file that is slow to read is stopped at the limit, with nothing of it still running; a clip out of time is given up after one try, and the next one goes on; a container that never answers**; the container destroyed after a clip that was made, refused, stopped or crashed; ten asked for at once are made one after another; the same key twice; a crash in the middle; three failures, and the next goes on; no container free; a missing original with recorded sizes; no place or time in what is kept; a maker's clip byte-equal to before, one over the 10 minutes among them, and made while the line is busy; `wrangler.jsonc` unchanged; **a real clip of 60 seconds through the real container, run locally, for its time and size** |
| **I2** | `money/creators.ts`: `shareCreators`, `creatorStatementOf` | B1 | 800 | the month of 7.3 and the mockup's; 10,000 random months; no players, one side, a tie, a game below zero, a studio below its games, one player in six games; the limit, with some and all of it used in an earlier month; **a payment at its limit in three games never gets 471**; a cent with no room stays with the studio |
| **G1** | The pulse: `pulse.ts`, `PlayingNow.svelte`, the feed's service and overlay, `Playing now` on a game's card in the studio, and `ruken set playing-now` with its MCP twin, because `tests/packages/ruken-parity.test.ts` wants a command for every press a maker has | W | 800; the card apart | `.pg.ts`: 9, 10, 19 and 20 people, two tabs, staff, the maker, looked away; two servers asked at different seconds of one five-minute stretch give one answer, with a beat that was being written at the mark too; 20 ms on a full table; +200 bytes at most; `Fewer than 10` on the maker's card; stories; a journey that writes its own beats, dated well before the last mark, so it never waits for one |
| **C1** | `posts.ts`: drafts, limits, sending, deleting, the maker's switch, `PostDay`, the limits of 3.5 under their locks; notices | B3, W | 900; notices apart | `.pg.ts`: each person of 3.1; five a day from two tabs; the fifty-first clip from someone new, and one from someone passed before; an empty draft after an hour frees one of the 100 and none of the person's five; a file that breaks the encoder twice in a day; each move and each refused one; a delete against the encoder |
| **J** | `store/leaving.ts`; the purge of 9.3; `mayGo` and `closeMoney` extended; `/jobs/creators` and its line in `worker.ts` | C1, I2 | 900; the sweep apart | `.pg.ts`: nothing personal left, in every table 9.3 names, `PostDay` and `GameCreators` among them; a locked clip stays, file and all; **one with an unanswered harm report is locked before anything goes, a stream's channel with it**; a file never goes before the answer; a player still to count makes it wait, and only until that month's final; with the gates shut, today's purge unchanged; a purge against a last yes, with no deadlock |
| **E1** | `feed-posts.ts`, the service's posts, Followed's, `/c/[post=id]` | G1, C1 | 850; `/c/` apart | the ranker's page byte-equal with no posts; no post on a first page; the rules of 5.1 over 1,000 seeds; Back; a post the viewer can't see is `404`; `noindex` and a link preview with no name on every answer under `/c/`; two queries |
| **C2** | `checks.ts`: the four conditions, answers, look again, lock, `ClipJudge`'s use | J | 850; look again apart | `.pg.ts`: a first clip, a second one after the first was sent back, a creator with one taken down, a young creator, an unsure finding, a second look, the judge down; one's own clip; alone; two answers; a lock against a pass |
| **C3** | `/staff/to-check/fan-clips`, one clip, the switch `fan_clips` | C2 | 880; the switch apart | the press manifest; each job against each address; blurred until pressed; the switch both ways; stories against `#fanclips` |
| **D1** | The Creator tile and `/studio/creator`; one clip's page; `/api/creators/posts/[post=id]` with delete and look again | E1, C2 | 860; look again apart | stories of each `data-post` against `#c-home` and `#c-clip`; another's clip is `404`; both empty states |
| **D2** | The three steps, their API, `Post a fan clip` | D1, C3 | 860; the API apart | journey from game to sent; Stop, too big, too long, offline and back; keys only, pad only; a post by API with the gate shut is `404` |
| **E2** | `CreatorInfo.svelte`, the lazy module, marks by post, `from` on Play and in `share.ts` for someone signed out, More's rows, `watched`; saved, liked and reposted posts on your page | D2, I1 | 930; your page apart | stories against `#fresh.fanclip` in four layouts; the budget; `/feed` played with posts waiting asks for no script of `creators`; a post already seen is dropped; a page whose module fails; a mark on a post isn't the game's; journey: signed out, Play on a clip, sign in, join, and the game opens with the post's id |
| **H1** | `channels.ts`, `/studio/creator/streams` and the way back, the fake's sign-in page | D2 | 850; the return apart | a used, late, other person's and forged return; a taken channel; under 18; the place down; an unlink while a stream is locked; stories against `#c-link` |
| **H4** | `/staff/to-check/channels`, passing and refusing a channel, a changed name back to `waiting`, what the record says of this person's channels before | H1 | 450 | one's own channel; two answers; refused, unlinked and linked again shows the refusal; refusing one takes its streams down; stories |
| **H2** | `on-air.ts`, its command, the call from the play page, `live_streams` | H4, I1 | 850; the call from the play page apart | `.pg.ts`: the first call comes after the first beat; two tabs, on and off air, ask the place once a minute; a changed game, looked away, an ended stream, for grown-ups, down; 5 minutes; the twenty-first post of a day; **with a harm report that hides one stream, live or old: another game, a stream begun again, and the other place each make no post, and a report answered `Leave it up` brings it back at the next call, with two more of the same person's still waiting**; the losing call of a minute gives a second game its post without asking the place; a stranger's token; the play page unchanged for everyone else |
| **L** | `scripts/seed-creators.ts`: Unit L's part of 9.4 | H2 | 600 | the seed twice gives equal rows; nothing seeded is live |
| **E3** | `reports.ts`, the report card's two subjects, `/staff/reports/clip/[post=id]` | E2, L | 850; the case apart | a hundred reports hide nothing; one about a child hides at once, once; **one person reports three old streams, one `Leave it up` brings the live stream back at the next call with two still waiting, and a fourth report hides nothing; the same with fan clips; one of theirs found right, and their next hides again; another person's report hides all the while**; an answered report can't be changed; **a creator reported that way changes game and links the other place, and no stream of theirs shows until the answer**, whichever it is; a stream taken down, live and over, and locked, at each address; a case on a deleted clip; stories against `#report1.clip` |
| **F1** | `FanTile.svelte` on the game page; `Fan clips and streams` on the maker's card, with its question and its command | E2 | 750 | on, off and on again; the tile with none, clips and a live stream; stories against `.t-fans`, `#live`, `#fanq` |
| **F2** | The profile's two tabs and `Live now` | F1, H1 | 850; Streams apart | a friend, a stranger and a visitor on a page of someone who is 15; blocked; stories against the creator's page |
| **H3** | Streams in the feed, `StreamViewer.svelte`, `/api/creators/stream`, the fake's player page | F2, E3 | 930; the viewer apart | nothing asked for before the press, and nothing of Twitch's at all; its box measured in each layout and turned; nothing over it; ended, down, too narrow; Kick a link; an axe pass |
| **I3** | `creator-pool.ts`, `store/creator-pool.ts`; one lock for both questions in `store/shares.ts`; an open ask in `closeMoney` | J | 750 | `.pg.ts`: alone, two people, a no, a changed answer, a leaver; the last two yeses; midnight; shares asked meanwhile, both ways |
| **I1** | `brought.ts`; the play route: who came from where, and its whole address in `next`; the same address kept by `/join`'s Play, the age gate and the fake check | I3 | 850; the way through `next` apart | `.pg.ts`: two posts at once; a second visit; a visitor, a free member, staff, the maker, the creator; a hidden post; a made-up id; a failed write and the game still opens; the fake check refuses any address but the two; an age check that failed and is tried again comes back with one `checked=1` and the post's id; a game page's Play and age check as before. Two journeys, each to the end: signed out at `/play/<game>?from=<post>`, sign in, join, Play; and an adult with no membership at an 18+ game's, the age check, join, Play. After each the game is open and the row names the post |
| **I4** | `store/creators.ts` in money, the step in `makeFinal()`, statements | I1 | 900; statements apart | `.pg.ts`: the month of 7.3 from rows; the row that each of I1's two journeys leaves is counted at final; each row of 7.5 about before final; **a payment whose fee came a month late, whose player still counts once**; **one payment used in two months, and in three games: $4.70 in all**; a stream taken down before final; a harm report waiting at final; a clip put back, and a dispute reversed, after the final that left its player out; a player from a month with no pool, who never counts; a stop after each step leaves nothing; two finals; a studio with no pool comes out byte-equal to Slice 10's; the time budget |
| **I6** | `store/creator-lines.ts`: `settlePlayer()` and its lines, inside the final; what the payday list leaves out, each player once, and what `mayGo` waits for | I4 | 750; the list apart | `.pg.ts`: each row of 7.5 about after final; a card dispute that turns four times, between two finals and over four; a stop inside the final leaves no line; a creator gone, a maker gone, and either one leaving between the refund and the next final; a creator who has only asked to leave is still charged; **a dispute reversed after the maker left moves nothing**; **six accounts paid on the 12th, counted on the 10th and refunded on the 11th bring $0**; a refund on a payment's last day before the list; **a player refunded inside their paid days comes off once: $30.00 of $34.70, not $25.30**; someone leaving with a payday missed, whose money stays owed and is listed; a person with no counted player comes out byte-equal to Slice 10's list |
| **I5** | A hold on a creator's pay, in `holds.ts` and Held money; a studio's hold beside a pool | I6 | 850; the studio's side apart | `.pg.ts`: some players ticked, more than is owed, one cent short; **a refund before the hold, during it and after it, before and after the line is posted, then fake, then let go, each also turned round, and each with the studio's month found fake first, the maker leaving and the creator leaving at every point; the ends compared with the rule of 7.5 that doesn't use `settlePlayer()`**; one player in two holds, one after the other and at once; fake to the studio, to the pool when the maker is gone or was found fake; a hold on the studio beside it, each answered first; an Owner with a Money person refused their own |
| **L2** | Unit L2's part of the seed | I5, L | 400 | the ledger adds up; no seeded month is the current one |
| **K1** | `/studio/money/creators`, one ask, the card on Money, the split page's first line, the studio's statement lines | L2 | 920; the ask apart | stories of each `data-pool` against `#cpool`; two people agree, and one no; no amount on the split page; journey |
| **K2** | `/studio/creator/earned`, one month, its file, Ask beside a line; `CreatorQuestion` in the staff's room | K1, H1 | 900; questions apart | stories against `#c-earn` and `#c-stmt`; another's month is `404`; under 18; a cell that starts with `=`; no player named anywhere in the page's data |
| **K3** | Payday's counts of makers and creators, the new `Look at these first`, who can be paid, held creator pay | K2 | 550 | the counts equal the list; someone who is both counts once; stories against `#payrun` |
| **N1** | Creators' rows in the inbox; an asked pool and a month's pay in the Studio inbox | H3, K3 | 650 | each row once; a row for a hidden post; paging unmoved |
| **N2** | `/api/v1/fan-clips…`, `/api/v1/streams…` and `/api/v1/money/creators`, behind their gates. No command: those come with the gates | N1 | 550 | a key sees only its owner's; `post` keeps to every limit; nothing changes the pool or a bank; each address is `404` in production's `root`; the packed files name no fan clip, stream or creator pool; the pack and golden tests |
| **M** | `features.md` whole, `plan.md` ticks, the maps; section 13 in full | N2 | 600 | every journey on a line; every gate still shut; `/help` and the sitemap unchanged; the four legal values untouched |

Thirty-seven units, about 28,800 lines.

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/`, `tests/scripts/rollback/`, `tests/scripts/slice10a-migrations.pg.ts` | A, A2, A3 |
| `tests/architecture.test.ts`; both barrels; `gates.ts` (each unit adds its routes to the table), `ports.ts`, `adapters.ts`, the fakes; `states.ts`, `limits.ts`; `src/params/place.ts` | B1 |
| `src/lib/words/creators/`, `src/lib/words/creatordesk/`, `src/lib/words/en.ts`, `shape.ts` | W; a later unit changes a word only with the review saying so |
| `files.ts`, `samples.ts`; `src/routes/media/` | B2 |
| `cloudflare/encoder/`; `src/lib/server/encoder.ts`, `root.ts` (its encoder only); `src/features/games/clips.ts`, `ladders.ts`, `fake-encoder.ts`; `src/routes/jobs/encode-clips/` | B3 |
| `src/features/money/creators.ts` | I2 |
| `pulse.ts`, `store/pulse.ts`, `src/lib/ui/PlayingNow.svelte` | G1 |
| `store/settings.ts`; `GameCard.svelte`; `src/routes/make/[game]/` | G1, F1 |
| `src/routes/api/make/[game]/playing-now/` | G1 |
| `src/routes/api/make/[game]/fan-clips/` | F1 |
| `src/features/feed/service.ts` | G1, E1, H3 |
| `src/features/feed/FeedOverlay.svelte`, `ClipInfo.svelte`, `FeedScreen.svelte`, `clip-actions.svelte.ts` | G1, E2, H3 |
| `src/features/feed/share.ts`, `src/lib/sign-in-press.ts`; `tests/support/first-load.ts`, which comes with #234 (its check that no script of `creators` came) | E2 |
| `posts.ts`, `store/posts.ts`, `notices.ts`, `store/notices.ts` | C1 |
| `store/leaving.ts`, `sweep.ts`; `src/routes/jobs/creators/`; `cloudflare/worker.ts` (`JOBS` only); `src/features/accounts/` (but `fake-age-check.ts`); `src/routes/jobs/purge-accounts/` | J |
| `src/features/money/store/leaving.ts` | J, I3, I6 |
| `feed-posts.ts`; `src/routes/c/`; `src/routes/api/feed/` | E1 |
| `src/features/shell/consent-routes.ts` | E1, D1 |
| `checks.ts`, `store/checks.ts` | C2 |
| `src/features/staff/creators/FanClips.svelte`, `FanClipCase.svelte`; `src/routes/staff/to-check/fan-clips/`; `src/routes/api/staff/creators/posts/` | C3, E3 (the API) |
| `/staff/set-up` | C3, H2 |
| `src/features/staff/` (its nav, counts and press manifests) | C3, H4, E3, I5, K2, K3 |
| `src/features/studio/StudioHome.svelte`, `ClipPage.svelte` | D1 |
| `CreatorHome.svelte` | D1, D2 (its button), H1 (its streams), K2 (its earnings) |
| `src/routes/api/creators/posts/[post=id]/+server.ts` | D1, D2 |
| `PostSteps.svelte`, `src/routes/studio/creator/post/`, the rest of `src/routes/api/creators/posts/` (but `mark`, `report`) | D2 |
| `CreatorInfo.svelte`, `creators.browser.ts`' content, `marks.ts`, `store/marks.ts`; `src/routes/api/creators/watched/`; `src/features/you/` | E2 |
| `channels.ts`, `store/channels.ts` | H1, H4 |
| `StreamsPage.svelte`, its routes, `src/routes/studio/creator/streams/fake/` | H1, H3 (the player's page) |
| `NewChannels.svelte`, its routes, `src/routes/api/staff/creators/channels/` | H4 |
| `on-air.ts`, `store/on-air.ts`, `src/routes/api/creators/on-air/` | H2 |
| `src/routes/play/[slug]/` | I1, H2 |
| `GameLink.svelte`, `DonePage.svelte` and `JoinPage.svelte` in `src/features/membership/`; `src/routes/join/`; `src/features/games/GrownUpGate.svelte`; `src/features/accounts/fake-age-check.ts`; `src/routes/api/accounts/age-check/fake/` | I1 |
| `scripts/seed-preview.ts`, `scripts/seed-creators.ts`, `tests/scripts/seed.pg.ts` | L, L2 |
| `reports.ts`, `store/reports.ts`, `ClipReport.svelte`, `src/routes/staff/reports/`; `ReportCard` in `src/lib/ui/` | E3 |
| `FanTile.svelte`, `src/routes/g/[slug]/` | F1 |
| `src/features/profiles/`, `src/routes/[handle=at]/` (but `money/`) | F2 |
| `StreamViewer.svelte`, `src/routes/api/creators/stream/` | H3 |
| `src/features/money/creator-pool.ts`, `store/creator-pool.ts`, `store/shares.ts` | I3 |
| `brought.ts`, `store/brought.ts` | I1 |
| `src/features/money/store/creators.ts` | I4, K1, K2 (their reads) |
| `src/features/money/store/months.ts`, `store/statements.ts` | I4, I6 (the lines of a final) |
| `src/features/money/store/creator-lines.ts` | I6, I5 |
| `src/features/money/holds.ts`, `store/holds.ts`, `src/features/staff/money/HeldMoney.svelte`, `HeldPlays.svelte` | I5, K3 |
| `CreatorPool.svelte`, `PoolAskPage.svelte`, `MoneyPage.svelte`, `StatementPage.svelte`, `SplitPage.svelte`, their routes, `src/routes/api/money/creators/` (but `questions/`) | K1 |
| `EarnedPage.svelte`, `EarnedMonth.svelte`, their routes; `src/features/money/questions.ts`, `store/questions.ts`, `MoneyQuestions.svelte`; `src/routes/api/money/creators/questions/` | K2 |
| `src/features/money/store/payday.ts` | I6 (what the list leaves out), K3 (its counts and the one query) |
| `src/features/staff/money/Payday.svelte`, `WhoCanBePaid.svelte` | K3 |
| `src/lib/words/money/`, `src/lib/words/moneydesk/` | K1, K2, K3 |
| `src/features/inbox/`, `src/features/studio/StudioInbox.svelte`, `src/routes/inbox/`, `src/routes/make/inbox/` | N1 |
| `packages/ruken/`, `src/routes/api/v1/`, `tests/packages/` | B1 (the parity test), G1, N2; later the PR that opens a gate |
| `plan.md`, `map/` | M |
| `src/lib/words/help/` and the articles | nobody here; the PR that opens `uploads` |
| `docs/superpowers/features.md` | **the one exception**: each unit with a journey, under its own sub-heading; M reads it whole |
| `src/features/pages/`, `src/lib/words/legal/`, `src/routes/privacy/`, `cookies/`, `terms/`, `wrangler.jsonc`, `.github/`, `package.json`, `src/features/feed/`'s ranker files | nobody |

Files under `src/features/creators/` are named without the folder. Every row but `features.md` and the staff's nav is in merge order by the graph. In the staff's folder C3, H4, E3 and I5, K2, K3 are two lanes that may be open together; each adds its own line to the nav, the counts and the manifest, and the second to merge takes the first's in.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline, then the gate; limits before the transaction; `private, no-store`; no Prisma outside `store/`; layer direction; no word outside a words module; tests that fail for the right reason; nothing outside called while a lock is held.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A, A2, A3 | creates only; no way out of `locked`; one player once for a game; nothing on an older table | — |
| B1 | `canSee` as the only door, for streams too; **a route the table forgot**; every gate false in production's `root`; each rule under its mutation | — |
| W | no word that promises a time, or tells a creator why something was locked | the words a young creator reads |
| B2 | **every road to a file**; memory at 95 MB; what hostile bytes can do; a file that isn't a sample outside production | — |
| B3 | **never two at once, whoever asks**; one bad file can't hold up the line, and a stopped program is really gone; a maker's clip unchanged; the original gone; nothing new in `wrangler.jsonc` | — |
| I2 | who gets the odd cent; the limit over several games and what earlier months used; that nothing is made or lost | — |
| G1 | the same answer for everyone until the next mark; nothing under 10, on the maker's card too; the feed's bytes | the mark beside long names, against `#fresh.playing` |
| C1 | two tabs; a stop between the row and the file | — |
| J | **no file gone before the answer; a clip under a harm report is locked before anything goes; a locked one outlives everything**; no wait without an end; the order of locks | the delete card reads calm |
| E1 | the ranker's page and cursor untouched; no post on a first page; one `404`; `noindex` | — |
| C2 | **no way for a clip to pass without a person or the four conditions**; one's own clip; an old answer | — |
| C3 | who may open it; the press manifest | blurred until pressed; one main action, against `#fanclips` |
| D1 | another's clip; what a deleted one still shows | each state against `#c-home`, `#c-clip`; long words at 360 |
| D2 | the API refuses what the screen refuses | the three steps against `#c-pick`, `#c-up`, `#c-say`; keys and pad |
| E2 | bytes on the first load, late ones too; marks by post; the id kept for someone signed out | the creator leads and the maker is still seen, against `#fresh.fanclip` |
| H1 | a forged or reused return; nothing kept but an id and a name; an unlink that would lose whose stream was locked | `#c-link` in each state |
| H4 | unlinking doesn't wipe a refusal; one's own channel | one main action, against `#fanclips` |
| H2 | another person's session; how often a place is asked; **a reported stream that comes back under another game**; the play page for everyone else | — |
| L, L2 | nothing that expires; a ledger that adds up | — |
| E3 | that counts hide nothing; the harm report, and one person filing several before the first answer; a stream at each address; reporters unnamed | the case against `#report1.clip` |
| F1 | the switch hides at once, everywhere | the tile against `.t-fans`; the question against `#fanq` |
| F2 | **what a stranger sees of someone under 18** | the ring and tabs against the creator's page |
| H3 | nothing of Twitch before the press; the title goes nowhere else | nothing over the player; its box in four layouts and turned; the way back |
| I3 | two questions at once; the month by the database's clock | — |
| I1 | who counts as new; that a play never waits or fails; **the id through sign-in, joining and the age check, in that order and the other**; where the fake check may send someone | — |
| I4 | **counted once, and a payment used once over all months; all or nothing; the studio with no pool byte-equal** | — |
| I6 | **what stands, whatever came first; no line written outside a final; nothing paid that can still be taken back; the list of everyone else byte-equal** | — |
| I5 | **where fake money goes, and that a hold gives back only what a line took**; only what is owed; one person can't end one | — |
| K1 | no amount on the public page; who must agree | `#cpool` in each state; the sum plain to someone who shares |
| K2 | another's month; no player named in the data | `#c-earn` and `#c-stmt`; what under 18 reads |
| K3 | reasons reach staff only | the counts against `#payrun` |
| N1, N2 | a hidden post's row; a key that can't move money or skip the check; that the packed terminal says nothing of a shut gate | the rows beside the rest |
| M | every gate shut; the four legal values not in the diff | — |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `canSee`, the moves, limits, `postsForPage`, `shareCreators`, `creatorStatementOf`, keys, the fakes | pure logic; criteria 9, 13, 14 |
| Made-up months | 10,000 random months from a fixed seed, on top of Slice 10's: pools, sides, players in several games, **payments that cover play in two months**, refunds and disputes that turn | no cent lost or made; the limit |
| Route tests | every new handler: Origin, gate, sign-in, power, shape, size, limit, replay, status, headers; **with production's `root`, `404` and no query on each** | section 1; criterion 1 |
| Every door | one table of posts in every state, viewers of every kind, and every address, command and file that could show one; the answer must equal `canSee` | invariants 1 to 3, 6; criteria 3, 7, 8 |
| Postgres (`.pg.ts`) | posts, checks, marks, reports, channels, on air, brought, the pool, the final step, holds, leaving | invariants 4 to 13 |
| Postgres, two at once | every row of 8.1 | writes under load |
| Money in any order | 1,000 random orders of play, refund, dispute, reversal, take-down, put back, hold, fake, letting go, **a studio's month held and found fake, a maker leaving, a creator leaving**, payday and final, over several months, for makers and creators together; at the end the ledger adds up, each player is counted at most once, each payment brought no more than it put in, and **what each creator, each studio and the pool have is what the rule at the end of 7.5's table says**, worked out from the list of events by code that shares nothing with `settlePlayer()` | criteria 14 to 18 |
| Migration and rollback | `slice10a-migrations.pg.ts` | section 9 |
| Architecture | the ten rules, each with its mutation | section 10 |
| Links | every link on every page, with each gate shut in turn and the provider `off`, leads to a page that answers | section 2 |
| Every gate | the table of section 2 against every route file; `/help`, the sitemap and the packed terminal read for any word of a shut gate | section 2; criterion 1 |
| No outside call | the production-root test; a `fetch` stub that fails on any host but the app's own; a journey that fails on any request to Twitch or Kick at all | Gate 3 |
| The encoder | the line in a Durable Object test, with a container that is slow, never answers, crashes or isn't free; `server.ts` itself with a long still picture, a file that lies about its length, and a limit made short for the test; one real clip of 60 seconds through the container run locally, by hand, noted in B3's PR | 3.3, 3.8; criterion 24 |
| Terminal | the pack, golden and `v1-cli` tests | N2 |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page and state; posting with keys only and pad only; captions are the creator's to burn in, and the page says when a clip has no sound | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts` with posts waiting, late scripts counted, and the posts' module by itself | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Creators (slice 10a)`:

- the pulse: `tests/journeys/creators/pulse.pw.ts` › `a maker turns Playing now on and the feed shows how many`, `with fewer than 10 the feed shows nothing and the maker reads Fewer than 10`
- posting: `tests/journeys/creators/post.pw.ts` › `a member posts a fan clip and it waits for a check`, `a game that isn't taking clips says so`, `a clip that is too long is refused`
- the check: `tests/journeys/staff/fan-clips.pw.ts` › `a Checker passes a fan clip and it shows in the feed`, `one sent back is looked at again by someone else`
- the feed: `tests/journeys/creators/feed.pw.ts` › `a fan clip leads with its creator and Play opens the game`, `a shared clip opens first`, `a hidden clip is nothing here`
- the way in: `tests/journeys/creators/brought.pw.ts` › `someone signed out opens a game from a clip, signs in, joins and plays, and the clip counts` (I1), `an adult opens an 18+ game from a clip, passes the age check, joins and plays, and the clip counts` (I1), `Play in the feed, signed out, keeps the clip through sign-in` (E2)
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
| Accounts made to bring players | the limit for each payment, new players only, paid players only, pay that waits until the money can't be taken back, the take-back, the query, holds (7.5) | $4.70 for each account whose card company takes the money back after payday. And as built, one $9.99 account can bring its people $14.06 or more, which is why `pool` waits for the owner's one answer to both halves (section 15) |
| The limit makes a big game with few creators pay less than its percent | it is the owner's to change: one number in `shareCreators()` | the maker keeps the rest, and the page says so |
| The final month takes longer | one step with a time budget, and it does nothing for a studio with no pool | past the budget, Slice 10's own way out: split by studio |
| Two features fight for the feed's last bytes | a limit for the slice, a number in each PR | about 790 bytes for everything after this |
| The pulse tells on one person | nothing under 10, whole tens, one answer for everyone at each five-minute mark | someone who keeps nine accounts of their own playing a game with one other player could see when that one comes. It takes nine open pages, for a maker who turned the pulse on, and says nothing of who |
| A day's 100 clips are used up by a crowd | half kept for people with a clip passed, 3 waiting for each person, the switch | new people wait a day |
| Fan clips wait long for the encoder | one at a time still makes 100 a day in under 9 hours, and in under 17 if each took all its 10 minutes; the line shows in the job's count | a creator's clip may be hours in `making`. No time is promised |
| The pulse is slow on a busy game | one answer for five minutes, a timed test, and a later request past 20 ms | up to five minutes old |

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
| `set fan-clips`, `set playing-now`, `fan-clips…`, `streams…` in the terminal (669, 670) | G1 has `set playing-now`; N2 has every address. The other commands come with the PR that opens their gate, because the npm package can't know a gate |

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
| Worth a look early, though no unit waits for it: **one decision in two halves**, Slice 10's first question and **decision 1**: share the money of members who played nothing as Slice 10 proposes, **and** let one player bring at most $2.35. We recommend both. Then **decision 31** (a creator's pay waits until the player can't take the money back); **decision 9** (streams from 18); and **decision 2** (a creator pool's fake money). They depart from or add to the owner's lines | The defaults are built: V1's way, and $4.70. Each is one rule in one function. `pool` doesn't open without the first |

### Before it opens to people

One owner card for each gate. Until all of its card is answered, the gate stays shut and people see nothing of it.

**Card "fan clips" (`uploads`)**

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Material that harms a child** | Everything section 3.6 asks: who reports it and to whom, how fast, who may look, what is kept and for how long, what the creator is told, what staff are offered, and which matching service looks at every upload. **Also**: whether the time and place in the original are kept for such a clip, since they are deleted today before anyone has looked; and whether a locked stream's title is kept past the 24 hours Twitch and Kick allow; and when a clip locked by its deletion, and then found harmless, may go. One unit builds the answer | **MONEY, SIGN-IN**, and a lawyer |
| **Under 18** | Whether 13 to 17 may post in public at all, with what a clip may show of them, and whether a parent must agree. The rule today is "any member". **The live Privacy page says of someone under 18 "Others see just your name, address, counts and Follow", which stops being true with their first clip, so that line changes in the same PR** (words in decision 30) | lawyer |
| **Copyright** | The address people write to, and a person registered with the US Copyright Office to receive it | **MONEY** (a small fee), **SIGN-IN**, and a lawyer |
| **Cost** | About $33 a month of encoding at 100 clips a day, and $66 if each used all the time it may, and about $4 a month more for each month of clips kept | **MONEY** |
| **Who checks** | About two hours a day at the full 100, until an AI that checks clips is chosen | the owner's time |
| **An AI that checks clips** | Which one, its price, and that a member's clip may be sent to it. Without it everything works, by hand | **MONEY, SIGN-IN** |
| **Words** | The Privacy line about fan clips, the changed line about under 18, the rules for posting, the maker agreement's line about clips of a game, and the dates | the owner |

**Cards "Twitch" and "Kick" (`streams`, then `playerHere`)**

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **An app at each** | An account under Ruken's own name with two-step sign-in, an app, its key and its return address in Cloudflare | **SIGN-IN** |
| **Their terms** | Whether showing a member's stream beside a game Ruken earns from needs more than the member's yes; whether paying creators by players brought fits "no compensation"; the right to audit | lawyer |
| **Kick and under 16** | Kick's terms don't allow its player on a site for children under 16, and Ruken takes members from 13. Built: links only. Whether even linking is fine is the lawyer's | lawyer |
| **How we hear that someone took back their yes** | An address Twitch and Kick may call, or asking about each channel once a day. One unit, with the real adapters | the owner's yes to an open address |
| **Whether Kick's live check takes the app's own token** | Tried once with the real app, before anyone links a Kick channel. If it wants a person's token, Ruken would have to keep one for each creator, which 4.1 says it doesn't. Then Kick waits, and Twitch goes on without it | a look, once the Kick app is there |
| **How each marks a stream for grown-ups** | Kick has `has_mature_content`. Twitch has labels for a channel, `MatureGame` and `ProfanityVulgarity` among them. Built: any label hides the stream. Which are fine to show, and both checked against real answers before the first stream shows | the owner |
| **Twitch's player in our page** | A look at the real player in each layout, since nothing before this loads it: its size, and nothing over it. It sets cookies of its own, two of which last about 13 months. The Cookies page says Ruken has none "that follow you to other websites", so the page needs a new line, and maybe the consent question a third row | the owner |
| **Under 18** | Whether 16 or 17 may link a channel, with a parent | lawyer |
| **Words** | The Privacy line about channels, and the dates | the owner |

**With `brings` and `pool`**

| Item | What the owner must decide |
|---|---|
| **Keeping who came from which post** | It is new, it is about people, and the yes of 2026-12-22 for `Who brought you` doesn't cover it. Its line is below |
| **One yes to two halves: who gets the money of members who played nothing (Slice 10's first question), and the most one player can bring (decision 1)** | **We recommend both: Slice 10's proposed way, and $2.35.** Then one $9.99 account brings its people $7.57 where one in ten played nothing and $8.62 where one in four did, however many games it plays, and it loses money while fewer than 38 in 100 did. As built, V1's way and $4.70, it brings $14.06 with one game and $44.25 with eight where one in ten played nothing. With only the first half it is $9.92 there, and it loses money while fewer than 11 in 100 played nothing. What $2.35 costs: a creator who brings few players to a big game can get half as much for each. **Until this is answered it stays $4.70, and `pool` stays shut** |
| **The maker agreement** | That a studio may give part of its money to creators, that everyone in its split must agree, and what creators are promised |
| **An agreement for creators** | What they agree to when they post and when they earn. None exists |

### Before real money

All of Slice 10's "real payouts" card, and:

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Creators under 18** | Whether Coinflow pays someone under 18, alone or with a parent, and from what age; what the law asks of us. The owner's rule says yes | Coinflow, and a lawyer |
| **Creators' tax forms** | The same company and forms as makers. Whether creators in other countries can be paid | **MONEY**, and a tax adviser |
| **The first months' numbers** | How many members played nothing, and how often a player reached the limit, against the 38 in 100 the owner's one answer counts on. `pool` can't be open without that answer | the owner |
| **Fake creator money** (decision 2) | Back to the studio it came from, or to all makers as the owner's line about makers says | the owner |
| **Taking back from a creator after a refund** (decision 3) | Keep it as Bring a fan does, or let the maker bear it | the owner |
| **A banned creator's money** | Slice 10's open question about makers, for creators too | lawyer |
| **A first month together** | One studio with a pool, one creator, one small amount, with the owner | **MONEY** |

### Where two rules or pictures disagree

| This | And this | Taken |
|---|---|---|
| "a game's creator pool is shared among its creators by the real players each brings" (2026-12-12 03:59) | One friend's $9.99 account could take a whole month's pool of a game with few creators | Shared as the rule says, but no payment brings more than it put in, over all months; the rest stays with the maker (decision 1) |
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
| "When nobody is playing, the mark hides" | A small number tells on a person. The Privacy page says "Only friends can see what you're playing now", and the Studio hides counts under 10 | Hidden under 10, `Fewer than 10` on the maker's card (decision 16) |
| `312 playing` | An exact number that moves by one can be watched | Whole tens, once in five minutes: `310 playing` (decision 16) |
| Privacy, for under 18: "Others see just your name, address, counts and Follow" | "Any member can post", and a clip carries its creator's nickname | The line changes in the PR that opens `uploads`. Until then no clip of theirs shows |
| `#live` draws one switch, "Fan clips and streams" | "a maker can turn fan clips off", "a maker decides" about each | One switch, as drawn. The table can hold two later |
| `#c-home` for a creator who is live: "We only see that you're live and what you're playing" | We also read the title and how many watch | The words say so (section 4.1) |
| `Only makers 18+ send 18+ games`; anyone posts a clip of any game | An 18+ game's clip by someone younger | Nobody posts a clip of a game they're too young for |

### Decisions taken at their recommended default

1. **No payment brings creators more than it put into the makers' pool**, over all games and all months: $4.70 at $9.99. What is over stays with the studio. Without it, accounts made to farm would pay for themselves many times. It costs honest creators when a big game has few of them, and a second creator who brings the same player gets what the first left. It isn't enough by itself while a member who played nothing has their money shared by hours: one $9.99 account can bring its people $14.06 to $112.45 (section 7.5). **So it goes to the owner as one decision with Slice 10's first question, and we recommend both: that question's proposed way, and $2.35 here**, half of what a payment puts in, one number in `shareCreators()`. Until the answer it is $4.70 and `pool` is shut.
2. **Fake creator money goes back to the studio it came from.**
3. **A refund or a lost dispute takes back what that player brought**, from the creator's next pay, as Slice 10 does with a fan's part. A creator who has only asked to leave is still charged, until their account is cleared; a maker isn't, in Slice 10. A dispute reversed after the maker has gone gives the creator nothing back, so that nobody has to pay it. A creator below zero owes it to later months, never by sending money.
4. **A creator under 18 earns from the first day, and is paid when the provider and a lawyer say how.** One line in `payState()`.
5. **The smallest payout is the makers' $25, and it is one sum**, over making, sharing and posting.
6. **A clip by someone under 18 always gets a person**, whatever an AI says.
7. **95 MB a clip**, streamed to storage, with the original deleted once the sizes are made.
8. **Someone under 18 shows by nickname only**, with no picture, and their page stays for friends.
9. **Channels from 18.**
10. **The feed never plays a stream.** Watch here does, on Twitch only, after a press, at 400 by 300 or more.
11. **A person looks at each new channel once.** The mockup draws no wait there. It says `waiting for a check`, as a clip does.
12. **Ruken knows the game because the creator is playing it on Ruken.** No category, no title, no call from Twitch or Kick, no token kept.
13. **No post on the first page of a visit; after that, at most one after every fifth clip**, from a game on the same page, and none twice in a visit. The first page has every live game once, up to 50, so posts come late for someone who sees few clips. It is what keeps the first load inside its limit.
14. **Watched counts times and not people.**
15. **Limits**: 1 being made, 3 waiting, 3 an hour, 5 a day and 100 kept for each person; 100 a day for all of Ruken, half of it kept for people who have had a clip passed. They are made one at a time.
16. **The pulse hides under 10 people**, for everyone, and the maker's card says `Fewer than 10`. It counts the 3 minutes that end 10 seconds before each five-minute mark, rounds down to ten, and is the same for whoever asks until the next mark. It opens with this slice, off for every game.
17. **One look again for each clip**, for a sent-back or a taken-down one, by someone else. While the owner is alone, they look again themselves, marked `done alone`.
18. **Report counts never hide a clip.** One harm report does, until a person has answered, once for each post. On a stream it holds all that creator's streams. Once one of a person's harm reports is answered `Leave it up`, none of theirs hides anything, those already waiting among them, until one is found right.
19. **A player counts once for a game, ever**, if they reach 15 minutes within 30 days of the tap, at the final of that month or, if later, of the month their payment reached the pool. If the clip was down or the payment given back just then, a later final can still count them, for 90 days.
20. **Only paying members count**, as for the makers' pool.
21. **Nobody in a studio's split earns from its creator pool**, and a maker earns nothing by clips of their own game.
22. **Extras and the makers' pool are "what your games make".** Fans and fixes aren't.
23. **New shares and a new pool can't be asked at the same time.**
24. **A creator who deletes their account stops at once and is paid first**, by Slice 10's rules and its 80 days.
25. **Clips start on for every game**, and makers are told before `uploads` opens.
26. **Posting needs no membership and no play first.** Any signed-in member of 13 or older may.
27. **Saved and shared streams show the game's clip**, since a still from Twitch may be kept 24 hours at most.
28. **From the terminal you can post, list and delete clips, unlink a channel and read your pay**, and set both switches. Only `set playing-now` ships in this slice; each other command ships with the gate it needs. Linking opens the browser. The pool and a bank can't be changed there, as Slice 10 has it.
29. **Slice 10a stays after Slice 10 and before 11.** Public launch doesn't wait for its gates.
30. **Proposed words** (Gate 6), not approved, besides the ones marked in the sections above:
    - Privacy, with `uploads`: `Fan clips you post. We keep the clip, your words and how often it was watched, never by whom. A person or a checking tool looks at it before anyone else sees it. We delete where and when it was filmed. When you delete the clip or your account, it is gone. If a clip could harm a child, we keep it as the law asks.` The last sentence waits for the owner's decision, and names no time until there is one.
    - Privacy, with `uploads`, in place of the line about under 18: `If you're under 18, your page is for friends only. Others see just your name, address, counts and Follow, and any fan clip you post, with your nickname on it.` The rest of that line stays.
    - Privacy, with `streams`: `Your Twitch or Kick. If you link one, we keep its name and check if you're live while you play. We show your stream beside the game. Unlink it and we delete it.`
    - Privacy, with `brings`: `Which clip or stream brought you. If you tap Play on one and the game is new to you, we keep which one it was, so its creator can be paid. They see how many people came, never who. If it didn't count, we delete it after 90 days. If it did, we keep it after you delete your account, without your name.`
    - Privacy, with `pool`: `What creators earn. We keep what you earned, from which games, and what we paid you. We keep it after you delete your account, without your name.`
    - Cookies, with `playerHere`: `When you press Watch here, Twitch plays the stream and may keep its own cookies on your device. They are Twitch's, and Twitch can know you watched.`
    - A creator's rows: `Your fan clip is in the feed.`, `We couldn't put your fan clip in the feed.` with the reason, `Your fan clip came down.` with the reason, `Moss Runner turned fan clips off, so yours are hidden.`, `Your fan clips of Moss Runner are back.`
    - A locked clip, to its creator: `This clip can't be shown.` and nothing else.
    - The pool, where the limit acts: `One player can't bring more than their own membership paid in. What's over stays with you.`
31. **A creator's pay waits until the player can't take the money back**, so for a player who paid after about the 10th it comes one payday later. The sum is made at the month's final as before. Someone leaving is paid all of it by their 80th day.
32. **Outside production only the repository's sample clips can be sent**, because a preview's address and test sign-ins are public.
33. **Nothing under `/c/` is for search engines**, whoever posted it.
34. **A clip or stream under a harm report that nobody answered is locked, not deleted**, when its creator deletes it, unlinks, or closes their account.
