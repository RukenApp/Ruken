# Ruken's public pages: design and plan

The pages a person can read before they sign in: a new Home, a page for makers, how games are chosen, how makers are paid, About, News and a press kit, all in one frame with Help and the legal pages. It replaces today's landing page. It is its own track, built in small PRs beside Slice 8.

Picture of record: `docs/mockups/player/public.html` with `public.js`, final at `4f617ec3`. The owner approved its look and structure on 2026-12-22 ("1. Yes"), then said: "After my suggestions, make it the new landing page, do this at the same time as our plan". The pages it replaces are in `docs/mockups/player/site.html`; `docs/superpowers/map/site.md` maps those.

Order of authority where sources differ: the newest dated line in `owner-rules.md`, then what the code does today, then the mockup, then this spec. **A page never says something that isn't true on the day it ships**, even when the mockup draws it. Section 7 checks every claim.

## Outcome

- **Home** opens with a game a person at Ruken picked, with its clip and one Play button. Under it: how Ruken chooses, Ruken's own eight games marked `Coming soon`, what it costs, and four promises.
- **One frame** holds every public page: a list of links down the left on a computer, and a top row with a Menu button everywhere else.
- **Makers get their own page**, plus one page on how a game gets in and one on how pay works.
- **About, News and a Press kit** are real pages at their own addresses.
- **Help, Terms, Privacy, Cookies and the maker agreement** move into the frame. Their words, dates and addresses don't change.
- **Every address that works today still works.** Nothing moves, so no redirect is needed.
- Signed-in people who open `/` still go to the feed. Every other page here opens for them too.

Not here: Get the apps and Our texts (Slice 11, neither is live); Ruken's own games themselves; playing them with no sign-in, which is a separate piece of work (section 5) built before the first one is out.

## What the owner has said

| Date | Rule | What it does here |
|---|---|---|
| 2026-12-22 | "We're competing on quality" | Home and How we choose lead with a person playing every game |
| 2026-12-22 | "A human plays every accepted game, AI functions like a resume ATS, rejects the obvious no's" | The pages say a person plays every game **before it goes out**. They never say a person plays every game sent in once AI looks first |
| 2026-12-22 | "100% yes" to sending a game back because it isn't good enough | How we choose shows that note, word for word |
| 2026-12-22 | "Replace search with explore (feed link), and players find it should be the feed" | The menu's first link is `Explore`, to `/feed`. `Players find it` shows pictures of the feed |
| 2026-12-22 | Ruken's own games are always free, need no sign-in and take nothing from the makers' pool | Said as "when they're out" until they are |
| 2026-12-21 | `<title>` and `og:title` are "Ruken - The Everyday Console"; the hero headline stays | Home keeps both |
| 2026-12-12 02:54 | No promise that the code goes fully open after two years | About says only that most code is on GitHub |
| 2026-12-11 20:43, 2026-12-12 03:20 | The share of games that got in shows only with real numbers, and then the price replaces the free lines | Neither is built here |
| 2026-12-11 20:44 | Free in the public beta, $9.99 a month from launch | Said wherever Play or the price is |

The lines about AI and sending back are on the local branch `t3/ai-first-look`, not yet on `main`. **Unit 2 waits for that branch to merge**, because it reads the new note from the same file.

The mockup replaces the landing order the owner set on 2026-12-11 (20:54, 20:55, 21:04). That line is on the same branch.

## Facts read for this spec (2026-12-22, `main` at `3241b541`)

- `/` and `/about` draw the same landing. Each visit asks the feed for a whole page, which waits up to 800 ms for the private ranker and reads the database several times.
- The root layout answers with things about one person: country, language, cookie choices, signed in or not. So a page's HTML can never be cached for everyone.
- Kit 3.5.2 loads the root layout **and the root error page** on every first visit (`client.js`, `app.nodes[0]` and `[1]`). Anything `src/routes/+error.svelte` imports counts against the feed's 125 KiB of script.
- Kit's route ids keep the group's name: `/(public)/about`, not `/about`. `consentRoute()` compares exact ids.
- `src/lib/ui/RoomList.svelte` is already the menu the mockup draws: labelled links down the left from 1000 px wide, and below that a list that slides in over a dimmed page, closes on Escape, gives the focus back and answers the gamepad. Only staff use it.
- `robots.txt` rules match the start of an address. `Disallow: /make` would also hide a page called `/makers`. `Disallow: /me` already hides `/media/`, where every clip and picture is.
- The game page `/g/<name>` has no title, description or picture of its own. A shared link shows Ruken's title.
- `ruken.io` runs with both staff AI ports off (`src/lib/server/root.ts`). A person sees every game sent in today.
- A maker whose game was sent back can fix it and send it again. There is no way to ask for a second look.
- `Ready in 71 sec` on Floor Fifty's page is a guess: every file of the game (about 88 MB) at a made-up 10 Mbit/s (`src/features/games/GameTop.svelte:97`). The mockup's two pictures of a game page show it.
- Floor Fifty's own page says it plays with a gamepad, and names nothing else. It has clips and no pictures.
- A game's saves stay in the browser, at an address that belongs to that game. Nothing copies them to an account.
- `Game.freeToPlay` exists. Free plays already count for nothing in pay: only the `member` basis counts. The play tables already allow a free play by nobody. `mayPlay()` still sends a stranger to sign in.
- `src/features/pages/changed.ts` and `legal/signed.ts` are held to a hash by `tests/architecture.test.ts`.

