# A smaller Ruken

On 2026-12-31 the owner chose to do less and do it well: "I'm willing to cut anything that isn't absolutely perfect, we do less but do it perfect", then "All four, in that order" on a card whose third item was the keep, hide and cut list, and "Email sign in only, hides phone stuff". This page says what is hidden, what is gone, and how a hidden feature comes back.

## Hidden: switched off, with the code and everything people left kept

`HIDDEN` in `src/lib/hidden.ts` has one line for each. ruken.io hides what is `true`. Previews and tests show all of it, so the hidden code stays tested. A preview with the cookie `as_live=1` looks like ruken.io.

| Name | What it hides |
| --- | --- |
| `help` | Private messages between players and makers |
| `talks`, `reviews`, `reposts` | Each of them, on every screen |
| `friends` | Followed and Your turn, sending a game, what friends play, follower lists |
| `taste` | More or less like this, and Your feed. Everyone gets the same feed, and nothing is learned |
| `pictures` | A player's own new photo or banner. One that is up stays up, and they can take it down. Makers keep theirs |
| `store` | Membership, extras, season passes, achievements, prices, and how makers are paid. Achievements a game reports are still kept, and nothing shows |
| `apps` | The downloads page and its links |
| `unreal` | Unreal 5 as a choice for a new game, and its guide |
| `phone` | Signing up with a phone number, and every text |
| `adults` | Games made for people 18 and older, and the face check before the first one. None can be sent or let in, and one that was live shows to nobody but its maker. It comes back once a lawyer has read a screen that asks before a face is scanned |
| `waiting` | "Tell me when" on the card for a country Ruken isn't open in. Nothing ever sent that message, and keeping addresses from those countries brings their privacy laws with it. Before it comes back, Privacy has to name the list and how long a row stays |

- On the server ask `isOff(root, "talks")`, or `offNow("adults")` in a rule that has no root. On a screen ask `hides("talks")` (`src/lib/ui/hides.ts`).
- `src/features/shell/hidden-addresses.ts` lists every address of a hidden feature. A page leads to the nearest one that is there. An address the command line calls answers 404 and says in words that the feature is off. The command line itself keeps every command.
- Words on the public pages, in Help and in messages leave hidden features out in every state, so they are true on ruken.io.

## Email sign-in only

Nobody can join with a phone number, and Ruken sends no texts: `offTexter` (`src/lib/server/text.ts`) stands in for Twilio. Every code goes by email. Someone who joined with a phone still gets in: Sign in has "I joined with a phone number", which takes the number and the password and sends nothing. If they have no email here, they are asked for one next. If they have one, a code asked for with the number goes to that email.

Someone who joined with a phone, never added an email and forgot the password can't get a code. Staff have to help them.

## Back again

- **Playtests, wishlists and choosing a day to come out** (`early`), the first thing the owner asked back on 2026-12-31: "playtest and wishlist is first". Its line in `HIDDEN` stays, at `false`, so it can be hidden again in one word. While `friends` is hidden, a maker invites people by link only.

## Bring one back

1. Set its line in `HIDDEN` to `false`.
2. Put back its words: the change that brought this file shows what was taken out of `src/lib/words`, in all languages. The owner reads any Terms and Privacy lines first.
3. Look at its screens on ruken.io's sizes, and run its journeys.

## Gone

- **Restrict**, beside Block and Mute. A restriction made before still holds, and People in Settings still lists it and takes it off.
- **The Member, Maker and Creator switch** on profiles. A person has one page.
- **Never built, and off the plan**: leaderboards, A/B tests, and an AI that plays each game. A person plays every game.
