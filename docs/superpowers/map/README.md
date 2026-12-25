# Component and architecture map

Owner, 2026-12-11 18:05 UTC: after the mockups and before any building, first a component and architecture map of every page (the components it uses, its state machine and the page flow), made on Fable; then build the components; then build the app. This folder is that map. It is step 1 of 3 and builds nothing.

- Read from the mockups in `docs/mockups/player/` at `main` 66a786f (2026-12-12, after the gallery moves and money fixes of PRs 70 and 71), from `docs/superpowers/plan.md`, `docs/superpowers/owner-rules.md` and the spec's section 11 (architecture and patterns).
- The screen lists come from each mockup's own hash list and its gallery at <https://pub-9d726fbed7bc4e8ba9d7fe4e5deae329.r2.dev/screens/index.html>.
- The mockups stay the picture of record. Where this map and a mockup differ, the mockup wins and this map gets fixed.
- Names of components, routes and state machines here are the builder's proposal. They are how we build it, so they are ours to change. What each screen does and says is the owner's, and is not changed here.

## The files

| File | What it maps | Mockup | Built in slice |
|---|---|---|---|
| [`components.md`](components.md) | Every shared building block, the shared state machines, and the places the mockups draw the same thing two ways | all | Component library (task 3) |
| [`getting-in.md`](getting-in.md) | Opening Ruken, cookies, language, sign in, make an account, the code, name, about you, ask a parent, no connection | `loading.html`, `sheets.html` | 2, 3, 10a |
| [`feed.md`](feed.md) | The feed, its three tabs, search, share, report, fan clips, live streams | `feed-a-reels.html` | 2, 5, 10a |
| [`play.md`](play.md) | A game running, the Play card, reviews, report a problem, extras, achievements | `play.html`, `loading.html` | 3, 5, 9, 10a |
| [`game.md`](game.md) | The game page and its inner pages, store, talks, reviews, Make it yours | `game.html` | 3, 4, 5, 9, 10a |
| [`join.md`](join.md) | Join Ruken, pay, You're in, joining in the phone apps | `join.html` | 3, 10a, 11 |
| [`inbox.md`](inbox.md) | Inbox, alerts, help from a studio, Ask Ruken | `inbox.html` | 5, 10a, 11 |
| [`profile.md`](profile.md) | The one page for members, makers, creators and studios, Edit page, Settings | `profile.html` | 3, 4, 7, 10a |
| [`studio.md`](studio.md) | Studio home, Maker studio, Creator studio, money | `studio.html` | 4, 9, 10, 10a |
| [`site.md`](site.md) | ruken.io: landing, Terms, Privacy, Cookies, How Ruken decides, Help, apps, texts | `site.html` | 6, 11 |
| [`staff.md`](staff.md) | The staff portal and its 14 rooms | `staff.html` | 8, 10, 10a |

`feed-b-slab.html`, `feed-c-card.html` and `playtesters.html` are not mapped: the first two are feed directions the owner did not pick (A was picked 2026-12-04 23:06 UTC), and `playtesters.html` only forwards to `studio.html#testers`.