## 1. Pages and addresses

| Page | Address | Today | Unit | Looks like |
|---|---|---|---|---|
| Home | `/` | The old landing | 4, 7 | Game Pass: one picked game, one big Play |
| How we choose | `/how-we-choose` | New | 2 | Linktree: one calm column |
| For makers | `/for-makers` | New | 2 | Linktree |
| How makers are paid | `/how-makers-are-paid` | New | 3 | Linktree |
| About | `/about` | Shows the landing | 6 | Linktree |
| News, one post | `/news`, `/news/[post=post]` | New | 6 | Linktree |
| Press kit | `/press` | New | 6 | Linktree |
| Help, a topic, an answer | `/help`, `/help/topic/…`, `/help/…` | Live | 5 | As today |
| Terms, Privacy, Cookies | `/terms`, `/privacy`, `/cookies` | Live | 5 | As today |
| Maker agreement | `/legal/maker-agreement` | Live | 5 | As today |
| Page not found | any address with no page | Live | 5 | As today, in the frame when signed out |
| How we decide | `/decide` | New | 11, after Slice 8 | As Terms |
| A kind of game | `/games/[kind=kind]` | New | 12, with the first own game | Game Pass |

- **Left out:** Get the apps and Our texts. Slice 11 adds each page and its menu line together.
- **No `/makers`.** `robots.txt` would hide it. `/for-makers` starts with nothing on that list.
- **Names nobody may take.** `ruken.io/<name>` leads to a person's page, so `RESERVED_HANDLES` gains `how-we-choose`, `for-makers`, `how-makers-are-paid`, `makers`, `news`, `press`, `decide` and `how-we-decide` in Unit 1. If someone already has one, `ruken.io/@news` still opens their page, and only the short form changes.
- **Old links.** `/about` stops being a copy of `/`, so its canonical address becomes `/about`. `/#players` and `/#makers` on the old landing just open Home. `old-addresses.ts` gains nothing.
- **Signed in.** `/` answers 307 to `/feed`, as today. On every other page the join card and Sign in give way to one link, `Back to the feed`.

## 2. The frame

### 2.1 How it is put together

A route group, `src/routes/(public)/`, holds every page above. Its layout draws one component, `src/features/pages/frame/PublicFrame.svelte`. Pages move with `git mv`; a group's name is not part of the address.

- `(public)/+layout.server.ts` answers `{ topRow: false, menu: false, sideMenu: true }` and sets `cache-control: private, no-store` once for the group. Pages stop setting it themselves.
- **The root layout doesn't change what it loads.** `tests/architecture.test.ts` stops the root layout and the feed from reaching `src/features/pages`, and gains the three new word folders on its list.
- `consentRoute()` drops `(…)` parts from an id before it looks it up, so the answer for each address stays what it is today. New ids: the six new pages and `/[...missing=stray]` are `show`. `/cookies` and `/privacy` stay `defer`.
- **Page not found.** A second group, `src/routes/(missing)/`, holds `[...missing=stray]`, which catches an address no other route takes, and `[bare=bare]`, which every wrong address of one plain word reaches first. Both answer 404, and the group draws its own `+error.svelte`: inside `PublicFrame` when signed out, in the app's frame when signed in. The group's load hides the app's top row and menu for a stranger. The `stray` matcher leaves out `/api`, `/jobs`, `/media`, `/staff` and `/webhooks`, so an unknown address there still answers 404 and says no more than today; Unit 5 tests each. The root `+error.svelte` stays as it is, so the feed's first load doesn't grow. A game or a person that isn't there keeps the page it has now.

### 2.2 What it draws

From 1000 px wide: the menu on the left, the page beside it. Narrower: the top row with Ruken, Sign in, Language, Gamepad help and Menu, then the page.

| In the menu | Goes to |
|---|---|
| Explore | `/feed` |
| Home | `/` |
| How we choose | `/how-we-choose` |
| For makers | `/for-makers` |
| More, Help | Help, Help for makers |
| More, Ruken | About, News, Press kit |
| More, The small print | Terms, Privacy, Cookies, Maker agreement, How we decide |
| At the foot | `Make a free account` with Join free and Sign in, then Language |

- **The menu is a typed list** in `frame/menu.ts`, and each unit adds its own line with its page. `tests/features/pages/links.test.ts` fails on a line with no page, so nobody can follow a link to nothing.
- **More** is a `<details>`: it works before the script loads, and is open when you are on a page inside it.
- The foot of every page has Help, Terms, Privacy, Cookies and today's closing line.

### 2.3 Reused, extended, deleted

