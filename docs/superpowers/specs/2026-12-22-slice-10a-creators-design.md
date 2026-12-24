# Slice 10a: Creators — design and plan

Roadmap "Slice 10a: Creators" in `docs/superpowers/plan.md` (lines 205–217; queue row line 263, lane 3, waits on "slice 10 merged; Creators mockups approved"): fan clips from any member, live streams from Twitch and Kick, a creator's page and studio, creator pay out of the maker's part, and the "playing now" pulse.

**Gone through again on 2026-12-24, against code and not plans.** Money, the store and the staff rooms are read at `t3/slice10-joined-two` `30361ce1`. The AI looks and the child-safety lock are read at `t3/ai-looks-h19` `cffaf563`, which joined-two doesn't have yet. "h19" below means that branch. What changed since the first writing, and why:

| It said | It says now | Why |
|---|---|---|
| A port of its own, `ClipJudge`, and a person who looks at every clip | **Our AI looks**, by one more kind in `src/features/looks/`. A person's look is one small unit that waits for the owner | The looks are built, and approval steps on everyday things are out |
| A new creator's first clip, and every new channel, wait for a person | Neither does | The same |
| Harm to a child waits for "an owner and legal decision" | The lock that is there: locked, kept, the owner alone opens and reports it | The owner decided on 2026-12-22 and 23 |
| One clip made at a time | Still one, on a line of its own, and it waits while a maker's clip does | A second line would have left makers one container of three |
| Creator pay on names from a plan | On Slice 10's own functions, named in section 7.9 | They exist |
| 37 units, four of them in a row before anything else | 40 units in three lanes that start side by side | Three people can write at once |

**Reviewed as a whole on the same day, and brought in line with that review.** A clip that was locked by mistake comes back whole; one payment has a limit for each creator too; a creator's hold never touches the studio's; fan clips reach the first page of the feed; and no screen for clips waits for money or streams. Sections 3.2, 3.3, 3.6, 5.1, 7.3, 7.6, 7.9, 9.2 and 12 say how.

The slice has five parts. **Fan clips**: a member uploads a clip, our AI looks at it, and then others see it. **Streams**: a creator links Twitch or Kick, and Ruken shows that they are live while they play a Ruken game. **Where they show**: the feed, the game page, a profile, and one address for each. **Creator pay**: a maker may give part of what their games make to the creators who bring new players, on Slice 10's ledger and payouts. **The pulse**: how many people are playing a game now, when its maker wants it shown.

**Nothing opens in production when this merges.** The pulse has a gate of its own, `PULSE_SINCE`, and opens first, once the owner has seen its picture and its words, in the feed and on the maker's card. Fan clips, streams, the record of who brought a player, and creator pay each sit behind a gate that is shut there. The addresses answer `404`, no button leads to them, and no row is written. Each gate opens by the owner's word, in a small PR of its own (section 2). Fan clips have the longest list, because children may be in them.

**No money moves anywhere in this slice.** It adds no way to pay anyone. Creator pay is lines on Slice 10's ledger, paid by Slice 10's payday, whose provider is `off` in production and a fake elsewhere.

Picture of record: `docs/mockups/player/feed-a-reels.html` (`#fresh.fanclip`, `#fresh.live`, `#fresh.playing`), `studio.html` (`#home`, `#c-home`, `#c-pick`, `#c-up`, `#c-say`, `#c-sent`, `#c-clip`, `#c-link`, `#live`, `#cpool`, `#c-earn`, `#c-stmt`, `#cashout.cr`, `#addpay.cr`, `#tax.cr`, `#splitview`), `game.html` (`#ruken.fans`), `profile.html` (the creator's page) and `staff.html` (`#fanclips`, `#report1.clip`, `#payrun`, `#switches`). States: `docs/superpowers/map/feed.md`, `game.md`, `profile.md`, `studio.md`, `staff.md`. References, as `AGENTS.md` asks: a fan clip follows Instagram Reels, the Creator studio follows the makers' Studio on `main`, a statement follows Xbox's order history, and what staff see follows the rooms they have, `Held` and `Reports`.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then the approved mockup, then this spec. Where they disagree or are silent, section 15 says which reading was taken; each is the owner's to overturn.

**Words used here.** A *creator* is any member who has posted a fan clip or linked a channel. A *post* is one fan clip or one live stream. A *channel* is a creator's Twitch or Kick name. A *place* is Twitch or Kick. The *creator pool* is what one studio gives its creators in a month; the *makers' pool* is Slice 10's. *Studio*, *month*, *cents*, *final* and *the open month* mean what they mean in Slice 10. A *look* is our AI's. "(proposed)" marks words the owner has not approved.

## Outcome

- **Fan clips.** Any member can post a clip of any game that allows it: 15 to 60 seconds, up to 95 MB. Our AI looks at it as soon as its sizes are made, and then it shows. Nobody else sees it before. The creator hears either way.
- **In the feed** the creator leads, the game's maker shows under it, and Play opens the game.
- **Streams.** A creator links a channel once. While they play a Ruken game on Ruken and are live, the feed, the game page and their profile say so, with Play, and Watch here or on Twitch or Kick.
- **A maker decides** whether fan clips and streams of their game show, and whether the pulse does. Turning clips off hides them; turning them on brings them back.
- **Creator pay.** A studio can give 5, 10, 15 or 20 percent of what its games make. Each game's part goes to creators by the new, paying players each one brought. Everyone who shares the studio's money must agree.
- **`What you earned`** shows each month, where it came from, and when it's paid. It uses the same bank or wallet, the same $25 and the same payday as makers.
- **The pulse**: `310 playing` beside a game's name, off until its maker turns it on, and never shown under 10.
- **Ruken** has reports on clips and streams, and two switches that turn uploads or streams off for everyone. Possible harm to a child goes to the owner alone, as for any picture today.

Not here: a real Twitch or Kick account, a service that matches known pictures of harmed children, real pay (Gate 3); texts and pushes about any of it (Slice 11); the page with all fan clips of one game, which nobody has drawn.

## Governance: buildable now vs explicit owner approval gates

Standing directives, newest first:

- **2026-12-23 UTC** (`owner-rules.md` lines 409 to 413, AI moderation): everything posted goes past our AI; "clips are checked before they are public"; possible harm to a child is hidden, goes to the owner first and is never deleted; **$25 a month is a hard limit**; the company is OpenAI. A lock that was a mistake, with nothing reported, clears what was kept about the person.
- **2026-12-22 UTC** (line 399): "we lock the file, quarantine, and report". The owner opens it and makes the report.
- **2026-12-22 UTC** (line 400): "Profile Pics and Banners should not need approval, that's dumb". We read it as: no approval step on an everyday thing.
- **2026-12-22 UTC** (line 401): "We're competing on quality". And the site must be fast: speed comes first when two choices are otherwise even.
- **2026-12-22 UTC** (lines 402 and 403): "Ruken games stay out the share", and they are always free to play, with no account. The second half isn't in the code yet: `mayPlay()` still sends anyone signed out to sign in.
- **2026-12-22 19:26 UTC** (line 398): "V1s way and they're approved". The makers' pool goes by each paying member's own hours, and shares, the split page and Bring a fan open with their Privacy lines. **It covers Slice 10's rows only.** What this slice keeps about people needs its own yes.
- **`2026-12-21T02:17:42Z`** (line 397): "Keep database migrations additive and rehearse them first. Spend $0. Make no live vendor account, fee, secret or irreversible changes."
- **2026-12-17 05:42 UTC**: with no answer, the recommended choice is taken; approvals for production data, production secrets, external spend and irreversible actions still apply.
- **2026-12-12 05:42 UTC** (line 363): until the first hire, the owner's one yes is enough for every step that needs two people, and the record marks it "done alone".
- **2026-12-12 04:53 UTC** (card): money from suspected fake play is held, the maker is told plainly, and it goes back if it was fake.
- **2026-12-12 04:30 UTC** (line 340): the AI passes the clear fan clips alone; a person sees the unsure ones, a new creator's first clip and every ask to look again. **The last half is asked again** (question 1 of section 15), because the lines of 2026-12-22 and 23 point the other way.
- **2026-12-12 03:59 UTC** (line 337): "a game's creator pool is shared among its creators by the real players each brings: people who tapped Play from their fan clip or stream and then played 15 minutes or more."
- **2026-12-12 04:14 UTC** (line 338): "creators under 18 can earn and are paid like anyone; teens can have their own bank accounts."
- **2026-12-06 20:52 and 20:54 UTC** (lines 223, 225, 226): any member can post fan clips of any game, checked first; a maker can turn them off; uploads only; creators are paid out of the maker's cut; the maker decides if the pulse shows.
- **2026-12-04 23:33 UTC** (line 30): "nothing native: our own share panel". So Share on a post opens `ShareCard.svelte` with `src/features/feed/share.ts`, and nothing calls the browser's own share sheet.
- **2026-12-04 21:53 and 2026-12-12 14:01 UTC** (lines 5 and 372): "we work in order this time strictly"; parallel builders take "independent items of the same slice only, never items of another slice". **So nothing of Slice 10a merges before Slice 10 has.** Its units may be written on branches now: that was decided for this plan on 2026-12-24, by the rule of 2026-12-17 below, and the owner can stop it (question 11).

**`ruken.io` is live**, so Slice 8's six rules for the live database hold here unchanged: every migration strictly additive; expand, then use; no constraint, trigger, index, column or enum value added to something that already exists; each migration one transaction with `SET LOCAL lock_timeout = '5s'`; each rollback file refuses while a table it drops holds a row; spend is $0.

| Category | What | Status |
|---|---|---|
| **Buildable and testable now** (local, CI, PR previews) | Every unit of section 12, with every outside company behind a port and its `off` or `fake` adapter, and every gate of section 2 open outside production | Written on branches now, and none merges before Slice 10 has. Section 12 marks what each needs first. Each unit merges on Neon's code review; each UI unit also on Opus's design review at real device sizes |
| **Gate 1: dependency** | **None is needed.** The upload is the browser's own, the player is Twitch's own page in a frame, and signing in to Twitch or Kick is two plain requests. **`mediabunny` isn't approved**; section 3.11 says what a trial must show and what we do without it | A unit that finds it needs a package stops and asks |
| **Gate 2: workflows and the Cloudflare account** | No workflow file, binding, `wrangler.jsonc` line, new cron or secret. One job path joins the hourly cron line that already runs. The encoder's Durable Object class gets one more method and one more named object, which needs no new binding and no new migration tag (section 3.3) | A unit that finds it needs one stops and asks |
| **Gate 3: vendor accounts, secrets, spend. MONEY** | **Not called, not configured:** a Twitch app, a Kick app, their keys and terms, Twitch's or Kick's player in our page, a child-safety matching service, and every real payout. OpenAI's key is the looks' own card, not this slice's. Opening uploads also costs money for encoding and storage (section 3.8) | One owner card for each: "fan clips", "Twitch", "Kick", "creator pay", listed in section 15. The way to build without them is the fakes |
| **Gate 4: production data** | Four create-only migrations reach the live database by the existing deploy. No backfill, no change to an existing table | Covered by the automatic deploy rule and the overnight directive. A rollback file run against tables that hold rows is the owner's |
| **Gate 5: screens no approved mockup draws** | A creator's inbox rows; `Not here` when the phone is too narrow for Twitch's player; the line before Twitch's player loads; a clip whose sizes are being made again; a creator's held money; the terminal's words | Built from library blocks against the nearest approved picture. Each merges on Opus's design review. Listed in section 15 |
| **Gate 6: the owner's words** | New Privacy, Cookies and Terms lines, the rules for posting, a copyright address, and every word marked "(proposed)". **The legal dates do not move in this slice** | **Each gate of section 2 stays shut in production until its line is approved.** A gate opens in the same PR as its line, and never without it |
| **Unchanged** | Every existing migration byte-equal; no column, index or trigger on a table an earlier migration made; the private ranker's contract; every field and word an existing `/api/v1` call answers; how a maker's own clips upload and encode, and what our AI says of them; every sum of Slice 10 for a studio with no creator pool | Tested (sections 9 and 10) |

## Facts read for this spec

**This repository, read again on 2026-12-24 UTC**, at the two heads named at the top.

- **Clips today.** `src/features/games/clips.ts` holds `CLIP_MAX_BYTES = 30_000_000`, reads the whole body into the Worker's memory (`uploadBytes`), checks the first bytes for MP4, MOV or WebM, and wants 15 to 60 seconds. `encodeClips()` asks the encoder for the sizes. `ladders.ts` holds the key shapes (it and the lock cut a key at its last dot, so a key needs an ending), `LADDERS_PER_RUN = 30`, `LADDER_TRIES = 3` and `makeLadder()`.
- **The encoder** is `cloudflare/encoder/`: `durable-object.ts`, `server.ts` and `ladder.ts`, a container on a Durable Object, at most three at once (`max_instances`). One that finds none free fails, and the hourly job asks again. Each clip has an object of its own, and `stream(key, look)` answers at once and works later, so **asking for six clips starts six**. `server.ts` measures with `describe()`, makes every size with `ffmpegArgs()`, and only then, with `look`, makes the stills and the sound our AI needs (`addLook`, one still a second). It has no limit on length or time.
- **If the original is missing, `makeLadder()` answers "gone" and empties the folder.** So an original can't be deleted without changing that rule for fan clips.
- **`src/routes/media/[...key]/+server.ts`** on h19 answers a clip's sizes as `public, max-age=3600, stale-while-revalidate=86400`, after asking `isLocked(clipsBehind(key))`. Pictures go through `pictureAccess()`, which can answer public, private or `404`. Before any of it, `identify()` in `src/hooks.server.ts` asks the database for the session of anyone signed in, **for every request, each piece of a video among them**.
- **Our AI's looks** are `src/features/looks/` on h19. `AiLook.kind` and `AiFlag.kind` are text, so one more kind needs no migration. `questions.ts` says what is asked, `levels.ts` what an answer comes to (`fine`, `bad`, `unsure`, `owner`), `repository.ts` who waits (`claim`, `finish`, `later`, `giveUp`) and `run.ts` runs it. **A clip is two calls of up to 10 and 20 seconds, so only the hourly job looks at one.** `finish()` never hides or lists a file: a person sees each of a maker's files anyway. The money is set aside before each call: $25 a month, $5 of it kept for pictures and clips, and $2.50 a day.
- **What our AI can't do**: hear music, or tell one small game from another. A maker under 18 has nothing sent (`byAdults`), because nobody else sees their pictures. **A fan clip by someone under 18 would be seen, so that reason doesn't reach it, and no rule says yet what happens** (question 2 of section 15).
- **Child safety** is `src/features/childsafety/` on h19: `openCase`, `lockWords`, `lockGameFile`, `lockTaken` (a file its owner took away during its look), `settleCases`, `returning`, `isLocked`, `clearCases`, with `/staff/child-safety` for the owner alone. `ChildSafetyCase.kind` is text; `SafetyKind` in `ports.ts` is the list. The press for staff who read a post is shut by `POST_LOCK_SINCE` until the Privacy page says what it keeps.
- **Staff rooms** are `/staff/held`, `/staff/reports` (with `/look-again`), `/staff/games`, `/staff/child-safety`, `/staff/set-up` and the money rooms. **There is no `/staff/to-check`**, which the first writing leaned on. `Appeal.subjectKind` and `StaffSwitch.name` are text and take new words. `ModerationNotice.kind` is a closed list, so creators need a notice table of their own.
- **Money** is `src/features/money/`, described where it is used (section 7.9). Every posting is under one lock, `inLedger()`. A person's sum owed is `maker:<id>:payable`, whoever they are.
- **The feed.** `src/features/feed/service.ts` takes ranked items and builds a page. The private ranker's contract is not ours to change. `FeedScreen.svelte` loads `TasteCard` and others only when they are needed. Marks are kept by game, not by clip.
- **Playing.** `startPlay()` in `src/features/play/sessions.ts` makes a `PlaySession` with its basis. An open page sends a `PlayBeat` every 30 seconds, with `attentive` false when the person looked away; `provenSession()` checks a session's token. **Nobody plays signed out today, free games included.** Nothing records where a player came from, and **five places would lose it**: `src/routes/play/[slug]/+page.server.ts` sends someone to sign in or join with `url.pathname` and not its query; `destination()` in `src/features/feed/share.ts` builds `/play/<game>` anew for a Play pressed while signed out; `GameLink.svelte`, the Play on `/join/done` and `/join`, does the same; `GrownUpGate.svelte` asks to come back to the path and `?checked=1`; and the fake age check comes back only to `/g/<game>?checked=1`. The rest of the way carries an address whole, `gameSlugOfNext()` in `membership/next.ts` among it.
- **An 18+ game is a `404` to someone signed out, and asks for the age check before it asks anyone to join** (`may-play.ts`). So nobody meets sign-in and the age check on one Play, and it takes two people to walk every step.
- **Age.** `ageBand()` calls someone whose age is unknown `under16`. The lowest age is 13, and 14 in Quebec. For someone under 18, only friends see more than the name, address, counts and Follow, and the live Privacy page says the same.
- **Previews are open.** Their addresses are public, and so are the test accounts' sign-ins, in `scripts/seed-preview.ts`.
- **Search engines.** Only pages on other hosts than the public one get `x-robots-tag: noindex`. `/sitemap.xml` and `/help` are made from one list of articles, and the terminal's commands, its help and its MCP tools are files in the npm package, which can't know a gate.
- **Small numbers.** The Studio's Numbers shows `Fewer than 10` for a week under 10 people. The Privacy page says "Only friends can see what you're playing now".
- **There is still no Content-Security-Policy on the app's pages**: only the games gate and two small pages of money send one. If a policy is ever added, it must name Twitch's player.
- **Cookies.** The live page says: "Ruken has no cookies for ads, and none that follow you to other websites." `src/features/shell/consent.ts` asks about errors and visits only.
- **What `/feed` loads first** is held by `tests/support/first-load.ts`: `FEED_SCRIPT_LIMIT = 125 * 1024` bytes compressed, "never raise it", counting every script until half a second passes with no more, late ones and those fetched ahead too. How much of it is free changes with every merge, so B2 and B7 measure it before they start. `FeedScreen.svelte` asks for a second page only once the person has moved on from the first clip and is two from the end, which that test never does. The first page has every live game once, up to 50 clips.

### What the vendors' public pages say

Read on 2026-12-22, and not read again since. No account was made and nothing about Ruken was sent.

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
| Watch here on Kick (`.kick`) | Not on a site for children under 16. Ruken takes members from 13 | **Kick is a link out only** |
| Money for creators whose streams bring players | "No embeds in exchange for any compensation from a content provider" | Fits, as we read it: the creator pays Ruken nothing, and what pays them is a player's 15 minutes in the game, not the player window. That is our reading, so asking Twitch and Kick is on their card |

## Boundaries

- `src/features/creators/` **(new)** holds posts, their files, marks, reports, channels, streams and who brought a player. It knows nothing of money, of our AI or of the child-safety lock.
- `src/features/looks/` gains the kind `fan_clip`, and `src/features/childsafety/` one file for clips and streams. Both read `creators`, never the other way round.
- `src/features/money/` gains the creator pool: files of its own and one step inside the final month (section 7.9). It reads what `creators` wrote, as it reads `store` and `membership`.
- `games` keeps the encoder and the file rules. `play` gains the pulse, since it has the beats; otherwise it doesn't change: the play route tells `creators` that someone arrived. The way through sign-in, joining and the age check keeps the post's id, which is one small change each in the play route, `membership`, `games` and `accounts`.
- The feed asks `creators` for posts through a function handed to it. The private ranker is not told, and its contract doesn't change.
- Creator studio screens are in `src/features/studio/creator/`, staff screens in `src/features/staff/`.
- Share on a post is our own panel, `ShareCard.svelte` with `src/features/feed/share.ts`. Nothing calls the browser's.
- `src/lib/words/en.ts` gains two short words, for the pulse. Everything else is in areas of its own.
- The games Worker and the game's frame don't change.

## 1. Addresses, jobs and consent

| Address | What | Unit |
|---|---|---|
| `/studio/creator` | Creator studio: your clips, your streams, what you earned | B5 |
| `/studio/creator/clip/[post=id]` | One clip of yours and its state | B5 |
| `/studio/creator/post` | Three steps: which game, the clip, your words | B6 |
| `/studio/creator/streams`; `/studio/creator/streams/back/[place]` | Link or unlink a channel; where Twitch or Kick sends the person back | A11 |
| `/studio/creator/earned`, `/studio/creator/earned/[month=month]`, and `…/file` | What you earned; one month; the same as CSV | C10 |
| `/studio/money/creators`; `…/creators/[ask=id]` | The creator pool; one ask about it, with Yes and No | C9 |
| `/c/[post=id]` | One post, on the feed's screen. What Share copies | B4 |
| `/media/fan/[post=id]/[round]/[file]` | A size of a fan clip, or its poster, at an address that is good for five minutes (section 3.3) | A3 |
| `/staff/reports/clip/[post=id]` | One reported clip or stream, beside `/staff/reports/post/…` | A9 |
| `/studio/creator/streams/fake/[page]` | Outside production only: the fake's sign-in, channel and player pages | A11; B10 |

| Command | Body | Unit |
|---|---|---|
| `POST /api/creators/posts` | `{ game, bytes, type }`; answers the new post's id | B6 |
| `PUT /api/creators/posts/[post=id]/file` | the clip itself, or a new one in the place of one that was sent back or failed | B6 |
| `PUT /api/creators/posts/[post=id]`; `DELETE` | `{ says }` while a draft, or `{ says, send: true }`; delete | B5 (delete), then B6 |
| `PUT /api/creators/posts/[post=id]/mark` | `{ kind: "like" \| "save" \| "repost", on }` | B7 |
| `POST /api/creators/watched` | `{ posts }`, up to 10 ids that played for 3 seconds; or `{ played }`, the one whose Play was tapped | B7 |
| `GET /api/feed/posts` | the seed and the games of the page that is on the screen; answers the posts for it (section 5.1) | B4 |
| `GET /api/games/[slug]/fan-clips` | The tile after the game opens, with up to 12 signed posters. Behind uploads until B12 adds streams. | B8 |
| `POST /api/creators/posts/[post=id]/report` | `{ reason, note? }` | A9 |
| `POST /api/creators/streams`; `DELETE /api/creators/streams/[place]` | `{ place }`, answers where to go; unlink | A11 |
| `POST /api/creators/on-air` | `{ session, token }`, from the play page | A12 |
| `GET /api/creators/stream/[post=id]` | is it still live, and how many watch | B10 |
| `PUT /api/make/[game]/playing-now`; `PUT /api/make/[game]/fan-clips` | `{ on }` each. Two addresses, so each has one gate and neither has to read its body to know which | B1; B8 |
| `POST /api/money/creators`; `PUT /api/money/creators/[ask=id]` | `{ percent, clips }`; `{ answer: "yes" \| "no" \| "take_back" }` | C9 |
| `POST /api/money/creators/questions` | `{ month, line, says }` | C10 |
| `PUT /api/staff/creators/posts/[post=id]` | `{ leaveUp: true }`, `{ takeDown: reason }`, `{ putBack: true }`, `{ lock: true }`; for a stream, `{ letOn: true }` | A9 |

`[place]` is a new matcher for `twitch` and `kick`. `[month=month]` is Slice 10's. Every other uses `src/params/id.ts`.

**Two new job paths, and no new cron.** `/jobs/creators` joins the hourly line (`0 * * * *`) in `cloudflare/worker.ts`. It sweeps drafts, notices, stream titles and players who never counted (section 9.3), and puts on the encoder's fan line whatever still waits. `/jobs/look-clip` is called by the encoder's own object when one fan clip's sizes are made (section 3.4), with the secret the other jobs have. No live status is fetched by a job (section 4.2).

**Consent.** `/studio/creator…` and `/c/[post=id]` show the consent question as every page does. `/studio/creator/streams/back/[place]` is a `machine` route, as GitHub's is. `/studio/money/…` and `/staff/…` are covered already. No new cookie of ours: the sign-in to Twitch or Kick keeps its proof in a row for ten minutes and ties it to the person's session.

## 2. Gates

One file, `src/features/creators/gates.ts`, holds six values in the shape Slice 10 has in `shares.ts` and `fans.ts`: `…_SINCE: string | null = null`. One function asks them all: `gate(root, door)`, where the door is a gate's name or an address of the table below. Null is shut in production; everywhere else each is open. A test asserts both.

| Gate | Its value | What it shuts | What opens it, in the same PR |
|---|---|---|---|
| `uploads` | `FAN_CLIPS_SINCE` | Posting, looking at, showing, marking, sharing and reporting fan clips, everywhere: the screen, the API and the terminal | Section 3.6's list, the Privacy line, the rules for posting, and the owner's yes to the cost |
| `young` | `YOUNG_CLIPS_SINCE` | Posting by someone under 18 | The owner's answer to question 2, and the Privacy lines about it. Never before `uploads` |
| `streams` | `STREAMS_SINCE` | Linking a channel, going on air, and every stream shown | A Twitch app under Ruken's own name, its Privacy line, and the owner's yes to our reading of the terms |
| `playerHere` | `TWITCH_PLAYER_SINCE` | Twitch's player inside our page. While shut, `Watch here` is `Watch on Twitch` | The Cookies and Privacy lines about Twitch's player, and a look at the real player in each layout |
| `brings` | `BRINGS_SINCE` | Keeping which post brought a new player | The Privacy line about it. **Before it, A8's sweep and purge are live and take these rows**, or the 90 days that the line says aren't true |
| `pool` | `CREATOR_POOL_SINCE` | The creator pool, creators' statements and `What you earned` | `brings`, its Privacy line, the maker agreement's words about it, and the owner's answer to the most one player can bring (question 4). **The release before it already knows creator pay's entries** (section 9.2) |

| Address or command | Open when |
|---|---|
| `/studio/creator`, whole; `/c/…`; `/api/feed/posts`; `/api/creators/watched`, and `mark` and `report` on a post; `PUT /api/make/[game]/fan-clips` | `uploads` or `streams` is. With one open, a post of the other kind is `404` |
| `/studio/creator/post`, `/studio/creator/clip/…`; `/api/creators/posts` and the rest under it; `/jobs/look-clip`; the `fan_clips` switch; `/media/fan/…`; `/api/v1/fan-clips…` | `uploads` |
| `/studio/creator/streams…`; `/api/creators/streams…`, `/api/creators/on-air`, `/api/creators/stream/…`; the `live_streams` switch; `/api/v1/streams…` | `streams` |
| `/studio/creator/earned…` and its file; `/studio/money/creators…`; `/api/money/creators…`, its questions among them; `/api/v1/money/creators` | `pool` |
| `/jobs/creators`; `DELETE` on a post of one's own and on a linked channel of one's own; `/studio/creator` for whoever has one of those; `/staff/reports/clip/…` and `PUT /api/staff/creators/posts/…` | always. Each asks for the row: while nothing was ever stored, all but the job answer `404` as today, and the job changes nothing |
| `/play/<game>` | always, as today. The post's id in it is read, and who came is written, only while `brings` is; its on-air call is made only while `streams` is |
| `PUT /api/make/[game]/playing-now` and the terminal's `set playing-now`; the pulse on every page | `PULSE_SINCE` in `src/features/play/playing-now.ts` is a day that has come |
| `/studio/creator/streams/fake/…` | never in production |
| What this slice adds to pages that exist: `/feed`, `/g/…`, `/@…`, `/me`, `/inbox`, `/make/inbox`, `/make/<game>`, `/studio/money`, `/@…/money`, `/staff` with its nav and counts, Held money, Payday and the questions room | the page answers as before and leaves the part out while its gate is shut |
| `/help/…`, `/sitemap.xml`, the terminal's other commands and their MCP twins | nothing of this slice is there until the PR that opens the gate brings it |

- **One table in `gates.ts` holds the rows above by route**, and rule 7 of section 10 walks every route file. One that reaches `creators` or the creator pool and isn't in the table fails.
- **No page links to a `404`.** The same `gate()` that answers an address decides whether anything points at it: the Creator tile, the buttons and rows of the Creator studio, the Creator pool card on Money, the split page's first line, inbox rows, the staff's nav, counts and two switches. `What you earned` links to `How you're paid` only while `moneyOn(root)`, because that page is a `404` otherwise. A test walks every link on every page, with each gate shut in turn, and with the provider `off`.
- **A link ships with the page it opens**, so no unit points at one that hasn't merged.
- **Kick's player has no gate**, because no code loads it. Linking Kick is behind `streams` and a Kick app of its own.
- **Shut means shut on the server.** Every address and command above that makes, shows or decides something, the staff's rooms among them, answers `404` before it reads a body, asks a query or takes a limit. With one of `uploads` and `streams` open, an address both use reads the post's kind first. Two answers may come before that, as on every other address: `405` for a command that the address doesn't have, and `403` for one that another site sends.
- **Taking back asks no gate, and neither does what staff still owe an answer.** The cleaning, deleting a post of one's own and unlinking one's own channel work whatever the gates say, so a gate that is shut again never keeps somebody's clip, words or channel from them, or past its time. `NO_GATE` in `gates.ts` names all of these by address and by what answers there. They ask whether the row is there: while nothing was ever stored, they answer the same `404` as today, and the job finds nothing. Only before it puts a clip on its line to be made does the job ask `uploads`.
- **With its gates shut again, `/studio/creator` still opens for somebody who has a clip or a linked channel there**, or nobody could find those two presses. It shows Delete beside each clip, with its game and its day, and Unlink beside each channel, and nothing else: no picture, no file, no numbers, and no way to post or to link. While one of the two gates is open, only what belongs to the other is shown like that. The tile in the studio that leads there stays for the same people. For everybody else both are gone, and the page is `404`. The load asks `creators` what there is for this person, and `creators` asks the gates.
- **Staff can still answer an open report and end a stop.** The case's page and its presses ask whether the post was reported or stops somebody, and no gate. An open report stays in staff's list and in its count until then. The clip's file stays `404` for them too.
- **Opening order.** `streams` and `uploads` don't need each other. `brings` can open before `pool`, but then it keeps something nothing uses, so it shouldn't. `pool` never opens before `brings`.
- **Outside production, only the repository's own sample clips can be sent**: `tests/support/maker-clip.mp4`, 16 seconds, and `tall.mp4` and `wide.mp4` in `src/stories/clips/`, 3 seconds each, known by size and SHA-256 in `samples.ts`. A preview's address and its test sign-ins are public, and its encoder keeps a file as it came, so any other rule would let anyone put anything there. Another file is refused before it is stored: `Only Ruken's sample clips can be sent here.` (proposed, never seen in production). A test works the numbers out again from the files, and reads that they hold no place or time.
- **The pulse's gate is its own**, `PULSE_SINCE`, in `play` and not in `gates.ts`, as it isn't of `creators`. It is null until the owner has seen the picture and the words of B2 and said yes. While it is shut the switch is a `404` in production, nothing is counted and no page is given a number. The terminal's `set playing-now` ships in the PR that opens it.
- **What a gate's own PR brings**, so nothing in public speaks of a shut door:

| The PR that opens | Its value, the approved words and the dates, and |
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
| 13 to 17 (14 in Quebec) | built, and shut in production by `young` until question 2 is answered | **no, until the owner says so** (section 4.6) | their nickname and the clip. No picture. Their page stays for friends only, and so do its Fan clips and its counts beyond today's |
| 18 and over | yes | yes | nickname, picture, page |
| On hold, gone, or closing the account | no | no | nothing: their posts are hidden at once |

- **Any member, any game that is out** and takes fan clips. Playing it first isn't asked. No game, no clip: every post names one.
- **Not a game they can't see.** Someone under 16 can't post a clip of a 16+ game, and nobody under 18 of an 18+ one.
- **Not where the maker and the person have blocked each other.** They read `You can't post a clip of this game` (proposed), which doesn't say why.
- A maker may post a fan clip of their own game. It earns them nothing (section 7.2). **Ruken's own games take fan clips like any other**; their clips bring nobody money, since those games are free and stay out of the makers' pool.
- "Member" here is anyone signed in who is old enough. A paid or beta membership isn't needed, since no drawn screen asks for one.

### 3.2 The states of a fan clip

```mermaid
stateDiagram-v2
  [*] --> draft: a game picked
  draft --> making: the file is here and the words are sent
  making --> waiting: the sizes are made
  making --> failed: too short, too long, too slow, can't be read, or our fault
  waiting --> shown: our AI found nothing wrong
  waiting --> sent_back: it did, or it wasn't sure
  waiting --> failed: nobody could look within a day
  shown --> taken_down: a report was right
  taken_down --> shown: put back
  waiting --> locked: it could harm a child
  failed --> locked: the same, from a look that ran past its day
  sent_back --> making: a new clip in its place, the words kept
  failed --> making: the same
  sent_back --> locked
  shown --> locked
  taken_down --> locked
  locked --> shown: the owner says it isn't harm
  locked --> sent_back: not harm, and still not fine
  locked --> taken_down: not harm, and it had been taken down
  locked --> deleted: not harm, and its creator had deleted it
  draft --> deleted
  making --> deleted
  waiting --> deleted
  failed --> deleted
  sent_back --> deleted
  shown --> deleted
  taken_down --> deleted
```

- **`sent_back → shown` is allowed by the database too, and no code of the main units uses it.** It is for a person's look (section 3.12), so a yes to question 1 needs no migration.
- **Hidden isn't a state.** A shown clip is hidden while its game has fan clips off, its game is down or off, its creator is on hold or closing their account, the maker and the creator have blocked each other, the game's age is now above the creator's, its sizes are being made again after a lock (section 3.6), or a harm report on it hides it until a person answers (for a stream, on any stream of that creator's; section 3.10 says when one stops hiding). It is worked out when asked, so it comes back by itself when the reason goes. The rules for posting in 3.1 therefore hold for what is already up.
- **A stream has four states**: `live`, `ended`, `taken_down` and `locked`. It goes from `live` to `ended`; from either to `taken_down` or `locked`; from `taken_down` to `ended` when it is put back, or to `locked`; and from `locked`, when the owner says it isn't harm, to `ended`, or back to `taken_down` when it had been taken down before. Taking it down or locking it ends it too, so the channel has no open stream left. One taken down never goes live again: going live anew makes a new post, once staff let the channel on again.
- **One function, `canSee(asker, post)`, answers for every place**, for clips and streams alike: the feed, the game page, a profile, `/c/`, marks, reports, the API and the file itself. It takes the state, what hides it, the viewer's age against the game's, blocks both ways and the viewer's own mutes, with the creator and with the maker, and whether the creator is under 18. **A mute works as it does today**: the feed and every list leave the post out, and its own address still answers. **Its answer, `SeenPost`, can't be made by anything else**, and a file's address, a mark, a report and a count each take that and not a post's id. What it asks about is made in one place too: `factsOf()` puts the gates and the time beside what the rows say, so no read can forget either.
- **A creator hears no more than they may.** Of a locked post they read `checking`, with no reason and no file, whatever else is so: not that a report said it could harm a child, and not that its sizes are gone. Of one that is up and that its game doesn't show, they read one word, `game`, whether the game is off, its maker takes no posts, it is for older players or one of the two blocked the other: `Moss Runner doesn't show your clip right now, so nobody else sees it. If that changes, it's back by itself.` (proposed). So nobody can tell from it that they were blocked. Which of them it was stays on the server.
- **Only the owner's answer moves a post out of `locked`.** No job and no creator does, and a locked post is never deleted while its case stands.
- **Its creator can still delete a locked post, and that is written beside it.** The post stays `locked`, because its case needs it, and a small row, `LockedPostDeleted`, says that they did. From then on they see it as gone. If the owner says it isn't harm, that row is why it goes to `deleted` and not back. A stream has no `deleted`: with that row, written when its creator unlinks the channel or closes the account, it goes where it would have gone, to `ended` or `taken_down`, and `canSee()` shows it to nobody. `creators` can read it without asking the lock, which is above it in the layers.
- **A clip that was deleted during its look stays `deleted`.** If the look then says that it could harm a child, there is no post to lock: the case holds the copy, as `lockTaken()` has it for a maker's file. So nothing goes from `deleted` to `locked`.
- **A look can end after its day.** The post is `failed` by then, and when that look says that it could harm a child, it is locked from there. **A lock is about one clip**: if its creator has put a new one in its place by then, the case holds the copy of the one that was looked at, and the post and its new clip go on.
- **A post remembers that it was taken down.** `downAt` and `downById` say when and by whom. Putting it back empties them; a lock and a deletion keep them, with `why` and `shownAt`. So a post with both `why` and `shownAt` was taken down, whatever its state is now, and nobody is paid for it (section 7.4).
- **A clip starts as `draft` and a stream as `live`**, and comes to every other state by its moves. The database refuses a row that starts anywhere else, so no wrong line of code can make a clip that shows without a look.
- **A new clip can take the place of one that was sent back or failed** (`#c-up`: "Your words stay. The new clip takes the place of the one we sent back."). It is the same post with the same words, back in `making`, and it gets its own look. **Each upload takes the next number in its post when it starts**, and `round` is the number of the clip that is here. One that is sent has a row in `FanClipSent` that says when. The database lets a post go to `making` only with a new one, so each clip counts for the limits of 3.5, **and lets a clip be shown for the first time only when the one that is here is the one that was sent last**. So nobody sees a clip that wasn't looked at. **The words can change once the new clip is here, and not before.** The old ones belong to the old clip: when a look ends after its day, a clip that had `failed` can still be shown (section 3.6), and it shows what was looked at. A deleted, shown, taken down or locked one can't be replaced.
- **`failed` says whose fault it was.** `too-short`, `too-long` and `unreadable` come from the encoder's own measurement, and `too-slow` from its 10 minutes (3.3): the creator reads `This clip took too long to get ready. Try another one.` (proposed), with `Pick another video`, and it counts towards their five. Three tries that ended without one, and a day with no look, are `ours`: the creator reads `We couldn't get this clip ready. Try again.` (proposed), and the first one in a day doesn't count towards their five. Later ones do, so a file that breaks the encoder can't be sent for ever.

### 3.3 The upload

1. **Which game is it?** (`#c-pick`) A search over games that are out. One that doesn't take clips shows and says `Moss Runner isn't taking fan clips` and can't be picked.
2. **Add your clip** (`#c-up`). The browser reads the length and refuses early. `POST /api/creators/posts` makes the draft and counts the limits; then `PUT …/file` sends the file as a stream. **The person goes on to the words while it goes up.** Going up, Stop, failed and Try again are as drawn. A stopped upload starts again from nothing.
3. **Say something** (`#c-say`), up to 100 letters. Above the button stands one line and no tick: `Post only what you made and can share.` (proposed). Post waits for the file if it is still going up, and says so.
4. **Sent for a check** (`#c-sent`). No time is promised.

