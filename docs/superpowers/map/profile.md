# A person's page (member, maker, creator, studio)

Part of the [component and architecture map](README.md). The [People spec](../specs/2026-12-21-slice-7-people-design.md) defines the shipped scope. The Linktree-style page in `profile.html` also draws future account types and tools.

## Shipped through Slice 7

| Where | What works |
|---|---|
| `/@<name>` | A listed member page shows a name, address, counts and Follow. Only the owner can see an unlisted page and put it up. `PersonTabs` loads Reposts and Reviews independently. Makers also show games. |
| `/make/page/banner` and `/make/page/sections` | The `banner` room crops a still picture to 3:1 using `CropBox`. The `sections` room reorders and hides sections. The browser, CLI and MCP share these choices. |
| Counts | `FollowsCard` opens Followers and Following with search, Follow and Show more. Counts are totals even when the list hides rows. |
| Page menu | `PersonMenu` offers mute, restrict, block and report. `PageReport` keeps the reporter private and can mute the person after the report succeeds. |
| `/settings/people` | `PeopleList` lists blocked, muted and restricted people and lets you undo each choice. |
| `/settings/friends` | `FriendsSee` controls Playing now, Played this week and Just earned. Each starts on. `FriendActivity` shows eligible games to mutual friends and lets the owner see their own lines. |
| `/settings/video` | `VideoQuality` offers Auto, Save data and Best. The choice stays on this device in `rk_video_quality`. |

Under 18, only friends see beyond the name, address, counts and Follow. Even friends cannot see the picture, banner or links. Only friends can open a teen's follower and following lists. Other lists can include teens without pictures. Search finds members only for signed-in people and requires a teen's whole address.

The **apart rule** applies a block in either direction. The blocker sees the top and Unblock. The other account gets the missing-page response, including on outgoing links and reports. Public adult pages remain visible signed out. Blocking removes both follows and shared games and talks. Unblocking restores none of them. Muting hides posts while leaving the page available. Restricting hides friend activity from that person and limits their replies to the writer, staff and the game's maker in Studio. Nobody gets a notice.

## What Slice 10a built

On `/@<name>`, **PersonTabs** adds Fan clips and Streams where visible. **ClipGrid** opens a shown clip at `/c/<post>` and a private state for its creator at `/studio/creator/clip/<post>`. **Channels** opens a live post in the feed and a channel on its own site. The creator can change links in `/studio/creator/streams`. Both tabs stay out of production while the gates are shut.

## Deferred work

- Slice 8 covers automatic picture, banner and link checks. Slice 9 covers membership and purchases.
- The profile merge would move private library and account features from `/me` onto the shared page. Maker layouts, contact, work and page numbers await maker work. Studio team pages and People grids await team work.
- Verified ticks, video banners and the Spotify song remain deferred. The QR share card is outside Slice 7.

## Mockup reference

The remaining tables and diagrams describe the full design in `profile.html`, including proposals. Use the shipped table above to check what is available today.

## Components in the mockup

Shared: AppShell, TopRow, MenuBar, LanguageButton, Card, Dim, Toast (with Undo), Button, FollowButton, IconButton, Tabs, Chips, Switch, ChoiceList, TextField, SearchField, PhoneField, CodeField, PasswordField, CountryPicker, Face, Stars, ReviewCard, GameTile, PersonRow, Skeleton, Spinner, FailedState, EmptyState, MessagePage, ShowMore, ClipPlayer, MediaViewer, ShareCard (as "Share this page" with the QR code), ReportCard, SignInAskCard, LanguageCard, VerifiedInfoCard, GamepadHelpCard, GamepadKeyboard, HintRow, FocusRing.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **ProfileTop** | banner (picture or video), face, name, verified tick (one colour for makers, another for studios), one line, counts, Follow, Contact, the song | top block |
| **TopLayout** | three tops the page's owner picks: a game playing (`.lbig`, the default), your links (`.llinks`), your games (`.lgrid`) | `#maker.lbig`, `.llinks`, `.lgrid` |
| **CountsRow** | followers, following, and a third count by kind: games (maker), reviews (member), people (studio) | `.fcount` |
| **ViewSwitch** | for an account that is more than one thing: Member, Maker, Creator. Changes which sections show | `.vmem`, `.vmak`, `.vcre` |
| **LinkList** | the page's own links, in the owner's order; Twitch and Kick show the handle | `.rows` |
| **SongChip** | the page's song from Spotify, playing the part the owner picked | `.songon`, `.songload`, `.songfail` |
| **OnAirBadge** | a creator who is live now, with the stream to open | `.onair`, `.kick` |
| **OpenToWorkBadge** | "Open to work"; opens the Contact card | `#work`, `.notopen` |
| **PartOfStudio** | "Part of <studio>" link on a maker's page | link row |
| **KeepPlaying** | on your own page: the games you played last, with Play | `h2 Keep playing` |
| **WorkGrid** and **WorkViewer** | portfolio pieces (pictures, a video, a link) and the viewer that pages through them | `.tworks`, `.wview` |
| **PeopleGrid** | a studio's people, each with their part | `.tpeople` |
| **PrivateTabs** | Saved and Liked, seen only by you | `.tsaved`, `.tliked` |
| **PageNumbers** | for makers and studios: visits, where players came from, most tapped links, by 7 days, 30 days, a year | `#nump` |
| **EditPage** | one long card: picture, "Show my page as", banner, song, title font, colours, links, Open to work, skills, work | `#editp` |
| **PictureCropper** | New picture, banner picture, banner video: Smaller, Bigger, Use this | `#picp` |
| **SongPicker** and **SongPartPicker** | search Spotify, hear a bit, then pick the part that plays | `#songpick`, `#songpart` |
| **SettingsList** | the gear: one row per setting with its value now | `#settings` |
| **GameLibrary** | private: Played, Wishlist, Playtests | `#glib` |
| **OwnedList** | "What you own": passes and extras with the game and the date | `#owned` |
| **YourFeedCard** | "Learn from what I watch", More of, Less of, Start my feed fresh; a teen needs a parent's yes | `#feedme` |
| **PersonMenu** | the three dots on someone else's page: Mute, Restrict, Block, Report this page | `#pmenu` |