| Piece | What happens |
|---|---|
| `RoomList.svelte` | **Extended.** The count becomes optional; its name and button word can be passed in; it takes groups that fold away. Staff see no change |
| `TopRow.svelte` | **Extended.** The word Ruken can be a link. Sign in, Language and Gamepad help are already there |
| `GameTile.svelte` | **Extended.** A tile with no address and nothing to press is a plain box, not a button, and can say `Coming soon` |
| `icons.ts` | One new drawing, `compass`, for Explore |
| `connection.ts` `FRAME` | Gains `language()`, so the public menu opens the app's own language card |
| `Frame.svelte` | Three lines: `language()`, and the gamepad card says the back triggers move along the menu when `sideMenu` is set |
| `ClipPlayer`, `Card`, `Button`, `Chips`, `Wordmark`, `SignInAskCard`, `LanguagePicker`, `GamepadHelpCard`, `CopyButton`, `MessagePage`, `LongRead` | Used as they are. `LongRead` stops drawing `SiteFoot` |
| `PageHead.svelte` | **Extended** (section 6.2) |
| New, in `src/features/pages/` | `frame/PublicFrame`, `home/*`, and four small shapes the reading pages share: `PageTop`, `Idea` (a heading beside its words), `Steps`, `Close` (the last band) |
| Deleted in Unit 8 | `landing/` whole (five components, `wall.ts`, seven pictures), `SiteFoot.svelte`, the `landing` and unused `foot` words, `Landing.stories.svelte`, `tests/journeys/landing.pw.ts` where a new journey replaces it |

New library pieces get a story. No component is copied out of `src/lib/ui`.

## 3. Home's games

### 3.1 The picked game

`src/features/pages/home/picks.ts` is a dated list, newest last:

```ts
export const picks = [
  { from: "2026-12-22", slug: "floor-fifty" },
] as const satisfies readonly Pick[];
```

- The pick is the last row whose day has come, in Ruken's own time zone (`chicagoDayOf`). If its game can't be shown, the row before it is tried, up to five back.
- The heading is `Picked for today` on the day the row starts, and `Our pick` after that. One game left up for a month was not picked today.
- Changing the pick is one line and one PR. No service, no job, no new table.

**"Why we picked it"** is `why` in `src/lib/words/public/en.ts`, one text for each game's short name. The owner writes it. **With no text, the note is left out**, and nothing takes its place. The words in the mockup for Floor Fifty were written by its designer, and signed "A person at Ruken", so they don't ship until the owner says yes (question 1).

### 3.2 Where the game comes from

One new read, `feedOf(root).shown(slugs)`, in `src/features/feed/service.ts`. It answers the `FeedClip` shape the feed already uses, in the order asked for, and **never calls the private ranker**. It keeps the feed's own rules: live, out, has a clip, its maker's account is active, and `canList(…, null)`, so an 18+ game never shows to a stranger. The repository's one query takes a list of names in place of one name; `liveGameBySlug` passes a list of one.

A small second read, `glanceOf(slug)` in the games feature, brings what the feed's answer lacks: what the game plays with, and up to three of the maker's own pictures with their words. **Home says what the pick plays with, beside Play**, in the game page's own words, so nobody on a phone presses Play to find it needs a gamepad. A game with no pictures has no row of stills; Floor Fifty has none today, so the mockup's three don't ship.

### 3.3 When there is one game, none, or no answer

| What happens | What Home shows |
|---|---|
| The pick is live | The clip, the name, one line, the maker, what it plays with, a blue **Play** |
| The pick was taken down or isn't out | The row before it |
| No row can be shown | No game. The blue button is `Watch the feed`, to `/feed`, under the headline |
| No answer in 800 ms, or the database fails | The same as no game, and one log line, `home-games`. The page answers 200 |

800 ms is what today's landing already waits for the ranker alone. The feed uses 400 ms, but it asks again from the browser, and Home does not.

**Play** goes to `/play/<name>`. For a stranger it opens the library's `Sign in first` card with that address as the way back. With no script the link itself works: the server sends a stranger to `/sign-in?next=…`, as today.

### 3.4 Caching

- **The HTML is `private, no-store`**, as today. It holds one person's language and cookie choices.
- **The game read isn't cached either.** It is two small queries in place of today's whole feed page, so Home gets cheaper without one. A game that is taken down leaves Home at once.
- If Home ever needs a cache, keep only the finished answer for a stranger, as plain data, in the Worker's memory for at most 30 seconds. Never keep a promise or anything read from a request: one visitor's request must not be able to wait on, or see, another's.
- Pictures and script are files with a hash in their name, cached for good. Clips and posters come from `/media/`, as today.

## 4. Ruken's own eight games

One list, `src/features/games/ruken-games.ts`:

```ts
type RukenGame = { id: string; name: string; kinds: readonly Kind[]; out?: string };

export const rukenGames = [
  { id: "dust-bunny", name: "Dust Bunny", kinds: ["cute", "cozy"] },
  { id: "night-market", name: "Night Market", kinds: ["puzzle", "cute"] },
  { id: "who-lives-where", name: "Who Lives Where", kinds: ["puzzle", "story"] },
  { id: "rooftop-golf", name: "Rooftop Golf", kinds: ["sports", "short_levels"] },
  { id: "one-more-lap", name: "One More Lap", kinds: ["racing", "short_levels"] },
  { id: "still-water", name: "Still Water", kinds: ["cozy"] },
  { id: "lamplighter", name: "Lamplighter", kinds: ["scary", "hard"] },
  { id: "soup-of-the-day", name: "Soup of the Day", kinds: ["cards", "funny"] },
] as const satisfies readonly RukenGame[];
```

- `Kind` is the codes in `src/features/games/library/kinds.json`. Its names are in `src/lib/words/maker/en.ts`; the server reads them, so Home doesn't load that file.
- Each line about a game is in `src/lib/words/public/en.ts`, keyed by `id`. A missing one fails the type check.
- The two pictures are found by `id`: `home/art/<id>-wide.svg` and `<id>-tall.svg`, moved from the mockup. A test fails if one is missing.
- It is in the games feature, not the pages, because play (section 5) and the makers' pool (Slice 10) need the same answer to "is this one of Ruken's own?".

