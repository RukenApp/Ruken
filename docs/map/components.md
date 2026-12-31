# Shared components and shared state machines

Part of the [component and architecture map](README.md). This is the list the component library (roadmap task 3) is built from: Bits UI for behaviour, keyboard and focus, Ruken's own look on top, the gamepad layer on every piece, and one Storybook story for every state named here (plan section 1, Component library).

The mockups are eleven hand-written pages, so the same piece often has a different class name on each page. The "Drawn as" column lists those names so a builder can find every copy. One component replaces them all.

Pages are shortened to: **In** getting in (`loading.html`, `sheets.html`), **Fd** feed, **Pl** play, **Gm** game page, **Jn** join, **Ib** inbox, **Pf** profile, **St** studio, **Si** ruken.io, **Sf** staff.

## 1. Tokens

One tokens file, made from `shared.css` and the fix blocks in each page. Nothing outside it names a colour, size or glass value (lint rule, plan section 1).

| Group | Tokens | Rule |
|---|---|---|
| Colour | `felt` #112f2c (page), `felt-raised` #004f46 (tiles, quiet buttons), `felt-deep` #111314 (picked fill), `chalk` white, `sage` #b4cdc2 (quiet words), `pay` #006eb8 (main button), `pay-light` #a7d4e4 (links, stars, ticks, picked words), `pip` #cb2f43 (counts, live dot, danger), lilac #b984af (studio tick), done green #1f6b4f, coral (a failed line) | Wada's A Dictionary of Color Combinations only; no gold |
| Maker colours | `pg-bg`, `pg-card`, `pg-text`, `pg-soft`, `pg-accent`, `pg-main`, `pg-font` | A game page or profile a maker dressed swaps this one set (one Wada combination); components read these, never the base colours, inside a maker's page |
| Type | Young Serif for titles, Schibsted Grotesk for words, plain digits inside titles ("Ruken Digits") | |
| Shape | squircle corners everywhere; card 44px, tile 26 to 32px, button 30px, field 18px; touch target 52 to 56px | Safari and Firefox need a fallback for `corner-shape` |
| Glass | `glass`, `glass-heavy`, `glass-pay`, glass edge, ink shadow | Only on controls floating over a playing clip or game. Pages, cards and their buttons are solid, with no shadow |
| Layout | the four layouts plus 360 by 640; card widths 560 (upright), 600 (tablet), 640 (sideways) | |
| Motion | the Sound button's pulse on first open, the bar that fills, the spinner | Motion sizes are not written anywhere yet (see Drawn two ways) |

## 2. The frame

| Component | What it is | States and variants | Used on | Drawn as |
|---|---|---|---|---|
| **AppShell** | The page behind everything: a clip or game edge to edge (feed, play, loading), or a solid felt page that scrolls | `over-clip`, `solid`; maker colours on | all | `.screen`, `.solidpage` |
| **TopRow** | Sticky row: Back on the left, where you are, then the page's buttons, then Language on the right | with a title or the wordmark; signed out adds Sign in; a gamepad adds Gamepad help; your own profile adds the gear. A studio, money or creator page draws its own (`src/features/shell/RoomTop.svelte`), where Back is a link that names the page above | Gm Jn Ib Pf St Si Sf Pl | `.top`, `.rtop` |
| **MenuBar** | Feed, Studio, Inbox (with a dot and a count read aloud), You. A bar at the bottom when upright; a rail on the left when sideways or on a computer, where it also holds Ruken and Search | the lit item; the inbox dot; gamepad: the back triggers move along it | Fd Ib Pf St (home) | `.nav`, `.side` |
| **RoomList** | The staff portal's own left list: Look up, 14 rooms with counts, who you are at the foot. Slides in from a Rooms button on phones and tablets | open, closed; counts; the rooms a job can't open are hidden | Sf | `.kside`, `.kmenu` |
| **LanguageButton** | The globe. Top right of a page; on a card it sits beside Close. Opens the LanguageCard. Shows the word on wide rows, the globe alone on cards | | all | `.ln`, `.lnb`, `.lnc` |
| **Wordmark** | "Ruken" in the title face | glass over a clip, solid elsewhere | Fd Pl Ib Si St Pf | `.wordmark`, `.wm`, `.mark` |
| **Toast** | One line that says what just happened, with Undo when the thing can be undone. Felt fill with a felt-raised edge, never black or white (owner, 2026-12-06 14:34 UTC) | plain, with Undo, failed with Try again; leaves by itself | Fd Gm Pf St Si Sf | `.toast`, `.gtoast`, `.saved-toast` |
| **Dim** | The dark layer behind an open card. It dims the page, not the card | | wherever a Card opens | `.dim`, `.rdim`, `.shadow`, `.kdim` |

