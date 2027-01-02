# The game page

Part of the [component and architecture map](README.md). Mockup: `game.html` (267 states in the gallery). Approved by the owner 2026-12-11 03:40 UTC, after its Fable passes; fan clips, versions and the try link were added the same day. Slices: `games` (roadmap slices 3 and 4), `reviews` and `talks` (slice 5), `store` (slice 9), `makers` for playtests (slice 4), `creators` (slice 10a). Address: `/g/<game>` (drawn in the texts), with inner pages under it (`/reviews`, `/talks`, `/talks/<talk>`, `/updates`, `/achievements`, `/store`, `/edit`).

One page per game: the clip on top, then a column of tiles. Each tile shows a taste and has one "All ..." button that opens an inner page. Questions and forms open as cards over the page. A maker can dress the page in their own colours ("Make it yours"), so the page is drawn twice: in Ruken's colours (`#ruken`) and in the maker's (`#custom`).

## Components

Shared: AppShell, TopRow, MenuBar, LanguageButton, Card, Dim, Toast (with Undo), Button, FollowButton, IconButton, Chips, Face, Stars, ReviewCard, Skeleton, Spinner, FailedState, EmptyState, MessagePage, ShareCard, ReportCard, SignInAskCard, BuyCard, CardForm, GamepadHelpCard, GamepadKeyboard, HintRow, FocusRing, ClipPlayer, ShowMore.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **GameTop** | the clip, the name, the kind, the maker, whose face and name open their page, with Follow and the bell, the tags, and the action row | `.clip`, `h1`, `.tag`, `.stat` |
| **PlayButton** | the one main action. Its words and what it does follow the game's state and who is looking (table below) | `.main.solid` |
| **ActionRow** | Wishlist, Repost, Share, and for a game not out yet "Ask to playtest" | `.row` |
| **PictureStrip** | pictures and videos in a row; "More pictures and videos" moves it on | `.strip`, `#ruken.strip2` |
| **MediaViewer** | a picture or video on the whole screen: Back one, Next one, Pause, Sound, Watch again, Share, Close | `.viewer` (`.viewing`) |
| **Tile** | one titled box in the column, with a taste and one "All ..." button | `.tile`, `.wide`, `.tbot` |
| **AchievementRow** | picture, name, how many players have it, "New" for a new game, a hidden one until earned | `.ach` |
| **ExtraRow** | one thing to buy: picture, name, price, Buy, or "Yours" | `.dlc` |
| **PassBox** | the game's pass: what is in it, Buy, "Yours", season over | `.clubbig`, `.passhave`, `.seasonover` |
| **GoodToKnow** | age mark, what it plays with, languages, size | `.meta` |
| **UpdatePost** | one "What's new" post from the maker | `.post` |
| **TalkRow** | a talk's title, who started it, replies, last reply; pinned and "from the maker" marks | `.tk`, `.pin`, `.mkb` |
| **TalkThread** | the first post, then replies, replies to a reply one step in, likes, Reply box at the bottom | `#thread` (`.conv`, `.kid`) |
| **FanRow** | who is live now, then fan clips; "Post a fan clip"; the maker sees the switch | `.tfc`, `.fans` |
| **GameTile** | a small game picture with its name, used by "More from" and "More like this" | `.art` |
| **VersionPicker** | "Which one?": every version open to you, then Play. Built as `VersionPick`, which loads with the first press of Play | `#edp` |
| **GrownUpGate** | "This game is for grown-ups": I'm 18 or over, Go back | `#adult` |
| **HelpAskCard** | "Get help from <maker>": pick what it's about, say what happened, send | `#helpp` |
| **ThemeEditor** | "Make it yours": more colours, swap colours, title font, banner picture, Save my page | `.edit-panel` (`#edit`) |

## What Slice 9 built