## What the mockup shows for each account

| Section | Member | Maker | Creator | Studio |
|---|---|---|---|---|
| Top layout choice | links only | all three | all three | all three |
| Tabs | Posts (reposts), Reviews | Games, Posts, Reviews, Works | Fan clips, Streams | Games, People |
| Third count | reviews | games | followers only | people, games |
| Tick | none | maker's colour | none | studio's colour |
| Open to work, Contact | no | yes | no | no |
| Page numbers | no | yes | no | yes |
| On your own page | Edit page, Layout, Settings, Keep playing, Saved, Liked, Game library, What you own, Your feed | the same | the same | Edit the studio's page, Page numbers |

## State machines in the mockup

### The page

Loader: loading (`.pload`), shown, didn't load (`.pfail`), gone (`.pgone`, a message page with Back to the feed), a brand new maker with nothing yet (`.newmk`), blocked by you (Unblock), muted by you (Show again). Each tab is its own Loader (`.tload`, `.tfail`, and an empty state per tab: `.rpnone`, `.rvnone`, `.fcnone`, `.stnone`, `.svnone`, `.wnone`). The banner clip and the song each have a Player machine (`.clipfail`, `.soundon`, `.songfail`).

### Who is looking

```mermaid
stateDiagram-v2
  [*] --> signedOut: .signedout
  [*] --> visitor: signed in, someone else's page
  [*] --> owner: .mine
  signedOut --> signInAsk: Follow, the three dots (#askp)
  visitor --> following: Follow (.followed); did not save (.ffail)
  following --> visitor: Unfollow, with Undo (.unfollowed)
  visitor --> muted: Mute (.muteon); they are not told
  visitor --> restricted: Restrict, after its question (.restricted)
  visitor --> blocked: Block, after its question (.blocked)
  blocked --> visitor: Unblock
  muted --> visitor: Unmute
  restricted --> visitor: Unrestrict
  owner --> editing: Edit page (#editp)
  owner --> layout: Layout (#look)
  owner --> settings: the gear (#settings)
```

### Editing your page

```mermaid
stateDiagram-v2
  [*] --> editPage: #editp
  editPage --> picture: New picture, banner picture or video (#editp.picp, .bpic, .bvid)
  editPage --> song: Add a song or Change (#songpick)
  song --> part: Next (#songpart)
  part --> editPage: Done
  editPage --> addLink: #editp.addlink
  editPage --> colours: More colors (#editp.morecol)
  editPage --> openToWork: #editp.eow
  openToWork --> addSkill: #editp.eow.addskill
  openToWork --> addWork: #editp.eow.addwork
  editPage --> saving: Save my page (.busy)
  saving --> saved: #saved
  saving --> held: a picture is being checked first (.held, .picnot)
  saving --> editPage: didn't save (.nosave)
  editPage --> leaveAsk: Close with changes (#editp.leaveq)
```

| Part | Its machine | Drawn states |
|---|---|---|
| Picture and banner | Upload + Check | adding (`.busy`), didn't go up (`.picfail`), video too long (`.vlong`), no banner |
| Song | Loader + Player | first time (`.sfresh`), searching (`.songwait`), nothing found (`.songnone`), hearing one (`.songhear`), won't play (`.hearfail`), list didn't load (`.slfail`); the part: moved, hearing it, won't play (`.partfail`) |
| Add a link | Form | blank, bad link, already there (`.duplink`), another kind (`.lother`), added (`.newlink`) |
| Open to work | Form | off (`.owoff`), bad email, bad website, no way to reach you (`.noreach`), no work yet |
| Add work | Form + Upload + Command | Pictures, Video (`.awvid`: going up, failed, too long), Link (`.awlink`: bad), no name, typing, adding, didn't save, added (`.newwork`) |
| Layout | Form + Command | which top, which game plays (`#look.pinp`), "Add a game first" when there is none |
| Show my page as | Choice | Member, Maker, Creator (`.eshow`) for an account that is more than one |