- **At most 95 MB**, checked against the size the browser declares and again as the bytes pass through. The mockup says 1 GB: Cloudflare takes 100 MB at most in one request, and today's 30 MB would refuse most minutes filmed on a phone.
- **The file goes straight to storage**, never whole into memory: `putStream()` to `fan/<post id>/<round>/original.mp4`, `.mov` or `.webm`, by the type read from its first bytes. Its sizes, its poster and what our AI looks at are under it, in `mp4/original/`, as for a maker's clip. **The number is given out when the upload starts** (`FanClip.uploads`), once its size and its first bytes are good and before anything is stored, so two tabs that send a file for one post at once never write to one place, and nothing of the first can land on the second. A number is never given twice, so some are never used. The ending has to be there: `ladders.ts` and the lock both cut a key at its last dot. A half-sent file is deleted by the sweep.
- **An upload that ends asks again before it counts.** In one transaction it locks the post, then `FanClip`, and writes its number, type, size and `cameAt` only while the post is still a `draft`, `sent_back` or `failed`, and only while no other upload of it has begun since. **So an upload that starts ends the one before it**, also when it never comes whole itself. If the post was sent, locked or deleted meanwhile, or another upload began, the file is deleted and nothing else changes. If the database doesn't answer then, nobody knows whether the number was written, so the file stays and the sweep decides by the row. The database holds to the state, and to a number that only goes up (section 9.1).
- **A new clip in the same post** goes up like the first, in a folder of its own. When it is whole, `FanClip` has the new number and file, and the old folder is deleted, but for what our AI looked at if that clip was ever sent. A look at it can still run, or have said harm and wait for its lock, which is tried again each hour. The sweep takes the rest once no look and no lock of it is open, as for a clip that is deleted (section 3.9). If it stops half way, the post is still `sent_back` or `failed`, with its words and its old clip, and they pick again. **One that is here and never posted is deleted after 24 hours, as a draft is**, since it holds where and when it was filmed. The post keeps its words and its state, and they pick again. It moves to `making` when they press Post.
- **The encoder's own measurement decides the length**, not the browser's. Under 15 or over 60 seconds is `failed`, with half a second of grace at the top.
- **The original is kept until the clip is shown or sent back, and then deleted.** It holds where and when it was filmed, which phones write into every video, and it is about half of what a clip would cost to keep. Until then it is what a lock takes. The sizes carry no place or time; a test reads the encoder's output for it. `makeLadder()` learns that for `fan/` a missing original with recorded sizes is done, not gone. An original that is there with no sizes recorded is made as any clip is, and that is how one that was locked by mistake comes back (section 3.6).
- **Fan clips are made one at a time, on a line of their own, and makers' clips go first.** Today every clip has a Durable Object of its own, so six asked for at once would fill all three containers. `ClipEncoder` gets one more method, `line(key)`, used on one object with a fixed name, `fan-clips`:
  - It keeps its keys in its own storage in the order they came, and drops one it already has. Its alarm takes the first, makes its sizes in its one container, takes it off, and sets the next alarm. So one is ever made at a time, whoever asks, and two of the three containers are always left for makers. `max_instances` stays 3.
  - **Before each clip the line asks whether a maker's clip is without its sizes**, by `clipsToEncode(files, now, 1)`, which is there and reads only the store. While one is, the line starts nothing and looks again in a minute. A maker's clip that has failed isn't in that answer until its hour is over, and never after three tries, so it can't hold fan clips up for ever.
  - What this doesn't change: three makers who add a clip in the same few minutes still share what is free, and the third may wait for the hourly job, as today.
  - A try is written down before the container starts. A clip that fails goes to the end of the line, and after three tries it is given up as `failed`; one of the wrong length, or out of time, after the first. When no container is free, the line looks again after 5 minutes and counts no try.
  - Sending a clip puts it on its line. The hourly `/jobs/creators` puts on whatever still waits, those that came back from a lock among them, and writes down what is done.
  - It is the class, the binding and the migration tag that are there now, so `wrangler.jsonc` doesn't change. At about 5 minutes each it makes 12 an hour, so the 100 a day take 8 to 9 hours. If each took all of its time, 11 minutes with the start, it would be 18.
- **A file's address is private and short-lived.** A clip can be hidden, its maker can block someone, and a viewer can be too young, so no public address will do. But a phone asks for a minute of video in many pieces, and asking the database for each is what makes a feed slow. So:
  - An answer that already asked `canSee()`, which is the feed, `/c/`, a game's tile, a profile and Your clips, gives a **shown** clip's files an address like `/media/fan/<post>/<round>/<file>?until=<time>&key=<signature>`, good for **5 minutes**. `fileAddress()` takes only the answer that says others see the clip too, `SignedPost`, and the clip's number is in that answer, so one that isn't shown can't get an address by a slip. The signature, one for all of a clip's files, is an HMAC over the post, the clip's number, the time and a hash of the reader's session cookie, or of nothing for someone signed out. Its key is `BETTER_AUTH_SECRET` with a word of its own in front, as `pending-sign-up.ts` does, so there is no new secret.
  - While it is good, a piece is served with **no question to the database**: `identify()` lets such a request by before it asks for the session. Another person's copy of the address fails, because their cookie isn't in it.
  - **Any other address**, one that is too old, not signed, or of somebody else's, is asked about as a picture is: the session, then `canSee()`, then the file. So a video that plays for longer than five minutes goes on by itself, with one question for each piece from then on, and no script has to know.
  - What a browser may keep is `private` with `must-revalidate`, and only until the address ends, or five minutes when it was asked about. So **five minutes after a clip is hidden, nobody can open or replay it**.
  - A clip that isn't shown yet, for its creator, and a reported one, for staff, get no signed address: always asked, `private, no-store`. Somebody on staff is asked for as staff first, so a clip they open because of a report is kept nowhere, also while others still see it.
  - An address leads to a size or the poster, by a list of six names (`clipFileKey()`). Asked about, it takes one question for the post and all that stands round it (`seenPosts()`), and before that the session and whom the reader blocked. That function is the one read of posts for whoever asks, so the feed, `/c/` and the lists use it too.
  - We weighed the two other ways. A public address in Cloudflare's cache is the fastest, but it answers someone the maker has blocked. Asking for each piece is the simplest, but it costs two questions for each piece, for everyone, in the busiest place on the site.
- **What the browser sends is hostile until measured.** The container opens it with no secret and no network, as it does for makers.
- **No one clip holds up the line.** For a fan clip, `server.ts` does three things more, when the line asks for them:
  - **The length first.** A file that isn't 15 to 60.5 seconds is refused right after `describe()`, before any size is made, as `too-short` or `too-long`.
  - **The length again, on what was made.** A file can say 30 seconds and hold 5 minutes: made with today's `ffmpegArgs()`, one we tried came out at 5 minutes. So each size stops at 61 seconds, the smallest one is measured, and one over 60.5 is refused as `too-long` with nothing kept. The length written down is the one measured there.
  - **10 minutes in all**, from the moment the line asks to the last size and its stills. Then the program is stopped, whatever it is doing. The clip is `failed` as `too-slow` **at once, without the other two tries**, since it would take as long again. If the container itself says nothing, the line stops waiting a minute later; with the start, that stays under the 15 minutes an alarm may run.
  - **The container is still destroyed after each clip**, however it ended, so nothing of one person's file is there for the next.
  - A maker's clip is asked for as today, with none of the three, so nothing changes for makers.

### 3.4 The look

Nobody but the creator sees a clip before this.

- **Our AI looks, by the looks that are there.** `fan_clip` becomes one more kind in `src/features/looks/ports.ts`, beside `clip`. `AiLook`'s kind is text, so nothing in the database changes. The stills, the sound and the money set aside are what a maker's clip has (`lookArgs`, `clipLook`, `looker.hear`, `looker.look`).
- **It is asked what a maker's clip is asked, and one thing more.** `questions.ts` gets rows for `fan_clip`: harm to a child, sexual, gore, attack, scam, private details, a trick; and `other_game`: "Is this clearly a video of something else than a game, or of a game that can't be the one in `around`?" `around` has the game's kind and, for this kind only, its name, as long as its maker is old enough. `wrote` has the creator's own words first, then what is said in the clip.
- **What an answer comes to** is `judge()`, over this kind's own questions:

| `judge()` says | The clip |
|---|---|
| `fine` | is shown, at once |
| `bad`: harm at 95 or more | is sent back with the reason |
| `unsure`: harm from 60 to 94, a trick, or sound nobody could make out | is sent back as `We couldn't be sure about this one` (proposed), until the owner says that a person may look (section 3.12) |
| `owner` | is locked, and goes to the owner alone (section 3.6) |

- **`other_game` sends back only at 95 or more. Under that it changes nothing**, so one from 60 to 94 never sends a clip back by itself. `judge()` answers `unsure` from 60 for a question about harm, so this one gets a use of its own, `wrong`, and `Reason` gets the word. A clip of the wrong game harms nobody, our AI doesn't know small games, and a report takes it down.
- **That it's from a game doesn't soften the answer.** A maker's clip is asked `game` too, and `judge()` never calls something `bad` that is likely from a game: it says `unsure`, and a person looks. That protects what is up already. A fan clip isn't up yet, and nearly every one is from a game, so nearly every bad one would read `We couldn't be sure about this one`, and with section 3.12 a person would have to look at each. **So a fan clip isn't asked `game`**, and the rest of `judge()` stays as it is. Nothing is lost: each question about harm says itself what a game may show, such as drawn blood, and `other_game` asks the rest.
- **It is fast.** When a clip's sizes are made, its line asks the app for that one clip's look with `POST /jobs/look-clip`, through the built app and with `JOBS_SECRET`, as `scheduled()` does in `cloudflare/worker.ts`. That is a request of its own that somebody waits for, so the 30 seconds Cloudflare gives work after an answer don't matter. If it fails, the hourly `/jobs/look-posts` takes the clip: `claim()` already takes clips there, and learns this kind.
- **`finish()` gets one branch for `fan_clip`**: it moves the post from `waiting`, by an update that names that state and the clip's `round`. A new clip in the same post is another thing to our AI (section 3.13), so an old answer never counts for it. Switches that hide or list posts don't matter here, since nothing was up.
- **With no look, no clip shows.** While the looks are off, their month's money is gone or OpenAI turns us away, the post step says so before anything is sent: `Fan clips are taking a break. Try again tomorrow.` (proposed). A clip that was sent already waits a day at most and is then `failed` as `ours`, also while the looks are off: nobody else would look at it, and it would wait for ever. The free checker takes no video, so it can't stand in.
- **What it costs**: section 3.8. The five dollars a month kept for pictures and clips are shared with members' pictures, so fan clips have a day's limit of their own, the 100 of section 3.5.
- **An AI's fine is not proof.** It can't hear music (section 3.7), it sees one still a second, and a face or a school's name can slip through. What holds then is a report, one press to take it down, and strikes.
- **The first 28 days of our AI only list, and that doesn't change this.** The rule is about hiding what is up. A fan clip isn't up yet.

**What the creator hears** is a row in their inbox: in the feed, sent back with the reason, taken down with the reason. One that was taken down and is put back gets the first row again. **Nothing tells them that a clip is hidden, or shows again, whatever the reason**: a row for the maker's switch alone would give the other reasons away, and one for a block would announce it. The clip's own page says it, in the one sentence of section 3.2. Rows live 90 days. **A row keeps the reason it gave**, in a `why` of its own: the post can get another one, or none, when a new clip takes its place.

**Sent back is the end of that clip, but not of the post.** `Pick another video` puts a new one in its place, and the words stay (section 3.2). `Ask to look again` for a sent-back clip needs a person, so it comes with section 3.12. One that a person took down after a report has it from the first day, through the appeals that exist (section 3.10).

### 3.5 Limits

| Limit | Number | Why |
|---|---|---|
| Being made or looked at, for one person | 2 | the encoder is shared |
| New drafts, for one person | 3 an hour, 5 a day | |
| New stream posts, for one person at one place | 20 a day | going back and forth between two games makes a new post each time. Not counted by channel, since unlinking takes that off its posts |
| Uploads that start, for one post | 5 a day, 20 ever | one that is never sent counts in no other row here, and each can be 95 MB. Both are asked where the number is given out: `RateLimit` has the 5, by post and by day, and `FanClip.uploads` the 20 |
| Kept, for one person | 100 | about 7 GB, or $0.13 a month |
| New clips a day, for all of Ruken | 100, of which at most 50 from people who never had one shown | about $1.10 of encoding and $0.60 of looks |
| Reports by one person | the reports' own limit | |

**Twenty accounts could use up the 100 a day, so half of it is kept.** At most 50 a day come from people who have never had a clip shown. A draft with no file after an hour gives its place in Ruken's 100 back, so the day can't be used up with nothing. Until then the same person gets that draft again for the same file and game, not a second one. It still counts towards that person's own 3 an hour and 5 a day. One press turns uploads off. What is left: on such a day, new people wait until tomorrow.

A day is Chicago's, as in Slice 10. A deleted clip still counts, so deleting and posting again gives nobody more. The 3 an hour hold across midnight.

Each is counted by the server inside the transaction that makes the row, after two advisory locks taken in this order: one for the person, one for the day. So two tabs can't both be the fifth. Over one, the screen says which: `You've posted 5 clips today. Try again tomorrow.` (proposed). Over the shared one: `Lots of clips came in today. Try again tomorrow.` (proposed).

A new clip in the place of one that was sent back counts as a new clip in each of these but `Kept`, once it is sent. Until then only its post's own uploads count it, the five of a day and the twenty in all. Both are asked once the post is known to be theirs and the file is good so far, so nobody uses up another's. The five are in the counter that every other limit uses (`RateLimit`), and the twenty are `FanClip.uploads`. The API answers `day` or `most`: `You've added 5 videos to this clip today. Try again tomorrow.` and `You've added 20 videos to this clip. Delete it and start a new one.` (both proposed).

**What is counted**, so that no clip gets by:

- **For one person**: their posts by `createdAt`, and their later clips in the same posts by `FanClipSent.at`: every row but the first of its post. The number doesn't tell, as an upload that stopped has one too.
- **For all of Ruken**: every row in `FanClipSent` of that day, and the drafts of that day that have a file (`cameAt`) or are under an hour old. A draft with neither costs nothing.
- **The one that was our fault** (section 3.2) is known by its row in the inbox, `failed` with `ours`. The first of a day takes one off that person's five.

### 3.6 Harm to a child

**The owner has decided what happens, and the code is there** (`src/features/childsafety/`). This slice adds one kind to it, `fan_clip` in `SafetyKind`, and one for streams by the way words go. Nothing is a rule of its own.

- **What locks a clip**: our AI's look; the owner; and, while `POST_LOCK_SINCE` is set, a person on staff who read a report. It takes one press and no reason.
- **In that moment** the post is `locked`, hidden everywhere, and its file is `404` for everyone. The files are moved in the same press, so an address made before leads to nothing. A copy in a browser lasts 5 minutes at most (invariant 2).
- **What is kept** is the original when it is still there, and otherwise the largest size. It is copied to a locked place and read back, and only then the rest goes. Of a clip that its creator deleted during its look, or put a new one in the place of, the case holds the copy, by `lockTaken()`, as of a maker's file.
- **Who opens it**: the owner alone, at `/staff/child-safety`. They report it and keep the report's number, or say it isn't harm.
- **Not harm**: `returnFanClip()` puts it back exactly where it was. The post itself says where that is, in `why` and `shownAt`, and the database refuses any other way (`CreatorPost_moves`):

| When it was locked, the clip | It goes back to |
|---|---|
| was shown | `shown` |
| had been taken down | `taken_down`, with its reason |
| had been sent back | `sent_back`, with its reason |
| **still waited for its look**, or had `failed` because that ran past its day | what the rest of that look said (`wordWithoutChild()`): `shown` when it was fine, and else `sent_back` with the reason |
| was any of these, and its creator deleted it meanwhile (the row of 3.2 says so) | `deleted` |

- **It comes back with the reason it had.** The database lets `why` change on the way out only when there was none.
- **`wordWithoutChild()` can say `owner` again.** It sets only `child` to nothing, and our AI refusing another question about a clip is `owner` too. The owner has just answered, so that is `sent_back` as `unsure`, and never a second lock.
- **Only a clip that had no answer yet goes by the rest of its look.** Our AI's answer is kept for 90 days, and with none there `wordWithoutChild()` says `unsure`. So asking it about a clip that was shown long ago would send a good clip back. For one that waited, `tidy()` keeps the answer while its case is open. If there is none all the same, it is `sent_back` as `unsure`.
- After 7 days what was kept about the person is cleared, as the owner said.
- **It comes back whole.** A shown clip's original is long deleted, so what the lock keeps of it is the largest size, and that has to be enough to make the others and the poster again. It is, because it is a whole video with its sound:
  1. The case's `key` is always the original's place, as `originalOf()` gives it: `fan/<post id>/<round>/original` with the ending that `FanClip.type` stands for. When the original is gone, the lock copies the **largest size** to the locked place, under that same `key`. That file is an MP4 whatever the ending says, and what reads it goes by its bytes. A lock that only writes rows (section 3.9) can't look in the store, so `settleCase()` picks which of the two files it copies, and nothing else. Then every size and the poster go, and `FanClip.encodedAt` is emptied in the same commit as the lock.
  2. When the owner says it isn't harm, `bringBack()` puts the copy at `key`, as it does for a maker's clip, and the post goes where it was. The clip goes on the fan line, which looks for the original by the clip's `type`, finds one with no sizes and makes them all, the poster among them. **Under `.mp4` it would never find the clip that came as a `.webm` or a `.mov`**, and that one would stay hidden.
  3. **Until its sizes are there nobody sees it**: `encodedAt` is empty, which hides a shown clip (section 3.2). Its creator reads `Getting your clip ready again` (proposed). When the line is empty that takes about five minutes. There is no second look: the owner has answered.
  4. When the sizes are written down, the file at `key` is deleted, as any original is. **Two jobs have to know that**: `mendReturns()` and `clearCase()` put back a file that is missing after a wrong call, and for a `fan_clip` they do so only while the post still has that `round` and `encodedAt` is empty. A clip that came back as `sent_back` can be replaced at once, before its sizes are there too: the new one has a folder of its own, and nothing waits for the old one any more. If the owner reports the old one after all, within its 7 days, its case has its own file and the new clip goes on. And `clearCase()` waits with the locked copy until the sizes are there, however long its 7 days are over, so a line that failed never leaves us with nothing.
  - What is lost: the largest size is made once more from itself, so it is a little less sharp than before. Keeping every size locked instead would keep that, at up to 71 MB in many files for each case, where a case has one place and one copy today. A wrong lock is rare, so we take the simple way.
  - A clip that comes back as `sent_back` or `taken_down` is made again in the same way, so its creator can still play it, and staff can put it back.
- **The creator reads** `We're checking this clip`, as for any post that our AI took aside, with nothing that hints at why.
- **A stream has no file.** It is locked the way words are, by `openCase()` with facts: the place, the channel, the game and the times. **Not its title**: that is Twitch's or Kick's, kept 24 hours at most.
- **`childsafety` is above `creators` in the layers**, so `creators` never calls it. Its new file `fan-clips.ts` reads and moves posts through the barrel of `creators`, and where a deletion or a purge has to lock first, the route or the job hands it the function.

**`uploads` stays shut until all of these are there:**

1. **A matching service** that knows pictures and videos already on record. Our AI is asked about harm to a child, but that isn't the same check. The owner has been told of two and has to apply: IWF's Image Intercept, which takes videos, or Microsoft's PhotoDNA, which takes pictures, so stills. It goes in front of the look, in `run.ts`, as a port of its own with `off` and `fake`. That is one small unit, about 400 lines, once one of them says yes.
2. **The Privacy lines** about fan clips and about what a lock keeps, and `POST_LOCK_SINCE` with them.
3. **The looks are on**, with OpenAI's key, and have run on makers' clips for their 28 days, so their mistakes are known.
4. **The owner's yes to the cost** (section 3.8).

Streams by anyone under 18 stay shut too: nobody can look at a live stream before others see it.

### 3.7 Music, and other people's videos

- **Our AI can't hear music.** `gpt-transcribe` writes down what is said, and nothing else. So music is not checked before a clip shows. What there is: the line on the post step, the report `It's someone else's`, one press to take it down, and strikes. **Whether that is enough is question 5**, and the owner's page of the AI looks promised a person for it.
- **A second model could listen.** OpenAI has one that hears music, at about 1 cent a minute: about $30 a month at 100 clips a day, more than the whole limit. It could say that there is music, not whose it is. We don't recommend it.
- **A report for "It's someone else's"** goes to the reports queue. A clip taken down for it can bring a strike with Slice 8's reason `copied`.
- **Game sound is fine**: the clip is of a game whose maker lets clips be posted. A game with music its maker can't share is that maker's to turn clips off for, and the switch says so (proposed): `Turn this off if your game's music can't be shared.`
- **A copyright owner who isn't a member** needs an address to write to. US law protects a service only when, among other things, it has one, and a person registered to receive it. Neither exists, so both are on the "fan clips" card (section 15).
- **A game's right to be shown** in others' clips is the maker's yes, in the maker agreement. It says nothing about fan clips today; new words are the owner's (Gate 6). Fan clips start **on** for every game, as the mockup draws. Makers are told in their inbox before `uploads` opens, so each has had time to turn them off.

### 3.8 What it costs

| | One clip of 60 seconds | 100 a day, for a month | 10,000 a day, for a month |
|---|---|---|---|
| Encoding: about 5 minutes on the size in use | $0.011 | $33 | $3,300 |
| Looking: 60 stills, and a minute of sound | $0.006 | $18 | $1,800, which is 72 times the $25 limit |
| Keeping: its sizes are about 71 MB | $0.0013 a month | $4 more **every month**: about $47 a month after a year | $320 to $394 more every month: about $4,700 a month after a year |
| Containers that work all day | | one, for 8 to 9 hours | about 35. There are 3, for makers too |
| Sending it to viewers | $0 | $0 | $0 |

Estimates, from Cloudflare's prices above, the sizes `ladders.ts` makes, and the AI looks' own estimate of $0.003 for 30 seconds. A4 measures a real one. If every clip used all its 10 minutes, encoding would be about $66. In local and previews it is $0, because both are fakes.

**This design is made for 100 a day and not for 10,000.** Four things stop us long before that, and each is on purpose:

1. **The 100 a day** (section 3.5): the next clip is refused before it is sent.
2. **The $25 a month for our AI**: at $0.006 a clip and nothing else to look at, it ends at about 140 a day.
3. **One line**: about 290 a day at 5 minutes each, and 130 if each took all its time.
4. **What is kept adds up.** It is the one cost that grows when nothing else does, since no clip is ever deleted for its age.

To go past 100, the owner raises the first two together. Past about 250, it also takes more containers and their money, and a rule for old clips that nobody watches. None of that is built or asked for here.

**The $25 a month is a hard limit for all looks, and $18 of it would be fan clips.** With 1,000 busy people the rest takes about $5, so it fits, with little to spare. The day's 100 keeps it there: raising that number means raising the $25. **Opening `uploads` is new spend**, so it is on the owner's card.

### 3.9 Deleting

- **The creator deletes a clip at once**, with no question and no Undo, as the owner ruled. The row stays with no words and no file, so a report, a mark or a paid line still points at something. The files go once the answer has gone. **What our AI looked at stays for the sweep**, unless nothing of the post was ever sent: a look that said harm can still wait for its lock, also of a clip that another took the place of. **The sweep (A8)** takes every folder whose number isn't its post's `round`, and that one too once the post is `deleted` or has no `cameAt` any more, each once no look and no lock of it is open. **One stays**: the number that `uploads` stands at, while the post takes a file, as that upload can be ending just then.
- **What nobody sent goes after 24 hours**, by the hourly sweep (`clearUnsent`): a draft whole, counted from when it was made, and of a new clip in the place of one sent back or failed only the new file, counted from when it was here. That post keeps its state and its words.
- **A clip that is being looked at can be deleted too.** Its stills are kept until that look is over, as `keepTaken()` does for a maker's file, so harm in it still reaches the owner. The post stays `deleted` whatever the look says.
- **A locked one can be deleted by its creator too**: it is gone for them, and the row of 3.2 keeps that they did.
- **A clip under an open report can be deleted**, and the case closes by itself, except one whose report says it could harm a child. That one is locked in the same commit, by the lock that whoever calls `deletePost` hands it. The creator sees it gone, as soon as any other: that lock writes rows only, its file is copied once the answer has gone, and the hourly job tries again a copy that failed. Then the owner answers. **Closing the account does the same**: the purge first locks every clip and stream with such a report that nobody has answered, and only then deletes (section 8.2).
- **Taking a clip down** needs one person with `reports`. It can be put back.

### 3.10 Reports

