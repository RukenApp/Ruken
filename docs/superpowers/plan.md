# Ruken plan

The one plan for Ruken. We stick to it.

- 2026-12-05 16:32 UTC, owner: "let's have one master plan document and we stick to it". This file is that document. It holds the roadmap by slice, the work queue, the mockup topics, every feature and where it is built, and the database work the game page needs. Nothing else is a plan: the spec (`docs/superpowers/specs/2026-12-04-ruken-fresh-start-design.md`) holds the approved design, the why behind each choice, and the owner's quoted answers, and points here for what gets built when.
- 2026-12-04 22:03 UTC, owner: "I'm looking for a detailed roadmap by slice with already completed tasks marked off, we stick to plan relentlessly".
- 2026-12-05 07:47 UTC, owner: "Let's bring back our v1 plan to build everything we said we would, our issue was we didn't mockup beforehand." So every feature V1 approved is in this plan, and **no feature is built before its screens are mocked up and the owner has looked at them**, one mockup page per topic. Where V1 and a newer owner decision differ, the newer decision stands and the line says so.

Sections: 1. Roadmap by slice. 2. Queue. 3. Mockup topics. 3a. Screens the drawn pages open that aren't drawn yet. 4. Every feature, by topic. 5. Game page data V1's database lacks. 6. After public launch, and not yet placed. 7. Asked later, not now.

## 1. Roadmap by slice

