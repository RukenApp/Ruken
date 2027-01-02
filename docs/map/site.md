# The public site (landing, help, the legal pages, the apps)

Part of the [component and architecture map](README.md). Mockup: `site.html`. It holds everything a person can read without an account, and the few screens that belong to the phone and computer apps. "How we decide" moved here from the staff gallery on 2026-12-12 (PRs 70 and 71). Slice: `pages` (roadmap slices 6 and 11). Proposed addresses: `/` is the landing page for a visitor and the feed for someone signed in (owner card, 2026-12-11 20:55 UTC); `/help`, `/help/<article>`, `/terms`, `/privacy`, `/cookies`, `/decide`, `/texts`, `/apps`.

## Components

Shared: AppShell (a lighter top row: Back, Language, Sign in), LanguageButton, Card, Button, Chips, SearchField, Switch, Skeleton, Spinner, FailedState, EmptyState, MessagePage, ChatThread and MessageBox (from the inbox), BuyCard words, GamepadHelpCard, GamepadKeyboard, HintRow, FocusRing.

Only here:

| Component | What it is | Drawn as |
|---|---|---|
| **LandingHero** | "Quick, fun games. Play anywhere." with one button, Start playing | `#home` |
| **LandingCard** | a big card for one audience: players ("You don't have to be a gamer."), makers ("Made with AI? Welcome. Slop? Not here.") | `.lcard` (`#members`, `#makers`) |
| **LandingBand** | a full-width band: the price, how Ruken works, makers' pay in the open, built in the open | `.lband` (`#price`, `#feedhow`, `#pay`) |
| **SiteFooter** | Get the apps and every link: Help, Our texts, Add your game, How makers are paid, Maker agreement, Terms, Privacy, Cookies, How we decide, Language | `#getapps` |
| **LongRead** | a legal or policy page: "The short version" on top, then parts, with chips that jump to each part | `#terms`, `#privacy`, `#cookiep`, `#decide` (`.go-...`) |
| **HelpHome** | search, four topics, "People often ask", "Still stuck?" | `#help` |
| **HelpAnswer** | one answer, a button that opens the right screen ("Open Membership"), "Did this help?" Yes and No, more about this | `#ans` |
| **HelpTopic** | the answers in one topic | `#htopic` (`.tsign`, `.tplay`, `.tbuy`, `.tmake`) |
| **AskRuken** | a chat that an AI answers first, with "Talk to a person" | `#chat` |
| **AppPicker** | the right download for this device first, then "Other ways to get Ruken" | `#apps` (`.iphone`, `.android`, `.pick`, `.dl`, `.dlfail`) |
| **StoreListing** | what Ruken's page in a phone app store says | `#listing` |
| **TextSamples** | every kind of text Ruken sends, drawn as phone messages, with how to stop them | `#texts` (`.notes`, `.thelp`) |
| **AlertsAsk** | in the apps: "Turn on alerts?" before the phone's own question, and what to do if it was refused | `#push` (`.os`) |
| **OpenInApp** | on the web on a phone that has the app: a small bar, Open or Close | `#openapp` |
| **AppOffline** | the app with no connection | `#offapp` |
| **NewVersion** | in the computer app: a new version is ready, over the feed | `#newver` (`.getting`, `.updfail`, `.byhand`, `.updated`) |
| **VersionTooOld** | in the computer app: it must update before it goes on | `#oldver` (`.getting`, `.updfail`, `.byhand`) |
| **StoreBuy** | buying in a phone app: Ruken's card, then the store's own sheet | `#storebuy` |

## State machines

### Help

```mermaid
stateDiagram-v2
  [*] --> home: #help
  home --> searching: typing in the box
  searching --> results
  searching --> nothingFound: "Nothing found for that"
  home --> topic: a topic (#htopic)
  topic --> answer
  results --> answer: #ans
  answer --> thanked: Did this help? Yes (.helpyes)
  answer --> stillStuck: No (.helpno)
  stillStuck --> askRuken: Ask Ruken (the inbox thread with Ruken)
  stillStuck --> textHelp: Text HELP (#texts.thelp)
  answer --> notFound: "We couldn't find that answer", Go to Help
```

Ask Ruken needs an account ("Sign in to ask Ruken"). Signed in, it is the inbox's thread with Ruken (`inbox.html#ruken.gen.first`); see `inbox.md`. The AI answers first and can pass to a person; a person at Ruken is asked after two days with no answer (owner, 2026-12-06).

### Long reads

Loader only. The Cookies page also holds the two switches (Form + Command, `#cookiep.saved`), the same two as Settings.

### Getting the apps

```mermaid
stateDiagram-v2
  [*] --> thisDevice: #apps (a Mac, Windows, Linux, iPhone or iPad, Android)
  thisDevice --> downloading: Download (.dl)
  downloading --> thisDevice: didn't work (.dlfail), Try again
  thisDevice --> pick: Pick another (.pick)
  pick --> downloading
  thisDevice --> store: App Store or Google Play (#listing)
```

### In the apps only

- Alerts: Ruken's own ask first (Turn on, Not now), then the phone's ask (Allow, Don't allow), then "Turn alerts on in settings" if it was refused. The result shows in the inbox (`inbox.html#pings`, `.alertsoff`).
- Buying: Payment machine with the store in the middle: Ruken's card, waiting for the store, the store's sheet, paying, cancelled (`.appno`), "Moss Pass is yours". Prices are the store's own.
- No connection: Try again (trying), Open Wi-Fi settings.
- A new version (computer app): it comes up when Ruken opens or back on the feed, never over a game. Update now, then a bar, then Ruken closes and opens again and says it is up to date. Not now closes it. A download that stops offers Try again. An app that can't update itself opens Get the apps in the browser.
- Too old (computer app): the same, over the whole window, with nothing to close.

## Page flow

- In: "About Ruken", Help, Terms and Privacy in Settings; the footer; a link in a text; "How we decide" from an inbox note about a decision; the cookie note's "Read the whole Cookies page"; a search engine.
- Out: Start playing (the feed); Join Ruken (`join.html#join.signedout`); Add your game (`studio.html#home.signedout`); the maker agreement (`studio.html#agree`); Make your page (sign up); the code on GitHub; Ruken on X, Substack and LinkedIn; Open Membership and Open Texts we send (Settings on the profile); Open your inbox.

Slice 10a adds no public page. With the production gates shut, Help, the sitemap and the legal dates stay as they were. A shared `/c/<post>` belongs to [the feed](feed.md) and stays out of search results.

## What it needs from the server

`site`: nothing for the landing page beyond the signed-in state and the language. `help`: topics, answers, search, "did this help", and the hand-off to the Ruken thread. `legal`: the four long reads, each with a version and a date, in every language. `account`: the cookie switches. `apps`: the newest download per device, the store links, register a phone for alerts, a phone store's receipt to check a buy.

## Not drawn or not settled

- The site gallery on R2 lists about 50 states and is behind the mockup file; this file was mapped from `site.html` itself.
- The landing page's price band shows one price; the price itself is set on the Join page (`join.md`).
- The words of Terms, Privacy and Cookies are drafts until a lawyer has read them; that is outside this map.
