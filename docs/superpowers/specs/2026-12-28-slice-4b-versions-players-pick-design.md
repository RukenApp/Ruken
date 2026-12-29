# Slice 4b, piece H: Versions players pick from

A maker can offer more than one version of a game: the one for everyone, and any other, like an uncensored one or the first ten levels. Each has its own name, files and age answers, and a person at Ruken looks at it before players get it. The owner asked for the drawn pages Slice 4 put off on 2026-12-27.

Picture of record: `docs/mockups/player/studio.html` (`#q-files.edition`, `#versions.editions`, `#live.editions`) and `game.html` (`#ruken.editions`). Order of authority: the newest dated line in `owner-rules.md`, then the mockup, then this page.

The code says "edition", because "version" there is already what a maker sent on a day (`GameVersion`). People read "version" everywhere. The terminal has `versions` for those that were sent, so these are `picks`.

## What someone sees

- **A player.** With more than one version open to them, Play asks "Which one?" and has the one for everyone picked. With one, Play starts the game as before. A version for grown-ups shows only to someone who has shown their age, and nobody else is told there is one.
- **A maker.** `/make/<game>/versions` lists them under the one for everyone, with what each still needs. `Add a version` asks for a name, what's different, and who it's for. Its own page has its files (GitHub or a .zip), what's in it, Try it, Send it for a check and Throw it away. The game's home lists them too.
- **A checker.** One that waits stands under "To check" beside extras and achievements. They play it, see its files, its answers and what the scan found, and let it in or send it back with why.
- **In the terminal.** `ruken picks <game>`, `picks add`, `change`, `files`, `content`, `send` and `throw-away`. An AI tool gets the same ones.

## Approaches

1. **A hidden game for each version.** Files, answers and checks would work unchanged. But every list, count, search, wishlist and payment would have to leave those games out, and one that forgot would show a grown-ups version to a child. Rejected.
2. **More columns on what was sent (`GameVersion`).** That list is one line through time, with go back and go forward. A second version alive beside the first doesn't fit in it. Rejected.
3. **A row beside the game (`GameEdition`), checked like an extra.** The game stays one game, with one page, one set of reviews and one price. Picked.

## Rules

1. As many as the maker likes, up to 20. That limit is ours, so a mistake in a script can't make thousands.
2. Who it's for is set when it is added. One for grown-ups must come out 18+ from its answers, and one for everyone must come out younger. Only a maker of 18 or over can have one for grown-ups.
3. One can be made at any time and sent once the game is on Ruken.
4. What players have and what the maker works on are kept apart. A change waits until it is sent and let in, and players keep what they have until then. Changing one that waits takes it back from the check.
5. Its files may only talk to the websites the game names. If those change, its files are fetched again before it can be sent.
6. When the game leaves Ruken, however that happens, what waits for a check goes back to the maker, and nobody can play any version. A game that stays when its maker leaves keeps the versions players have, and the rest are thrown away.
7. Thrown away, its files are deleted at once. What was played and what was answered keep pointing at a row with nothing in it.
8. An address that names a version someone can't have opens the one for everyone, and doesn't say why.
9. Clips, pictures, the store and achievements are the game's, so they are the same for every version.
10. Someone who can only edit (piece F) doesn't reach these pages, as with the game's files. They can play one that isn't checked yet, as they can the game's own newest files.

## How it is kept

- `GameEdition`: the maker's words, files and answers, then the same again as players have them (`live…`). `GamePull.editionId` names the version a copy of files belongs to. Every read of "the game's own newest files" asks for none.
- `ListingKind` has a third value, `edition`, for the check and its record. The Worker before this one never reads such a row, as it only asks for the kinds it knows.
- Nothing new is kept about a player.

## Our readings, the owner's to overturn

- A version made only for younger players isn't offered: the one for everyone has the game's own age, and others are "everyone" or "grown-ups".
- What someone saved in a game is shared by all its versions, as games keep it by address.

## Not in this piece

- Going back to an older copy of one version's files. Send the older branch or .zip again.
- Studio's Numbers count all versions together.
- Taking down one version. Staff take down the whole game.
- Connecting GitHub from a version's page comes back to the game's own Files page.

## Checks

`docs/superpowers/features.md`, "A live game", names the journey and the database tests.