**One line puts a game out:** add `out: "dust-bunny"`, its short name on Ruken. A game with no `out` has no address, so it can't be linked or played by mistake.

**`out` is a wish and the database decides.** Home asks for every `out` name in the same read as the pick. A name that isn't live is drawn as `Coming soon` again, so taking a game down needs no change here.

**Before the line is added,** all of these are true: the no-sign-in units are merged (section 5); the game is live with `freeToPlay` on and rated 12 or under; the owner has said yes to the Terms and Privacy lines.

**What ships in place of the mockup's "Placeholder art" label:** the heading `Coming soon from Ruken`, the line `We're making eight games of our own. When they're out, they're free forever, with no sign-in.`, and `Coming soon` on each tile. The drawings are not called pictures of the game. When a game is out, its own clip and poster take the drawing's place.

**Home once the first is out** (Unit 13, picture `#home.later`): one of Ruken's games leads, with `Try it now. Nothing to sign up for.` and Play. Then `Always free`, the kind chips and the games that are out. Then `From makers`, with the pick. The rest stay under `Coming soon`.

## 5. Playing Ruken's games with no sign-in: separate work

Units N1 and N2, after the first group and before the first game is out. No page promises it as something you can do today.

| What | Today | What changes |
|---|---|---|
| **Who may play** | `playBasis()` answers nothing for a stranger; `mayPlay()` answers `sign-in` | A stranger gets `free_game` only when the game is `freeToPlay` **and** on the `out` list. Every other game still asks. `freeToPlay` alone is not enough: a maker's free game keeps sign-in |
| **The play page** | `/play/[slug]` sends a stranger to sign in | It opens. Anything that needs an account (like, save, follow, review, report) opens `Sign in first` |
| **Age** | A stranger may see games rated up to 16 | Ruken's own stay at 12 or under. An 18+ game still needs an account and an age check |
| **Records** | The tables allow a play with no person, only for `free_game` | `PlaySession` and `PlayPass` are written with no person. **No migration.** Strangers share one pass for each version of a game, as it opens only public files; each still gets a session token of their own |
| **Misuse** | 30 starts a minute for each address | The same limit. The beat a page sends needs the session's own token. Rows from strangers are counted and their number is watched for a week before the second game goes out |
| **Counts** | Players are counted by account | Strangers aren't counted as players: `count(DISTINCT "userId")` leaves them out. The page never shows a guess |
| **Pay** | Only `member` plays count | Nothing changes. Slice 10's section 3.3, step 4 can read `rukenGames` for "a game Ruken itself publishes" |
| **Saves** | They stay in the browser, at that game's own address | They stay there after signing in on the same browser too, because the address doesn't change. **Moving them to an account can't be done yet**: Ruken has no saves on an account for any game. That is its own project |
| **Tracking** | Nothing until the person says yes | The same |

**Words the owner must say yes to first**, because the legal pages don't change without it:

- Terms, `What Ruken is`: "Makers make the games, not Ruken." stops being true.
- Terms, the same part: "Playing needs a membership. Some games are free for everyone, and they say so." stays true. It could add that Ruken's own need no account.
- Privacy: "Each time you press Play, we keep which game, when, and your account if you're signed in." already covers it.

Until that yes, no game goes on the `out` list.

## 6. Speed, search and link previews

### 6.1 Limits

| What | Limit | How it is held |
|---|---|---|
| Script on Home's first load | 105 KiB compressed, as today. Never raised | `tests/journeys/site/landing-budget.pw.ts` |
| Headline and the poster painted, 4G phone | 2.5 s each | The same journey; both carry `elementtiming` |
| Everything Home loads before a scroll or a press, on a phone, clip not counted | **400 KB**, about today's weight | The same journey on the test pictures, and one reading of the live page in Unit 7 |
| The same on a computer, with the stills | 600 KB | The same |
| Things moving as Home loads | Layout shift of 0.02 or less | The same journey, in Chromium |
| One picture in the repo | 120,000 bytes, as today | `links.test.ts`, now over the new folders |

- **What fits in it.** Script about 105 KB, three fonts 77 KB, the eight wide drawings about 15 KB compressed (measured), one poster up to about 130 KB, page and styles about 30 KB.
- **The clip waits.** The poster is a plain picture in a 16 by 9 box, so nothing moves. After the page has loaded and half the box is on screen, Home fetches `ClipPlayer` and then the smallest file that fills the box. It never does so when the person asked for less motion or less data; they get the poster and a Play-the-clip button. A clip that is moving always has Pause.
- **Stills** are fetched as they come near, and a phone held upright doesn't fetch them.
- The feed pictures on For makers and in the Press kit are 276 KB and 128 KB in the mockup. They are saved smaller to fit 120,000 bytes, and fetched as they come near. **No picture on a public page shows `Ready in`**, so the Press kit leaves out the two pictures of a game page until Unit R.

### 6.2 Search and previews

