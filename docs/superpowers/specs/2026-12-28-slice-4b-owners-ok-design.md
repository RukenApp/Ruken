# Slice 4b, piece F: An Owner's OK

Someone on a studio's team can be given "Can edit". They change the studio's game pages, clips, news, achievements and talks, and an Owner says yes to each change before Ruken checks it. The owner asked for the drawn pages Slice 4 put off on 2026-12-27.

Picture of record: `docs/mockups/player/studio.html` (`#okchange`, `#team`, and the "waiting for an Owner" lines on `#games`). Order of authority: the newest dated line in `owner-rules.md`, then the mockup, then this page.

## What someone sees

- **On the team.** An Owner gives Can edit in an invite or on someone's row. Only people of 18 and over can have it, as with Owner.
- **Someone who can edit.** Each room of a game has the answers, clips, pictures, colours, updates, achievements and talks. Where an Owner reads "Send for a check", they read "Ask an Owner to OK it". They can go on changing it while it waits for an Owner. What an Owner wrote stands on top once it is sent back.
- **An Owner.** Your games and the Studio inbox list what waits. `/make/<game>/ok` shows each part as players have it and as it was changed, with what is new marked, and who changed it. Yes sends it for a check. Send it back asks for up to 300 letters. An achievement is answered on its own page.
- **In the terminal.** `ruken changes`, `changes ok`, `changes send-back`, and `team invite <handle> edit`.

## Rules

1. Nothing someone who can edit does reaches players or Ruken's checkers without an Owner. That holds for colours too, which go live at once when an Owner changes them.
2. These stay with an Owner: the game's files, its versions and try link, and the websites it uses, prices, playtesters, signals, adding a game, sending it, taking it off, back or throwing it away, taking away anything players already see (a clip, a picture, a banner, an update, an achievement), how many people played, asking for another look, and a game that is off.
3. While Ruken checks a game, someone who can edit doesn't change it, or an Owner's yes would cover words they never read. An Owner can.
4. A yes is to what was on the screen. The page sends when what it shows last changed (`seen`), and anything newer refuses the yes and shows the game again. The page shows what goes and what is replaced too, and whether followers are told. While someone else's work waits in a game, that page is the only place it goes from, whether anyone asked or not. Every other way to send (the other pages, the terminal's own `send`, a new version, a new banner, putting a game back, asking for another look) is stopped. From that page an Owner can also ask for another look at a game that was sent back. It opens from the game, and `ruken changes <game>` shows it in the terminal. An Owner's send of an achievement always says what they read of it, as nothing notes who wrote one.
5. There is one ask for a game and one for each achievement. Asking again takes away what an Owner wrote.
6. When someone leaves the team, their name goes off what they changed and asked. The ask itself waits on. What they began before that and is only written after it is refused.
7. An Owner who sends the game on their own answers the ask too.

## How it is kept

- `StudioMember.edits` and `StudioInvite.edits` stand beside the role `numbers`. A third value in the enum would stop the Worker before this one from reading such a person, so it couldn't be put back. To that Worker, they see numbers.
- `GameEdit` says who changed a part last. An Owner's change takes over only a part it writes anew. One that holds several answers stays with whoever else changed it, as their answer is still in there. A row stays until that part is let in, taken back or thrown away, or an Owner sends the game. Then an Owner said yes to all of it, and only later changes are someone's to look at. The studio stands in for whoever left the team, so a terminal still knows there is something to look at. `OwnerAsk` is an ask, with what was written when it was sent back.
- A `Hand` (who acts for a studio, and whether they can only edit) goes with every maker call. `gamesBy(hand)` holds the rules, so an address that forgets them is still refused.
- `EDIT` in `src/features/studios/acting.ts` names the addresses someone who can edit may use. A new one is shut to them until it is named there.

## Privacy

The owner approved these lines on 2026-12-28, and `EDITORS_SINCE` opens Can edit in production from that day:

> If you change a studio's game, we keep what you changed and when, and the team can see it was you. If an Owner sends a change back, we keep what they wrote until you send it again. When you leave the team, your name comes off what you changed.

## Our readings, the owner's to overturn

- Can edit is for people of 18 and over.
- Someone who can edit answers players' talks at once, without an Owner. A reply is not part of the game.
- An age that someone who can edit raised already holds for who opens a try link, before an Owner's yes. It can only keep people out.
- The history of every change, with Undo, is piece G. This piece shows only what waits.

## Checks

`docs/superpowers/features.md`, "A studio with several people", names the journeys and the database tests.
