# Join Ruken

Part of the [component and architecture map](README.md). Mockup: `join.html` (48 states). Approved by the owner 2026-12-06 18:14 UTC ("join is gold"), signed off after its Fable rerun 2026-12-11 04:58 UTC; joining in the phone apps was added 2026-12-11. Slice: `membership` (roadmap slice 3; the apps in slice 11). Proposed addresses: `/join`, `/join/pay`, `/join/done`.

Opens when a signed-in person who isn't a member yet taps Play (owner card, 2026-12-06 15:18 UTC). Three steps on a solid page: pick a plan, pay, You're in. Membership is $0 for now and $9.99 a month at launch; nothing is ever charged without a yes (owner cards, 2026-12-11 20:44 and 23:14 UTC).

## Components

Shared: AppShell (solid), TopRow (Back, Ruken, Language, Sign in, Gamepad help), Tile, Button, ChoiceList (the plans), CardForm, FieldError, Note, Spinner, Card, ConfirmCard-style SignInAskCard, QRBox, GamepadHelpCard, GamepadKeyboard, FocusRing, ClipThumb.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **GameWall** | three real clips behind the title with a count of games, so you see what you're joining | `.wall` |
| **PlanPicker** | Monthly ($0 now), Quarterly and Yearly marked "Later, when paid plans start" | `.plans`, `.plan` |
| **WhatYouGet** | three short gets: play any game, no ads, every device | `.gets` |
| **MembershipSummary** | the picked plan, the price, "nothing is charged today" | `.sumcol`, `.nocharge` |
| **WalletButtons** | Apple Pay, Google Pay, Pay with crypto above the card form | `.wallets` |
| **CryptoCard** | Pay with crypto: a wallet on this device, or a wallet on another phone (scan a code) | `#cryp` |
| **StoreSheet** | a stand-in for the App Store's or Google Play's own sheet | `.storesh` |
| **YoureIn** | the done step: one button, Play Moss Runner | `#s-done` |

## State machines

### The three steps

```mermaid
stateDiagram-v2
  [*] --> pick: #join
  pick --> signInFirst: signed out, Continue (#join.signedout.signin)
  signInFirst --> pick: after signing in
  pick --> alreadyMember: a member opens it (#join.member)
  pick --> pay: Continue (#pay)
  pay --> pick: Back, the plan stays picked
  pay --> done: paid (#done)
  done --> [*]: Play Moss Runner
  pick --> [*]: Not now, back to where they were
```

### Pay (the shared Payment machine)

| State | Hash |
|---|---|
| Coinflow's form loading, didn't load | `#pay.loading`, `#pay.loadfail` |
| nothing filled (Join free can't be used yet), a wrong card number, every field filled | `#pay`, `#pay.bad`, `#pay.filled` |
| typing with the phone's keyboard, one field at a time | `#pay.typing`, `#pay.typing.exp` |
| joining (nothing can be tapped) | `#pay.paying` |
| card didn't go through: Try again or Use another card | `#pay.failed` |
| no connection | `#pay.offbuy` |
| Pay with crypto: choose, loading, didn't load, waiting for the wallet app, scan the code, wallet said no | `#pay.crypto`, `.cloading`, `.cloadfail`, `.cwait`, `.scan`, `.cfail` |

### In the phone apps

```mermaid
stateDiagram-v2
  [*] --> pickApp: #join.app (App Store, $10.99) or #join.app.gp (Google Play)
  pickApp --> storeSheet: Continue (.storesheet)
  storeSheet --> waiting: Subscribe (.appwait)
  storeSheet --> closed: Cancel, nothing was taken (.appno)
  waiting --> done: #done.app
  waiting --> failed: .appfail
  pickApp --> offline: .appoffl
  closed --> pickApp
```

"Already paid? Restore purchases" goes to Settings, Membership.

## Page flow

- In: Play for a signed-in non-member (feed, game page, profile); Join Ruken on the landing page; Join again or Change card from Settings, Membership.
- Out: You're in → the game. Back and Not now → where they came from. Signed out → Sign in or Make an account, then straight back here. Terms and Privacy → ruken.io.

- From a creator's clip or stream, Join keeps the return to `/play/<slug>?from=<post>` through to You're in. The production gate for counting that player is shut (Slice 10a).

## What it needs from the server

`membership`: the plans and their prices by place and by app; start a membership through Coinflow (card, Apple Pay, Google Pay, crypto) or confirm a store purchase; is this person a member; the "where to go after" address.

## Not drawn or not settled

- Quarterly and Yearly are drawn as "Later" only; their pay step waits for paid plans.
- The step every member takes when paid plans start ("tap to keep your membership", owner card 2026-12-11 23:14 UTC) is said in words in Settings but has no screen of its own yet.
