# ruken

Ruken from your computer. Sign in once, then find games, join in and send your own from a terminal.

```
npx @ruken/cli sign-in
npx @ruken/cli games
npx @ruken/cli video my-game upright my-video.mp4
```

Type `npx @ruken/cli` to see the commands. You press **Yes** on ruken.io once; after that this computer can act for you,
and you can remove it any time on ruken.io/me/computers.

## Send a game

Use Node 22 or newer. Run `npx @ruken/cli help all` for the full list and
`npx @ruken/cli help set` for the answer names. Replace the game address, GitHub
project, files and answers in this example with your own.

```sh
npx @ruken/cli new "Moon Run"
npx @ruken/cli set moon-run line "A race across the moon"
npx @ruken/cli github connect
npx @ruken/cli repos
npx @ruken/cli files moon-run maker/moon --branch main --folder dist
npx @ruken/cli files list moon-run
npx @ruken/cli set moon-run madeWith godot
npx @ruken/cli clips add moon-run upright race.mp4
npx @ruken/cli pictures add moon-run start.png
npx @ruken/cli pictures add moon-run race.png
npx @ruken/cli pictures add moon-run finish.png
npx @ruken/cli set moon-run about "Race a friend across three craters."
npx @ruken/cli set moon-run kind racing,with_friends
npx @ruken/cli set moon-run plays touch,keyboard_mouse
npx @ruken/cli set moon-run players alone,one_device
npx @ruken/cli set moon-run languages en,es
npx @ruken/cli set moon-run offline yes
npx @ruken/cli set moon-run alsoTrue subtitles
npx @ruken/cli set moon-run content fighting=cartoon,scary=little --note "No chat"
npx @ruken/cli set moon-run release now
npx @ruken/cli agree moon-run
npx @ruken/cli send moon-run
npx @ruken/cli game moon-run
```

Leave the value out to see what you can pick: `set moon-run plays` lists it, with what your game has now. What you set takes
the place of all that was there, so name every one you want. Under `content`, what you don't name is `none`, and
`content none` says your game has none of it. The content answers determine the age shown after saving. Use `release now`
or a Central time in the form `YYYY-MM-DDTHH:mm`. Change the address before
sending with `set moon-run address new-address`. For online play choose
`servers anywhere` or the server areas first, then add `online` to `players`.

## Manage a game

- No GitHub? Send your game from this computer with `files moon-run moon.zip`. It needs an index.html at the top, and can
  be up to 500 MB. For a live game, `update moon-run` then sends it for review.
- Changed one thing in a live game, like what it plays with? `update moon-run` sends just that, and its files stay as
  they are. When there are newer files on GitHub, it sends those too, and they need every question answered.
- `versions moon-run` lists every version you sent. `versions use moon-run 1.3` gives players that one again, or a newer
  one they had, right away.
- Run `picks moon-run` to see the versions players pick from, beside the one for everyone. Add one with
  `picks add moon-run "Uncensored version" --says "More blood and scarier bosses" --grown-ups yes`. The code it answers
  with names it from then on: give it files with `picks files moon-run uncensored-version maker/moon --branch uncensored`
  or a .zip, say what's in it with `picks content`, then `picks send moon-run uncensored-version`. A person at Ruken looks at
  each one before players get it, and again when you change it. `picks throw-away` asks for its code first.
- Run `clips moon-run upright` or `pictures moon-run` to see positions, starting
  at 0. Use `clips remove moon-run upright 1` or `pictures remove moon-run 2`.
  The original `video moon-run wide movie.mp4` replaces the first wide clip.
- Read updates with `post moon-run`. Write one with `post moon-run "Title" "Body"`.
  Use `post change moon-run ID "Title" "Body"` or `post delete moon-run ID`.
  Add `--tell-followers` to include maker followers. Use `--tell-followers off` to turn it off when editing.
  Add `--picture KEY` with a key from the picture list, or `--picture none`.
- Run `look moon-run` for colour sets. Try `look set moon-run 0 old` or
  `look banner moon-run banner.png`. Replace the filename with `remove` to clear it.
- Run `numbers moon-run 28` for the last 28 days. Other choices are 7, 365 and all.
  It says who came back, and where Ruken counts it, what brought players, what they played on and how each clip did.
- Run `try moon-run` for a link that opens your newest files on a phone. It works for
  7 days. Only you can open it, and your playtesters while your game isn't out.
- Run `playtesters moon-run` for the list. Use `playtesters on moon-run` or
  `playtesters off moon-run`, then `playtesters invite moon-run` to copy a link.
  Add `--new` to replace it. Use `playtesters yes moon-run handle`, `no` or `remove`.

