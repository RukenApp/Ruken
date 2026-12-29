# Slice 4b, piece G: History, undo and keys with a role

Every change to a maker's games is written down with what was there before, and an Owner can undo most of them. An AI helper, a script or GitHub can work for one maker with one role, and what it did stands under its own name. The owner asked for the drawn pages Slice 4 put off on 2026-12-27, and on 2026-12-05 for Undo on each line of History.

Pictures of record: `docs/mockups/player/studio.html` (`#studiohome`, `#history`, `#agent`). Order of authority: the newest dated line in `owner-rules.md`, then the mockup, then this page. "What we tell you about" (`#notify`) is a piece of its own.

## What someone sees

- **The studio's own page** (`/make/studio`), from Your games: Team, AI helpers and keys, History. Someone with only their own games has it too, without a team.
- **History** (`/make/studio/history`): each change, the newest first, with who made it or whose helper did, who said yes, and whether Ruken checked it. See it shows what was there before and after. An Owner has Undo, and reads first what it does: it shows to players at once, players never got it, or it waits for a check.
- **AI helpers and keys** (`/make/studio/keys`): how to set a helper up, their own keys for this maker, making and removing one, and sending new versions from GitHub.
- **Letting a computer in** (`/me/link`): "Everything you can do", as today, or a role for the studio they work in, or for their own games.
- **In the terminal**: `keys`, `keys make --role`, `keys remove`, `history`, `history undo`.

## Rules

1. A line that players don't have yet is written again while the same person goes on with it. Once it is out, was sent for a check, or someone else changed the same part, the next change is a new line. A change that is taken back or thrown away before players had it says so. One that somebody wrote over before a check says neither that players have it nor that it was checked. New files that nobody sent are a line too.
2. Only an Owner undoes, and only the newest change of a part. An undo is a line of its own and can't be undone.
3. An undo shows at once only when players had those very words before and a person at Ruken had let them in. An age rating always waits for a check. Anything else waits on the game, and goes nowhere until an Owner sends it. Colours need no check, as when they are changed.
4. An undo touches one part. What else waits in the game goes on waiting. When it brings back words that wait, they are whose they were, so an Owner still has to look at them on the page for that before they go for a check. A check that has nothing left to look at is called off.
5. Files, websites, a release day, clips, pictures and a banner have no Undo here. Files go back on the game's Versions, and a file that was replaced can be gone.
6. A key does no more than its role, and no more than its person may do there now. It works for one maker only. Nobody but its person sees it. It is shown once, and Ruken keeps only its hash. It stops when it is removed, when its person leaves that team, changes their password or deletes their account, and after 90 days unused.
7. A key that can edit never sends anything for a check, in a studio or in someone's own games: its person does. A key can't make or remove keys, and the terminal makes none that does all an Owner may.
8. From GitHub, only a live game's newer files are sent, once each, within about an hour. Nothing goes while anything else in that game waits, because a send would take it along unread. It is turned off when whoever turned it on is no Owner any more or deletes their account, and it rests while they or the studio are on hold. Files that Ruken can't use are tried once. When something else stopped them, they are tried again. Nothing is copied while the maker still has to say yes to the newest agreement, and the page of the keys says so. What was on GitHub before that day waits for a person.

## How it is kept

- `GameChange` is a line, with `before` and `after` as the game's own answers. It is written in the transaction that makes the change (`own` in `games/service.ts`, `edit` for news and media, `changingExtras`, `changingAchievements`). `games/history.ts` says what differs and what an undo saves, without a database. `isUndo` marks an undo, also after the line it undid is gone. A line goes after a year, and with its game. When someone leaves, their name and their key's come off.
- `HelperKey` is a key. A `Hand` carries its name, and `own` when it works in its person's own games. `maker()` in `api/v1/api.server.ts` keeps it to its maker and role, and `keyMay` in `studios/acting.ts` names what it may do away from games.
- `ComputerSignIn` has four new columns for a Yes with a role. `answer` says `role` then, so the Worker before this one gives no key for it, instead of one that may do everything.
- `GitHubSend` says who turned sending on, and `GitHubSeen` the newest commit that was looked at, only while it is on. `/jobs/github` runs every hour.

## Privacy

The owner approved these lines on 2026-12-28, and `HISTORY_SINCE` opens it in production from that day. What was changed before it went live has no lines.

> When you or your team change a game, we keep what changed, when, and who did it. If it was done with a key made for a helper or a script, we keep the key's name too. If we sent new files from GitHub for them, we keep that. For words, answers, prices, colors and where the files came from, we also keep what was there before. We keep who sent it for a check, when players got it, if we checked it, and if it was undone, when and by whom. Each change stays for up to a year. In a studio, its Owners and the people who can edit can see the changes and who made them. When you leave a team, your name and your keys' names come off the changes there.

> If you make a key for an AI helper or a script, we keep its name, a scrambled copy of the key, which games it is for, what it can do, and when it was made and last used. We delete that when you remove the key, change your password, leave that team or delete your account. The key's name stays on the changes it made for up to a year, or until you leave that team. If you ask us to send new versions from GitHub, we keep who turned that on and when, the newest version we saw, and when we looked. We delete that when it's turned off.

## Our readings, the owner's to overturn

- History keeps a year.
- What is changed in a game's languages (piece E) and in the versions players pick (piece H) isn't in History yet, and its page says so. Those pieces were built beside this one.
- A game that moves to a studio takes its history along, so the studio's Owners and the people who can edit read who changed it before. The keys for its maker's own games stop opening it, and the studio's keys open it. Where the studio sends new files from GitHub by itself, files from before the move wait for someone to send them.
- Someone who can edit reads History. Someone who only sees numbers doesn't.
- "Everything you can do" stays the first choice when a computer is let in, because that is what the terminal's own guide promises.
- A person has at most 20 keys.
- The pages are under `/make/studio`, so only one word is taken from games' addresses.

## Checks

`docs/superpowers/features.md`, "History, undo and keys", names the journeys and the database tests.