### Settings

Every row opens a card with Back to Settings. Each is a small Form + Command unless noted.

| Row | Card | Machine and drawn states |
|---|---|---|
| Name and address | `#sname` | Form + Check on the address (taken, with three to pick from), saved |
| Phone number | `#sphone` | password first (`.sppw`), country, new number, Code machine (`#scode`, resent, wait 30 seconds), done; the old number is told (owner, 2026-12-11 01:06 UTC); a country where Ruken has no texts yet (`.shutph`) |
| Password | `#spass` | old and new, or Forgot your password (`.forgot`, then the Code machine with `.pwflow`, then `.pwnew`) |
| Where you're signed in | `#sdev` | Loader; sign one out; sign out everywhere else |
| Language | `#slang` | the shared LanguageCard inside Settings; the list also in the chosen language (`.les`) |
| Cookies | `#scook` | two switches; link to the whole Cookies page |
| Membership | `#smem` | free for now, paid (`.mpaid`), bought in a phone app (`.inapp`, `.gp`: the store's own settings), Restore purchases, Cancel (question, cancelling, cancelled), "Get this month's $9.99 back" (question, sending, done), not a member (Join Ruken, Join again) |
| Texts we send | `#snote` | four switches; all off after STOP (`.nstop`) |
| What friends see | `#sfriends` | three switches |
| People | `#speople` | Blocked, Muted, Restricted lists, each with its undo button |
| Video quality | `#svid` | Auto, Save data, Best |
| Help, About, Terms, Privacy | leave for `site.html` | |
| Sign out | at once, back to the feed | |
| Delete my account | `#sdel` | question, deleting, "Keep my account" to change your mind (`#settings.deleting`, `.kept`) |

When a maker deletes their account their games stay up, handed to their studio, or to Ruken if nobody takes them (owner, 2026-12-06).

### Your feed, for a teen

```mermaid
stateDiagram-v2
  [*] --> off: #feedme.teen (a parent says yes first)
  off --> asking: Ask a parent (#feedme.teen.paskc)
  asking --> waiting: Text my parent (#feedme.teen.pasked, .resent)
  waiting --> on: the parent says yes (#feedme.teen.pyes)
  waiting --> off: the parent says no (#feedme.teen.pnope), Ask again
  on --> off: the teen turns it off (.learnoff)
```

### Followers and following

One card with two tabs and a search box: Loader with ShowMore (`#fol`, `#folg`, `.lload`, `.lfail`, `.lmore`, `.lmorefail`, `.lnone`), search (`.fq`, `.fnomatch`), Follow and Unfollow in the row. Teens appear without pictures (owner, 2026-12-06 19:00 UTC).

## Page flow in the mockup

- In: a maker's name anywhere, a face in a list, search, a shared link or QR code, the "You" place on the menu bar (your own page), "Part of <studio>".
- Out: a game tile to its game page; Play from Keep playing and the Game library; a link out to the web; Contact to email or a website; "How to ask for a tick" to Studio (`studio.html#verify`); Change card and Join to `join.html`; Help, About, Terms, Privacy and the texts sample to `site.html`; a stream or fan clip to the feed; Sign in and Make an account to the sign-in cards.

## Server needs for the full mockup

`profiles`: the page in one read (kind or kinds, layout, banner, song and its part, links, counts, tick, open to work, is it mine, what I am to them), each tab's list, save the page, save the layout, the page numbers. `people`: follow, lists with search, mute, restrict, block and their lists. `account`: name and address (is it free), phone change, password, where I'm signed in, language, cookies, texts, what friends see, video quality, sign out, delete and keep. `membership`: what I have, cancel, money back, restore. `library`: played, wishlist, playtests, what I own. `feed`: what my feed learned, take one off, start fresh, the teen's ask to a parent. `media`: picture, banner and work uploads with their check. `songs`: search Spotify, a song's preview. `moderation`: report a page.

## Not drawn or not settled

- **The address of a page.** This mockup draws `ruken.io/@pixelfern`; Studio and the staff portal draw `ruken.io/cloudhop`, `ruken.io/jomakes` and `ruken.io/fastfrog` with no @. Game pages have their own short address (`ruken.io/g/moss-runner`), so this is only about people and studios. Settled by the owner (card, 2026-12-12 06:59 UTC): the @ shape, `ruken.io/@pixelfern`, everywhere. The Studio and staff screens that show an address with no @ are to be redrawn.
- The Spotify song needs Spotify's yes to play a preview on a web page; if it says no, the song chip is hidden. A builder's check, not an owner's choice.
- The creator's page reads "Fan clips" and "Streams"; the rest of the creator work is in Studio (see `studio.md`).