- **Titles.** Home keeps `Ruken - The Everyday Console`. Every other page is its own name and Ruken: `How we choose - Ruken`. Each has one plain sentence as its description, from the words files.
- **`PageHead`** gains the preview card tags (`twitter:card`, title, description, picture) and stops sending `/about` to `/`. The picture is the page's own where it has one, else the Ruken icon. SVG drawings are never used as previews, as most apps can't show them.
- **Facts for search engines** are one `application/ld+json` block, made by `jsonLd()`: Home says what Ruken is (`Organization`, `WebSite`); a post says its headline and day (`NewsArticle`). Names come from makers, so `jsonLd()` escapes `<`, `>`, `&` and the two line separators, with a test that a game called `</script>` stays text. No stars, scores or player numbers.
- **Game pages (Unit 10).** `/g/<name>` gets its own title, line, poster and a `VideoGame` block, only for a game a stranger may see. The sitemap gains those games; if the database doesn't answer, it lists the fixed pages.
- **Sitemap.** The new pages join in Unit 7, not before. `/about` joins as its own page.
- **`robots.txt`** gains `Allow: /media/` in Unit 7. The longer rule wins over `/me`, so previews and search can load posters.
- **Languages** as today: words files, English only until after launch, the person's choice kept. No language addresses.

## 7. Is it true today?

"Keep" means the words may ship. "Later" names what must be live first.

### Every page

| Claim | Where it stands | Verdict |
|---|---|---|
| A person plays every game before it goes out | Owner, 2026-12-22. It is a rule, not something the code enforces | Keep |
| Our AI looks first, and turns down the obvious noes | Both AI ports are off on `ruken.io` (`root.ts:201`) | **Later,** by the switch in 7.1. Until then: `A person looks at every game sent in.` |
| … "or is a copy" | Slice 8 spec, 6.3.1: the AI never decides whether a game is a copy; a person does | **Drop** |
| No ads, not before a game, not during one | Owner, 2026-12-11 21:11; the agreement's checks | Keep |
| Nothing to download; phone, tablet or computer | Ruken works on all three. One game may not: touch is the maker's choice (owner, 2026-12-11 19:07) | Keep, and Home says what the pick plays with |
| Every game works with a gamepad | Owner, 2026-12-11 19:07: Gamepad is always on | Keep |
| We try each game on a phone and with a gamepad | Nothing asks staff to | **Drop** (the mockup did too) |
| Free in the public beta, $9.99 a month from launch | Owner, 2026-12-11 20:44 | Keep |
| You won't be charged unless you add a payment method | Today's Terms | Keep |
| "Keep your saves on every device" | Saves stay in one browser | **Drop.** The card says `Save games for later and follow the makers you like.` |
| Ruken's own games are free forever, with no sign-in | Owner, 2026-12-22. None is out, and play still asks for sign-in | Keep only with "when they're out" |
| Nobody can pay to move a game up the feed | Help, `How the feed works` | Keep |
| The big stores get thousands of games a month, and most get almost no players | On today's landing. Nothing in the repo backs it | **Drop** from the new pages |

### Home and How we choose

| Claim | Where it stands | Verdict |
|---|---|---|
| Picked for today | True on the day a row starts | Keep for that day, then `Our pick` |
| Why we picked it, by "A person at Ruken" | Written by the mockup's designer | **Later:** the owner's own words |
| When one gets in, we say why; the person who played it writes the note | Nobody is asked for one when a game is accepted | **Drop** the section |
| The person sending it adds clips and says what's in it | The maker's rooms | Keep |
| Players keep the old version while a change is checked | Today's agreement and code | Keep |
| It starts, it keeps going, it's the game on its page, its name and pictures are its own, the age is right, no pornography, gambling or ads | Each is a send-back reason or an owner rule | Keep |
| It's fun; we wanted another go | Owner, "100% yes" | Keep |
| The notes makers get, word for word | `send-back-reasons.json` | Keep, **read from that file**. `Your game` stands in for the name |
| The longer "It isn't fun enough" note in the mockup | The real one is "{name} works, but it isn't good enough for Ruken yet. Change this first:" | **Drop** the mockup's, show the real one with a marked example after it |
| Ask us to look again, once; a person does that look | No route or screen for it. Slice 8, Unit F | **Later:** in F or right after it. Until then: `Fix it, then send it again.` |

### For makers and How makers are paid

| Claim | Where it stands | Verdict |
|---|---|---|
| Use any tools; we judge the game, not how it was made | Today's landing | Keep |
| Not exclusive; take it off any time | Owner, 2026-12-12; the agreement | Keep |
| New games go near the top; good games rise because people play them | Help, and the public ranker | Keep |
| Join with your phone number | Terms: numbers in the United States and Canada only | Reword: `With a US or Canadian phone number.` |
| "Studio says when you'll hear" | Studio shows the next decision day | Reword: `Studio shows the next decision day.` |
| 70% of every extra, after tax and payment fees | Owner; the agreement | Keep, with `Extras aren't open yet.` until Slice 9 is live |
| Half of every membership goes to makers, by how long people play | Owner, 2026-12-11 and 2026-12-22 19:26; the agreement | Keep, with `Nobody pays yet: Ruken is free in the public beta.` |
| Fees come off a membership first too | On today's landing. Slice 10 has this as an open choice for the owner (its decision 2) | Keep as today; it follows that choice |
| $4.99 gives you $3.19, and $9.99 gives makers $4.70 | Those use a made-up payment fee (Slice 10, 2.2). No real rate is agreed | **Drop.** Round examples: of $10 left after tax and fees, $7 is yours; of $10 from memberships, $5 goes to makers |
| The 10-hour example | The rule is right; the amounts came from $4.70 | Keep with $5: $3, $1.50 and 50 cents |
| Statements on the 10th, paid on the 15th, from $25 | Owner, 2026-12-12 02:59 | Keep, "from launch" |
| Ruken's own games take nothing from the pool | Owner, 2026-12-22 | Keep |
| What counts as play; a member who plays nothing | Slice 10 isn't built, and the second is still a question for the owner there | **Later:** Slice 10 |
| Bring a fan | Slice 10, Unit G: the owner's line of 2026-12-12, on For makers | Ready, and shown from the day `FANS_SINCE` names |
| Players can't get refunds on extras | The agreement | Keep |

