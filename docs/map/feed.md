# The feed

Part of the [component and architecture map](README.md). Mockup: `feed-a-reels.html` (direction A, Reels with clear glass; 92 states in the gallery). Approved by the owner 2026-12-06 00:41 UTC ("Feed is gold"); fan clips, live streams and the playing-now mark were added on 2026-12-11. Slices: `feed` (roadmap slice 2), `actions` and `sends` (slice 5), `creators` (slice 10a). Proposed addresses: `/feed`, `/feed/followed`, `/feed/your-turn`, `/search`; a shared link to a game opens that game's clip at the top of the feed.

The clip is the whole screen. Controls float on it as separate pieces of glass. Tapping the clip opens the game page; tapping Play opens the game.

## Components

Shared: AppShell (over a clip), MenuBar, Wordmark, Tabs (Fresh, Followed, Your turn), IconButton, PlayButton, FollowButton, ActionRail, Face, ClipPlayer, Toast, Card on glass, Dim, ShareCard, ReportCard, SignInAskCard, GamepadHelpCard, GamepadHelpButton, GamepadKeyboard, SearchField, GameTile, PersonRow, EmptyState, FailedState, QRBox, Spinner, FocusRing.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **FeedPager** | one clip per screen; swipe up and down, or the Previous and Next buttons on a computer, or the gamepad; sideways swipes step through the tabs | `.stage`, `.updown` |
| **ClipInfo** | bottom left: the maker's face and name, which open their page, Follow, the game's name, one line, Play | `.who` |
| **ClipMarks** | small marks that need no words: a friend's face with a repost or like badge, the playtest mark, "312 playing" beside the name when the maker turned it on | `.social`, `.ptchip`, `.pnow` |
| **FanClipInfo** | the creator's face with a small camera mark, their name and words (two lines, then "more"), and "by Pixel Fern" under the game's name | `.cr`, `.cmark`, `.byline`, `.capmore` |
| **LiveInfo** | LIVE and how many are watching; Play, Watch here, Open on Twitch or Kick; after it ends, "was live, ended 2 hours ago" | `.livetag`, `.endtag`, `.lvacts` |
| **StreamViewer** | Watch here: the stream in a frame with Back to the feed, the creator, sound, the game's name and Play, Report this stream | `.stream` |
| **TasteCard** | "More or less like this?": Less, More; on Your turn it also holds Remove; Report this game | `#taste` |
| **SearchPage** | Find a game: results in three groups (Games, Makers, Members) | `#search` |
| **FeedEnd** | the last card of Followed and Your turn, with Back to Fresh. Fresh never ends: it shows this card ("That's all for now", Watch them again) only when it has no game to show | `#qr .empty` blocks |
| **SoundCue** | the first time Ruken opens, the Sound button pulses; no words, no card (owner, 2026-12-06 00:25 UTC) | `.hints` |

## What Slice 10a built

With the gates shut in production, the feed gets games alone. On a preview, the first move lets the feed ask `/api/feed/posts` for posts. The first can follow five games. A shared `/c/<post>` opens that post first or gives the same missing page as any other hidden post.

**CreatorInfo** puts the creator first and the maker under the game. **CreatorPanel** opens Share, More, **ClipReport** or **StreamViewer**. Playing now shows beside a game only when its maker allows it and at least ten people count.

## State machines

### The feed page

```mermaid
stateDiagram-v2
  [*] --> loading
  loading --> showing: clips arrived
  loading --> offline: no connection (sheets.html#offline)
  showing --> showing: next or previous clip
  showing --> loadingMore: near the end
  loadingMore --> showing
  showing --> showing: Fresh has no more to ask for, so its clips come again
  showing --> end: no more clips in Followed or Your turn (#end.followed, #end.yourturn), or none at all in Fresh (#end)
  end --> showing: Back to Fresh / Watch them again
  state showing {
    [*] --> Fresh
    Fresh --> Followed
    Followed --> YourTurn
    YourTurn --> Fresh
  }
```

Each tab has its own list and its own empty and signed-out states:

| Tab | Has clips | Nothing yet | Signed out |
|---|---|---|---|
| Fresh | `#fresh` | never empty | plays for everyone |
| Followed | `#followed` | `#followedempty` | `#followedout`: Sign in to see makers you follow |
| Your turn | `#yourturn` | `#yourturnempty` | `#yourturnout`: Sign in to see games friends send |

### One clip (Player, with what kind of clip it is)

```mermaid
stateDiagram-v2
  [*] --> loading: #loading
  loading --> playing
  loading --> failed: #failed
  failed --> loading: Try again
  failed --> [*]: Next game
  playing --> playing: sound on or off (#fresh.soundon)
```