**Where we are (2026-12-19 UTC, main `fda26d2`):** the mockups are done (all 14 topics drawn; mockup steps 0 to 4 signed off, the last the staff portal and money on 2026-12-12 06:41 UTC); the component and architecture map is merged (PR 72); the component library is approved (2026-12-12 13:48 UTC: B1 PR 78, B2 PR 79, B3 PR 80; rules wrap-up PR 84). **Slice 1: Base is built** (every unit merged plus review fixes PR 98, workflow migration PR 97, and kit v22 PR 99; walk rerun PASS PR 91, design round PASS PR 93; owner's walk still to come). **Slice 2: Feed is built** across all eight units plus the iPad preview walk and mockup-parity fixes (spec PR 100, A PR 101, C PR 102, B PR 103, D PR 104, E PR 105, H PR 106, G PR 107, F PR 108, walk/parity PR 110), with owner iPad preview approval and independent code and visual design reviews passing. The production clip conversion and worker switchover still need run credentials.

**Slice 3: Accounts and play is built.** The [spec](specs/2026-12-17-slice-3-accounts-and-play-design.md) and all nine units merged on `main` at `626458e`.

**Slice 4 Makers is merged (A–N).** The [makers spec](specs/2026-12-19-slice-4-makers-design.md) covers units A through N. The CLI and local MCP server use the maker API. Publishing the package still needs owner approval.

**Slice 5 Actions and social.** The [spec](specs/2026-12-19-slice-5-actions-and-social-design.md) and Units A–L merged in PRs #139, #140, #142–#160. Slice 5b Units A–L merged. Slice 6 Units A–I are complete. See the [cutover record](cutover.md#what-happened).

Ticked means done and checked. Work follows this list in order, and nothing gets skipped. A step is done when: a journey test drives it the way a person would and passes on all four layouts (tablet portrait, phone portrait, phone landscape, desktop landscape) plus 360 by 640, on Chromium and on Safari's engine; and it covers the four edge cases (leaving mid-request, slow or failed network, small phone, Safari). A slice ends when all its steps are done. Where the starter prompt sets its own acceptance-criteria format, that format wins.

**Slice 0: Design (the spec)**
- [x] Map the old repos and what the new app depends on
- [x] 0. Keep the database and CLI; RukenPrivate stays open; RukenApp archived at launch
- [x] 1. Scope: core loop, account to play, phone and password, web form plus CLI, offline groundwork, learned feed, submission ported
- [x] 2. Who it's for; takes over ruken.io once the core loop is steady
- [x] 3. Screens: redesigned in glass, Play opens in place, maker page, every old feed button, three tabs with sends, You page, legal pages ported, share opens the clip, design order
- [x] 4. Data: live Neon, change freely, old site offline now
- [x] 5. API: /api/v1 and the PRIVATE contract kept
- [x] 6. Hosting: same stack, auto deploy after green, preview per PR
- [x] 7. Video: MP4 in a few sizes, Auto only, muted until one tap
- [x] 8. Testing: Mac runners for Safari, public repo, state waits
- [x] 9. Edge cases: offline feed, 360-wide phones, leaving mid-request, slow network
- [x] 10. How work runs: the starter prompt's rules
- [x] 11. Architecture and patterns
- [x] Strict critique (29 gaps, `2026-12-04-spec-critique.md`); product gaps answered on cards 22:16 to 22:29 UTC; factual gaps filled (sources, infrastructure, migrations, sign-in library, re-encode, schema, criteria, contracts)
- [x] Outside services: PostHog EU (analytics), Sentry (errors); kept our own: encoder, sign-in
- [x] Second strict critique (`2026-12-04-spec-critique-2.md`): 16 gaps, 14 fixed, 2 answered on cards (free play for signed-in people, Share signed out)
- [x] Component library on Bits UI + Storybook, gamepad layer ported; reference rule (Linktree, Reels, Game Pass)
- [x] Owner approves the spec (card, 2026-12-04 22:35 UTC)

**Setup (new Claude project, task 1)**
- [x] Take ruken.io offline: Worker `ruken-offline` serves Back soon since 22:11 UTC
- [x] Stop RukenApp's deploys from taking ruken.io back (deploy workflow off; found already off on 2026-12-04, `history.md`)
- [x] New Claude project and new public repo, from the starter prompt on mcthaydt-website (now `RukenApp/Ruken`)
- [x] This spec committed as the repo's first content (PR 1, 2026-12-04)

**Mockups (task 2)**
- [x] Feed, tablet portrait: directions to pick from (A picked, 23:06 UTC)
- [x] Feed: phone portrait, phone landscape, desktop landscape (Feed approved, 2026-12-06 00:41 UTC)
- [x] Clip grown into the game, with its glass bar (`play.html`, approved)
- [x] Maker page, You page, sign-in and sign-up (with birth date), the offline note, the Share sheet with friends' faces, the taste sheet, the consent notice (now the one profile page, signed off 2026-12-11 18:02 UTC, and `sheets.html`)
- [x] Done when: 2 to 3 directions for the feed at tablet portrait; then each screen at all four layouts in the picked direction; the owner's pick for each screen is written into section 3 of the spec
- [x] Every V1 feature mocked up before its slice is built, one mockup page per topic (owner, 2026-12-05 07:47 UTC): the 14 topics in section 3 of this plan; mockup steps 0 to 4 signed off (Studio 2026-12-11 20:31 UTC, ruken.io 2026-12-12 03:47 UTC, staff portal and money 06:41 UTC)
- [x] Maker studio drawn next, after the game page (owner, 2026-12-05 16:32 UTC): where makers edit the game page's text, store extras, achievements and what's new, and look after talks (section 3, topic 7; signed off 2026-12-11 20:31 UTC)
- [x] The component and architecture map of every page, made on Fable (owner, 2026-12-11 18:05 UTC): `docs/superpowers/map/` (PR 72)

**Component library (task 3, before any feature is built)**
2026-12-04 22:30 UTC, owner: "Build the component library before developing as well, we need to have much more consistency next iteration".
2026-12-04 22:33 UTC, owner (card): **built on Bits UI** (headless Svelte components: the behaviour, keyboard and focus) **with Storybook** as the browsable catalogue. Ruken adds only the glass look and the gamepad layer.
Approved 2026-12-12 13:48 UTC (owner: "yes to the components"), from its screens page: B1 PR 78, B2 PR 79, B3 PR 80; the rules wrap-up PR 84. Small findings left are in the follow-up list (section 2).
- [x] Design tokens from the picked mockups (glass, colours, type, spacing, radii, motion) in one file
- [x] Every building block the screens use: glass panel, glass button (primary, plain, danger), round icon button, tab bar, bottom nav, sheet, tile (game, maker), clip frame, text field, phone field, birth-date field, toggle, chip, note (offline, error), spinner with an end, consent notice
- [x] Gamepad and keyboard on every block (owner, 22:33 UTC): Bits UI gives keyboard and focus; the old `src/lib/pad-focus.ts`, `pad-moves.ts` and `gamepad.ts` are ported on top, so the D-pad or stick moves the same focus ring, A presses, B goes back, and the shoulders switch tabs, as Xbox Game Pass does. The catalogue tests each block with both
- [x] Each block shown in every state (rest, pressed, focus, disabled, loading, failed) at all four layouts, in Storybook
- [x] Rule enforced by lint: screens build only from the library; no raw colours, sizes or glass values outside the tokens file
- [x] Done when: the owner has looked through the catalogue and said yes

**Slice 1: Base** (built, not yet done: the owner's walk is still to come. Spec and plan `docs/superpowers/specs/2026-12-12-slice-1-base-design.md`, PR 82 merged 2026-12-12 14:08 UTC. Units, all merged: W words per language, PR 83 (18:23 UTC); A CI, preview, deploy and uptime workflows, PR 85 (17:57 UTC); B the app on the Worker, PR 86 (22:12 UTC); D preview seed and rollback, PRs 88 (23:29 UTC) and 90 (2026-12-13 00:10 UTC); C analytics, Sentry, Privacy and Cookies, PR 89 (00:27 UTC); the walk's fixes, PR 92 (02:01 UTC). Slice end: walk PASS on rerun at d4b9fd8 (PR 91), design round PASS at d4b9fd8 (PR 93). The steps below are ticked as built; the slice is done after the owner's walk.)
- [x] SvelteKit app on the `ruken` Worker, with Hyperdrive, R2, Media and the encoder bound (composition root)
- [x] prisma/ copied in unchanged; the app connects to Neon
- [x] Uses task 3's tokens and library; fonts served from the app
- [x] CI: lint, typecheck, unit tests, Chromium on Linux, Safari engine on Mac; four layouts plus 360 by 640
- [x] Preview per PR; deploy after green on main
- [x] PostHog (EU) wired behind the consent yes; Sentry on browser and Worker; Privacy and Cookies pages name both
- [x] Test kit: state-wait helpers, one wait budget, the shared phone fixture
- [x] Preview seed: a script puts a few test games, clips and accounts into the preview database on each preview
- [x] Rollback written down: `wrangler rollback` for code; Neon restore for data (restore window of the plan checked)
- [x] Every word on every screen, text and email comes from one words file per language, never typed into the code, so a new language is one new file; a test fails when a screen has a word outside the file; dates, times, numbers and prices follow the player's language and country (owner, 2026-12-05 17:24 UTC: the entire app easy to translate)

**Slice 2: Feed** (watching, signed out)
- [x] First-open cue (Sound button pulse replaced text hints per 2026-12-06 owner decision); up to 5 upright and 5 wide clips per game, taking turns (PR 103, PR 105, PR 108)
- [x] Feed page state machine and stable item ids; endless Fresh tab across shuffled rounds (PR 103, PR 108, PR 110)
- [ ] Game page data V1's database lacks (section 5): up to 5 upright and 5 wide clips per game read path landed in PR 103; game pictures table deferred to Slice 3 per 2026-12-17 decision
- [x] Ranker port: private strategy over `PRIVATE`, public fallback (PR 101, PR 103)
- [x] Clip player: MP4 size picker (Auto), muted until one tap, playback state machine (PR 105, PR 108)
- [x] Encoder makes MP4s in a few sizes with no start gap (PR 102)
- [ ] One-off job re-encodes every existing clip to MP4; HLS files removed after (`scripts/reencode-clips.ts` built and verified locally/CI in PR 106; live production `encode` and `clean-hls` await two owner approvals)
- [x] Shared link opens that clip at the top of the feed (PR 108)
- [x] Offline: keep loaded clips, "No connection" note with Try again (PR 108)
- [x] Search (PR 107, PR 110)
- [ ] RukenPrivate's worker type check pointed at the new repo (moved here from Setup: contract files landed in PR 101; `RukenApp/RukenPrivate` workflow switchover PR and deploy await owner approval)

**Slice 3: Accounts and play**

The checks below cover the merged implementation and preview flows (spec PR 111). Previews use fake providers and `ruken-preview-games`. Production fails closed without live credentials. Gates 3–4 still cover live Didit and Coinflow accounts, secrets and the first production `ruken-games` deploy. The workflow skips that deploy without `GAMES_ROUTE`.

- [x] V1 text code, "What should friends call you?" and About you with birthday, country and state (PR 118), name, phone and password changes (PR 120), and screenshot and video labels on thumbnails (owner, 2026-12-05 07:47 UTC, PR 117). A deleted maker's live games stay up under Ruken (owner, 2026-12-06 19:29 UTC, PR 115, PR 120). Slice 4 will prefer the studio when another owner remains.
- [x] Sign up and sign in by phone and password, including existing accounts. Sign-up asks for a birth date and refuses under-13s (PR 113, PR 115, PR 118).
- [x] One list opens sign-up only where Coinflow takes payments and Twilio Verify texts arrive. The US and Canada are open. Australia and New Zealand (owner, 2026-12-27) and Japan (owner, 2026-12-29) are open to people 18 and up, with an email. In Japan nobody sends or gets a question to a maker or an Owner's note on a change, so any new private message stays off there too. Elsewhere, show "Ruken isn't open in your country yet" and "Tell me when" (owner, 2026-12-05 17:24 UTC, PR 115, PR 118).
- [x] The 18+ check uses a Didit workflow for face age estimation, banned-face search and full ID fallback for borderline results. Live checks need the configured workflow and credentials (PR 115, PR 117). The owner chose the free plan first and kept Twilio Verify for sign-in codes (2026-12-11 19:19–19:23 UTC).
- [x] The cookie notice saves choices and gates telemetry (PR 116).
- [x] The clip grows into a sandboxed game from the games Worker. The R tab drags along either edge and opens the Play card (PR 114, PR 121).
- [x] The bento game page opens from a feed clip or the Play card and includes an achievements tile (PR 117, PR 121).
- [x] Game page data includes pictures, about, what's new, release date, controls, players, languages, genres, moods, achievements and who earned them. The tile shows what a game offers until games report awards in Slice 9 (PR 113, PR 117).
- [x] Loading screens cover Ruken opening and a game getting ready (PR 116, PR 121).
- [x] Membership at $0 takes players through Join, Pay and You're a member inside Ruken (owner, 2026-12-05 09:05 UTC). Production checkout stays closed even with credentials until Coinflow's $0 sandbox check passes (PR 113, PR 119).
- [x] Signed-out Play resumes the chosen game after sign-in and, if needed, joining (PR 118, PR 119, PR 121).
- [x] Reset a password by text (PR 115, PR 118).
- [x] The You page includes name, phone, password, computers and sign-out (PR 115, PR 118, PR 120).
- [x] `/api/v1` sign-in and me have CLI contract tests (PR 115).
- [x] Delete my account starts a 14-day wait before the daily purge job removes personal details (PR 115, PR 120).
- [x] A parent can allow or turn off a teen's learned feed through a texted link (PR 115, PR 116, PR 118).

**Slice 4: Makers**
- [x] As V1: the new questions (about, genre, tags, languages, players, servers, good to know, 3 to 10 screenshots, up to 5 clips of each shape at 15 to 60 seconds, age calculated from the content answers); a new maker's three steps; the page editor one question at a time with social icons and Wada themes; Sent back, Accepted and the acceptance rate; decision day with weekly seats; a live game's rooms and changes held for review; a maker's numbers and the played-this-week switch; test videos; the CLI and `npx ruken mcp` doing everything the browser does; Report this page
- [x] Game page data V1's database lacks (section 5): the game's own colours (Make it yours)
- [x] Submission flow ported (new game, questions, check, agreement, take off, throw away, GitHub connect, and the maker page editor `/make/page` with links and take-down), restyled in glass
- [x] The "plays offline?" question, plus the file scan flagged to staff; file list with sizes stored
- [x] Staff review before a game goes live (ported), and Report a game
- [x] `/api/v1` games, GitHub, agreement, media, appearance, numbers, playtesters and maker pages with CLI and MCP contract tests
- [x] Maker page: links and game tiles
- [x] You page: My games for makers
- [x] Make it yours: the maker's own colours, title font and banner on their game page
- [x] Playtests, as V1 (spec section 3, 00:10 UTC): Ask to playtest, the maker's Playtesters page with invite link, Let them play and Stop; playtesters play free until Ruken opens

**Slice 4b: Studios, versions, and the rest of Studio** (the drawn Studio pages Slice 4 put off, [section 14.2 of its spec](specs/2026-12-19-slice-4-makers-design.md#142-scope-rulings-planmd-rows-tagged-slice-4-that-lines-112123-do-not-name); this list was missing until 2026-12-27, when the owner said "Do the 4b skipped actions". It runs beside Slice 11.5)

Four pieces can be built side by side now. The other four wait for the piece named on their line. The picture of record is `studio.html`.
- [x] **A. Studios with several people**: its team (`#team`), the invite and saying yes to it (`#joinstudio`), Owner and Can see numbers, switching and starting another studio (`#games.switchp`), leaving and handing over (`.leavep`), and a deleted maker's studio going to someone else on its team first. Then who is on the team on the studio's public page, and `studios`, `team` and `invites` in the terminal. A studio is an account of its own that nobody signs in to, and a person's own page stays theirs. The rooms on the studio's own page (`#studiohome`) come with G, which gives it more than the team. The owner said yes to its Privacy lines on 2026-12-27, and it is open from that day (`STUDIOS_SINCE`). A studio Ruken paused tells its Owners why and lets them ask for another look, and what a page saves names the studio it was opened for. Someone is made an Owner only on the site, never from the terminal. An Owner moves a game they already have into their studio (`/studio/move`), for good, unless Ruken is checking it, took it down, or it has made money. Left for later: moving a game that has made money, naming whoever had a game when its clip or picture went up in a child safety case (the record's `game.move` lines say who; before `POST_LOCK_SINCE` is set), saying who shares a studio's money before money opens, and the staff money rooms asking about the presser's studios too, as every other staff room does
- [ ] **B. Files and versions** (now): a .zip from your computer (`#q-files.zip`, `#r-version`), then every version you sent with go back and go forward (`#versions`). `files ./game.zip` and `versions`
- [x] **C. Try it first, and the guides** (PR 337): the try link for the team and playtesters with its bar (`#preview`, game page `#soon.trylink`), the short guide, and the engine guides for custom web, Godot, Unity, Unreal, GameMaker and Bevy. A studio's Owners open it too
- [ ] **D. Deeper numbers** (now): from the feed to playing, each clip, coming back, where players came from, what they played on, countries, and the spreadsheet (`#r-numbers`). A group under 10 is never shown. New things Ruken keeps wait for the owner's yes to their Privacy lines before production keeps them
- [x] **E. Languages**: the game's page and store in other languages, drafted by AI, looked over by the maker line by line and then checked by a person at Ruken (`#langs`, `#langcheck`). `languages` in the terminal. The AI stays off in production until the owner's Gate 3 yes, so until then makers write each line. Left for later: the one line in the feed, and updates older than the three newest
- [x] **F. An Owner's OK** (after A): the Can edit role, a change waiting for an Owner, saying yes or sending it back (`#okchange`). `changes` in the terminal. [Its design](specs/2026-12-28-slice-4b-owners-ok-design.md). The owner said yes to its Privacy lines on 2026-12-28, and it is open from that day (`EDITORS_SINCE`)
- [x] **G. History, keys and notices** (after F): every change with See it and Undo (`#history`), AI helpers and keys with a role, and sending from GitHub by itself (`#agent`, which also needs B), and What we tell you about (`#notify`). `history`, `keys` and `notices`. History and keys are built. The owner said yes to their Privacy lines on 2026-12-28, and they are open from that day (`HISTORY_SINCE`). [Their design](specs/2026-12-28-slice-4b-history-and-keys-design.md). What we tell you about is built ([its design](specs/2026-12-28-slice-4b-notices-design.md)) and open from 2026-12-28, the day of the owner's yes to its Privacy lines (`NOTICES_SINCE`). It sends emails; the drawn texts come with the paid sign-up for texts
- [x] **H. Versions players pick from** (after B): the Uncensored version and any other, each with its own files, name and age answers (`#q-files.edition`, `#versions.editions`, game page `#ruken.editions`). `picks` in the terminal. [Its design](specs/2026-12-28-slice-4b-versions-players-pick-design.md). Left for later: going back to an older copy of one version, numbers for each version, and taking down one version alone

Not part of it: bundles, sales, prices by country, engine packages and saves on every device, which Slice 9 ruled out; the verified tick, which is Gate 3.

**Slice 5: Actions, Followed, sends, Your turn**
- [x] As V1: follow a game; Your games (Continue, recently played, hours, what you own, your wishlist); Your feed (`/me/feed`); Report on reviews, replies and talks
- [x] Game page data V1's database lacks (section 5): player reviews (a new name, since V1's `GameReview` is the staff review); talks with replies; reports on reviews and replies
- [x] Commands with ids: Like, Save, Repost, Share, More or less like this
- [x] Follow a maker; Followed tab
- [x] Send a game to a friend; Your turn tab, with Remove confirmed by the server
- [x] Sideways swipe between tabs; equal-size top bar items
- [x] You page: saved, liked and sent games
- [x] Wishlist, as V1: a game not out yet shows Wishlist in place of Play on the feed and its game page; its release date shows on the game page only
- [x] Reviews: write one, the glance in the Play card, the full list with star bars, sorting and Helpful votes on the game page

**Slice 6: ruken.io switch** (was Launch; the public launch is slice 12)
- [x] As V1: the About page for players and makers, and How the feed works
- [x] About, Terms, Privacy, Cookies and Help ported in glass
- [x] Every journey passes on all four layouts, Chromium and Safari, with no flakes
- [x] ruken.io switches to the new app; the CLI works again
- [x] RukenAppV1 archived with #508, #512 and #514–#517 open. #513 merged before archive.

**Slice 7: People** (V1 apps spec, Player pages and Friends)
- [x] A player's own page like a maker's (photo, banner, links, sections they arrange); under-18 pages friends only
- [x] What friends are playing, played and earned, each switchable
- [x] Block, mute and restrict, and the People list; Report on every person and page (reports on people are section 5 data)
- [x] Settings: People, Video quality (V1 video quality spec)
- [x] Search finds members too, not only games and makers (player pages exist since the profile page, owner 2026-12-06 18:21 UTC)
- [x] Block, mute, restrict and Report from a member's page

PRs #194–#212 and Unit M close Slice 7. At handoff, `main` was green and the live checks for https://ruken.io confirmed the 308 redirect, HSTS, RKN branding and expiry of V1's `rk_consent`. Gate 3 deferred verified ticks, automatic picture, banner and link checks, video banners and the Spotify song. The owner read and approved the new Cookies and Privacy lines on 2026-12-28 (Gate 6), and both dates have moved.

**Slice 8: Staff** (V1 main design 5.5, roadmap slice 4, AI review)
- [x] Admin portal: staff sign-in with an authenticator app, staff roles, one superadmin (the owner; owner, 2026-12-12 04:47 UTC) with Leads who run the team day to day, every staff action recorded. It is the only place the owner signs in for daily work, and every job can be handed to hired staff (owner, 04:44 UTC): an Owner room (only-you items, who does what, away mode, every outside service and the AI's spend), a new hire's first week (practice on past cases, then a second person checks), and How we do it pages, which the Owner and Leads keep up by hand until the writing AI is on
- [x] Review queue on screens, and asks to look again: once for each decision, answered by someone who didn't make it unless nobody else on staff may
- [ ] An AI looks at each game first and turns down only the obvious noes; a person plays every game that gets in (owner, 2026-12-22, in place of "AI plays each game and says yes or no"). The finding, the send-back and its switch are built and off on the live site. Nothing plays a game yet: Gate 3
- [ ] Staff AI (owner, 2026-12-12 04:42 UTC): Google's Gemini Decisions API makes the quick yes/no calls with a how-sure score (games, fan clips, pictures and links, sorting reports); the Claude API writes (morning brief, Ask box, account summaries, drafted answers). Read only: every question is recorded. It acts alone only in the safe direction: it may hide a clearly bad post until a person looks (owner cards, 04:41-04:42 UTC), and send back an obvious no. The ports, the findings, the hide, the limit, the weekly checks and the Ask box are built and off on the live site; each vendor is a Gate 3 card
- [x] One Help person may refund one membership payment alone, and a second one asks Money (owner card, 2026-12-12 04:42 UTC). The rule and its screens are built. Slice 9 gives the money back, with a made-up provider on previews and off on the live site
- [x] Reports queue; take down a game or page, suspend an account, remove a review, each with a reason sent to the maker
- [x] Links checked by Ruken's own rules before anyone else sees them; one that breaks a rule waits for a person
- [ ] Photos and banners looked at by a picture check. They show at once, with no approval (owner, 2026-12-22), anyone can report a page, and staff can lock a picture that could harm a child. The check itself, and an unsafe-sites list for links, are Gate 3 cards

PRs #203 to #276 and Unit M close Slice 8. No vendor is switched on. The AI, picture and link checks have their ports, and Gate 3 has the cards: the quick-call AI, the writing AI, a picture check, an unsafe-sites list, a text on a new staff sign-in, and Didit for verified ticks. The last two are not built. The owner read the Privacy lines of Slices 7 and 8 together and approved them on 2026-12-28 (Gate 6). They are on the page, with new words for the live lines that were no longer true. Two of them, harm to a child and who reads a question to a maker, went up in corrected words with a yes of their own (`owner-rules.md`, 2026-12-28). The [hand-back list](specs/2026-12-21-slice-8-staff-design.md#gate-6-hand-back-for-the-owner) still says what the How we decide page can't say yet.

**Public pages** (owner, 2026-12-22: "make it the new landing page, do this at the same time as our plan"; its own track beside Slice 8, in small PRs; [spec](specs/2026-12-22-public-pages-design.md))
- [ ] Units 1 to 8: one frame for every page read before signing in; How we choose, For makers, How makers are paid, About, News and Press kit; the new Home on `/` as one small last step; the old landing taken away
- [x] Unit 9: a smaller cookie notice, on the public pages
- [ ] Units 10, 11 and R: game links with their own title and picture, How we decide (after Slice 8 F and M), a truer `Ready in`
- [ ] Units N1, N2, 12 and 13, before Ruken's own first game is out: play it with no sign-in, games by kind, and one of them leading Home

**AI moderation** (owner, 2026-12-23: "can all posted text, picture, and video go through AI moderating?", then "yes to Gemini, $25 a month is fine"; its own track after Slice 8, off until the owner presses it; [spec](specs/2026-12-23-ai-moderation-design.md))
- [ ] Before anything is sent: the owner's own steps, with ready words, on [their page](owner-ai-moderation.md): OpenAI's written answer, a mail address on `ruken.io`, the applications to match known child-abuse pictures, and the key (Gate 3). Then the Privacy lines (Gate 6). The owner said yes to OpenAI on 2026-12-23, as Google's terms bar sites that under-18s are likely to use
- [ ] Units A to C and K: the hard $25 stop, the checker behind one port, a look in the background after each post, and the made-up examples
- [ ] Units D to F and I: what staff see and the three switches; hiding clearly bad posts; names, lines and links; help messages, for harm to a child and scams only
- [ ] Units H, G, J1 and J2: possible harm to a child first; pictures and banners; a clip's stills and speech; games' clips and pictures. Fan clips' part is Slice 10a's
- [ ] Unit L, and on: a first period of at least 28 days where the AI only lists, apart from possible harm to a child. Then the owner may let it hide

**Slice 9: Store** (V1 makers' sales; owner, 2026-12-05 07:47 UTC: "we have dlc and subscriptions")
- [x] The store on the game page: DLC, and subscriptions (in V1, a season pass bought once, never renewing)
- [x] The buy card from the game page, from Extras while playing, or opened by the game; back in the game with it unlocked
- [x] Making an extra on one short form; staff check it, playing to see it unlocks
- [x] Game page data V1's database lacks (section 5): store extras (DLC and season passes), purchases and who owns what; the way a game reports an achievement
- [x] Ruken hooks: achievements (the way a game reports one), stats, anonymous player analytics for makers (events, shown in Numbers and never for a group under 10), and the buy card request, from one script; an achievement shows "New" instead of a percent until about 50 players have played (owner, 2026-12-05)
- [x] Cancel and join again; no refunds for extras or season passes, only for Ruken membership (owner, 2026-12-05 08:55 UTC)
- [x] Membership in the profile's Settings: what you have, cancel, join again, the membership refund

A tick here means written and joined on one branch. **Nothing of Slice 9 is on `main` or live yet, and its joined tests haven't passed.** What still waits:
- **The tests:** the whole suite on the joined branch, in both browsers and at the four layouts, with axe, and then the design reviews of the new screens.
- **The legal wording:** the owner hasn't read the new Privacy and Cookies lines. Until they are live, production keeps no achievement, stat or event, and no maker there can send an achievement for a check.
- **Real payments:** nobody can buy in production and no player sees a store there. Real money for extras, a paid membership and its refunds need the owner's one paid-launch card (Gate 3). Before the first sale the Terms and the maker agreement need their selling lines (Gate 6).
- **The Slice 9 end:** the fresh walk, the design round and the owner's own walk.

**Slice 10: Maker money** (V1 roadmap slice 5, money model)
- [x] Splits: who shares a studio's money and in what shares (by studio, as the mockup draws it, not by game). Asking, the public page and the Privacy line are shut in production by one gate, `SHARES_SINCE`, until the owner gives the day. After Units F1 and D3 are joined, F1's Money page places D3's `ShareAsks` first and one `SharesCard` for each studio, and the journey finds the ask from the Studio's home. In the join with Unit J, `hasMoney()` keeps E1's version, which counts any share in someone else's studio, and `accounts.ts` keeps what E1 and D2 changed
- [x] The ledger, the members' pool by play time, monthly statements: half of every membership goes into that pool; Ruken keeps 30% of each extras sale (owner, 2026-12-11 19:33 UTC)
- [x] Connect your bank, what you're owed, payouts through Coinflow ($25 minimum; to a bank where Coinflow pays out, else USDC to a wallet; owner card 2026-12-05 17:25 UTC), the staff money screens with a second person
- [x] The public split page and questions about a line
- [x] Bring a fan: a maker who brings a new member gets half of that member's makers' share for the member's first 12 months, whatever they play (V1 promise, back by owner card 2026-12-12 02:54 UTC; on the landing's maker page band)
- [x] Money held as USDC in the middle; Ruken and each maker pick how they cash out: cash to a bank or USDC to a wallet (owner, 2026-12-06 20:20 and 20:55 UTC; bank or USDC only, no Bitcoin or Solana, 2026-12-12 04:59 UTC). Crypto payments stay. How it works is looked into when this slice starts, not before (owner: "no research now")
- [x] Ruken's own money on the staff side: how the business is doing (money in, Ruken's share, what's owed to makers and creators, payouts, Ruken's cash-out) (owner, 2026-12-06 21:28 UTC)
- [x] The money screens (drawn 2026-12-12, mockup step 4): add a bank or a crypto wallet through Coinflow, the tax form, one month's statement, the public split page, a question about a line, the cash-out choice; statements final on the 10th, paid on the 15th from $25

A tick here means built, and shut. **No money moves anywhere: nothing of Slice 10 is on `main`, and in production Coinflow's three doors are `off` in the code, so every money page there answers `404`.** What still waits:
- **The tests:** the whole suite on the joined branch, in both browsers and at the four layouts, with axe, and then the design reviews of the new screens.
- **The owner:** the first page of `docs/superpowers/owner-money-read.md`, and the questions and words behind it. The Privacy lines there are proposals until then, and no legal date moves before.
- **Real money:** the contract with Coinflow, who files the tax forms, and a first small payout, each with the owner's own yes (section 15 of the spec).
- **The Slice 10 end:** the fresh walk, the design round and the owner's own walk.

**Slice 10a: Creators** (owner, 2026-12-06 20:50 to 21:09 UTC; drawn too early in commit `fb90f54` and taken out again; drawn again on 2026-12-11 except creator pay, see topic 14)

The ticks cover code on the joined branch. All production gates remain shut. Payments and payouts are off. [The feature map](features.md#creators-slice-10a) lists the journeys.

- [x] Names used everywhere: game makers are **makers**, players are **members**, people who post fan clips or stream Ruken games live are **creators** (owner, 20:50 UTC)
- [x] The + button in the menu bar opens Studio, which holds both the Maker studio (games) and the Creator studio (fan clips, linked streams, what you earned) (owner, 2026-12-06 21:24 UTC)
- [x] Fan clips: any member can post a clip of any game (owner's card, 20:52 UTC). Uploads only: the creator uploads a clip they edited, and Ruken makes it small and fast to load; no in-game "save the last 30 seconds" (owner, 20:54 UTC)
- [x] Each fan clip is checked before anyone else sees it (owner's card, 20:52 UTC); the creator hears in their inbox when it passes or is sent back; reports on fan clips go to the reports queue (slice 8)
- [x] A maker can turn fan clips off for their game (owner's card, 20:52 UTC); a member posting a clip of that game is told plainly and can't post it
- [x] Fan clips in the feed: the creator leads, the game's maker shows under it, and Play still opens the game
- [x] Linked Twitch and Kick channels in Creator studio and the feed. Watch here asks first for Twitch. Kick opens on its own site. Play opens the game (owner, 20:48 UTC)
- [x] The creator's profile: their fan clips, their linked streams, and a "live now" mark while they stream
- [x] The game page shows fan clips and live streams of the game
- [x] Creator pay is calculated from the maker's cut, only when the maker allows it: the maker sets how much of their money goes to creators (an engagement pool) and how it splits between clip makers and streamers (owner, 20:54 UTC); the maker's studio room for it, with its numbers; the creator's "what you earned"; payouts on slice 10's rails
- [x] The "playing now" pulse: a small pulse icon and how many people are playing now, beside the game's name in the feed; the maker decides if it shows (owner, 20:54 UTC)
- [ ] Run the joined Postgres, Chromium and WebKit suites, finish design and code review, and merge after Slice 10.

**Slice 11: Texts and help** (V1 texts not email, help chat)
- [ ] Free work first ([spec](specs/2026-12-25-slice-11-texts-help-apps-design.md)). Everything below is built and tested without spending, except Claude for the help chat. The carrier registration (A2P 10DLC), the Apple and Google accounts and Windows signing move to a paid step after launch, once Ruken has users and the owner has an EIN (owner, 2026-12-25 20:14 UTC; this replaces the 2026-12-06 21:35 UTC order)
- [ ] Every notice by text with one link at most, STOP honoured; notices a person turns on (new DLC, playtest invite, membership renews)
- [x] The help chat on Help and in the inbox: Claude Haiku answers, a person takes over
- [ ] The help chat by text, which waits with the carrier registration
- [x] Wishlisters told the game is out; playtests end (moved here from Slice 12: owner, 2026-12-25 20:24 UTC)

**Slice 11.5: End-to-end suite, visual audit, then the refactor** (owner, 2026-12-25 20:23 and 20:25 UTC)
- [ ] End-to-end tests over every feature
- [ ] A visual audit of every screen against its mockup. Each looks as identical as possible, unless it can't be made to
- [ ] A whole-codebase refactor audit, then the refactors. The audit is done (2026-12-29). Nothing people see changes. The refactors, in order:
  - [x] The Worker starts with only what every request needs, and colour sets are worked out when first asked for (`staff.hook.ts`, `creators.hook.ts`, `once.ts`)
  - [x] One layout for all code, by Prettier (owner's yes to the new tool: 2026-12-29). `pnpm format` lays code out and `pnpm lint` checks it; `.prettierignore` lists what keeps its own layout
  - [x] One guard for where a request came from, who is signed in and what may be cached (`src/lib/server/from-here.ts`). A rule fails when an address under `api/` or `staff/` that changes something doesn't stand behind it
  - [x] One helper for what screens send (`src/lib/send.ts`), its time limit (`timedFetch` and `fetchWithin` in `src/lib/machines/budget.ts`) and what a staff press came to (`src/features/staff/answer.ts`)
  - [x] The biggest repositories (accounts, games, looks, profiles) are `store/` folders, which `repository.ts` passes on. No file in them is over 430 lines, and only the repository imports them
  - [x] The longest functions are one part for each kind of thing they did. ESLint refuses a function with more than 30 paths (`complexity` in `eslint.config.js`)
  - [x] The rules of sign-up, the feed's buttons and keys, and the play page are plain code with their own tests (`getting-in.ts`, `presses.ts`, `rest.ts`, `told.ts`)
  - [x] No files that load each other in a circle, and a rule that refuses one. Every frame has a sandbox, the Twitch player's too

**Slice 11.6: Ruken in seven more languages** (owner, 2026-12-27 21:17 UTC; before public launch. It was in section 6 until then)

Spanish (`es`), Brazilian Portuguese (`pt-BR`), Japanese (`ja`), Korean (`ko`), Simplified Chinese (`zh-Hans`), French (`fr`) and Russian (`ru`) beside English. Brazilian and Simplified are our reading; the owner may say otherwise. This is Ruken's own words. A maker's game page in other languages is Slice 4b's Languages piece.

Slice 4b's pieces are listed in PR #340, and the audit fixes are the shared causes and the high findings of Slice 11.5's visual audit.

Setup, in six pieces. A, B, D and E can run beside each other now. C waits for team studios (Slice 4b's piece A), which changes the same accounts files. F waits for Slice 4b, which changes the same games files.
- [x] **A. Load one language.** The server knows every language and reads one when the first request for it comes (`every.ts`), so more languages don't slow its start. A browser has English, and fetches the page's own language before it draws anything (`loading.ts`, from `init` in `hooks.client.ts`), so a new language adds nothing to a page in English. All of a language comes at once, 98 KB (Spanish) to 121 KB (Russian) in about 40 files, and within 5 seconds, or the page goes on in English. Measured on 2026-12-29 on slow 4G: the feed is loaded in 5.0 to 5.1 seconds in Spanish, Japanese and Russian, and 3.5 in English. The server has drawn the page in the language before that, so only presses wait. Fetching only the folders a page needs would win most of it back, if that wait turns out to matter. `<html lang>` says the page's language. The request's language is settled once, by `languageOfRequest`: `pt-PT` gets `pt-BR`, `zh-CN` gets `zh-Hans`, and `zh-TW` or `zh-HK` goes on to the person's next language. A folder's `index.ts` is now three lines around `wordsIn`
- [x] **B. Grammar.** `countsIn` (`src/lib/words/counts.ts`) gives a number the form its language has for it. `n === 1` in `en.ts` is right for English: another language's file writes its own functions with `countsIn`. A count that arrives already written also brings its number. `agoIn` says "2 days ago" in any language, and each language brings its own "just now". `common.sentence` ends a line with the language's own full stop. Country names in sign-up and Settings come in the person's language. `pt-BR` keeps its own dates and prices beside a US address
- [x] **C. The language someone picked, kept on their account.** Picking one saves it, and a new device starts with it. Texts, emails and the account notices use the language of the person who gets them (`speak` that language first: a request reads only its own), and so does the code text where Twilio allows it. Today the notice for a changed phone or email calls `pickWords()` with no language, and the subjects are typed in English in `text-words.ts`. A text in Russian, Japanese, Korean or Chinese holds 70 letters instead of 160, so each is worded short or counted as two. An additive migration. The owner said yes to its Privacy line on 2026-12-28 without seeing the words. They are: "The language you picked. We keep it with your account, so Ruken, our emails and our texts use it wherever you sign in. We delete it with your account." The piece shows the owner these words when it is ready
- [x] **D. Room and letters.** Staff and legal pages stay in English, so they say `lang="en"`. Our two fonts hold Latin letters only, so Japanese, Korean and Chinese use the device's own fonts, picked by language (`src/lib/ui/letters.css`), with nothing more to download; Russian falls to Georgia and the device's font, which hold it. Lines break properly in Japanese, Korean and Chinese. A made-up long language in the catalogue (`&long` in a story's address, `.storybook/long-words.ts`) shows what spills, overlaps or is cut at each size, 360x640 first. `tests/stories/long-words.pw.ts` walks every story in it and fails on whatever isn't so in English
- [x] **E. Checks and a word list.** The [word list](languages.md) has Ruken's own words (clip, feed, maker, Your turn) and the tone, for each language. `tests/lib/words/translations.test.ts` fails when a translation leaves out a name, number or link its English has, is left in English, or uses another word than the list's. Nobody fluent checks a language (owner, 2026-12-28), so this piece makes the checks that stand in for them, below
- [x] **F. What the server answers.** The rules look words up as they answer (`asked` and `inAsked`, `src/lib/words/asked.ts`), in the language of whoever asked, which the server says for each request (`src/lib/server/answering.ts`). Staff rooms, `/api/v1`, the command line and jobs stay in English, and so does what is kept for others to read, such as what a picture is of and why files were refused (`refusalFor` says that one again in the reader's language). Left: a maker can name a version with another language's word for "Everyone", as only their own and English are kept from them. The lines a game's own address answers with, such as a link that ran out (`play/gate.ts`), are in English

Then the languages, once Slice 4b, the audit fixes and A, B, D and E are in `main` (C and F before the first one goes live). All seven together, in one go, before public launch (owner, 2026-12-27 21:51 UTC). They were written side by side and go in together, in one pull request, so the full checks run once. If one runs into trouble, Spanish, Brazilian Portuguese and Japanese are the ones launch can't go without. About 25,000 words each. A language doesn't wait for a country to open: anyone who can use Ruken can pick it.
- [x] Spanish
- [x] Brazilian Portuguese
- [x] Japanese
- [x] French
- [x] Korean
- [x] Simplified Chinese
- [x] Russian

Rules for this slice:
- The staff rooms stay in English (`staff`, `moneydesk`, `creatordesk`, `helpdesk`): with no file for a language, a folder already falls back to English.
- Terms, Privacy and Cookies (`legal`) stay in English until the owner approves how a translation is worded and which version counts. The cookie choices (`CookieChoices.svelte`) take their words from `legal` too, so they stay English with it.
- Once a language is in, a new English word needs its translation in the same pull request, because a missing word fails the type check.
- Moderation AI hides a post only in a language that passed its test ([AI moderation spec](specs/2026-12-23-ai-moderation-design.md)). In any other it lists the post for a person.

How a language is checked, since no fluent speaker will (owner, 2026-12-28 20:33 UTC). All of it passes before the language goes live:
1. A second AI reader, not the one that translated, turns each line back into English without seeing the original. Lines whose meaning moved are written again.
2. A third reads the language on its own, as someone who speaks it: is it natural, simple, one tone, and the same word for the same thing everywhere.
3. The lines about money, safety, age, blocking and deleting an account get both readings twice, and each one is compared with the English by hand.
4. The tests of piece E, and every screen in the language at each size, 360x640 first.

Some mistakes will still get through. A wrong line someone tells Help about is fixed as any other bug. No language waits for a lawyer (owner, 2026-12-27 21:47 UTC).

**Slice 12: Apps and public launch** (the website first; the carriers and the app stores come after, once there are users: owner, 2026-12-25 20:14 UTC)
- [x] Invites and the wait list for the private beta, which comes before public launch (owner, 2026-12-29 15:43 UTC): [design](specs/2026-12-29-private-beta-invites-design.md)
- [x] The private beta open (owner, 2026-12-30 16:08 UTC): [how it runs, and how to turn it off](private-beta.md). [Staff commands](staff-commands.md)
- [ ] Phone apps (Capacitor) and computer apps (Tauri) from the same screens; App Store, Google Play and Ruken's own download; buying through each store, 10% higher where a store takes a cut; restore purchases; push; links that open in the app; feature switches
- [ ] Every V1 feature above live and checked
- [ ] Slice 11.6's languages live


After public launch, and what is not yet placed: section 6.

## 2. Queue

The work list, in roadmap order. The coordinator reads it on every wake and starts the next item whose wait is met whenever a writer place is free. One line per item: what it is, its lane, what it waits on, and where it stands (waiting, building, in review, merged). A slice's rows end with its slice-end row (Slice end in `staged-path`), written with the slice's first row, so the slice end starts from the queue like any item. When a pull request merges, its line is marked merged here and the roadmap steps it finished are ticked in section 1. No slice starts before the mockups of its topics are approved (section 3).

| Item | Lane | Waits on | Status |
|---|---|---|---|
| Setup: kit, spec, CI gate, hooks, preview placeholder, scheduled tasks (task 1) | 2 | owner's repo commands | merged ([PR 1](https://github.com/RukenApp/Ruken/pull/1)) |
| Mockups of the player screens, tablet portrait first (task 2, section 1) | 1 | setup merged | done (folded into the topic pages below) |
| Component library on Bits UI + Storybook, with the gamepad layer (task 3) | 2 | owner's mockup picks | merged and approved 2026-12-12 13:48 UTC (B1 PR 78, B2 PR 79, B3 PR 80; wrap-up PR 84) |
| Slice 1: Base (Worker, prisma copied, CI matrix, previews, deploy, PostHog, Sentry, test kit, seed, rollback) | 3 | component library approved | built, not yet done: plan [PR 82](https://github.com/RukenApp/Ruken/pull/82); W [PR 83](https://github.com/RukenApp/Ruken/pull/83), A [PR 85](https://github.com/RukenApp/Ruken/pull/85), B [PR 86](https://github.com/RukenApp/Ruken/pull/86), D [PR 88](https://github.com/RukenApp/Ruken/pull/88) and [PR 90](https://github.com/RukenApp/Ruken/pull/90), C [PR 89](https://github.com/RukenApp/Ruken/pull/89), walk fixes [PR 92](https://github.com/RukenApp/Ruken/pull/92) all merged; done after the owner's walk |
| Slice 1 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 1 merged | under way: walk PASS on rerun ([PR 91](https://github.com/RukenApp/Ruken/pull/91)), design round PASS ([PR 93](https://github.com/RukenApp/Ruken/pull/93)); retrospective written ([audit](audits/2026-12-13-slice-1-retrospective.md)); the screens page and the owner's walk to come |
| Slice 2: Feed, signed out (spec, ranker port, MP4 player, encoder to MP4, re-encode script, share link, offline, search, mockup parity) | 3 | slice 1 merged | built, not yet done: spec [PR 100](https://github.com/RukenApp/Ruken/pull/100), A [PR 101](https://github.com/RukenApp/Ruken/pull/101), C [PR 102](https://github.com/RukenApp/Ruken/pull/102), B [PR 103](https://github.com/RukenApp/Ruken/pull/103), D [PR 104](https://github.com/RukenApp/Ruken/pull/104), E [PR 105](https://github.com/RukenApp/Ruken/pull/105), H [PR 106](https://github.com/RukenApp/Ruken/pull/106), G [PR 107](https://github.com/RukenApp/Ruken/pull/107), F [PR 108](https://github.com/RukenApp/Ruken/pull/108), walk and mockup parity [PR 110](https://github.com/RukenApp/Ruken/pull/110) all merged (`main` `4b5e427`); production re-encode/clean-hls and RukenPrivate switchover remain |
| Slice 2 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 2 merged | under way: independent code and rendered Chromium/WebKit mockup parity reviews passed and owner approved PR 110 preview to merge and deploy; production re-encode/clean-hls and RukenPrivate switchover remain |
| RukenPrivate's worker type check pointed at the new repo (spec setup step) | 3 | slice 2 brings ranker.ts, public-ranker.ts, lib/clock.ts, lib/random.ts | ready for owner approval (contract files landed in [PR 101](https://github.com/RukenApp/Ruken/pull/101), `/healthz/feed` in [PR 103](https://github.com/RukenApp/Ruken/pull/103)) |
| Slice 3: Accounts and play (Play card, game page and $0 membership) | 3 | slice 2 merged | [PR 111](https://github.com/RukenApp/Ruken/pull/111) and all nine units merged on `main` at `626458e` (A PR 113, C PR 114, B PR 115, D PR 116, E PR 118, G PR 119, F PR 117, I PR 120, H PR 121). Live services remain behind Gates 3–4. |
| Slice 3 end: end-to-end walk, design round, screens page and retrospective | 1 | slice 3 merged | All nine units merged on `main` at `626458e`. [Lessons recorded](history.md#slice-3-accounts-and-play). The [standing instruction](owner-rules.md) keeps internal reviews and lets Slice 4 start without waiting for the owner's walk or Gate 5. |
| Slice 4: Makers (submission port, review, /api/v1 games, Make it yours, playtests, game page data) | 3 | slice 3 merged | A–N merged |
| Slice 4 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 4 merged | waiting |
| Slice 4b: Studios, versions, and the rest of Studio (pieces A to H, section 1) | 3 | A to D: nothing. E: B's .zip part. F: A. G: F and B. H: B | A building |
| Slice 5: Actions, Followed, sends, Your turn, wishlist, reviews, talks | 3 | slice 4 merged | A–L merged (PRs #139, #140, #142–#160) |
| Slice 5 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 5 merged | waiting |
| Slice 5b: Inbox and notices | 3 | slice 5 merged | Merged. The [spec](specs/2026-12-20-slice-5b-inbox-and-notices-design.md) landed in #170 and Units A–K in #171, #173–#174, #176–#179, #181–#184. Unit L closes the slice with Privacy, seed verification and the feature map. Shipped Inbox, menu bell, What pings you, `Tell my followers`, talks shared with friends, wishlist out-now notices and inbox footer, `Get help from <maker>` in the Studio inbox |
| Slice 6: ruken.io switch (legal pages, ruken.io switch, RukenApp archived) | 3 | Slice 5b merged, owner waived the 20-run CI count | Units A–I complete. A–G #162–#169, H #189, pre-switch fix #190, post-switch fixes #191–#192 and [Unit I closeout](cutover.md#what-happened). |
| Slice 6 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 6 merged | waiting |
| Mockups of every V1 feature, one page per topic (14 topics, section 3); each topic is done before its slice starts; the screens still to draw are in section 3a | 1 | nothing; runs beside the build | done: all 14 topics drawn; mockup steps 0 to 4 signed off, the last the staff portal and money on 2026-12-12 06:41 UTC |
| Slice 7: People (player pages, friends' activity, block, mute, restrict, settings) | 3 | slice 6 merged; Social, and You, library and settings mockups approved | merged (#194–#212 and Unit M) |
| Slice 7 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 7 merged | waiting |
| Slice 8: Staff (admin portal, authenticator sign-in, AI review and appeals, reports queue, image and link checks) | 3 | slice 7 merged; Staff mockups approved | Spec #203. Units: A #216–#220, #223; B #215, #224, #227; C #229, #230; D #241–#243; E #247, #248, #253; F #254, #264–#266; G #233, #236; H #238, #239, #255; I #268–#271; K #244, #258, #267; L #272; then J #274–#276, and M last. |
| Slice 8 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 8 merged | waiting |
| Public pages: the new front page and the pages for makers ([spec](specs/2026-12-22-public-pages-design.md)) | 3 | Unit 1: Slice 8 F1 and H4 merged. Unit 2: the owner's rules on who checks a game (`t3/ai-first-look`) merged | spec written; mockup approved 2026-12-22 |
| Slice 9: Store (DLC and subscriptions on the game page, buy card, Extras while playing, Ruken hooks and achievements, cancel, membership refunds only) | 3 | slice 8 merged; Store mockups approved | written and joined on one branch, not merged: the joined tests come first ([spec](specs/2026-12-22-slice-9-store-design.md)) |
| Slice 9 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 9 merged | waiting |
| Slice 10: Maker money (splits, ledger, pool, statements, bank, payouts) | 3 | slice 9 merged; Maker money mockups approved | waiting |
| Slice 10 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 10 merged | waiting |
| Slice 10a: Creators (fan clips, live streams, creator pay, the playing-now pulse) | 3 | slice 10 merged; Creators mockups approved | written and joined behind shut gates; full verification and merge pending |
| Slice 10a end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 10a merged | waiting |
| Slice 11: Texts and help (notices by text, help chat, wishlisters told, playtests end) | 3 | slice 10 merged; Texts mockups approved | building |
| Slice 11 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 11 merged | waiting |
| Slice 11.5: End-to-end suite, visual audit, then the refactor | 2 | slice 11 merged | waiting |
| Slice 11.6 setup: A one language per page, B grammar, D room and letters, E checks and a word list | 3 | nothing | A, B, D and E built |
| Slice 11.6 C: the picked language kept on the account | 3 | Slice 4b's team studios merged; nothing else: the owner said yes to its Privacy line on 2026-12-28 | built |
| Slice 11.6 F: what the server answers, in the person's language | 3 | Slice 4b merged | built |
| Slice 11.6 languages: `fr`, `es`, `pt-BR`, `ja`, `ko`, `zh-Hans`, `ru` | 3 | Slice 4b, the audit fixes, and 11.6 A, B, D and E merged | built |
| Slice 12: Apps and public launch (phone and computer apps, store purchases, push, the website; carriers and app stores come after) | 3 | slice 11.5 merged; Apps mockups approved | waiting |
| Slice 12 end: a fresh end-to-end walk, one design round, the screens page once, the owner's own walk, then the retrospective (kit v20, `staged-path` Slice end) | 1 | slice 12 merged | waiting |

### Follow-up list

Minor review findings: they work but a look, a word or a rough edge is off (`REVIEW.md`, Tags). One line each: what, where, from which pull request. Built when that file is next touched, or as one small pull request when the list grows long. They never hold a pull request.

Resolved from PR 80 in Slice 3. PR 116 keeps focus inside `CookiesNotice` when views swap. PR 117 keeps focus in `MediaViewer` at either end, handles arrow keys while buttons have focus and enlarges `MediaStrip` thumbnails on narrow phones.

| Finding | Where | From |
|---|---|---|
| While Ruken is 18+, someone under 18 who is also paused, or is already leaving, has no Download my details: their page stands first | `src/hooks.server.ts`, `src/features/pages/HeldPage.svelte` | 393 |
| Delete my account on `/held` and `/locked` says nothing when the account has a staff role, which can't be deleted: it comes back to the same page | `src/routes/{held,locked}/+page.server.ts` | 393 |
| ReportCard: words typed under Something else are lost on Close, with no "Leave without saving?" | `src/lib/ui/ReportCard.svelte` | PR 80 |
| ClipPlayer: turning the screen while paused starts the clip; a file error while paused stays paused | `src/lib/ui/ClipPlayer.svelte` | PR 80 |
| ShareCard: a picked friend outside the first five has no face on the first view | `src/lib/ui/ShareCard.svelte` | PR 80 |
| Stories: shared cards' first `data-state` is the Card's; PersonRow saving and didn't save say follow; no story for GameTile Live, MessageBubble from the helper or staff, Banner with a video, BuyCard storeSheet | `src/stories/` | PR 80 |
| MessageBox's comment says done empties the box; `live.pw.ts` has its own 15 second wait | `src/lib/ui/MessageBox.svelte`, `tests/stories/live.pw.ts` | PR 80 |
| Review skill's Important says "breaks a criterion", REVIEW.md says "a criterion's behaviour": align the words | `.claude/skills/review/SKILL.md` | PR 81 |
| Size journey measures gzip of the bodies (about 54 KB), not bytes on the wire (about 57 KB); count wire bytes (both are far under 150 KB) | size journey, `tests/` | Slice 1 test kit critic (2) |
| Spec text: "32 migrations" should read 31 (V1 has 31); the adapter line says 10.x, B uses adapter-cloudflare 8.0.4 (10.x no longer reads `wrangler.jsonc`) | `docs/superpowers/specs/2026-12-12-slice-1-base-design.md` | Slice 1 build |
| Sized runs ignore a rename's old name; add the old path of each rename to the changed files | `.github/workflows/ci.yml` sizing step | PR 85 |
| `.assetsignore` is appended to rather than written whole; write the whole file | `.assetsignore` build step | PR 85 |
| this-repo skill's CI lines are stale: name the journeys, postgres, deploy and uptime jobs, and "stories (webkit)" is now 6 pieces like Chromium | `.claude/skills/this-repo/SKILL.md` | PR 85, PR 88 |
| verify skill still says there is nothing to start; fill it with this repo's run steps (Node 24, local Postgres, `build:app`, `wrangler dev`, seed with `CLOUDFLARE_API_TOKEN` unset); lane 1 alone | `.claude/skills/verify/SKILL.md` | PR 86, Slice 1 walk |
| One preview database (the Neon preview branch) is shared by every PR, and the seed refuses any database holding a non-test account, so real accounts there will block it once slice 3 lets people sign in on previews; decide at slice 3: a branch per PR, or wipe or skip real accounts | seed, preview workflow | PR 85, unit D |
| `format.ts` `release()`: only US English gets "CST" (its 24-hour minutes are fixed) | `src/lib/words/format.ts` | PR 83 |
| `languageOf` skips language files named like `es-419.ts`; widen the name rule when such a language is added | `src/lib/words/languages.ts` | PR 83 |
| `typedWords` lets through a one-word lowercase prop (`label="save"`), and words set in a markup event handler; add a case for each | words tests | PR 83 recheck |
| The offline screen is 4 px too tall | offline screen | PR 86 |
| A streamed load would find its per-request database connection already closed; close after the stream ends | `src/hooks.server.ts` | PR 86 |
| NoConnectionCard's sideways look changed; show it on the slice-end screens page | `src/lib/ui/NoConnectionCard.svelte` | PR 86 |
| At 640x360 (outside the matrix) the Still card scrolls 20 px inside itself | `src/lib/ui/NoConnectionCard.svelte` | PR 86 |
| Frame reaches into AppShell's internal `.shell > .front`; give AppShell a prop or slot instead | `src/features/shell/Frame.svelte`, `AppShell.svelte` | PR 86 |
| Flaky record: name the cause "race condition" | `docs/superpowers/flaky/2026-12-12-postgres-connection-count-lag.md`, the count test | PR 86 |
| Deploy guard: when `_prisma_migrations` exists but is empty, every migration counts as new and `migrate deploy` runs against existing tables; stop instead when nothing is applied yet but the schema has tables | `.github/workflows/deploy.yml` | Slice 1 build |
| Rollback to the Dec 4 placeholder failed "Version not found" (Cloudflare no longer keeps it); the runbook should name a version Cloudflare still holds | `docs/` rollback runbook | unit D |
| rollback.md jq filter: older neonctl prints a bare array, 9.15.5 prints `{"projects": [...]}`; use `jq '(.projects? // .)[] \| {name, history_retention_seconds}'` | rollback runbook | PR 90 |
| Record what `CLOUDFLARE_PREVIEW_TOKEN` can do: since 2026-12-13 01:08 UTC it has R2 Storage Edit account-wide, so seed uploads work in CI. Cloudflare offers no per-bucket scope for this token type, so its R2 part stays account-wide; narrow only what can be narrowed (its Workers part) and write the scope down | this-repo skill, Cloudflare token | PR 88, PR 90 |
| A 6-byte probe object `clips/seedprobe/none.txt` is left in `ruken-preview-games`; delete it with the next R2 clean-up (an R2 delete: lane 3, the owner's word) | R2 `ruken-preview-games` | PR 90 |
| Nits: the "refuses before it connects" test runs under bun while the workflow uses node; PR body said 395 tests, CI ran 397 | seed test | PR 90 |
| Preview release tag is the merge commit, not the PR head | preview workflow, Sentry release | PR 89 |
| `sentry-trace` meta tags are emitted but unused | Sentry setup | PR 89 |
| Dates follow each language's format via Intl (en "December 11, 2026"), not `site.html`'s "11 December" (lead's ruling); revisit only if the owner says | reading pages | PR 89 legal critic, round 1 |
| Closed. The menu bell opens Inbox and the Language button opens the language picker | menu bar, Language | Slice 1 walk |
| A tap before the page's script starts does nothing (seen once, production Chromium) | app start | Slice 1 walk rerun |
| Design 4: check whether the centred Saved toast covers words at 360 and 1440 | bare page toast place, `Frame.svelte` | PR 93 |
| Design 6: switch small print is 14 px (mockup 16 on 22.4) and part headings are smaller than drawn; set the small print to the body size and line, heading step is the lead's call | `src/lib/ui/Switch.svelte`, long-read headings | PR 93 |
| Preview job: the migrate and seed step fails when the Neon Free preview compute is suspended (P1001 on :5432); wait out the compute waking with a connect timeout and its own clear error, so an idle preview database doesn't fail a PR | preview workflow, migrate and seed step | PR 95, 02:58 to 04:13 UTC 12-13 |
| Reviewer-miss replay for Slice 1 (not run at the retrospective, usage): replay the walk's 3 misses (help card never mounted, WebKit chip, bare 404) against the reviewer prompt in a fresh session | `REVIEW.md`, retrospective lesson 4 | Slice 1 retrospective |
| Design 9: the Privacy page's "Our texts" link was left out; add it when the texts page exists | `src/routes/(public)/privacy/+page.svelte` | PR 93, PR 89 |
| PR 96 nits: the "box that scrolls the element" comment now sits over `scrollsItself`; sideways tested only at 844x390, not 640x360 or 568x320 | `src/lib/pad/pad-focus.ts`, `tests/stories/pad.pw.ts` | PR 96 |
| Design nits: one-word last lines (`text-wrap: pretty` on card and message lines); at 360 the pad ring on Gamepad help touches Language; WebKit's heavier shadow under the pad picture; top-row title white where the mockup draws it sage | audit nits 10 to 13 | PR 93 |
| `dockerEncoder().close()` clears `container` but leaves `encode` set; clear `encode = undefined` on close | `scripts/reencode-clips.ts` | PR 106 |
| `More ways` card title wraps to 2 lines next to `LanguageButton` at `360px` width | `src/lib/ui/Card.svelte` | PR 110 design review |
| Minor Unit G `SearchPage` surface styling vs `#search` mockup (field fill/outline, Blank/Failed icon discs, Failed Try again fill, Follow/card styling on maker rows) | `src/features/feed/SearchPage.svelte` | PR 107, PR 110 design review |
| `Card, done` scrolls by `2px` (`294/292`) at `844x320` | `src/lib/ui/Card.svelte` | PR 110 design review |
| Show `w.undoFailed` instead of `w.failed` when wishlist Undo fails | `LibraryScreen.svelte` | PR 154 |
| Check `opener.isConnected &&` before `opener.closest("dialog[open]")` | `GamePageScreen.svelte` | PR 153 |
| Keep phone portrait sort chips in one sideways-scrolling row with a fade mask instead of wrapping to two rows | `TalkList.svelte` | PR 158 |
| Add the mockup intro and an empty state with Share or Start a talk as the main action | `SocialRoom.svelte` | PR 159 |
| Show the invite failure beside the friend whose invite failed | `PlaytestersRoom.svelte` | PR 159 |
| Add missing state stories and limit wrapper height for standalone `glance *` stories | `Studio.stories.svelte`, `Playtests.stories.svelte`, `Reviews.stories.svelte` | PR 157, PR 159 |
| Check the automated textarea and button overlap warning at 360x640, 360x540 and 844x320 and fix any overlap | `PostReport.svelte` | Slice 5 design reviews |
| Move dialog Tab wrap into Card and fix gamepad scrolling that skips fixed-position elements | `Card.svelte`, `pad-focus.ts` | Slice 5 reviews |
| Reconcile the numeric `?offset=` input with the base64 `next` returned for talks | `src/routes/api/v1/games/[game]/talks/+server.ts:6-14` | Slice 5 |
| Match the gold tint of `.draft` to `.dband` | `src/features/pages/LongRead.svelte:109` | Slice 6 |
| Review the three-line heading at 1440×900 | `src/features/pages/landing/LandingHero.svelte:72` | Slice 6 |
| Check for a double view count on bare links | `src/routes/(missing)/[bare=bare]/+page.server.ts:8` | Slice 6 |
| Require `back.day !== null` alongside `back.errors === shown.errors && back.analytics === shown.analytics` to detect blocked cookies even when turning off the last switch | `src/features/pages/CookieChoices.svelte:38` | Neon review of #191 |
| Check the JSON body for `--also /health` | `scripts/smoke.ts:92` | Slice 6 |
| Check the nonbreaking hyphen (U+2011) in Wi‑Fi | `src/lib/words/gethelp/en.ts:8` | Slice 5b |
| Have `destination()` return `"/inbox"` after sign-in from the feed bell | `src/features/feed/share.ts:22` | Slice 5b |
| Add a MenuBar story with `current="inbox"` and `inboxNew={3}` | `src/stories/Frame.stories.svelte:36` | Slice 5b |
| Check scrolling at 200% on short screens and leave room for focus rings | `src/features/inbox/AlertsPage.svelte:66,69,74` | Slice 5b |
| Include `report_outcome` in the shared Ready list | `src/stories/Inbox.stories.svelte:55` | Slice 5b |
| Review “Share this talk” against the post title in the share sheet | `src/features/talks/TalkThread.svelte:138` | Slice 5b |
| Investigate the brief change in `revealed` | `src/routes/g/[slug]/+page.svelte:73` | Slice 5b |
| Set `photo` in the answered story so `<Face>` renders | `src/stories/GetHelp.stories.svelte:15` | Slice 5b |
| Check footer stacking for long maker names at 844×390 | `src/lib/ui/Tile.svelte:47` | Slice 5b |
| Replace synthetic captures with real catalogue games before public launch | `src/features/pages/landing/art/{feed,game,play,maker-page,pad}.jpg` | Gate 6 |
| Get owner sign-off on the linked 3×2 hero wall | `src/features/pages/landing/LandingHero.svelte:56-57` | Gate 6 |
| Reserve room for the tick at 360px | `ChoiceList` | Slice 7 B |
| Narrow the axe scan on `/feed` to the relevant controls | `video-quality.pw.ts` | Slice 7 B |
| Test readable `getItem` with a throwing `setItem` | Video quality storage tests | Slice 7 B |
| Scope `countedReplies` to the page with `AND t.id = ANY(${page}::text[])` | `src/features/talks/repository.ts:46` | Slice 7 D |
| Revisit `.pload`, `.pfail`, the review row, tab widths, count links and the 1440px layout. Add a story with one failed tab | Member page and stories | Slice 7 E, Opus review |
| Dim the picker and crop frame during `banner-busy`. Cap the banner height on short landscape screens | Banner editor | Slice 7 F |
| Lock direct menu saves with `busy` | `PersonMenu.svelte:62` | Slice 7 G |
| Make body scrolling obvious on a sideways phone in `person-failed` | Person menu | Slice 7 G |
| Reconcile the spec and mockup for the blocked page’s ⋯ and heading, mute toast wording and `ReportCard` footer toggle | Person menu and report | Slice 7 G |
| Check the sliver of header above sticky `.rk-tabs` after scrolling on a sideways phone | People list | Slice 7 H |
| Compare the `Switch` row tile styling with `#sfriends` | What friends see | Slice 7 I |
| Keep the shared `Card` header in view when scrolling at 360×640 and 844×390 | `FollowsCard` review | Slice 7 J |
| Remove the checkmark beside Try again after a failed Follow | `PersonRow` | Pre-existing, Slice 7 J |
| A write that the store finishes only after its transaction ran out can land late. If the picture was kept out meanwhile, its file is back at the old key: nobody is served it, but nothing deletes it. Rare | `putBackMissing` in `src/features/childsafety/repository.ts` | Slice 8, wrong lock clears, third review |
| Investigate cold starts exceeding Bun's default 5s timeout. Passes with `--timeout 30000` | `tests/lib/words/languages.test.ts` | Pre-existing, Slice 7 |
| A contact address on Help, so a data copy, a delete, a copyright notice or a police ask can reach us. The owner picks it, before Slice 12 | Help page, Slice 8 spec decision 18 | Slice 8 final review |
| Deleting an account and joining again with the same number ends a suspension early. Only a ban for good keeps the number | `src/features/accounts/repository.ts` | Slice 8 final review |
| Decide who on staff may see that a strike or a suspension was for "Harming a child". Today it is everyone who sees strikes | `src/features/staff/rooms/safety.ts`, account page | Slice 8 final review |
| Count alike for the staff AI and the Desk: the AI is given every report, and the Desk counts each reported thing once | `src/features/staff/store/reads.ts` `waitingCounts`, `store/desk.ts` | Slice 8 final review |
| Hand over the Owner job. There is one Owner, and no press or job moves it to someone else | `src/features/staff/store/team.ts`, `/jobs/first-owner` | Slice 8 final review |
| With the first real outside service: when it breaks, turn its switch off by itself, with a line in the Record and on the Desk (`.broken` in the mockup). The words were taken out until then | Set up, the Desk, `src/lib/words/staff/en.ts` | Slice 8 final review |

## 3. Mockup topics

One mockup page each (the owner's split, 2026-12-05 07:47 UTC). The mockups thread owns them; each topic is approved before its slice starts.

Mockup order from here (owner, 2026-12-06 21:25 UTC, "move that up": the Creator studio sits beside the Maker studio behind +, so it is drawn with it, not at slice 10a): 0. the Fable reruns of the three passes on every page that ran them on Opus (Play's visual pass, and its consistency pass if that was Opus; the game page, Join and the profile page), once Fable is back (owner, 21:27 UTC); 1. the profile page is signed off with its Fable rerun; 2. Studio and creators: the Maker studio's three passes, and all of topic 14 drawn except the money (the Creator studio: Post a clip, the creator's clips, linked Twitch or Kick; fan clips and live streams in the feed, game page and profile; the playing-now pulse; the maker's fan clips switch), then its three passes (owner, 21:27 UTC: the rest of Creators is rolled into this step); 3. ruken.io and the last pieces of the drawn pages: the landing page as one page taking in About for players and makers, How the feed works and the acceptance rate; Terms, Privacy and Cookies; Help with the help chat; Get the apps (Ruken's own download, the App Store and Google Play pages) and the app-only screens (push, open in the app, offline); and the texts Ruken sends, each shown as it lands on a phone (topics 12 and 13, slices 6 and 11); plus People's and Store's leftovers added to the pages already drawn, not new pages: block, mute and restrict with the People list, what friends are playing, members in Search and Video quality (profile, inbox, Settings, Search; slice 7), and cancel, join again and the membership refund (Join and the game store; slice 9); 4. Staff and all the money, together (topics 10, 11, 14): the staff console (review, reports, take-downs, the record of staff actions) with Ruken's own money (money in, Ruken's share, what's owed to makers and creators, payouts, cash out to a bank or as USDC; owner, 21:28 UTC; bank or USDC only, 2026-12-12 04:59 UTC), and in the Studio the maker's money, the maker's share for creators with the clips-to-streams split, and what a creator earned (slices 8, 10 and 10a). After the mockups and before any building (owner, 2026-12-11 18:05 UTC): 5. a component and architecture map, made on Fable (owner, 18:05 UTC), that covers every page: the components it uses, its state machine and the page flow; 6. build the components; 7. build the app, slice by slice as section 1 says. The owner asked for fewer, larger steps with the landing page taking in many of them (2026-12-11 17:18 UTC). Building still follows section 1: creator pay needs slice 10's payouts.

Where the order stands (2026-12-12 17:11 UTC): steps 0 to 4 signed off (profile 2026-12-11 18:02 UTC, Studio 20:31 UTC, ruken.io 2026-12-12 03:47 UTC, staff portal and money 06:41 UTC); step 5, the map, merged (PR 72); step 6, the components, approved 2026-12-12 13:48 UTC; step 7 is under way with slice 1.

| # | Topic | Status |
|---|---|---|
| 1 | Feed | Drawn (`feed-a-reels.html`), plus V1 pieces below still to draw |
| 2 | Play | Drawn (`play.html`, `loading.html`) |
| 3 | Game page | Drawn and approved (owner, 2026-12-05 16:29 UTC): `game.html`, thumbnail marks and store included |
| 4 | Sign-in and accounts | Drawn (`sheets.html`: cookies, sign-in, sign-up, code, name, about you, parent, under 13, country, password reset, language; `profile.html` Settings: name, phone, password, where you're signed in, delete my account) |
| 5 | You, library and settings | Part (`profile.html`, which replaced `you.html` on 2026-12-06 18:30 UTC: Keep playing, your lists, Saved and Liked, Settings, Your feed); text notices, People, Video quality and Membership in Settings still to draw (section 3a) |
| 6 | Maker page and its editor | Drawn (`profile.html`, the one page for members, makers and studios, which replaced `maker.html` on 2026-12-06 18:30 UTC: three top layouts, Edit page, colours, banner, song, Open to work, numbers, followers, Share with QR; a new maker's steps are in `studio.html#q-maker`) |
| 7 | Maker studio: game submission (mostly solved in V1, restyled) combined with everything a maker does after the game is out: the live game, numbers, playtesters, editing the game page's text, store extras, achievements and what's new, and looking after talks (owner, 2026-12-05 16:42 UTC) | Drawn and signed off after its three passes (owner, 2026-12-11 20:31 UTC): `studio.html`, `playtesters.html` |
| 8 | Social (follow, friends, sends, block, report) | Part (share, friends list, follower lists, report panels); block, mute, restrict and what friends are playing still to draw |
| 9 | Store: membership, DLC and season passes | Drawn (`join.html`, with joining in the apps; the game page store in `game.html#store`; Extras while playing and the achievement pop-up in `play.html`; cancel, join again and the membership refund in the profile's Settings) |
| 10 | Maker money (sales, splits, statements, payouts) | Drawn 2026-12-12 (mockup step 4): studio `#money` `#statement` `#cashout` `#addpay` `#tax` `#cpool` `#bringfan` `#splitview`; Ruken's own money in `staff.html` `#rmoney` `#payrun` `#rcash`; signed off with step 4 (2026-12-12 06:41 UTC) |
| 11 | Staff (review, reports, admin) | Drawn 2026-12-12 (mockup step 4), redrawn the same day as an admin portal after a Fable feature audit (owner, 04:21 UTC: more AI, "enterprise-lite"): `staff.html` with rooms on the left (Desk with the AI brief and Ask box, Look up, To check, Help, Games, Money, Safety, Law, Tell people, Numbers, Set up, Staff, Record); signed off (owner, 2026-12-12 06:41 UTC: "gold") |
| 12 | Texts, help and Ruken's own pages | Drawn and signed off after its three passes (owner, 2026-12-12 03:47 UTC): `site.html` (landing, Terms, Privacy, Cookies, Help with its articles and topics, the texts Ruken sends; the help chat in the inbox) |
| 13 | Apps (phone and computer) | Drawn and signed off with ruken.io (2026-12-12 03:47 UTC; `site.html`: Get the apps, store pages, push, open in the app, offline, buying through a store; joining through a store in `join.html`). The computer app's "A new version is ready" (`#newver`) and "This version is too old" (`#oldver`) were drawn and approved 2026-12-28 (owner card, 20:40 UTC) |
| 14 | Creators: fan clips, live streams, creator pay, the playing-now pulse (owner, 2026-12-06 20:50 to 21:09 UTC) | Drawn: Studio home and the Creator studio in `studio.html`, fan clips, live streams and the playing-now pulse in the feed, game page and profile (mockup step 2, signed off 2026-12-11 20:31 UTC); creator pay with the money (studio `#cpool`, mockup step 4, signed off 2026-12-12 06:41 UTC) |

## 3a. Screens the drawn pages open that aren't drawn yet

Checked 2026-12-06 21:13 UTC by following every button and link on every page in `docs/mockups/player/` (feed, Play, loading, game page, Join, inbox, sign-in sheets, profile, studio, playtesters). Each row is a button that is drawn but opens a screen that isn't. The rest of section 4's **Needs** rows have no button on a drawn page yet.

| Page | Button or link | Opens (not drawn) | Topic | Slice |
|---|---|---|---|---|
| Studio, Files and Ruken kit | Custom web (Three.js, PixiJS), Godot, Unity, Unreal, GameMaker, Bevy; Guide; 2-minute guide; How your game tells Ruken | The engine guides and the kit guide | 7 | 4 |
| Studio, Check and send | Why we check games; How it works | Why and how Ruken checks a game | 7 | 4 |
| Studio, Agreement | Read the whole deal | The maker agreement in full | 7 | 4 |
| Studio, Money | Change (bank); Leo can add a bank or a crypto wallet | Add a bank or a crypto wallet through Coinflow (drawn 2026-12-12, step 4) | 10 | 10 |
| Studio, Money | See it (tax form) | The tax form and filling it in (drawn 2026-12-12, step 4) | 10 | 10 |
| Studio, Money | Open (a month) | One month's statement, and asking about a line (drawn 2026-12-12, step 4) | 10 | 10 |
| Studio, Money | (no link yet) | The public split page; cash out to a bank or as USDC (drawn 2026-12-12, step 4) | 10 | 10 |
| Studio, the check | (staff side) | Staff review, AI verdicts, appeals, reports queue, take-downs, held pictures and links, the record of staff actions (drawn 2026-12-12, step 4; built) | 11 | 8 |
| Creator studio, Sent for a check; one fan clip | (inbox) | The creator's inbox notices: a fan clip passed, was sent back or came down. Not that it's hidden: that is on the clip's page only, and never says why | 14 | 10a |
| Studio, Preview | Try it | A try mode for team and playtesters: the game runs without saving, with a "This is a try" bar | 7 | 4 |
| Studio, Team and AI helpers | Turn it on (two-step sign-in) | Turning on two-step sign-in for an Owner | 4 | 4 |
| Studio, Verified tick | Add it (studio: legal name and number, address, company email and its code) | The three forms for the studio tick | 7 | Deferred at Gate 3 |
| Studio, Files | Short guide (was "2-minute guide") | The short guide to sending a game | 7 | 4 |
| Studio, Files and Versions | Add a version | As many versions as the maker likes (owner 19:05 UTC 12-11; the Uncensored version is the example drawn); grown-ups-only versions show only to age-checked grown-ups (owner 15:26 UTC 12-11); the version card on the game page is drawn (`game.html#ruken.editions`) | 7 | 4 |
| Studio, a live game | (inbox) | The release-day line in the Studio inbox ("Moss Runner is out") | 7 | 4 |
| Studio, a hidden picture or link | (inbox) | The notice when a held picture or link is put back up (built) | 7 | 8 |
| Creator studio, one fan clip | (staff side) | The list of reasons a fan clip is sent back, each with its plain fix line (music we can't use, not this game, someone else's video, not OK for kids, too blurry) (drawn 2026-12-12, step 4) | 14 | 10a |
| Creator studio, Your fan clips | (inbox) | A hidden clip coming back when its maker turns fan clips on again ("Back in the feed") | 14 | 10a |
| Game page, Fan clips and streams | (no button yet) | All fan clips of a game, live streams first | 14 | 10a |

## 4. Every feature, by topic

Where each piece V1 promised, and each V2 addition, is built. **Slice** is its roadmap slice (section 1). **Mockup**: **Drawn** names the mockup (in `docs/mockups/player/` on the mockups branch) that covers it; **Part** means a mockup shows some of it; **Needs** means nothing is drawn yet.

`you.html` and `maker.html` were cut on 2026-12-06 18:30 UTC (owner); everything they held now lives in `profile.html`, so a row below naming `you` or `maker` means the matching part of the profile page.

V1 was read from `RukenApp/RukenAppV1` at `main` (archived): its last roadmap (`docs/superpowers/archive/2026-12-04/roadmap.md`, approved 2026-11-15), its archived `this-repo` skill and its product specs in `docs/superpowers/specs/` (2026-11-13 to 2026-12-04); and from `RukenApp/RukenPrivate`: `strategy/money-model.md`, `strategy/2026-11-15-ai-game-review-design.md`, `strategy/launch.md`. V1's process specs are not product and are not listed; V2's kit replaces them. The longer V1 notes this list was shortened from (the dated list of V1 specs read, V1's review format, the name "Jev" for the person who checks the AI) stay in git: `docs/superpowers/specs/2026-12-05-v1-features-back.md` at `ed8e839`.

### Topic 1: Feed

| Feature (V1 source) | Slice | Mockup |
|---|---|---|
| Full-screen clips, one per swipe; upright clip upright, wide clip sideways (main design 5.1) | 2 | Drawn: feed-a-reels |
| Fresh, Followed and Your turn tabs, swiped sideways (games sent to you) | 2, 5 | Drawn: feed-a-reels |
| Like, Save, Repost, Share, More or less like this (learned feed G, taste) | 5 | Drawn: feed-a-reels `#taste`, `#share`, `#ways` |
| Maker credit with a follow plus on each clip (maker credit and follow) | 5 | Drawn: feed-a-reels |
| Search: games and makers (search) | 2 | Drawn: feed-a-reels `#searchstart #search #searchnone` |
| Shared link opens the clip at the top (V2 22:05) | 2 | Drawn (same feed) |
| First-open hints: "Swipe up for the next game", "Tap for sound" (main design 5.7) | 2 | Drawn: feed-a-reels `#hints` |
| Up to 5 upright and 5 wide clips per game, taking turns in the feed (game facts 2.9) | 2 | Needs (nothing to draw beyond the clip; one note on the page) |
| Wishlist in place of Play on a game not out yet (wishlist) | 5 | Drawn: feed-a-reels `#soon` |
| Playtest badge by the game name (playtesting; V2 07:34) | 4 | Drawn: feed-a-reels `#playtest` |
| No connection note with Try again (V2 section 9) | 2 | Drawn: sheets `#offline` |
| Learned feed over the private ranker (learned feed, private feed ranking) | 2 | No screen |
| Your feed page: what the feed learned, and changing it (learned feed 6.2, `/me/feed`) | 5 | Drawn: you `#feedme #feedme.fresh` |
| How the feed works page (learned feed 6.6) | 6 | Needs |
| Nearby servers count for online games (online servers) | 2 | No screen |
| Report a game from the taste panel (V2 07:42) | 4 | Drawn: feed-a-reels `#report` `#reported` |

### Topic 2: Play

| Feature | Slice | Mockup |
|---|---|---|
| The clip grows into the game; the R tab and the Play card (V2 23:38 to 01:08) | 3 | Drawn: play `#closed` `#open` `#closedright` `#openright` |
| Reviews glance in the Play card (V2 00:12) | 5 | Drawn: play `#reviews` |
| Loading screens: Ruken opening, a game getting ready (V2 00:34) | 3 | Drawn: loading `#app` `#game` `#game.fail` |
| Start over, Report a problem (game page and play shell 4.2) | 3 | Drawn: play |
| Play time measured, play pass (game page and play shell 5) | 3 | No screen |
| Extras button while playing, and a game opening Ruken's buy card (makers' sales 5.2, 5.3) | 9 | Drawn: play `#open.hx` `#extras` `#xbuy` (`.xpaying` `.xfail`) `#xgame` `#xgot` (owner, 2026-12-11 21:36 UTC) |
| Achievement pop-up when a game reports one (apps spec, Ruken hooks) | 9 | Drawn: play `#ach`, and `#ach.anew` with just "New" (owner, 2026-12-11 21:36 UTC) |
| Signed-out Play asks to sign in, then goes on to the game (V2 21:55) | 3 | Part: sheets `#signin` |

### Topic 3: Game page

| Feature | Slice | Mockup |
|---|---|---|
| Bento game page with Play, Share, Follow; Like and Save stay in the feed (V2 00:02, 00:36; owner 09:32 UTC) | 3 | Drawn: game `#ruken` |
| Media carousel: videos and 3 to 10 screenshots (game facts 2.8) | 3 | Drawn: game `#ruken` (a video shows a play mark and its length, a picture a picture mark) |
| About (280 characters), genre, tags, languages, players, servers, good to know (game facts, online servers) | 3 | Drawn: game |
| Age rating: All Ages, 13+, 16+, 18+ (apps spec) | 3 | Part: check the chip shows the four ratings |
| Release date for a game not out yet, Wishlist (wishlist; V2 00:33) | 5 | Drawn: game `#soon` `#asked` |
| More from this maker (game page 3.2) | 3 | Drawn: game |
| Reviews: write, all reviews with bars, sorting, Helpful (apps spec; V2 00:12) | 5 | Drawn: game `#write` `#reviews` |
| Talks and a talk's thread (V2 07:16, 07:38) | 5 | Drawn: game `#talks` `#thread` |
| Achievements: what you can earn, which you have, how many players have each; "New" instead of a percent until about 50 players (apps spec; V2 00:36; owner 2026-12-05) | 9 | Drawn: game `#achievements`; "New" in the pop-up, play `#ach.anew` |
| Leaderboards from a game's stats (apps spec, Ruken hooks) | cut (owner, 2026-12-31) | None |
| **Store on the game page: DLC and subscriptions, each with its price and Buy** (makers' sales 5.1; owner 07:47) | 9 | Drawn: game `#store`, `#store.buy`, `#custom.bought` |
| Playtest: Ask to playtest, Take back my ask, Play with the Playtest tag (playtesting) | 4 | Drawn: game `#tester` |
| Make it yours: the maker's colours, title font and banner (V2 00:02) | 4 | Drawn: game `#custom` `#edit` |
| Report this game (report a game, two more reasons) | 4 | Drawn: game (Good to know, `#thread.report`) |
| A taken-down game's page: "Your saves are kept." (owner, 2026-12-05) | 8 | Drawn: game |

### Topic 4: Sign-in and accounts

| Feature | Slice | Mockup |
|---|---|---|
| Sign up with phone, password and birth date; under-13s refused (texts not email; V2 22:17) | 3 | Drawn: sheets `#signup` |
| Sign in; forgot password by text (texts not email) | 3 | Drawn: sheets `#signin` `.wrongpw` `.nophone` `.locked`, `#forgot #newpw` |
| The text code screen (texts not email) | 3 | Drawn: sheets `#code` `.wrong` `.resent` |
| "What should friends call you?" after the code (name and member address) | 3 | Drawn: sheets `#name` `#name.taken` |
| About you: birthday kept, country and state filled in (online servers and player place) | 3 | Drawn: sheets `#about` |
| Cookie consent notice and the Cookies page (cookie consent) | 3 | Drawn: sheets `#consent` (.ckon) `#keep`, profile Settings `scook` (.ckoff), site.html `#cookiep`; sign-in cookies always on, two switches everywhere (owner card 2026-12-11 22:55 UTC) |
| A parent's yes by texted link for under-18s (learned feed I) | 3 | Drawn: sheets `#parent #parentsent #parentask #parentdone` with every state, inbox `#inbox #inbox.pnope`, you `#one.teen` |
| Delete my account, 14-day wait (V2 22:17) | 3 | Drawn: profile Settings, Delete my account (with Keep my account) |
| Change name, phone and password (everything editable D) | 3 | Drawn: profile Settings (Name, Phone number with its code, Password) |

### Topic 5: You, library and settings

| Feature | Slice | Mockup |
|---|---|---|
| You page: saved, liked, reposted and sent games; account; My games (V2 22:04) | 3, 5 | Drawn: you `#one` `#split` |
| Your games (library): Continue, recently played, hours in each game, DLC and passes you own, your wishlist (apps spec) | 5 | Drawn: you `#one #played #wishlist #bought` |
| A player's own page with picture, banner, links and sections | 7 | Shipped. Under-18 pages are friends only beyond name, address, counts and Follow. Even friends see no picture, banner or links. |
| Settings | 7 | People and Video quality shipped. In-app alerts shipped in Slice 5b. Slice 11 covers Texts we send. |
| Language: Ruken picks from your phone or browser, and you can change it in Settings (owner, 2026-12-05 17:24 UTC); the button is also on the cookie notice and sign-in (owner, 19:30 UTC) | 3 | Drawn: you `#language`, sheets `#lang` |
| Inbox: replies to your reviews and talks, makers' answers, playtest yes, wishlist games out, game news, reports looked at, new followers; a bell in the menu; What pings you (owner, 2026-12-05 17:31 UTC; Your turn stays games friends sent) | 5b | Shipped in Slice 5b. Texts, push and Ask Ruken follow in Slice 11 |
| Studio inbox: checks, reports, team changes waiting for an OK, help answers, reviews, sales (owner, 2026-12-05 17:22 UTC) | 5b | Maker help shipped in Slice 5b. Reviews have their own Studio room. Checks and decisions belong to Slices 4 and 8, sales and pay to Slices 9 and 10, and team rows to the team slice |
| Your computers (the CLI's keys) (Ruken from your computer 4.2) | 3 | Part: you |
| Membership in the profile's Settings: what you have, cancel, join again (main design 5.6) | 9 | Drawn: profile `#player.mine.smem` (`.mpaid` `.cancelq` `.cancelled` `.notmem` `.restored`) |

### Topic 6: Maker page and its editor

| Feature | Slice | Mockup |
|---|---|---|
| Maker page: name, photo, line, links, game tiles (V2 22:02) | 4 | Drawn: maker `#grid` `#rows` |
| Social icons from simple-icons; themes from Wada's book (feed and maker's page 5.4, unit K) | 4 | Part: check icons and a theme picker |
| The page editor, one question at a time, like submission (feed and maker's page 5.5) | 4 | Drawn: maker `#grid.mine #e-pic #e-line #e-links #e-games` |
| A new maker's three steps: address, page, first game (main design 5.7) | 4 | Drawn: maker `#start` |
| Report this page (main design 5.5) | 4 | Drawn: maker `#grid.report` |
| A Member / Maker / Creator switch under the name (a solid row above the buttons, never on the banner: owner card 2026-12-11 14:52 UTC), one segment per type the person has (none with one type, none on a studio's page); the tabs follow the picked type: Member = Library (yours), Reposts, Reviews, Saved and Liked (yours); Maker = the chosen top, Games, Work while Open to work is on, Page numbers on your own page; Creator = Clips, Streams. The page opens on the person's main type, set by "Show my page as" in Edit page (owner, 2026-12-11 13:59 UTC) | 4 | Drawn: `profile.html` `#maker.lbig.vmem` `#maker.lbig.creator.vcre` `#player.creator.onair.tstreams` `#...mine.editp.eshow` `#...pad.swpad` |

### Topic 7: Maker studio

| Feature | Slice | Mockup |
|---|---|---|
| Submission flow ported: new game, questions, check and send, agreement, take off, put back, throw away, GitHub connect (V2 21:56; maker screens redesign) | 4 | Drawn: `studio.html` (2026-12-05) |
| The new questions: about, genre, tags, languages, players, servers, good to know, screenshots, up to 5 clips of each shape 15 to 60 seconds, age rating, plays offline (game facts, online servers, apps spec; V2 22:24) | 4 | Drawn: `studio.html` (2026-12-05) |
| Sent back with reasons; the Accepted screen; the acceptance rate label (decision day 5) | 4 | Drawn: `studio.html` (2026-12-05) |
| A live game's home, a list of rooms; changing a live game, held for review (maker screens redesign 10.3; everything editable A) | 4 | Drawn: `studio.html` (2026-12-05) |
| A maker's numbers: wishlists, plays, play time; "Show how many people played it" switch (wishlist; game page and play shell) | 4 | Drawn: `studio.html` (2026-12-05) |
| Test videos before they go out (learned feed E) | 4 | Drawn: studio `#clips` |
| Playtesters page: switch, invite link, Asking, Playing, Stop (playtesting) | 4 | Drawn: studio `#testers` (moved from playtesters.html on 2026-12-11; old links redirect) |
| Edit the game page: about, what's new, release date, facts (controls, players, languages), genres and moods, the game's colours, clips and pictures (owner, 2026-12-05 16:32 UTC) | 4 | Drawn: `studio.html` (2026-12-05) |
| Look after talks: reply as the maker, hide, report (owner, 2026-12-05 16:32 UTC) | 5 | Drawn: `studio.html` (2026-12-05) |
| Make store extras (DLC and season passes) and achievements (owner, 2026-12-05 16:32 UTC; makers' sales 5.5) | 9 | Drawn: `studio.html` (2026-12-05) |
| Achievements and stats a game reports; anonymous player analytics (apps spec, Ruken hooks) | 9 | Built from the library without a drawing: the kit page's guide lines, and three cards in Numbers. Opus looks at them |
| Everything from the terminal or an AI agent: `npx @ruken/cli`, `npx @ruken/cli mcp`, full parity (Ruken from your computer) | 4 | No screen beyond the sign-in Yes; needs drawing |
| Plays with: Gamepad is always ticked and can't be unticked; Touch is optional; Keyboard and mouse are one option (owner, 2026-12-11 19:07 UTC, replacing the 2026-12-06 05:00 rule) | 4 | Drawn: studio `#q-facts` (2026-12-11) |
| Versions: as many as the maker likes, each on its own branch or zip with its own name and age answers; the Uncensored version (called that, not 18+, owner 19:04 UTC) must come out 18+; a staff check; only makers 18+ may send a grown-ups version; clips stay safe for everyone (owner, 2026-12-11 15:26 and 19:05 UTC) | 4 | Drawn: studio `#q-files.edition`, `#versions.editions` (`.adult`, `.classic`), `#live.editions`; game page `#ruken.editions` |
| A live game's "In the feed" card: the Fan clips switch (on to start; turning it off asks first) and the Playing now switch (off to start) | 10a | Drawn: studio `#live` `#live.fanq` `#live.fanoff` `#live.pulseon` (2026-12-11) |
| Beta builds | replaced | V1 owner, 2026-11-28 07:10 UTC: "Or playtesting instead of beta"; playtests are the beta |

### Topic 8: Social

| Feature | Slice | Mockup |
|---|---|---|
| Follow a maker (maker credit and follow) and follow a game (apps spec) | 5 | Part: maker Follow; following a game needs drawing |
| Friends are two people who follow each other (games sent to you D2) | 5 | No screen of its own |
| Send a game to friends from Share; Your turn (games sent to you) | 5 | Part: share panel; the friend picker needs drawing |
| What friends are playing, played and earned, each switchable (apps spec, Friends) | 7 | Shipped: profile `#player.friend`, switches `#player.mine.sfriends` |
| Block, mute, restrict, and the People list (apps spec, Friends) | 7 | Shipped: profile ⋯ `#player.pmenu` (`.muteon` `.restrq` `.blockq` `.blocked`), People `#player.mine.speople` |
| Followers and following lists, open to anyone on public adult pages and friends only on teen pages. Teens appear without pictures (owner's cards, 2026-12-06 18:45 and 19:00 UTC) | 7 | Shipped: profile `#fol` `#folg` |
| Search finds members | 7 | Shipped for signed-in members. Finding a teen requires their whole address (`#search.srmem`). |
| Report on every page, review, reply, talk and person (apps spec; V2 07:42) | 4, 5, 7 | Shipped. Any person’s page can be reported, with an optional mute after sending. |

### Topic 9: Store: membership, DLC and season passes

| Feature | Slice | Mockup |
|---|---|---|
| Membership: Join, Pay through Coinflow's checkout inside our page (owner 09:05 UTC), You're a member; priced $0 (V2 00:10; V1 /join) | 3 | Drawn: join `#join` `#pay` `#done` |
| Cancel and join again (V1 slice 1) | 9 | Drawn: profile `#player.mine.smem.mpaid.cancelq` `.cancelled`, Join again |
| DLC: a one-off extra a member buys (makers' sales) | 9 | Drawn: game `#store` |
| Subscriptions: in V1 the owner's word meant a season pass, "like battle passes", bought once for a season and never renewing (makers' sales, "31. B"). The owner picked the season pass on the 2026-12-05 08:42 UTC card; drawn as Moss Pass, $4.99 | 9 | Drawn: game `#store` |
| The buy card: from the game page, the Extras button while playing, or opened by the game; back in the game with it unlocked (makers' sales 5.2) | 9 | Drawn: game `#store.buy`; play `#xbuy` `#xgame` `#xgot` |
| Refunds: dropped for extras and season passes; only Ruken membership is refunded (owner, 2026-12-05 08:55 UTC; V1 makers' sales 5.8 refunded extras bought in the 14 days before a game came off) | 9 | Drawn: store and buy card say extras can't be refunded; membership refund `#player.mine.smem.mpaid.refundq` `.refunded` |
| Restore purchases, and what you own showing on every device (apps spec) | 11 | Drawn: profile `#player.mine.smem.restored` |
| A real membership price ($9.99 a month, owner 2026-12-11), free-play day codes, bringing a member (main design 6) | after public launch (V2 00:10: membership stays $0 until then) | Needs, when it comes |

### Topic 10: Maker money

| Feature | Slice | Mockup |
|---|---|---|
| Making an extra on one short form; staff check it, playing to see it unlocks (makers' sales 5.5) | 9 | Drawn: studio `#x-kind` `#x-more` `#x-price` `#x-one`. The staff's check is built from the library without a drawing |
| Splits: who shares a studio's money and in what shares (makers' sales 5.6) | 10 | Drawn 2026-12-12 (mockup step 4, studio money screens; was: Needs). Built, shut |
| The ledger, the members' pool by play time, monthly statements (V1 slice 5, done in V1's code); 50% of each membership goes into the pool, Ruken keeps 30% of extras sales (owner, 2026-12-11 19:33 UTC) | 10 | Drawn 2026-12-12 (mockup step 4, studio money screens; was: Needs (the statement); the maker deal says "Half of every membership"). Built, shut |
| Connect your bank, what you're owed, payouts through Coinflow, $25 minimum (V1 slice 5 E to K; Coinflow, not Stripe Connect, owner card 2026-12-05) | 10 | Drawn 2026-12-12 (mockup step 4, studio money screens; was: Part: studio `#money` `#shares`; adding a bank or wallet, the tax form and a statement still to draw). Built, shut |
| Money held as USDC in the middle; Ruken and makers cash out to a bank or as USDC (owner, 2026-12-06 20:20 and 20:55 UTC; bank or USDC only, 2026-12-12 04:59 UTC) | 10 | Drawn 2026-12-12 (mockup step 4, studio money screens; was: Needs; looked into when slice 10 starts). Built, shut |
| The public split page and questions about a line (V1 slice 5) | 10 | Drawn 2026-12-12 (mockup step 4, studio money screens; was: Needs). Built, shut |
| Bring a fan: half of a brought member's makers' share goes to the maker who brought them, for 12 months (owner card 2026-12-12 02:54 UTC) | 10 | Drawn 2026-12-12 (mockup step 4, studio money screens; was: Part: landing line only; the link and statement line still need drawing). Built, shut |
| Ruken's own money for staff: how the business is doing (owner, 2026-12-06 21:28 UTC) | 10 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs). Built, shut |

### Topic 11: Staff

| Feature | Slice | Mockup |
|---|---|---|
| Staff review before a game goes live; decision day, Friday noon New York, with weekly seats (V2 22:16; decision day) | 4 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs (V1 used a command; the admin screens below replace it)) |
| The admin portal: staff sign-in with an authenticator app, staff roles, one superadmin, the owner, plus Leads (main design 5.5; V1 slice 4; owner, 2026-12-12 04:47 UTC) | 8 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs). Built |
| AI review (an AI that plays each game was cut, owner, 2026-12-31): an AI looks at each game; staff see only appeals (RukenPrivate AI review) | 8 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs (the appeal screens)). Built: asks to look again, and the AI's finding, off until Gate 3. Not built: an AI that plays a game. A person plays every game that gets in (owner, 2026-12-22) |
| Reports queue; take down a game or page; suspend an account; remove a review, each with a reason (main design 5.5; apps spec) | 8 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs). Built |
| Photos and banners checked for nudity and violence; links checked against an unsafe-sites list (apps spec) | 8 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs (the held states)). Built: Ruken's own link rules, the Held queue, and locking a picture that could harm a child. Not built, Gate 3: the picture check and the unsafe-sites list. Pictures and banners show at once (owner, 2026-12-22) |
| Every staff action recorded; money actions need a second person (main design 5.5) | 8 | Drawn 2026-12-12 (mockup step 4, `staff.html`; was: Needs). Built: the Record, and the second yes for a refund that needs Money. Built, shut: a month, a hold's end, a payday, a fix and money given back (Slice 10) |
| A deleted maker's games stay up, handed to their studio or to Ruken if nobody takes them (owner 19:29 UTC 12-06) | 3 | Drawn (profile Delete card) |

### Topic 12: Texts, help and Ruken's own pages

| Feature | Slice | Mockup |
|---|---|---|
| Every notice by text, one link at most, STOP honoured (texts not email) | 11 | Drawn: site `#texts` `.lock` `.notes` `.stop` |
| Notices a person turns on: new DLC, playtest invite, membership renews (apps spec) | 11 | Drawn: profile `#player.mine.snote`, site `#texts.notes` |
| Wishlisters told when the game comes out (wishlist) | 12 | Drawn: site `#texts.notes` (the text) |
| The help chat by text and on Help: Claude Haiku answers, a person takes over (help chat) | 11 | Drawn: Help `site.html#help` `#ans`; the chat is an inbox thread (owner card 2026-12-11), inbox `#ruken.gen`; help articles, one page each, `site.html#ans.<article>` and topics `#htopic.<topic>`, opened from Help and from the Studio's Help from Ruken (owner, 2026-12-11 21:36 UTC) |
| About page for players and makers (landing page) | 6 | Drawn: site `#home` (V1's layout, owner 2026-12-11 21:04 UTC), `#home.rateon` |
| Terms, Privacy, Cookies, Help ported (V2 22:04) | 6 | Drawn: site `#terms` `#privacy` `#cookiep` `#help` (V1's full text comes in at slice 6) |

### Topic 13: Apps

| Feature | Slice | Mockup |
|---|---|---|
| Phone apps (Capacitor) and computer apps (Tauri) from the same screens (apps spec) | 11 | Drawn: site `#apps` (download) |
| App Store, Google Play and Ruken's own download first; Mac App Store, Microsoft Store and Linux stores after public launch (V1 roadmap) | 11, after | Drawn: site `#apps` `.android` `.iphone`, `#listing` |
| Buying in the apps through each store, 10% higher where a store takes a cut (apps spec) | 11 | Drawn: site `#storebuy` `.storesheet` `.bought`; joining in the apps, join `#join.app` (`.gp` `.storesheet` `.appno`) `#done.app`; cancel in the store's settings, profile `#player.mine.smem.mpaid.inapp` (owner, 2026-12-11 21:36 UTC) |
| Push notifications, links that open in the app, the offline screen (apps spec) | 11 | Drawn: site `#push` `.os` `.pushno`, `#openapp`, `#offapp` |
| A test copy beside the live one (V2's preview per pull request), and feature switches (apps spec) | 1, 11 | No screen |
| A/B tests (apps spec) | cut (owner, 2026-12-31) | None |

### Topic 14: Creators

The owner's names (2026-12-06 20:50 UTC): makers make games, members play them, creators post fan clips or stream Ruken games live. Drawn too early in `fb90f54` and taken out (owner, 21:09 UTC); drawn again on 2026-12-11 as mockup step 2, except creator pay, which waits for the money at step 7. No review passes on it yet (owner, 2026-12-11 05:39 UTC).

| Feature | Slice | Mockup |
|---|---|---|
| The + button opens Studio, with the Maker studio and the Creator studio side by side (owner, 21:24 UTC) | 10a | Drawn: studio `#home` `#home.newmem` `#home.pad` `#home.pad.padhelp`; + on the feed, game page, profile and inbox opens it |
| Post a fan clip: any member, any game; an edited upload only, no in-game recording; Ruken makes it small and fast (owner, 20:52 and 20:54 UTC) | 10a | Drawn: studio `#c-pick` `#c-pick.pad.keys` `#c-up` `#c-up.cgoing` `#c-up.cfail` `#c-up.clong` `#c-up.cdone` `#c-say` |
| Each fan clip checked before others see it; the creator hears in their inbox (owner's card, 20:52 UTC) | 10a (staff tools from 8) | Part: studio `#c-sent`, `#c-clip.cwait`, `#c-clip.cback` (sent back with the reason); the inbox notices are in section 3a |
| The creator's own clips: in the feed with numbers, waiting, sent back, hidden; delete one | 10a | Drawn: studio `#c-home` `#c-home.cnone` `#c-home.cdel` `#c-clip` `#c-clip.chid` |
| Link or unlink Twitch or Kick | 10a | Drawn: studio `#c-link` `#c-link.lkfail` `#c-home.clinked` `#c-home.unlinkq` `#c-home.cunl` `#c-home.onair` |
| A maker turns fan clips off for their game; posting one is then refused plainly (owner's card, 20:52 UTC) | 10a | Drawn: studio `#live.fanq` `#live.fanoff`, `#c-pick.coff` |
| Fan clips in the feed: the creator leads, the maker under it, Play opens the game | 10a | Drawn: feed `#fresh.fanclip` |
| Live streams from Twitch and Kick in the feed: muted, Watch here, Open on Twitch or Kick, Play (owner, 20:48 UTC) | 10a | Drawn: feed `#fresh.live` `#fresh.live.watch` |
| A creator's profile: fan clips, linked Twitch or Kick, a live-now mark | 10a | Drawn: profile `#player.creator` (Fan clips) `#player.creator.tstreams` `#player.creator.onair` `#player.creator.mine` (Post a fan clip, Creator studio) |
| Fan clips and live streams of a game on its game page | 10a | Drawn: game `#ruken.fans` |
| Report a fan clip or a stream | 10a | Drawn: feed `#fresh.fanclip.report` `#fresh.live.report` `#fresh.fanclip.reported` (the feed's report card) |
| Creator pay from the maker's cut: the maker sets the share and the clips-to-streams split (an engagement pool); the studio room and its numbers; the creator's earnings; payouts on slice 10's rails (owner, 20:54 UTC); each creator's part follows the real players they bring: Play tapped from their clip or stream, then 15 minutes played (owner card, 2026-12-12 03:59 UTC) | 10a | Drawn 2026-12-12 (mockup step 4): studio `#cpool` `#c-earn` `#c-stmt`, `#cashout.cr` `#addpay.cr` `#tax.cr`; payday in `staff.html#payrun` |
| The playing-now pulse beside the game's name in the feed, with how many are playing now; the maker turns it on (owner, 20:54 UTC) | 10a | Drawn: feed `#fresh.playing`; the switch in studio `#live.pulseon` |

## 5. Game page data V1's database lacks

Found 2026-12-05 by checking the approved game page mockup against V1's prisma schema (`RukenApp/RukenAppV1`, pinned commit). `prisma/` is copied unchanged in slice 1 and only added to, so each gap is a schema addition (lane 3) in the first slice that shows it. Makers edit them from slice 4 (Maker studio); until then the preview seed fills them.

| Missing from V1's database | Slice | Note |
|---|---|---|
| Player reviews: stars, words, Helpful | 5 | V1's `GameReview` is the staff review, so the player's review needs another name |
| Talks, and replies in a talk | 5 | The maker can reply, hide and report (Maker studio) |
| Achievements: what a game offers and who has each (slice 3); the way a game reports one (slice 9) | 3, 9 | Shows "New" instead of a percent until about 50 players (owner, 2026-12-05) |
| Store extras: DLC and season passes, purchases, and who owns what | 9 | A season pass is bought once and never renews (owner's card, 2026-12-05 08:42 UTC); no refunds on extras (08:55 UTC) |
| More clips and pictures per game | 2 | Up to 5 upright and 5 wide clips, 3 to 10 pictures |
| About, what's new, release date | 3 | Edited in Maker studio |
| Facts: controls, players, languages | 3 | |
| Genres and moods, as tags | 3 | |
| The game's own colours (Make it yours) | 4 | |
| Reports on reviews, replies and people | 5, 7 | V1 reports covered games and pages only |

Checked again 2026-12-05 against the Maker studio mockup (`docs/mockups/player/studio.html`). These are needed on top of the rows above:

| Missing from V1's database | Slice | Note |
|---|---|---|
| A release moment, not only a day: date and time, shown in CST | 3 | V1 keeps `GameReview.goesOutOn` as a date only (owner, 16:47 UTC) |
| Changes to a live game held for a check, for every part a maker can edit (about, facts, tags, pictures, clips, posts, extras, achievements) | 4 | V1 holds only the age rating, content marks and the two clips (`held*` fields, `GameHeldClip`) |
| More parts a check can send back: each clip and picture, about, kind, facts, release, each extra and achievement | 4 | V1's `GamePart` enum knows the eight V1 questions only |
| Game files from a .zip on the maker's computer, as well as GitHub | 4 | V1 copies from GitHub only (`repoFullName`); the zip choice is drawn on question 3 |
| What's new posts: title, words, picture, "tell my followers", checked or waiting | 3, 4 | The rows above name what's new; the post needs its own table |
| The maker's answer to a player review (one, can be changed) | 5 | |
| Talks moderation: pinned, a hidden reply, a report the maker marked fine | 5 | |
| Where a play came from (feed, maker page, sent by a friend, search) for Numbers | 4 | V1's `PlaySession` has no source |
| Extras: kind, price from the fixed list, picture, a season's last day, the code copied into the game, sold count | 9 | The maker's take-home is worked out from V1's split, not stored (owner's card, 16:46 UTC) |
| An achievement's code, hidden until earned, waiting for a check | 3, 9 | |
| Studios: a studio owns games and the page; people belong to several, each as Owner, Can edit or Can see numbers; invites; shown or hidden on the page | 4 | V1 ties games and `MakerPage` to one user (owner's cards, 16:53-16:55 UTC) |
| A Can edit change waiting for an Owner's OK, with who changed what | 4 | Before the Ruken check (owner's card, 16:55 UTC) |
| Leaving a studio: hand over to an Owner, or give the games to Ruken, or take them off | 4 | Owner, 16:55 UTC |
| Verified ticks: maker or business, the request, what was checked, when given or taken away | Deferred at Gate 3 | Free, never bought (owner, 16:54 UTC); business needs a legal name, number and a company email. Owner 2026-12-11 14:13 UTC: only a few get one, a little less strict than old Twitter; a studio also gives its real business address (no PO box). Drawn rules: 3 months on Ruken, 5,000 players, no broken rules in 6 months, page picture and line, photo ID (maker), two-step sign-in, a link back; a person looks at every ask. The photo ID goes through Didit, so Ruken never sees it (owner, 2026-12-11 20:16 UTC). Checks run on Didit (owner, 2026-12-11 19:23 UTC): when a studio applies, a company registry check (about $2-3) and proof of address (about $0.20); a maker payout ID check only if Coinflow doesn't run its own |
| Age worked out from answers: fighting, scary, rude words, drinking or drugs, nudity or sex, gambling, crude jokes, paid surprise boxes, and a free note; lined up with the IARC questionnaire areas; players also see "Players can talk" and "Extras for sale" (owner, 2026-12-11 19:09 UTC) | 4 | Replaces picking the age (owner's card, 16:53 UTC); V1's `ContentMark` has 3 values |

Already in V1's database: drafts and where the maker stopped, the agreement (`MakerAgreement`), age rating and content marks (blood and gore, sex or nudity, drugs), other websites (`connectHosts`), the "show how many played" switch, new versions (`GamePull`), taken off and thrown away (`GameState`), wishlists, play time by day, the maker name and address (`MakerPage`).

## 5a. The Maker studio from the command line

Owner, 2026-12-05 16:58 UTC: everything in the Maker studio works from `npx @ruken/cli` (and the same tools in `npx @ruken/cli mcp`). Checked against V1's `packages/ruken/parity/*.json`: V1 built sign-in, `games`, `new`, `game`, `set` (name, one line, age, marks, websites), `files` (GitHub), `video` (one upright, one wide), `keep-old`, `agree`, `send`, `update`, `player-count`, `take-off`, `put-back`, `delete-files`, `throw-away`, `github`, `repos`, `branches`. V1 designed `page` and `links` but never built them, and left playtesters out on purpose. That choice is now overruled.

| Studio feature with no command yet | Proposed command | Slice |
|---|---|---|
| About, kind of game, good to know, release day and time (CST) | `set` gains these answers | 4 |
| Age from what's in the game, and the note players see | `set` takes the answers and prints the age it works out | 4 |
| Game files from a .zip | `files ./game.zip` | 4 |
| Up to 5 clips of each shape, and pictures | `clips add`, `clips remove`, `pictures add`, `pictures remove` (replaces `video`) | 4 |
| The maker page, its address, links and colours | `page`, `page set`, `links` (V1's design), `colours` | 4 |
| What's new posts | `post` | 4 |
| Studios, the team and roles; switching; leaving and handing over | `studios`, `studio use`, `team`, `team invite`, `team role`, `team remove`, `team leave` | 4 |
| An Owner's OK on a Can edit change | `changes`, `changes ok`, `changes send-back` | 4 |
| Saying yes to a studio invite | `invites`, `invites accept` | 4 |
| Playtesters | `playtesters`, `playtesters on`, `playtesters invite`, `playtesters remove` | 4 |
| Numbers | `numbers` | 4 |
| Reviews: read, answer, report | `reviews`, `reviews answer`, `reviews report` | 5 |
| Talks: read, start, pin, close, reopen and report | `talks`, `talks start`, `talks pin`, `talks close`, `talks report` | 5 |
| Verified tick: what's still needed, ask for it | `verify`, `verify ask maker`, `verify ask business` | Deferred at Gate 3 |
| Achievements, and the code a game sends | `achievements`, `achievements add` | 3, 9 |
| Store extras, with the "you get" share shown beside each price | `extras`, `extras add`, `extras take-off` | 9 |
| A game's Fan clips and Playing now switches | `set fan-clips on`/`off`, `set playing-now on`/`off` | 10a |
| The Creator studio: post a fan clip, your clips, delete one, link or unlink Twitch or Kick | `fan-clips`, `fan-clips post`, `fan-clips delete`, `streams`, `streams link`, `streams unlink` | 10a |
| AI helper keys: list, make, remove | `keys`, `keys make --role`, `keys remove` | 4 |
| History: every change, and undoing one | `history`, `history undo` | 4 |
| What we tell you about | `notices`, `notices set` | 4 |
| More versions beside the one for everyone (`versions` lists those that were sent) | `picks`, `picks add`, `change`, `files`, `content`, `send`, `throw-away` | 4 |

Every command keeps V1's rules: it answers in the same words as the screen, and a parity test fails when a screen action has no command. That test is how the gap stays closed.

## 6. After public launch, and not yet placed

- After public launch (V1 roadmap): sign in with Google (and Apple with it), the Mac App Store, Microsoft Store and Linux stores. V2 also keeps here: gifting extras and passes to a friend (owner card 2026-12-05 17:38 UTC), offline play, a real membership price, free-play codes and bringing a member (membership stays $0, owner's 00:10 UTC card).
- More languages than Slice 11.6's eight (owner, 2026-12-05 17:29 UTC): every main language of every country where both Coinflow (cards or crypto) and Twilio Verify texts work; one country list in one place (slice 3) decides both sign-up and languages. Checked 17:30 UTC: Coinflow crypto pay-ins are worldwide and Twilio Verify covers its full messaging list plus China, so the overlap is nearly every country except those US law blocks (to confirm with Coinflow before slice 3).
- Not yet placed, waiting on the owner (V1 roadmap): a person checking the AI wherever Ruken uses AI.
- Not doing: NFTs of any kind, including the "Transfer ownership" package and on-chain maker records (owner, 2026-12-06 20:55 UTC). Crypto payments stay, with money converted into whatever Ruken and each maker pick (slice 10).

## 7. Asked later, not now

Each is asked on a card when its slice comes up, not before:
- Slice 9: whether extras take real money before public launch (membership stays $0). Built so that they don't: nobody can buy in production until the owner says yes on the paid-launch card.
- Slices 10 and 11: new spend V1 listed (Coinflow live payouts, Apple $99 a year, Google $25, an image-check service, an unsafe-sites key, Claude API for the help chat and AI review). Spend stays $0 until each is asked.
- After launch, once there are users: the carriers' approval for our notice texts (A2P 10DLC), the Apple and Google accounts, and Windows signing. Launch waits for none of them (owner, 2026-12-25 20:14 UTC).
- Slice 10: how money sits as USDC and is cashed out to a bank or as USDC, and what that costs (owner, 2026-12-06 20:20 UTC: "no research now").
- Slice 10a: how Ruken knows a Twitch or Kick stream is of a Ruken game; whether a creator under 18 can be paid; the smallest creator payout; whether the slice moves after public launch.
- Reviews: V1's were thumbs up or down from members who played at least 15 minutes; V2 keeps the owner's stars (00:12 UTC card). V1's 15-minute rule may answer V2's open "who may write one".