### About, News and Press kit

| Claim | Where it stands | Verdict |
|---|---|---|
| Makers get paid when people play | Nobody pays yet | Reword: `From launch, they get paid when people play.` |
| Ruken is making eight games of its own | Owner, 2026-12-22 | Keep |
| We don't sell your data; our numbers come from real people | Help and the cookie notice | Keep, in Help's words |
| Most of the code is on GitHub; the feed's picking and the anti-cheat stay private | Owner, 2026-12-11 21:11 | Keep |
| Open since December 20, 2026 | `cutover.md`: 01:58 UTC on December 21, which was the evening of the 20th in the US | Keep |
| News, December 21: your own page, and friends | PRs #194 to #212 merged on December 20 and 21 | Keep. Unit 6 checks each sentence against `src/lib/words/profiles/en.ts` |
| News, December 20: Ruken is open; send your game in from Studio | `cutover.md`, today's landing | Keep |
| First game: Floor Fifty | Live | Keep, with no maker's name, so a new name can't make it wrong |
| Pictures of a game's page | They show `Ready in 71 sec`, a guess | **Later:** Unit R. The two feed pictures stay |
| Colours and their codes | `src/lib/ui/tokens.css` | Keep, **read from that file** |

### How we decide

See section 9.2. Most of its page describes things that aren't live, so it waits for Slice 8.

### 7.1 The switch for AI

`src/features/pages/check.ts` holds one line, `export const aiLooksFirst = false;`. Every place that says who checks a game asks it which of two sentences to show: How we choose, For makers, About, the Press kit, Home, How we decide, and step 4 of the maker guide in Help ("A person checks every game", true today).

| | Off, today | On, later |
|---|---|---|
| Who looks | A person looks at every game sent in. Nothing gets in without a person playing it. | Our AI looks first and turns down only the obvious noes, such as a game that doesn't start or has ads. A person plays everything else. |

"A person plays every game before it goes out" is true both ways and isn't switched. The PR that turns on `ai_send_back` changes the one line. A test fails if the production AI port is no longer `off` while the line still says `false`. Stories show both. The "on" sentences ship only after the owner's yes (question 4).

Look again and Extras need no switch: the PR that brings each one edits its one sentence, on How we choose and How makers are paid.

## 8. Words, keys, gamepad, layouts and tests

- **Words** go in three new folders, so units don't touch the same file and no page loads another's words: `src/lib/words/public/` (frame and Home), `makerpages/` (Units 2 and 3) and `company/` (Unit 6). Each has `en.ts` and a picker, as the others do. Nothing is added to `src/lib/words/en.ts`, which the feed loads. Plain words, checked by reading each page aloud.
- **One blue button** on the first screen of every page, at every size.
- **Order for a keyboard:** `Skip to the page`, the menu, the page, the foot. `aria-current="page"` marks where you are. Each page has one `h1`. The root frame already draws `<main>`, so `PublicFrame` does not.
- **The menu on a phone** takes the focus when it opens, gives it back when it closes, and the page behind it is `inert`. Escape and the gamepad's Back close it.
- **Gamepad:** each page's main button carries `data-pad-first`. The back triggers move along the menu. No button letters.
- **A focused link never hides under a bar.** WebKit on Linux doesn't always honour scroll margins by itself (found in Slice 8). So the frame sets `scroll-margin-block` **and** scrolls a `:focus-visible` control into view when it takes the focus, as `src/features/staff/KeepClear.svelte` does. The shared part goes to `src/lib/ui/clear-focus.ts`; staff moves onto it in Unit 8, once K2 and K3 have merged. A press by hand moves nothing.
- **Four layouts, two browsers:** 820 by 1180, 360 by 640, 844 by 390 and 1440 by 900, in Chromium and WebKit. Nothing spills sideways; text at twice its size still reads.
- **Less motion:** no clip starts by itself, and the menu doesn't slide.

**Every unit adds** a story for each new piece and state, unit tests for its rules, a journey for each thing a person does, and that journey's line in `docs/superpowers/features.md`. PRs run only fast checks, so each unit's journeys run on the Mac in both browsers first. The Linux WebKit run happens on the push to `main`; the builder watches it before starting the next unit.

## 9. What doesn't change

### 9.1 Legal and safety

- The words of Terms, Privacy, Cookies and the maker agreement, and `PRIVACY_CHANGED`, `COOKIES_CHANGED`, `TERMS_CHANGED`, `OWNER_READ` and `LAWYER_READ`, stay exactly as they are. Unit 5 only moves the legal pages. Its test compares each page's text before and after.
- The cookie notice gets smaller (Unit 9) with the same words, the same two switches and the same choices.
- **No new package, scheduled job, binding, workflow, secret, service or cost. No migration.** A unit that finds it needs one stops and asks.
- No write to live data. Setting `freeToPlay` on a real game is one, and needs the owner's yes when it comes.