- **Anyone signed in can report** a clip or a stream, once each, and change what they said until a person has answered it. **Somebody whose report was answered can still say once that the post could harm a child**: an answer about something else must not stop that. So a person can have two open reports of one post. Changing the other one to say the same is refused by the key, and they read `You already told us this could harm a child. We're looking at it.` (proposed). The reasons are the report card's own, with `It's someone else's` among them. A stream's report also links to the place's own way to report, since only they can end it.
- **They go to the reports queue that is there** (`/staff/reports`), as one case for each post (`#report1.clip`): the post, blurred and silent until pressed, each reason and note with no reporter named, what our AI said of it, and how many reports came from accounts made today or from one address, as drawn. Then `Leave it up`, `Take it down` with a reason, or `This could harm a child`. Strikes are Slice 8's.
- **Taken down, the creator can ask once for another look**, by a different person, as with any other post: an `Appeal` with the subject word `fan_clip`, in `/staff/reports/look-again`. While the owner is alone, they look again themselves and it is marked `done alone`.
- **Once for each decision, not once for each clip.** `Appeal` has one row for each `subjectKind` and `subjectId`, and `subjectId` names the decision (`keepAppeal()`), so no table changes:

| What was decided | `subjectId` | Unit |
|---|---|---|
| a person took it down | the post's id and `downAt`, `<post id>.<milliseconds>`, as `postDecision()` has it for a post. `downById` says who pressed, so somebody else answers | A9 |
| our AI sent it back | the clip's own id (section 3.13). There is no first person, so anyone may answer | A13 |

  So a clip that was sent back, asked about and shown can be asked about again when it is taken down. So can one that is taken down a second time, as with any post today.
- **The count never acts.** Nine accounts from one address are a sign about the reporters. The one exception is invariant 5's: a *harm report*, one that says a post could harm a child (a reason of its own, proposed words `It could harm a child`), hides the post until a person has answered, once for each post. Someone can misuse that to hide a clip for a while, or to end a live stream. That is the safer mistake, and it has an end.
- **The guard, the same for clips and streams: once one of a person's harm reports is answered `Leave it up`, none of their others hides anything**, those already waiting among them, until one of theirs is found right, which is the post taken down or locked. So the newest answer to any of a person's harm reports decides, and filing several before the first answer gains nothing after it. `hiddenBy` works this out each time it is asked, for `canSee()` and for the on-air call alike, and nothing is stored, so a post comes back by itself. Those reports still wait for a person, at the top of the queue, and a clip under one is still locked and not deleted (3.9). Someone with many accounts can still hide a creator until each account has had its first answer; the case shows how often this creator's posts were hidden that way before.
- **On a stream, a harm report that hides holds all the creator's streams and not one post**, whether it is about the live one or an old one. While it hides, no new stream post is made for that channel or for their other one, and one that is live is hidden with it. So changing game, stopping and starting again, unlinking, and the other place don't bring it back. The hold ends when no harm report hides them any more. After `Leave it up`, the next call from the play page shows the stream again. Their fan clips aren't touched.
- **A stream can be taken down or locked like a clip**, live or over. It leaves the feed, the game page, the profile, `/c/` and people's saved lists, and its players don't count (section 7.4). **Its creator's channels are then stopped**: no new stream of theirs shows until someone with `reports` presses `Let streams show again` on that case. The press answers for that stream alone. When another of theirs still stops them, the case says so (`Another one of theirs still does, so none of their streams show yet.`, proposed), and the line that their streams are back (`streams_on`) goes out only with the last. This is the only place where a channel waits for a person, and only after something was wrong.
- **A wrong call is put right in the reports too.** When a post is put back after another look, or the owner says that a locked one isn't harm, the reports that were closed as `taken_down` or `locked` by that become `left_up`, in the same commit. So a false harm report doesn't count as one that was right. When it was answered stays as it was.
- Reporters read `Thanks` and nothing about the outcome, as for games.

### 3.11 Making a clip small in the browser: `mediabunny`, not approved

A phone's minute can be over 95 MB, and sending it is the slowest part. `mediabunny` could make it small before it goes up. **It is a new dependency, so it needs the owner's yes, and nothing here waits for it.**

Read on 2026-12-24: version 1.66.8, licence MPL-2.0 (we may use it as it is; changes to its own files would have to be shared), nothing else needed when it runs, only the parts that are used are packed, and its `Conversion` does the work with the browser's own WebCodecs. So what it can do depends on the browser, and it can ask first (`canEncode…`).

**What we do without it**, and this is what gets built: a stream of up to 95 MB, going up while the words are written, and every size made on our side. A clip over 95 MB is refused with `Make it shorter or smaller, then try again.` (proposed).

**What a trial must show**, on a branch that never merges, with the repository's samples and three clips filmed for it:

| It must show | To pass |
|---|---|
| **Who it works for** | iPhone and iPad Safari, Chrome on Android, and Chrome, Edge, Firefox and Safari on a computer, each on a real device. Two of the three kinds of phone and tablet at least |
| **Time** | From picking a clip to the last byte sent, on a phone with 10 Mbit/s up: at most half of today's way, for a minute of 1080p. A phone that is slower at it goes the plain way |
| **Quality** | The same clip through our encoder, made small first and not: side by side at 1080 and 720, Opus can't tell which is which |
| **It stays right** | Length to within half a second, turned the right way, with its sound in time, from MP4, MOV and WebM, 30 and 60 pictures a second, and HDR |
| **Place and time** | Neither is in what is sent |
| **Weight** | None of it in the feed's first load (`tests/support/first-load.ts`), and what it adds to `/studio/creator/post`, loaded only once a clip is picked: under 60 KB compressed |
| **Memory and heat** | A clip of 95 MB on a phone with 3 GB doesn't close the page |
| **A clean way back** | Any error, a browser that can't, or more than 60 seconds, and the clip goes up as it is, with no question |

Our own encoder measures and makes every size either way, so nothing depends on what a browser says. If it passes, it is one unit of about 400 lines in `PostSteps.svelte` and a module of its own. **We recommend the trial, after the first ten people have posted**: only then do we know whether the upload is what they wait for.

### 3.12 A person's look, only if the owner says yes

**Not built, and nothing leans on it.** Question 1 asks the owner. If the answer is yes, it is one unit, A13, of about 600 lines:

- `unsure` leaves the clip in `waiting` and makes an `AiFlag` with the kind `fan_clip`, which is the card staff already have in `/staff/held`. It is blurred and silent until pressed. `Put it in the feed`, or `Send it back` with one of the drawn reasons: `Music we can't use`, `It isn't this game`, `It's someone else's video`, `It isn't OK for kids`, `It's too blurry`, and `It shows who you are` (proposed).
- `Ask to look again` on a sent-back clip, once for each clip that is sent, as an `Appeal` (section 3.10). It doesn't use up the ask that a take-down has.
- Nobody answers for their own clip. An older answer never wins: each names the state it saw, and gets `409` if that moved.
- One constant, `PEOPLE_LOOK_SINCE`, turns it on. Off, `unsure` sends back, as above. A clip that nobody looked at for 3 days is sent back, so none waits for ever.

What it doesn't have, whatever the answer: a rule that someone's first clip always waits for a person, and a room of its own.

### 3.13 What `fan_clip` has to teach the looks and the lock

Today `clip` is a maker's clip in a game, and the code leans on that in about twenty places. **`fan_clip` isn't added to `FILES` or `GAME_FILES`**: whatever is in those is looked for in a game, belongs to its maker, and is seen by a person anyway. So each place gets a line for it. Read at h19.

**A clip has an id of its own: `<post id>.<round>`**, from one function, `clipIdOf()` in `creators`. A post can get a new clip. `AiLook`, `AiCall` and `ChildSafetyCase` go by that id, and so does the ask about one that was sent back. By the post's id alone, `keepTaken()` would keep the first clip's copy for the second.

| Where in `looks` (A6) | Today | For a fan clip |
|---|---|---|
| `KINDS`, `rulesFor`, `rowsFor`, and `stills` in `lookAt()` | only `clip` is pictures in order, with what is said | the same, with the questions of 3.4. Whether its writer needs help isn't asked, as for `clip` |
| `postOf()`, `holdPost()`, `read()` | a file is found through its game, and its stills under `clips/` | its post, only while it is `waiting` with that `round`, and its stills under `fan/`. Under 18 only while `young` is open |
| `claim()`, `lookAtRows()` | only the hourly run takes a clip, never one after somebody's answer | the same, and `lookAtClip()` takes just the one it was asked for |
| `lookAtRow()` with no money | a clip waits, because the free checker takes no video | the same |
| `mayPayFor()` | a maker's files share 30 a day | a count of its own, 10 a day. Section 3.5 lets a person send 5, so nobody honest meets it, and a maker's own clips don't use it up |
| **`giveUp()` and `closeOld()`** | **the row closes and nothing else happens, as a person sees the clip anyway** | **nobody else sees it. In the same commit the post goes from `waiting` to `failed` as `ours`.** That holds for a day with no answer (25 hours, `WAITS_MS`), a call that was wrong, stills that are missing, and one too many a day |
| `askStaff()` | no card for what is in a game | no card, until section 3.12 |
| `wantFiles()`, `dropClips()`, `clipsWithLook()` | find new clips, and stills to delete, by keys under `clips/` | the row is made when the sizes are (3.4). The stills and the sound go when the look is over |
| `lockSeen()`, `handOn()` | pictures and files have a lock of their own, and **everything else is locked as words** | `lockFanClip()`, from `waiting` or `failed`, and `lockTaken()` when the post is deleted or has another clip by then. As words, its file would stay where it is |
| `judge()` | a question is about harm, a brake or a trick | one more use, `wrong`, for `other_game`: `bad` from 95, and nothing under it (3.4) |
| `tidy()` | an answer stays past its 90 days only while a case about words is open | also while a case about that clip is |

| Where in `childsafety` (A7) | Today | For a fan clip |
|---|---|---|
| `keepTaken()` | packs all the stills for `clip`, and keeps only the first for any other kind | packs them all |
| `takeAway()` | deletes the sizes only for `clip` | deletes the sizes and the poster |
| `open()`'s `pageGone` | goes by the game, and for any other kind by the person's page as a maker, which a creator may not have | whether its creator deleted it |
| `returned()`, `putBackMissing()` | put a missing file back when a picture's check or a game still has it | when the post has that `round` and `encodedAt` is empty (3.6). By today's two checks, never |

`isClipKey()` and the folder of the sizes in `ladders.ts` know only `clips/`, and learn `fan/` in A4.

## 4. Streams

### 4.1 Linking a channel

The creator presses Link Twitch, says yes on Twitch's own site, and comes back (`#c-link`). We ask only for who they are. We keep the place, its id for them and their name there; **no token is kept**, so there is nothing to refresh, lose or check each hour.

- **The words before they go** say what they agree to (proposed): `We show your live stream on Ruken, beside the game you're playing, with your name and how many are watching.` That is the permission Twitch's and Kick's terms ask a site to have.
- **Each trip out has a one-use row** with a random state, a proof (PKCE), the person's session and ten minutes to live. The way back deletes that row before anything else, so it works once; with another person's session, twice, or late it links nothing. **The place puts a code in the address of the way back. That code, the state and the proof never reach a log or an error report**: that route's address is written without its query.
- **One channel, one member.** `That Twitch is linked to another member.` One of each place for each member. For one that another member unlinked and that is still here: `You can't link that Twitch right now.` (proposed), and nothing about why.
- **It works at once.** Nobody at Ruken looks at a new channel first. What holds is Twitch's and Kick's own rules, that only someone who is 18 links one, a report, one press that ends the stream, and the switch. A changed name, which each answer about who is live carries, is simply the new name.
- **A stopped channel** is one whose stream was taken down or locked. None of that person's streams show until someone with `reports` lets them on again (section 3.10). **Unlinking doesn't wipe the slate**: linked again, or with the other place, they are still stopped, because the stop is a row of the person's own (`StreamsStopped`) and not on the channel's. **Each stream that was wrong is a stop of its own**, and they are stopped while any is open: letting them on for one never answers another that nobody has looked at. A stop doesn't end while its stream is locked.
- **Unlink** asks first, as drawn, then ends any stream and hides the channel everywhere, at once. **Its row stays for 7 days** (`CHANNEL_KEPT_MS`): the place, the id there, the name, and when it was linked and unlinked, and nothing else. Then the hourly sweep deletes it, and takes it and the time a stream began there off its streams. **It waits longer while a stream of that channel is locked, has an open stop, or has an unanswered report that it could harm a child**, and deletes it once that is over. So nobody streams something harmful, unlinks and is gone, and a second account can't wash off a stop. **For a closed account an open stop keeps the channel for at most 12 months** (`STOP_KEPT_MS`, 365 days after it was closed), as nobody is left to ask for it. Then the sweep ends the stop, with `system` for who (`STOP_ENDED_BY`), and the channel goes. A locked stream still outlives that. The same person can link it again at once, by a new yes; nobody else can until it is deleted. Before they press, the screen says (proposed): `We hide it now and delete it after 7 days. If a person still has to look at a stream of yours, we keep it until they have.`
- **A channel that its place no longer has** for 30 days in a row (`CHANNEL_GONE_MS`) is unlinked by the sweep, as if they had pressed. The days count from the first time the place said so, and any answer that finds the channel ends them. We ask only while its creator plays, so for somebody who stays away nothing asks in between.
- **A yes taken back on Twitch's side** must delete what we hold. How we hear of it is part of Gate 3: either their call to us, which needs an open address, or asking about each channel once a day. It counts as an unlink. **Whether each place's terms let us keep the 7 days then is checked before `streams` opens**; if not, such a channel goes at once, but for one that a person still has to look at.

### 4.2 How Ruken knows a stream is of a Ruken game

**The creator is playing it, on Ruken, at that moment.** That is the answer to `plan.md` line 719's first question. Twitch and Kick have no category for most Ruken games, a title can say anything, and Ruken already knows who is playing what.

1. The play page of someone with a linked channel calls `POST /api/creators/on-air` once its first "still here" message is answered, about 30 seconds after the start, and then every two minutes, with its session id and that session's token. Nobody else's page makes the call.
2. The server checks the token, that the session is theirs, that its last beat was attentive, and that the game takes streams.
3. It asks the place's port whether that channel is live. At most once a minute for each channel, whatever their tabs do: one update of the channel's `askedAt`, which only one call can win. **A call that loses uses the answer that is stored**: the open stream's start, title and count, so a second game gets its post without another question. What came of asking is a short word on the channel, `answer`: `live`, `not_live`, `grown_ups`, `unsure`, `gone` or `down`. With no open stream it changes nothing.
4. **Live**: it makes or refreshes one `LiveStream` post, for this person, this channel, this start time and this game. **Not live**: it ends an open one.
5. **A stream counts as live while it was seen in the last 5 minutes.** `canSee()` works that out from `seenAt` each time it is asked, and answers `ended` after that. So closing the game, closing the laptop or stopping the stream each end it within 5 minutes, and no job has to notice.

- **Changing game** ends the post for the old game and makes one for the new.
- **While a harm report hides their streams, none of this makes a post**, whatever the game or the place (section 3.10). The Creator studio says `Someone reported your stream, so a person looks at it first.` (proposed).
- **A stream marked for grown-ups** on Twitch or Kick isn't shown, whatever the game. On Twitch that is any of the channel's `content_classification_labels`, until the owner says which are fine, and never `is_mature`, which always says no. On Kick it is `has_mature_content`.
- **`Live on Twitch, but not on Ruken`** shows in the Creator studio with the reason, as drawn: `You're not playing a Ruken game that allows streams`. When the place marks the stream for grown-ups, the reason is that, from `answer`, and when it doesn't say: `We can't tell if your stream is for everyone, so it doesn't show on Ruken.` (proposed). It counts only while `askedAt` is under 5 minutes old.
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
  /** One answer for each id asked. `gone`: the place no longer has this channel. `down`: no answer, also when only this id was left out. */
  live(ids: readonly string[]): Promise<ReadonlyMap<string, Live | "not-live" | "gone" | "down">>;
  /** The channel's own page, and the player for a frame on `host`. No frame: the place's player isn't used. */
  pages(name: string, host: string): { channel: URL; frame: URL | null };
}
export type Live = { name: string; startedAt: Date; title: string | null; watching: number | null; grownUps: "yes" | "no" | "unknown" };
```

**No call rejects, and none takes longer than 5 seconds** (`PLACE_WAIT_MS`): a failure, a late answer and an id the place leaves out are each `down`. `streamsOf()` sees to it for every adapter, the fake's too, and makes a title of only spaces null and cuts a long one. Why it failed is written nowhere, since an error of a sign-in can hold its code.

**No answer has two meanings.** Twitch leaves an id out of its list of streams when that channel isn't live and when it is gone, and its adapter must find out which. `gone` ends the stream and sets the channel's `goneAt` if it is empty, and the Creator studio asks them to link again while that is set; the next answer that finds the channel empties it, and so does linking it again; `not-live` ends the stream only; `down` changes nothing. `unknown` for grown-ups is treated as `yes`, so it isn't shown.

`streamsOf(root, place)` hands out `off` in production and the fake elsewhere. The fake's sign-in is one page of ours that is `404` in production; a channel's name says what it does by its last word: `rosa` is live, and `rosa_ended`, `rosa_gone`, `rosa_grownups`, `rosa_unsure`, `rosa_renamed`, `rosa_untitled`, `rosa_missing` and `rosa_down` do as they say. It remembers nothing, so that a trip counts once is up to `ChannelAsk` alone. **Its player and its channel page are ours too**, so no preview, test or story ever loads anything of Twitch's or Kick's. What Twitch's real player does in each layout is looked at once, by hand, before `playerHere` opens.

### 4.4 In the feed, and Watch here

- **In the feed** (`#fresh.live`): the game's own clip, the creator's face and name, `LIVE`, `1.2k watching`, Like, Save, Repost and Share, `Play`, and `Watch here`. Nothing from Twitch loads.
- **`Watch here`** opens the viewer (`.live.watch`). Before Twitch's player loads for the first time in a visit it says (proposed): `Twitch plays this, and may keep cookies on your device.` with `Watch here` and `Open on Twitch`. That page isn't loaded, and none of its cookies are set, until they press. **`playerHere` shuts all of this**; then the button is `Watch on Twitch`.
- **The player** is the address the port gives, in a frame. The fake gives our own page. Twitch's adapter, when it comes, gives `https://player.twitch.tv/?channel=<name>&parent=<our host>&muted=true&autoplay=true`, and Kick's gives none. The frame has `allow="autoplay; fullscreen"`. It is never covered and never smaller than 400 by 300. While it is open, toasts, the consent question and the pad's hints sit below it, not over it. It starts without sound where the browser lets it start; elsewhere Twitch shows its own play button.
- **Under 400 wide** there is no player: `Watch on Twitch`, and `Turn your phone sideways to watch here.` (proposed). Turned, it appears.
- **Around it**: Back to the feed, the creator, Follow, the game by its maker, Play, `Open on Twitch`, and `Report this stream`.
- **The viewer asks Ruken every minute** whether it's still live. Ended: `Rosa's stream ended`, `Thanks for watching. Moss Runner is one tap away.`, and Play. Won't load: `This stream won't play`, with Try again.
- **Kick** is the same card with `Watch on Kick`, and no viewer.
- **A saved or shared stream that ended** (`.live.ended`): the game's clip, `Rosa was live on Twitch · ended 2 hours ago`, Play, and `Watch on Twitch`, which leads to their channel. A stream that faded was ended by nobody, so its card counts from when it was last seen, `seenAt`.

### 4.5 What we keep of a stream

The title and how many watch are the place's data. They are cleared within an hour of the stream's end, by the hourly sweep, and after 24 hours at most, and never sent to an AI, a maker's numbers or pay. A stream taken down or locked keeps to the same 24 hours, as the terms say, so a case about one has the place, the channel, the game and the times, and no title. What stays is ours: this person was live, from when to when on Ruken, in this game, on this place. When it began there goes with the channel, since it leads back to it.

### 4.6 Under 18

Twitch and Kick let 13 to 17 stream with a parent. Ruken's rule is that nobody sees a young person's page but their friends, and a live stream is a face and a voice nobody can check first. **So linking waits for 18**, until the owner says otherwise. They read `You can link a stream when you're 18.` (proposed). Watching isn't limited beyond the game's own age, and both players stay links or behind a press.

### 4.7 The switch

`live_streams` on `/staff/set-up` turns every stream off with one press (A12), and `fan_clips` does it for uploads (A9): "Fan clip uploads" stops new ones and leaves what is up. Each comes back on with one press and `Sure?`, as drawn. Each is a `StaffSwitch` row with a new name.

## 5. Where they show

### 5.1 In the feed

- **For you.** The ranker's page comes first and unchanged, and **the first page of a visit comes without posts**, so what loads first is what loads today. **Posts are asked for at the person's first move**, when they go on from the first clip: `GET /api/feed/posts` with the page's seed and its games, in the order they are on the screen. The answer says which post goes after which clip, and the screen puts them in. Every later page brings its posts in its own answer, by the same function, `postsForPage()`.
- **Where they go**: after every fifth clip, at most one post, from a game on that same page and not the one beside it. A live stream before a fan clip; each creator once a page; and a post already shown in this visit is dropped by the screen, or a small set of posts would come round on every page. **Nothing moves under the person**: a post goes in only after the clip that comes next, so one that arrives late, or whose place has gone by, waits for the next fifth clip or doesn't show.
- **Which one** is picked by the page's own seed, so Back and a second load show the same. The ranker, its cursor and its contract don't change: the post is added after, and its key is `c.<post>~<the clip before it>`, which no other item can have.
- **So someone meets their first post after five clips**, and not after the whole first page, which has every live game once, up to 50. What it costs is one more request for each visit in which somebody goes on, after the first clip is playing. While nothing of `creators` is open, the page's answer doesn't say that there are posts to ask for, and no request is made. If the answer doesn't come, the feed goes on without posts, and nobody is told.
- **Followed** also shows posts by people you follow, from the last 30 days, at most 20, newest first.
- **`/c/<post>`** opens the feed with that post first. A post you can't see is `404`, the same page whatever the reason. **Every answer under `/c/` carries `x-robots-tag: noindex`**, whoever the creator is, and none is in the sitemap. Its link preview shows the game and `A fan clip on Ruken` (proposed), and never the creator's name or picture.
- **Marks.** Like, Save and Repost on a post are its own, in `CreatorMark`, and not the game's. Follow follows the creator. Saved, Liked and Reposts on your page list posts beside games. A post that is hidden leaves those lists and comes back with it.
- **More** has the drawn rows: `Report this clip`, `Not interested`, and `Stop showing Rosa's clips` or `streams`, which is the mute that exists.
- **`Watched 2,310 times`** is a count for each day with no names. The posts' module sends one call when a post has played for 3 seconds. **`184 tapped Play`**, beside it, is counted in the same way: the module sends one call when Play is pressed on the post, and `PostDay` adds one for that day. It says how often, not how many people, and nothing about who. Neither count buys anything, so faking one is worth nothing: pay goes by 7.2, which doesn't read them. The mockup says `2,310 people watched it`; people would mean keeping who watched what.

**What it costs the first load.** Measured on a copy of the feed's four files, built with the app's own bundler:

| | Script, compressed | Style |
|---|---|---|
| Loaded first, for everyone: the pulse, a hook for posts, `from` on Play, marks by post. **Not in it: the question at the first move**, a few lines more, which B7 measures | +396 bytes | +77 bytes |
| Loaded only when a page holds a post: `CreatorInfo`, the viewer, the calls | 3,070 bytes | 466 bytes |

- **The rule: at most 700 bytes more on the first load** for this whole slice, under `FEED_SCRIPT_LIMIT` (128,000 bytes), which never goes up. About 1,490 were free on 2026-12-22, before money and the store were in. B2 measures again before it starts and may use 200, and B7 the rest. If less than 700 is free, the slice's share is what is free less 200, and B7 moves more into the posts' module. `feed-budget.pw.ts` holds the total, and each PR prints the difference.
- **How the posts' module stays out of the first load.** The test counts late scripts too, so waiting isn't enough: nothing may ask for it. The first page has no post, and only an answer that is asked for after the person's first move can name one. The module is loaded by `import()` in that answer's handler, and only when it names a post. The clips go on meanwhile, and the posts go in when the module is there. It isn't preloaded, and it isn't in the list `src/lib/ui/ahead.ts` fetches early. If it doesn't come, the page shows without its posts. A test opens `/feed` with posts waiting, plays the first clip, and fails if any script of `creators` or `/api/feed/posts` was asked for; then it moves on once, and the first post is after the fifth clip. `/c/` and Followed may start with a post and load it at once; they aren't the page the limit measures.
- Twitch's player is never part of the feed's own weight.

### 5.2 On a game's page

`#ruken.fans`: who is live now, then the newest fan clips, 12 at most, and `Post a fan clip`. With none: `No fan clips yet`, `Post the first one.` The maker sees `Fan clips and streams are on for your game.` and `Change`. With the switch off the tile is gone for others, and the maker sees that it's off. The tile loads after the page, like its neighbours. "All fan clips of a game" has no drawn page, so there is no `See all` (section 14).

### 5.3 On a profile

- **Fan clips** and **Streams**, two tabs, there only for someone who has posted or linked. Yours show their state; others see only what they can open.
- **Live now**: a ring on the face, a mark on the tab, and the stream on top, for as long as 4.2 says they are live.
- **Links** to their channel, in a row under the name, as drawn (`.strms`). The profile's own links stay as Slice 7 built them.
- **The switch Member, Maker, Creator** (`.vsw`) isn't there today: Slice 7 built one page with everything on it. So a creator's things are two tabs on that page. Section 15.4 says why the switch isn't built here.
- **Fan clips come first and need no stream** (B9); `Streams`, `Live now` and the links come with the streams (B12).
- **Someone under 18**: friends see the Fan clips tab. Anyone else sees the page as it is today, and a clip of theirs in the feed shows the nickname with no picture and a page that says no more than now. No clip count is shown to strangers.

### 5.4 The maker's switch

