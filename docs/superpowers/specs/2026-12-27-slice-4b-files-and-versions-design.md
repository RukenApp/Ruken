# Slice 4b: files from a computer, and versions

Drawn in `docs/mockups/player/studio.html` at `#q-files`, `#r-version` and `#versions`. The owner asked for the skipped
Slice 4b pages on 2026-12-27.

## What a maker gets

- A game's files can come from GitHub, as today, or from a `.zip` on their computer with an `index.html` inside.
- New version sends the newest files for a check, with a choice to post it in What's new. Players keep what they have
  until it is checked.
- Versions lists every version that was sent. Going back to an old one, or forward again, takes one press and one yes. It
  happens at once, with no new check, because a person already checked those files (owner, 2026-12-05 17:27 UTC).

Not in this piece: versions players pick from, trying a version with playtesters first, sending from a GitHub push.

## Approaches

1. **Upload in one request.** Simple, but Cloudflare refuses request bodies over 100 MB on most plans and a game can be 500 MB.
2. **Upload straight to storage with signed links.** Fast, but needs storage keys, CORS rules and account changes.
3. **Upload in parts through Ruken (picked).** Each part is one ordinary request, a dropped connection costs one part, and
   nothing in the accounts changes.

For reading the .zip we parse it ourselves with range reads: the format's two needed methods are "stored" and
"deflate", which Node's `zlib` in the Worker inflates a little at a time. (`DecompressionStream` holds a whole file.) That avoids a new dependency.

## Data

`prisma/schema/versions.prisma` holds the new tables.

- `Game.zipName`: the name of the .zip the files came from. A game past draft has `repoFullName` or `zipName`, not neither.
- `GamePull.commitSha` may be empty: a .zip has no commit.
- `GameVersion`: one row for each pull that was sent for a check, with its number (1.0, 1.1, 1.2), its name and when.
  Numbers never change and are never used twice in a game. `goneAt` says its files were deleted.
- `GameVersionLive`: one row each time a version starts being the one players have, with the age rating a person let it in for and, for 18+, what was in it.

The migrations are additive. What the older Worker lets in meanwhile is written down when the versions are next read or changed. Games already sent get numbered from their old pulls that a person reviewed, are live or are waiting.

## Rules

- The .zip obeys the rules a GitHub copy obeys: 500 MB, 1,500 files, 50 MB for each file (200 MB in an Unreal game), `index.html` on top, no links.
  Sizes count the bytes that come out, not the sizes the .zip claims, so a small file can't unpack into a huge one.
- One folder that holds everything is accepted as the top. `__MACOSX` and `.DS_Store` are left out.
- A game has one upload at a time. Parts left behind are deleted after a day.
- Going back needs a live game and a version that players had before, whose files are still there, and whose age rating
  then is known and no older than the game's rating now. An 18+ one can't hold more than its page says now. Any other old version says why it can't be used.
- Going back leaves what waits for a check waiting. Undo goes forward again.
- A .zip's scan is held against its maker's answers again each time the game is sent, as a new copy from GitHub is.
- Pressing Send or Try again after a lost answer changes nothing more: a .zip that landed says so for a day, a commit that
  waits isn't sent again, and the same news isn't posted twice.
- A version is named after its What's new post, or its commit's first line, or its .zip.

## Checks

Unit tests for the .zip reader with broken and hostile files. Postgres tests for numbering, going back and forward and the
migration with its rollback. Browser journeys for sending a .zip, a new version, and back and forward. Stories for every
drawn state in the four layouts.
