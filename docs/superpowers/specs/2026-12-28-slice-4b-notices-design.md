# Slice 4b, piece G: What we tell you about

A maker picks which news about their games Ruken also emails them. The rest of piece G, history and AI helper keys, is built on its own.

Picture of record: `docs/mockups/player/studio.html` (`#notify`). Order of authority: the newest dated line in `owner-rules.md`, then the mockup, then this page.

## What someone sees

- **The way there.** A row on the Studio's home, for someone of 18 or over who has a game or owns a studio. The page is `/studio/notices`.
- **The page.** A switch for each kind of news, which saves by itself. Under it is how the news comes: by email within the hour, by email once a day, or only in the Studio. A switch that didn't save goes back and says so.
- **No proved email.** One button, to add one.
- **The email.** How often each thing happened, the names of the games and studios, and links. Never a player's name or words.
- **In the terminal.** `ruken notices` and `ruken notices set <kind> on|off`.

| Kind | When | To begin with |
| --- | --- | --- |
| A player needs help, what we decided about reports, Ruken checked something of yours, a change needs your yes | within the hour | on |
| New reviews, sales, someone joined your team | once a day, from 9:00 in Chicago | on |
| New talks | once a day | off |

## Rules

1. The choices are a person's own and cover their own games and every studio they own. Nobody else on a team is emailed about it.
2. News is told once. That it was told is kept before the email goes, and taken back only when the mail service surely refused it. After an answer that doesn't say, it isn't sent again. A refused address is passed over, but five in a row mean the fault is ours, and those are tried again.
   One time stands for every kind of news in a sort. So a kind turned on again also tells what happened in the last two days, if nothing else was told since, and a hidden question put back later isn't told once other news went out.
3. Nothing is told that is hidden, that is from someone they blocked or who left, that is about a game they threw away, or that is older than two days. A question they answered is no news.
4. At most 40 of these emails go a UTC day. Resend's free plan sends 100 in one, and sign-in codes need the rest. Whoever waits is told once there is room, whoever waited longest first.
5. A decision that waits for its day is told on that day.

## How it is kept

`MakerNotices` holds what someone picked, when, and up to when they were told each of the two sorts. No row means the choices to begin with. It goes with the account. `/jobs/notices` runs every hour.

## Privacy

It is shut in production until the owner says yes to these lines. Then `NOTICES_SINCE` in `src/features/notices/gate.ts` gets that day, and the Privacy page shows them:

> If you make games, we email you when something happens with them or your studio, like a question, a review, a sale, someone joining your team or news from Ruken. You pick what we send in your Studio. We keep what you picked and when, and when we last sent you news. We delete all of it with your account.

> Resend sends our emails: codes, notes about your account, news about games you make or your studio, and a teen's ask to their parent.

## Our readings, the owner's to overturn

- The mockup sends the urgent kinds as a text. Texts for notices are shut until the paid sign-up with the phone companies, so those kinds are emails until then.
- The page is for people of 18 and over.
- The mockup's row about reports says that a player reported something. Makers aren't told that today, so the row is about what Ruken decided.
- Left out: the verified tick, put off at Gate 3, and someone leaving a team, which isn't kept anywhere.
- "Ruken checked something of yours" stands for the drawn "Ruken checked a game or a change". It also covers what Ruken decided about a studio itself, such as a strike or its page, which is not about a report.
- News about someone's own money stays in the Studio inbox.

## Checks

`docs/superpowers/features.md`, "A studio with several people", names the journey and the database tests.
