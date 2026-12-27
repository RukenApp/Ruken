# Slice 4b, piece C: try it first, and the guides

The owner asked for the drawn Studio pages that earlier specs put off to Slice 4b (2026-12-27). Pictures: `studio.html#preview`, `#q-files`, and `game.html#soon.trylink`.

## Why

A maker wants to play their game on a real phone, and let playtesters try the next version, before a person at Ruken checks it. And someone who made a game in an engine needs to know which buttons to press to get a folder Ruken can run.

## The try link

- `/make/<game>/try` is **Try it first**: the link, Copy, Play it here, and a QR code on bigger screens. The link is made the first time the page opens and works for 7 days. After that the page says it stopped working and offers a new one.
- `/try/<token>` opens it. What someone sees:

| Who | What opens |
|---|---|
| Signed out | Sign in, then the link again |
| The maker | Their own test, `/make/<game>/play` |
| A playtester of a game that isn't out | The newest files, with the bar |
| Anyone else, for a game that isn't out | Its Not out yet page, with "Only playtesters can play it now" |
| Anyone else, for a game that is out | Its page |
| Anyone else, for a game with no page yet | Not found, which names nothing |
| Anyone, with an old or unknown link | "This link stopped working", which names nothing |

- The token only finds the game. The account decides who plays, so a link that is passed on opens nothing new.
- The bar says "This is a try. What you earn or buy here isn't kept." It has a row of its own under the game, so it never covers it. The maker's own test has it too.
- A playtester's try counts as a playtest, sends no achievements, stats or events, and has no store.
- The terminal has it too: `ruken try <game>`.

### Rules kept from before

- A playtest ends when the game comes out, and only a game that passed its first check has playtesters. So before the first check, and once the game is out, the page says that only the maker can open the link. It never promises more people than can.
- The newest files may come with new answers about what is in the game. The age rule for a try is the stricter of the old and the new, and someone too young for the new files gets the game's page.
- Files that were sent back open for the maker only. A playtester's try opens the ones that last passed.

### Not here

The team (after piece A, through `gameForMaker`), and trying an older version (piece B).

## The guides

Six answers in Help, under Making games: Custom web, Godot, Unity, GameMaker, Bevy and Unreal. Each is a few numbered steps, then what to do if it doesn't start. `Short guide` under Made with opens the one for that engine in a new tab, so no answer is lost. "Something else" has `Ask us`.

What each engine needs was read in its makers' own pages in December 2026. **Unreal 5 can't run on Ruken today.** Its web build needs two headers that Ruken doesn't send (cross-origin isolation), and its biggest file is about 140 MB where Ruken takes 50 MB. The drawn hint told makers to send it, so the hint and its guide now say it can't start yet.

## Approaches

1. A token in a table, checked with the account. Picked: links can end, and nothing secret is in them.
2. A signed address with no table. The link couldn't be shown again or replaced.
3. Letting the link itself make playtesters. That is what the invite link does, and this one was asked to open only for those already in.