## 3. Card: the one thing that opens over a page

Owner, 2026-12-05 21:17 UTC: every card and panel is a top row (title, Back on the left when it has a step before it, Close on the right, Language beside it), then the content, then a bottom row of actions and links.

| Variant | What it is | Used for | Drawn as |
|---|---|---|---|
| **Card** | Rises from the bottom edge on an upright phone; sits in the middle everywhere else. The main button stays in view however long the content is | every list below | `.panel` (Fd), `.sheet` (In), `.rpanel` (Gm Jn Pf St Sf Si), `.askq` (Ib), `.wr` (Pl), `.ac` (Si) |
| **Card, done** | Middle-aligned: a big tick, a title, one line, Done | Report sent, Bought, Help sent, You're in | `.rpanel.done`, `.wr.small` |
| **ConfirmCard** | A question. Blue does the thing, the felt button keeps things as they are; a thing that can't be undone uses the red button (staff) | Leave without saving, Block, Take it off, Stop payday | `.rpanel.done` with `.alt2`, `.red` |
| **Card on glass** | The same card over a playing clip | the feed's cards | `.panel.glass-heavy` |

Cards stack by Back, never on top of each other: Share → All friends → Back. A card that holds typed words asks Leave without saving? before it closes.

Shared cards, each built once and opened from many pages:

| Card | Steps and states | Opened from |
|---|---|---|
| **SignInAskCard** "Sign in first" | one state; Sign in, Make an account; remembers where to return | every signed-out tap on Fd Gm Pf Jn St |
| **ShareCard** | nobody picked → picked one → picked several → sending → sent (Undo) or didn't send; All friends (search); More ways; QR code; Copy link → Copied; no friends yet; signed out (link only) | Fd Gm (game, talk, viewer) Pf (page) St (Share your game, Bring a fan) |
| **ReportCard** | nothing picked → reason picked → Something else (a box) → sending → Thanks, or didn't send; a "Mute them too" or "Hide it" switch where it fits | Fd (game, fan clip, stream) Gm (game, review, answer, talk, reply) Pf (page) Ib (answer) Pl (Report a problem) St (review, talk) |
| **LanguageCard** | list, typing in the search, nothing found, picked; saving, didn't save (Settings) | LanguageButton anywhere; Settings |
| **BuyCard** | see the Payment machine below | Gm store, Pl extras, Si (in the apps) |
| **GamepadHelpCard** | the gamepad picture with this page's jobs labelled | the gamepad help button on every page |
| **AppealCard** "Ask us to look again" | empty → typed → sending → asked | St (game sent back, didn't get in, fan clip, tick) |
| **VerifiedInfoCard** | maker tick, studio tick, no tick yet | Pf, St |

## 4. Buttons and small controls

| Component | Variants | States | Drawn as |
|---|---|---|---|
| **Button** | main (solid blue; glass blue over a clip), quiet (felt-raised), plain (words only), link, danger (red, or pink words for Remove) | rest, pressed, focus ring, disabled (can't be used yet), busy (spinner and "Sending"), failed ("Try again") | `.main.solid`, `.go`, `.post`, `.send`, `.play`, `.alt`, `.alt2`, `.plain`, `.quiet`, `.linkish`, `.link`, `.red` |
| **IconButton** | round-square button with one picture: Back, Close, Search, Share, More, Sound, Gear | rest, focus, on | `.round`, `.x` |
| **PlayButton** | the big Play; also Playtest, Start playtesting, Wishlist when the game isn't out | over a clip or solid | `.play` |
| **FollowButton** | Follow, Following | saving, didn't save; unfollow shows a Toast with Undo | `.follow` |
| **ActionRail** | Like, Save, Repost, Share, More with their counts, down the right of a clip | each on or off; a tap that didn't save | `.rail .item` |
| **Tabs** | 2 to 5 equal parts, one picked | picked look: felt-deep fill, pale blue words, a tick after the word; gamepad shoulders step through | feed `.tabs`, profile `.seg`, `.seg2`, type switch, staff chips |
| **Chips** | a row of small filters or tags; one or many can be on | on, off | `.chips`, `.tags`, `.kchips`, `.tag` |
| **ChoiceList** | rows where one is picked; each a title and a line under it | picked (the same picked look as Tabs) | `.choice`, `.why`, `.lrow`, `.pick`, `.edrow` |
| **Switch** | on or off, with a title and a line | on, off, saving, didn't save (goes back) | `.sw`, `.tgl` |
| **Stars** | five stars to read or to pick | none picked, 1 to 5 | `.stars5`, `.st` |
| **CopyButton** | Copy → Copied | | `.cp`, `.cpx` |
| **CountBadge** and **Dot** | a red count; a small dot for "new" or "live" | | `.dot`, `.ndot`, `.livedot`, the red counts in Sf |
| **StatePill** | one word on a thing's state: Live, Waiting for a check, Sent back, Not finished, Retired, Held, New | | `.state`, `.wait`, `.live` |
| **VerifiedTick** | maker: pale blue round seal; studio: lilac square (owner, 2026-12-06 18:38 UTC). Tapping opens VerifiedInfoCard | | `.vb`, `.vb.studio` |

## 5. Fields

| Component | What it is | States |
|---|---|---|
| **TextField** | one line; optional counter and Clear. Every field is the card's dark green with light words; sign-in, the Settings cards, a member's page editor, card payment and the friend, language and help searches are drawn white (`rk-light-fields`) | blank, typing (caret), filled, wrong (a coral line under it says why), full |
| **TextArea** | several lines with a counter | the same |
| **SearchField** | TextField with the search picture and Clear | blank, typing, looking, results, nothing found, not working |
| **PhoneField** | country code button (opens the country list) and the number | blank, too short, taken or unknown, country not open yet |
| **PasswordField** | | blank, typed, too short, wrong, locked after too many tries |
| **CodeBoxes** | six boxes for a texted code | see the Code machine |
| **TwoWays** | Phone or Email over the box it changes: a dark track, the picked half white | first picked, second picked |
| **BirthdayField** | three lists of our own (month, day, year) | none picked, picked |
| **AddressField** | `ruken.io/@` then the name (owner 2026-12-12 06:59 UTC, `sheets.html`), with three free suggestions | free, taken, letters numbers and dots only, picked a suggestion |
| **PickerList** | our own scrolling list with a search on top; never the device's | country, state or province, language, year |
| **CardForm** | Coinflow's card form inside our page in our colours: number, expires, code, name; Apple Pay, Google Pay and Pay with crypto above it | loading, didn't load, blank, filled, wrong number |
| **FilePicker** | "Pick a file, or drop it here" for a .zip, a video or a picture | see the Upload machine |
| **CropBox** | a picked picture with Smaller and Bigger | |
| **PriceList** | a price picked from a list, "You get about" under it, and the prices around the world | studio `#x-price`, `.ctryp` |
| **TickBox** | one thing to agree to or say is true, with what's wrong under it | |
| **Calendar** and **TimePicker** | our own month grid; hour, minute, AM or PM (Central Time in Studio) | |
| **FieldError**, **Hint**, **Note** | the line under a field: coral when wrong, sage when it only explains | `.ferr`, `.sbad`, `.bad1`, `.hint`, `.fine`, `.note` |

Typing has two extra shapes on every field: with the phone's own keyboard up, the page shrinks to the field and its button (`.typing`); with a gamepad, **GamepadKeyboard** takes the bottom half.

## 6. Rows, tiles and lists

| Component | What it is | Drawn as |
|---|---|---|
| **Tile** | a solid felt-raised block on a page with its own small top row (title, a link at the right) and bottom row (one button, left aligned, arrow at the far right) | game page `.t` with `.tbot`; `.card` with `.ctop` `.cbot` (Ib St Sf Jn); landing `.lcard`, `.lband` |
| **Row** | a picture or icon, a title, a line under it, a value or count, and an arrow. One that is pressed is a solid button; one that only tells is plain, with a straight line above it. The staple of Settings, Studio rooms, the inbox and every staff list | `.rw`, `.ri`, `.room`, `.krow`, `.ib`, `.mrow`, `.hist` |
| **PersonRow** | face, name, address, tick, Follow | followers, friends, team, staff, search results |
| **GameTile** | a game's clip or picture, name, maker, a mark (New, Playtest, Live) | feed search, profile grid, More like this, game library |
| **GameRow** | small clip, name, state pill, one line | Studio's Your games, staff To check, What you own |
| **StatTile** | a small label, a big number, a line under it. One that opens something is a link with an arrow | game page, Studio numbers and money, staff Money and Numbers |
| **ReviewCard** | face, name, stars, words, when, Helpful Yes and No, Report; the maker's answer under it; your own gets Change and Delete | Gm, Pl, Pf, St |
| **TalkRow** and **Reply** | a talk's name, who, replies, pinned or closed; a reply with Like, Reply, Report | Gm, St |
| **MessageBubble** | one message in a help thread: who (you, a studio, Ruken's helper, a person at Ruken), words, when | Ib, St (help), Sf (chat), Si |
| **AnswerLine** | a label and its value with Change at the right, for "check it, then send" pages and statements | St (`.ans` `.chg`), Sf |
| **Face** | a person's or studio's picture, always a squircle (owner rule in the feed pass) | `.avatar`, `.face` |
| **EmptyState** | a big quiet picture, a title, one line, one button | every list ("Nothing here yet") |
| **FailedState** | a title that says what didn't load, and Try again | every list and page |
| **Skeleton** | plain shapes where rows will be | Ib, Pf, Gm store |
| **LoadMore** | Show more → Loading → Try again → the end | Gm reviews, talks, updates, replies; Pf followers |
| **MessagePage** | a whole page in place of one that cannot show: a title, one line, one button | game `#gone`, `#missing`; profile `.pgone` |
| **ChatThread** and **MessageBox** | a help thread's MessageBubble list, newest at the foot; the box under it with Send (TextArea with the Command machine) | Ib, St (help), Si |
| **NoConnectionCard** | the solid card with Try again that every page shows when the connection is off | every page (`getting-in.md`, `README.md`) |
| **CookiesNotice** | the consent notice: two switches, Save and "What always stays" | `getting-in.md` |
| **QRBox** | a QR code with the face in the middle | Fd, Pf, St (Bring a fan, preview link), Jn (crypto) |

## 7. Clips and pictures

Slice 10a uses **GameTile** for the game's live streams and fan clips, **ReportCard** inside the creator feature’s `ClipReport` for either kind, and its `StreamViewer` for Watch here. These stay behind shut gates in production. See [the feed](feed.md) and [the game](game.md).

| Component | What it is | Drawn as |
|---|---|---|
| **ClipPlayer** | one clip, edge to edge or in a frame; an upright file and a wide file, picked by how the screen is held; muted until one tap; the Sound button | `.clip.tall`, `.clip.wide`, `.hero` |
| **ClipThumb** | a small still or silent loop of a clip with a mark (video length, picture) | `.thumb`, `.clipbox`, `.th` |
| **MediaStrip** | the row of thumbs under a game's big clip, with "more" | Gm |
| **MediaViewer** | full-screen pictures and videos: Close, Back one, Next one, Pause, Sound, Watch again, Share | Gm (`.viewer`), Pf work viewer (`.wvw`), talk pictures |
| **Banner** | a wide picture or silent video across the top of a profile or a dressed game page | Pf, Gm |
| **SongChip** | a profile's Spotify song on its banner: play, playing, starting, can't play | Pf |
| **ProgressBar** | the bar that fills while Ruken or a game opens, or a file goes up | In, St |
| **Spinner** | always inside a button or a tile, and always ends in a result | all |

## 8. The gamepad layer

Owner, 2026-12-05 19:41 UTC: the same screens made gamepad friendly, on phones and tablets too; there is no separate TV mode. Ported from V1's `pad-focus.ts`, `pad-moves.ts`, `gamepad.ts` on top of Bits UI's focus.

| Piece | What it does |
|---|---|
| **FocusRing** | the chosen thing wears a thick white ring with a pale blue glow. One ring on screen at a time |
| **Moves** | D-pad or left stick moves the ring; right stick scrolls; the bottom face button chooses; the right face button goes back or closes; shoulders step through Tabs; back triggers move along the MenuBar; the middle button opens help (owner, 2026-12-06 00:41, 14:33 and 14:57 UTC) |
| **GamepadHelpButton** | a small gamepad with a "?" in the top row, shown only while a gamepad is in use |
| **GamepadHelpCard** | one drawing of a gamepad (`gamepad.js`, built by `tools/gamepad.mjs`); each page lists its own jobs and the drawing labels them; parts with no job on that page are dimmed |
| **HintRow** | on cards only: Choose, Close, Move, with buttons drawn by where they sit, never by letter (owner, 2026-12-05 19:48 UTC). No always-on hint bar on pages (owner, 2026-12-06 00:22 UTC) |
| **GamepadKeyboard** | our own keyboard whenever a gamepad user writes: letters, ABC, 123, Space, Delete, Done; a number pad for phone numbers, codes and card numbers. The field and its button stay above it. Done moves to the next field |

Every component above takes the ring, and every story in the catalogue is tested with touch, keys and a gamepad.

## 9. Shared state machines

Each is one small module in the library with its state on the element as `data-state`. Pages compose them.

### Loader: anything that fetches

```mermaid
stateDiagram-v2
  [*] --> loading
  loading --> ready
  loading --> empty
  loading --> failed
  failed --> loading: Try again
  ready --> loadingMore: Show more / reach the end
  loadingMore --> ready
  loadingMore --> moreFailed
  moreFailed --> loadingMore: Try again
  ready --> end
```

Drawn on every list: `.loading` `.lload` `.tload` (Skeleton), `.failed` `.lfail` `.tfail` `.loadbad` (FailedState), `.none` `.lnone` `.nothing` (EmptyState), `.more` `.morerows` `.lmore`, `.moreoff` `.lmorefail`, `#end`.

### Command: anything that saves

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> askSignIn: signed out
  askSignIn --> idle: closed
  idle --> sending: tap
  sending --> done: server said yes
  sending --> failed: no answer or no
  failed --> sending: Try again
  done --> idle
  done --> undoing: Undo (while the Toast shows)
  undoing --> idle
  undoing --> undoFailed
  undoFailed --> undoing: Try again
  undoFailed --> done: the Toast leaves
```

Like, Save, Repost, Follow, Wishlist, the news bell, Helpful, Send, Remove, every Switch, every Save button. The button shows `sending` as a spinner and its "-ing" word; nothing else on the card can be tapped until it ends. Offline, a command waits in the queue (spec section 11).

### Form: a card or page with fields

`blank` → `typing` → `ready` (the main button can be used) → `sending` → `saved` (clearing every field goes back from `typing` to `blank`; emptying a needed field goes back from `ready` to `typing`), or back to `ready` with a FieldError that names the field and the reason, or `noConnection`, or `locked` after too many tries. Leaving with unsaved words opens Leave without saving?.

### Code: a texted code

`waiting` → `checking` → `right`, or `wrong`, `tooOld`, `tooMany`; Send me a new code → `resent`, then "Wait 30 seconds" before it can be sent again; Change number goes back one step. Used by sign-up, forgot password, change phone number, a new bank ("Is it you?") and staff sign-in.

### Upload: a file going up

`none` → `picking` → `going` (ProgressBar, Stop) → `up`, or `failed` (Try again), or refused with the reason (`tooLong`, `tooShort`, `tooBig`, `cantOpen`, `noIndex`). An upload that others will see then enters Check.

### Check: anything waiting for a person or the AI to pass it

```mermaid
stateDiagram-v2
  [*] --> draft
  draft --> waiting: Send for a check
  waiting --> live: passed
  waiting --> sentBack: needs fixes
  waiting --> refused: didn't get in
  sentBack --> waiting: fixed and sent again
  sentBack --> appealAsked: Ask us to look again
  refused --> appealAsked
  appealAsked --> live: we looked again, yes
  appealAsked --> refused: we looked again, still no
  live --> held: hidden after a report or by a switch
  held --> live: put back
  live --> off: taken off by its owner
```

The same machine on both sides: Studio shows it to the maker or creator, the staff portal's To check room moves it. Copy never promises a time ("We'll tell you in your inbox").

### Payment

```mermaid
stateDiagram-v2
  [*] --> choosing
  choosing --> formLoading: card
  formLoading --> formFailed
  formFailed --> formLoading: Try again
  formLoading --> filling
  filling --> ready: every field right
  ready --> paying
  filling --> choosing: Back
  ready --> choosing: Back
  choosing --> paying: saved card / Apple Pay / Google Pay
  choosing --> walletPick: Pay with crypto
  walletPick --> walletWaiting: this device
  walletPick --> walletScan: another phone (QR)
  walletPick --> choosing: Back
  walletWaiting --> choosing: Back
  walletScan --> choosing: Back
  walletWaiting --> paid
  walletWaiting --> walletNo
  walletScan --> paid
  walletScan --> walletNo
  walletNo --> walletPick: Try again
  walletNo --> formLoading: Use another card
  paying --> paid
  paying --> declined
  paying --> walletNo: the wallet was asked again
  paying --> offline
  paying --> unsure
  paying --> askHelp
  walletWaiting --> offline
  walletWaiting --> unsure
  walletWaiting --> askHelp
  walletScan --> offline
  walletScan --> unsure
  walletScan --> askHelp
  declined --> paying: Try again
  declined --> filling: Use another card
  offline --> paying: Try again
  offline --> filling: Use another card
  unsure --> paying: Check again
  choosing --> storeSheet: in the phone apps
  storeSheet --> storeWaiting
  storeWaiting --> paid
  storeSheet --> storeCancelled
  storeWaiting --> storeFailed
```

One machine for Join, the game page store, Extras while playing and buying in the apps. `offline` is only for a payment that never left the device, so nothing was taken. `unsure` is one that may have been: Check again finishes that payment and never starts a second. `askHelp` is a payment that went wrong, with nothing left to press. Back goes to the ways to pay, and is there only while nothing has been sent: a payment on its way, a wallet's too, is answered first. Paying out (Studio "Where should we pay you?") reuses the CardForm's loading and failed states with Coinflow's bank or wallet form.

### Second yes: a thing two people must agree

`drafted` → `asked` (waiting for the other person; Remind; Take it back) → `yes` → done, or `no` (with why). With one owner and nobody else, the owner's one yes is recorded as "done alone". Used by Studio (change shares, creator pool, an Owner's OK on a teammate's change) and the staff portal (payday, cash out, close the month, a ban for good, a notice to everyone, publish numbers).

### Player: a clip, a video or a song

`loading` → `playing` ⇄ `paused` → `ended` (Watch again); `stalled` → `paused`, or → `failed` (Try again, or Next game in the feed); `muted` is a flag beside it, off until the first tap on Sound.

Other names the page files use for these blocks (component library spec, 2026-12-12): ShowMore is LoadMore, CodeField is CodeBoxes, CountryPicker is PickerList's country list, DayPicker is Calendar.

## 10. Drawn two ways

Places the approved mockups draw one thing in more than one way. None changes what a screen does, so they are the builder's to settle when the component is built, and the catalogue shows the one that was kept.

| Thing | The ways | What the library does |
|---|---|---|
| Card | six class names, four paddings (see section 3) | one Card at the 560, 600, 640 rule from the Getting in pass |
| Card rows | `.ptop/.pbody/.pbot`, `.rtop/.rmid/.rbot`, `.ctop/.cbot`, `.top/.mid/.bot`, `.atop/.bot` | one top row, content, bottom row |
| Toast | bottom above the menu bar (feed, profile), top under the top row (game page when sideways, Studio, staff, ruken.io); fill is `felt` on some pages and `felt-raised` on others | one Toast: bottom by default, top when a card or a keyboard holds the bottom; one fill |
| Language button on cards | on game, profile, Studio and staff cards; missing on the feed's report cards and the Play card | on every card |
| Error line | `.ferr`, `.sbad`, `.sbad2`, `.bad1`, `.warn`, coral or pink | one FieldError |
| Main button | `.main.solid`, `.go`, `.post`, `.send.solid`, `.play` | one Button, main |
| Quiet button | `.alt`, `.alt2`, `.plain`, `.quiet`, `.linkish`, `.link` | three: quiet, plain, link |
| Picked look | pale blue outline with a dot (report reasons), felt-deep fill with a tick (tabs, type switch), a badge on a face (share) | ChoiceList and Tabs use the fill and tick; faces keep the badge; the report card's dot goes |
| Row | seven class names (section 6) | one Row |
| Face | `.avatar` (round in old CSS), `.face` (squircle) | squircle everywhere |
| Text field | `.field`, `.fld`, `.tbox`, `.area`, `.box` | TextField and TextArea |
| Gamepad hints | `.padbar` strip on In, Pl, Ib; hints inside the keyboard elsewhere | HintRow on cards only |
| Share's last step | QR on the feed and profile; "More ways" lists differ (the profile's adds Instagram) | one list |
| Motion | drawn as stills | the tokens file names each move when the component is built, and the owner sees it in the catalogue |
