# When something is wrong

What to do first, and in which order, when a key leaks, an account is taken over or a game turns out bad. Anything that writes to live data or changes a secret needs the Owner's yes, that time. Say what happened in the Owner's words afterwards, and add what was missing here.

**Always first:** write down the time and what was seen. Don't delete anything that shows what happened: the Record, sessions and reports are what is looked at later.

## A key or secret leaked

Make a new one, put it in place, then take the old one back where it was made. A secret in the repository's history counts as leaked, even when the commit is gone.

```sh
npx wrangler secret put "$NAME" --name ruken
```

| Secret | Where it is | Changing it |
|---|---|---|
| `BETTER_AUTH_SECRET` | `ruken` | See below. Never alone. |
| `PLAY_PASS_SECRET` | `ruken` and `ruken-games`, the same on both | Set it on both, one right after the other. Games refuse to open in between, and a game that is open has to be opened again. |
| `JOBS_SECRET` | `ruken` | Nothing else. The jobs use the new one at once. |
| `TWILIO_API_KEY`, `TWILIO_API_SECRET`, `TWILIO_AUTH_TOKEN`, `RESEND_API_KEY` | `ruken`, made at Twilio and Resend | Codes by text or email stop until the new one is in. |
| `GITHUB_APP_PRIVATE_KEY`, `GITHUB_APP_CLIENT_SECRET` | `ruken`, made in the GitHub App's settings | Makers can't bring files from GitHub until it is in. GitHub takes two private keys at once, so add the new one first. |
| `DIDIT_API_KEY`, `DIDIT_WEBHOOK_SECRET`, `COINFLOW_API_KEY`, `COINFLOW_WEBHOOK_SECRET` | `ruken`, made at each service | Age checks or payments wait until it is in. |
| `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` | `ruken`, made at each service | The checks by AI wait. |
| `CLOUDFLARE_API_TOKEN`, `DIRECT_DATABASE_URL`, `GAMES_ROUTE` | GitHub, environment `production` | Deploys fail until it is in. |
| `CLOUDFLARE_PREVIEW_TOKEN` | GitHub, environment `preview` (only `main` may use it) | Previews aren't published until it is in. Make it an account token with two permissions: Workers Editor for `ruken-preview` and `ruken-preview-games` only, and R2 Bucket Item Write for the bucket `ruken-preview-games` only. |
| The database's password | Neon, and the Hyperdrive that `ruken` reads | Change it in Neon and in Hyperdrive one right after the other: the site can't read in between. |

**`BETTER_AUTH_SECRET`** signs sign-ins. Sealed staff code apps and banned numbers are kept under keys that are made from it too, and they can't be made anew. So:

1. Only the first time: set `LASTING_SECRET` on `ruken` to what `BETTER_AUTH_SECRET` is now. Sealed code apps and banned numbers go by it from then on. If nobody has the old value, stop: changing the secret then loses both for good, which is the Owner's choice.
2. Set the new `BETTER_AUTH_SECRET`. Everyone is signed out, and links and codes that are under way end.
3. If a copy of the database may be out as well, each person on staff sets their code app up again (Staff, their page, **They lost their phone**).

## Someone's account was taken over

1. Staff: open the account in **Find** and pause it. Someone on staff: their page, **Pause for now**. That ends their staff sessions at once.
2. The person chooses a new password with **Forgot your password?**. That signs out every device and takes away every computer and key.
3. Look in the Record, and in the history of each of their games, at what was done meanwhile. Undo it from there.

## A game turns out bad

1. Take it down from its report or its page in Staff. It stops for everyone at once, with its clips.
2. If it harmed people or took something they typed, pause its maker too.
3. If more than one game does it, turn **New games** off in **Set up** until it is clear how it got through.
4. Child safety has its own steps: "Owner's first sign-in to staff" in the private repository.

## People's data may be out

1. Stop the way out first: the secret, the account or the deploy ([rollback](rollback.md)).
2. Write down what may be out, whose it is, and since when.
3. Tell the Owner within the hour. Laws set a time for telling people and authorities, some of them 72 hours, so the Owner asks a lawyer the same day.

## A package or a build turns out bad

1. Don't merge. Roll the Worker back to a version from before it ([rollback](rollback.md)).
2. Change every secret that the build or the Worker could read, by the table above.
3. Take the package out or hold it at a good version, and run every check before the next deploy.

## Texts or emails cost far too much

Turn **Sign-ups** off in **Set up**. Then look at Twilio's and Resend's logs for where they went.
