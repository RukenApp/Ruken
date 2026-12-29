# Private beta: invites and the wait list

Before public launch, only people the Owner lets in can join (owner, 2026-12-29 15:44 UTC). Someone without an invite signs up all the same and waits (15:53 UTC). How to turn it on: [private-beta.md](../private-beta.md).

Picture of record: `docs/mockups/player/sheets.html` (`#signup.wl`, `#signup.invited`, `#waiting`, `#askin`), `public.html#home.alpha`, `loading.html#app.beta`, and the Wait list and Invites cards in `staff.html`. Order of authority: the newest dated line in `owner-rules.md`, then the mockup, then this page.

## What someone sees

- **A visitor.** Everything as before, with "Private beta" under the word Ruken. Every place that offered an account offers the wait list.
- **With a good link.** The sign-up card says "You're invited to Ruken". Their account works at once.
- **Without one.** The card is "Join the wait list". They make the same account, by email or phone, and land on a page that says they wait. They can look around, sign out and delete the account.
- **A link that is off or used up.** The card says so, and they can join the wait list.
- **Once let in.** "You're in", by email if they have one, else by text.
- **The Owner.** `/staff/owner` lists who waits, first come first, and the links with how many joined with each.

## Rules

1. The switch is the variable `INVITE_ONLY`. Only `yes` is on. It is read in `src/lib/server/root.ts` and nowhere else.
2. A link holds a random token of 22 characters and lets in 1, 5, 10 or 25 people. Ruken keeps how many joined with it, never who. The Record says a link was made or turned off, never which.
3. A place is taken in one statement in the write that makes the account, after the code was right, so two people never get the last one and an account that isn't kept takes none. Someone who turns out too young at "About you", so that their new account goes, has used theirs.
4. A waiting account has `User.waitingSince`. The hook puts it in `locals.waiting` and leaves `locals.viewer` empty, as with a suspension, so every page and press takes them for a visitor. Nothing else has to know. Their page isn't listed until they are let in, so nobody finds, follows or asks a name that nobody let in.
5. The link opened later lets someone who waits straight in.
6. Only the Owner makes links and lets people in. Letting in and telling are apart: a message that fails takes nothing back, and the Owner hears of it once. It isn't kept.
7. With the switch off nobody waits, whatever `waitingSince` says. Their next page clears it and lists their page, so turning the switch on again shuts nobody out who came in between.
8. Every way to join follows the same rule in every open country.

## Approaches

- **A code to type.** One more field on a full card, and a code is easier to pass around than to type right. Left out.
- **Refuse sign-up without an invite, and keep an address.** The owner chose accounts that wait.
- **A link, and an account that waits.** Built.

## Privacy

The owner approved this line on 2026-12-29 15:55 UTC:

> The wait list. While Ruken is invite only, if you join without an invite we keep that you're waiting and since when. Staff see your name, your Ruken address and when you joined. We delete that you waited when we let you in, or with your account. We keep a note of who let you in and when.

## Our readings, the owner's to overturn

- "Public beta" became "until launch" across the site, because a private beta comes first and prices start at launch in both.
- Sign-up offers email before phone while the switch is on, because texts to US numbers may not arrive yet. Neither sign-up nor the wait page promises a text.
- The words on the public pages say "Private beta" too, not only the opening screen, because those pages may open without one.

## Checks

`docs/superpowers/features.md`, "Accounts and getting in", names the journey and the database tests.
