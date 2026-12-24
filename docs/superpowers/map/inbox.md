# Inbox

Part of the [component and architecture map](README.md). Mockup: `inbox.html` (68 states). Approved by the owner 2026-12-06 01:23 UTC; Ask Ruken from Help was added 2026-12-11. Slice: `inbox` (roadmap slice 5; Ask Ruken and alerts in slice 11). Proposed addresses: `/inbox`, `/inbox/alerts`, `/inbox/help/<id>`, `/inbox/ask`.

The member's inbox: everything that happens to you as a player except games friends sent (those are the feed's Your turn). Makers have their own Studio inbox (`studio.md`).

## Components

Shared: AppShell (solid), TopRow, MenuBar (Inbox lit), Chips (Everything, Answers, Games), Row, Face, ClipThumb, Dot, Tile, Switch, Skeleton, EmptyState, FailedState, MessageBubble, TextArea, Button, Card, ReportCard, GamepadKeyboard, HintRow, FocusRing.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **InboxList** | rows in two groups, New and Earlier; each row a face or game picture, what happened, a line, when | `.ib` |
| **AlertsPage** | what comes to your phone: one Switch per kind; a tile when the phone itself has alerts off | `#s-pings` |
| **HelpThread** | your question to a game's studio and its answers, with the game's row on top; Write back, That fixed it, I still need help, Report this answer | `#s-help` |
| **AskRukenThread** | the same thread with Ruken: the helper (an AI, marked as one) answers first, then a person at Ruken takes over | `#s-ruken` |
| **WriteBox** | the write-back box that opens at the foot of a thread | `.wbox` |
| **HelperThinking** | three dots while the helper looks | `.think` |

## What Slice 10a built

In Everything, a clip shown, sent back or taken down opens `/studio/creator/clip/<post>`. A stop on streams or permission to stream again opens `/studio/creator/streams`. Turning a game's fan clips off or back on sends no notice. The Studio inbox at `/make/inbox` carries the pool question. Each line waits for its gate, all shut in production.

## State machines

### The list

Loader machine (`#inbox.loading`, `#inbox.failed`, `#nothing`, `#inbox.morerows`), a filter (`#inbox`, `#inbox.replies` with its own empty `.nomatch`, `#inbox.games`), and read or unread (`#inbox.seen`: no New group, no dot on the bell). Signed out shows one tile with Sign in and Make an account (`#signedout`).

Where each row goes:

| Row | Opens |
|---|---|
| Your parent said yes or no (`#inbox.pnope`) | the profile's Your feed card |
| Someone answered you in a talk | that talk on the game page |
| A studio answered your question | HelpThread |
| A studio answered your review; people liked your review | your review on the game page |
| You can playtest a game | the game page, picked to playtest |
| A wishlist game is out | the game page |
| A game has an update | the game page |
| Someone at Ruken answered | AskRukenThread |
| A new follower | their profile |

### Alerts

Each Switch is a Command (`#pings.failed`: the switch goes back and says it didn't save). `#pings.alertsoff` → Turn on alerts → the phone's own ask (`site.html#push`).

### Help from a studio

```mermaid
stateDiagram-v2
  [*] --> answered: #helpthread
  answered --> writing: Write back / I still need help (#helpthread.writing)
  writing --> sent: #helpthread.sent
  writing --> writing: didn't send, your words are kept (.failed)
  answered --> fixed: That fixed it (#helpthread.fixed)
  sent --> waiting: no answer in 2 days (#helpthread.waiting)
  waiting --> writing: Add more
  waiting --> askRuken: Ask Ruken instead? (.asking)
  askRuken --> rukenThread: Ask Ruken
  answered --> report: Report this answer (#helpthread.report)
  report --> reported: #helpthread.reported
```

Ask Ruken shows only after 2 days with no answer (owner, 2026-12-06 00:48 UTC).

### Ask Ruken

```mermaid
stateDiagram-v2
  [*] --> first: from Help on ruken.io (#ruken.gen.first)
  first --> thinking: sent (#ruken.thinking)
  [*] --> thinking: handed over from a studio thread
  thinking --> helperAnswered: #ruken, #ruken.now
  thinking --> helperFailed: .failed, Try again
  helperAnswered --> done: That fixed it (#ruken.done.helper)
  helperAnswered --> person: I still need help (#ruken.person)
  person --> personAnswered: #ruken.personans
  personAnswered --> writing: Write back
  writing --> sentToRuken: .sent
  personAnswered --> done: #ruken.done
  personAnswered --> report: Report this answer
```

The `.gen` hashes are the same thread opened from Help with no game attached. A studio can answer in the same thread too (`#ruken.personans.studio`). Someone who can't sign in reaches Ask Ruken by text instead (owner card, 2026-12-11 22:49 UTC).

## Page flow

- In: the menu bar's bell on the feed, profile and Studio home; a texted link (`ruken.io/inbox`); Ask Ruken on a Help page.
- Out: every row to its page (table above); the game's row atop a thread → the game page; Alerts → the phone's ask; Sign in.

## What it needs from the server

`inbox`: the list with unread counts and filters, mark as seen; alert choices and whether the device allows alerts; a help thread (read, write, mark fixed, report an answer); Ask Ruken (start, the helper's answer, hand to a person, write, done).

## Not drawn or not settled

- A new follower's row opens "that member's page"; the row is drawn, the hand-off is not.
- The maker's release-day line is listed in plan section 3a as not drawn.
- A friend sharing a talk "lands in their inbox" (owner card, 2026-12-11 00:39 UTC); that row is not drawn in the list.