- Run `extras moon-run` to see what your game sells and about how much you get from
  each sale. Add one with `extras add moon-run "Crater pack" --says "Ten new levels" --price 2.99`.
  Add `--until 2027-03-31` to make it a season pass. `extras change moon-run crater-pack`
  takes the same flags. Players keep the one in the store until we've checked the change.
  An extra's code comes from its name, or give your own with `--code crater-pack`. A name with no
  letter from A to Z and no number needs one. If you rename an extra you never sent for a check, a
  code that matches its old name changes too, even one you typed. The answer says so. Once you've sent it, its code can't change.
  Add a picture with `extras picture moon-run crater-pack crater.png`. Use `extras take-off`
  to take one out of the store at once, `extras put-back` to put it back and `extras remove`
  to delete a new one or a change.
  `extras send moon-run crater-pack` sends it for a check. It needs a name, what players get and a price, and you
  have to send your game first. We'll tell you in your Studio inbox when it's checked. If you change it while it
  waits, send it again. If we send it back, `extras moon-run` says why until you send it again. It also says
  when players can't see your store because we turned it off, you took your game off Ruken or buying isn't open yet.
  It gives no other reason. Players can't see your store before your game is out either: while it's a draft, waits
  for its first check or has a later release date.

- Run `achievements moon-run` to see what players can earn and how many of them have each one. Add one with
  `achievements add moon-run "Coin keeper" --how "Finish a level with every coin"`. Add `--secret yes` to hide it
  until a player earns it. Its code works as an extra's does. `achievements change moon-run coin-keeper` takes the
  same flags, and players keep the one that is out until we've checked the change. Use `achievements remove` to
  delete a new one or a change. `achievements send moon-run coin-keeper` sends it for a check, as with an extra,
  once it says how to earn it, and `achievements moon-run` says why if we send it back. If Ruken doesn't take
  achievements yet, it says so and keeps what you made.
  `achievements retire` is for a live one, and asks for its code first: players who
  have it keep it, nobody new can earn it, and you can't bring it back. If you have a
  change to it, that is deleted too.

- Run `languages moon-run` to see which languages your game's page is in. `languages add moon-run fr` adds French. Where
  our AI can, it writes a first try. `languages show moon-run fr` gives each line a number. Write one with
  `languages say moon-run fr 3 "Attrape 100 pièces"`, and say that lines you read are right with
  `languages looks-right moon-run fr 1 2`. Once every line was looked at, `languages send moon-run fr` sends it for a
  check. When you write an update, an extra or an achievement, players read it in English until you add its line and
  send the language again. `languages take-off moon-run fr` takes it off your page and keeps what you wrote.

- Run `kit moon-run` to see the stats and events your game reports for Numbers in Studio. A stat is a player's best
  score or time: `kit add moon-run stat "Best time" --better lower`. Without `--better lower`, higher is better. An
  event is something that happens: `kit add moon-run event "Level 3 done"`. Its code works as an extra's does, but it
  never changes. A game can have 20 of them, with the ones you stopped. `kit stop moon-run stat best-time` asks for its
  code first: nothing more is kept for it, and its numbers stay. Add its code again to start it again. If Ruken doesn't
  keep stats and events yet, `kit add` says so.

- If we send a game back or take it down and you think we got it wrong, run
  `look-again moon-run "Why you think so"`. We'll look at it again. You can ask once for each decision.

## Find games and join in

- `search moon` finds games, makers and people. `see moon-run` reads a game's page, and `see moon-run reviews` or
  `see moon-run talks` what players say. `see @leo` reads someone's page. A name goes with an `@`, a game without.
- `like moon-run`, `save`, `repost`, `wishlist` and `follow` do what the buttons do. Add `off` to take one back.
  `follow @leo` follows a person.
- `review moon-run 5 "Great jumps"` reviews a game you played, and `review delete moon-run` takes it back.
- `talk start moon-run "Any tips?"` starts a talk. `talk read`, `talk answer`, `talk like`, `talk change` and `talk delete`
  take the id that `see moon-run talks` shows.
- `ask moon-run save "My progress is gone"` asks its maker, just between you two. The answer comes to `inbox`.
- `share moon-run leo mia` sends a game to friends, and `friends` lists them.
- `library` shows what you played and want to play, and `library saved`, `liked`, `reposts`, `sent` or `bought` the rest.
- `taste` shows what you told your feed. `taste moon-run less maker` shows you less from that maker.
- `playtest moon-run` asks to try a game before it's out. `report game moon-run scam` tells us about something wrong.
- `people` shows who you blocked, muted or restricted, and `people block leo` blocks someone.
- `settings` shows your settings, and `settings likes off` changes one. `membership` shows your membership, and
  `membership cancel` cancels it. Keep one you canceled on ruken.io, as it costs money again. `computers` shows what can use your Ruken.

Playing and the feed's clips need a screen, so they stay on ruken.io. So do your password, phone and email, age checks, a
parent's answers, paying for anything and leaving Ruken: those need you, and a key on a computer doesn't prove it's you.
Commands here only work with a computer that does everything you can, not with a key for one role. A computer you let in
before it could do this asks you to run `sign-in` again.

## If you work at Ruken

Every `staff` command asks for the six numbers in your staff app, and uses them up. Your computer's key by itself opens nothing here.
Add `--code 123456` to type them on the same line.