### 9.2 New sentences for the owner's yes

`/decide` isn't live. Its words were approved on 2026-12-12, before the rule about AI, and say "Our AI plays every game sent to us", which is wrong. Unit 11 waits for Slice 8's Units F and M and this yes.

| Part | New sentence |
|---|---|
| The short version | A person plays every game before it goes out. |
| Who decides, while the AI is off | The "off" sentence of 7.1. |
| Who decides, once it is on | The "on" sentence of 7.1, then: Nothing gets in without a person playing it. |
| Help, the maker guide, step 4, once it is on | The heading becomes `4. Wait to hear`, and the "on" sentence takes the place of "A person checks every game." |
| Who decides, in place of the AI looking at pictures and links | We check links before anyone sees them. New pictures show at once, and anyone can report one. |

Left out until they are true: "Our AI makes quick calls" and what it does with fan clips (Slice 10a) and reports; "Each quarter, after it ends, we show our numbers here"; and `Our numbers`. The rest stays as approved.

## 10. Units

Each is one PR, under about 1,000 changed lines, and safe on the live site alone. Each gets an independent code review, and a design review at real sizes for screens.

| Unit | Files | Tests | Done when | PR title |
|---|---|---|---|---|
| **1. The frame**, about 850 | `src/features/pages/frame/`; the group's layout, with no page in it yet; `check.ts`; `RoomList`, `TopRow`, `GameTile`, `icons.ts`, `clear-focus.ts`; `Frame.svelte`, `connection.ts`, `consent-routes.ts`; `handle.ts`; `src/lib/words/public/` | Stories of the frame signed out and in, menu open and shut, More open, with a gamepad; `consent-routes.test.ts` with a group; `handle.test.ts`; `links.test.ts` learns `(public)`; `architecture.test.ts` gains the word folders; the AI line matches `root.ts`; staff stories unchanged | The frame matches the mockup in stories at all four sizes. **No page uses it** | `feat(pages): add the frame for Ruken's public pages` |
| **2. How we choose and For makers**, about 850 | `(public)/how-we-choose`, `(public)/for-makers`; `PageTop`, `Idea`, `Steps`, `Close`; `words/makerpages/`; two feed pictures | Unit: each note equals `send-back-reasons.json`; journeys: read how a game gets in; go from For makers to the guide; Tab through both with nothing under a bar | Both open signed out and in. Nothing on the site links to them yet, and they aren't in the sitemap | `feat(pages): say how a game gets in, and give makers their own page` |
| **3. How makers are paid**, about 400 | `(public)/how-makers-are-paid`, `MoneySplit` | The amounts add up; a journey to the maker agreement | No amount rests on a payment fee | `feat(pages): show how makers are paid` |
| **4. Home, not yet on `/`**, about 950, the drawings apart | `home/` with `picks.ts`; `ruken-games.ts` and its art; `shown()` and `glanceOf()`; stories | Unit: which pick on which day, a gone game, none, too slow, a failed read; `.pg.ts`: `shown()` leaves out 18+, not out, taken down and a paused maker, and never calls the ranker; stories of each state in 3.3; both pictures exist for all eight | Home matches the mockup in stories. `/` is unchanged | `feat(pages): build the new Home in stories` |
| **5. Help, legal and not found move in**, about 600, mostly moves | `git mv` of `help`, `terms`, `privacy`, `cookies`, `legal/maker-agreement` into `(public)`; `[...missing]`; `LongRead`; step 4 of the maker guide reads the switch of 7.1; `Legal.stories.svelte`; `v1-addresses.test.ts` | Today's `help`, `legal`, `not-found` and `consent-notice` journeys pass with only their frame steps changed; the text of each page is the same; the feed's script no bigger | Every address answers as before | `feat(pages): move Help and the legal pages into the new frame` |
| **6. About, News and Press kit**, about 850 | `(public)/about` in place of the old one; `news`, `news/[post=post]`, `press`; `src/params/post.ts`; `words/company/`; logos and screens | Journeys: About signed in leads back to the feed; open a post; copy the paragraph and download a logo; the colours equal `tokens.css` | `/about` is its own page and names itself in search | `feat(pages): add About, News and a Press kit` |
| **7. The switch**, about 250 | `/` moves to `(public)/+page` and draws Home; the menu gains its last lines; `sitemap.xml`, `robots.txt`; `smoke.ts` | `landing.pw.ts` becomes `home.pw.ts`: a stranger reads Home and presses Play; signed in goes to the feed; Home stands with no game and with the database down; the blue button is on the first screen; every link goes somewhere. The budget journey with the limits of 6.1. `address.pw.ts` | The live page is read once at 360 by 640 and its weight written in the PR. Undo is one revert | `feat(pages): make the new Home ruken.io's front page` |
| **8. Take the old landing away**, about 150 added, 900 removed | Everything in "Deleted" (2.3); staff onto `clear-focus.ts`; `map/site.md` drawn again | `links.test.ts` keeps its adult-games check without `wall.ts`; the feature map | Nothing imports `landing/` | `refactor(pages): remove the old landing page` |

Units 2, 4 and 5 need only Unit 1 and can be built at the same time. Units 3 and 6 also need the shapes from Unit 2. Unit 7 needs 2 to 6. **Until it merges, the front page is today's.** Units 5 and 6 change pages people can already reach, and each is whole on its own: the menu lists only pages that exist, and Home still opens the old landing.