`#live`'s `In the feed` card, on `/make/<game>`: **`Fan clips and streams`**, one switch for both, as drawn. Off asks once (`#fanq`), then hides at once every clip and stream of that game; `Off. The 12 clips are hidden and streams don't show. Turn it on and they show again.` Clips that wait for a look stay there and pass into hiding. Creators get no notice of it: their clip's page says that the game doesn't show it, and not why. **`Playing now`** is the second switch, off at first.

The game's maker can press either, and the last press wins. Each switch is one row or none, `FanClipsOff` and `GamePulse`, and says nothing of who pressed. When a maker leaves and a live game passes to Ruken, its `GamePulse` row is deleted in the same transaction, as nobody could turn it off after them.

## 6. Playing now

In `src/features/play/`, which has the beats: `playing-now.ts` and its query in `repository.ts`.

- **The number**: different people with an attentive beat in the 3 minutes that end 10 seconds before the last five-minute mark on the clock (12:00, 12:05 and so on), in this game. The 10 seconds are for a beat that was on its way at the mark: it can't change an answer already given. Staff, the game's own maker and testers don't count (`PlayBasis`). A tester's play of a free game is saved as `free_game`, so a play that began before the game was out doesn't count either. Everyone who plays is signed in today; once Ruken's own games are played with no account, those plays have no person and don't count here until somebody decides how.
- **It is rounded down**: to ten, and from 1,000 to a hundred. So 312 people show as `310 playing`, read as `About 310 people playing now` (proposed).
- **Off until the maker turns it on.** Then it shows beside the game's name in the feed, on a clip, a fan clip or a stream: a small mark and the number.
- **It hides under 10, for everyone.** The mockup hides it when nobody plays. A small number tells on people: a game with one regular would say when that person is playing, and the Privacy page says "Only friends can see what you're playing now". **The maker's own card says `Fewer than 10` there**, in the Studio's own words for it, and the same rounded number above.
- **Watching it can't follow one person.** Beats are only ever added, so the count at a mark is the same whoever asks, from whichever server and however often: there is no fresher number to compare with. It moves at most once in 5 minutes, by whole tens. When it does cross from 9 to 10 and back, it says that somebody came or went among ten people and not who. What is left is in the risks.
- **One count for each Worker at each mark, for every game at once**, kept in its memory until the next. It reads back from the newest beat by the primary key, so it costs what was played in the last 4 to 9 minutes and not in the day, and then looks up each open play. No new index is made. Measured on a busy Mac at its worst moment, a second before the next mark, on a day of 51,105 plays and 1,025,420 beats: 48,941 beats and 1,442 plays read, in 45 ms. That is more people at once than ten thousand who each play an hour in a day. It was before each play also looked up its game, by its primary key, to leave out testers of a free game. The test holds the rows to a limit and only prints the time, as no page in the feed waits for it. Never waiting makes a page fast and not the query, so if that day ever takes more than 100 milliseconds on the Mac, B1 stops and says so. What would help then is an index on a table that exists, which is the owner's to allow.
- **Later, one server counts for the others.** Today every server counts just after each mark. With about 10,000 people playing at once that is about 360,000 rows on each, so from there one server should save the count of a mark and the others read it. It isn't built, as nothing needs it yet.
- **It never holds a page up.** The first page after a mark starts the count in the background and takes what is known when it is ready. The count has a connection of its own, so it takes none of the page's four, and it goes on when the page has answered. If the count isn't in by then, that page has no number and the next one does.
- **The maker's switch is never kept.** Each page reads it with the game it already reads, so off is off on the next page anybody opens.
- **The maker's card** is on `/make/<game>` for a game that is out or has its day, and not while the game waits or is off. The `PUT` answers `{ pulse }`, which is what the card says from then: `off`, `few`, the number, or null when it couldn't be counted, or not within a second.
- **Back shows no number.** The feed keeps its clips for Back, and not how many were playing, as that may be old or its maker may have turned it off.
- **A journey can't wait for a mark**, so `DELETE /api/test-sink/playing-now` has the server count again. It is a `404` in production, like the texts beside it.
- It counts for nothing: not in the ranker, not in pay, not in the maker's numbers.
- **It stores nothing about people**, only that a game has it on, so what its gate waits for is the owner's yes to the picture and the words.

## 7. Creator pay

### 7.1 The deal a studio makes (`/studio/money/creators`)

- **How much**: Off, 5%, 10%, 15% or 20% "of what your games make". **Between clips and streams**: 70 and 30, half and half, or 30 and 70. These are the drawn choices, and the database allows no others.
- **It comes off the top, before shares**, so everyone who shares the studio's money gets a little less. So everyone must agree, by Slice 10's rules for a change of shares: everyone in the split now, and everyone in one that is agreed and hasn't started (`splitsOf()`). **That is the one approval this slice keeps, because it is other people's money, and it is asked only when the deal changes.** Asking is the asker's own yes. A maker with no split decides alone. **After a no, the studio can't ask about the pool again for 7 days**, the days that Slice 10 has for shares (`QUIET_DAYS`). There they are only for someone who doesn't share yet. Everyone who is asked about a pool shares already, so here they are for them all, or one person could be asked every day until they give in. The screen says from which day. Money (`/studio/money`) opens for everyone an open question names, and the question is its first row. Someone who doesn't share yet sees the question and no amount.
- **It starts on the 1st of the next month**, by the server's clock in Chicago. Turning it off is the same kind of change: `Off from 1 January. Creators keep what they earned until then.` A month that has begun never changes. If a studio agrees twice in one month, the last one counts.
- **One question about money at a time for a studio.** While new shares are being asked, the pool can't be, and the other way round, because each asks people to agree to a sum the other would change. Both take the ledger's lock before they look, as `askForShares()` does today. **What is agreed and hasn't started shows on the other's question**, so nobody says yes to a sum they can't see: a question about shares says `From 1 January, 10% goes to the creator pool first.` (proposed), and one about the pool names the shares that start then.
- **What people answered is kept only as long as it counts**, as Slice 10's `forgetAsks()` has it. In a question that everyone said yes to, the answers stay: they are why the pool runs. In one that was taken back, a no is deleted when its 7 days are over, and a yes, or no answer at all, after the day of the question. **A question with a no in it stays open**, so whoever said it can still change their mind.
- **Every open question ends 7 whole days after the day it was asked, whatever was answered**: one of 10 March ends as 18 March begins, at the hourly job's next run. If only a no could end one, the others would know from its end that somebody said no, and with three people who it was. An open question so never holds a no that may not be kept any longer, and a no that came later keeps its own 7 days after the end. Whoever says no late has less time to change their mind, and that is the price.
- **The maker, and only the maker, reads for 30 days that their newest question is over**, as with shares (`ended`, by the same `isJustOver()`), or they would miss a no that came and went while they were away. The words never say why (proposed): `Your last question is over. It changed nothing. A question ends after 7 days, when you take it back, or when someone in it can't be asked any more.` To the others it is gone, as after a take-back. Only the maker reads that new shares are being asked about (`shares`): not everyone who reads this page is in that ask.
- **Somebody who was asked today and didn't answer isn't asked again before tomorrow**, as with shares: `askPool()` answers `today`. Somebody who did answer can be asked something else the same day.
- **Someone whose share ends with this month because they leave isn't asked**: they have nothing left when the deal starts, and a closed account can't answer. While someone who keeps a share is closing their account, the pool can't be asked about (`leaving`), as shares can't.
- **Everyone can see it.** The split page's drawn first line, `First, 10% goes to the creator pool, for creators whose fan clips and streams bring players. What's left is shared:`, shows when there is a pool. It is a percent, never an amount.
- A studio's games are one deal, not a choice for each game, as drawn. **The money is still shared game by game.**

### 7.2 Who counts as a player brought

The owner's rule is real players who tapped Play and then played 15 minutes. The mockup adds that they were new to that game. In full:

1. **They tapped Play on a post.** The Play button carries the post's id to the play page, `/play/<game>?from=<post>`. The server takes it only if this person can see that post now, and it is of this game. **The id lives through signing in, joining and the age check**: most people a clip brings aren't members yet. One function, `playAddress()`, makes that address, from the game, the id when it looks like one of ours, and `checked=1` for the way back from an age check. The play page puts it in `next`, the Play on `/join/done` and `/join` opens it, the age check comes back to it, and the feed's own Play uses it when someone is signed out. **Nothing else in an address is passed on**, as an age checker adds its session and its answer to it. The fake check takes `/play/<game>` with those two words as it takes `/g/<game>`, and nothing else. While `brings` is shut the id isn't read, and each of these addresses is what it was before. Nothing is written until the game opens for them.
2. **They play it as a member, and had never opened that game before**: a playtest or a play of a free game writes no row, also when a member plays it, as neither moves the makers' pool. A member on the free beta does. And no session of theirs in it is older than the one just started. A row that was swept away uncounted doesn't make them new again, because sessions are kept. Not the creator, not the game's maker or anyone who shares that studio's money, not staff. **And never for one of Ruken's own games**: those are free, stay out of the makers' pool, and share nothing with creators.
3. **They played it for 15 minutes on days that count**: the `PlayDay` seconds of Slice 10, on days covered by a payment of theirs. So only paying members count, the same ones whose play moves the makers' pool. Someone on the free beta counts from the first day they paid for, if that is within 30 days of the tap. The 15 minutes have to come within those 30 days too. **A payment that stands given back covers no days**, so someone who took their money back and pays again counts by the new payment, if they play 15 minutes on its days.
4. **One payment covers the day, even when two could.** Two payments can cover the same day; Slice 9 tests it. Of those that aren't given back, the one with the earliest `periodStart` counts, and of two that start together the one with the lowest id, as `store/months.ts` picks between longer payments. It is picked before anybody asks whether its fee is known, so a late fee can't change which one it is. So a player is read once, and it is always clear whose limit (7.3, step 5) they use up.

- **One player counts once for a game, ever**, for one creator: the post they came from first. The database holds that.
- **Their month is the later of two: the one they reach 15 minutes in, and the one whose pool their payment went into.** They are nearly always the same. The second is later when a payment waited for its fee, or was for longer than a month.
- **They count at that month's final.** If the clip is down or the payment is given back just then, they don't, and can still count at a later final while their row is kept, which is 90 days, once that is put right. But a month in which the studio had no pool is never made up for: the maker hadn't agreed to pay for those players. Nor is one in which the creator or the player shared its money.
- **Nothing about this can stop or slow a play.** The row is written after the play has started, with no lock of money's. If it fails, the game still opens and the creator misses one player.
- **A link made by hand works like the button**: the page can't tell. It brings the same new, paying player, so it is worth the same.

### 7.3 The sum

One pure function, `shareCreators()`, for one month and all studios:

1. **What a game made** is its lines on the studio's statement: the makers' part of extras after fees and Ruken's 30%, its part of the makers' pool, and lost or reversed disputes on its extras. Not fans, not fixes, which belong to no game, and not what came back from creators, or the same cents would be shared again.
2. **The game's part for creators** is that times the percent, rounded down. A game that made nothing, or less, gives nothing. **All of these together are never more than the same percent of the studio's whole month**, rounded down: that is every line that `studioTotals()` answers, and neither `creators` nor `creators-back`. If they come to more, each is made smaller by the same proportion and rounded down, and they are nothing when the month is zero or below. What that leaves stays with the studio. So 10% never takes more than 10% of what the studio earned that month, and creators are never paid from money it doesn't have. It is one line in `partsOf()`, and question 4 asks about it.
3. **Clips' side** is the drawn percent of that, rounded down; streams' side is the rest. A side that brought nobody gives its part to the other. If neither did, all of it stays with the studio.
4. **Each side is shared equally by the players it counts**, so a creator's part goes by how many they brought.
5. **Two limits on what one payment brings, ever**: over all games and all months together, as percents of what it put into the makers' pool.
   - **One creator gets at most 40% of it.** At $9.99 that is $1.88 of $4.70 (`MOST_FOR_ONE_PERCENT`).
   - **All creators together get at most half.** That is $2.35 (`MOST_BROUGHT_PERCENT`).

   **A payment for longer than a month counts by one month's part** of what it put in, rounded down, once over all its months. It is a payment like another here: its size doesn't raise what one player can bring.

   Both are numbers in `creators.ts` that question 4 can change. **They have a number of their own, `CREATOR_RULES`**, and each `PlayerCounted` keeps it, as `MoneyIn` keeps the number of its rates. Once somebody was paid by them, other limits are the next number and the old ones stay beside them, so an old month can always be worked out again. For each payment the function is handed what `PlayerCounted` already holds against it for each creator, in every month, and what is left is the most its player can bring now. The first limit is asked first: if a payment's parts for one creator add up to more, each of them is made smaller by the same proportion. Then the second, over what that leaves for all of them. What is over stays with the studio. Section 7.5 says why there are two.
6. **One rounding rule: down, and a cent left over goes only where there is room.** A part that step 5 made smaller is kept in billionths of a cent, rounded down. Every player's part is rounded down. Then each creator's parts of one side are added up and rounded down, and the cents left on that side, up to the sum of its parts rounded down, go to the creators with the largest remainders, a tie to the lower creator id. What a creator got beyond their players' own cents goes on to those players, one cent each, the largest remainder first and a tie to the lower player id, **but only to one whose payment still has a whole cent left under both limits of step 5**. A cent that finds none stays with the studio. Games go in the order of their ids, clips before streams. `PlayerCounted` keeps each player's cents, so its rows add up to what the creator got, and no payment is ever over either limit, not by one cent.

   **A few cents can be missing, and that is accepted.** The studio keeps them, and nobody ever gets one too many. There are two reasons:

   - **A part that was made smaller is rounded down twice.** That can cost a creator one cent on each side of a game. One creator brings the same three players to three games that made plenty: they get $5.61 and not $5.64.
   - **A cent left over can find nobody**, because the payments that would get it are full. On one side of a game that is never more than one cent for each of the creator's players there whose payment is full. With the same 30 players in three games, 19 cents are left over in each. The first two games give theirs to the same 19 players, whose payments are then full. In the third only 11 players have room, so 8 cents find nobody. With one cent from rounding in each game, the creator gets $56.29 of $56.40.

The same inputs always give the same answer, and it adds up: creators' cents plus what stays is what the game made.

**One month, worked.** Slice 10's month (its section 2.4), with a pool of 10%, 70 and 30, at Pixel Fern. Member 3 came to Moss Runner from Rosa's clip and member 4 from Kai's; member 2 from Rosa's stream; member 5 came to Bog Bash from Kai's clip.

| | Cents |
|---|---|
| Moss Runner made: extras 638 and pool 1,540 | 2,178 |
| Its part for creators: 10%, rounded down | 217: clips 151, streams 66 |
| Clips, two players: Rosa 75.5 and Kai 75.5 | Rosa 76, Kai 75. The odd cent goes to the lower id |
| Streams, one player | Rosa 66 |
| Bog Bash made 822; its part | 82: clips 57, streams 25. No stream brought anyone, so clips get it all: Kai 82 |
| No player's parts are over 188 for one creator, or 235 for all | nothing is cut |
| **Rosa** and **Kai** | **142** and **157**, together 299 |
| Pixel Fern's statement was 3,235, and is now | 2,936 |
| Shared 85 / 15 | 2,496 / 440 |

And where the limit acts: a game makes $2,000.00 and one player was brought. 10% is $200.00. The creator gets $1.88 and $198.12 stays with the studio.

And where the studio's whole month acts: one game makes $100.00, and another loses $95.00 to refunds and lost disputes. The month is $5.00. 10% of the first game would be $10.00, which is more than there is. 10% of the month is $0.50, so creators share $0.50 and the studio keeps $4.50. **So creators get less in a month with many refunds, also those whose game did well.**

And over two months: someone pays $9.99 on 20 December, plays that game for 15 minutes on 25 December and another on 5 January, each brought by a clip. Both days are covered by the one payment, and both games made plenty. December gives its creator $1.88. In January the payment has 47 cents left for all creators. If another creator's clip brought them, that one gets the $0.47. If it was the same creator's, that one gets nothing, and the player is counted there at zero.

The mockup's own month comes out as drawn: $64.40, 26 players by clips and 12 by streams, and `rosaplays` with 11 by clips gets $19.07.

### 7.4 In the month's final, and what it posts

`makeFinal()` in `src/features/money/store/statements.ts` gains one step, `payCreators()`, between sharing the pool and writing statements, inside the same transaction and under the same lock:

1. Read every player whose month (7.2) is this one or an earlier one and who isn't counted yet, with their post, its state, and the payment that covers the day they reached 15 minutes. **Left out for good**: one where the creator, or the player, is that studio's maker or shared its money in the player's month; one whose month had no pool at that studio; one who reached 15 minutes after the creator's or the maker's last day. **Left out for now**: a payment given back; a clip or a stream that is taken down, sent back or locked, **or that has both `why` and `shownAt`, whatever its state**, since it was taken down before it was deleted; one that is hidden by a harm report on it until a person answers; a studio with no pool this month.
2. Add up what `PlayerCounted` holds against each payment, for each creator, over every month. Run `shareCreators()` with what is left of each. Write one `PlayerCounted` row for each player, with its cents. Its key is the game and the player, so a second one can't exist. **The maker is asked about apart from the shares**: a maker may have given all of theirs away, and still isn't paid for players of their own game. The database refuses such a row, and one row it refuses would stop the whole month.
3. For each player counted in an earlier final whose payment has turned since, ask `settlePlayer()` (7.5) what lines should have taken from the creator by now, and write the difference as one `CreatorLine`. **A line is written only here, in the entry that posts it**, so none ever waits, and none is dropped because somebody left in between. None is written when the creator or the maker is gone: nobody who has left is charged, and nobody is charged for them.
4. For each studio with a part to give or a line of step 3, one entry, `creators:<month>:<studio>`, of the kind `release`: Dr `studios:<month>`, Cr each creator's `maker:<id>:payable`, with those lines taken off. An amount below zero turns its line round.
5. Write each creator's `CreatorStatement` for the month, which the database then refuses to change.
6. The studio's own statement gets one line, `creators`, below zero, as drawn: `Creator pool · 10% of what your games made ($644.00)`. Opening it shows each game. When the whole month made it smaller (7.3, step 2), it says so there (proposed): `You lost money elsewhere this month, so creators get 10% of your whole month, not 10% of each game.` When something came back it gets `creators-back`. **A studio that had no line of its own this month, and gets something back, is added to the month's studios with that one line**: `studioTotals()` answers only studios with lines, and the cents would have nowhere to go. Then what is left is shared by percents as before.

Slice 10's checks stay as they are and still hold: `studios:<month>` ends at zero, the statements add up to what was shared, everything happens or nothing does, and the month goes final last.

**No account kind is new.** `JournalLine` wants a person's line to be `maker:<id>:payable`, and a creator's is. So one person who makes games, shares a studio and posts clips has **one sum owed, one $25, one payday and one payout**. That answers `plan.md` line 719's third question: the smallest creator payout is the makers' $25, over everything a person earned.

| Line on a creator's month (`#c-stmt`) | Key |
|---|---|
| `Moss Runner · 11 players by fan clips` | `clips:<studio>:<game>` |
| `Moss Runner · Fewer than 10 players by streams` | `streams:<studio>:<game>` |
| `Fewer than 10 players got their money back` (proposed) | `players-back` |
| `Fewer than 10 players' payments came back after all` (proposed) | `players-again` |

**A small count can tell on one person**, so it isn't shown. A creator who sent a clip to one friend and reads `1 player` knows that the friend pays for Ruken and played for 15 minutes. If the next month says `A player got their money back` for that game, they know that too. So, as Numbers and the pulse have it:

- **Fewer than 10 is `Fewer than 10 players`**, on every line. The statement itself keeps `few` and no number, so its page, its file, the API and the terminal can't say more than it does. Staff see the number, and don't write one under 10 in an answer.
- **The two lines for players who turned name no game and no studio.** There is one line for each way, with everyone in it together, and someone who turned in two games counts once. `CreatorLine` keeps each player and game, for the books and for staff.
- **The month so far is rounded down to tens**, as the pulse is. An exact number would move by one, and a creator with 14 players who sends the post to a friend would read 15 on the day that friend reaches 15 minutes. So it starts at `Fewer than 10 players`, on its first day and with nobody yet, and then says `10 or more players`, `20 or more players` (proposed). It is one number over all games and both sides, on the page, in the API and in the terminal. When it crosses a ten it still says that somebody came, and not who. **An exact number, from 10 up, is only on the final statement.**
- **The studio's page** (`#cpool`) has the same rule for all players, for clips, for streams and for each creator. When just one side is under 10, the other side's number isn't shown either, or taking it from the whole would give the small one away: `38 players · fewer than 10 from streams`. These counts are a game's, in a final month, and the page adds nothing up over games.
- **When any creator of a game has fewer than 10, nothing on its card can be used to work that number out.** The card then has no count of all players, of clips or of streams, because taking the creators' own numbers from it leaves the small ones. And it says of no creator what they got, because that divided by their players is what one player brought, and the game's money divided by that is all its players again. What is left is the game's money and how many creators it went to, which the studio's statement has anyway, and each creator's name, with their players from 10 up: `$64.40 to 6 creators`, `rosaplays · 11 players`, `Fewer than 10 players`. When every creator of the game has 10 or more, the card is as drawn.

**What can still be guessed, and we accept.** The amounts are people's pay, so they are exact, and they do tell something:

- A line at all says that at least one player came. Somebody who gave the post to one friend only, and gets a line, knows that it was them. Only paying nobody for so few would hide it.
- No player brings a creator more than $1.88 from a $9.99 payment. So $1.88 is one player or more, $3.77 is three or more, and an amount of exactly $1.88 is probably one. In the same way a game's money tells the maker the fewest players there can have been.
- **An amount can say that somebody was there first.** A payment brings one creator $1.88 at most, and all of them $2.35. So a creator who sent the post to one friend, and gets exactly $0.47 from a game that did well, can tell that another creator already got $1.88 by that friend's payment. $0.00 can say that it was used up. It doesn't say by whom, or in which game.
- When money goes back, its amount can match an earlier line: $1.74 for one game in November, and $1.74 taken back in December. With few players that shows which game it was, and with one friend, who.
- The maker sees what each game gave to creators. With one creator and a few players, that is that creator's pay.
- Two creators of one game who show each other their statements can work out each other's count.

None of these names anybody. To learn who it was, somebody must already know who got the link.

`What you earned` (`#c-earn`) shows the month so far as players, in tens, and not money, because the sum isn't known before final (section 15.4); **`Paid this year`**, as drawn; the last months; how they're paid, which is Slice 10's own page; and the held amount with its reason. While the payouts port is `off` it says `No money yet`. **It never names a player.** `Paid this year` is every payout that arrived since 1 January, and its line says `1 payment`, or how many. A payout is one sum for making, sharing and posting, so for someone who does more than post it says `For everything you do on Ruken` (proposed). The studio's page (`#cpool`) shows for each game what it paid, players brought, clips, streams and the top creators by name, since their posts are public, all under the rules for small counts above.

### 7.5 What each event does to it

| What happens | To creators | To the ledger |
|---|---|---|
| **A refund before that month is final** | that player doesn't count | nothing |
| **A lost dispute before final, reversed after it** | the player counts at the next final, if their row is still kept | nothing |
| **A refund after it** | what that player brought comes off the creator's next statement, in one line with everyone else who got their money back, and goes back to the studio it came from. If the creator then owes, it comes off later pay; nobody is asked to send money | a `CreatorLine` for each player and game, written and posted by the next final |
| **Either one, when the creator or the maker is gone** | nothing is taken back: nobody who has left is charged, and nobody is charged for them. *Gone* is a creator whose account has been cleared, or a maker whose last statement is final. A creator who has only asked to leave is charged until then, or their players could all be refunded in those weeks | nothing |
| **A dispute reversed after the maker is gone** | what a line took stays taken: the studio's money stays as posted, the creator doesn't get theirs back, and Ruken bears nothing new. That is at most $1.88 for each player, and it is the creator who is short. If it is the creator who is gone, there is nobody to pay | nothing |
| **They take their money back after they were counted, and pay again later** | not counted again: once for a game is once. Someone who took it back before they were counted can still count by the new payment | nothing |
| **Any of these before, during or after a hold** | the same end whatever came first: see `settlePlayer()` below | |
| **A lost dispute on a membership** | the same as a refund. If it is reversed, the opposite line at the next final, and only when a line took something back before. However often it turns, each final writes one line or none | the same |
| **A lost dispute on an extra** | nothing is taken from creators. That game made less in the open month, so its part for creators is smaller there, never below zero. The studio's whole month is smaller too, and that can make every game's part smaller (7.3, step 2). Reversed: larger | Slice 10's lines |
| **A clip taken down or sent back before final** | its players don't count then. If it is put back within the 90 days their rows are kept, they count at the next final | nothing |
| **A harm report hides the post at final** | its players wait while it does, and count at the next final after it stops, within the same 90 days | nothing |
| **A clip taken down after final** | the pay stays. If the play or the clip was fraud, a person can hold it | nothing, or a hold |
| **A clip locked**; **a stream taken down or locked** | as a clip taken down | the same |
| **The creator deletes the clip, or the maker turns clips off** | players already brought still count: the maker got them. No new ones. **One that was taken down first counts for nobody**, deleted or not | nothing |
| **A stream's creator unlinks, or their streams are stopped** | unlinked: as deleted, and one that was taken down stays so. Stopped: the stream that was taken down counts as such, and the earlier ones count as they did | nothing |
| **A creator on hold (7 or 30 days)** | posts hidden, so nobody new comes. What they are owed waits, as a maker's does | nothing |
| **A creator banned for good** | the same with no end. No rule takes the money; two people can call a part fake | nothing, or a hold |
| **A creator who leaves** | posts hidden at once. Players who reached 15 minutes by their last day still count at final. They are paid first, then deleted, by Slice 10's `mayGo()` and its 80 days | their last pay |
| **A player who deletes their account** | before final they don't count, as their rows are gone. After it nothing changes | nothing |
| **A creator under 18** | earns, sees it, and waits (7.7) | owed, not paid |
| **The maker, or someone in the studio's split, posts a clip of its game** | it shows, and earns nothing from that studio. The same for a maker who gave all their shares away | nothing |
| **The maker, or someone in the split, comes by a creator's clip and plays** | they don't count: whoever gets the studio's money can't bring some of it to a friend, or to themselves | nothing |
| **The split changes** | nothing: creators come off the top | the rest is shared by the new percents |
| **The pool changes or goes off** | from the next month. A player who came in December and reaches 15 minutes in January counts by January's pool, so not at all if it is off. One who reached them in December counts at December's final, whatever comes after | nothing |
| **The maker leaves** | the pool pays for that studio's games up to the maker's last day, and nothing after | as Slice 10 |
| **The makers' pool carries over, or is empty** | the game made less, so its part is smaller or nothing | nothing |
| **A yearly payment** | its player waits with the payment, as their hours do in Slice 10 (2.6), and counts in the month it reaches the pool. It counts by one month's part of what it put in, once over all its months (7.3, step 5). Nothing sells one yet | nothing |
| **A payment still waiting for its fee** | its player waits with it, and is not lost | nothing |
| **A month's final is undone half way** | no row of this slice is left | all or nothing |

**One function works out what should stand, so the order can't matter.** `settlePlayer()` reads four facts about one counted player: the cents they were counted at; whether their payment stands given back now; how much of them ended in a hold called fake; and **how much of that fake part did not go back to the creator, wherever it went**, to the studio or to the makers' pool. What lines should have taken from the creator is then:

- **given back**: their cents, less the fake part that didn't go back;
- **not given back**: the fake part, less the same. That is nothing, but where a line had taken the player off, the hold gave that part back, and the card company then turned round: the play was still fake.

The final writes the difference from the lines there are, `player_back` or `player_again`, and nothing when there is none. **A hold that ends as fake gives back only what a line has already taken** (7.6), and writes no line for the creator. Not "or will take": a line that hasn't been written may never come, because the maker can leave first.

| $1.88 counted in December's final on 10 January. No other line is posted before the next final unless it says so | The creator ends with | The studio gets back | The makers' pool |
|---|---|---|---|
| Refund on the 11th, hold on the 12th, fake on the 20th | $0 | $1.88, once | — |
| Hold, refund, fake; or hold, fake, refund | $0 | $1.88, once | — |
| Any of these, and the payment then stands again after all | $0 | $1.88: it was fake | — |
| Refund, hold, let go | $0 | $1.88, by the refund's line | — |
| The studio's month found fake, then the creator's hold, with a refund before or after it | $0 | — | $1.88, once |
| The maker leaves; then refund, hold, fake | $0 | — | $1.88, once |
| Refund, hold, fake; then the maker leaves before the next final | $0 | $1.88, once | — |
| Hold, refund, the line posted, the creator leaves, fake | $0: the line left them owing it, and the held part makes that good | $1.88, once | — |

**What the ends must be, said without that function**, so a test can check one against the other from the list of what happened alone. Take the last final at which both the creator and the maker were still there. If the payment stood given back then, the creator ends without any of that player's cents; if not, without what holds found fake, and nothing more. The makers' pool has each fake part that ended when the maker was gone or the studio's month had been found fake, and that no line had taken before. The studio has back everything else the creator lost.

**Accounts made to farm it.** The danger is new here: with a small number of players brought, one player could be worth a great deal. In the example of 7.3, one friend with a $9.99 account would have brought $200. **And it takes no false account at all**: a member who pays can open a second, free account, post a clip from it, and tap Play on that clip in a new game each month. "Not the creator" sees only that the two accounts differ. So:

- **The two limits in 7.3, step 5.** An account puts $4.70 in. It can bring one creator at most $1.88, and all creators together at most $2.35, over every game it opens and every month its payment covers. So the member with a second account pays $9.99 and gets back $1.88 at the most. Nothing is sent under $25, which takes them 14 months and $139.86. With more second accounts they get $2.35 between them, and each has to reach its own $25.
- **It adds to what the same account can already bring its own maker's games.** The owner chose V1's way for the makers' pool (2026-12-22): a member who played nothing has their money shared by everyone's hours. That is settled, and this slice doesn't open it again. What is open is how much creators add on top. For one $9.99 account in a month with 1,000 members:

| What it plays, 3 hours a day in each | One in ten members played nothing: with $4.70, and with $2.35 | One in four did: with $4.70, and with $2.35 |
|---|---|---|
| One game of its own | $9.36 and **$14.06**, or **$11.71** | $18.65 and **$23.35**, or **$21.00** |
| Five | $27.10 and **$31.80**, or **$29.45** | $71.29 and **$75.99**, or **$73.64** |
| Eight, which fills the day | $39.55 and **$44.25**, or **$41.90** | $107.75 and **$112.45**, or **$110.10** |

  The first number in each is Slice 10's, with no creators. The last is with both limits, and two creators or more; with one it is 47 cents less.

- **So the most is 40% of what a payment puts in for one creator, $1.88, and half of it, $2.35, for all** (question 4). 40% is the smallest round number that leaves an ordinary month alone: in the month the mockup draws, a player brings $1.74. A quarter, $1.17, would be safer still, and would pay `rosaplays` $12.87 there and not the $19.07 that is drawn. It doesn't close Slice 10's own gap, and no number here can: that one is held by the holds, by `Look at these first`, and by the pay that waits. The worked month of 7.3 and the mockup's come out the same with these limits as with none. They are two numbers in `creators.ts`. **It is built so, and `pool` stays shut until the owner answers** (section 2).
- **Their pay waits until the player can't take the money back.** A member may take back the payment for the days they are in, once in 12 months (Slice 9). Fourteen accounts that pay on 12 December could be counted on 10 January and refunded on the 11th, and leave a creator $26.32 to walk away with. So `owedNow()` in `store/payday.ts`, which the page, the list and the send all read, takes each counted player off what a creator is owed, **once at most** (`payWaits()`). Once the maker or creator is gone nothing waits. For one whose paid days aren't over, it is what still stands of them (not what is held or already taken off), given back or not. For any other, it is what the next final will take off if their payment stands given back, less any part still held, down to zero. `settlePlayer()` answers that, so the list and the final can't disagree. So someone owed $31.88, with one player of $1.88 refunded inside their paid days, is paid $30.00 and not $28.12. The $25 is asked after that. Someone who paid after the 10th or so is therefore paid for one payday later, and `What you earned` says so (proposed): `$1.88 of this comes on 15 February. Until then, new players can still take their money back.` It doesn't say how many
- **Why the pay waits and not the counting.** Counting a player only at a later final would break two promises: a studio that turned its pool off meanwhile did agree to pay for that player's month, and there would be no month left to pay it from; and the player would be paid by another month's percent. So the sum is made as before, and nothing of Slice 10's month changes.
- **What is left**: a card company can take a payment back long after its days are over, and so can a refund that Ruken's staff allow later. The line still comes off, but a creator who was paid and left doesn't pay it. That is at most $1.88 for each account, it takes fourteen to reach $25, and each needs a card company that sides with it. Slice 10 has the same hole for makers.
- **Who counts** already leaves out free accounts, people who know the game, and the creator.
- **`Look at these first`** on Payday gets two more plain queries over `PlayerCounted`. **New or refunded**: a creator whose counted players are, for more than half, accounts under 30 days old, or who had three or more players refunded. **Always the same few**: a creator with three or more counts in the last three final months that come from half as many people or fewer, such as one person in three games. A creator with 11 players in one game isn't on it, and somebody whose friends try every game they post may be, so it is a reason to look and never a reason to hold by itself. The card says `The same 1 person, in 3 games` (proposed), with no name.
- **A person can hold it**, next.

### 7.6 Held money

- **Holding, letting go and calling it fake use Slice 10's rows, rooms and presses**: one person holds, two decide, a fresh code, only what is still owed, and no press or command while `moneyOn(root)` says no. The hold is a `MoneyHold` with one `MoneyHoldPart`, the creator's. **Its `studioUserId` is the creator, never the studio, and its `gameId` is empty.** A row beside it, `CreatorHold`, says that it is about creator pay and names the studio the pay came from, and `CreatorHoldPlayer` says which players. If less than their sum is still owed, each player's part of the hold is smaller in proportion: rounded down, the cents left to the largest remainders, ties to the lower player id. `CreatorHoldPlayer` keeps each part, so they add up to the hold. A player's part is never more than their cents less what an earlier hold found fake, and a player in an open hold can't go into another.
- **So a creator's hold can't touch the studio, even through a reader that was forgotten.** Slice 10 reads a hold's `studioUserId` as "whose money is this", and here that is the creator. With the studio's id there, one hold on a creator would have taken the whole studio out of `Look at these first`, and named everyone who shares its money. What is left to get right is a creator who also makes games, and section 7.9 says it reader by reader.
- **It is one creator's pay from one studio in one month**, or from the players they tick there. The room shows how many players, how old their accounts are, and when each came. It is worked out from `PlayerCounted`, which has the cents.
- **Fake goes back to the studio it came from**, in the open month: Dr `held:<hold>`, Cr `studios:<open month>`, with a `CreatorLine` of the kind `fake`, that only the studio's statement shows, in `creators-back`. The creator's money left what they're owed when it was held, so it isn't taken twice. The owner's card says "it goes back to the makers' pool next month"; that was about makers' own pool money. A creator's pay came out of one maker's part, so giving it to all makers would make that maker pay for the fraud (question 8). If the maker is gone, it does go to the pool, and the line's kind is `fake_pool`. No statement shows that one. It is there because `settlePlayer()` must know how much of a fake part didn't go back to the creator, and nothing else would say so for each player.
- **A player is never taken back twice, whichever came first.** When a hold ends as fake, each player's held part goes back to the creator, in the same entry, **only as far as lines have already taken it**: what lines took for that player, less what an earlier hold gave back. That is all of it when a final has taken the player off, and nothing when none has, even if the payment stands given back that day. The rest goes on to the studio, or to the pool, and the next final takes only what is still missing, which is usually nothing. So a creator is never paid again for play that was fake, and never pays for it twice. It holds when someone has gone, too: with the maker gone, no line will come, so the part goes to the pool and not to the creator; with the creator gone, a line that was posted left them owing it, so their part makes that good and the studio doesn't get it a second time.
- **A hold on a creator's pay and one on the studio it came from.** While the studio's month is held, the creator's hold for that month can't be ended: the room says to answer the studio's first. If the studio's was fake, the creator's fake part goes to the makers' pool and not to that studio. It has left the creator either way, so no line takes it again. If the studio is found fake only after that part went back to it, the month it went back to is the one to hold.
- **A hold on a studio's month** (Slice 10) reaches only what the studio kept. When it is worked out from ticked accounts, their part of a game's money is made smaller by what that game gave to creators, read from that month's final statement and not worked out again, or sharers would lose money they never had. It never touches creators.
- **The creator reads why**, and can ask about the line. The studio reads nothing about it: its own month doesn't change. If the part was fake, the cents that came back are its `creators-back` line, which names no creator.

### 7.7 Under 18

The owner's rule is plain: "creators under 18 can earn and are paid like anyone." **They earn from the first day.** But no payout provider has said it takes someone under 18, and `payState()` in `pay-state.ts` answers `under-18`, where pay waits. So until Coinflow answers (question 3), what a young creator earned is shown and safe, and is paid when they can be or when they turn 18. Then one line in `payState()` changes. That answers `plan.md` line 719's second question: yes, by the owner's rule; how, by the provider's.