- `staff` shows what waits. `staff game moon-run` shows a game that waits for a check, and `staff report review <id>` a report.
- Each one ends with a short mark and the lines that decide it. The mark says which version you read: if it changed since,
  nothing happens and you read it again.
- `staff game moon-run let-in <mark>` lets a game in, once you've played it on ruken.io/staff. `staff game moon-run send-back
  <mark> files:breaks` sends it back. Add your own words after another colon: `"about:something_else:Say what you do in it."`
- `staff report game moon-run leave-up <mark>` leaves it up. `staff report review <id> take-down <mark> hateful` takes it down.
- `staff chat <id>` reads a question to Ruken, and `staff chat <id> answer <mark> "Try it again now."` answers it. One about money, the law, or somebody
  in danger or too young is answered on ruken.io/staff.

Pictures, clips and playing need a screen, so look at those on ruken.io/staff first. Anything that could harm a child, money, strikes,
appeals, and who works at Ruken are only there.

## Work in a studio with others

- Run `studios` to see the studios you can work in. `studios use pixelfern` works in that one from now on, here and on
  ruken.io, and `studios use me` goes back to your own. Your games and page commands are about the studio you work in.
- Run `team` to see who is on its team. An Owner can run `team invite leo` so Leo sees its numbers and reviews,
  `team invite leo edit` so Leo can change your game pages too, `team take-back leo` before Leo says yes, and `team remove leo`. Start a studio, make someone an Owner or leave on ruken.io.
- What someone who can edit changes waits for an Owner. They run `send moon-run` to ask. An Owner runs `changes` to see
  what waits, `changes moon-run` to read it, then `changes ok moon-run`, or `changes send-back moon-run "Say why"`.
- `notices` shows what Ruken emails you about, and `notices set reviews off` turns one off.
- Run `invites` to see which studios asked you onto their team. Answer with `invites yes pixelfern` or `invites no pixelfern`.

- Run `history` to see what changed in your games and who did it, or `history moon-run` for one game. Lines that can be
  undone start with a number: an Owner runs `history undo 12`. We keep each change for a year.

## Let an AI helper or a script act for you

- Run `npx @ruken/cli sign-in` on the computer it's on. On the page where you press Yes you pick what it can do: everything you
  can, or one role for the studio you work in. Then paste `npx @ruken/cli mcp` where your AI helper adds tools.
- Run `keys` to see your keys for the studio you work in. `keys make "Build computer" --role edit` makes one and shows it once.
  The role is `edit` or `numbers`. Make a key that can do everything an Owner can on ruken.io/make/studio/keys.
  Put the key in `RUKEN_KEY` where your script runs. `keys remove "Build computer"` ends it right away.
- A key with a role works for one studio, or for your own games. In your own games a key that can edit changes them, and
  you send the change for a check yourself.

## See your money

- Run `money` to see what you earned, when it's paid and your statements. Read one with `money statement` and the
  code at the end of its line. `money shares` says who shares your studio's money, and why someone's share waits.
- A computer you let in before Ruken started paying can't see your money. Ruken tells you, and you run `sign-in` again.
- Each line of a statement has a number. Ask about line 2 with `money ask`, the statement's code, `2` and your question.
  A person at Ruken answers in your Studio inbox. You can ask for 90 days after a statement is final, 10 questions a day.
- To change your shares, how you're paid or your tax form, sign in on
  ruken.io/studio/money. While that page isn't open yet, Ruken answers `This isn't here.`

## Edit your page

Use `page`, `page set name "Studio name"`, `page set address my-studio` or
`page set about "What we make"`. Pick a number from `page colours` and use
`page set colours 0` for the original colours. Use `page photo me.jpg` or
`page photo remove`. The command `page take-down` asks for your address.
Use `page put-back` to show the page again.
If your Bring a fan link changes with your address, `page set address` says so. Share the new link.
A new photo, banner or link says `being checked` until players can see it.

Use `links add "Home" https://example.org` and `links` to find the link ID.
Change it with `links set ID "News" https://example.org/news`. For a social
profile or another game, add `social` or `game_elsewhere` after the URL.
Use `links hide ID`, `links show ID`, `links up ID`, `links down ID` or `links remove ID`.

## Use an MCP client

Sign in yourself first. Configure the client to run `npx` with arguments
`["@ruken/cli", "mcp"]` over standard input and output. It uses this computer's key.
Only connect a client you trust to edit your games, read what you earn and send local media.
The server exposes the command tools listed in the parity files.
For `set_answer`, supply the game address in `game`, the answer name in
`question` and its `value`. Content accepts an object and an optional `note`.

The tools are for making games. Nothing under Find games and join in is one of them.
You must run `npx @ruken/cli agree <game>`, `npx @ruken/cli throw-away <game>` and
`npx @ruken/cli page take-down` yourself. The tools `take_off` and
`delete_left_files` require `confirm` to match `game` exactly, and
`retire_achievement` and `stop_signal` require it to match `code`.