After the first group:

| Unit | What | Waits for | PR title |
|---|---|---|---|
| **9. A smaller cookie notice**, about 200 | `CookiesNotice.svelte` and `ConsentDialog.svelte`, layout only. On a computer it sits in a corner, at most 420 px wide. On a phone it takes at most 60% of the screen. **The line under each switch stays in view**, though the mockup hides it on phones: people should see what they are saying yes to. It still asks before anything is measured | Unit 1 | `feat(pages): make the cookie notice smaller` |
| **10. Game links that say what the game is**, about 350 | Section 6.2, game pages and the sitemap | Unit 7 | `feat(games): give each game's link its own title and picture` |
| **R. A truer `Ready in`**, about 150 | `GameTop.svelte`: with a speed measured on this connection (`clipRate`, else what the browser reports), `About 40 sec`; with none, the size, `88 MB`. It still counts every file, so it can only be too long. Then the Press kit gets its two pictures of a game page, taken again | Nothing | `fix(games): stop guessing how long a game takes to be ready` |
| **11. How we decide**, about 250 | Section 9.2 | Slice 8 F and M, the owner's yes | `feat(pages): say how Ruken decides` |
| **N1. Play Ruken's games with no account**, about 800 | Section 5: `may-play.ts`, `sessions.ts`, `passes.ts`, `repository.ts`, `/play/[slug]` | Unit 4 | `feat(play): let anyone play Ruken's own games` |
| **N2. What a stranger sees while playing**, about 500 | Play card, `Sign in first` on each action, what shows after a game | N1 | `feat(play): show a stranger what an account adds` |
| **12. Kinds**, about 450 | `/games/[kind=kind]` and the chips on Home. A kind has a page only while a game of that kind is out; else 404 | The first own game | `feat(pages): list games by kind` |
| **13. A Ruken game leads Home**, about 350 | Section 4, last part | N1, N2, the first own game, the Terms yes | `feat(pages): lead Home with one of Ruken's own games` |

### 10.1 Clashes with work in flight

| Branch or slice | Same files | What to do |
|---|---|---|
| Slice 8 F1 (`slice8-f1-standing`) | `words/site/en.ts`, `links.test.ts`, `Pages.stories.svelte`, `Card.svelte` | This track never edits `words/site/en.ts` before Unit 8. Unit 1 starts after F1 merges, or takes a six-line merge in `links.test.ts` |
| Slice 8 H3, H4 | `RoomList.svelte`, `architecture.test.ts` | **Unit 1 starts after H4 merges.** If it can't wait, H4's lines win |
| Slice 8 E1 to E3 | One line of `feed/repository.ts`; stories | Unit 4 rebases on E1 |
| Slice 8 K2, K3 | `Card.svelte`, staff focus | Unit 8 waits for both |
| `t3/ai-first-look` | `send-back-reasons.json`, `owner-rules.md` | Unit 2 waits for it |
| Everyone | `docs/superpowers/features.md` | A new section, `Public pages`, at the end. Merge, don't rewrite |
| Slice 9 | Nothing now | When extras open, its PR takes out `Extras aren't open yet.` |
| Slice 10 G | Its plan edits the old landing's words for Bring a fan | It edits `words/makerpages/` and How makers are paid in their place |

No unit here touches the database schema, `cloudflare/` or the feed's screens. Unit 8 is the only one that touches staff code, and only `KeepClear.svelte`.

### 10.2 Checks for the whole track

- `bun run lint`, the type check, unit tests and `.pg.ts` for each unit, then its journeys in both browsers on the Mac.
- After Units 5, 6 and 7 deploy: `scripts/smoke.ts` against `ruken.io`, then read each changed page once on a phone and a computer.
- After Unit 7: Home's weight and paint times read from the live page. If either is over its limit, revert first and fix after.

## 11. Questions for the owner

Work goes on with the default until there is an answer.

| # | Question | Default |
|---|---|---|
| 1 | What is your own "Why we picked it" for Floor Fifty? The mockup's: "Bounce up 20 floors before the others do. It makes sense in seconds, and losing makes you want another go." | The note is left out |
| 2 | Are the eight names final? Nobody has checked whether other games use them | Unit 4's builder searches for each and lists any clash. The names show as they are unless one clashes with a known game; that one waits for you |
| 3 | May How makers are paid use round $10 examples, not the $4.99 and $9.99 in the mockup? The payment company's real fee isn't agreed | Round examples |
| 4 | Do you say yes to the sentences in 9.2, and the "on" sentence in 7.1? | `/decide` stays off the site, and the pages keep today's sentence |
| 5 | Before Ruken's first game is out: may Terms stop saying "Makers make the games, not Ruken", and say Ruken's own need no account? | No game goes out until you say yes |
| 6 | Terms says "Your saves stay with your account". Today they stay in one browser. Change the sentence, or build saves on the account? | The new pages don't say it. Terms stays as it is until you choose. We suggest building it before launch |
| 7 | Which Ruken game leads Home first? | Dust Bunny, or whichever is out first |
| 8 | Floor Fifty's page says it plays with a gamepad and nothing else. Does it take keys or touch too? If so, tick them in Studio | Home says what its page says |

Choices made here that differ from the mockup, yours to change: `Our pick` after the first day (3.1); no "The big stores…" lines, no section on why each game got in and no AI lines yet (7); each switch's own line kept on the phone's cookie notice (Unit 9).
