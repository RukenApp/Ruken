# Slice 10a, getting ready: working notes

Notes for the revision of `2026-12-22-slice-10a-creators-design.md`. They go away once that file says all of this. Read against `t3/slice10-joined-two` at `b0b12823` and `t3/ai-looks-h19` at `cffaf563`.

## Decided for the revision

- **The check.** Our AI's look is the foundation: one more kind, `fan_clip`, in `src/features/looks/`, with the port `Looker`. The spec's own `ClipJudge` goes. Fine is shown, bad is sent back, possible harm to a child is locked. What the AI isn't sure of is sent back too, until the owner says a person may look. That person is one small unit on `AiFlag` and the cards staff already have, behind one switch.
- **Fast.** When a clip's sizes are made, the encoder's object asks the app for that one clip's look at once, as `cloudflare/worker.ts` asks for its jobs. No page has to stay open. The hourly job is the fallback. Two lines (`LINES = 2`) and not one, so makers always have the third container. The upload starts as soon as a clip is picked and goes on while the words are written.
- **When the look can't run** (switched off, or its month's money is gone), posting says so before the upload.
- **The original** is kept until the check is over, and deleted once the clip is passed or sent back. Possible harm locks the original, or the largest size when it is gone.
- **Harm** goes through `src/features/childsafety/` (`openCase`, `quarantine`, `lockTaken`, `settleCases`, `returning`), with `fan_clip` in `SafetyKind`. `locked` has a way out: the owner says it isn't harm. `POST_LOCK_SINCE` keeps it shut until the Privacy page names fan clips.
- **Approvals dropped**: a person's look at each new channel, the tick at posting (a line of words instead), a new creator's first clip. Kept: everyone who shares a studio's money agrees to a creator pool.
- **Gates** follow `…_SINCE` with an `…Open(root)`, one value each: clips, streams, Twitch's player, who brought a player, the pool.
- **Playing now** goes in `src/features/play/`, which has the beats. Two tables of one key each, `GamePulse` (on) and `FanClipsOff` (off), so nothing about a person is kept and no page has to name them.
- **Ruken's own games**: no row of who brought a player, no pool, always free, and with no account once that is built.
- **Tables**: `CreatorCheck` goes (`AiLook`, `AiCall`, `AiFlag` and the record have it). Three migrations after `20261226090500`: clips, streams, plays and pay. Each lane has its own schema file, rollback and rehearsal.
- **mediabunny** 1.66.8: MPL-2.0, no packages of its own at run time, takes only what is used. Not approved. The trial and the way without it get a section.

## Lanes

- A, clips and streams on the server: database, folder and gates, files, encoder lines, posts, the look, the lock, leaving, reports, streams' database and port, linking, on air; the person's look last.
- B, what people see: Playing now (server, then screens), words, posts in the feed (server), creator studio, posting, posts in the feed (screen), game page, profile, streams in the feed, inbox.
- C, money: the sums, database, the pool's question, who brought a player, the final month, refunds and payday, holds, leaving, the pool's page, What you earned, staff's rooms, seed.
- First three to hand out: A's database, Playing now on the server, the sums. None shares a file with another.

## Limits to write down

- At 100 clips a day of 60 seconds the looks cost about $18 of the month's $25, so the owner's limit has to move or the day's 100 does.
- Our AI can't hear music, and no matching service is chosen yet. Both are the owner's before clips open.