- They see it in Slice 10's words: `Your money is safe. We can't pay people under 18 yet.` (proposed there).
- **Once they may post (question 2), the post step says it first** (proposed): `If this clip earns money, we can't pay you before you're 18.` While the answer is missing, telling them after would be unfair.
- Deleting the account gives it up, and the card says so before they press, as Slice 10's does.

### 7.8 Asking about a line

As Slice 10's: `Ask` beside a line, 90 days, one answer, the same staff room. A creator's questions are a table of their own, `CreatorQuestion`, because Slice 10's points at a studio's statement. The room reads both.

### 7.9 Where it stands in Slice 10's code

Creator pay goes through Slice 10's books, months, holds, payday and leaving. It has no ledger, no sender, no list and no lock of its own. Read at `30361ce1`; paths are under `src/features/money/`.

| What | Slice 10's own | What this slice does to it | Unit |
|---|---|---|---|
| The sum | `partOf`, `shareOut` in `sums.ts` | `shareOut()`'s rounding is a function of its own, `roundParts()`, that `shareOut()` and `shareCreators()` both use, so there is one rule for the cents left over. `shareCreators()` is in a new pure file, `creators.ts` | C1 |
| One lock | `inLedger`, `lockLedger` in `store/ledger.ts` | Used as they are. A creator pool's question takes the same lock as `askForShares()`, so the two can't pass each other | C3 |
| Books | `postEntry`, `postEntries`, `ENTRY_KEYS` in `store/ledger.ts` | `ENTRY_KEYS` gets one word, `creators`. No new account, and `JournalEntryKind` keeps its values: the entry is a `release` | C5 |
| The month's final | `makeFinal` in `store/statements.ts`: `finalProblem` → `shareMonth` → `factsOf` → `studioTotals` → `shareOutStudios` | One step, `payCreators(tx, month, studios)`, between `studioTotals()` and `shareOutStudios()`. It answers the studios with their `creators` and `creators-back` lines on, **and adds a studio that has only `creators-back`**, so the check at the end (`studios:<month>` at zero, `release:` equal to the statements) holds as it is | C5 |
| A statement | `StudioMonth`, `MoneyLine`, `statementOf` in `month.ts` | Two line kinds more. `statementOf()` shares what is left by percents, unchanged | C5 |
| Which play counts | `reachedIn`, `earns`, `covered`, `stood`, `REACHED` in `store/months.ts`, used by `poolOf()` | Exported, not copied, so a payment counts for creators exactly when it counts for the pool. The games that `poolOf()` leaves out, its answer's `leftOut` (a set of ids and not a function), are left out here too, so Ruken's own (`CUSTODIAN` in `store/incoming.ts`) bring nobody | C5 |
| Money given back | `postRefunds`, `giveBack` in `store/incoming.ts`, `postDisputes` in `store/disputes.ts` write `MoneyBack` | Only read, by `settlePlayer()` in the next final | C6 |
| What someone is owed | `owedNow` in `store/payday.ts`. `peopleOwed`, `payeesOf`, `whoIsPaid`, `buildPayday` and `setAside` all come from it | One more subtraction there: `payWaits()`, what can still be taken back (7.5). So the page, the list and the send say one number | C6 |
| Sending | `askForPayday`, `sendNext`, `lookUpPayouts`, `payHour` in `payday.ts`; `setAside`, `settlePayout`, `tryAgain` in `store/payday.ts` | **Nothing.** A payout is one person's whole sum | — |
| Can they be paid | `payState` in `pay-state.ts`; `payWays` in `ways.ts` | Nothing, until question 3's answer changes `under-18` | — |
| Holding | `holdMoney`, `holdToEnd`, `endHold`, `studioMonth`, `gameMonth` in `store/holds.ts`; `stillOwed` in `holds.ts` | `holdCreator()` beside `holdMoney()`, with the same `MoneyHold`, parts and `hold:` entry, and the creator as its `studioUserId`. `endHold()` with a `CreatorHold` sends fake money by 7.6. `gameMonth()` takes off what the game gave creators. The readers of holds: the next table | C7 |
| Two people | `HOLD_ASKS`, `StaffAsk`, `StaffCodeApp` | Nothing | — |
| Leaving | `leavers()` in `store/leaving.ts`, which answers `mayGo` and `closeMoney`; `MOST_DAYS = 80` in `last-pay.ts`; `endAsks`, `hasMoreComing` | `hasMoreComing()` asks about players still to count; `endAsks()` takes back `PoolAsk` too | C8 |
| Shares | `askForShares`, `answerShares`, `endBlockedAsks`, `forgetAsks`, `splitsOf` in `store/shares.ts` | `askForShares()` refuses with a new problem, `pool`, while a pool's question is open, and the other way round. `forgetAsks()`, which the hourly job calls already, ends a pool's questions after 7 days and deletes their old answers too, and `QUIET_DAYS` is used by both | C3 |
| Questions and news | `askable`, `QUESTION_DAYS` in `questions.ts`, `moneyQuestions` in `store/questions.ts`; `moneyNews` in `store/news.ts` | They read `CreatorQuestion` and `CreatorStatement` as well | C10, C11 |
| Ruken's own cash-out | `rukenBooks` in `store/cash-out.ts` (on joined-two since `25eaa855`) | **Nothing.** It counts every `maker:<id>:payable`, so what creators are owed is never Ruken's to draw. C5's test says so | — |
| The checks | `countMoves`, `compareMonth` in `store/months.ts` | C5 proves that a month with creators passes both | C5 |

**Not all of these can be imported.** `shareMonth`, `factsOf`, `shareOutStudios`, `reachedIn`, `earns`, `covered`, `stood`, `REACHED`, `owedNow`, `owedBy`, `whoseHolds`, `hasMoreComing` and `endAsks` are private to their files today. The unit in the last column changes them where they are, or exports them.

**Who reads holds, and what each does with a creator's** (C7). "Skips" means that it leaves out a hold that has a `CreatorHold`.

| Reader | A creator's hold |
|---|---|
| `youngShares()` in `store/months.ts`, for `Look at these first` | **Skips it.** It takes a studio's games off the list when that studio has a hold, so a creator who also makes games would have their own games go quiet |
| `holdMoney()`, `studioMonth()` and `gameMonth()` | **Skip it**, when they ask whether a studio's month is held already and how much of it. A hold on what someone earned as a creator says nothing about the month of their own studio |
| `owedBy()` | Reads it, as the creator's month at the studio that `CreatorHold` names, beside the entry `creators:<month>:<studio>`. Never as money of the creator's own studio |
| `whoseHolds()` | Names the creator alone: nobody of the studio it came from, and nobody of the creator's own. **Who may end it is a rule apart**: someone on staff who is the creator, or who shares the money of the studio it came from, can't, since fake money goes back there |
| `endHold()`, when part of a hold stays for an account that is gone | The hold it makes for the rest gets its `CreatorHold` and its players too, or it would turn into a hold on a studio |
| `heldMoney()`, `holdsNamed()` | Show the creator's name, `Creator pay` and which studio it came from |
| `partsOf()` and `asksOfHeld()` in `store/statements.ts` | **Skip it**: it isn't on the statement of the creator's own studio. The creator's month (`/studio/creator/earned/…`) shows it, and asking about it writes a `CreatorQuestion` |
| `heldFor()`, `ownPay()`, `moneyNews()`, what is still owed and what waits for a payout, who has been paid, the staff's record | Nothing to change. They go by the person, and it is that person's money |

A test puts a hold on a creator who also makes games and shares a third studio, and asks each reader about all three studios.

## 8. Two at once, and leaving

### 8.1 Two at once

| Two of | What holds it |
|---|---|
| Two tabs starting an upload | the person's advisory lock; the second counts the first |
| A look's answer and a delete; two staff answering one report | an update that names the state it saw; the second changes nothing, and a person gets `409` |
| A look that says `fine` and a report or a press that locks | the same; if `fine` was first, the lock moves it from `shown` |
| The line's call for a look and the hourly job | `claim()` gives the row to one of them |
| A look that says harm and the end of its day | the post's row: it is locked from `waiting` or from `failed`, whichever it is by then |
| The encoder finishing and a delete | the encoder's write needs `making`; on a deleted post it writes nothing and the sweep takes the files |
| Two hourly runs, or a send and a run, putting one clip on the line | the line keeps a key once (section 3.3) |
| A new clip in the place of one that was sent back, from two tabs | each upload has its own number and folder; the later number stays. Post takes the person's advisory lock and names `sent_back` or `failed`; the second gets `409` |
| An upload that ends, and Post in another tab, a lock or a deletion | the post's row is locked first by each. An upload that comes second finds a post that takes no file, and deletes its own; a Post that comes second sends the clip that is here by then |
| A lock that is answered "not harm", and its creator deleting it just then | the post's row is locked first by each. If the delete was first, its row is there and the post goes to `deleted`; if the answer was, the delete finds a post that isn't locked and deletes it |
| Somebody on staff locking a clip, and its creator deleting it just then | the post's row, which both take before anything else of that person's, so neither waits for the other in a ring. Whichever is first, the clip is locked or deleted once, and its creator hears that it is gone |
| A report that a clip could harm a child, and its deletion or its creator's purge | the post's row is locked first by each. A report that is there when the delete looks locks the clip; one that comes after it finds nothing |
| Two tabs asking whether a channel is live | one update of `askedAt`, which one wins |
| Two people linking one channel | a unique key on the place and its id |
| A report that a stream could harm a child, and a new stream post for its creator | the post is made only if no such report hides their streams; one that slips in is hidden all the same, since `canSee()` asks about all their streams each time |
| Two play pages of one person on air | one open stream for each channel, by a partial unique index |
| A stream that starts and an unlink | the post, then the channel's row, is locked by each. If the unlink was first, the stream is refused; if the stream was, the unlink ends it too, or is refused |
| The sweep taking a channel away, and a report that a stream of it could harm a child, a lock of it or a stop | taking the channel off a post locks the post's whole row, which each of them waits for. One that was first keeps the channel; one that comes after finds the post without it |
| The sweep taking a channel away, and the same person linking it again | the channel's row. If the link was first, the sweep is refused and leaves it; if the sweep was, there is a new row |
| Two people letting a creator on again, each for one of the last two streams | the creator's advisory lock, so the second sees that none is left and sends `streams_on` |
| A stream that is locked and somebody letting its creator on again | the post's row is locked by each. If the lock was first, the stop stays open; if the other was, the lock adds a stop of its own |
| One player tapping Play on two posts | one row for a game and a player; the first stays |
| A change of shares and a change of the pool | the ledger's lock, taken before either ask's row, as `askForShares()` does |
| The last two yeses; a yes and a take-back; midnight between them | the ask's row; the month is read after the lock, from the database's clock (`clock_timestamp()`, not `now()`, which is when the press began to wait) |
| Two final presses, or final and a late refund | Slice 10's ledger lock. A refund that gets it first leaves the player out; one after makes a line in the open month |
| Final and a clip taken down | final reads the post's state inside its transaction. A take-down that commits first counts; one after changes nothing that was paid |
| Two finals, and one payment that covers play in both months | the ledger's lock: the second reads what the first counted, so the payment's two limits hold over both |
| A refund and a hold, in either order; a hold's end and a final | the ledger's lock, and `settlePlayer()`, which reads what stands and not what happened first |
| The payday list and a refund on a payment's last day | the ledger's lock: the list reads which payments stand given back in the transaction that works out each sum |
| Final and a purge of the creator | the ledger's lock: `closeMoney()` takes it, and asks again whether anything is still to come |
| A hold and a payout | Slice 10's: the ledger's lock, and only what is still owed |

**One order of locks.** Slice 10's stays: `User` (the purge only), the ledger, `StaffAsk`, `StaffCodeApp`, `PayRun`, `Payout`. This slice adds two kinds:

- A question's row, `PoolAsk`, taken after the ledger's lock, where `ShareAsk` is taken today. The last yes writes a version and takes nothing more.
- A post's locks: the person's advisory lock, the day's, then `CreatorPost`, then `FanClip`, or for a stream `LiveStream` or `StreamsStopped` and then `CreatorChannel`. `letChannelOn()` takes them so: the creator's advisory lock, the post, the stop. **Whoever writes to a post and to its clip takes the post's row first**: an upload, the encoder's answer, a deletion. A change of a clip's file or words takes the post's row by itself, in its trigger, so the other way round two could wait for each other for ever. Nobody but the purge holds one with the ledger. A look holds `User` and then the post, as it does for a review.
- **A lock of a fan clip takes the post before its creator's `MakerPage`**, and no `User` `FOR UPDATE` after the post. Today's locks hold the page first (`holdPage()`), and `deletePost` already holds the post when it calls its lock. The other way round a staff lock and a delete could wait for each other, the database would end one of them, and the creator's error would tell. So the `lock` that `deletePost` is handed takes neither of the two, every other lock of a fan clip (A7) takes the post first, and the purge (A8) takes a person's posts before their page.
- The purge has `User` and the ledger, then takes asks back and clears posts by plain updates in id order, without either advisory lock, **and before it rewrites the account's own row**. Until that rewrite, the rows other people's presses write about this person still go in, so a last yes or a staff answer that holds a row can finish and the purge waits for it, never the other way round.
- **Nothing on the play path, the feed or an upload takes the ledger.** No port is called while any lock is held.

### 8.2 Leaving

- **On asking to delete the account**, every post is hidden in that moment, because `canSee()` reads the account's state. Coming back within the 14 days brings them back.
- **`mayGo()` gets one more reason to wait**, in `hasMoreComing()` of `store/leaving.ts`: a player this creator brought had reached 15 minutes by the last day, in a month that isn't final. With the gate `pool` shut, or no such row, it asks nothing new and answers as before. **Pay that waits for a player's month to end makes them wait a payday longer**: 62 days at the most, and 93 if a payday is missed, which is past Slice 10's 80. So someone who is leaving is paid all of it on the last payday before their 80th day, whatever still waits, less what the next final would take off for a payment already given back. **If that payday is missed, they are not paid late by some other rule**: the account goes on its 80th day, the money stays owed to it with no name, and `/staff/money/people` lists it, as in Slice 10. The 80 is `MOST_DAYS` in `last-pay.ts`, and this slice doesn't move it.
- **`endAsks()` also** takes back an open `PoolAsk` that names them. **It ends the question first and deletes their answer after**, the other way round from its shares today: the database lets nobody be taken out of a question that is open, because the others' yeses would then agree without them. And `finish()` deletes the text of their questions.
- **The purge first locks** every clip and stream of theirs with an unanswered report that it could harm a child, before any file or row goes. Their posts have been hidden since they asked, at least 14 days, so no new report can come in between. The case stays open for a person's answer.
- **The purge then** deletes their clips' files and rows' words, marks, reports they made, notices, channels, streams' titles, and rows of players who haven't counted, on both sides. What was counted stays with ids and no name.
- **A locked clip or stream is not deleted**, and its row, its file and the row of its channel outlive the account. **The purge writes `LockedPostDeleted` for each of them, clips too**, those it has just locked among them. Without that row, `not harm` would show the clip of somebody who is gone. Once the owner says it isn't harm, the 7 days run and then all of it goes (`clearCases()`). A reported one stays. The Privacy line must say so (section 15).
- **The files go before the account does**, as today's purge has it, and only after `mayGo()` said yes.

## 9. Database migrations, rollback, purge and the preview seed

### 9.1 Migrations

Four folders, after `20261226090500_slice10_money_reads`, in Units A1, B1, A10 and C2, each with a schema file of its own but B1's, whose table is in `games.prisma`, so three authors never write in one. Only A10's needs a table of another, A1's `CreatorPost`. Each opens `BEGIN; SET LOCAL lock_timeout = '5s';`, ends `COMMIT;`, and only creates. A10's puts one trigger on A1's `CreatorPost`; the audit knows it by its name and lets no other one by. *Append-only* and *forward-only* are Slice 10's, by the same two SQL functions.

**`20261227090000_slice10a_clips`** (A1)

| Table | Columns | Rules in SQL |
|---|---|---|
| `CreatorPost` | `id`, `kind` (`clip`, `stream`), `creatorUserId`, `gameId`, `state` (3.2, and `live`, `ended` for a stream), `why?`, `createdAt`, `sentAt?`, `shownAt?`, `downAt?`, `downById?`, `lockedAt?` | starts as `draft` for a clip and `live` for a stream; forward-only on the moves of 3.2, a stream's own among them; CHECK a state fits its kind (a stream is `live`, `ended`, `taken_down` or `locked`, and a clip never `live` or `ended`); index `(gameId, state, shownAt)`, `(creatorUserId, createdAt)`, `(state, sentAt)`. Out of `locked` only to `shown`, `sent_back`, `taken_down`, `ended` or `deleted`. CHECK `downAt` and `downById` are there exactly on one with both `why` and `shownAt`. **When a stream ended is on `LiveStream` alone** |
| `LockedPostDeleted` | `postId`, `at` | primary key `postId`; append-only. Its creator deleted this post while it was locked (3.2). For clips and streams |
| `FanClip` | `postId`, `uploads`, `round`, `cameAt?`, `says?`, `failed?`, `type`, `bytes`, `width?`, `height?`, `durationMs?`, `sizes?`, `encodedAt?`, `tries` | made with the draft, before there is a file: `round` is 0 then, and `type` and `bytes` are what the browser said. Primary key `postId`; CHECK `round` never over `uploads`; CHECK `says` to 100 letters; CHECK `bytes` 1 to 95,000,000; CHECK `durationMs` 15,000 to 60,500; never for a stream |
| `FanClipSent` | `postId`, `round`, `at` | primary key `(postId, round)`; unique `(postId, at)`, so a post's `sentAt` names one clip; append-only; `round` from 1; index `at`. One row for each clip that was sent. It points at `FanClip`, so a stream has none either |
| `CreatorMark` | `userId`, `postId`, `kind` (`like`, `save`, `repost`), `at` | primary key `(userId, postId, kind)`; index `(postId, kind)`, `(userId, kind, at)` |
| `CreatorReport` | `id`, `userId`, `postId`, `reason`, `note?`, `madeAt`, `changedAt`, `closedAt?`, `closedAs?` | index `(userId, postId)`; two partial unique keys on the same, one where the reason is `child` and one where it isn't; partial index where open; partial index `(userId, closedAt)` where the reason is `child`, for the guard of 3.10; `closedAt` and `closedAs` both or neither; no change once `closedAt` is set, but for `taken_down` or `locked` that becomes `left_up` |
| `CreatorNotice` | `id`, `userId`, `kind`, `why?`, `postId?`, `gameId?`, `at` | index `(userId, at)`, and `at` for the 90 days; CHECK a `sent_back`, `failed` or `taken_down` one has its `why` |
| `FanClipsOff` | `gameId`, `at` | primary key `gameId`. No row means clips on |
| `PostDay` | `postId`, `day`, `watched`, `played` | primary key `(postId, day)`; CHECK both 0 or more. `watched`: how often it played for 3 seconds. `played`: how often Play was tapped on it. Counts, never who. A5 has the function that adds to them, and B7's command `watched` is the only caller |

**What may change with each move of `CreatorPost`.** `kind`, `creatorUserId`, `gameId` and `createdAt` never do, and nothing changes without a move:

| Move | May change |
|---|---|
| to `making` | `sentAt`, to the `at` of a row in `FanClipSent` that is newer than the last and has the `round` of `FanClip`, whose file is here; `why`, emptied |
| to `waiting`, `failed` | nothing. Whose fault it was is `FanClip.failed` |
| to `shown` | `shownAt`, the first time only, and only while the row in `FanClipSent` with the `round` of `FanClip` has the post's `sentAt`; `why`, `downAt` and `downById`, emptied |
| to `sent_back` | `why` |
| to `taken_down` | `why`, `downAt`, `downById` |
| to `ended` | `why`, `downAt` and `downById`, emptied |
| to `locked` | `lockedAt` |
| out of `locked` | `lockedAt`, emptied; `why` only to `sent_back` when there was none; `shownAt` only to `shown` when there was none |
| to `deleted` | nothing: it keeps what it was |

**What may change on `FanClip`, and when.** What was looked at is what people see, so the database holds the clip still too:

| What | May change |
|---|---|
| `uploads` | up, while the post is a `draft`, `sent_back` or `failed` |
| `round`, `type`, `bytes`, `cameAt` | together, while it is one of those, to a higher number, with nothing measured of the one before |
| `cameAt` alone | emptied, while it is one of those, for a file that was never sent |
| `says` | while it is one of those and the clip that is here was never sent, so in a draft, and later only with a new clip; and emptied once the post is `deleted` |
| `failed`, `width`, `height`, `durationMs`, `sizes`, `encodedAt`, `tries` | at any time: the encoder writes them while the state stands still. It names the `round` it worked on. `encodedAt` is set, emptied by a lock, and set again (section 3.6) |

**The type is in that list because it is the ending of the file's key**, and the words because they are looked at with the clip.

**Lists of words that can grow are text**, with a CHECK on their shape only (`^[a-z][a-z_]{1,31}$`), as `AiLook` and `AiFlag` have it, and the list is in `states.ts`. So A13, or a reason nobody has thought of, needs no migration:

| Column | Its words today |
|---|---|
| `CreatorPost.why` | what the looks say: `sexual`, `violence`, `hateful`, `scam`, `private_info`, `not_for_kids`, `other`; `other_game`; `unsure`; and what a person can pick: `music`, `other_game`, `copied`, `not_for_kids`, `blurry`, `shows_you`, the six of 3.12 |
| `CreatorReport.reason` | the six that are drawn: `other_game`, `not_for_kids`, `hateful`, `scam`, `copied`, `other`; and `child` |
| `CreatorReport.closedAs` | `left_up`, `taken_down`, `locked`, and `gone` for a post its creator deleted |
| `FanClip.failed` | `too_short`, `too_long`, `too_slow`, `unreadable`, and `ours` |
| `CreatorNotice.kind` | `shown`, `sent_back`, `failed`, `taken_down`, `streams_stopped`, `streams_on` |
| `CreatorNotice.why` | the post's `why` as it was then, or for `failed` the clip's |
| `CreatorChannel.place`, `ChannelAsk.place`, `LiveStream.place` | `twitch`, `kick` |
| `CreatorChannel.answer` | `live`, `not_live`, `grown_ups`, `unsure`, `gone`, `down` |
| `PlayerCounted.kind` | `clip`, `stream` |

What our AI said of a clip is in `AiLook` and `AiCall`, and what a person did is in the record, so no table of checks is needed.

**`20261227090100_slice10a_playing_now`** (B1): `GamePulse`, with `gameId` (its primary key) and `at`. No row means off.

**`20261227090200_slice10a_streams`** (A10)

| Table | Columns | Rules in SQL |
|---|---|---|
| `CreatorChannel` | `id`, `userId`, `place`, `placeUserId`, `name`, `linkedAt`, `askedAt?`, `goneAt?`, `answer?`, `unlinkedAt?` | unique `(place, placeUserId)`; partial unique `(userId, place)` where not unlinked; index `unlinkedAt` and index `goneAt`, each where it is set, for the sweep. CHECK an unlinked one has no `askedAt`, `goneAt` or `answer`. Deleted only once it is unlinked and no stream names it |
| `ChannelAsk` | `id`, `userId`, `sessionId`, `place`, `stateHash`, `verifier`, `until` | unique `stateHash`; index `until`; never changes. The way back deletes it, and the sweep one that nobody came back from |
| `LiveStream` | `postId`, `channelId?`, `place`, `startedAt?`, `seenAt`, `title?`, `watching?`, `endedAt?` | primary key `postId`; partial unique `channelId` where not ended; index `channelId`; index `seenAt` where not ended; index `endedAt` where it is over and has a title or a count, for the hourly sweep. Starts open, for a stream's post that is `live`, on a linked channel of that post's creator at that place. CHECK `channelId` and `startedAt` are there or gone together. Never deleted |
| `StreamsStopped` | `postId`, `at`, `userId`, `endedAt?`, `endedById?` | primary key `(postId, at)`; partial unique `postId` where not ended; index `userId` where not ended. Starts open, for a stream of theirs that was taken down or locked. Never deleted. `endedById` is who let them on again, or `system` when the sweep ended it (4.1) |

**What may change in a row of these, and when**, held by a trigger on each. Everything else in it never does:

| Row | Columns |
|---|---|
| a linked channel | `name`, `askedAt`, `answer`; `goneAt`, set and emptied and never moved |
| a channel that is being unlinked | `unlinkedAt`, with `askedAt`, `goneAt` and `answer` emptied; not while a stream of it is open |
| an unlinked channel | nothing, until the same person links it again: `unlinkedAt` emptied, `linkedAt` not before that, `name` |
| an open stream, while its post is `live` | `seenAt`, which never goes back, `title`, `watching` |
| a stream that ends, right after its post left `live` | `endedAt`, once; `title` and `watching`, only emptied |
| a stream that is over | `title` and `watching`, only emptied; `channelId` with `startedAt`, only emptied, once the channel is unlinked, and not while the post is locked, has an open stop or has an unanswered `child` report |
| a stop | `endedAt` with `endedById`, once, and not while its stream is locked |

**A stream's post, its row and its stop agree at COMMIT**, by `CreatorPost_stream_whole`, a constraint trigger on `CreatorPost` that waits until then. It reads the post as it is by then. A stream's post has its `LiveStream`, open exactly while the post is `live`. It has an open `StreamsStopped` when it is `locked`, and when that same commit took it down from `live` or `ended`. **Taking down or locking adds a stop only when that stream has none open**, as it can have one at a time: one that was taken down and is then locked keeps its own. So whoever moves such a post writes all of it in one transaction. Nothing else asks for a stop: one that somebody ends later, a post that is put back, before its stop ends or after, and the Owner's answer all go in. Closing an account ends a live stream with its row, and locks one with an unanswered `child` report with its row and a stop.

**What they can't hold**: a post that says it is a clip and has a stream's rows can't exist, but nothing says that a clip has its `FanClip`. And the 7 and the 30 days are the sweep's; the database holds only that a channel is unlinked before it is deleted.

**`20261227090300_slice10a_creator_money`** (C2)

| Table | Columns | Rules in SQL |
|---|---|---|
| `PlayerBrought` | `gameId`, `playerUserId`, `postId`, `at` | primary key `(gameId, playerUserId)`; `postId` a plain id; never changed, only deleted; index `playerUserId`, `postId`, `at` |
| `PoolAsk` | `id`, `studioUserId`, `percent`, `clips`, `state` (`open`, `agreed`, `taken_back`), `askedAt`, `endedAt?` | forward-only, and only `endedAt` changes with a move; `endedAt` exactly when it isn't open; at COMMIT one that is `agreed` has its `PoolVersion`; partial unique `studioUserId` where `open`; CHECK `percent` in 0, 5, 10, 15, 20 and `clips` in 30, 50, 70; index `(studioUserId, askedAt)` |
| `PoolAnswer` | `askId`, `userId`, `answer?` (`yes`, `no`), `answeredAt?` | primary key `(askId, userId)`; `answer` and `answeredAt` both or neither, and only they change; index `userId`. Added and changed only while the question is open, deleted only once it is taken back, and never once it is agreed |
| `PoolVersion` | `id`, `studioUserId`, `fromPeriod`, `percent`, `clips`, `askId`, `at` | append-only; unique `askId`; the same CHECKs; `fromPeriod` is after the month that `at` is in, in Chicago; index `(studioUserId, fromPeriod)`. At COMMIT its question is `agreed`, for the same studio, percent and clips, with at least one answer and every answer a yes. The asker's own yes is one of them |
| `PlayerCounted` | `gameId`, `playerUserId`, `creatorUserId`, `studioUserId`, `postId`, `kind`, `moneyInId`, `period`, `cents`, `rules`, `at` | append-only; **primary key `(gameId, playerUserId)`**; CHECK `cents` 0 or more; CHECK the creator, the player and the maker are three people; `moneyInId` is a membership payment of that player; `rules`, 1 or more, is the number of the two limits (7.3, step 5); `period` points at its `LedgerPeriod`; `kind` is text of the shape below; none into a final month; index `moneyInId`, `(creatorUserId, period)`, `(studioUserId, period)`. `period` is the month whose final paid for them |
| `CreatorLine` | `id`, `creatorUserId`, `studioUserId`, `gameId`, `playerUserId`, `period`, `kind` (`player_back`, `player_again`, `fake`, `fake_pool`), `refId` (a `MoneyBack` or a hold), `cents`, `at` | append-only; unique `(kind, refId, gameId, playerUserId)`; points at a `PlayerCounted` row, and `period` at its `LedgerPeriod`; CHECK `cents > 0`, the kind says which way; none into a final month; index `(gameId, playerUserId)`, `(creatorUserId, period)`, `(studioUserId, period)`; and the sums below. No page or file shows a creator `playerUserId`, or which `gameId` a line is about |
| `CreatorStatement` | `id`, `creatorUserId`, `period`, `document` JSON, `totalsHash`, `at` | append-only; unique `(creatorUserId, period)`; `period` points at its `LedgerPeriod`, as `Statement` does; none into a final month |
| `CreatorHold` | `holdId`, `studioUserId` | append-only; primary key `holdId`, a `MoneyHold`, whose own `studioUserId` is the creator (7.6). `studioUserId` here is the studio the pay came from; index `studioUserId`. At COMMIT the hold names no game, every part of it is the creator's, the two studios differ, and its cents are its players' together |
| `CreatorHoldPlayer` | `holdId`, `gameId`, `playerUserId`, `cents` | append-only; primary key the first three; CHECK `cents` 0 or more; points at a `CreatorHold` and a `PlayerCounted` row; index `(gameId, playerUserId)`; and the rules below |
| `CreatorQuestion` | `id`, `statementId`, `lineKey`, `userId`, `says`, `askedAt`, `answer?`, `answeredById?`, `answeredAt?` | Slice 10's CHECKs; only the three answer columns change, together and once; it can be deleted; index `(userId, askedAt)`; partial index where unanswered |

**What the database itself holds about a counted player's cents**, so that a mistake in code can't pay twice. Each takes the lock of the player's `PlayerCounted` row first:

- **A line** is about the creator and the studio its player was counted for. Its `refId` is a `MoneyBack` of the payment they were counted by: a refund or a dispute for `player_back`, and one that was turned round for `player_again`. For `fake` and `fake_pool` it is a hold that has them **and has ended as fake**, and those two together are never more than their part of that hold.
- **All lines of one player**: `player_back` less `player_again` is never below zero, and with `fake` and `fake_pool` on top never more than their cents. Every row of the tables in 7.5 fits in that.
- **A player goes into a hold** only while it is open, and only one on that creator's pay, from that studio, in the month they were counted. They are in no other open hold, and what holds found fake with this part is never more than their cents.
- **The two limits on a payment (7.3, step 5) are not here.** They are percents that the owner can change, and `shareCreators()` keeps them under the ledger's lock. Each row says by which number of them it was worked out.
- **Nor is who shares a studio.** The database knows the maker only, so `payCreators()` leaves out creators and players who share its money, and C5 tests both.

**For all four folders:**

- Twenty-four tables. States, the two kinds of post, an answer about a pool and the kinds of a creator's line are new enums, and the lists that can grow are text. **No existing enum gains a value**, so creators have notices of their own.
- Every foreign key is `ON DELETE RESTRICT` and on a new table. Staff columns and `refId` are plain ids. `PlayerCounted.postId` is a plain id too: a post's row outlives it, but nothing should depend on that.
- **Reused as they are**: `AiLook`, `AiFlag` and `AiCall` with the kind `fan_clip`, `ChildSafetyCase` with `fan_clip` and `words`, `Appeal` with `fan_clip`, `StaffSwitch` with `fan_clips` and `live_streams`, `MoneyHold`, `MoneyHoldPart`, `StaffAsk`, `JournalEntry` and `JournalLine`, the record. Each of those words is text in the database. Nothing is added to them.
- **An older Worker is unharmed while the gates are shut.** It knows none of these tables, and writes only what it wrote before. Once the pool is open that is no longer true, and section 9.2 has the order.

### 9.2 Rollback and its rehearsal

`tests/scripts/rollback/slice10a_creator_money.sql`, `slice10a_streams.sql`, `slice10a_playing_now.sql` and `slice10a_clips.sql`, run in that order, each in Slice 10's shape: one transaction, `ACCESS EXCLUSIVE` locks, a refusal that names the table holding rows, then the drops, with no `CASCADE` and no `IF EXISTS`. Dropping the foreign keys locks `User`, `Game` and the money tables for a moment, so it is run at a quiet time.

Each migration has a rehearsal of its own, `tests/scripts/slice10a-clips.pg.ts`, `-playing-now`, `-streams` and `-creator-money`, that follows `slice10-migrations.pg.ts` through its nine steps, so no two units share one. Z3 runs all four in a row:

1. Every migration before it, with rows in `User`, `Game`, `PlaySession`, `PlayDay`, `MoneyIn`, `MoneyBack`, `ShareAsk`, `SplitVersion`, `Statement`, `MoneyHold` and the journal.
2. The new file. Every earlier table's columns, constraints, triggers and rows are unchanged, but for the one trigger that A10 puts on `CreatorPost`.
3. The statement reader passes the file: creates only, each on a table the same file makes, and that one trigger by its name.
4. Each CHECK, unique key and partial index refuses what it should: 101 letters, a clip of 95,000,001 bytes, a stream in `waiting`, a pool of 12 percent, a second open ask, a second player for a game, a channel linked twice, a second open stream on one channel, one player's line written twice for one refund.
5. `UPDATE`, `DELETE` and `TRUNCATE` refused on each append-only table; each move 3.2 doesn't draw refused, for a clip and for a stream.
6. The Worker of the last merged Slice 10 commit still runs its own queries: a play, a final month, a share change, a purge.
7. The rollback refuses with a row in each of its tables in turn, and drops nothing.
8. Empty, it leaves the schema equal to step 1; the migration then runs again.
9. A held lock on `User` makes the migration fail within 5 seconds and change nothing.

**Once `PULSE_SINCE` has come, `GamePulse` can hold rows in production.** From then its rollback refuses there, and undoing it is the owner's word. The Worker goes back before the table does, always: from B1 on, removing the account of someone with a live game names the table, and once the gate is open so does every read of the feed. While the gate is shut the feed never names it.

**From Unit C3 on, the app reads the pool's tables with the gate shut.** `askForShares()` locks a studio's open `PoolAsk`, and the hourly job looks for old ones. So a release from before C3 has to be live before `slice10a_creator_money.sql` runs, or nobody can ask for new shares.

**Rolling the app back once creator pay is open.** A month that holds an entry whose name the running release doesn't know never closes: Slice 10's books refuse it on purpose. So the order is:

1. **First a release that knows it, with the pool shut.** All of C2 to C11 are in production, `creators` is in `ENTRY_KEYS`, and nothing posts one. Any release from here on is safe to go back to.
2. **Then the gate opens**, in a PR of its own that changes `CREATOR_POOL_SINCE` and the words, and no code.
3. **From then on, go back only as far as the release of step 1.** To stop creator pay, shut the gate and don't go back further: with the value null again no new question can be asked, and no new month is shared. What is in the books stays, is still owed and is still paid, and **the final step goes on for months that have such rows**.
4. If somebody does go back further, nothing is lost and nobody is paid wrongly: months stay open until a release that knows the entry is back.

The PR that opens the gate names the release of step 1 by its commit. The same holds for `uploads`: a release from before A4 would take a clip whose original is deleted for one that is gone, so once it is open, go back only to one that has A4 to A9.

### 9.3 What is kept, for how long, and what a purge does

| Rows | While the account lives | When the person is purged |
|---|---|---|
| `CreatorPost`, `FanClip`, `FanClipSent`, `LockedPostDeleted` | a draft not sent: 24 hours. The file of a new clip that was never posted, in the place of one that was sent back or failed: 24 hours from `cameAt`. A deleted clip: the row without words | one with an unanswered report that it could harm a child is locked first; a locked one stays, file and all, and gets the row that says it was deleted; every other: files deleted, words cleared, a clip's state `deleted`, a live stream's `ended`. One that was taken down keeps that it was: a clip its `why`, a stream its state |
| `AiLook`, `AiCall`, `Appeal` | as the looks and Slice 8 keep their own: an answer 90 days | kept with ids; an appeal's words cleared |
| `ChildSafetyCase` | as today: a mistake with nothing reported is cleared after 7 days | stays |
| `CreatorMark` | until undone | theirs deleted |
| `CreatorReport` | kept | theirs deleted unless it is open; then its note goes and it stays until the case ends |
| `CreatorNotice` | 90 days | deleted |
| `CreatorChannel` | until unlinked, by its creator or by the sweep after 30 days gone, and 7 days more; longer while a stream of it is locked, has an open stop or has an unanswered `child` report | unlinked, and then the same 7 days and the same reasons to wait. **What stays is the place, the id there, the name, when it was linked and unlinked, and the person's id with no name.** A stop has no end of its own, so for somebody whose stream was taken down that is until staff end it, and at most 12 months after the account was closed. When the Owner says that a closed account's locked stream isn't harm, that same commit ends its stop, unless the stream had been taken down before: nobody is left to ask for it |
| `ChannelAsk` | until the way back, or ten minutes | deleted |
| `FanClipsOff`, `GamePulse` | while the switch is so. Nothing about a person | stays |
| `StreamsStopped` | kept | stays, with the id and no name. An open one is ended by the sweep 12 months after the account was closed, but for one of a locked stream |
| `PostDay` | kept while the post's row is: counts for a day, never who | deleted with their posts, but for a locked one's |
| `LiveStream` | title and count: until it ends, 24 hours at most. Its channel, and when it began there: as long as the channel's row | the row stays: the place, and when it was on Ruken |
| `PlayerBrought` | 90 days, and longer only while a month it could count in isn't final | deleted, for the player and for the creator |
| `PoolAsk` | kept. An open one ends 7 whole days after the day it was asked | an open one is taken back; the rest stays |
| `PoolAnswer` | to a question that everyone agreed to: kept. To one that ended without: a no for its 7 days, anything else until the day after the question | the same. Theirs in an open one goes when it is taken back |
| `PlayerCounted`, `CreatorLine`, `CreatorStatement`, `PoolVersion`, `CreatorHold`, `CreatorHoldPlayer` | kept: they are the books | stay, with ids and no name |
| `CreatorQuestion` | kept | deleted, with its answer |

**The tables of money, column by column.** None of their columns holds a name. The only words a person wrote are `CreatorQuestion.says` and `answer`, and that whole row goes with the account that asked. What stays is ids, percents, cents, months and times: `PoolAsk.studioUserId`; `PoolAnswer.userId` with its yes, in a question that was agreed; the four ids on `PlayerCounted` and `CreatorLine`; `CreatorHold.studioUserId`; and `CreatorStatement.document`, which has ids and never a player. A staff member's id in `answeredById` stays when that member goes.

`/jobs/creators` does the 24 hours, the 90 days, the ten minutes, a channel's 30 days gone and 7 days kept, and the 12 months of a closed account's stops, counted from `DeletionRequest.purgedAt`, a thousand rows a run. **It takes one channel in each transaction**: the posts of its streams in id order, their stops, the streams, then the channel. So one that a report or a lock holds up keeps no other from going, and it waits for one post at a time, and deletes files left without a row under `fan/`. It never touches `locked`. **A8 ships the purge before any address can write a row it must clean**, but for the tables of money, which C8 adds. Open questions about a pool are ended, and their old answers deleted, by `forgetAsks()`, in the job that calls it today.

### 9.4 The preview seed

`scripts/seed-creators.ts` **(new)**, called by one line in `scripts/seed-preview.ts`, on accounts of its own.

- **Unit Z2**: two creators over 18 and one of 15; a clip in each state but `locked`, each brought there by its moves, as the database lets no row start anywhere else; one game with clips off and one with the pulse on; marks; a linked channel on each place, one stopped; a stream that ended. The clip files are the samples `scripts/sample-clips.sh` already makes.
- **Unit C12**: a studio with a pool of 10%, one final month with players counted, its creators' statements, an open ask and a held part, all through `postEntry()` and `shareCreators()`, so a wrong sum fails the seed.
- **It doesn't go stale**: nothing is seeded as live now, or in the current month. A journey that needs a live stream starts one through the fake.
- No journey presses Final, a hold or `This could harm a child` on the shared preview.

## 10. Feature architecture, layers, words, rules and security invariants

```text
src/params/place.ts                             new
src/features/feed/ClipInfo.svelte               the mark, drawn beside the name. No component of its own, as the feed loads it first
src/features/play/playing-now.ts, repository.ts the count, the maker's switch (GamePulse)
src/features/creators/                          new
  creators.ts            the server barrel
  creators.browser.ts    the feed's lazy module, and nothing else
  gates.ts               the six gates of section 2, and the table of routes behind them
  ports.ts, adapters.ts  Streams: streamsOf, and off
  fake-streams.ts
  states.ts              the moves of 3.2, the lists of words of 9.1, factsOf, canSee, hiddenBy: it reads no row
  limits.ts              the numbers of 3.5: pure
  files.ts               keys under fan/, the upload, deleting, the signed addresses
  samples.ts             the repository's three sample clips by size and SHA-256: all that is taken outside production
  posts.ts, marks.ts, reports.ts, notices.ts, channels.ts, on-air.ts, brought.ts, sweep.ts
  feed-posts.ts          which post goes where on a page: pure
  CreatorInfo.svelte, StreamViewer.svelte, FanTile.svelte
  store/                 every file here may use Prisma
    posts.ts, marks.ts, reports.ts, notices.ts, channels.ts, on-air.ts, brought.ts, settings.ts, leaving.ts
