# Rollback, written down

The Owner lost the phone with their staff code app: follow "Owner lost their phone" in the private repository.

How to put Ruken back the way it was: the code (the `ruken` Worker) and the data (the Neon database). A rollback is by hand, never automatic: the deploy may already have run a migration, so code and data are judged together before either is put back.

## Code: the Worker

Before any risky change, write down a known-good version ID from `npx wrangler versions list --name ruken`. Check it again before use. With the owner's approval, set `GOOD_VERSION` to that ID and run from a machine signed in to `gh`.

```sh
gh workflow run deploy.yml -f rollback="${GOOD_VERSION:?}"
```

**The next merge undoes a rollback**, because it deploys the newest `main`. So first pause deploys, and take the pause away once `main` is good again:

```sh
gh variable set DEPLOYS_PAUSED --body true --repo RukenApp/Ruken
gh variable delete DEPLOYS_PAUSED --repo RukenApp/Ruken
```

`deploy.yml`'s `rollback` job runs `wrangler rollback <version id> --name ruken`, waits until that version is at 100% in `wrangler deployments status`, then calls `/health` on the workers.dev address until it says ok, inside one wait budget. The job fails, and says so, if either never happens.

Which version: each deploy's log prints `Current Version ID: …`, and the versions Cloudflare still keeps are listed by:

```sh
npx wrangler versions list --name ruken
npx wrangler deployments list --name ruken
```

Cloudflare can reach only the 100 newest versions and cannot restore versions deleted after 30 days. It changes no binding and refuses a rollback across a Durable Object class change or a deleted bucket. A version rollback does not move hostnames. The restored code serves every address the Worker currently holds.

It does not undo migrations, secrets, R2 bucket contents or vendor settings. Check schema compatibility before rolling back. Fix forward or plan an approved data restore if necessary. After any lever (hostname, version or data), run `bun scripts/smoke.ts "$ACTIVE_ORIGIN"` against the app's current address. Follow [Going back](cutover.md#going-back) for hostname recovery and both-host checks.

### Custom Domain recovery (Slice 6 §15.7)

