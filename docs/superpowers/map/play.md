# Playing a game

Part of the [component and architecture map](README.md). Mockup: `play.html` (63 states) with `loading.html#game`. Approved by the owner 2026-12-06 02:29 UTC; Extras and the achievement pop-up were added 2026-12-11. Slices: `play` (roadmap slice 3), `reviews` (slice 5), `store` (slice 9). Address: `/play/<game>`, and `/make/<game>/play` for a maker's own test. The rest of this page describes the mockup; [What Slice 9 built](#what-slice-9-built) says what the store and the kit look like in the code.

The game takes the whole screen (as Xbox Game Pass does). Ruken keeps one small see-through "R" tab on the edge. Tapping it pauses the game and grows the Play card out of it.

## Components

Shared: Card (as the Play card's inner cards), Button, FollowButton, IconButton, Face, Stars, ReviewCard, ChoiceList, TextArea, Switch-like Yes and No, Spinner, Skeleton, FailedState, EmptyState, BuyCard, CardForm, GamepadKeyboard, HintRow, FocusRing.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **GameFrame** | the game itself, in a sandboxed frame, edge to edge | `.game` |
| **EdgeTab** | the "R" on the edge. Tap opens the card. Drag it up or down the edge or across to the other side; it lifts and follows the finger | `.tab` (`#closed`, `#closedlow`, `#drag`, `#closedright`) |
| **PlayCard** | solid felt card beside the tab, three groups: who (Paused, the game's name, maker, Follow), what to do (Sound, Full screen, reviews line, Extras), where to go (Keep playing, Game page, Start over, Report a problem). One main action, no X | `.card` |
| **ExtrasList** | the game's store over the paused game: each extra with Buy, and what is already yours | `#xp` |
| **AchievementPop** | a small note that slides in when an achievement is earned; a new game's says "New" instead of a percent, and one fewer than 10 players have says that | `#ach`, `#ach.anew` |
| **UnlockedNote** | back in the game after buying: "Unlocked" | `#xgot` |

## What Slice 9 built

| Drawn | Built as |
|---|---|
| **AchievementPop** and **UnlockedNote** | one `PlayNote`: a line at the top edge that takes no focus and no press and leaves after 5 seconds. Its states are `hidden`, `achievement` (with a percent), `few` (fewer than 10 players have it), `new` (the game has fewer than 50 players) and `owned` |
| **ExtrasList** | `ExtrasList`, behind Extras on the Play card. Someone sees it when the game has something on sale or they own something of it. While buying is off in production nobody has it |
| The buy card, from Extras or opened by the game (`#xgame`) | `BuyFlow` over the paused game, the same machine as on the game page. A game can only ask: a card it opened can't be pressed at first, so a tap meant for the game buys nothing. After two such cards that were closed, that play opens no more of them |
| How a game talks to Ruken | `static/kit.js` in the game and `bridge.ts` on the page: achievements, stats, events, what the player owns, and an ask to buy. At most 20 messages of a kind are heard in a second, and one it doesn't know is dropped |
| A maker's own test | `/make/<game>/play`: everything starts locked, Buy and the notes say it is a test, and nothing is sent or kept |

**Drawn, not built:** a saved card, the wallets and Coinflow's form (they need the paid-launch card), and the phone apps' prices (Slice 11). On a preview the payment is a made-up one. In production nobody can buy.

## Games made with Unreal 5

Unreal 5.9 makes web games again, as a test (Epic's guide, "Packaging your project for WebAssembly", read 2026-12-27). Its engine
runs on threads, and a browser gives threads only to a page that is set apart from every other site.

| What | Built as |
|---|---|
| How Ruken knows | The files of the version being played hold `<Project>/Binaries/Wasm/<name>.wasm` (`src/lib/files/unreal.ts`). The play pass then says so, and the gate reads it there. It goes by the files, so it is right for an older version, a try and a maker's own test too |
| Threads | The gate sends `Document-Isolation-Policy: isolate-and-credentialless` with that game's files. It sets the game's own page apart and nothing round it. The two older headers would have had to go on Ruken's page too, where they block payment forms and pictures from other sites |
| Its big files | One file may be 200 MB in an Unreal game and 50 MB in any other. A whole game stays at 500 MB. Asked for whole, the engine goes out as the `.br` copy that Unreal puts beside it (140 MB as 26 MB). A part always comes from the file itself |
| Which browsers | Chrome and Edge from 137, and Chrome on Android from 146. Safari and Firefox don't have the header, so **NeedsBrowser** says which browser to use, with Go back. The words are fetched only then. **PlayItYourself** says the same to staff, and then it doesn't count as played |
| What staff see | Unreal's own page asks for a background worker and names a website or two, so its files carry both of those notes. They are expected |

Unreal's page also asks for a service worker, to keep its files for the next visit. The gate refuses those, as for every game, and
Unreal goes on without one: the browser's own cache keeps the files for the day the pass lasts.

## What Slice 10a built

Play on a clip or stream carries its post to `/play/<slug>?from=<post>`. Once the game opens, the server checks who brought the player in the background. A failed check leaves the game running. For a linked player, `/api/play/beat` also helps tell when their channel is live. Production leaves both gates shut.

## What keeps a game in its place

Players run a maker's code, so each line below holds whatever that code does.

| What | How |
|---|---|
| It opens only on Ruken | The gate refuses an address that is opened as a page of its own, and says `sandbox` itself too, so the frame's limits hold anywhere |
| It loads and asks for things only where staff saw it would | The gate's `Content-Security-Policy`: its own files, `https://ruken.io/kit.js`, what it makes itself, and the servers its maker listed |
| It can't become another page | Ruken's pages let a frame hold a game or a page of ours (`page-policy.ts`), so a game can't show a made-up sign-in |
| It stops when staff take it down | The take-down writes `off/<public id>` beside the files. The gate and the clips' address look for it each time, and the browser asks again about a page each time. Putting the game back deletes it, and the hourly job makes the marks match the database (`keepOff`) |

A game may still copy, share and fill the screen, because a live game does all three. On a preview and on a developer's computer every game
shares one address, so games there can read what each other saved.

## State machines

### The play session

```mermaid
stateDiagram-v2
  [*] --> gettingReady: loading.html#game
  gettingReady --> playing: #closed
  gettingReady --> failed: see getting-in.md
  playing --> paused: tap the tab, or the gamepad's Menu button (#open)
  paused --> playing: Keep playing
  paused --> gettingReady: Start over, after its question (#restart)
  paused --> [*]: Game page
  playing --> playing: an achievement pops (#ach)
```

The tab's side and height are remembered (`#closedright`, `#openright`, `.rside`). With no connection the game still plays and the card says so (`#open.offline`).

### The Play card and its inner cards

```mermaid
stateDiagram-v2
  [*] --> card: #open (.following .muted .fullscreen .noreviews .hx)
  card --> reviews: the reviews line (#reviews)
  reviews --> write: Write a review (#write)
  write --> reviews: posted (#reviews.posted), changed (#reviews.changed), deleted
  reviews --> card: Back
  card --> startOver: #restart
  startOver --> card: Keep playing closes it
  card --> problem: Report a problem (#problem)
  problem --> unsafe: Something not OK is in it (#problem.unsafe)
  problem --> problemSent: #problemsent
  unsafe --> problemSent: #problemsent.unsafe
  card --> extras: Extras (#extras)
  extras --> buy: Buy (#xbuy)
  buy --> unlocked: paid (#xgot)
  unlocked --> [*]: back in the game
```

| Inner card | Its machine | Drawn states |
|---|---|---|
| Reviews | Loader | `.loading`, `.failed`, `.none`, before 15 minutes played Write a review waits with a note (`.short`), your own on top (`.mine`) |
| Write a review | Form + Command | nothing picked, filled, typing, posting (`.busy`), didn't send (`.failed`), change or delete (`#write.change`) |
| Report a problem | Form + Command | nothing picked (`.none`), sending (`.busy`), didn't send (`.failed`) |
| Extras | Loader | loading (`.xload`), didn't load (`.xlfail`), in the phone apps (`.app`, store prices) |
| Buy | Payment | saved card, change how to pay (`.xchange`), first time (`.first`, `.first.typing`), paying (`.xpaying`), didn't go through (`.xfail`), no connection (`.xoff`), the pass (`.pass`), in the apps (`.app`), the buy card the game opens itself (`#xgame`) |

"All reviews" leaves the card for the game page's reviews with the game waiting behind (`game.html#reviews.fromplay`); Keep playing comes back.

## Page flow

- In: Play on the feed, the game page, a profile, the game library, You're in (after joining), a try link for playtesters.
- Out: Game page; All reviews; The whole store (game page store); Start over (loads again); the maker's name is not a link here, so nobody leaves by accident.

## What it needs from the server

`play`: start a session (is this person a member, is the game live for them, which version), the game's files address, minutes played, end a session. `reviews`: the game's score and top reviews, post, change, delete. `moderation`: report a problem. `store`: the game's extras, what this person owns, buy; "the game asks for a buy" through the Ruken kit; achievements earned through the kit. `actions`: follow.

## Not drawn or not settled

- The Play card and its inner cards have no language button (see `components.md`, Drawn two ways).
- The try mode ("This is a try" bar) is not drawn, so its look is ours (slice 4b): a thin row of its own under the game. It is on the maker's own test and on a playtester's try (`TryStage`).
- What the frame shows if the connection drops while the game is still loading its own files is the game's to show; Ruken draws only its own card.
