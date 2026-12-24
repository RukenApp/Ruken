# Playing a game

Part of the [component and architecture map](README.md). Mockup: `play.html` (63 states) with `loading.html#game`. Approved by the owner 2026-12-06 02:29 UTC; Extras and the achievement pop-up were added 2026-12-11. Slices: `play` (roadmap slice 3), `reviews` (slice 5), `store` (slice 9). Proposed address: `/play/<game>`.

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
- The try mode for a team and playtesters ("This is a try" bar) is not drawn (plan section 3a).
- What the frame shows if the connection drops while the game is still loading its own files is the game's to show; Ruken draws only its own card.