src/features/looks/                             fan_clip in ports.ts, questions.ts, repository.ts (postOf, read, claim, finish), run.ts (lookAtClip)
src/features/childsafety/fan-clips.ts           new: lockFanClip, lockStream, returnFanClip
src/features/money/creators.ts                  new: shareCreators, creatorStatementOf: pure
src/features/money/creator-pool.ts              new: the rules of asking and answering
src/features/money/store/creators.ts            new: payCreators, the reads
src/features/money/store/creator-lines.ts       new: settlePlayer, payWaits
src/features/money/store/creator-pool.ts        new: askPool, answerPool, poolFor, poolAskFor, dealsOf
src/features/studio/creator/                    new
  CreatorHome, ClipPage, PostSteps, StreamsPage, EarnedPage, EarnedMonth, GameCard (.svelte)
src/features/studio/money/CreatorPool.svelte, PoolAskPage.svelte     new
src/features/staff/ClipReport.svelte            new
src/lib/words/creators/, src/lib/words/creatordesk/   new: {en,index,shape}.ts each
cloudflare/encoder/durable-object.ts, src/lib/server/encoder.ts      one more method, line()
cloudflare/encoder/server.ts                    a length and a time limit, when the line asks for them
src/routes/jobs/creators/, src/routes/jobs/look-clip/   new
src/routes/media/fan/[post=id]/[round]/[file]/, src/hooks.server.ts     a good address is let by before the session is asked for
src/routes/api/feed/posts/                      new
```

**Every name this slice adds.** The files in the tree, and the test, story and seed files that sections 9 and 13 name; the tables of 9.1 and its enums; and the functions `canSee`, `factsOf`, `hiddenBy`, `seenPosts`, `gate`, `fileAddress`, `isGoodAddress`, `clipFileKey`, `startClip`, `takeClipFile`, `sendClip`, `deletePost`, `clearUnsent`, `takePosts`, `noticesOf`, `tellCreator`, `countPost`, `fanClipsToEncode`, `lookAtClip`, `lockFanClip`, `lockStream`, `returnFanClip`, `markPost`, `reportPost`, `answerReport`, `linkChannel`, `finishLink`, `unlinkChannel`, `letChannelOn`, `onAir`, `isLive`, `postsForPage`, `postForAddress`, `postsOfGame`, `postsOfPerson`, `broughtBy`, `playOfNext`, `playAddress`, `playingNow`, `sweepCreators`, `closeCreator`, `streamsOf`, `shareCreators`, `creatorStatementOf`, `payCreators`, `askPool`, `answerPool`, `poolFor`, `poolAskFor`, `dealsOf`, `settlePlayer`, `payWaits`, `holdCreator`, `isSample`, `clipIdOf`, `mayMove`, `afterLock`, `harmHides`, `fromLock`, `earnedBy` and `ClipEncoder.line`.

**What isn't on `main` yet**: everything of `src/features/money/` (on joined-two), and `src/features/looks/` with clips, `lockGameFile` and `lockTaken` (on h19). If one lands under another name, the unit that uses it follows the code.

### Layers

`LAYERS` in `tests/architecture.test.ts` gains `src/features/creators` after `src/features/sends` and before `src/features/feed`. `BARRELS` gains it. A2 writes both barrels whole. **An empty file behind a whole barrel doesn't type-check**, so A2 also writes each function they name: its real signature, and a body that throws `Not built yet`. The unit that builds one takes the stub's place. A stub is only ever reached behind a shut gate, and Z3 fails if one is left.

| Feature | May import (features) | Imported by |
|---|---|---|
| `creators` | `record`, `accounts`, `people`, `games`, `play`, `actions` | `feed`, `money`, `childsafety`, `profiles`, `inbox`, `you`, `studio`, `looks`, `staff`, routes |
| `money` | as in Slice 10, and `creators` | as in Slice 10 |

`childsafety` and `looks` are above `creators`. So `creators` never locks or looks by itself: the route or job that composes them hands it the function, as `src/routes/jobs/purge-accounts/` hands the purge `leavers()`.

The feed's own files import `creators` in two ways only: the server service through the server barrel, and the screen through `import("../creators/creators.browser.ts")` when a page holds a post.

### Words

`src/lib/words/creators/` for people, `src/lib/words/creatordesk/` for staff. `src/lib/words/en.ts` gains two entries, `310 playing` and its spoken form, since the pulse is in the feed's first load. Money lines go in Slice 10's `words/money/`.

### Architecture rules

1. The rule that only repositories reach Prisma names `src/features/creators/store/`. "Classifies every repository" lists it as "Posts through `canSee`; own drafts, marks and channels by person; staff by power".
2. Creators' tables, all thirteen, are asked only in `creators/store/`. A file of another feature that must is named in `OUTSIDE` with its reason: the looks, the lock and the money, and no other. In `store/`, every function that finds a post, a clip or a stream hands `canSee()` whom it was told of and uses the answer, or asks for `"reports"`. One that doesn't is named in `FOR_NOBODY` with its reason: an upload, the encoder, the look, the lock, the sweep, the final month, the purge. Taking an `asker` and not asking for them fails too.
3. The feed's first load has nothing of `features/creators`, `words/creators` or `words/creatordesk`. The module for posts and its words come only by `import()`, and `words/creatordesk` and `features/money` not even so.
4. `player.twitch.tv` and `player.kick.com` appear in no file under `src/` but a real adapter of `Streams`, and this slice has none. The viewer takes its address from the port.
5. The fake is imported only by `adapters.ts`, behind `root.auth.production`. The production-root test asserts `off` for both places, and every gate shut.
6. No file outside `adapters.ts`'s real ones, when they come, calls Twitch or Kick. No title or count of theirs goes into a look.
7. The table in `gates.ts` names every route of section 2 with its gates, and each handler there calls `gate()` for its own address before anything but the Origin guard, in one of the forms of `gateLines()`. A staff route asks its gate and then its power. What `NO_GATE` names is the other way round: one that asks a gate fails. The rule walks **every** file under `src/routes/`, `/api/v1` and `/staff` among them: one that imports `features/creators`, `money/creators`, `money/creator-pool`, their stores or their words, itself or through other files under `src/routes/`, or a file that lies in a folder of the table, is in the table too, or in a short list of pages that exist without them, each with the test that shuts its part, which must load that page. No other feature may pass on anything of `creators` but a type, whether by name, as its default or in an object, since a route could take it there unseen. **Nothing passes on the pool's files**, or a route could call `askPool()` through `money.ts`, a wrapper or another feature, and the rule would see nothing. Under `src/routes/` any file may import them, by their own path. Anywhere else only the money files in `POOL_USERS` may, today `creator-pool.ts` and `store/creator-pool.ts`, and every other file with `import type` alone. C5 and later units add their own files there, and never a barrel. `OWN_PATH` in `tests/architecture.test.ts` is the list of the pool's files: `src/features/money/creators.ts`, `creator-pool.ts` and `store/creator-pool.ts`. C5 adds `store/creators.ts`, and C6 `store/creator-lines.ts`. No word of `words/creators` is in `packages/ruken/`, `/help` or the sitemap while its gate is shut.
8. `PlayerCounted` is written once in `src/`, in `money/store/creators.ts`, by `payCreators()` inside `makeFinal()`, and `CreatorLine` once, in `money/store/creator-lines.ts`, by `settlePlayer()`, but for the `fake` or `fake_pool` line of a hold's end.
9. No file under `src/features/creators/` imports `features/money` or takes `lockLedger`.
10. A key under `fan/` is answered only by `/media/fan/`, for a good signed address or through `canSee()`; `/media/[...key]` answers none. `fileAddress()` takes the `SignedPost` that `canSee()` answered and not a post's id, so no address can be made without asking. Nothing but `states.ts` makes that, what `canSee()` is asked about, or a card with its answer in it: not by a cast, and not by copying one with a change. A key under `fan/` is handed to the encoder only through `line()`.
11. A fan clip moves to `shown` in three places only: a look's `fine`, `putBack` on a report or an appeal, and the owner's "not harm", which `returnFanClip()` hands to `fromLock()` in `store/posts.ts`. Unit A13 adds a fourth. A move that can't be read where it is written is refused too: another object spread into it, its arguments handed over, a key that is worked out, a write through a row beside it, or the table given to something else.

Each rule has a mutation that makes it fail.

### Security and privacy invariants

1. **Nobody but its creator gets a fan clip, its picture, its words or its existence before a look found nothing wrong**: not by page, feed, share, mark, search, API, terminal, or the file's own address. Staff see one only on a report. The owner alone sees a locked one, in its own room.
2. **A file follows its post.** Before it is shown: `private, no-store`, to its creator, and to staff with `reports` on a reported one, asked each time. After: `private`, at an address that is good for five minutes and for one reader, or asked each time; never public, never `immutable`. Hidden or taken down: no new address at once, and nothing opens or replays it after five minutes. Locked or deleted: `404` as soon as the files are gone, which is in the same press, and after five minutes at most when that has to be tried again. No address holds the original, the stills or the sound.
3. **A locked post is opened by the owner alone and deleted by nothing while its case stands.**
4. A clip is shown only after a look that said `fine`, or by a person who isn't its creator, or by the owner alone and so marked.
5. **No report count hides anything by itself**, so a crowd can't take a clip down. One harm report hides a post until a person has looked, once for each post: after a person has answered, later ones only queue. On a stream it hides all that creator's streams, and no new one shows meanwhile. Once one of a person's harm reports is answered `Leave it up`, none of theirs hides anything, those already waiting among them, until one is found right.
6. A person under 18 is never named beyond their nickname, has no picture on a post, and links no channel. No page under `/c/` is for search engines.
7. We hold no Twitch or Kick token, and no more than a title and a count for 24 hours.
8. Nothing of Twitch or Kick loads in a page until the person presses, never while `playerHere` is shut, and never outside production.
9. A creator never learns who watched, liked in private, or was brought. A maker never learns it either. Neither reads how many players were brought when they are fewer than 10, nor for which game players got their money back; 7.4 says what amounts can still tell. Staff with `money_hold` see account ages and times, and names only behind Slice 8's `WhyGate`.
10. A player is counted once for a game, for ever, by a key in the database. A payment brings one creator no more than 40% of what it put into the makers' pool, and all of them together no more than half, to the cent, over all games and all months.
11. Every cent a creator gets left that studio in the same entry, and no studio pays creators more than its percent of what its whole month made.
12. Nobody shares in a pool they had a say in: a creator in the studio's split earns nothing from it. A hold on a creator's pay never changes or names a studio, their own among them (7.9).
13. The on-air call proves the session by its token, tells only about the caller, and is limited to one question a minute to the place for each channel, whatever is sent.
14. Every command: strict Origin first, the gate, limits before the transaction, `private, no-store`, one `404` for all that isn't yours. Logs hold ids and counts, never a clip's words, a title or an amount with a person.
15. A creator pool's yes is every sharer's, and no person's yes counts for another. The owner alone at Ruken can end a hold or finish a month only as Slice 10 allows, and it says `done alone`.

### State attributes (`data-state`)

| Attribute | Values |
|---|---|
| `data-post` | `draft`, `making`, `failed`, `waiting`, `shown`, `sent-back`, `asked-again`, `taken-down`, `hidden`, `checking` (a locked one, to its creator) |
| `data-upload` | `empty`, `going-up`, `stopped`, `too-big`, `too-short`, `too-long`, `failed`, `done`, `break` (no look can run) |
| `data-stream` | `live`, `ended`, `starting`, `wont-play`, `too-narrow`, `asks-first` |
| `data-channel` | `none`, `asking`, `linked`, `on-air`, `not-here`, `stopped`, `taken`, `down` |
| `data-pool` | `off`, `on`, `asked`, `to-answer`, `changing`, `shares-asked` |
| `data-earned` | `none`, `so-far`, `month`, `held`, `under-18`, and Slice 10's `data-pay` beside it |
| `data-fans` | `empty`, `some`, `live`, `off-maker` |
| `data-pulse` | `shown` on the mark, which isn't there at all otherwise; on the maker's card `shown`, `few` and `hidden` |

### Keys, the pad, layouts and engines

Every page works by keys, by the pad and by touch, at 820 by 1180, 360 by 640, 844 by 390 and 1440 by 900, in Chromium and WebKit. The post steps keep one main button on the screen. On a feed item the order is Play, Watch here, the creator, then the marks, as on a game's clip. Twitch's frame takes keys only after someone steps into it, and Back always leaves it. The pulse isn't a control. Stories show each state in all four layouts.

### Budgets

| | Limit |
|---|---|
| `/feed` first load | at most 700 bytes compressed more than before this slice, inside the feed's own limit of the day |
| The posts' module | 5,000 bytes |
| `/studio/creator` | 153,600 bytes of the app's script, as other pages |
| A page's posts, in the database | two queries, 30 milliseconds on 10,000 posts |
| The step in the final month | 6 seconds for 1,000 studios and 50,000 players, within Slice 10's 20-second final. PostgreSQL must run 300,000 checks across the six foreign keys on `PlayerCounted`. |

## 11. Acceptance criteria

1. In production's `root`, every address and command of section 1 answers `404` with no query, but for the three that take something back (section 2). Those find no row while nothing was ever stored, so the two `DELETE`s are a `404` as well and `/jobs/creators` changes nothing. No page, row, switch, help answer, sitemap line or terminal command names one. The Privacy, Cookies and Terms pages are unchanged.
2. A member of 13 can post a clip of any game out that takes clips. Someone signed out, with no age, on hold, blocked by the maker, or too young for the game can't, and reads why.
3. A clip that no look found fine can't be reached by anyone but its creator, by any address there is, its file's among them, whoever asks and whatever they send.
4. 14 seconds, 61 seconds, 95,000,001 bytes, a picture named `.mp4`, a file that lies about its size, a stopped upload and a sixth clip in a day each end plainly, and leave no file behind.
5. The place and time a phone writes into a video are in none of the files kept.
6. Each clip gets one look, as soon as its sizes are made. Without a `fine` none shows: not when the AI is off, out of money, turned away or silent for a day. One taken down gets one look again, by someone else. Two answers at once: one counts.
7. A clip or stream marked as harming a child is gone from every answer of Ruken's in that moment, and nothing opens or replays its file five minutes later, wherever it was open. It opens for the owner alone, and outlives its deletion, its creator's account and every sweep. So does one with such a report that nobody had answered when the account was closed. If the owner says it isn't harm, it is where it would have been without the lock: a shown one shows, with every size, its poster and its sound, as soon as they are made again; one that was taken down is still down; and one its creator deleted meanwhile is deleted.
8. A maker's switch hides and brings back every clip and stream of a game, at once. So do a hold and a deleted account, with no job.
9. The feed's own order and cursor are the same with and without posts. The first page of a visit loads no post and asks for none, nor for any script of `creators`, before the person moves on; then the first one is after the fifth clip. A page holds a creator once; no post comes twice in a visit; and Back shows the same page.
10. A stream shows within two minutes of someone with a linked channel playing a Ruken game live, and is gone within 5 minutes of either ending. No other game, no other person and no stream for grown-ups shows, none of a creator whose streams are stopped, and none while a harm report hides them (3.10), whatever game they change to.
11. The player loads only after a press, never under 400 by 300, with nothing over it in any layout. Kick's never loads.
12. The pulse shows only where a maker turned it on, from 10 people, equals the number counted by hand 10 seconds before the last five-minute mark and rounded down, and is the same for everyone who asks before the next. Under 10 the maker reads `Fewer than 10`.
13. The month in 7.3 comes out to the cent, from rows, through the job, the final and a payday. So does the month the mockup draws.
14. For 10,000 made-up months, creators' cents plus what stays are what the games made; no studio gives more than its percent of its whole month; each creator gets what their players' parts come to, within the few cents that 7.3 allows (step 6), unless a payment's limit stops it; no payment brings one creator more than 40% of what it put in, or all of them more than half, not by one cent, over all games and months; Slice 10's own checks hold.
15. The same player tapping two posts, twice, from two devices, in two months, is counted once. So is one with two payments for the same day, always by the one that started first. Nobody is counted for one of Ruken's own games.
16. A refund, a dispute and its reversal, before and after final, before and after a hold, after the studio's own month was found fake, and before and after the creator or the maker left, each do what 7.5 and 7.6 say, in any order. No player's cents are taken from a creator twice, none that were found fake stay with one, and no studio gets the same cents back twice. Nothing is paid out for a player who can still take their money back.
17. No creator is paid from a studio whose money they share, or for a player who shares it. No pool starts without every yes, or in a month that has begun. New shares and a new pool can't be asked at once.
18. A creator who is also a maker gets one payout, and $25 is over both. Ruken's own cash-out can never draw what creators are owed.
19. Someone under 18 can't post in production while `young` is shut. Once it is open, they see what they earned and that it waits, and read so before they posted.
20. Deleting an account hides the posts at once, pays what is owed first, and then leaves no clip, word, mark, channel or notice. What stays is what 9.3 says.
21. `/feed`'s first load grows by 700 bytes at most, and loads nothing of `creators` on a page without a post.
22. Someone signed out who presses Play on a clip, signs in and joins opens that game with the post's id still there, and counts for its creator. So does an adult who isn't a member yet, presses Play on a clip of an 18+ game, passes the age check and then joins.
23. Outside production no file but the three samples is stored, and nothing of Twitch's or Kick's is asked for by any page.
24. However many fan clips are sent at once, one is made at a time, none for more than 10 minutes, and none of the wrong length at all. None is started while a maker's clip is without its sizes, so two of the three containers are always left for makers.
25. Every line in 13's journey list passes in Chromium and WebKit, by keys and by pad where it says so.
26. Once the person has a shown clip's address, playing it asks the database nothing for five minutes. The same address answers nobody else.
27. A new clip in the place of one that was sent back keeps the words, gets a look of its own, and leaves nothing of the old one behind.
28. After a no, nobody is asked about the pool again for 7 days, and on the 8th that no is deleted. A question ends by itself 7 days after its day whether somebody said no or not, and only its maker reads that it is over.
29. With 9 players or fewer, no page, file, API answer or terminal line of a creator's or a maker's has the number, and none lets it be worked out by taking one count shown there from another, or by dividing one amount there by another. The month so far moves by tens. No line about money given back names a game or a studio.

## 12. Plan: ordered PR-sized units

Three lanes, one author each. **A** builds clips and streams on the server, **B** what people see, **C** the money. A lane is done in its own order; an arrow between lanes is a wait.

```mermaid
flowchart TD
  subgraph A[A: clips and streams]
    A1[A1 Clips database] --> A2[A2 Folder, gates, canSee]
    A2 --> A3[A3 A clip's files]
    A3 --> A4[A4 The encoder's fan line]
    A4 --> A5[A5 Posts: server]
    A5 --> A6[A6 The look]
    A6 --> A7[A7 The lock]
    A7 --> A8[A8 Leaving and the sweep]
    A8 --> A9[A9 Reports]
    A9 --> A10[A10 Streams database and port]
    A10 --> A11[A11 Link a channel]
    A11 --> A12[A12 On air]
    A12 -.-> A13[A13 A person's look, if yes]
  end
  subgraph B[B: what people see]
    B1[B1 Playing now: server] --> B2[B2 Playing now: screens]
    B2 --> B3[B3 Words]
    B3 --> B4[B4 Posts in the feed: server]
    B4 --> B5[B5 Creator studio]
    B5 --> B6[B6 Post a fan clip]
    B6 --> B7[B7 Posts in the feed: screen]
    B7 --> B8[B8 The game page]
    B8 --> B9[B9 Fan clips on the profile]
    B9 --> B11[B11 The inbox]
    B11 --> B10[B10 Streams in the feed]
    B10 --> B12[B12 Streams on the pages]
  end
  subgraph C[C: money]
    C1[C1 The sums] --> C2[C2 Plays-and-pay database]
    C2 --> C3[C3 The pool's question]
    C3 --> C4[C4 Who brought a player]
    C4 --> C5[C5 The final month]
    C5 --> C6[C6 Refunds and payday]
    C6 --> C7[C7 Held creator pay]
    C7 --> C8[C8 Leaving with money]
    C8 --> C12[C12 Seed: money]
    C12 --> C9[C9 The pool's page]
    C9 --> C10[C10 What you earned]
    C10 --> C11[C11 Staff's money rooms]
  end
  A5 --> B4
  A6 --> B5
  A8 --> B6
  A9 --> B7
  A12 --> B10
  A5 --> C4
  A10 --> C5
  A8 --> C8
  B5 --> A11
  B5 --> C10
  B11 --> C11
  B12 --> Z1[Z1 The terminal and MCP]
  C11 --> Z1
  A12 --> Z2[Z2 Seed: posts]
  Z1 --> Z3[Z3 Close]
  Z2 --> Z3
```

**Nothing reaches people half built.** `main` deploys by itself, so:

- **Everything is behind a gate that is shut in production**, from A2's first line. A unit that merges changes nothing there.
- **The pulse is two units**: B1 has no address that a page calls and no number that shows; B2 makes both. Neither is there in production until `PULSE_SINCE` has a day.
- **In previews too, the order protects people.** Nobody can send a clip (B6) before the look (A6), the lock (A7) and the purge (A8) are there, and no post shows in the feed (B7) before it can be reported (A9). A stream can't be linked before that either (A11).
- A server unit with no screen exports functions and no address.
- **A gate opens in a PR of its own after this slice**, with its line on the Privacy page and the owner's date. That PR holds the gate's value, the approved words, the dates, and the help answer and terminal commands of section 2's last table, and nothing else.
- **Each part can open without the next one.** Fan clips are whole after A9 and B9, with B11 for the inbox: no unit up to there waits for one of streams or of money. Streams are A10 to A12, B10 and B12. Creator pay is lane C, and nobody can earn from it before someone pays for a membership. If time is short, that is the order to stop in.

### When each can start

**Branches may be written now, and nothing merges before Slice 10 has.** The owner's order is that one slice follows another (`owner-rules.md` lines 5 and 372), and that holds for what reaches `main`. What each unit's code needs first:

| Mark | Means | Units |
|---|---|---|
| **now** | Uses nothing of Slice 10 or h19. Could be written on `main` today | **A1**, A2, **B1**, B2, B3, A10 (after A2) |
| **on joined-two** | Uses Slice 10's money as it is on that branch | **C1**, C2, C3 |
| **needs h19** | Uses clips in the looks, or the lock for a game's files. Joined-two has neither yet | A3 (its `/media` file), A4, A6, A7, and what comes after them |
| **last** | Can be written on joined-two, but changes files that Slice 10's last reviews still move: `store/statements.ts`, `payday.ts`, `holds.ts`, `leaving.ts`. Cheaper once they stand still | C5 to C11 |

**The first three were A1, B1 and C1.** They share no file but `prisma/schema/games.prisma`, where A1 and B1 each add one line to `Game`; whoever merges second takes the other's in.

### The units

Sizes are changed lines, estimated, tests and stories included. **None goes over 950** but A1, whose tables and rehearsal belong together; one that would is split where the last words of its size say. "Owner" is what has to be answered before the unit can be used in production; none has to be answered before it is written, but A13.

**Lane A: clips and streams on the server**

| Unit | What | Mark; after | Size; split if larger | Proof | Owner, money or sign-in |
|---|---|---|---|---|---|
| **A1** | Migration `20261227090000_slice10a_clips`; `prisma/schema/creators.prisma`, relation fields; its rollback; `tests/scripts/slice10a-clips.pg.ts`. No code reads any of it | now | 1,150; the rehearsal apart | the nine steps of 9.2; a row that starts anywhere but at its start; every move of 3.2 and each refused one, the new clip's two among them, and `making` without a new row in `FanClipSent`; `shown` with a clip that wasn't sent; a clip's number, file and words in every state, and new words with the clip that was sent still there; out of `locked` the five ways and no other, with the reason it had; each column that may change with a move, and one that may not; a deletion and the owner's answer at once, and an upload and a Post, with the second seen to wait; a word of a list that isn't shaped like one; `UPDATE` and `DELETE` where they are refused | — |
| **A2** | Both barrels whole, with a typed stub for each function they name; `LAYERS`, `BARRELS`, rules 1 to 11; `gates.ts`, and the terminal's parity test reading it; `states.ts` with the lists of words, `limits.ts` | now; A1 | 1,300, tests and rules more than half of it; the rules in a commit of their own | the whole app type-checks with nothing built; production's six gates shut, by the two hosts that are production; a locked post says nothing of why, and a block is told as any other reason of its game; `canSee` over every state, age, block, mute, switch and hold, a clip without its sizes and a stream its creator is done with; each rule under its mutation; a route that isn't in the table fails, tried under `/api/v1`, `/staff` and `/studio/money` | — |
| **A3** | `files.ts`: keys with their ending, the streamed upload, deleting, `fileAddress()`; `samples.ts`; `/media/fan/` and its line in `hooks.server.ts` | h19; A2 | 900; the addresses apart | 95 MB with little memory; a body longer than it said; a stop at each step; **two uploads for one post at once, in either order; one that ends once the post was sent, locked or deleted leaves no file and changes nothing**; outside production another file, one with a sample's size, and one with its name are each refused with nothing stored; **a good address asks the database nothing, not even for the session**; one second too old, changed in one letter, with another person's cookie or with none, it is asked about; a video that goes on past five minutes; hidden: `404` after five minutes, for each state; no cache may share it | — |
| **A4** | `line()` in `cloudflare/encoder/durable-object.ts` and `ClipEncoder`, one line that lets makers' clips go first; the length twice and the 10 minutes in `server.ts`; `ladders.ts`, `clips.ts`, the fake encoder for `fan/` | h19; A3 | 850; the limits in `server.ts` apart | an hour of one still picture is refused with no size made; a file that says 30 seconds and holds 5 minutes is refused with nothing kept; a slow file is stopped at the limit with nothing still running; a container that never answers; ten asked for at once are made one at a time; **with a maker's clip waiting, none is started, and with one that failed three times they go on**; the same key twice; a crash in the middle; three failures, and the next goes on; an original that is gone with its sizes there is done, and one that is there without them is made; no place or time in what is kept; a maker's clip byte-equal to before; `wrangler.jsonc` unchanged; **a real clip of 60 seconds through the real container, run by hand, for its time and size** | the cost of encoding, before `uploads` |
| **A5** | `posts.ts`: drafts, limits, sending, a new clip in the place of one sent back, deleting, the maker's switch (`FanClipsOff`), `countPost()` for `PostDay`; notices | A4 | 950; notices apart | `.pg.ts`: each person of 3.1; five a day from two tabs; the fifty-first clip from someone new, and one from someone shown before; an empty draft after an hour; a file that breaks the encoder twice in a day; three clips in one post are three of the five; each move and each refused one; a delete against the encoder; **a new clip: the words stay, nothing of the old file is left, a stop half way leaves it sent back, and it counts as one of the five**; a locked post deleted by its creator | — |
| **A6** | `fan_clip` in the looks: its questions, `postOf`, `read`, `claim`, the branch in `finish`, `lookAtClip`, `/jobs/look-clip`, the line's call to it, no look possible | h19; A5 | 900; the call from the line apart | `.pg.ts`: each answer of `judge()`; **harm at 95 from a game is sent back with its reason, and at 94 as not sure**; `other_game` at 60, 94 and 95, alone and beside a doubt about harm; each place of 3.13; the eleventh look of a day; a maker's 30 aren't touched; the call fails and the hourly job takes it; both at once, one answer; edited meanwhile; the money gone, the key refused; **a day with no look, with the looks on and off, is `failed` as `ours`**; a deleted clip; a new clip in the post while the old one's look runs; a look that says harm after its day; under 18 with `young` shut and open; **a clip never shows without a `fine`**; every other kind's rows and questions byte-equal | OpenAI's key is the looks' own. **Question 2** before under 18 |
| **A7** | `childsafety/fan-clips.ts`: lock by a look, by the owner, by staff; not harm, **and the clip whole again**; a clip deleted during its look; a stream as words, with a stop only when none of it is open; `mendReturns()` and `clearCase()` for a clip whose original goes on purpose; the case's page | h19; A6 | 950; the case's page apart | `.pg.ts`: hidden and `404` in that moment; the original, and the largest size when it is gone; a crash between the copy and the delete; **a staff lock against the creator's delete, in both orders**; back to `shown`, `sent_back`, `taken_down` and `deleted`; **one shown 91 days ago comes back shown**; one that waited, with a rest that was fine, bad, refused and gone; one that had `failed`; a clip that was let go, replaced, and then reported after all; a second clip in the same post, deleted during its look, gets a case and a copy of its own; **a shown clip locked and let go has every size, its poster and its sound, and nobody saw it before they were there, one that came as a `.webm` and one as a `.mov` too, with their originals long gone**; a line that fails, and the copy still there after 8 days; the original not put back once the sizes are; a stream that was taken down stays down; the 7 days; staff shut out while `POST_LOCK_SINCE` is null; the creator's words the same as for any other look | The Privacy lines for the lock |
| **A8** | `store/leaving.ts`; the purge of 9.3 and its lock; `sweep.ts`, `/jobs/creators` and its line in `worker.ts` | A7 | 850; the sweep apart | `.pg.ts`: nothing personal left in every table 9.3 names; a locked clip stays, file and all; one with an unanswered harm report is locked before anything goes; with the gates shut and nothing stored, today's purge unchanged; **with the gates shut again and rows there, the sweep and a deletion still work, and no clip goes on the line**; a purge against a look; **what our AI looked at of a replaced clip stays while its look or its lock is open, and goes after**; **a channel goes 7 days after its unlink, and not while a stream of it is locked, stopped or under a harm report; one gone for 30 days is unlinked, and one that came back isn't; linked again just as the sweep comes; a closed account's stop is ended after 12 months and its channel goes, and not while that stream is locked; one channel that has to wait holds up no other** | — |
| **A9** | `reports.ts`, the report card's two subjects, `/staff/reports/clip/[post=id]`, taking down, putting back, `Appeal` with `fan_clip`, `letChannelOn` (the post first, then the stop; it says whether another stop is still open); taking down adds a stop only when none of it is open | A8 | 900; the case's page apart | a hundred reports hide nothing; one about a child hides at once, once; one person's three reports and one `Leave it up` bring the post back with two still waiting; another person's hides all the while; an answered report can't be changed, and its writer can still report harm once; somebody with both reports open who changes the other to harm reads a plain line; a wrong call makes its reports `left_up`; one's own clip; two answers; a case on a deleted clip; taken down, asked, put back and taken down again: a second ask; **with the gates shut again, an open report is answered and a stop is ended, and a post that nobody reported is `404`**; stories against `#report1.clip` | — |
| **A10** | Migration `20261227090200_slice10a_streams`, its schema file `streams.prisma`, rollback, rehearsal; `ports.ts`, `adapters.ts`, `fake-streams.ts`; `place.ts` | now, once A2 is there; here in the lane | 650 | the nine steps; a second open stream on one channel refused; each column in each state; a stream's post, its row and its stop at COMMIT, and a closed account; a stream starting, a report, a lock, a stop, a link again and an unlink in the same moment; the port with a place that fails, is slow or leaves an id out; production `off` for both | — |
| **A11** | `channels.ts`, `/studio/creator/streams` and the way back, the fake's sign-in page | A10, B5 | 850; the return apart | a used, late, other person's and forged return; a taken channel; under 18; the place down; **the code of the way back in no log, no error and no error report, with the place failing at each step**; an unlink while a stream is locked; linked again by the same person within the 7 days, and by another one; a stopped channel linked again stays stopped; stories against `#c-link` | **SIGN-IN**: a Twitch app, a Kick app, before `streams` |
| **A12** | `on-air.ts`, its command, the call from the play page, `live_streams` on `/staff/set-up` | A11 | 850; the call from the play page apart | `.pg.ts`: the first call comes after the first beat; two tabs ask the place once a minute; a changed game, looked away, ended, for grown-ups, down; 5 minutes; the twenty-first post of a day; a harm report that hides one stream holds the other place too; a stopped channel; a stranger's token; the play page unchanged for everyone else | the same |
| **A13** | A person's look (section 3.12) | A9, **and the owner's yes to question 1** | 600 | off, every answer as before; one's own clip; two answers; three days; an appeal by someone else; asked about when sent back, and again when taken down; stories against `#fanclips` | **Question 1, before it is written** |

**Lane B: what people see**

| Unit | What | Mark; after | Size; split if larger | Proof | Owner, money or sign-in |
|---|---|---|---|---|---|
| **B1** | Migration `20261227090100_slice10a_playing_now` (`GamePulse`), rollback, rehearsal; `src/features/play/playing-now.ts`: the count; `PUT /api/make/[game]/playing-now` | now | 650 | `.pg.ts`: 9, 10, 19 and 20 people, two tabs, staff, the maker, looked away; testers of a free game that isn't out; two servers asked at different seconds of one five-minute stretch give one answer; a page that answers before the count's first query returns; the switch gone when the maker leaves; a limit on the rows it reads on a day of 51,000 plays and a million beats, with the time printed (45 ms measured); someone else's game; on, off, twice; turned off, it is gone from every server's next page, with the count still kept; shut in production | — |
| **B2** | the mark in `ClipInfo.svelte`, the feed's service, `Playing now` on a game's card in the studio. `ruken set playing-now` and its MCP twin wait for the gate | now; B1 | 650 | +200 bytes on `/feed` at most, printed in the PR; `Fewer than 10` on the maker's card; stories against `#fresh.playing`; a journey that writes its own beats | **The owner sees its picture and words before `PULSE_SINCE` gets a day**: it opens for everyone then |
| **B3** | `words/creators/` and `words/creatordesk/` whole | now; B2 | 550 | the shape tests; no `creators` words in the feed's first load; no word promises a time | words |
| **B4** | `feed-posts.ts`, the service's posts, `GET /api/feed/posts`, Followed's, `/c/[post=id]` | A5, B3 | 950; `/c/` apart | the ranker's page byte-equal with no posts; no post in a first page's own answer, and the first one after its fifth clip when asked; a seed or a game that was changed gives nothing a viewer can't see; the rules of 5.1 over 1,000 seeds; Back; a post the viewer can't see is `404`; `noindex` and a preview with no name under `/c/`; two queries; a stream that faded says when it was last seen; shut, the page doesn't say there is anything to ask | — |
| **B5** | The Creator tile and `/studio/creator`; one clip's page, with how often it was watched and Play was tapped; delete | A6, B4 | 900 | stories of each `data-post` against `#c-home` and `#c-clip`; another's clip is `404`; both empty states; one that is being made ready again; a locked one deleted is gone for its creator; **with both gates shut, `404` and no tile for somebody with nothing there, and only Delete and Unlink, which work, for somebody with a clip or a channel** | — |
| **B6** | The three steps, their API, `Post a fan clip`, `Pick another video` | A8, B5 | 900; the API apart | journey from game to shown; one from sent back to a new clip with the same words, against `#c-up.nlap`; words written while it goes up; Stop, too big, too long, offline and back; no look possible says so first; keys only, pad only; a post by API with the gate shut is `404` | words |
| **B7** | `CreatorInfo.svelte`, the lazy module, the question at the first move, marks by post, Share, `from` on Play and in `share.ts`, More's rows, `watched` with both counts; saved, liked and reposted posts on your page | A9, B6. **Not C4**: until that is there, the play page doesn't read `from`, and nothing else changes | 950; your page apart | stories against `#fresh.fanclip` in four layouts; the budget; `/feed` with posts waiting asks for no script of `creators` and no post until the first move, then the first post is after the fifth clip; a late answer moves nothing under the person; a post already seen is dropped; a module that fails; a press on Play adds one to `played`; our own share panel and never the browser's; journey: signed out, Play on a clip, sign in, and the post's id is still in the address | — |
| **B8** | `FanTile.svelte` on the game page, for clips; `Fan clips and streams` on the maker's card, with its question and its command | B7 | 650 | on, off and on again; the tile with none and with clips; stories against `.t-fans`, `#live`, `#fanq` | — |
| **B9** | The profile's `Fan clips` tab | B8. **Not A11** | 450 | a friend, a stranger and a visitor on a page of someone who is 15; blocked; a hidden clip; stories against the creator's page | — |
| **B11** | Creators' rows in the inbox, streams' two among them | B9 | 350 | each row once; a row for a post that is hidden since; no row when a clip is hidden or shows again; paging unmoved | words |
| **B10** | Streams in the feed, `StreamViewer.svelte`, `/api/creators/stream`, the fake's player page | A12, B11 | 950; the viewer apart | nothing of Twitch's asked for at all; the box measured in each layout and turned; nothing over it; ended, down, too narrow; Kick a link; an axe pass | the real player, by hand, before `playerHere` |
| **B12** | Who is live on the game page's tile; the profile's `Streams` tab, `Live now` and the links to a channel | B10 | 450 | live, over, stopped and unlinked; the maker's switch off; a stranger on a page of someone who is 15; stories against `.t-fans` and the creator's page | — |

**Lane C: money**

| Unit | What | Mark; after | Size; split if larger | Proof | Owner, money or sign-in |
|---|---|---|---|---|---|
| **C1** | `money/creators.ts`: `shareCreators`, `creatorStatementOf`, on `partOf` and `roundParts` | on joined-two | 950 | the month of 7.3 and the mockup's; 10,000 random months; no players, one side, a tie, a game below zero, **a month of $5.00 with a game that made $100.00**, one player in six games; each limit, with some and all of it used in an earlier month; **one payment, two creators and three games: neither one's 40% nor the half of all is passed by a cent**; a cent with no room stays with the studio; 9 players and 10 on a statement; a second working-out of each creator's part | **Question 4**: two numbers, and the percent of the whole month |
| **C2** | Migration `20261227090300_slice10a_creator_money`, `prisma/schema/creator-money.prisma`, rollback, rehearsal | on joined-two; C1 | 1,100; questions and holds apart | the nine steps; a second player for a game refused; a second open ask refused; the books can't be changed | — |
| **C3** | `creator-pool.ts`, `store/creator-pool.ts`; `askForShares()` and `askPool()` refuse each other; the 7 quiet days, and `forgetAsks()` for a pool's answers | on joined-two; C2 | 850 | `.pg.ts`: alone, two people, a no, a changed answer, a leaver; the last two yeses; midnight; shares asked meanwhile, both ways; the 7th and the 8th day after a no; a question's own end after 7 days, with a no, a yes and no answer; two noes, one of them later; what is left of an agreed question and of one that wasn't | — |
| **C4** | `brought.ts`; the play route: who came from where, and its address with the post in `next`; the same one for `/join`'s Play, the age gate and the fake check | A5, C3 | 900; the way through `next` apart | `.pg.ts`: two posts at once; a second visit; a visitor, a free member, staff, the maker, the creator; **one of Ruken's own games writes no row**; a hidden post; a made-up id; a failed write and the game still opens. Two journeys to the end, from a post's own `/play/…?from=` address, so they don't wait for B7: signed out, sign in, join, Play; and an adult with no membership at an 18+ game, the age check, join, Play | The Privacy line, before `brings` |
| **C5** | `store/creators.ts` in money: `payCreators()` in `makeFinal()`, statements | A10, C4, Slice 10 merged | 950; statements apart | `.pg.ts`: the month of 7.3 from rows; each row of 7.5 about before final; a payment whose fee came a month late; **two payments for one day: the first to start, then the lowest id, whichever row comes first, and the month still goes final**; one payment used in two months, in three games and for two creators; **a maker who gave all their shares away and posted a clip of their own game, someone who shares the studio and posted one, and each of them as the player: none counts, and the month goes final**; **a studio that has only `creators-back` this month**; **a month of $5.00 that also gets $20.00 of `creators-back` still gives creators $0.50 at 10%**, so that line never reaches `shareCreators()`; a stream taken down; **a clip taken down and then deleted, and a stream taken down, locked and given up: nobody is paid for either**; a harm report waiting; a month with no pool; a stop after each step leaves nothing; two finals; **a studio with no pool comes out byte-equal to Slice 10's**; `countMoves` and `compareMonth` pass; `rukenBooks` leaves what creators are owed; the time budget. **For whoever builds paid launch: the `userId` of a `MembershipCharge` is the member who plays**, also when somebody else pays for them. The database refuses to count a player by a charge in another name, and one such row stops the month | — |
| **C6** | `store/creator-lines.ts`: `settlePlayer()` and its lines, `payWaits()` in `owedNow()` | C5 | 850; the list apart | `.pg.ts`: each row of 7.5 about after final; a dispute that turns four times; a creator gone, a maker gone, either leaving in between; **fourteen accounts paid on the 12th, counted on the 10th and refunded on the 11th bring $0**; a refund on a payment's last day before the list; $30.00 of $31.88 and not $28.12; the page, the list and the send say one number; a person with no counted player comes out byte-equal | — |
| **C7** | `holdCreator()`, `endHold()` for it, every reader of 7.9's second table, a studio's hold beside a pool, `Held money` | C6 | 950; the studio's side apart | `.pg.ts`: **each reader, for a creator who also makes games and shares a third studio: no studio is silenced or named**; someone who shares the studio can't end it; the rest of a hold for an account that is gone; some players ticked, more than is owed, one cent short; a refund before the hold, during it and after it, then fake, then let go, each also turned round, and each with the studio's month found fake first, the maker leaving and the creator leaving at every point; **the ends compared with the rule of 7.5 that doesn't use `settlePlayer()`**; one player in two holds; one person can't end one | — |
| **C8** | `hasMoreComing()` and `endAsks()` learn creators | A8, C7 | 400 | a player still to count makes the purge wait, and only until that month's final; 80 days; a purge against a last yes, with no deadlock; the purge of someone in an open question ends it before their answer goes; with `pool` shut, byte-equal | — |
| **C12** | The money part of the seed (9.4) | C8 | 450 | the ledger adds up; no seeded month is the current one | — |
| **C9** | `/studio/money/creators`, one ask, the card on Money, the split page's first line, the studio's statement lines | C12 | 950; the ask apart | stories of each `data-pool` against `#cpool`; a question that is over, to its maker only; 9 players and 10, on each side and for each creator; **a game with 36, 1 and 1 players, and one with 15, 14 and 9: no total of players and no creator's amount, on the page or in its data**; two people agree, and one no; no amount on the split page; journey | words |
| **C10** | `/studio/creator/earned`, one month, its file, Ask beside a line; `CreatorQuestion` in the staff's room | B5, C9 | 950; questions apart | stories against `#c-earn` and `#c-stmt`; the month so far at 0, 9, 10, 14, 15 and 20 players; `Paid this year` over a year's end, and for someone who also makes games; another's month is `404`; under 18; a cell that starts with `=`; no player named anywhere in the page's data, no count under 10 there or in the file, and no game on the lines about money given back | words |
| **C11** | Payday's counts of makers and creators, the two new kinds of `Look at these first`, who can be paid, held creator pay; the Studio inbox's rows for an asked pool and a month's pay | B11, C10 | 750; the inbox apart | the counts equal the list; someone who is both counts once; **one person in three games is on the list, and 11 people in one game aren't**; each row once; stories against `#payrun` | words |

**At the end**

| Unit | What | After | Size | Proof |
|---|---|---|---|---|
| **Z1** | `/api/v1/fan-clips…`, `/api/v1/streams…` and `/api/v1/money/creators`, behind their gates. No command: those come with the gates | B12, C11 | 550 | a key sees only its owner's; `post` keeps to every limit; nothing changes the pool or a bank; each address is `404` in production's `root`; the packed files name no fan clip, stream or creator pool |
| **Z2** | `scripts/seed-creators.ts`: posts | A12 | 500 | the seed twice gives equal rows; nothing seeded is live |
| **Z3** | `features.md` whole, `plan.md` ticks, the maps; section 13 in full | Z1, Z2 | 600 | every journey on a line; every gate still shut; no stub of A2 left; `/help` and the sitemap unchanged; the legal dates untouched |

Forty units, about 30,900 lines. A13 waits for a yes, so thirty-nine are sure. Fan clips and the pulse are nineteen of them, about 15,100 lines.

**Before Slice 10 merges**, each author has work on branches for a while without waiting: A has A1, A2 and A10; B has B1, B2 and B3; C has C1, C2 and C3. That is nine units, about 7,200 lines. A3 follows as soon as h19 is in.

### File ownership (one owner at a time)

| File or folder | Units, in order |
|---|---|
| `prisma/schema/creators.prisma`, `streams.prisma`, `creator-money.prisma`, each with its migration, rollback and rehearsal | A1; A10; C2. Lines in `games.prisma`, `accounts.prisma`, `money.prisma`: whoever's migration needs them. `play.prisma` is held byte for byte by `tests/v1-copies.test.ts`, so nobody adds to it |
| `tests/architecture.test.ts` | A2; A13 (rule 11) |
| both barrels, `gates.ts`; `states.ts`, `limits.ts` | A2. A unit adds its own routes to the table |
| `files.ts`, `samples.ts`; `src/routes/media/`; `src/hooks.server.ts` | A3 |
| `cloudflare/encoder/`, `src/lib/server/encoder.ts`, `src/features/games/clips.ts`, `ladders.ts`, `fake-encoder.ts` | A4, then A6 (the line's call to the look) |
| `posts.ts`, `notices.ts`, their stores, `store/settings.ts` | A5 |
| `src/features/looks/`; `src/routes/jobs/look-clip/` | A6, A13 |
| `src/features/childsafety/`, `src/routes/staff/child-safety/` | A7 |
| `store/leaving.ts`, `sweep.ts`; `src/routes/jobs/creators/`, `jobs/purge-accounts/`; `cloudflare/worker.ts` (`JOBS` only) | A8 |
| `reports.ts`, `store/reports.ts`, `ClipReport.svelte`, `src/routes/staff/reports/`, `src/routes/api/staff/creators/`; `ReportCard` | A9 |
| `ports.ts`, `adapters.ts`, `fake-streams.ts`, `src/params/place.ts` | A10 |
| `channels.ts`, `StreamsPage.svelte` and its routes; `on-air.ts` and its route; `/staff/set-up` | A11; A12 |
| `src/features/play/playing-now.ts`, `src/routes/api/make/[game]/playing-now/` | B1 |
| The mark in `src/features/feed/ClipInfo.svelte`; `src/lib/words/en.ts` | B2 |
| `GameCard.svelte`, `src/routes/make/[game]/` | B2, B8 |
| `src/lib/words/creators/`, `creatordesk/` | B3; a later unit changes a word only with the review saying so |
| `src/features/feed/service.ts` | B2, B4, B10 |
| `FeedOverlay.svelte`, `ClipInfo.svelte`, `FeedScreen.svelte`, `clip-actions.svelte.ts` | B2, B7, B10 |
| `feed-posts.ts`; `src/routes/c/`; `src/routes/api/feed/` | B4 |
| `src/features/shell/consent-routes.ts` | B4, B5 |
| `CreatorHome.svelte` | B5, B6 (its button), A11 (its streams), C10 (its earnings) |
| `PostSteps.svelte`, `src/routes/studio/creator/post/`, `src/routes/api/creators/posts/` (but `mark`, `report`) | B5 (delete), B6 |
| `CreatorInfo.svelte`, `creators.browser.ts`, `marks.ts`, `src/features/feed/share.ts`, `src/lib/sign-in-press.ts`, `src/features/you/` | B7 |
| `FanTile.svelte`, `src/routes/g/[slug]/`; `src/routes/api/make/[game]/fan-clips/` | B8, B12 (who is live); B8 |
| `src/features/profiles/`, `src/routes/[handle=at]/` (but `money/`) | B9, B12 |
| `StreamViewer.svelte`, `src/routes/api/creators/stream/` | B10 |
| `src/features/inbox/`; `StudioInbox.svelte`, `money/store/news.ts`; their routes | B11; C11 |
| `src/routes/play/[slug]/` | C4, A12 |
| `GameLink.svelte`, `DonePage.svelte`, `JoinPage.svelte`; `src/routes/join/`; `GrownUpGate.svelte`; `fake-age-check.ts` and its route; `brought.ts` | C4 |
| `src/features/money/creators.ts` | C1 |
| `money/creator-pool.ts`, `store/creator-pool.ts`, `store/shares.ts` | C3 |
| `money/store/creators.ts`, `statements.ts`, `months.ts`, `month.ts`, `ledger.ts` | C5, C6 (the lines of a final), C7 (the readers of holds) |
| `money/store/creator-lines.ts`, `store/payday.ts` | C6, C11 (its counts) |
| `money/holds.ts`, `store/holds.ts`, `HeldMoney.svelte`, `HeldPlays.svelte` | C7, C11 |
| `money/store/leaving.ts` | C8 |
| `CreatorPool.svelte`, `PoolAskPage.svelte`, `MoneyPage.svelte`, `StatementPage.svelte`, `SplitPage.svelte`, their routes | C9 |
| `EarnedPage.svelte`, `EarnedMonth.svelte`, their routes; `money/questions.ts`, `store/questions.ts`, `MoneyQuestions.svelte` | C10 |
| `src/features/staff/money/Payday.svelte`, `WhoCanBePaid.svelte` | C11 |
| `src/lib/words/money/`, `moneydesk/` | C9, C10, C11 |
| `src/features/staff/`'s nav, counts and press manifests | A9, C7, C10, C11: each adds its own line, and the second to merge takes the first's in |
| `scripts/seed-preview.ts`, `seed-creators.ts`, `tests/scripts/seed.pg.ts` | C12, Z2 |
| `packages/ruken/`, `src/routes/api/v1/`, `tests/packages/` | A2 (the parity test), B2, B8, Z1; later the PR that opens a gate |
| `docs/superpowers/features.md` | each unit with a journey, under its own sub-heading; Z3 reads it whole |
| `plan.md`, `map/` | Z3 |
| `src/lib/words/help/`, `src/features/pages/`, `src/lib/words/legal/`, `src/routes/privacy/`, `cookies/`, `terms/`, `wrangler.jsonc`, `.github/`, `package.json`, the ranker's files | nobody; a gate's own PR where section 2 says so |

Files under `src/features/creators/` are named without the folder.

### Review focus

**Neon (code), every unit:** the strict Origin guard first and inline, then the gate; limits before the transaction; `private, no-store`; no Prisma outside `store/`; layer direction; no word outside a words module; tests that fail for the right reason; nothing outside called while a lock is held.

| Unit | Neon looks hardest at | Opus looks hardest at |
|---|---|---|
| A1, A10, C2 | creates only; the ways out of `locked`; one player once for a game; nothing on an older table | — |
| A2 | `canSee` as the only door, for streams too; **a route the table forgot**; every gate shut in production's `root` | — |
| A3 | **every road to a file; an address nobody can make, change or lend**; what a browser or a cache may keep; memory at 95 MB; a file that isn't a sample outside production | — |
| A4 | **never more than one at once, and none while a maker's clip waits**; a stopped program is really gone; a maker's clip unchanged | — |
| A5 | two tabs; a stop between the row and the file; a new clip over an old one | — |
| A6 | **no way for a clip to show without a `fine`**; an old answer; what is sent, and of whom; the money set aside; makers' clips unchanged; **no clip left waiting for ever** | — |
| A7 | **nothing lost between the copy and the delete; a clip let go is whole, and not seen before it is; staff and the creator learn nothing from it** | the creator's words read calm |
| A8 | **a clip under a harm report is locked before anything goes; a locked one outlives everything**; no wait without an end | the delete card reads calm |
| A9 | counts hide nothing; one person filing several before the first answer; reporters unnamed | the case against `#report1.clip`, blurred until pressed |
| A11 | a forged or reused return; nothing kept but an id and a name; a stopped channel can't wash itself | `#c-link` in each state |
| A12 | another person's session; how often a place is asked; the play page for everyone else | — |
| B1, B2 | the same answer for everyone until the next mark, and off at once; nothing under 10; the feed's bytes | the mark beside long names, against `#fresh.playing`, **before the owner looks** |
| B3 | no word that promises a time, or tells a creator why something was locked | the words a young creator reads |
| B4 | the ranker's page and cursor untouched; no post in a first page's own answer; what somebody can learn by asking for posts with a list of their own; one `404`; `noindex` | — |
| B5, B6 | another's clip; the API refuses what the screen refuses | each state against `#c-home`, `#c-clip`; the three steps; keys and pad |
| B7 | bytes and requests before the first move, late ones too; marks by post; the id kept for someone signed out | the creator leads and the maker is still seen, against `#fresh.fanclip`; nothing jumps when posts arrive |
| B8, B9, B12 | the switch hides at once, everywhere; **what a stranger sees of someone under 18** | the tile, the question, the ring and tabs |
| B10 | nothing of Twitch before the press; the title goes nowhere else | nothing over the player; its box in four layouts and turned; the way back |
| C1 | who gets the odd cent; both limits over several games, creators and earlier months; the percent of the whole month; nothing made or lost; what a statement tells about one player | — |
| C3 | two questions at once; the month by the database's clock; nobody asked again too soon, and no answer kept too long | — |
| C4 | who counts as new; that a play never waits or fails; **the id through sign-in, joining and the age check**; where the fake check may send someone | — |
| C5 | **counted once, by the right one of two payments, and a payment used once over all months; all or nothing; the studio with no pool byte-equal** | — |
| C6 | **what stands, whatever came first; no line written outside a final; nothing paid that can still be taken back** | — |
| C7 | **where fake money goes, and that a hold gives back only what a line took; every reader of holds, asked about a creator who also makes games**; one person can't end one | — |
| C9, C10, C11 | no amount on the public page; another's month; no player named in the data, and no small count to be read or worked out | `#cpool`, `#c-earn`, `#c-stmt`, `#payrun`; what under 18 reads |
| B11, Z1 | a hidden post's row; a key that can't move money or skip the look; that the packed terminal says nothing of a shut gate | the rows beside the rest |
| Z3 | every gate shut; the legal dates not in the diff | — |

## 13. Verification matrix and feature map

| Layer | What runs | Covers |
|---|---|---|
| Unit (Bun) | `canSee`, the moves, limits, `postsForPage`, `shareCreators`, `creatorStatementOf`, keys, the fakes | pure logic; criteria 9, 13, 14 |
| Made-up months | 10,000 random months from a fixed seed, on top of Slice 10's: pools, sides, players in several games, **payments that cover play in two months**, refunds and disputes that turn | no cent lost or made; the limit |
| Route tests | every new handler: Origin, gate, sign-in, power, shape, size, limit, replay, status, headers; **with production's `root`, `404` and no query on each** | section 1; criterion 1 |
| Every door | one table of posts in every state, viewers of every kind, and every address, command and file that could show one; the answer must equal `canSee` | invariants 1 to 3, 6; criteria 3, 7, 8 |
| Postgres (`.pg.ts`) | posts, looks, locks, marks, reports, channels, on air, brought, the pool, the final step, holds, leaving | invariants 4 to 13 |
| Postgres, two at once | every row of 8.1 | writes under load |
| Money in any order | 1,000 random orders of play, refund, dispute, reversal, take-down, put back, hold, fake, letting go, **a studio's month held and found fake, a maker leaving, a creator leaving**, payday and final, over several months, for makers and creators together; at the end the ledger adds up, each player is counted at most once, each payment brought one creator no more than 40% of what it put in and all of them no more than half, and **what each creator, each studio and the pool have is what the rule at the end of 7.5's table says**, worked out from the list of events by code that shares nothing with `settlePlayer()` | criteria 14 to 18 |
| Migration and rollback | the four rehearsals | section 9 |
| Architecture | the eleven rules, each with its mutation | section 10 |
| Links | every link on every page, with each gate shut in turn and the provider `off`, leads to a page that answers | section 2 |
| Every gate | the table of section 2 against every route file; `/help`, the sitemap and the packed terminal read for any word of a shut gate | section 2; criterion 1 |
| No outside call | the production-root test; a `fetch` stub that fails on any host but the app's own; a journey that fails on any request to Twitch or Kick at all | Gate 3 |
| The encoder | the line in a Durable Object test, with and without a maker's clip that waits, with a container that is slow, never answers, crashes or isn't free; `server.ts` itself with a long still picture, a file that lies about its length, and a limit made short for the test; one real clip of 60 seconds through the container run locally, by hand, noted in A4's PR | 3.3, 3.8; criterion 24 |
| The look | the fake looker with every answer, for a clip of each kind; what is sent, read whole: no name, no address, no id of its creator | 3.4; criteria 3, 6 |
| A wrong lock | a shown clip whose original is gone, locked and let go, through the fake encoder: each size, the poster, the sound, the two jobs that put files back, and who could see it at each step | 3.6; criterion 7 |
| A file's address | the time, the signature and the cookie, each changed; how many times the database is asked while a clip plays for ten minutes | 3.3; invariant 2; criterion 26 |
| Terminal | the pack, golden and `v1-cli` tests | Z1 |
| Stories | each new component in each `data-state`, four layouts, two engines | the look, for Opus |
| Journeys | the titles below, no retry | the whole path |
| Accessibility | axe on every page and state; posting with keys only and pad only; captions are the creator's to burn in, and the page says when a clip has no sound | WCAG 2.2 AA |
| Budget | `feed-budget.pw.ts` with posts waiting, late scripts counted, and the posts' module by itself | section 10 |

### Journeys for `docs/superpowers/features.md`

Under `## Creators (slice 10a)`:

- the pulse: `tests/journeys/creators/pulse.pw.ts` › `a maker turns Playing now on and the feed shows how many`, `with fewer than 10 the feed shows nothing and the maker reads Fewer than 10`
- posting: `tests/journeys/creators/post.pw.ts` › `a member posts a fan clip and it shows in the feed`, `a clip our AI finds wrong comes back with the reason`, `a new clip takes its place and the words stay`, `with no look to be had, posting says so first`, `a game that isn't taking clips says so`, `a clip that is too long is refused`
- the lock: `tests/journeys/staff/fan-clips.pw.ts` › `a clip that may harm a child goes to the owner alone and comes back when it isn't harm`
- the feed: `tests/journeys/creators/feed.pw.ts` › `a fan clip leads with its creator and Play opens the game`, `the first post comes after the fifth clip, and nothing asks for it before the first move`, `a shared clip opens first`, `a hidden clip is nothing here`
- the way in: `tests/journeys/creators/brought.pw.ts` › `someone signed out opens a game from a clip, signs in, joins and plays, and the clip counts` (C4), `an adult opens an 18+ game from a clip, passes the age check, joins and plays, and the clip counts` (C4), `Play in the feed, signed out, keeps the clip through sign-in` (B7)
- the maker's switch: `tests/journeys/creators/switch.pw.ts` › `turning fan clips off hides them and on brings them back`
- the game and the profile: `tests/journeys/creators/pages.pw.ts` › `a game shows who is live and its clips`, `a creator's page has clips and streams`, `a stranger sees no more of someone under 18`
- streams: `tests/journeys/creators/streams.pw.ts` › `a creator links a channel and goes live by playing`, `Watch here asks first and covers nothing`, `a stream that ends says so`
- reports: `tests/journeys/creators/report.pw.ts` › `a member reports a fan clip and staff takes it down`
- the pool: `tests/journeys/money/creator-pool.pw.ts` › `everyone agrees and it starts next month`, `one no changes nothing, and nobody is asked again for 7 days`
- pay: `tests/journeys/money/earned.pw.ts` › `a creator sees who paid them, how much, and when it comes`

### Risks

| Risk | What holds it | What is left |
|---|---|---|
| A clip that harms a child is uploaded | the gate stays shut until a matching service is there; our AI looks before anyone; the lock, for the owner alone | our AI can miss one. Then a report hides it at once |
| Our AI is wrong the other way, and a good clip comes back | the reason is said, and they can post another; question 1's `look again` | until that is answered, nobody hears them out |
| A clip shows that shouldn't have | reports, one press to take it down, strikes | it was seen until then |
| The month's money for looks runs out | 100 clips a day, $2.50 a day, $5 kept for pictures and clips; posting says so before an upload | fan clips rest until the money is back. Members' pictures share the same $5 |
| Someone's video or song is used | the line before posting, the report, strikes | nobody listened first (question 5). The law wants an address and a named person; both are on the card |
| A live stream shows something bad | only from 18, Twitch's own rules, a report, one press that stops all of that person's streams, the switch | nobody sees a live stream first. It is why `streams` is its own yes |
| Twitch or Kick changes its terms or shuts the app off | a port, a switch and a link out; pay never depends on their numbers | streams stop until it's settled |
| Twitch reads the pay rule another way than we do | we ask them before `streams` or `pool` opens; streams' side can be left out of the pool by one constant | creators who stream earn nothing until then |
| Accounts made to bring players, or one person with two accounts | the two limits for each payment, new players only, paid players only, pay that waits until the money can't be taken back, the take-back, two queries for staff, holds (7.5) | a member with a second account gets back $1.88 of their $9.99, once it adds up to $25; $1.88 for each account whose card company takes the money back after payday. And Slice 10's own pool already brings one $9.99 account's people $9.36 or more; creators add to that, which is why `pool` waits for the numbers |
| The limit makes a big game with few creators pay less than its percent | it is the owner's to change: two numbers in `creators.ts` | the maker keeps the rest, and the page says so |
| Creators get less in a month with many refunds, also for a game that did well | question 4 says so to the owner, and the studio reads why on its line | a creator sees a smaller amount and can ask; we don't tell them what the studio lost |
| A creator's statement tells on one player | no count under 10, no game on money given back, one line for all of it (7.4) | exact pay still tells something, most of all to someone who sent the clip to one friend |
| The final month takes longer | one step with a time budget, and it does nothing for a studio with no pool | past the budget, Slice 10's own way out: split by studio |
| Two features fight for the feed's last bytes | a limit for the slice, a number in each PR | what is free is measured at B2 and again at B7 |
| The pulse tells on one person | nothing under 10, whole tens, one answer for everyone at each five-minute mark | someone who keeps nine accounts of their own playing a game with one other player could see when that one comes. It takes nine open pages, for a maker who turned the pulse on, and says nothing of who |
| A day's 100 clips are used up by a crowd | half kept for people with a clip shown, 5 a day for each person, the switch | new people wait a day |
| Fan clips wait long for the encoder | one line makes 100 a day in 8 to 9 hours, and in about 18 if each took all its time; how many wait shows in the job's count | on a busy day a creator's clip may be hours in `making`, and longer while makers add clips. No time is promised. A second line is one more name in A4, once `max_instances` is more than 3 |
| A maker's clip finds no container | one fan line, and it starts nothing while a maker's clip waits | three makers in the same minutes, as today |
| Opening fan clips makes every month dearer than the last | the 100 a day, and the number on the owner's card | nothing deletes an old clip. About $47 a month after a year |
| The app is rolled back too far after a gate opened | the order of 9.2, and the release named in the gate's PR | months stay open until the newer release is back. No money moves wrongly |
| The pulse is slow on a busy day | one count for five minutes, a timed test on a day of a million beats, no page in the feed waits for it, and B1 stops past 100 ms | a page right after a mark may have no number |

## 14. Plan coverage

### 14.1 The roadmap's lines

| `plan.md` | Here |
|---|---|
| Names used everywhere (206) | Words above; `words/creators/` |
| The + opens Studio with both studios (207) | B5. The + and Maker studio are on `main` |
| Any member, any game, uploads only, small and fast (208) | 3.1, 3.3; A3, A4, A5, B6 |
| Checked first; the inbox tells; reports to the queue (209) | 3.4, 3.6, 3.10; A6, A7, A9, B11 |
| A maker can turn them off; the member is told (210) | 5.4, 3.3; B8, B6 |
| In the feed the creator leads, Play opens the game (211) | 5.1; B4, B7 |
| Streams in the feed: Watch here, Open on, Play; a creator links (212) | 4; A11, A12, B10. **"Plays muted" inside the feed isn't allowed by Twitch**, so it is the game's clip until Watch here |
| The creator's page: clips, streams, live now (213) | 5.3; B9, B12 |
| The game page shows both (214) | 5.2; B8, B12 |
| Creators paid from the maker's cut, when allowed (215) | 7; lane C |
| The pulse (217) | 6; B1, B2 |
| `set fan-clips`, `set playing-now`, `fan-clips…`, `streams…` in the terminal (697) | Z1 has every address. The commands come with the PR that opens their gate, because the npm package can't know a gate |

### 14.2 Scope rulings: drawn or planned, and not built here

| What | Ruling |
|---|---|
| "All fan clips of a game, live streams first" (plan section 3a, line 391) | No page is drawn. The game page shows 12, and there is no `See all`. When it is drawn, it is one page on `postsOfGame()` |
| A stream playing inside the feed (`#fresh.live`) | Not allowed (above). The game's clip stands in |
| Kick's player | Not until its age term is answered |
| "Save the last 30 seconds" in a game | The owner ruled it out |
| Texts and pushes when a clip passes or someone goes live | Slice 11 |
| `Inside Pixel Fern` with several members of a studio | Teams are slice 4b; shares by address work today |
| The switch Member, Maker, Creator on a profile (`.vsw`) | Not in this slice (15.4) |
| Search for clips or creators | Search finds games and people, as on `main` |
| Comments on a clip | Not drawn; talk is on the game's page |
| Subtitles made by Ruken | Not drawn; would send a clip's sound to a company |
| The switches for new games, the AI helper and the AI game check | Their own slices |
| Any change to the private ranker | Its contract doesn't change. Teaching it about posts is a later step with its own review |

## 15. Questions for the owner, and the defaults taken

Under the rule of 2026-12-17 05:42 UTC, each default below is taken, and each can be changed before its gate opens. **No unit but A13 waits for an answer to be written.** People see nothing of fan clips, streams or creator pay until its gate opens.

### 15.1 The questions, with what we recommend

**Yours to answer:** 1, 2, 3, 4, 5, 7 and 8. The others keep their numbers, because the text points at them, and are in a second table.

| # | Question | We recommend | Until then |
|---|---|---|---|
| **1** | **When our AI isn't sure about a fan clip, may a person at Ruken look at it?** You said yes on 12 December, also for first clips. Since then you dropped approval steps on everyday things | **Yes, for the ones it isn't sure of, and once more when somebody asks us to look again. Not for first clips** | It is sent back, and they can put another in its place |
| **2** | **May someone under 18 post fan clips?** Everyone would see the clip | **Yes, looked at by our AI like anyone's**, once OpenAI has answered our letter and the Privacy page says so. Only their nickname shows, with no picture | Only people of 18 and over can post |
| **3** | **How do creators under 18 get paid?** You said they are paid like anyone. No payout company has told us yet that it can | **They earn from the first day, and we tell them before they post that the pay waits.** Coinflow gets the question | Their money is written down as theirs and waits |
| **4** | **What is the most one paying player can bring creators?** A $9.99 membership puts $4.70 in the makers' pool. Without a limit, Sam could pay $9.99, post clips from a second, free account, tap Play on them, and get that money back each month, or more, out of what makers earn. **And what if a studio gives 10%, and has a bad month?** One game makes $100.00 and another loses $95.00 to refunds, so the month is $5.00. 10% of the first game is $10.00: creators would take all $5.00 | **At most $1.88 to one creator (40% of the $4.70), and $2.35 to all creators together (half).** Sam then pays $9.99 to get $1.88, and waits 14 months for the first $25. A creator like the one in the mockup still gets the full $19.07. A lower limit, $1.17, is safer, and would pay that creator $12.87. **And creators together get at most 10% of the studio's whole month, if 10% is what it gives.** In that month they share $0.50, and the maker keeps $4.50. **It means creators get less in a month with many refunds**, also when their own game did well | Built this way, and creator pay stays shut |
| **5** | **Is it fine that nobody checks the music in a clip first?** Our AI can't hear music | **Yes: one line before they post, a report button, and one press to take it down** | Built so |
| **7** | **Is the cost of fan clips fine?** At 100 clips a day: about $33 a month to make their sizes, about $18 of the $25 our AI may spend, and keeping them. **Keeping adds up**: about $4 more every month, so about $47 a month after a year | **Yes, with 100 a day as the stop.** More than that needs more money for the AI first | Fan clips stay shut |
| **8** | **When a creator's pay came from fake play, where does the money go?** For makers you said: to the makers' pool. But this money came out of one maker's part | **Back to that maker** | Built so |

**Nothing to answer, unless you see it another way:**

| # | What | Where it stands |
|---|---|---|
| **6** | **A service that knows pictures of harmed children** | Something to do, not to choose: apply to IWF's Image Intercept, which takes videos, and to Microsoft's PhotoDNA if that takes long. It is on the "fan clips" card. Fan clips stay shut until one is there |
| **9** | **A creator's pay waits until the new player can't take their money back** | Taken, because question 4's limits need it. Some pay comes one payday later |
| **10** | **`mediabunny`, which makes a clip smaller before it goes up** | Not now. We ask after the first ten people have posted, if the upload is what they wait for (section 3.11) |
| **11** | **Writing units before Slice 10 has merged** | **Decided on 2026-12-24: units may be written on branches now, and nothing merges before Slice 10 has.** It changes nothing on the site. You can stop it |
| **12** | **A person looks at each Twitch or Kick channel first** | No, by your rule of no approval steps on everyday things. A channel is stopped only after a stream of it was taken down |

### 15.2 Before it opens to people

One owner card for each gate. Until all of its card is answered, the gate stays shut.

**Card "fan clips" (`uploads`, then `young`)**

| Item | What there is to do or decide | Money or sign-in |
|---|---|---|
| Questions 5 and 7, and 2 for `young` | Above | **MONEY** (encoding, and storage that adds up) |
| **The matching service** (6) | Apply to IWF's Image Intercept, then to PhotoDNA if needed. We write the application; the owner sends it | **SIGN-IN** |
| **Our AI's looks** | On, with OpenAI's key, after their 28 days. That is the looks' own card | **MONEY, SIGN-IN**, already asked there |
| **Copyright** | Two things to set up: an address people write to, and one person registered with the US Copyright Office to receive it. The form is short, and we prepare it | **MONEY** (a small fee), **SIGN-IN** |
| **Words** | The Privacy lines about fan clips and the lock, the changed line about under 18, the rules for posting, the maker agreement's line about clips of a game, and the dates | the owner |

**Cards "Twitch" and "Kick" (`streams`, then `playerHere`)**

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **An app at each** | An account under Ruken's own name with two-step sign-in, an app, its key and its return address in Cloudflare | **SIGN-IN** |
| **Our reading of their terms** | We ask the creator's yes before we show their stream. Creators are paid for players who play 15 minutes, not for the player window, so we read "no compensation" as not about us. **We recommend writing to both and asking**, as with OpenAI. Streams' side can be left out of the pool by one constant if one says no | the owner's yes |
| **Kick and under 16** | Kick's terms don't allow its player on a site for children under 16, and Ruken takes members from 13. We link out and never load its player | the owner's yes |
| **How we hear that someone took back their yes** | An address Twitch and Kick may call, or asking about each channel once a day. We recommend asking once a day: nothing of ours is open to the web then | the owner |
| **Terms of Twitch and Kick on taking back a yes** | Read before `streams` opens: whether each lets us keep an unlinked channel's name and id for the 7 days once somebody took their yes back there, and longer while a person still has to look. If one doesn't, such a channel of it goes at once (4.1) | a look at their terms, then the owner |
| **Whether Kick's live check takes the app's own token** | Tried once with the real app, before anyone links a Kick channel. If it wants a person's token, Kick waits, and Twitch goes on without it | a look, once the Kick app is there |
| **How each marks a stream for grown-ups** | Built: any label hides the stream. Which are fine to show, checked against real answers before the first stream shows | the owner |
| **Twitch's player in our page** | A look at the real player in each layout. It sets cookies of its own, two of which last about 13 months, and the Cookies page says Ruken has none "that follow you to other websites", so the page needs a new line, and maybe the consent question a third row | the owner |
| **Words** | The Privacy line about channels, with the 7 days an unlinked one is kept and what outlives an account for up to 12 months (new, and the owner hasn't read it yet), and the dates | the owner |

**With `brings` and `pool`**

| Item | What the owner must decide |
|---|---|
| **Keeping who came from which post** | It is new, it is about people, and the yes of 2026-12-22 for `Who brought you` doesn't cover it. Its line is in 15.5 |
| **Question 4** | The two numbers, and that creators get at most the studio's percent of its whole month |
| **Rolling back** | Nothing to decide. The PR that opens `pool` names the release that is safe to go back to (section 9.2) |
| **The maker agreement** | That a studio may give part of its money to creators, that everyone in its split must agree, and what creators are promised |
| **An agreement for creators** | One page to write and publish: what they agree to when they post and when they earn. None exists. We propose the words, like the others in 15.5 |

### 15.3 Before real money

All of Slice 10's "real payouts" card, and:

| Item | What the owner must decide or sign in to | Money or sign-in |
|---|---|---|
| **Creators under 18** (question 3) | Whether Coinflow pays someone under 18, alone or with a parent, and from what age | Coinflow |
| **Creators' tax forms** | To set up with the payout company: the same forms as makers. And to ask it: whether creators in other countries can be paid | **MONEY** |
| **The first months' numbers** | How often a player reached the limit, and how many accounts look made for it | the owner |
| **A banned creator's money** | Slice 10's open question about makers, for creators too | the owner |
| **A first month together** | One studio with a pool, one creator, one small amount, with the owner | **MONEY** |

### 15.4 Where two rules or pictures disagree

| This | And this | Taken |
|---|---|---|
| "a person sees the unsure ones, a new creator's first clip and every ask to look again" (2026-12-12 04:30) | "should not need approval, that's dumb" (2026-12-22), and our AI looks at everything posted (2026-12-23) | Our AI alone, and a switch for the rest (question 1) |
| The AI looks' own spec: "no fan clip passes on the AI's word alone", for the music (its section 6) | The same | Reports for the music (question 5). **That spec has to follow the answers**: its lines are listed below |
| `#c-clip.chid` and its row in `#c-home`: `Its maker turned fan clips off.` | It would tell them, by what it doesn't say, when it was a block | One sentence for all four reasons (section 3.2), and no row in the inbox |
| `#c-clip.cback.cappealp`: a sent-back clip can be looked at again | Nobody looks until question 1 is answered | It comes with A13. A taken-down one has it from the start. `Pick another video`, beside it, is built |
| `#fanclips` draws a room of its own | `/staff/held` and `/staff/reports` have the cards | Those rooms |
| "a game's creator pool is shared among its creators by the real players each brings" (2026-12-12 03:59) | One friend's $9.99 account could take a whole month's pool of a game with few creators | Shared as the rule says, but one payment brings one creator no more than 40% of what it put in, and all of them no more than half, over all months; the rest stays with the maker (question 4) |
| `Creator pool · 10% of what your games made`, and each game's part goes to its own creators | A month can be smaller than what one game made, after refunds and lost disputes on others | 10% of each game, and together never more than 10% of the whole month (question 4) |
| `38 players · 26 from fan clips · 12 from streams`, beside `rosaplays · 11 from a fan clip · $19.07` (`#cpool`) | With 38 players over 6 creators, some have fewer than 10. The numbers together give theirs away | As drawn when every creator of the game has 10 or more. Otherwise what the game paid and to how many, and names, with counts from 10 up and no amount beside them (7.4) |
| `4 players brought` (`#c-earn`, `#c-stmt`) | The Studio hides counts under 10, and a small one tells on a person | `Fewer than 10 players brought`, there and on `#cpool`. `11 players brought` stays as drawn |
| "people who tapped Play … and then played 15 minutes or more" (the same card) | `#cpool`: "were new to that game, and played 15 minutes or more" | The mockup, which is stricter and later |
| "if fake it goes back to the makers' pool next month" (2026-12-12 04:53) | A creator's pay came from one maker's part | Back to that maker's studio (question 8) |
| "creators under 18 can earn and are paid like anyone" (2026-12-12 04:14) | No provider has said it can pay them; Slice 10 waits | They earn now and are paid once Coinflow says how (question 3) |
| "any member can post" and "a creator links their Twitch or Kick" | A person under 18 has a page for friends only, and a live stream can't be checked first | They post, shown by nickname only, once question 2 is answered. They link from 18 |
| `#c-up`: "Fan clips can be up to 1 GB" | 100 MB in one request at Cloudflare | 95 MB |
| `#fresh.live`: the stream plays without sound under our buttons; "plays muted" (`plan.md` line 212) | Twitch's and Kick's terms | The game's clip until Watch here |
| `.live.watch`: `Sound is on, tap to mute` over the player | The same | Outside it |
| `#fresh.live.kick`: Watch here | Kick's age term | `Watch on Kick` |
| `2,310 people watched it` | Counting people means keeping who watched | `Watched 2,310 times` |
| `184 tapped Play` (`#c-clip`) | The same | Built, as how often Play was tapped, with nothing about who (section 5.1) |
| `December so far $14.80` (`#c-earn`) | What the month comes to isn't known before its final: the pool grows until the last day, others bring players too, and refunds take some back. A number that goes down tells someone they lost money they never had | `December so far` with how many players, in tens, and the money at the final. |
| `Paid this year` (`#c-earn`) | One payout covers making, sharing and posting | Built, over all of a person's payouts, and it says so for someone who does more than post |
| The switch Member, Maker, Creator on a profile | Slice 7 built one page with everything on it. The switch would change that page for every maker and member | Two tabs, and no switch. It is a unit of its own, for all three kinds at once |
| `#c-sent` and `#c-clip`: "A person looks at every fan clip" | Our AI looks (2026-12-23) | `Our AI looks at every fan clip before others see it.` (proposed) |
| "When nobody is playing, the mark hides" | A small number tells on a person. The Privacy page says "Only friends can see what you're playing now", and the Studio hides counts under 10 | Hidden under 10, `Fewer than 10` on the maker's card |
| The mark's green, `#a8eab3` | It isn't one of the colours in Wada's book, and the owner's rule is that every colour is | `--sage`, Glaucous Green, the nearest one the site has, with `--dim` round the dot |
| `312 playing` | An exact number that moves by one can be watched | Whole tens, once in five minutes: `310 playing` |
| Privacy, for under 18: "Others see just your name, address, counts and Follow" | "Any member can post", and a clip carries its creator's nickname | The line changes in the PR that opens `young`. Until then no clip of theirs shows |
| `#live` draws one switch, "Fan clips and streams" | "a maker can turn fan clips off", "a maker decides" about each | One switch, as drawn |
| `#c-home` for a creator who is live: "We only see that you're live and what you're playing" | We also read the title and how many watch | The words say so (section 4.1) |
| `Only makers 18+ send 18+ games`; anyone posts a clip of any game | An 18+ game's clip by someone younger | Nobody posts a clip of a game they're too young for |
| Ruken's own games are played with no account (2026-12-22) | Creators are paid for members who pay | Their clips show, and bring nobody money |

**What to change in the AI looks' own spec once the owner has answered.** Not before. It is `2026-12-23-ai-moderation-design.md`, and the lines are h19's (`cffaf563`):

| Line | It says | After | If the answer is as we recommend |
|---|---|---|---|
| 354 | With no answer a person looks. A person sees a creator's first clip, every unsure one, every look again, and everyone under 18 | questions 1 and 2 | With no answer in a day it is `failed`. A person sees an unsure one and every look again. A first clip, and one by someone under 18, is looked at like anyone's |
| 364 | Until something can hear music, no fan clip passes on the AI's word alone | question 5 | It does. A report takes it down |
| 366 | No AI passes a clip alone until a matching service is chosen | nothing | It stays true, because `uploads` waits for that service |
| 648 and 702 | Fan clips are Unit C2, with a `ClipJudge`, and the music waits for a person. A person hears every clip before it is public | question 5 | They are units A6 and A7 of this spec, with no `ClipJudge`. A person hears a maker's clip, and nobody a fan clip |
| 719 | Fan clips get a line of their own on the legal pages once they open | nothing | It stays. The PR that opens `uploads` brings the line |

### 15.5 Decisions taken at their recommended default

Besides what 15.1 and 15.4 say:

1. **A refund or a lost dispute takes back what that player brought**, from the creator's next pay, as Slice 10 does with a fan's part. A creator who has only asked to leave is still charged, until their account is cleared; a maker isn't, in Slice 10. A dispute reversed after the maker has gone gives the creator nothing back, so that nobody has to pay it. A creator below zero owes it to later months, never by sending money.
2. **The smallest payout is the makers' $25, and it is one sum**, over making, sharing and posting.
3. **Ruken knows the game because the creator is playing it on Ruken.** No category, no title, no call from Twitch or Kick, no token kept.
4. **The feed never plays a stream.** Watch here does, on Twitch only, after a press, at 400 by 300 or more.
5. **The first page of a visit loads without posts. They are asked for at the person's first move**, and then there is at most one after every fifth clip, from a game on the same page, and none twice in a visit. It keeps what loads first as it is, and somebody still meets their first post after five clips.
6. **Limits**: 2 on their way, 3 an hour, 5 a day and 100 kept for each person; 100 a day for all of Ruken, half of it kept for people who have had a clip shown. One is made at a time, and makers' clips go first.
7. **The pulse** counts the 3 minutes that end 10 seconds before each five-minute mark, rounds down to ten, and is the same for whoever asks until the next mark. It opens by the owner's word, off for every game.
8. **Report counts never hide a clip.** One harm report does, until a person has answered, once for each post. On a stream it holds all that creator's streams. Once one of a person's harm reports is answered `Leave it up`, none of theirs hides anything, until one is found right.
9. **A player counts once for a game, ever**, if they reach 15 minutes within 30 days of the tap, at the final of that month or, if later, of the month their payment reached the pool. If the clip was down or the payment given back just then, a later final can still count them, for 90 days.
10. **Only paying members count**, as for the makers' pool. Nobody in a studio's split earns from its creator pool, and a maker earns nothing by clips of their own game.
11. **Extras and the makers' pool are "what your games make".** Fans and fixes aren't.
12. **New shares and a new pool can't be asked at the same time.**
13. **A creator who deletes their account stops at once and is paid first**, by Slice 10's rules and its 80 days.
14. **Clips start on for every game**, and makers are told before `uploads` opens.
15. **Posting needs no membership and no play first.**
16. **Saved and shared streams show the game's clip**, since a still from Twitch may be kept 24 hours at most.
17. **From the terminal you can post, list and delete clips, unlink a channel and read your pay**, and set both switches. Each command ships with the gate it needs. Linking opens the browser. The pool and a bank can't be changed there, as Slice 10 has it.
18. **Slice 10a stays after Slice 10 and before 11.** Public launch doesn't wait for its gates.
19. **Outside production only the repository's sample clips can be sent**, because a preview's address and test sign-ins are public.
20. **Nothing under `/c/` is for search engines**, whoever posted it.
21. **A clip or stream under a harm report that nobody answered is locked, not deleted**, when its creator deletes it, unlinks, or closes their account.
22. **A new clip can take the place of one that was sent back or failed**, in the same post and with the same words, as the mockup says.
23. **A fan clip's file has an address for one reader and five minutes**, so playing it doesn't ask the database.
24. **A clip locked by mistake is made again from its largest size**, and shows when all its sizes are there.
25. **After a no, a studio can't ask about its creator pool for 7 days**, whoever said it. A question that not everyone answered yes to ends by itself after 7 days, so its end tells nobody of a no.
26. **A creator's pay can wait a payday**, until the new player can't take their money back (question 9).
27. **Fewer than 10 players is all a creator or a maker reads about a small count**, and money given back is one line that names no game. The month so far is in tens. Amounts stay exact but beside a small count on the studio's page, and 7.4 says what they can still tell.
28. **Of two payments for one day, the one that started first counts**, then the lowest id.
29. **A fan clip that is clearly bad is sent back with its reason, also when it is from a game.** Only a maker's clip gets the benefit of the doubt there, because it is up already.
30. **A creator can ask about each decision once**: about a clip that was sent back, once section 3.12 is there, and about each time that a person took one down.
31. **A post that was taken down brings its creator nothing**, also when they delete it before the month is final.
32. **A person reports a post once, and once more if it could harm a child.**
33. **An unlinked channel is kept for 7 days, hidden**, and longer while something about a stream of it is open, also when its account is closed, but then for 12 months at most unless a stream is locked (4.1, 9.3).

**Proposed words** (Gate 6), not approved, besides the ones marked in the sections above. Nothing is stored that one of these doesn't describe, and each says how long, as section 9.3 has it. The unit that builds a table reads its line again, and so does the PR that opens its gate:

- Privacy, with `uploads`, what you post: `Fan clips you post. We keep the clip and your words. We count how often it was watched and how often someone tapped Play on it, never who. Before anyone else sees it, OpenAI's AI looks at still pictures from it and turns what is said into words. We don't say who posted it. We delete where and when it was filmed. When you delete the clip or your account, the clip and your words are gone. We keep that there was a post, without your name.`
- Privacy, with `uploads`, what you do with others' clips: `Clips you like, save or repost. We keep which ones, until you undo it or delete your account.` And: `Clips you report. We keep what you said, and we never tell the creator it was you. When you delete your account we delete your reports. One that a person still has to look at stays until they have, without your note.`
- Privacy, with `uploads`, the lock: `If a clip or stream may harm a child, we lock it and keep it, even if you delete it or your account, and we may have to report it. If that was a mistake, we delete what we kept about you after 7 days.`
- Privacy, with `uploads`, once a matching service is chosen: `We also check each clip against a list of known pictures of harmed children, kept by` its name.
- Privacy, with `young`, in place of the line about under 18: `If you're under 18, your page is for friends only. Others see just your name, address, counts and Follow, and any fan clip you post, with your nickname on it. OpenAI's AI looks at your clip first, like everyone's.` The rest of that line stays.
- Privacy, with `streams`: `Your Twitch or Kick. If you link one, we keep its name and its number there, and check if you're live while you play. We show your stream beside the game. We keep its title and how many watch for a day at most. We keep when you were live, in which game and where. Unlink it or delete your account, and we hide the channel at once and delete it 7 days later. We keep it longer while a stream of yours is locked, while we have stopped your streams, or while someone said that one could harm a child and a person hasn't looked yet. If we stop your streams, we keep that we did. If you delete your account, we keep that without your name, and if your streams were still stopped, we keep the channel for 12 more months. If a stream of yours is locked, we keep the channel until a person has answered.` **New: the owner still has to read this one.** The 7 days, the 12 months, and that a channel outlives the account while a stop is open, came after the other lines.
- Privacy, with `brings`: `Which clip or stream brought you. If you tap Play on one and the game is new to you, we keep which one it was, so its creator can be paid. They and the game's maker see how many people came once there are 10, never who. If it didn't count, we delete it after 90 days, or when the month it could count in is final, if that is later. If it did count, we keep it after you delete your account, without your name.`
- Privacy, with `pool`: `What creators earn. We keep what you earned, from which games, what we paid you, and if we held some of it and why. We keep it after you delete your account, without your name. If you ask about a line, we keep your question and our answer until then.` And: `Creator pools you were asked about. If everyone said yes, we keep who agreed. If not, we delete a no after 7 days and every other answer within a day of the end of the question.`
- Cookies, with `playerHere`: `When you press Watch here, Twitch plays the stream and may keep its own cookies on your device. They are Twitch's, and Twitch can know you watched.`
- A creator's rows: `Your fan clip is in the feed.`, `We couldn't put your fan clip in the feed.` with the reason, `Your fan clip came down.` with the reason.
- A locked clip, to its creator: `We're checking this clip.` and nothing else.
- The pool, for a week after a no: `You can ask again from 14 January.`
- The pool, to its maker for 30 days after a question that changed nothing: `Your last question is over. It changed nothing. A question ends after 7 days, when you take it back, or when someone in it can't be asked any more.`
- The pool, where the limit acts: `One player can bring only so much. What's over stays with you.`