Slice 10a is built behind shut production gates. The [feature map](../features.md#creators-slice-10a) lists the preview journeys. Opening a gate takes a separate change.

## How each page file is laid out

1. **What it is**, who sees it, and its proposed address.
2. **Components**: shared ones by name (defined in `components.md`), then the ones only this page has.
3. **State machines**: each as a small diagram or table. Every state named there is drawn in the mockup; the mockup hash is given so a builder can open it.
4. **Page flow**: where people come from and where each button goes.
5. **What it needs from the server** (ports), as a short list for the slice's plan. The names there group the ports by job; they are not always a slice folder of their own.
6. **Not drawn or not settled**: gaps found while mapping.

## The whole app on one page

```mermaid
flowchart LR
  subgraph Out[Signed out]
    Landing[ruken.io landing]
    Legal[Terms · Privacy · Cookies · How Ruken decides]
    Help[Help and articles]
    Apps[Get the apps]
  end
  subgraph In[Getting in]
    Cookies[Cookies notice]
    SignIn[Sign in]
    SignUp[Make an account → code → name → about you]
    Parent[Ask a parent]
  end
  subgraph Core[Member]
    Feed[Feed: Fresh · Followed · Your turn]
    Search[Search]
    Game[Game page]
    Play[Playing a game]
    Join[Join Ruken → Pay → You're in]
    Inbox[Inbox]
    Profile[Profile page]
    Settings[Settings]
  end
  subgraph Make[Studio]
    StudioHome[Studio home]
    Maker[Maker studio]
    Creator[Creator studio]
    Money[Money]
  end
  Staff[Staff portal]

  Landing -->|Start playing| Feed
  Landing -->|Add your game| StudioHome
  Landing --> Legal & Help & Apps
  Landing -->|Sign in| SignIn
  Feed -->|first visit| Cookies
  Feed -->|any signed-out tap| SignIn
  SignIn <--> SignUp
  SignUp -->|under 18| Parent
  SignUp --> Feed
  Feed -->|tap the clip| Game
  Feed -->|Play| Play
  Feed --> Search --> Game
  Search --> Profile
  Feed -->|maker's name| Profile
  Game -->|Play| Play
  Game -->|Play, not a member| Join --> Play
  Play -->|Game page| Game
  Game -->|maker| Profile
  Profile -->|a game| Game
  Profile -->|gear| Settings
  Feed & Game & Profile & Inbox -->|menu bar| StudioHome
  Feed & Game & Profile & StudioHome -->|menu bar| Inbox
  Inbox -->|a row| Game & Profile
  Inbox -->|Ask Ruken| Help
  StudioHome --> Maker & Creator
  Maker --> Money
  Creator --> Money
  Maker -->|See it on Ruken| Game
  Creator -->|See it in the feed| Feed
  Staff -.->|decides what shows| Feed & Game & Profile
```

The menu bar (Feed, Studio, Inbox, You) is on the feed, the inbox list, the profile page and Studio home. Inner pages have a Back button instead. The staff portal is its own app with its own room list and no menu bar.

## Things true on every page

These are not per-page states. They cross every page, so each is built once and every component reads it.

| Thing | Values | Where the mockups show it |
|---|---|---|
| **Layout** | upright phone (360 by 640 and up), upright tablet, phone on its side, computer | every state is drawn at 360x640, 820x1180, 844x390, 1440x900 |
| **How you're pressing** | touch, mouse and keys, gamepad | `.pad` on any hash; with a gamepad the chosen thing wears the ring, the top row gains the gamepad help button, and writing opens our own keyboard (`.pad.keys`) |
| **The phone keyboard** | closed, open | `.typing`: the field being typed in and its Done or Send stay above the keyboard |
| **Who you are** | visitor, signed in but not a member, member; and a teen (13 to 17) flag | `.signedout`, `.notmember`, `.teen` |
| **What you are** | member, maker, creator, on a studio team (any mix) | profile `.creator`, `.vmem .vmak .vcre`; Studio home `.newmem` |
| **Language** | English, Español and 16 more | `.les`, the language button, the language card |
| **Connection** | on, off (trying, still off) | `#offline`, `.offbuy`, `.offline`, `site.html#offapp` |
| **Where it runs** | browser, iPhone app, Android app, computer app | `.app`, `.inapp`, `.gp`: buying goes through the App Store or Google Play there |
| **Who is looking (staff only)** | Owner, Lead, Checker, Money, Help, Read only, first week | `.vsam .vnoor .vkai .vtheo .vrae` |

## How the map meets the architecture

The spec's section 11 stands: hexagonal slices, one composition root, route → use case → domain → ports, and a state machine behind every screen with its state written on the screen as `data-state`. This map adds what the mockups now make concrete.

- **One state machine per moving part, not per page.** A page is a few small machines side by side (the list loading, the open card, one save in flight). `components.md` defines the shared ones once: Loader, Command, Card, Form, Code, Upload, Check, Payment, Second yes, Player. A page file only says which ones it runs and what is special.
- **The mockup hash is the state's name in the test.** `game.html#store.buy.failed` becomes a store machine in `buy` with the payment machine in `declined`. Each drawn hash becomes one Storybook story or one journey step, so nothing drawn goes unbuilt and nothing is built that was not drawn.
- **Cards are routes where a link should open them.** A card that can be linked to or come back to after sign-in (Share, Store, Settings and its rows, Edit page, Reviews) gets an address. A confirm question (Leave without saving?) is local state only.
- **Signed-out taps go through one guard.** Every action that needs an account calls the same guard, which opens the one Sign in first card and remembers where to come back to (owner card, 2026-12-05 23:16 UTC).
- **Every save is a Command with an id made on the device** (spec section 11). The screen moves only after the server says yes. Undo is a second command. This is why every button in the mockups has a sending state and a failed state.
- **Anything a person posts goes through the Check machine** before others see it: games, changes to a game page, extras, achievements, updates, fan clips, banners, pictures, links, languages and ticks all show the same "waiting for a check" states.

### Slices and their pages

| Slice folder (`src/features/…`) | Pages and cards it owns | Roadmap slice |
|---|---|---|
| `shell` | App frame, top row, menu bar, toasts, language, cookies notice, connection, gamepad layer | 1 |
| `feed` | Feed, tabs, search, taste card, clip player | 2 |
| `accounts` | Sign in, make an account, code, name, about you, parent, forgot password, Settings rows for name, phone, password, devices, delete | 3 |
| `play` | Loading a game, the game frame, the Play card, Playing now | 3, 10a |
| `games` | Game page and its inner pages | 3, 4 |
| `membership` | Join, pay, You're in, Settings Membership | 3 |
| `makers` | Maker studio: adding a game, the check, a live game's rooms, team, verify, keys | 4 |
| `actions` | Like, save, repost, follow, wishlist, news bell | 5 |
| `sends` | Share card, friends, Your turn | 5 |
| `reviews`, `talks` | Reviews and talks on the game page and the Play card; the maker's side in Studio | 5 |
| `inbox` | Inbox, alerts, help threads, Ask Ruken | 5, 11 |
| `pages` | Landing, Terms, Privacy, Cookies, How Ruken decides, Help, texts, apps | 6, 11 |
| `people` | Profile page, Edit page, followers, block, mute, restrict, Settings People and What friends see | 7 |
| `staff` | The staff portal | 8 |
| `store` | Game page store, buy card, Extras while playing, achievements pop-up, what you own | 9 |
| `money` | Studio money, statements, cash out, tax form, creator pool, Bring a fan, staff money rooms | 10, 10a |
| `creators` | Creator studio, fan clips, streams, reports and who brought a player | 10a |
| `moderation` | Report card everywhere, the Check machine's server side | 2 onward |

### Proposed addresses

Addresses a mockup shows are marked "drawn". The rest are proposals for the slice plans.

| Address | Page |
|---|---|
| `/` | Landing for a visitor; the feed for someone signed in (owner card, 2026-12-11 20:55 UTC) |
| `/feed`, `/feed/followed`, `/feed/your-turn` | Feed tabs |
| `/search` | Search |
| `/g/<game>` (drawn) | Game page; `/g/<game>/reviews`, `/talks`, `/talks/<talk>`, `/updates`, `/achievements`, `/store`, `/edit` |
| `/play/<game>` | Playing a game |
| `/try/<code>` (drawn) | A try link for playtesters |
| `/join`, `/join/pay`, `/join/done` | Join Ruken |
| `/join/<maker>` (drawn) | A maker's Bring a fan link |
| `/inbox` (drawn), `/inbox/alerts`, `/inbox/help/<id>`, `/inbox/ask` | Inbox |
| `/@<name>` (drawn on the profile page) | Profile page for a member, maker, creator or studio (owner card, 2026-12-12 06:59 UTC) |
| `/settings`, `/settings/<row>` | Settings, opened from the profile gear |
| `/studio`, `/studio/games`, `/studio/g/<game>/…`, `/studio/team`, `/studio/money/…` | Maker studio |
| `/c/<post>` | A shared clip or stream first in the feed |
| `/studio/money/creators`, `/studio/money/creators/<ask>` | The pool and each person's answer |
| `/studio/creator/earned/<month>`, `/studio/creator/earned/<month>/file` | One month's statement and its download |
| `/studio/creator`, `/studio/creator/post`, `/studio/creator/clip/<id>`, `/studio/creator/streams`, `/studio/creator/earned` | Creator studio |
| `/p/<maker>/split` | The public page of how a studio's money is shared |
| `/terms`, `/privacy`, `/cookies`, `/decide`, `/help`, `/help/<article>`, `/apps`, `/texts` | Ruken's own pages |
| `/parent/<token>` | What a parent sees from the texted link (ported address) |
| `/staff`, `/staff/<room>` | Staff portal |
| `/api/v1/…` | The CLI's API, kept as it was |

## Open questions

Asked of the owner one card at a time; answers land in `owner-rules.md` and in the page file.

1. **One address shape for a person's page.** Settled by the owner (card, 2026-12-12 06:59 UTC): `ruken.io/@pixelfern`, with the @, for every member, maker, creator and studio. Studio and the staff portal still draw `ruken.io/cloudhop`, `ruken.io/jomakes` and `ruken.io/fastfrog`; those screens are to be redrawn with the @. See [`profile.md`](profile.md).

Smaller gaps that are the builder's to settle are listed at the foot of each page file and gathered in [`components.md`](components.md) under "Drawn two ways".
