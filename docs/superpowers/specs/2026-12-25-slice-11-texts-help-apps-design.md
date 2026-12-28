# Slice 11: Texts and help, and the apps of Slice 12 — design and plan

Status: **free parts go ahead (owner, 2026-12-25 20:14 UTC); everything that costs money waits until Ruken has users.** Packages are added in the PR that first needs them.

**The order (owner, 2026-12-25 20:23 to 20:25 UTC).** Slice 11 is texts, the help chat, telling wishlisters a game is out, and playtests ending. Slice 11.5 is the end-to-end suite, a visual audit against the mockups, then the refactor. Slice 12 is the apps and the public launch. So 11a to 11c below are Slice 11, and 12a to 12d wait for Slice 11.5.

Roadmap "Slice 11" and "Slice 12" in `docs/superpowers/plan.md`. Read at `main` `3e6cd2c9`. V1 is read at `fc1b05c3`: its apps, help chat and texts-not-email specs.

Order of authority where sources differ: the newest dated owner line, then the approved mockup, then V1, then this spec.

## Outcome

- **Texts.** A person picks what Ruken texts them. Each text has one link at most, and STOP is honoured.
- **Ask Ruken.** An AI helper answers from Ruken's own Help pages, in the inbox or by text. A person at Ruken takes over when needed.
- **Apps.** The same screens on Android, iPhone, iPad, Mac, Windows and Linux, with alerts, links that open in the app, buying through the stores and Restore purchases.
- Everything merges shut. Each gate opens on the owner's word, in a PR of its own.

## Spend: free first, paid once there are users

- Owner, 2026-12-25 19:54 UTC: "We do the Apple Developer and Google Play last - the app will be THOROUGLY tested for free until we start spending money."
- Owner, 2026-12-25 20:14 UTC: "I don't have an EIN yet, I want to have users first, let's fix the plan so we can test everything we need for free first, let's do everything but the stuff that costs money, we have 100 in claude tokens a month so that doesn't count."

This replaces "carrier registration is the first step of the slice" (2026-12-06 21:35 UTC) and V1's "launch waits for the carriers and the stores".