- The tile on the game page is `StoreTile`, and `/g/<game>/store` is `StorePage`. `?buy=<extra's code>` opens the card on one extra, so signing in, joining and the age check can come back to it.
- **ExtraRow** and **PassBox** are one component, `ExtraRow`: the pass is the first row, larger. A row says a price with Buy, `Yours`, a price alone, or that the season is over.
- Buy is `BuyFlow` with the Payment machine of [components.md](components.md#payment). It pays with a new card or crypto. Both are made up on a preview.
- **While nobody can buy, which is so in production, there is no store:** no tile, no price, and the page is `404`. Someone who owns an extra keeps it and sees it in `/me/owned`. A game with nothing to sell has no tile either. While buying is off for a bit, or Ruken turned one game's store off, a preview says so and sells nothing.
- **AchievementRow** says a percent from the 50th player on, `Fewer than 10 have it` below ten, and `New` before that. A retired one stays only with whoever earned it.

**Drawn, not built:** saved cards, `.apay`, the phone apps' prices and `site.html#storebuy` (Slice 11 or the paid-launch card), and bundles and sales.

## What Slice 10a built

On `/g/<slug>`, the page asks `/api/games/<slug>/fan-clips` for who is live and up to twelve clips. **FanTile** opens a post at `/c/<post>`. Post a fan clip takes the game along to `/studio/creator/post`. Change goes to `/make/<game>#in-feed`. With both gates shut in production, the page skips the request and the row.

## State machines

### The page itself

Loader: loading (`#ruken.loading`), shown, and three message pages in place of the page: the game is not on Ruken right now or any more (`#gone`, two wordings), no such game (`#missing`), no connection (`#offline2`). The clip has its own small Player machine (`#ruken.clipfail`, `.trying`, `#soundon`).

### The game's state and the Play button

```mermaid
stateDiagram-v2
  [*] --> notOutYet: #soon
  notOutYet --> notOutYet: Wishlist on and off (#soon.wished, .unwished, .wishfail)
  notOutYet --> comesOutToday: #soon.today
  comesOutToday --> out: #ruken.outnow (from your wishlist)
  notOutYet --> out
  out --> away: the maker or Ruken takes it down (#gone)
  away --> out
```

| Who is looking | Game out | Game not out yet |
|---|---|---|
| Signed out | Play asks to sign in first (`#ruken.signedout.signin.toplay`) | Wishlist and Ask to playtest ask to sign in |
| Signed in, not a member | Play opens Join (owner, 2026-12-06 15:18 UTC) | Wishlist, Ask to playtest |
| Member | Play; with more than one version open, "Which one?" first (`#ruken.editions`); a grown-ups game asks the age once (`#adult`); a game played before says "Keep playing" | Wishlist, Ask to playtest |
| Playtester | the same as a member | "Start playtesting" and a quiet "Leave the playtest" (`#soon.tester`) |
| The game's maker | "Edit in studio" beside Play (`#ruken.owner`) | the same |

### Asking to playtest

```mermaid
stateDiagram-v2
  [*] --> notAsked: #soon
  notAsked --> asked: Ask to playtest (#asked); did not save (#soon.askfail)
  asked --> notAsked: Stop asking, after its question (#asked.takeback, .busy, .nosave, then #soon.unasked)
  asked --> notThisTime: the maker says no (#asked.declined)
  asked --> picked: the maker says yes (#soon.invited)
  picked --> testing: Start playtesting (#soon.tester)
  testing --> notAsked: Leave the playtest, after its question (#soon.left)
  notAsked --> tryLinkAsk: opened a try link without being picked (#soon.trylink)
  tryLinkAsk --> asked: Ask to playtest
```

A playtester the maker stops is not told; the page goes back to "Not out yet" (owner, 2026-12-06 02:48 UTC).

### Small switches on the top

Each is a Command with Undo in a toast: Follow (`#tapped`, `#ruken.unfollowed`, `#ruken.followfail`), the bell "Get updates" (`#ruken.news`, `#ruken.newsoff`, `#soon.news`), Repost (`#tapped`, `#ruken.unreposted`), Wishlist. Signed out, each opens the SignInAskCard (`#ruken.signedout.needsign`), which says "the people you follow".

### Inner pages

| Inner page | Its machine | Drawn states |
|---|---|---|
| All reviews (`#reviews`) | Loader with ShowMore | sorted Most helpful, Newest (`.newest`), Lowest first (`.lowest`), From playtesters (`.testers`, `.noplaytest`); yours on top (`.mine`, `.mine.answered`); more (`.more`, `.more.busy`, `.more.moreoff`); loading; can't review before 15 minutes played (`.cantreview`); opened while playing (`.fromplay`) |
| Write a review (`#write`) | Form + Command | nothing picked, stars only is enough, filled, typing, no stars picked, posting, didn't post, change (`.editing`), then "Posted: thanks" (`#mine.posted`); delete is at once with no question and no Undo |
| All talks (`#talks`) | Loader with ShowMore | Busy now, Newest, From the maker; none yet; more |
| A talk (`#thread`) | Loader + Form + Command for the reply box | no replies, more replies to one reply (`.more`), all replies, your own talk (`.mytalk`), posted and changed marks, closed by the maker (`.closedbar`), signed out ("Sign in to reply"), picture or clip in the first post opens the MediaViewer |
| Start a talk (`#newtalk`) | Form + Upload + Command | title and words, Add a picture (being added, didn't go up), posting, didn't post, change (`.editing`) |
| What's new (`#updates`) | Loader with ShowMore | none yet (`#ruken.updates0`), more |
| Achievements (`#achievements`) | Loader | All, I have (`.gotten`), Still to get (`.toget`), none, all done, a new game, didn't load |
| Store (`#store`) | Loader | pass on top, extras under it, yours marked, season over, didn't load; in the phone apps the prices are the store's and Buy leaves for `site.html#storebuy` (`.inapp`) |

### Cards over the page

```mermaid
stateDiagram-v2
  [*] --> page
  page --> share: Share (#sharep)
  share --> allFriends: #sharep.friends
  share --> moreWays: #sharep.ways
  share --> page: sent, with Undo (#sharep.sent)
  page --> buy: Buy (#store.buy)
  buy --> crypto: Pay with crypto (#cryp2)
  buy --> bought: paid (#bought)
  bought --> page: Play it now, or Back to the store
  page --> report: Report this game, review, talk or reply (#report)
  report --> reported: #reported
  page --> help: Get help (#helpask)
  help --> helpSent: #helpsent
  page --> versions: #ruken.editions
  page --> gamepad: the middle button (#padhelp)
  page --> makeItYours: the maker's own page (#edit)
  makeItYours --> leaveAsk: leaving with changes (#leave2)
```

- Share is the shared ShareCard; here it shares the game or a talk, and a talk shared with friends lands in each friend's inbox (owner, 2026-12-11 00:39 UTC).
- Buy is the shared BuyCard with the Payment machine: saved card, another card, add a card, the phone's wallet (`.apay`), crypto (`.cpay`, `.cfail`), paying, didn't go through.
- Report is the shared ReportCard; the reasons change with what is reported (`.ongame`, `.onrev`, `.ontalk`, a reply).
- Make it yours: Form + Upload (the banner picture is checked before it shows, "Being checked") + Command (Save my page: saving, try again, saved).

## Page flow

- In: the game's name on the feed, a tile on a profile, search, an inbox row, a shared link, "Game page" on the Play card, "All reviews" from the Play card (the game waits behind).
- Out: Play (`play.html`); Join for a signed-in person who is not a member; the maker's page (`profile.html#maker`); a tag opens search on the feed; a fan clip or a live stream opens on the feed (`feed-a-reels.html#fresh.fanclip`, `#fresh.live.watch`); "Post a fan clip" and the maker's "Change" open Studio; "Edit in studio" opens the game in Maker studio (`studio.html#live`); another game's tile opens its game page; Back to the feed and Search from the message pages.

## What it needs from the server

`games`: the page in one read (the game, its state for this person, its pictures and clips, the maker's colours, counts for each tile), the versions open to this person, is it a grown-ups game. `actions`: follow, bell, repost, wishlist, share to friends. `playtests`: ask, stop asking, leave. `reviews`: score and bars, list by sort, mine, post, change, delete, was it helpful, the maker's answer. `talks`: list by sort, one talk with replies, start, change, delete, reply, like. `updates`: the maker's posts. `store`: the pass, extras, what is mine, buy. `achievements`: all, with mine. `creators`: live now and fan clips for this game, are fan clips on. `moderation`: report. `help`: send a help ask to the maker. `theme`: read and save the page's colours, font and banner.

## Not drawn or not settled

- An invited playtester can also wishlist the game (owner, 2026-12-12 07:06 UTC); the mockup already shows both buttons.
- The reply box and the review form are whole pages on a phone and cards nowhere, while Get help and Report are cards. The builder should keep this as drawn.
- The pass and extras show two prices in the markup (`$4.99` and `$5.49`): the second is the phone app store's price, shown only in the apps.