Removing `routes` from `wrangler.jsonc` does **not** release `ruken.io`. Keep merges frozen and follow [Going back](cutover.md#going-back). Both steps are required.

1. Explicitly reattach `ruken.io` to `ruken-offline` with `PUT /accounts/{account_id}/workers/domains` and `"override_existing_origin": true`, or deploy `ruken-offline` with the Custom Domain route.
2. Revert the `ruken.io` route in `wrangler.jsonc` **before any subsequent `ruken` deploy**. Otherwise the next deploy silently reclaims the domain. Verify the apex still serves Back soon (503) after the revert deploy.

### Going back past Slice 8 (Staff)

An older version ignores what newer tables say, and the tables stay. **Fix forward first.** If the Worker does go back past one of these, tell the owner within the hour. Going back past a row also brings everything in the rows above it.

| Back past | What the older version does |
|---|---|
| The box about a game being yours (`game_is_mine`) | Asks nobody, and lets a game be sent without it. What makers said before stays. A game sent meanwhile has no such record, and isn't asked again unless it is sent back |
| Emails about new games from makers people follow (`follow_emails`) | Sends none, and its unsubscribe links open nothing. What people picked stays |
| Using Ruken as a studio (`shared_studios`) | Has everyone as themselves, on every phone and computer, and the switch is gone. What a studio follows, likes and saves stays, and so does the record of who did it. No part of that record is cleared after its year until the newer version is back |
| Agreeing to the Terms (`terms_agreed`) | Keeps no record of who agreed, so whoever joins meanwhile is asked once the newer version is back. It deletes an account and leaves which Terms it agreed to, and when |
| The urgent reasons to report (`urgent_report_reasons`) | Doesn't know the three new reasons, so a staff page that reads a report or a taken-down page with one can fail. Count them first: `SELECT count(*) FROM "GameReport" WHERE reason IN ('child_harm', 'private_picture', 'danger')`, and the same for `PageReport` and `PageTakedown`. If any isn't 0, fix forward. Postgres can't take a value out of a list, so there is no file for this |
| Letters from /contact (`contact_letters`) | Has no such page, shows staff none and reminds nobody of the days left. The letters stay, so answer what is due before the days run out |
| The private beta (#390, live since December 30, 2026, 17:55 UTC) | Has invites switched off, so **anyone can join**. A version's settings go back with it, `INVITE_ONLY` too. Fix forward, or turn off joining in Set up first if that version knows the switch |
| Emails about playtests and wishlists (`player_notices`) | Sends none of them, and ignores what people picked. Once the newer version is back, news from the last two days still goes |
| Versions players pick from (`slice4b_editions`) | Shows and plays only the one for everyone, and nobody can answer a version that waits. It doesn't know which files are a version's, so for a game that isn't out yet it can take a version's as the game's newest and send those for a check, grown-ups ones too. **Before going back**, count them: `SELECT count(*) FROM "GamePull" p JOIN "Game" g ON g.id = p."gameId" WHERE p."editionId" IS NOT NULL AND g.state <> 'live'`. If it isn't 0, fix forward, or let in no game until the newer version is back. The rollback file for the table refuses while there is a version |
| Names, links, pictures, messages, and clips and pictures in games and their stores (`t3/ai-looks-h7` to `-h18`) | Our AI looks at posts only. The older version shows no card in Held for a name, a line, a link, a picture, a message, or **someone who may need help**, so work through Held first. A new name leaves its old card open, and once the newer version is back, `Put it back` on that card would bring the old name over the new one. What is hidden stays hidden. Possible harm to a child in any of these waits, and nobody hears, until the newer version is back. It can't show a case about a clip, a game's picture or something its owner took away, and calls a name, a line, a link or a message in a case "deleted". It empties a thrown-away game's folder, a locked file in it too. A picture that was taken off during a look is never deleted by it. An extra whose picture is locked stays in the store with none, and its maker can put another in. **Before going back**, [do these three things](#before-going-back-past-the-other-looks) |
| Money set aside for the AI (`ai_looks`) | Counts what an AI call cost only after it, so calls at once can pass the month's limit by a few. With no AI service switched on, nothing costs anything. It leaves the new tables alone, so an account it deletes keeps its rows in them, and `AiFlag` can hold a name or a line that was hidden. Once the newer version is back, [clear them](#accounts-deleted-while-an-older-version-ran). **Before going back**, [let the hourly job finish](#before-going-back-past-ai_looks) |
| Wrong locks clear their details (`slice8_wrong_lock_clears`) | Stops clearing them, and takes no report for a wrong call. A wrong call it writes is never cleared, not even once the newer version is back. The 7 days of the others go on meanwhile, though nobody can type a late number. So the newer version, at its first hourly run, gives every one that isn't cleared yet the whole time since the job last ran, and clears nothing in that run. That is automatic and needs no step: leave the `job:child-safety` row in `RateLimit` alone, and if it is gone each gets 7 days. After less than 2 hours back nothing is given, and a case loses at most that much of its 7 days. In the Owner's list a case that was cleared has `undefined` for a name, and its page doesn't open. Every other case opens and can be reported. Leave the migration in place |
| #276, Set up | Ignores every switch: anything turned off, such as joining or sending games, is open again |
| #264, gone for good | Lets a banned phone number join again |
| #254, suspensions | Stops enforcing them, for sign-ins and for computer keys. Every suspended account is back |
| #255, child safety | Knows nothing of a locked picture. One whose file has not finished moving is served to anyone with its address. First check that no `ChildSafetyCase` has an empty `settledAt` |
| #247, page take-downs | Lets an owner put a page back up that Ruken took down |
| #238, held pictures | Serves a held picture to anyone with its address |
| #227, the staff door | Opens `/staff` to a member session with a staff role, with no code |

#### Before going back past the other looks

This is for going back to a version that looks at posts and nothing else (`t3/ai-looks-h6`).

1. In Set up, have the owner turn "Check new posts" off. Ask staff to lock nothing until you are done.
2. Count what still waits, and which locked files haven't finished moving, on the live database. This only reads:

   ```sql
   SELECT count(*) FROM "AiLook" WHERE ("scores" -> 'harm') IS NOT NULL;
   SELECT count(*) FROM "ChildSafetyCase" WHERE "settledAt" IS NULL;
   ```

   When either isn't 0, leave the newer version up until the hourly job has run, on the hour, and count again. Go back only when both are 0. An older version can delete the only copy of a locked file that hasn't moved.
3. Have staff decide on every card in Held about someone who may need help. The older version doesn't show them.

Until the newer version is back, the owner answers no case about a clip, a game's picture, an extra's picture, a name, a line, a link, a message, or something its owner took away. `This isn't harm` there would close the case and put nothing back. A version with all the rest but not the stores (`t3/ai-looks-h17`) would put an extra's picture among the game's own, so the owner answers none of those there either. A report's number can wait for the newer version too. If a report can't wait, make it by hand and keep its number.

#### Before going back past `ai_looks`

A post that could harm a child waits on its `AiLook` row until the owner has a case about it. That takes seconds, or longer while our file storage is down. An older version doesn't know these rows.

1. In Set up, have the owner turn "Check new posts" off, so nothing new is found. Once the rest can be locked (`POST_LOCK_SINCE`), a person's lock of words waits there too, with that switch on or off, so ask staff to lock none until you are done.
2. Count what still waits, on the live database. This only reads:

   ```sql
   SELECT count(*) FROM "AiLook" WHERE ("scores" -> 'harm') IS NOT NULL;
   ```

3. If it isn't 0, leave the newer version up until the hourly job has run, on the hour, and count again. Go back only at 0. If it stays above 0, our file storage may be down, so look at that first.

If the site can't wait, tell the owner what going back too early costs. Nobody tells them about those posts until the newer version is back, and one that wasn't hidden yet stays up. If the writer's account is deleted meanwhile, the later case has the words, but not the name, the phone number or the sign-ins that a report needs. At any count, an older version doesn't hide a post that says again what the owner has a case about.

#### Accounts deleted while an older version ran

A version from before `ai_looks` deletes an account and leaves what the AI kept about it. Once the newer version is back, run this on the live database. It deletes real rows, so it needs the owner's word first. It touches only accounts that are gone already, and running it twice does no harm. Words that could be harm to a child and have no case yet stay, and the hourly job hands them to the owner.

```sql
DELETE FROM "AiFlag" USING "User" WHERE "User"."id" = "AiFlag"."personId" AND "User"."status" = 'deleted';
DELETE FROM "AiLook" USING "User" WHERE "User"."id" = "AiLook"."personId" AND "User"."status" = 'deleted' AND ("AiLook"."scores" -> 'harm') IS NULL;
```

**The SQL files are not the way back on live data.** `tests/scripts/rollback/slice8_*.sql` run newest first, after `ai_looks.sql` beside them: `wrong_lock_clears`, `was_up`, `child_safety`, `desk`, `moderation`, `record`, `staff_access`. The Worker goes back before any of them. Each refuses while its tables or columns hold anything, and on the live database they do. Emptying them to get past that deletes the Record and the suspensions, so it needs the owner's word (Gate 4).

**Never change `BETTER_AUTH_SECRET` alone.** Without `LASTING_SECRET` it resets every staff code app and makes every banned number unknown, for good. [When something is wrong](incidents.md) has the order.

### Going back past Slice 9 (Store)

**Once buying (Unit E1) or making extras (Unit K1) is out, don't go back past the store's purge (Unit J) without pausing the purge job first.** An older version doesn't know the store's rows. It would close an account for good and leave its unfinished checkouts, best scores and events. A maker's extras would stay on sale with nobody to pay, and their drafts and waiting pictures would stay too. The account is marked as done, so the newer version never looks at it again.

1. With the owner's word, remove the `17 9 * * *` trigger from the `ruken` Worker in the Cloudflare dashboard (Settings, Trigger events). Leave the hourly one. A version rollback doesn't change triggers, so do this before it, and not close to 09:17 UTC. If a run may have started, wait until it has ended.
2. Go back. Accounts that come due wait, and nothing of theirs is lost.
3. Any deploy of `ruken` puts the trigger back from `wrangler.jsonc`. So the next deploy must have Unit J in it, or have that trigger taken out of the file. After it, check that the trigger is there. Its first run deletes the accounts that waited.

### The database's own time limits (`time_limits`)

The database ends a query after 30 seconds, and a transaction that does nothing after 2 minutes. Every version of the Worker runs under them, so going back needs nothing here. A migration that needs longer says so after its `BEGIN`: `SET LOCAL statement_timeout = '10min';`. If something that has to finish is being cut off, `tests/scripts/rollback/time_limits.sql` takes the limits away for new connections, as a second migration or by hand with the owner's word.

### If a migration stops on its lock

Every migration since Slice 8 waits 5 seconds for a table that is in use and then gives up. The deploy stops there and the Worker isn't touched. Prisma's log doesn't name the cause: it says `current transaction is aborted, commands ignored until end of transaction block`. Rehearsed on a local Postgres with Slice 9's files on 2026-12-23.

**Nothing of that file is in the database**, because each file is one transaction. Files before it in the same deploy are in, and stay. But Prisma keeps the file as failed, and every later deploy refuses until someone says it was undone.

1. Check that none of the tables the file creates is there. If one is, stop: something else went wrong.
2. See what held the lock, in `pg_stat_activity`. Wait for it to end. Accounts are deleted at 09:17 UTC each day and other jobs run on the hour, so keep away from both.
3. With the owner's word, because it writes to the live database, run this from the commit that was being deployed:

   ```sh
   pnpm exec prisma migrate resolve --rolled-back "$MIGRATION_FOLDER"
   ```

4. Run the deploy again. It starts with that file and goes on with those after it.

Never mark the file as applied, and never run its rollback file: there is nothing to roll back.

### Historical preview measurement (2026-12-12)

Done on `ruken-preview` (never production) from a cloud session with the scoped Cloudflare token, wrangler 4.173.1, timed with `date`:

- 22:37:30 UTC, `wrangler rollback` (from the app at PR 86 `cada220` back to the catalogue at PR 83 `172f2e3`): the command took **2.6 s**, and the preview's main address served the older version **2.9 s** after the command started (polled every half second until its page changed).
- A first run the other way (22:32:45 UTC, to PR 86 `752a05a`) took 2.1 s for the command and 2.9 s until served.
- Afterwards the preview's main address was put back on the placeholder page (`wrangler deploy -c cloudflare/preview/wrangler.jsonc`); the version it showed before (2026-12-04) was no longer kept. Pull request previews (`pr-<number>` aliases) were not affected, and the Worker's secrets were unchanged.

The production rollback adds the GitHub runner's start and the `/health` check to those seconds.

**A Worker from before `PlayCame` doesn't delete it with an account**, which the Privacy page promises. After such a rollback is over, delete what it left, with the owner's word for that write: `DELETE FROM "PlayCame" WHERE "sessionId" IN (SELECT s.id FROM "PlaySession" s JOIN "User" u ON u.id = s."userId" WHERE u.status = 'deleted')`.

## Data: the second copies

Neon can go back only as far as its history, and it is one company with one account. So there are second copies, in Cloudflare's bucket `ruken-backups`:

| What | Made by | When | Kept |
|---|---|---|---|
| `db/<time>.dump.age`: the whole database, locked with the backup key | `.github/workflows/backup.yml`, which puts each copy back into an empty database and compares every table before it stores it | Once a day, from 07:41 UTC. GitHub can start it hours late or not at all, so there are three more tries, until 17:41. `db-done` says when the last one was read back the same | 12 days. Nothing can change or delete one in its first 11 |
| `files/…`: the games' files, clips and pictures | the `ruken-backup` Worker (`cloudflare/backup/`) | Every six hours | While the file is on Ruken |
| `was/<day>/…`: files that were deleted or replaced | the same Worker | Every six hours | 12 days |

So at worst a day of the database and six hours of files are lost. The hourly report tells the owner through Sentry when a copy is more than 30 hours old.

What is locked away because it could harm a child (`locked/`) is never copied, and a copy from before it was locked, with everything made from it, is deleted by the next run. The backup key is the GitHub secret `BACKUP_KEY`, and the owner has it in their password manager. Without it nobody can open a database copy.

**The bucket's own rules**, set by hand on 2026-12-31: a lock on `db/` for 11 days; `db/` and `was/` deleted after 12 days, which Cloudflare can take a day more for, unfinished uploads after 1. The bucket has no public address. Read them with `npx wrangler r2 bucket lock list ruken-backups` and `npx wrangler r2 bucket lifecycle list ruken-backups`.

While the copy is made it holds a light lock on every table. A deploy with a migration in those minutes stops at its lock, and works when it is run again. When every one of more than a hundred files seems gone, the Worker sets nothing aside and its copies count as late. If that was meant, delete `files/` from `ruken-backups`.

### Try a copy (any time; it touches nothing live)

On the owner's computer, with an empty Postgres of the live database's version:

```sh
npx wrangler r2 object get "ruken-backups/db/$COPY" --remote --file copy.dump.age
age --decrypt --identity "$KEY_FILE" --output copy.dump copy.dump.age
pg_restore --exit-on-error --no-owner --no-privileges --dbname "$EMPTY_LOCAL_DATABASE" copy.dump
```

Delete `copy.dump` and that database afterwards: they hold everyone's details.

### Put the live database back from a copy

Only when Neon can't do it (below), and only with the owner's word for that restore, by name.

1. Delete both cron triggers of `ruken` in Cloudflare, and don't deploy until the end: a deploy puts them back.
2. Make a new, empty Neon database. Never restore over the live one: it may still hold what the copy lacks.
3. Restore the copy into it as above, and compare the newest rows with what is known. The database's own time limits aren't in a copy, and Prisma thinks they are set: run the `migration.sql` of `time_limits` in `prisma/migrations` on it by hand.
4. Point the Hyperdrive setting `ruken-db` and the secret `DIRECT_DATABASE_URL` at it. Keep Hyperdrive's caching off, as it is now: Ruken reads what it has just written.
5. **Delete again what people deleted since the copy.** Accounts that were closed for good after it are back. Their ids are in the old database if it can still be read. If it can't, tell the owner, since the Privacy page promises they are gone.
6. Copy over newer `ChildSafetyCase` rows if the old database can be read, check `/health`, then add the triggers back.

### Put files back

Copy `files/<key>`, or the newest `was/<day>/<key>`, to `<key>` in `ruken-games` with `wrangler r2 object get` and `put`. Check first that the file wasn't taken down on purpose.

### If an account is lost

- **GitHub**: the code is on every computer that has it. Deploys can run by hand with `wrangler deploy --env production`.
- **Neon**: the copies above.
- **Cloudflare**: the site, the files and both second copies are there, so this is the one loss that these copies don't cover. Every account must have two ways to sign in, and its recovery codes kept offline.

## Data: the Neon database

Neon point-in-time restore. The restore window is the Neon project's history retention: **21600 seconds (6 hours)**, read from `history_retention_seconds` with the owner's command below on 2026-12-12 at 22:26 UTC (one project, `ruken`). That was the limit then. A restore discards later writes from the active branch. Read it again before relying on it; the plan can change it:

```sh
npx neonctl projects list --output json | jq '(.projects? // .)[] | {name, history_retention_seconds}'
```

neonctl is signed in on the owner's computer, and cloud sessions cannot reach Postgres, so a session runs these there through Remote Control, never by handing them to the owner. Restoring production is a write of real data (lane 3): it needs the owner's word for that restore, by name.

1. Pick the moment, in UTC, just before the bad change (the deploy's run time, or the migration's time in `_prisma_migrations`).
2. Find the production branch's name: `npx neonctl branches list --project-id "$NEON_PROJECT_ID"`.
3. **Pause the jobs first.** In Cloudflare, open **Workers & Pages**, **ruken**, **Settings**, and delete the cron triggers `0 * * * *` and `17 9 * * *`. Don't deploy until step 5 is done: a deploy puts it back. The daily job deletes files of games that the database knows nothing of, so after a restore that is every copy which came after `RESTORE_UTC`. The hourly one deletes each copy of locked words that no child-safety case points to, and the restored database doesn't have the cases that came after `RESTORE_UTC`. Those copies are evidence, and nothing can bring them back.
4. Set `PRODUCTION_BRANCH` and `RESTORE_UTC` (ISO UTC ending in Z) from steps 1 and 2. Restore in place, keeping the current state as a backup branch:

   ```sh
   npx neonctl branches restore "$PRODUCTION_BRANCH" "^self@$RESTORE_UTC" --preserve-under-name "${PRODUCTION_BRANCH}_before_restore" --project-id "$NEON_PROJECT_ID"
   ```

5. Copy the `ChildSafetyCase` rows that the backup branch has and the restored one doesn't into the restored one, and count both again. Only then add the cron trigger `0 * * * *` back.
6. Check: `/health` on the workers.dev address says ok, and the next deploy's own `prisma migrate status` step finds nothing unexpected. If code was rolled back too, its `rollback` job's `/health` check is that check.
7. Once the restore is confirmed good, add the cron trigger `17 9 * * *` back, as from then on files that only the backup branch knows are deleted. Money and accounts that are due to be deleted wait until then too. After that the backup branch can be deleted; until then it is the way back from the restore itself.

The preview branch (`preview`, schema only) holds only test data and is never restored: the next preview run migrates and seeds it again (`pnpm seed:preview`, idempotent).