| What | Cost | When | Source |
|---|---|---|---|
| Claude Haiku for Ask Ruken | $0.10 a million tokens in, $0.50 a million out. About $1 for 1,000 answers, by our estimate | **Now**, with a hard monthly stop. It needs Claude API credit; whether the owner's $100 is that is still to be confirmed, and only matters when the chat's gate opens | Anthropic's list price, `claude-haiku-5-5` |
| Firebase, for Android alerts | Free, but a new outside account the owner makes | 12a | |
| US carrier registration for our texts (A2P 10DLC) | About $20 once and $1.50 a month for one low-volume campaign | **Once there are users**, and after the EIN | a [third-party guide](https://conduyt.com/resources/10dlc-registration/) that says it checked Twilio's prices on 2026-11-04 |
| Apple Developer Program | $99 a year | **Once there are users** | the plan, section 7 |
| Google Play Console | $25 once | **Once there are users** | the plan, section 7 |
| Signing the Windows app | About $10 a month | **Once there are users** | [Microsoft](https://learn.microsoft.com/windows/apps/package-and-deploy/code-signing-options) |

Out of both slices: live Coinflow payouts, the picture-check service and the unsafe-sites key. Each keeps its own card.

### What the first users get, and don't

| Works for them with nothing paid | Doesn't, until the paid step |
|---|---|
| The whole website, on every phone and computer | Notice texts, and any account text a carrier blocks (below). Everything still shows in the inbox |
| Ask Ruken in the inbox | Ask Ruken by text |
| The Android app from Ruken's own download, with alerts. Android warns before installing it | Android from Google Play |
| The Linux app | The iPhone app. Mac and Windows warn hard about an unsigned app, so those aren't offered either |
| | Buying through a store |

## What the owner should know first

1. **Account texts may not be arriving today.** The live Worker already sends texts of our own: "your password was changed", "sign-in is paused", "you already have an account", and the ask to a teen's parent. Twilio [blocks](https://www.twilio.com/docs/api/errors/30034) texts to US numbers from an ordinary number that isn't registered. We can't see Twilio from here, so this isn't confirmed. If our two numbers aren't registered, those texts are blocked now, and stay blocked until the paid step. Sign-in codes go through Verify and aren't affected. The one that matters most is the parent's: without it a teen can't get the learned feed, which fails on the safe side.
2. **Registration needs a tax ID.** With an EIN we register as a low-volume business. Without one, only a sole proprietor may register, with [one campaign](https://www.twilio.com/docs/messaging/compliance/a2p-10dlc) and [one number](https://www.twilio.com/docs/api/errors/30034), so one of our two numbers would have to go. The owner has no EIN yet, so registration waits for it.
3. **The Privacy page contradicts notice texts.** It says "We only text codes, notes about your account, and a teen's ask to their parent." New lines need the owner's yes before the texts gate opens. Carriers also read this page, and commonly refuse one that doesn't say numbers given for texts are never shared.
4. **Some app parts can't be tested for free.** See "What free testing covers".
5. **Apple may refuse an app that only wraps a website.** See "How the apps are built".

## Packages to add

Versions are npm's and crates.io's latest on 2026-12-25; each is pinned.

| Where | Packages |
|---|---|
| The website and server | **None** for texts, help or push: plain `fetch`, as with Twilio, OpenAI, Didit and Coinflow. `@capacitor/core` 9.2.1 is loaded only inside the phone app, so web pages don't grow |
| `apps/phone`, with its own lockfile | `@capacitor/core`, `cli`, `ios` and `android` 9.2.1; `@capacitor/app`, `push-notifications`, `browser`, `share`, `network`, `splash-screen` and `status-bar` 9.0.3; `@capacitor/haptics` 9.0.0 |
| `apps/phone`, only at 12c | `@capgo/native-purchases` 9.0.1 (MPL-2.0). It talks to both stores directly. RevenueCat was passed over because it adds another company between us and the money |
| `apps/desktop`, with its own lockfile | `@tauri-apps/cli` 2.13.1 and the Rust crates `tauri` 2.13.1, `tauri-plugin-single-instance` 2.5.5, `tauri-plugin-deep-link` 2.6.3, `tauri-plugin-window-state` 2.5.1, `tauri-plugin-notification` and `tauri-plugin-updater` 2.14.1 |

`@capacitor/share` stays out of the feed: the owner said "nothing native: our own share panel" (2026-12-04 23:33 UTC). It is listed only for the store build, if review asks for it, and is dropped otherwise.

Claude is also called with plain `fetch`, behind the existing `Writer` port in `src/lib/server/ai-writer.ts`. One small call doesn't need the SDK, and the other AI vendor here works the same way.

## Mockups

| Screen | Drawn and approved | Missing |
|---|---|---|
| Texts we send, in Settings, and after STOP | `profile.html#player.mine.snote`, `.nstop` | The carriers' words beside the switches: "Message and data rates may apply." Small, but a change to an approved card |
| Our texts, and each text | `site.html#texts` | — |
| Ask Ruken in the inbox, and from Help | `inbox.html#ruken`, `#ruken.gen` | — |
| Staff: Help list, one chat, switches | `staff.html#helpq`, `#chat1`, `#switches` | A switch row for each app feature, copied from the rows there |
| Get the apps, store pages, alerts, open in the app, no connection | `site.html#apps`, `#listing`, `#push`, `#openapp`, `#offapp` | — |
| Buying and joining through a store, Restore purchases | `site.html#storebuy`, `join.html#join.app`, `profile.html#player.mine.smem.restored` | — |
| Computer app | The screens are the website's. "A new version is ready" and "This version is too old" are drawn, not approved yet: `site.html#newver` (`.getting` `.updfail` `.byhand` `.updated`) and `#oldver` (`.getting` `.updfail` `.byhand`) | The owner's yes to the two drawings |

A renewal reminder is in the plan but isn't among the mockup's four switches. Membership is $0 and never renews, so it waits for the paid launch.

## 11a. Texts

- **Switches**, all off until turned on: Playtest invites, Answers from Ruken, New extras, Wishlist games coming out. Turning one on is the yes to be texted. We keep which words were shown, and when.
- **Not offered under 18**, and sent between 9:00 and 20:00 in the person's own time, as V1 decided. The answer from a person at Ruken goes at once, because they asked.
- **Which number.** Account texts and help use the account line. The other notices use the news line. `Texter` already has both.
- **One text per notice.** `TextSent` already refuses a second row for the same person, kind and key. The row is claimed before sending; an unclear answer is never sent again.
- **STOP, START, HELP.** A new `/webhooks/twilio` checks Twilio's signature before it reads anything. STOP to either number turns off all four switches, as the mockup says. The carrier also blocks that number, so a STOP to the account number stops security texts until START; Settings says so. Sign-in codes still come.
- **Never in a text:** a code beside a link, a short link, or any address but `ruken.io`.
- The wishlist text goes out by the same hourly job as the others.
- **After STOP**, the card says to text START first. The carrier lets nothing through until then, so the mockup's "Turn one on here" would promise what we can't do.
- **Not here:** the public page "Our texts" and the card's link to it. That page tells people to text us for help, which waits for the paid step.
- New tables only, no change to an old one. Gate: `NOTICE_TEXTS_SINCE`, which can't open before the carriers have approved us.
- **Tested free** with the fake texter and a stand-in for Twilio that signs its calls as Twilio does. No real text is sent.

## 11b. Help chat

- **Where.** A thread with Ruken in the inbox, opened from Help. Someone who can't sign in texts HELP to the account number.
- **What it answers from.** Only Ruken's public Help, Terms and Privacy pages. If the answer isn't there it says so and offers a person. It can't change an account, refund or promise anything.
- **What it sees.** By text: nothing about any account, because a sender's number can be faked. Signed in: whether they are a member, and a maker's own games with their state. Never a phone number, code, card or birthday.
- **It says it is an AI**, as the mockup draws it. This replaces V1's "only when asked". Anthropic also [requires it](https://support.claude.com/en/articles/9307344) where minors may be using it, and Apple asks for a yes before personal details go to another company's AI, so the first message carries one plain line.
- **A person takes over** when asked; after two "I don't know"s; for money, a lost account, danger, someone under 13, or a legal ask; when Claude is down; and when the month's limit is reached. The helper then stays out until staff close the chat.
- **Limits.** 40 messages a day for each person, a monthly dollar stop set before anything is asked, chats kept 90 days.
- **Staff** get the Help room as drawn: take a chat, answer it, close it, all in the Record.
- V1's second AI, Jev, is left out: the 2026-12-12 decision names only Claude for help. Checks on the reply are code: one link, `ruken.io` only, length, and no prices or dates that aren't on the page it used.
- The part by text waits with the other texts, behind its own gate.
- Gate: `HELP_CHAT_SINCE`, plus the drawn staff switch, which sends every chat to a person.

## How the apps are built

Two ways, and this is the biggest technical choice in the slice.

- **A. Wrap the live site (recommended).** The app opens `ruken.io` in its own window and adds the native parts: alerts, links, haptics, the store sheet, and a "No connection" screen kept inside the app. Every screen is the same one we already test, and it updates with the site.
  - Capacitor's docs say loading a live site is [not intended for production](https://capacitorjs.com/docs/config).
  - Apple's rule 4.2 wants more than "a repackaged website". The native parts are our answer, but only a review tells, and that now comes after launch.
- **B. Pack the screens inside the app**, as V1 approved. It is safer with Apple and opens faster. But the screens draw from the server today: 140 server loads, sign-in cookies tied to `ruken.io`, and games that only open inside `ruken.io`. It means a second way to load every player screen, and weeks more risk to a live site.

We take A, and keep the native parts behind one port so the feed alone could move to B if Apple refuses. The first thing 12a does is a throwaway trial: the feed, sign-in, one game, Back, and a gamepad, on an Android emulator. If video or sign-in fails there, we stop and come back with the evidence.

**Games never touch the native parts.** The bridge answers only `ruken.io`'s own pages, never the games address (Apple rule 4.7.2).

## 11c. A game comes out

- **Wishlisters.** The inbox already says it (Slice 5b), and 11a's text says it to those who asked. This unit proves both on the day a game comes out, and fixes what doesn't hold.
- **Playtests end.** When a game comes out its playtest is over: nobody can ask, be let in or be invited any more, the invite link leads to the game's page, and what a playtester saved stays theirs.

## 12a. Phone app

- Android and iOS projects in `apps/phone`. `ruken://` and `https://ruken.io` links open the right screen.
- Alerts: our own ask first, then the phone's. The inbox's five choices decide what is sent. Tokens go when the account goes.
- Android Back always goes back. The feed keeps our own Share panel.
- Gate: `PUSH_SINCE`. Get the apps stays hidden behind `APPS_SINCE`.

## 12b. Computer app

- Tauri for Mac, Windows and Linux: one window that remembers its size, full screen, keyboard and gamepad, `ruken://` links, system notifications.
- It buys on the web at the web price, since it is Ruken's own download.
- The updater needs a signing key the owner keeps. It is made in the paid step.

## 12c. Store purchases and switches

- Apple's and Google's purchases for extras and membership, 10% more than the web, rounded up to the store's nearest price.
- Our server checks each purchase with the store before it unlocks. One ledger line per sale and per refund, and the store's fee comes off before the split.
- Restore purchases as drawn. What someone owns shows on every device.
- **Switches** for each app feature, read from our server, so one can be turned off without a new build.
- Gate: `STORE_BUYS_SINCE`, and nothing sells until Slice 9's paid-launch card. All of it is built against stand-ins, and proven for real in the paid step.

## 12d. Free testing, all of it

No store account is opened until this list passes and the owner has used the app themselves.

| What free testing covers | What it can't |
|---|---|
| Android on emulators and on the owner's own phone, installed directly, with real alerts once Firebase is set up | Buying through Google Play |
| iPhone and iPad in Xcode's simulator, and on the owner's own phone with a free Apple ID | **Real iPhone alerts**: Apple's free team [doesn't support them](https://developer.apple.com/forums/thread/811929). We expect the same for `https` links opening the app and real store purchases |
| Store purchases against Xcode's local test file and our fake stores | Apple's and Google's own test purchases |
| Mac, Windows and Linux apps, unsigned, on our own computers | Handing them to strangers: Windows and Mac warn about unsigned apps |

So iPhone alerts, `https` links and store buying get a second, short round of testing in the paid step, after the accounts are paid and before anything is sent to review.

## The paid step, once there are users

The website launches first, and the owner says when this starts.

1. The company and its EIN, then the carrier registration. Before the texts gate opens: `TWILIO_AUTH_TOKEN` set on the Worker, both Twilio services sending what they receive to `/webhooks/twilio`, and the words for STOP, START and HELP set there.
2. Apple Developer and Google Play accounts. A company account avoids Google's rule that a new personal one needs [12 testers for 14 days](https://support.google.com/googleplay/android-developer/answer/14151465), as far as we can tell: the rule names personal accounts only.
3. Signing for iPhone, Mac and Windows, and the updater's key.
4. The second round of testing above.
5. Registering our own Android download. Google wants [every Android app's maker registered](https://ptkd.com/journal/android-developer-verification-requirement-2026): already in four countries, and everywhere from 2027.
6. A contact address in the app, which Apple requires. Ruken launched without one, so the owner picks it.
7. Sending each app to review, on the owner's own yes.

## Phases

| PR | What | Needs from the owner |
|---|---|---|
| 11a | Texts and STOP | The Privacy lines before its gate opens |
| 11b | Help chat and the staff Help room | A Claude key before its gate opens |
| 11c | A game comes out: wishlisters told, playtests end | Nothing |
| 12a | Phone app, after the trial | A Firebase account; a Mac for iPhone builds |
| 12b | Computer app | A yes to its two new drawings |
| 12c | Store purchases and switches | Nothing |
| 12d | The free testing round | The owner's own phone and computer |
| Paid step | Carriers, stores, signing, second round | The owner's word, once there are users |

11a, 11b and 11c go in order. Slice 12 starts once Slice 11.5 is done. App builds in GitHub's checks need a workflow change, which is asked for in 12a.

Each PR has its own unit, Postgres and journey tests on all four layouts and 360x640, an independent review, the full 37-job run, a macOS WebKit check for screen changes, and the owner's word on deploying. New tables follow Slice 8's rules for the live database.

## What only a Mac or the owner can do

- The macOS WebKit check before each screen PR merges.
- Building and running the iPhone and Mac apps. Each PR carries the exact commands.
- Everything in the paid step, and every key.

## Twilio registration: what to have ready

Legal name and address, tax ID, the site, the two numbers, a contact email, and:

- **What we send:** account notices, answers to help questions, and notices people turn on.
- **How people say yes:** they make an account with their number, and turn on each notice in Settings, under Texts we send.
- **Samples:** the lines in `site.html#texts`, each ending "Reply STOP to stop."

The Privacy and Terms lines should be live first, since a refusal costs time. All of this waits for the paid step.
