# The private beta: turn it on, let people in, turn it off

While it is on, a new account needs the Owner's invite. Without one, someone still signs up and waits until the Owner lets them in. Everyone who has an account already keeps it, and anyone can look around. The owner said to open it on 2026-12-30, so it is on.

**Before you start.** The Owner makes invites and lets people in at `/staff/owner`, so the Owner's staff sign-in has to work first: [Owner's first sign-in](owner-first-sign-in.md).

## Turn it on

It changes production, so it needs the Owner's own yes, that time. In `wrangler.jsonc`, give `env.production` this line and merge it:

```jsonc
"vars": { "INVITE_ONLY": "yes" },
```

(`ADULTS_ONLY` stands beside it, and is [another switch](adults-only.md).)

Once it is deployed, open ruken.io in a private window. The top of the page says "Private beta", and Sign up says "Join the wait list". Don't set it in the Cloudflare dashboard instead: the next deploy would remove it.

## Let people in

- **With a link.** Owner, Invites, "Make an invite link". Pick how many people it lets in: 1, 5, 10 or 25. Whoever has the link can use it, so make one for each group. "Turn it off" stops it, and those already in stay in.
- **One by one.** Owner, Wait list, "Let … in". They get an email. Someone with only a phone gets a text, which may not reach them in the US yet, so sign-up offers email first. If the message doesn't go, the page says so.

The Desk counts the people who wait.

## Turn it off

Take the line out and merge. Everyone who still waits is in from that moment, and their next page takes them off the wait list for good. Nobody is told, and the wait list page promised an email, so let people in from the list first. Someone who doesn't come back until the switch is on again still waits then. Invite links lead to the ordinary sign-up.

**Never go back to a Worker from before this was built while people wait.** It knows no wait list, so it lets them all in. The database can be put back with `tests/scripts/rollback/slice12_invites.sql`, after that Worker is live.
