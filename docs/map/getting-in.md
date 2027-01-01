# Getting in

Part of the [component and architecture map](README.md). Mockups: `loading.html` (2 screens, 7 states) and `sheets.html` (19 cards, 98 states in the gallery). Gallery: "Getting in". Approved by the owner 2026-12-05 23:08 UTC. Slices: `shell` (opening, cookies, language, no connection) and `accounts` (the rest), roadmap slices 2 and 3.

Everything here is a Card over the feed, which stays behind, dimmed. Nobody leaves the feed to sign in.

## Components

Shared: AppShell (over a clip), Card, Dim, LanguageButton, Button (main, plain, link), TextField, PhoneField, PasswordField, CodeBoxes, BirthdayField, AddressField, PickerList, Switch, FieldError, Note, Spinner, ProgressBar, Wordmark, GamepadKeyboard, HintRow, FocusRing.

Only here:

| Component | What it is |
|---|---|
| **OpeningScreen** | "Ruken" on the felt green and one bar that fills; nothing to read or decide (`loading.html#app`). While Ruken is invite only it says "Private beta" under the word (`loading.html#app.beta`). Only for opening Ruken: from one of its pages to the next the page itself shows at once |
| **GameLoadingCard** | the game's own clip blurred behind, its name and maker, the bar, one plain line, Back (`loading.html#game`) |
| **CookiesNotice** | the first thing a new visitor sees: two switches (Finds what breaks, Shows what people like), Save, "What always stays" |
| **ParentAnswerPage** | what a parent sees from the texted link, with no account and no feed behind it (`#parentask`, `#parentdone`) |
| **NoConnectionCard** | a solid card where the feed would be: Try again (`#offline`) |

## State machines

### Opening Ruken

```mermaid
stateDiagram-v2
  [*] --> opening: loading.html#app
  opening --> feed
  opening --> didntOpen: #app.fail
  didntOpen --> opening: Try again
```

### A game getting ready (after Play)

```mermaid
stateDiagram-v2
  [*] --> loading: loading.html#game
  loading --> playing: play.html#closed
  loading --> failed: #game.fail
  failed --> loading: Try again
  failed --> failedAgain: #game.fail.again
  failedAgain --> toldMaker: Tell the maker about it (#game.fail.again.told)
  failed --> back: Go back
  failedAgain --> back
  toldMaker --> back
```

### The account flow

```mermaid
stateDiagram-v2
  [*] --> cookies: first visit, or once more after an older yes (#consent)
  cookies --> keep: What always stays (#keep)
  keep --> cookies
  cookies --> feed: Save
  feed --> signIn: any tap that needs an account (#signin)
  signIn --> signUp: New here? (#signup)
  signUp --> signIn: Have an account?
  signIn --> forgot: Forgot your password? (#forgot)
  forgot --> newPassword: Text me the code (#newpw)
  newPassword --> back: Save and sign in
  signIn --> back: signed in
  signUp --> tooYoung: under 13, or under 14 in Quebec (#young)
  signUp --> notOpen: country not open (#nocountry)
  notOpen --> told: Tell me when, hidden for now (#nocountry.told)
  signUp --> code: Text me the code (#code)
  code --> name: right code (#name)
  name --> about: Next (#about)
  about --> tooYoung: a new account, too young for its first place (#young)
  about --> back: 18 or older, Done
  about --> parent: under 18, Next (#parent)
  parent --> parentSent: Text my parent (#parentsent)
  parent --> back: Skip for now
  parentSent --> back: Take me to the games
  back --> [*]: the tap that started it carries on
```

"back" means: the card closes and the thing the person tapped (Play, Like, Follow, Join) goes ahead. From Join, signing in comes straight back to Join.

Each card is a Form machine. Its drawn reasons:

| Card | Hash | Reasons it can say no |
|---|---|---|
| Sign in | `#signin` (.blank .typing .sending) | phone too short (`.badphone`), no account with this number (`.nophone`), wrong password (`.wrongpw`), too many wrong tries (`.locked`, offers a texted code), no connection (`.noconn`) |
| Make an account | `#signup` (.blank .ccpick .yrpick .sending) | no birthday (`.nobday`), no province in Canada (`.noprovince`), phone too short, number already has an account (`.taken`, offers Sign in instead), password too short (`.short`), no connection. Canada also asks for the province here, because the youngest age depends on it |
| The code | `#code` | the Code machine: `.checking .wrong .old .many .resent .noconn` |
| Your name | `#name` (.blank .picked .saving) | address taken (`.taken`, three free ones offered), letters numbers and dots only (`.badaddr`), couldn't save (`.failed`) |
| About you | `#about` (.adult .ca .sg .pickc .pick .saving) | couldn't save; too young for the place picked (`.too-young`, the old place stays; a brand-new account goes instead, and `#young` shows); the second field follows the country (State, Province, or none) |
| Ask a parent | `#parent` (.blank .sending) | phone too short, typed their own number (`.own`), couldn't text that number (`.failed`) |
| Forgot your password | `#forgot`, `#newpw` | no account, asked for too many codes (`.many`); wrong code, code too old, password too short |

### What the parent sees

```mermaid
stateDiagram-v2
  [*] --> asking: #parentask
  asking --> saving: Yes, that's fine
  saving --> saidYes: #parentdone
  saving --> asking: didn't go through (.failed)
  asking --> saidNo: No thanks (#parentdone.nope)
  saidYes --> asking: the link opened again, Change to no (.saidyes)
  [*] --> oldLink: #parentask.gone
```

A teen joins exactly like everyone else; the parent's yes only turns on the learned feed (owner, 2026-12-06 15:18 UTC). The teen's side of this lives in the profile's Your feed card.

### Language and no connection

- Language: `#lang` → typing (`.find`) → nothing found (`.nolang`) → picked (`.es`); every screen changes right away. One LanguageCard, the same one Settings opens.
- No connection: `#offline` → trying (`.trying`) → still off (`.still`) → back on. The Connection state in the frame owns this, and every page shows the same card.

## Page flow

- In: the first visit (cookies), any signed-out tap anywhere (Sign in first → Sign in or Make an account), the landing page's Sign in, Join when signed out, the parent's texted link.
- Out: back to where the person was. Terms and Privacy open ruken.io's pages. "Read the whole Cookies page" opens ruken.io's Cookies page.

- Slice 10a keeps the post with a signed-out Play press while Sign in is open. On return, Play opens the same game. A reload forgets the press. Counting the player stays shut in production.

## What it needs from the server

`accounts`: start sign-up (phone, birthday, password, and the province in Canada) and text a code; check a code; save a name and address, with free suggestions; save country and state; sign in; text a reset code and set a new password; ask a parent, and record the parent's answer from the token; "tell me when" for a country. `shell`: save the cookie choice; the list of languages; the list of open countries.

## Not drawn or not settled

- The cookies notice has no gamepad state for "What always stays" (only the notice itself, `#consent.pad`).
- `sheets.html` still carries an early Share card and taste card (`#share`, `#taste`); the feed's own are the ones to build.
- Two-step sign-in for a Studio Owner is asked for in Studio but its sign-in step is not drawn (plan section 3a).