A failed clip keeps the game's name, maker and Play (owner card, 2026-12-05 23:16 UTC).

| Kind of clip | Hash | What differs |
|---|---|---|
| A game out now | `#fresh` | Play |
| Not out yet | `#soon` | Wishlist instead of Play (`#soon.wished`) |
| You can playtest it | `#playtest` | the playtest mark; Play starts the playtest |
| Reposted or liked by someone you follow | `#reposted`, `#liked` | the friend's face with a badge |
| A fan clip | `#fresh.fanclip` | FanClipInfo; Follow follows the creator (`.tapped`, `.unfollowed`); long words fold (`.longcap`, `.capopen`) |
| Live now | `#fresh.live` | LiveInfo; Watch here opens StreamViewer |
| A stream that ended | `#fresh.live.ended` | the saved stream plays like a clip |
| Playing now | `#fresh.playing` | the count beside the name |

### Taps on a clip (Command machine each)

| Tap | Drawn | Signed out |
|---|---|---|
| Like, Save, Repost, Follow | `#tapped`; didn't save `#tapped.nosave` (Toast) | Sign in first (`#ask`) |
| Unfollow | `#followed.unfollowed` (Toast with Undo) | |
| Wishlist | `#soon.wished` | Sign in first |
| Remove from Your turn | `#yourturn.removed` (Toast with Undo) | |
| Play | member: the game opens; signed in, not a member: Join; signed out: Sign in first | |
| More or less like this | TasteCard `#taste`, `#taste.less`; on Your turn `#yourturn.taste` | Sign in first |

### Share (ShareCard)

```mermaid
stateDiagram-v2
  [*] --> nobodyPicked: #share
  nobodyPicked --> onePicked: #share.picked
  onePicked --> severalPicked: #share.multi
  nobodyPicked --> allFriends: #friends
  allFriends --> onePicked: #friends.picked
  onePicked --> sending: #share.sending
  severalPicked --> sending
  sending --> sent: #share.sent, #share.multi.sent
  sending --> didntSend: #share.sendfail
  didntSend --> sending: Try again
  sent --> onePicked: Undo, while the card is open
  nobodyPicked --> copied: Copy link (#share.copied)
  nobodyPicked --> moreWays: #ways
  moreWays --> qr: QR code (#qr)
  [*] --> noFriends: #share.nofriends
  [*] --> signedOut: #share.shareout (link, More ways, Sign in to send it to friends)
```

### Search

```mermaid
stateDiagram-v2
  [*] --> blank: #searchstart
  blank --> looking: typing (#searchwait)
  looking --> results: #search (.gamesonly .srmem)
  looking --> nothing: #searchnone
  looking --> notWorking: #searchfail
  notWorking --> looking: Try again
  results --> blank: Clear
```

A game opens its game page; a maker or member opens their profile; Follow works in the results (`#search.tapped`).

### Watch here (StreamViewer)

Ask first → `loading` (`#fresh.live.watch.wload`) → `playing` (`#fresh.live.watch`, Twitch) → `too-narrow`, `ended` ("Rosa's stream ended", Play Moss Runner, Back to the feed) or `failed` (`.wfail`, Try again, Open on Twitch).

Kick opens the channel outside Ruken. The viewer checks `/api/creators/stream/<post>` for the end of a stream.

### Report

The shared ReportCard with three subjects: this game (`#report`), this fan clip (`#fresh.fanclip.report`), this stream (`#fresh.live.report`). After Thanks, the clip leaves the feed unless the person kept it (`#reported.keep`).

## Page flow

- In: opening Ruken; Start playing on the landing page; a shared link (that clip first); Back from a game, a game page or a profile; the menu bar's Feed.
- Out: the clip → game page. Play → the game (or Join, or Sign in first). The maker's or creator's face and name → their profile. Search → game page or profile. Menu bar → Studio home, Inbox, your own page. Watch here → StreamViewer and back. Open on Twitch or Kick → outside Ruken.

## What it needs from the server

`feed`: a page of clips for a tab (ranked by the private ranker, or the public one when that is down), each with the game, maker, counts, your marks and what kind it is; search. `actions`: like, save, repost, follow, wishlist, taste (more or less), remove from Your turn, each as a command with its own id. `sends`: friends, send to friends, undo a send. `moderation`: report. `creators`: fan clips and live streams in the feed, the playing-now count.

## Not drawn or not settled

- The feed's own loading-more state is not drawn (only one clip loading); the Loader's `loadingMore` covers it.
- The feed's cards (taste, share, report, Sign in first) have no language button; the other pages' cards do. `components.md` puts it on every card.
- A gamepad state exists for the feed, the cards and search, but not for Watch here's failed and ended states.
- All fan clips of one game, live first, has no page yet (plan section 3a).
