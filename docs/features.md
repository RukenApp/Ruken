# Feature map

One line per journey: what a person does, and the test that proves it, written `file` › `test title`
(`tests/features-map.test.ts` fails when a line names a test that does not exist, or a journey test is on no line).

## Ruken as ruken.io shows it

What is hidden there, and how it comes back: [A smaller Ruken](smaller-ruken.md).

- `tests/journeys/as-live.pw.ts` › `on ruken.io someone joins and signs in with an email, and nothing asks for a phone number`
- `tests/journeys/as-live.pw.ts` › `on ruken.io a closed country is told so, and no address is kept`
- `tests/journeys/as-live.pw.ts` › `on ruken.io someone who joined with a phone gets in with it, adds an email and signs in with that`
- `tests/journeys/as-live.pw.ts` › `on ruken.io a hidden page leads to the nearest one that is there, and every page left fits`
- Someone here before the Terms were finished is asked once to agree, then goes on: the last two of these, and `tests/features/shell/hidden.pg.ts`
- `tests/features/shell/hidden-addresses.test.ts` checks every hidden address against the routes there are

## The frame (slice 1)

- `tests/journeys/frame.pw.ts` › `the frame opens Fresh with the top row, tabs and menu`
- Back stays inside the app: `tests/journeys/frame.pw.ts` › `Back from an external entry stays in Ruken in any language`
- The frame fits every layout, including sign-in on a landscape tablet: `tests/journeys/frame.pw.ts` › `nothing spills past the screen and no two controls overlap`
- Keys reach every control, with the ring only for keys: `tests/journeys/frame.pw.ts` › `Tab reaches every control and the ring shows only for keyboard focus`
- A card gives the focus back in Safari's first seconds too: `tests/journeys/give-focus.pw.ts` › `a card gives the focus back to the button that opened it while styles are on their way`. After a change to the page the focus goes through `giveFocus`, which `pnpm lint` checks
- So do the picture viewer and a card over it: `tests/journeys/give-focus.pw.ts` › `a card over the picture viewer, then the viewer, give the focus back while styles are on their way`
- The gamepad reaches every control: `tests/journeys/frame.pw.ts` › `the stand-in gamepad reaches every control`
- In Safari 16.4, the oldest Ruken is built for, the gamepad finds the controls, a list opens over its card and the gamepad keyboard types: `tests/stories/older-browsers.pw.ts`
- Leaving while it loads, then coming back: `tests/journeys/frame.pw.ts` › `a page closed while it loads opens ready next time`
- A slow page: `tests/journeys/frame.pw.ts` › `a page that takes its time lights its place at once and says that it's coming`
- A page that got lost: `tests/journeys/frame.pw.ts` › `a page that couldn't be asked for says so, and Try again opens it`
- The same when the browser doesn't say which page it was, as Safari does now and then: `tests/journeys/frame.pw.ts` › `a lost page that the browser doesn't name still gets its Try again`
- The same on a game's page opened from a link, which puts its clip into the history meanwhile: `tests/journeys/frame.pw.ts` › `a lost page gets its Try again after a game's page put the clip under it`
- Fonts come from Ruken itself: `tests/journeys/frame.pw.ts` › `fonts come from the app's own address`
- The first load stays small: `tests/journeys/frame.pw.ts` › `the app's own script on first load is under 125 KB compressed`
- The gamepad's help card opens from the middle button and from Gamepad help, and B or Close shuts it: `tests/journeys/frame.pw.ts` › `the gamepad's middle button and Gamepad help open the help card, and B or Close shuts it`
- The help card's drawing comes after the page, and the card never waits for it: `tests/journeys/frame.pw.ts` › `the gamepad's help card has its drawing before anyone asks, so it opens whole with no connection`
- `tests/journeys/frame.pw.ts` › `the gamepad's help card opens at once with its labels while its drawing is still coming`
- `tests/journeys/frame.pw.ts` › `an open gamepad help card that missed its drawing gets it when the connection returns`
- Cards few people open come with the press, and the press always gets an answer: `tests/journeys/frame.pw.ts` › `a card whose code is still on its way opens when it arrives, and shutting it gives the focus back`
- `tests/journeys/frame.pw.ts` › `a card whose code doesn't come still answers the press`
- `tests/journeys/frame.pw.ts` › `a card whose code went away with an update opens the new page`
- `tests/journeys/frame.pw.ts` › `signed out, You goes to the sign-in page when its card can't come`
- In Ruken's apps a page runs behind the phone's clock, or the window's own buttons, with nothing to read or press there: `tests/journeys/behind-the-clock.pw.ts` › `in the apps nothing to read or press is behind the clock, signed out`
- `tests/journeys/behind-the-clock.pw.ts` › `in the apps nothing to read or press is behind the clock, signed in and in a game`
- `tests/journeys/behind-the-clock.pw.ts` › `in a browser there is no strip`
- A clip leaves its last frame while the next page comes, and goes on from there on the way back: `tests/journeys/feed-comes-and-goes.pw.ts` › `the feed's clip leaves its last frame while the next page comes, and goes on from there on the way back`
- `tests/journeys/feed-comes-and-goes.pw.ts` › `nothing with glass has a shadow outside itself, which would move its blur on an iPhone`
- `tests/journeys/feed-comes-and-goes.pw.ts` › `sideways, the phone number's hint fits its box`
- A wrong address says so, keeps its 404 and goes to the feed: `tests/journeys/not-found.pw.ts` › `a wrong address says there is nothing here, keeps its 404, and goes to the feed`
- `tests/journeys/not-found.pw.ts` › `a wrong address keeps a member in the app, with its menu`
- `tests/journeys/not-found.pw.ts` › `a form sent to a wrong address gets a 404 too`
- Signed in while the database has trouble, a page says it didn't load, in Ruken's look, and Try again brings it back: `tests/journeys/no-account.pw.ts` › `signed in while the database is down, a page says it didn't load and Try again brings it back`
- `tests/journeys/no-account.pw.ts` › `signed in while the database never answers, a page says it didn't load and Try again brings it back`
- `tests/journeys/no-account.pw.ts` › `signed in while the database is down, the page speaks their language`
- `tests/journeys/no-account.pw.ts` › `signed in while the database is down, what needs no account still answers, and signing out works`
- The page for when nothing else can be drawn has the app's words and colours: `tests/features/shell/trouble.test.ts` › `says what the app's own page says, in its colours, and asks for no other file`

## Words per language (slice 1)

- The browser's language picks the words, and a language Ruken lacks gets English: `tests/lib/words/languages.test.ts` › `gives English when nothing is asked for or nothing matches`
- A new language is one new file, picked with no other change: `tests/lib/words/languages.test.ts` › `is picked by the app's own index with no other change`
- A language file that misses a word fails the type check: `tests/lib/words/languages.test.ts` › `fails a language file that misses a key en.ts has`
- A browser downloads English and the page's own language, never the others: `tests/lib/words/languages.test.ts` › `brings English with the page, and another language only when the page is in it`
- A person gets the language they asked for as another country writes it, and Traditional Chinese readers get their next language: `tests/lib/words/languages.test.ts` › `gives %p the words in %p`
- A number takes the form its language has for it, and "2 days ago" and country names come in that language: `tests/lib/words/grammar.test.ts` › `gives a Russian number the form it takes`
- The language someone picked is kept with their account, and answers them in every browser they sign in on: `tests/features/accounts/language.pg.ts` › `answers in the account's language on a browser that has another or none`
- One picked before signing in becomes the account's, if it had none: `tests/features/accounts/language.pg.ts` › `gives an account with none the one picked in this browser, and only then`
- Texts are in the language of the person who gets them: `tests/features/texts/texts.pg.ts` › `words each text in the language its reader picked, and in English for one Ruken doesn't have`
- Codes and notes about the account are in the language the person picked, else in the page's: `tests/features/accounts/email-sign-in.pg.ts` › `says every code and note in the language the person picked, whoever's page asked`
- On a shared browser, the next person never gets the last one's language: `tests/features/accounts/language.pg.ts` › `never gives one person's language to the next one on the same browser`
- What the server answers someone, such as why a game can't be sent, is in their language, however many ask at once: `tests/lib/words/asked.test.ts` › `answers each request in its own language, however many run at once, and in English where nobody asked`
- Why a game or a listing was sent back is in the maker's language: `tests/features/checks/send-back.test.ts` › `tells a maker why in their language, and staff in English`. Why its files were refused is kept in English and said in the language of whoever reads it: `tests/features/gamefiles/files-check.test.ts` › `is kept in English, and said in their language`
- Staff rooms and the programs' address answer in English: `tests/features/accounts/language.pg.ts` › `answers in English in staff rooms and to programs, whatever the browser is in`
- The Language card lists installed translations: English, Spanish, Brazilian Portuguese, Japanese, Korean, Simplified Chinese, French and Russian.

## No connection (slice 1)

- Losing the network and getting it back: `tests/journeys/connection.pw.ts` › `with the network gone the frame says No connection, and Try again brings it back`

## Health (slice 1)

- The health check, database up: `tests/journeys/site/health.pw.ts` › `/health says ok when the database answers`
- The health check, database down: `tests/journeys/site/health.pw.ts` › `/health says failed with 503 when the database is down`
- The health check, database silent: `tests/journeys/site/health.pw.ts` › `/health says failed with 503 within the budget when the database never answers`
- The app opens with the database down: `tests/journeys/site/health.pw.ts` › `the app still opens while the database is down`
- The health check for every few minutes: `tests/journeys/site/health.pw.ts` › `/health?only=site says ok without the database, so asking it often costs nothing`

## Trips to the database

- What a page asks side by side goes over a few connections at once: `tests/lib/server/db.pg.ts` › `asks side by side over at most four connections, and closes them all when the request ends`
- A connection that never opens fails nothing that another one can answer: `tests/lib/server/pool.test.ts`, and `tests/lib/server/db.pg.ts` › `answers everything when one connection opens and is then silent`
- A request reports the first connection that didn't open, once, though its page was served, and never says where the database is: `tests/lib/server/pool.test.ts`
- How many trips the feed and a game page make, signed out and signed in: `tests/routes/trips.pg.ts` › `the feed, %s`, `a game page, %s` and `the page of a game with a store, %s`

## Privacy and Cookies (slice 1)

- Reading the Privacy page: `tests/journeys/legal.pw.ts` › `the Privacy page opens with its short version and names Sentry and PostHog`
- Jumping to a part of a reading page: `tests/journeys/legal.pw.ts` › `a chip on a reading page jumps to its part`
- The part's heading lands whole on the screen, phone and WebKit included: `tests/journeys/legal.pw.ts` › `a chip lands its part's heading whole on the screen, below the top row`
- Returning to saved choices: `tests/journeys/legal.pw.ts` › `Cookies remembers a saved choice after client navigation`
- Saving, reading back, changing and taking back the cookie choices: `tests/journeys/legal.pw.ts` › `the Cookies page saves a choice, reads it back, changes it and takes it back`
- V1's old cookie yes asks again: `tests/journeys/legal.pw.ts` › `V1's old cookie yes shows both switches off`
- A browser that keeps no cookies is told so, with `Try again`: `tests/journeys/consent-notice.pw.ts` › `a browser that keeps no cookies is told so, starts nothing, and Save works once it keeps them`

## Analytics and error reports (slice 1)

- No record, nothing sent or stored: `tests/journeys/site/telemetry.pw.ts` › `with no record, nothing goes to PostHog or Sentry and nothing is stored`
- V1's old yes, nothing sent or stored: `tests/journeys/site/telemetry.pw.ts` › `with V1's old yes, nothing goes to PostHog or Sentry and nothing is stored`
- Both switches off, nothing sent or stored: `tests/journeys/site/telemetry.pw.ts` › `with both switches off, nothing goes to PostHog or Sentry and nothing is stored`
- PostHog after "Shows what people like": `tests/journeys/site/telemetry.pw.ts` › `with Shows what people like on, PostHog starts and Sentry stays off`
- Browser errors after "Finds what breaks": `tests/journeys/site/telemetry.pw.ts` › `with Finds what breaks on, a broken page reaches Sentry with its environment and release`
- Sentry's code lost on the way, the page still works: `tests/journeys/site/telemetry.pw.ts` › `when Sentry's code cannot come in, the page still works and says errors failed to start`
- Worker errors, always: `tests/journeys/site/telemetry.pw.ts` › `an error in a route on the Worker reaches Sentry with its environment and release`
- The timed jobs say that they ran and which failed, so an hour without them is noticed: `tests/journeys/site/telemetry.pw.ts` › `the hourly jobs' run reaches Sentry with its schedule, and each job that failed with it`

## Preview seed and rollback (slice 1)

- A preview gets its test data: `tests/scripts/seed.pg.ts` › `puts in at least 3 games, 2 makers and 3 accounts, all marked as test data`
- Seeding twice changes nothing: `tests/scripts/seed.pg.ts` › `changes nothing when it runs again: the same row counts and the same ids`
- The seed never writes where it should not: `tests/scripts/seed.test.ts` › `refuses a remote database outside the preview workflow`
- Rolling back the code or the data: written in `docs/rollback.md` (`gh workflow run deploy.yml -f rollback=<version>`; Neon point-in-time restore), done once on a preview and timed there

## Search (slice 2)

- Find games and makers with the keyboard and clear results: `tests/journeys/search.pw.ts` › `search finds games and listed makers, asks before following and clears`
- See the newest games before typing, and pick a kind: `tests/journeys/search.pw.ts` › `before anything is typed, Search shows the newest games and the kinds to pick from`
- Go back into the game they played last: `tests/journeys/search.pw.ts` › `a player goes straight back into the game they played last, from the top of Search`
- Restore searches with browser history: `tests/journeys/search.pw.ts` › `Back and Forward restore the search field and results`
- Recover from an unavailable database: `tests/journeys/search.pw.ts` › `search retries a failed lookup and shows the recovered answer`
- Type with a controller: `tests/journeys/search.pw.ts` › `the gamepad opens the search keyboard, types and erases`
- Keep the latest result when answers arrive out of order: `tests/journeys/search.pw.ts` › `a late answer cannot replace the latest search`
- Submit a search with scripts disabled: `tests/journeys/search.pw.ts` › `Enter searches without JavaScript`
- Open a game and come back to the results: `tests/journeys/search.pw.ts` › `a game found in Search opens, and Back brings the results back`
- Follow a maker from the results and open their page: `tests/journeys/search.pw.ts` › `a player follows a maker from Search and opens their page`
- Follow a maker while signed out: `tests/journeys/search.pw.ts` › `a maker followed in Search while signed out is followed after signing in`
- Find games by their whole genre or mood, and leave Follow off your own row: `tests/features/feed/search.test.ts`

## The feed (slice 2)

- `tests/journeys/feed-edges.pw.ts` › `repeated pages never reorder the list, and with no more to ask for it goes round again`
- `tests/journeys/feed-edges.pw.ts` › `Fresh keeps playing and prefetching past a caught-up marker`
- `tests/journeys/feed-edges.pw.ts` › `prefetch leaves a swipe between clips in place`
- `tests/journeys/feed-edges.pw.ts` › `going offline keeps clips and retry plays the first new clip`
- `tests/journeys/feed-edges.pw.ts` › `leaving during pagination returns to a ready feed`
- `tests/journeys/feed-edges.pw.ts` › `Back keeps the clips someone left, though a first page comes late`
- `tests/journeys/feed-edges.pw.ts` › `a slow first page shows loading, failure and a working retry`
- `tests/journeys/feed-edges.pw.ts` › `leaving while the first page is on its way is not undone`
- `tests/journeys/feed-edges.pw.ts` › `failed pagination retries without replacing a shown clip`
- `tests/journeys/feed-edges.pw.ts` › `an account button pressed while a tab is on its way opens at once, and the late tab leaves it alone`
- `tests/journeys/feed-edges.pw.ts` › `a tab, Search or Back pressed after an account button wins over its late sheet`
- `tests/journeys/feed-edges.pw.ts` › `Search or Back pressed after a tab wins over the late tab`
- `tests/journeys/feed-edges.pw.ts` › `a tab pressed after Search or a game wins, though theirs answers first`
- `tests/journeys/feed-edges.pw.ts` › `a stuck tab pressed again asks again, and leaves the page behind it alone`
- `tests/journeys/feed-edges.pw.ts` › `a tab pressed just as another tab's page comes in still opens`
- `tests/journeys/feed-edges.pw.ts` › `a tab whose address could not be asked for goes out, and works when pressed again`
- `tests/journeys/feed-edges.pw.ts` › `a swipe made before the page's script arrives keeps its place`
- `tests/journeys/feed-edges.pw.ts` › `playing from a clip and pressing Back returns to that clip`
- See the first clip's picture before any script comes: `tests/journeys/feed.pw.ts` › `the feed's first clip has its picture before any script comes, and no style sheet holds the page up`
- `tests/journeys/feed.pw.ts` › `keyboard and gamepad reach feed controls with rings while pointer clicks and scrolling stay clear`
- `tests/journeys/feed.pw.ts` › `feed controls fit short portraits and landscape tablets with browser bars`
- `tests/journeys/feed.pw.ts` › `Fresh prefetches across rounds without moving or replacing earlier clips`
- `tests/journeys/feed.pw.ts` › `dismissing the sign-in card by pointer leaves no ring on You`
- `tests/journeys/feed.pw.ts` › `a slow downlink limits the first clip before a download has been measured`
- `tests/journeys/feed.pw.ts` › `Fresh redirects, plays muted and fits the viewport with one row of tabs`
- `tests/journeys/feed.pw.ts` › `sound follows one active clip and a reload is muted`
- `tests/journeys/feed.pw.ts` › `the gamepad and sideways swipes switch tabs and retain Fresh`
- `tests/journeys/feed.pw.ts` › `Tab or gamepad right pressed while a clip slides in does not bring the old clip back`
- `tests/journeys/feed.pw.ts` › `every signed-out action asks first and both account destinations return to the feed`
- `tests/journeys/feed.pw.ts` › `Share copies the game link, opens More ways and QR, and asks before sending`
- `tests/journeys/feed.pw.ts` › `Search opens the shared game first and swiping keeps its address`
- `tests/journeys/feed.pw.ts` › `failed clips keep Play and retry one size smaller or skip`
- `tests/journeys/feed.pw.ts` › `keys keep the control slot, shortcuts and desktop step buttons work`
- `tests/journeys/feed.pw.ts` › `the rail serves real byte ranges and the open ranker reports health`
- `tests/journeys/feed.pw.ts` › `the gamepad chooses Play first, closes the card and moves to Studio`
- `tests/journeys/feed.pw.ts` › `tabs wait for Enter and search replacements leave Back inside Ruken`
- `tests/journeys/feed.pw.ts` › `feed, account cards and search controls have no missing destination`
- Like a clip with two taps, and open its game with one: `tests/journeys/feed-touch.pw.ts` › `two taps on a clip like it and stay in the feed, and one tap opens its game`
- Pull the first clip down for a new feed: `tests/journeys/feed-touch.pw.ts` › `pulling the first clip down asks for the feed again, and a short pull doesn't`
- Say whose fault it is when clips don't load: `tests/journeys/feed-touch.pw.ts` › `clips that Ruken itself couldn't send say so, without blaming the connection`
- Leave a game's page with one Back after loading it again: `tests/journeys/feed-touch.pw.ts` › `a game's page loaded again takes one Back to leave, as it did before`
- The second tap may be slow to lift: `tests/journeys/feed-touch.pw.ts` › `a second tap that is slow to lift still likes the clip`
- Press another button right after tapping a clip: `tests/journeys/feed-touch.pw.ts` › `a button pressed right after one tap on a clip wins over the game`
- `tests/journeys/site/feed-budget.pw.ts` › `the phone feed stays under 125 KiB and starts within 2.5 seconds on 4G`
- `tests/journeys/site/feed-budget.pw.ts` › `on a phone, a vertical finger swipe advances one clip and a sideways swipe opens Followed`
- A swipe that starts on a game's name, Play or a side button scrolls too: `tests/journeys/site/feed-budget.pw.ts` › `on a phone, a swipe that starts on the caption, Play or a rail button moves the clips and presses nothing`
- `tests/journeys/site/first-load-budget.pw.ts` › `the first load's count waits for script fetched ahead, and for its answer when that is held back`

Search coverage is listed above. The supporting checks cover the remaining feed journeys.

- Ranker timeout and fallback to open order are covered in `tests/features/feed/ranker.test.ts` › `when it takes longer than 800 ms` and `when its answer is not shaped right`.
- Seeded ladders and a second seed are covered in `tests/scripts/seed.pg.ts` › `matches the encoded rows to the sample files and keeps the two excluded games distinct` and `preserves every row including updatedAt when it runs again`.
- Safe re-encoding is covered in `tests/scripts/reencode-clips.test.ts` › `plans, encodes both shapes once, probes and serves the ladder, then deletes only verified HLS`.
- The pinned ranking contract is checked in `tests/v1-copies.test.ts` and replayed in `tests/features/feed/ranker.test.ts` › `the open ranker gives the feed #329 shipped (old against new)`.
- The encoder and automatic size choice are checked in `tests/cloudflare/encoder-ladder.test.ts` and `tests/lib/files/pick-size.test.ts`. The first also checks the stills and the sound that our AI looks at. They are made only when they are asked for, and no address opens them: `tests/features/games/ladders.test.ts`.
- Migration and rollback are checked in `tests/features/feed/repository.pg.ts` › `migrations match the complete Prisma schema` and `rolls back and reapplies clip_ladders preserving every original clip field`.

## Accounts and getting in (slice 3)

- `tests/journeys/accounts-signin.pw.ts` › `sign in works for existing accounts, pauses after ten wrong tries, and password reset by text signs back in`
- `tests/journeys/accounts-signin.pw.ts` › `signing in gives up when no answer comes, keeps what was typed and tries again, on the oldest browsers too`
- `tests/journeys/accounts-signup.pw.ts` › `a parent's text whose answer was lost is not called a failure on the next try`
- A checked code always ends with a whole account, even when the sheet was closed: `tests/features/accounts/accounts.pg.ts` › `checks the code and saves the password in work that outlives a closed sheet`
- `tests/journeys/accounts-signup.pw.ts` › `an adult visitor signs up with code, name, handle suggestions, and country then returns to their destination`
- `tests/journeys/accounts-signup.pw.ts` › `an under-13 birth date shows the age refusal and stores nothing`
- `tests/journeys/accounts-signup.pw.ts` › `a 13-year-old in Quebec sees the age refusal, which says 14, and nothing is stored or texted`
- The youngest age is 13, and 14 in Quebec, on the server and at Chicago midnight on the birthday. Canada asks for the province before the text, and a press without one says `Pick your province first.` A 13-year-old's account can't move to Quebec: `tests/features/accounts/accounts.pg.ts` and `tests/features/accounts/age.test.ts`
- `tests/journeys/accounts-signup.pw.ts` › `a 13-year-old who picks Quebec only after signing up has the new account removed`. An account made over 24 hours ago, one that ever had a place, and one with anything of its own stay: `tests/features/accounts/new-account.pg.ts`
- `tests/journeys/accounts-signup.pw.ts` › `a new account removed while the connection drops starts over on the next try`
- `tests/journeys/accounts-signup.pw.ts` › `a closed country shows Tell me when and records the waitlist request without texting`
- Everything a phone number does here, an email does too, with the same codes, limits, pauses and bans: `tests/features/accounts/email-sign-in.pg.ts`
- `tests/journeys/accounts-email.pw.ts` › `a teen joins with an email, asks a parent by email, forgets the password and signs back in`
- `tests/journeys/accounts-email.pw.ts` › `asking for a new password with an email no account uses never says a code went, and sends nothing`
- `tests/journeys/accounts-email.pw.ts` › `someone with a phone number adds an email in Settings, then signs in with it`
- `tests/journeys/accounts-email.pw.ts` › `a right code whose answer was lost, joining or with a new password, still gets in on the next try`
- `tests/journeys/accounts-email.pw.ts` › `a closed country takes an email to tell, and China points to email`
- `tests/journeys/accounts-email.pw.ts` › `an adult in Australia joins with an email, and someone of 17 can't`. New Zealand and Japan work the same: `tests/features/accounts/accounts.pg.ts`
- `tests/stories/getting-in.pw.ts` › `someone from the United States signs in with their phone number while in Australia`
- While `ADULTS_ONLY` is `yes` ([how it works](adults-only.md)), sign-up asks for 18 everywhere, and an account of someone under 18 opens one page, where they can download their details or delete it: `tests/features/accounts/adults-only.pg.ts` and `tests/stories/adults-only.pw.ts`. The rules for younger people above hold without it
- While `INVITE_ONLY` is `yes`, an invite link lets someone straight in and whoever joins without one waits for the Owner: `tests/journeys/private-beta.pw.ts` › `the Owner's link lets someone in, and someone without one waits until the Owner lets them in`
- The Owner turns a link off and it lets nobody else in: `tests/journeys/private-beta.pw.ts` › `a link the Owner turned off lets nobody else in`
- Someone who waits can delete their account and bring it back: `tests/journeys/private-beta.pw.ts` › `someone on the wait list deletes their account, changes their mind, and still waits`
- Links that are made up, off or used up, the last place taken by two at once, and a place given back when a sign-up fails: `tests/features/accounts/invites.pg.ts`. What the Owner may press and what the Record keeps of it: `tests/features/staff/owner.pg.ts`. What the cards and pages say while it is on: `tests/stories/private-beta.pw.ts`
- `tests/journeys/accounts-codes.pw.ts` › `a mistyped number is changed, a wrong code says so, and only the newest code joins`
- `tests/journeys/accounts-codes.pw.ts` › `someone who already has an account is led from joining to signing in`
- `tests/journeys/accounts-codes.pw.ts` › `three wrong codes stop a new password until another code is sent`
- `tests/journeys/accounts-codes.pw.ts` › `keys alone can join`
- `tests/journeys/accounts-codes.pw.ts` › `keys alone can sign in after a wrong password`
- An easy password is refused when it is picked, and an old one still signs in: `tests/features/accounts/easy-password.test.ts` › `refuses what somebody guessing tries first`
- Nobody can take a name that sounds like Ruken itself, and someone called Ruken can use theirs: `tests/features/accounts/handle.test.ts` › `knows a name that sounds like Ruken itself from a person who is called Ruken`
- `tests/features/accounts/accounts.pg.ts` › `takes no easy password and no name that sounds like Ruken's own`
- `tests/journeys/accounts-codes.pw.ts` › `a gamepad alone can put a saved password right and sign in`
- `tests/journeys/accounts-codes.pw.ts` › `a parent says no, the teen hears it, and only another parent can be asked`
- The migration and its rollback are rehearsed in `tests/scripts/slice11-email-sign-in.pg.ts`

- First-visit cookies notice saves choices, switches language, and gates telemetry: `tests/journeys/consent-notice.pw.ts` › `the first-visit cookie notice saves choices, preserves focus across What always stays, and gates telemetry`
- On a public page the notice is a small card in the corner, and the page stays open to read and press: `tests/journeys/consent-notice.pw.ts` › `on a public page the notice waits in the corner while the page stays open to read and press`
- Returning visitors can save both choices in the notice — `tests/journeys/consent-notice.pw.ts` › `Save replaces V1 HttpOnly consent and keeps both services on across reload`
- Returning visitors can change their choices on Cookies — `tests/journeys/consent-notice.pw.ts` › `a direct Cookies visit can replace V1 HttpOnly consent`
- Search files and machine requests leave consent alone — `tests/journeys/consent-notice.pw.ts` › `only page visits with stale consent expire the cookie`
- An older yes to "Shows what people like" is asked about once more, from the day that switch speaks of games: `tests/journeys/consent-notice.pw.ts` › `an older yes to Shows what people like is asked about once more when that switch speaks of games`. Until it is answered it counts for screens and not for games, and that day is the one the live words use: `tests/features/shell/consent.test.ts` and `tests/features/kit/covered.test.ts`. In Settings it starts off: the story `scook older yes`, checked by `tests/stories/looks.pw.ts`.
- The notice is one small card everywhere, with No thanks and Yes the same size and Choose for the two switches. It never shows with a sign-in sheet: `tests/journeys/consent-notice.pw.ts` › `Yes and No thanks each answer in one press, and a browser that keeps no cookies can still say no`
- Cloudflare's visit counter starts with "Shows what people like" and stops with it: `tests/features/shell/analytics.test.ts` › `comes only with a token, once, and sends nothing after a no`. Cloudflare's automatic setup for ruken.io must stay off, or it counts before the yes.
- An older no stays a no: `tests/journeys/consent-notice.pw.ts` › `an older no to Shows what people like is never asked about again`
- A teen asks a parent by texted link and the parent says yes or turns it off: `tests/journeys/parent-yes.pw.ts` › `a teen texts a parent link, the parent says yes to unlock the learned feed, and Change to no turns it off`

## Slice 3 game pages and age check

- `tests/journeys/game-page.pw.ts` › `tapping a clip opens the bento game page with about, facts, updates, achievements, and media marks`
- `tests/journeys/game-page.pw.ts` › `media thumbnails mark screenshots and videos and the viewer navigates with keyboard and gamepad`
- `tests/journeys/game-page.pw.ts` › `Sign in from Report survives a late game route lookup`
- `tests/journeys/game-page.pw.ts` › `All reviews survives a late game route lookup`
- `tests/journeys/game-page.pw.ts` › `a press while a direct game link puts its clip under the page still opens the next game`
- `tests/journeys/game-page.pw.ts` › `All reviews pressed while a direct game link puts its clip under the page still leads back to the game`
- `tests/journeys/game-page.pw.ts` › `a press just before a direct game link puts its clip under the page still leads back to the game`
- `tests/journeys/game-page.pw.ts` › `browser Back from a direct game link reveals its clip`
- `tests/journeys/age-check.pw.ts` › `18+ games return 404 to signed-out and teen viewers and run the age check once for adults`
- `tests/journeys/feed.pw.ts` › `Back to Followed after Search still loads Fresh`
- `tests/journeys/feed.pw.ts` › `Back during route resolution reveals the shared game instead of Fresh`
- `tests/journeys/feed.pw.ts` › `Back restores the visible clip after swiping through a shared game feed`
- `tests/journeys/game-page.pw.ts` › `the top row signs a visitor in and brings them back to the game`
- `tests/journeys/game-page.pw.ts` › `sign-in keeps the interrupted Play or Share destination`
- `tests/journeys/age-check.pw.ts` › `the age check goes back to the game or the extra it was asked for, and nowhere else`
- `tests/journeys/age-check.pw.ts` › `the waiting age check keeps keyboard focus across a poll and shows the result in place`
- Both sides of a game page fill with no hole between their cards: `tests/stories/game-page.pw.ts` › `Games/Game page / each side fills on its own, with no hole between its cards`
- A genre or mood on the page finds more like it: `tests/journeys/game-page-edges.pw.ts` › `a kind of game on the game page finds more of that kind, and Back returns to the game`
- `tests/journeys/game-page-edges.pw.ts` › `the maker's name on a clip and on the game's page opens their page, and Back returns`
- `tests/journeys/game-page-edges.pw.ts` › `a maker's own name opens their page from the clip and the game, and keys keep it clear of the top row`
- `tests/journeys/game-page-edges.pw.ts` › `a maker with no page of their own yet has a name that leads nowhere`
- `tests/journeys/game-page-edges.pw.ts` › `a maker followed on their page is followed on the clip that Back returns to`
- `tests/journeys/game-page-edges.pw.ts` › `More from this maker opens the next game, and Back returns to the first`
- `tests/journeys/game-page-edges.pw.ts` › `a game that isn't there says so, keeps its 404, and leads to Search`
- `tests/journeys/game-page-edges.pw.ts` › `the game page with no connection says so, and it comes back with the connection`
- `tests/journeys/game-page-edges.pw.ts` › `a connection that is slow to come back still brings the game page back by itself`
- `tests/journeys/game-page-edges.pw.ts` › `a game page or Play that breaks says so and leads to the feed`
- `tests/journeys/game-page-edges.pw.ts` › `keys alone open the inner pages of a game, and Escape goes back a page at a time`

## Membership at $0 (slice 3)

- Signed-out Play returns through Join free to the running game in `tests/journeys/join-and-play.pw.ts` › `tapping Play signed out signs in, joins for $0 without a payment method, and launches the game`
- A game plays in a cross-origin sandboxed frame with the R tab, the Play card, Start over, and Report a problem: `tests/journeys/play.pw.ts` › `a game loads in a cross-origin sandboxed iframe with draggable R tab, Play card, restart, and problem report`
- A game's page opens only in Ruken's frame, loads nothing from an address its maker didn't list, and can't turn the frame into another page: `tests/journeys/safe-pages.pw.ts` › `a game opens only in its frame, brings in nothing from elsewhere, and can't become another page`
- Ruken's own pages say what they may load: `tests/journeys/safe-pages.pw.ts` › `Ruken's own pages load all they need under their own rules, and run no script that isn't theirs`
- The gamepad keyboard comes up on the Play card: `tests/journeys/play.pw.ts` › `someone with a gamepad pauses a game and types what is wrong with it`
- The loading screens recover from slow, failed, and offline states: `tests/journeys/play-edges.pw.ts` › `game loading handles failure, retry, Tell the maker, and offline play without losing the game`
- `tests/journeys/play-edges.pw.ts` › `Tell the maker can be pressed again when it didn't send, and Go back leaves the game that won't load`
- A problem report that fails: `tests/journeys/play-edges.pw.ts` › `a problem report that doesn't send says so, and sends once on the next press`
- A game made with Unreal 5 gets its threads and no other game does, and a browser that can't run it says so: `tests/journeys/play-unreal.pw.ts` › `an Unreal game gets its threads where the browser has them, and any other browser says which to use`. Its card is asked for again if it was lost: `tests/journeys/play-unreal.pw.ts` › `a card that didn't come is asked for again, and the game never starts in its place`. What the gate sends: `tests/features/play/gate.test.ts`. How big its files may be: `tests/features/gamefiles/files-check.test.ts`
- Playing with keys alone: `tests/journeys/play-edges.pw.ts` › `keys alone move the game menu, look round the pause card and go back to the game`
- Full screen: `tests/journeys/play-edges.pw.ts` › `a game takes the whole screen and gives it back`
- A Play link that goes nowhere: `tests/journeys/play-edges.pw.ts` › `Play for a game that isn't there or is off Ruken says so, and leads on`
- Time played, and Keep playing: `tests/journeys/play-edges.pw.ts` › `time in a game counts only while someone plays, and brings it to Keep playing`
- A game that needs a gamepad: `tests/journeys/play-edges.pw.ts` › `a game that needs a gamepad asks for one first, and starts by itself once it is there`
- A play page that is loaded while its clip isn't there yet: `tests/journeys/play-edges.pw.ts` › `a clip that doesn't come leaves the play page loaded`
- A big game that is slow to come: `tests/journeys/play-edges.pw.ts` › `a big game that is still loading isn't called broken while its files are there`
- Search forgives a typing slip when nothing has the words as typed: `tests/features/feed/search.test.ts`
- Postgres covers concurrent beta joins, retries, inactive accounts, existing memberships, access past the period end and dormant webhook deduplication in `tests/features/membership/membership.pg.ts`. Provider checks and rollback are rehearsed in `tests/scripts/beta-membership-migration.pg.ts`.

## Settings, deletion, and the CLI (slice 3)

- Settings changes name, `@handle`, phone, password, language, and cookies: `tests/journeys/settings.pw.ts` › `Settings updates name, handle, phone with old-number notice, password, language, and cookies`
- Animations, on or off for this device: `tests/journeys/moves.pw.ts` › `Animations in Settings turns every move off on this device, and on again`
- One page follows another with a move: `tests/journeys/moves.pw.ts` › `a page moves in from the side it lies on, and one that asks for less motion stays still`
- Back pressed while a page still comes in goes back with a move too: `tests/journeys/moves.pw.ts` › `Back pressed while a page still comes in moves the page back`
- The opening screen shows when someone opens one of Ruken's apps, never from one of its pages to the next, and a page that is a card comes with its card: `tests/journeys/moves.pw.ts`, once with animations on and once with them off
- `tests/journeys/moves.pw.ts` › `a page whose script never comes still offers Try again, from inside Ruken too`
- `tests/journeys/moves.pw.ts` › `the page that goes stays whole until the next one is over it`
- The menu stays in one spot from the feed to every page that has it: `tests/journeys/moves.pw.ts` › `the menu keeps its shape and place between the feed and the other pages`
- Sessions and CLI computers: `tests/journeys/devices-and-cli.pw.ts` › `Where you're signed in manages browser sessions and CLI computers approved through /me/link`
- Delete my account, keeping it, and the purge: `tests/journeys/account-deletion.pw.ts` › `Delete my account starts the 14-day wait, a sign-in keeps the account, and the purge hands live games to Ruken`
- `tests/journeys/settings-edits.pw.ts` › `every row of Settings opens its card, and Back returns to Settings`
- `tests/journeys/settings-edits.pw.ts` › `a new phone number is turned down for a wrong password, a taken number or a wrong code, and nothing changes until it is right`
- `tests/journeys/settings-edits.pw.ts` › `someone who forgot their password gets a code in Settings and picks a new one`
- `tests/journeys/settings-edits.pw.ts` › `a name or address that can't be used says why, and what was typed waits for the connection`
- `tests/journeys/settings-edits.pw.ts` › `someone with only an email changes it, forgets the password and adds a phone, with every code by email`
- `tests/journeys/settings-edits.pw.ts` › `a teen whose parent said yes turns learning off, and a choice that doesn't save goes back`
- `tests/journeys/settings-edits.pw.ts` › `a deletion can be backed out of, says when it didn't go through, and waits for a staff role to go`
- `tests/journeys/settings-edits.pw.ts` › `a device that wasn't signed out stays on the list, and says so`
- `tests/journeys/settings-edits.pw.ts` › `No keeps a computer out, and a code that is wrong or was answered says so`
- `tests/journeys/settings-edits.pw.ts` › `a Settings card whose code doesn't come says so, and Try again opens it`
- `tests/journeys/settings-edits.pw.ts` › `keys alone can change a name in Settings`
- `tests/journeys/settings-edits.pw.ts` › `a gamepad alone can change a name in Settings`
- A deletion whose files can't all be deleted, or that staff's take-down or its undoing meets, leaves no file and no empty game: `tests/features/accounts/purge-leftovers.pg.ts`.
- Deleting an account keeps only the files players have of each live game that passes to Ruken. Older versions, unsent ones and half finished copies go, and one that somebody is still playing goes the next day: `tests/features/accounts/purge-leftovers.pg.ts`.
- Deleting an account also deletes its number from "Tell me when" and its wrong password tries: `tests/features/accounts/purge.pg.ts`.
- Changing your number deletes the old one from "Tell me when": `tests/features/accounts/accounts.pg.ts`.
- Wrong password tries are forgotten a day after the last one, by the hourly sweep: `tests/features/accounts/sign-in-guards.pg.ts` › `forgets a number a day after its last wrong guess, and not a moment sooner`
- The password is asked again before a computer is let in, a key is made or the account is deleted, and a code in an address lets nothing in: `tests/features/studios/helper-keys.pg.ts`, `tests/api/v1-cli.pg.ts`, `tests/journeys/account-deletion.pw.ts` and `tests/journeys/devices-and-cli.pw.ts`. The three pages for someone suspended, under 18 or waiting for an invite don't ask, on purpose: anyone can leave, and the 14 days with "Keep my account" undo it.
- A sign-in from a new kind of device or a new country sends an email with a way to change the password: `tests/features/accounts/email-sign-in.pg.ts`.
- The "Tell me when" text goes once and then the number is deleted (nothing sends it yet): `tests/features/accounts/opening-text.pg.ts`.
- `tests/journeys/settings.pw.ts` › `signed-out You in the shared frame restores focus for keys and clears it for taps`
- `tests/journeys/settings.pw.ts` › `signed-out You in the feed continues to /me after sign-in`

## The maker page (slice 4)

- Edit the page one question at a time. `tests/journeys/page-editor.pw.ts` › `a maker changes the address, name, one line, photo, colours, and links one question at a time`
- A new photo shows on the page, the game's page, and the cards over a game while it loads and is paused, and the next one takes its place: `tests/journeys/studio/photo-everywhere.pw.ts` › `a maker's new photo shows everywhere others see their name, and the next one takes its place`. The feed someone comes back to has it too: `tests/journeys/studio/photo-everywhere.pw.ts` › `the feed that comes back after another page has each maker's photo as it is now`. When a photo shows, and that every picture of a person is given one: `tests/features/accounts/face.test.ts`
- Take the page down and put it back. `tests/journeys/page-editor.pw.ts` › `a maker takes the page down so others get the missing page and puts it back`
- See the page while picking its colours, photo or banner, before saving. `tests/journeys/page-editor.pw.ts` › `a maker sees the page while picking its look, and a key's place stays clear of it`
- The browser tab says the page it is on. `tests/journeys/page-editor.pw.ts` › `a page that names its own tab doesn't leave that name on the next one`
- A maker's page shows games, links, and social icons in its colours: `tests/journeys/maker-page.pw.ts` › `a maker page shows the photo, game tiles, links, and social icons in its theme and counts a link tap`
- Report this page: `tests/journeys/maker-page.pw.ts` › `a member reports a page, changes the report, and takes it back`

## Playtests (slice 4)

- Ask to playtest, the maker's yes, and playing free: `tests/journeys/playtest.pw.ts` › `a player asks to playtest, the maker lets them play, and they play free as a playtester`
- `tests/journeys/playtest.pw.ts` › `asked signed out, and closed to asks by the time they are signed in, a playtest is never asked for later by itself`
- The invite link, a new link, No, Stop, and Leave: `tests/journeys/playtest.pw.ts` › `the invite link makes a playtester, a new link ends the old one, and No, Stop, and Leave each show the right page`
- Undo after No and after Stop, and how many ask on the game's Playtesters tile: the first two of these. Who may be put back: `tests/features/playtest/playtest.pg.ts`.
- Fifty at a time, More, and answering someone from further down: `tests/journeys/playtest.pw.ts` › `a maker sees fifty who ask at a time, and answers one from further down`
- Someone the maker blocked isn't on the list and the invite link does nothing for them, and only adults' photos show: `tests/features/playtest/playtest.pg.ts`.
- A maker is emailed when people ask to playtest, once a day at most, until they turn it off: `tests/features/notices/notices.pg.ts`. Its migration and rollback: `tests/scripts/playtester-emails.pg.ts`.
- All of it as ruken.io shows it, while other things are hidden: `tests/journeys/as-live.pw.ts` › `on ruken.io a player wishlists a game that isn't out, playtests it, and plays it the moment it comes out`
- A playtest is over the moment its game comes out: nobody can ask, be let in or be invited, the invite link and the maker's old room lead to the game, and who took part is kept (slice 11c). A game with no day of its own comes out when Ruken opens: `tests/features/playtest/playtest.pg.ts`.
- On that same moment the game is in its wishlisters' inbox, and in a text to those who asked: `tests/features/texts/texts.pg.ts`.
- A game that comes off Ruken before it is out: `tests/journeys/studio/playtest-off.pw.ts` › `a playtest stops while its game is off Ruken, and goes on when the game is back`

## Try it first (slice 4b)

- The maker's link, Copy, playing with the bar, the link once it has stopped, a new one, and a draft's link for a stranger: `tests/journeys/tries.pw.ts` › `a maker tries a game before it is sent, on this screen or by its link, and makes a new link when the old one stops`
- A playtester plays the newest files, nothing they earn is sent, and anyone else sees who can play and can ask to: `tests/journeys/tries.pw.ts` › `a playtester plays the newest files by the link, and anyone else can ask to`
- Who a link opens for, the seven days, the stricter age, and files that were sent back: `tests/features/playtest/tries.pg.ts`.

## Studio and adding a game (slice 4)

The [CLI and MCP tests](../tests/api/v1-cli.pg.ts) cover the same submission and live game flow from a computer. An older live game with blank answers takes them one at a time, and `set`, `game` and `update` say what is still to answer. The [parity test](../tests/packages/ruken-parity.test.ts) checks maker actions against the command list.

- A new maker sees the three steps and starts a game: `tests/journeys/studio-start.pw.ts` › `a new maker opens Studio from the plus button, sees the three steps, and starts a first game`
- The nine questions save one at a time and Finish later keeps them: `tests/journeys/studio-questions.pw.ts` › `a maker answers the nine questions with each rule refused in its own words and Finish later keeps every answer`
- The age is worked out from what is in the game: `tests/journeys/studio-questions.pw.ts` › `the content answers set the age mark and a refused answer blocks Next`
- Default answers and exact release times: `tests/journeys/studio-questions.pw.ts` › `Next accepts the default content answers and a saved release minute stays selected`
- GitHub connect, the copy, and its refusals: `tests/journeys/studio-files.pw.ts` › `a maker connects GitHub, picks a project, copies the game, and sees each refusal`
- A .zip from a computer, its refusals, Stop, and a lost connection: `tests/journeys/studio/versions.pw.ts` › `a maker with no GitHub sends a .zip, sees why one can't be used, stops one, tries a lost one again, and plays the game`
- The Short guide for each engine beside Made with: `tests/journeys/studio-files.pw.ts` › `each engine's Short guide opens beside the question, and what was typed there stays`
- Clips and pictures go up, are measured, and are counted: `tests/journeys/studio-clips.pw.ts` › `clips of 15 to 60 seconds and three pictures go up, a long clip is refused, and the fifth is the most`
- A picture goes, comes back with Undo, and each stays so when the page opens again: `tests/journeys/studio-clips.pw.ts` › `a picture of a game that is out is removed, brought back, and removed for good`
- Stop, a lost connection and Remove: `tests/journeys/studio/uploads.pw.ts` › `a clip is stopped on its way, sent again after a lost connection, and removed`
- The maker deal, the check, and Send for a check: `tests/journeys/studio-send.pw.ts` › `a maker agrees to the deal, tries the game, reads the machine's report, and sends it for a check`
- Before the first send, Ruken asks once whether they made the game or may use everything in it, on the website and in the command line: the first of these, `tests/features/studios/owners-ok.pg.ts` and `tests/api/v1-cli.pg.ts`
- A website that the machine found: `tests/journeys/studio/changes.pw.ts` › `a maker lists a website the machine found in their files, then sends the game`
- A draft is thrown away: `tests/journeys/studio-send.pw.ts` › `a maker throws a draft away after its question`
- Another maker gets nothing from any address about a game, and changes nothing there: `tests/api/other-makers-game.pg.ts`.

## A studio with several people (slice 4b)

- Someone starts a studio, asks a friend on, who sees its numbers and changes nothing, and hands over what they may do: `tests/journeys/studio/team.pw.ts` › `someone starts a studio and asks a friend on, who sees its numbers and nothing else until they are made an Owner`
- A studio's name and address, changed from its rooms: `tests/journeys/studio/team.pw.ts` › `an Owner finds their studio's name and address in its rooms and changes both, and their own page stays as it is`
- Going, with someone who takes over or for good: `tests/journeys/studio/team.pw.ts` › `the only Owner of a studio says who takes over, or closes it for good`
- What is saved goes to the studio the page was opened for: `tests/journeys/studio/team.pw.ts` › `what someone saves goes to the studio the page was opened for, whichever they work in by then`
- A studio is used like an account: it follows back from its Inbox, its team sees who did it, and a press on a page that shows another account does nothing: `tests/journeys/studio/use-as.pw.ts` › `a studio follows back, its team sees who did it, and no press lands on an account its page didn't show`
- Someone who switches to a studio in another tab gets a feed of the studio's, with nothing they liked themselves: `tests/journeys/studio/use-as.pw.ts` › `the feed left open while they switch in another tab starts again as the studio`
- A player's question to a studio stays with that studio: `tests/journeys/studio/team.pw.ts` › `a player's question to a studio opens and leads back in that studio, whichever they work in by then`
- Asking for another look at a studio's page goes from the studio whose editor is open: `tests/journeys/studio/team.pw.ts` › `an Owner asks for another look at their studio's page from its own editor, and never about their own page`
- A studio Ruken paused, why, and asking for another look: `tests/journeys/studio/team.pw.ts` › `an Owner of a studio Ruken paused hears why and asks for another look, and works there again once it is back`
- Someone who can edit changes a game's page and asks, and an Owner sends it back, looks again when it changed meanwhile, and says yes: `tests/journeys/studio/owners-ok.pw.ts` › `someone who can edit changes a game page, and nothing goes for a check until an Owner says yes to it`
- The same for an achievement: `tests/journeys/studio/owners-ok.pw.ts` › `someone who can edit writes an achievement, which an Owner sends back and then for a check`. With someone in Japan on the team the Owner writes no note: `tests/features/studios/owners-ok.pg.ts`.
- The same for a language: `tests/journeys/studio/owners-ok.pw.ts` › `someone who can edit writes a language, which an Owner reads and sends for a check`
- What stays with an Owner, whose name stands beside a change, and what a yes covers: `tests/features/studios/owners-ok.pg.ts`. Its migration and rollback: `tests/scripts/slice4b-owners-ok.pg.ts`.
- A maker moves a game they already have into their studio: `tests/journeys/studio/team.pw.ts` › `a maker moves a game they already have into their studio, and players find the same game under the studio's name`. Which games stay where they are, and who may move one: `tests/features/studios/move.pg.ts`.
- Which studio someone works in, an invite they say no to, being shown on a studio's page, and being taken off its team: `tests/journeys/studio/team.pw.ts` › `someone picks where they work, says no to an invite, shows on a studio's page again, and is taken off its team`
- Who can be asked and by whom, who may change what, what each may open, and what happens to a studio when its only Owner's account goes: `tests/features/studios/studios.pg.ts`.
- Open in production from the day in `STUDIOS_SINCE`, the owner's day, and shut before it: `tests/routes/studios-gate.test.ts`.
- Nobody on staff decides about a studio they are on the team of, while someone else could: `tests/features/staff/own-case.pg.ts`, `look-again.pg.ts` and `standing.pg.ts` beside it.
- The migration and its rollback: `tests/scripts/slice4b-studios.pg.ts`.
- A maker picks what Ruken emails them, is told when it didn't save, and finds it as they left it: `tests/journeys/studio/notices.pw.ts` › `a maker picks what Ruken emails them, is told when it didn't save, and finds it as they left it`
- What is told, to whom, when and only once: `tests/features/notices/notices.pg.ts`. Its migration and rollback: `tests/scripts/slice4b-notices.pg.ts`.
- The same for a player's three kinds, playtests, wishlist and new games from makers they follow, on until they turn one off. The third is on from `FOLLOW_EMAILS_SINCE`: `tests/journeys/player-emails.pw.ts` › `a player picks what Ruken emails them, is told when it didn't save, and hears once that they got into a playtest`. Who is told what: `tests/features/notices/player.pg.ts`. A wishlist game that leaves Ruken and comes back is told once. Its migrations and rollbacks: `tests/scripts/player-notices.pg.ts`, `tests/scripts/follow-emails.pg.ts`.
- Every email of news has a link that stops all of its kind, with one press and no sign-in, and a mail app's own Unsubscribe does the same: `tests/journeys/player-emails.pw.ts` › `someone who isn't signed in stops a kind of email from its link, with one press`. Whose link it is, and that opening it stops nothing: `tests/features/notices/player.pg.ts` and `tests/features/notices/notices.test.ts`.

### History, undo and keys

- An Owner sees what someone changed, looks at it and undoes it, and players have the old words again: `tests/journeys/studio/history.pw.ts` › `an Owner sees in History what someone changed, looks at it and undoes it, and players have the old words again`
- A key made on the site changes a game for its studio, and stops when it is removed: `tests/journeys/studio/history.pw.ts` › `a key made on the site changes a game for its studio, shows in History, and stops when it is removed`
- A computer is let in with a role: `tests/journeys/studio/history.pw.ts` › `a computer is let in to edit a studio's games and nothing else`
- What is written down, what an undo does to what players have, what it leaves alone, and what stays of someone who left: `tests/features/studios/history.pg.ts`. How each line reads: `tests/features/studio/history.test.ts`. What an undo, a take-down and GitHub may not pass on or claim: `tests/features/studios/history-holds.pg.ts`.
- What each key may do, what ends one, and what GitHub sends by itself: `tests/features/studios/helper-keys.pg.ts`.
- Open in production from the day in `HISTORY_SINCE`, with the Privacy lines the owner approved, and shut before it: `tests/features/studios/open.test.ts`.
- A game that moves to a studio takes its history along, its maker's own keys stop opening it, and only files from after the move are sent by themselves: `tests/features/studios/helper-keys.pg.ts` › `moves a game to a studio with its history, away from the keys for its maker's own games, and sends only files from after the move`.
- The migration and its rollback: `tests/scripts/slice4b-history-keys.pg.ts`.

## A game's page in other languages (slice 4b)

- A maker adds one, our AI writes a first try, they look at each line, send it for a check, and take it off again: `tests/journeys/studio/languages.pw.ts` › `a maker adds a language, looks over what our AI wrote, sends it for a check, and takes one off their page`
- Our AI fills in only the lines a language still misses: `tests/journeys/studio/languages.pw.ts` › `a maker asks our AI for the lines a language is still missing`
- A person at Ruken reads it beside the English, and then players whose browser asks for it read it: `tests/journeys/staff/listings.pw.ts` › `a checker reads a language beside its English and lets it in, and players who use it read it`
- Several of one game's languages are read on one page and let in with one yes, each with its own answer in the record, and one that can't go in is named and stops none of the others: `tests/journeys/staff/listings.pw.ts` › `a checker sends one of a game's languages back, lets the others in with one yes, and hears which one didn't go in`, and `tests/features/checks/listings.pg.ts`
- What a line may say, that a changed English line has no translation until its maker writes one, that nothing goes for a check before every line was looked at, what our AI may write and how often, the answer in the Studio inbox, and an Owner's OK: `tests/features/languages/making.pg.ts`. Which language someone reads, and that two lines that belong together are in one language: `names.test.ts` and `lines.test.ts` beside it.
- What gets translated is what the game is about, its three newest updates, its achievements and what it sells. Its name, its one line in the feed and older updates stay in English, and so does what is said elsewhere, such as an achievement on a profile or in the note a game shows. The store over a running game says the same as the store's page: `tests/features/store/store.pg.ts` › `says what a game sells in the player's language, over the game too, and in English when that can't be read`.
- Whoever reads Ruken in another of its languages reads a game's page in it by itself, told that it is a translation, with the original one press away: `tests/journeys/translated-page.pw.ts` › `a page is read in the reader's language by itself, and the original is one press away`. A maker's own words come first and carry no note. Nobody at Ruken checks what our AI wrote.
- A translation that comes late keeps a person's place: `tests/journeys/translated-page.pw.ts` › `a translation that comes while the clip under the page is on screen moves nobody, and Back still leads to the clip`.
- It changes the words alone, so an open card stays and a press being saved still ends and is told of: `tests/journeys/translated-page.pw.ts` › `a translation that comes late changes the words alone: an open card stays, and a press is still saved and told of`.
- The page stays the account it was opened for: `tests/journeys/translated-page.pw.ts` › `a translation that comes after they switched to their studio in another tab leaves the page theirs, and a press on it says so`.
- Our AI is asked once for each language, for what the page is about, its ten newest updates and its achievements, and the answer is kept for everyone until the English is changed or deleted. What it cost, the month's limit, how often it is asked and what it leaves in English: `tests/features/languages/readers.pg.ts`. Who may ask, and that only live games and public words are sent: `tests/routes/translation.pg.ts`. The table, its triggers and the rollback: `tests/scripts/page-translations.pg.ts`.
- It is off in production until `ANTHROPIC_API_KEY` is set and the month has a limit at `/staff/ai`. A maker's first try is never written by a vendor. Previews have a made-up one that puts the language's name before the English. Reviews and talks aren't translated yet.
- Every state at the four layouts, with one main button at most: the stories of `Studio/Languages`, checked by `tests/stories/studio-languages.pw.ts`.
- `languages` in the terminal and its AI tools, which send the same requests: `tests/packages/ruken-parity.test.ts`. The migration and its rollback: `tests/scripts/slice4b-languages.pg.ts`.

## A live game (slice 4)

- Changes wait for a check while players see the old page: `tests/journeys/studio-live.pw.ts` › `a live game's new about text, clip, and update wait for a check and show after a staff yes`
- Changing an update that is out: `tests/journeys/studio/changes.pw.ts` › `a live game's update is changed, and players read the old one until it is checked`
- A change that was sent back, and every change taken back at once: `tests/journeys/studio/changes.pw.ts` › `a live game's change is sent back, fixed and sent again, and another is taken back whole`
- One changed answer goes for a check by itself (owner, 2026-12-29: "why can't we just update one thing"): its files aren't copied again when GitHub has nothing newer, and a game from before a question was asked isn't held up by it. New files still need every answer, and say which is missing before any are copied: `tests/api/v1-cli.pg.ts`, `tests/features/studios/owners-ok.pg.ts` and `tests/features/gamefiles/pull.pg.ts`.
- New files: `tests/journeys/studio/changes.pw.ts` › `a live game's new files wait for a check, and players get them after a staff yes`
- New versions with their news, and an older one again: `tests/journeys/studio/versions.pw.ts` › `a maker sends new versions with their news, and gives players an older one again and back`. Its rules: `tests/features/games/versions.test.ts` and `tests/features/games/versions.pg.ts`
- Versions players pick from, from the maker's first word to a grown-up's press of Play: `tests/journeys/studio/picks.pw.ts` › `a maker adds a version for grown-ups, a checker lets it in, and only a grown-up player gets to pick it`. Its rules, its files, and what happens when its game or maker goes: `tests/features/games/editions.pg.ts`. The same in the terminal: `tests/api/v1-cli.pg.ts`. The migration and its rollback: `tests/scripts/slice4b-editions.pg.ts`
- A version gets its files from GitHub, and the game's own stay as they were: `tests/journeys/studio/picks.pw.ts` › `a maker takes a version's files from GitHub, and the game's own files stay as they were`
- Take off, put back, and the off-Ruken page: `tests/journeys/studio-live.pw.ts` › `a maker takes a game off Ruken, players see it is off, and Put it back returns it`
- Numbers and the played-this-week switch: `tests/journeys/studio-numbers.pw.ts` › `Numbers shows people played by period and the switch shows the week's count on the game page`
- A clip watched and played from is counted, and what brought the play is kept: `tests/journeys/studio/deeper-numbers.pw.ts` › `a clip that is watched and played from is counted, and what brought the play is kept`
- What brought players, what they played on, where they live, each clip, and all of it as a spreadsheet: `tests/journeys/studio/deeper-numbers.pw.ts` › `a maker reads where players came from, and saves the same numbers as a spreadsheet`
- A clip under a game page that somebody opened by its link counts as the feed: `tests/journeys/studio/deeper-numbers.pw.ts` › `a clip under a shared game page counts as the feed`
- A maker whose game nobody played yet shares it from Numbers: `tests/journeys/studio/deeper-numbers.pw.ts` › `a maker whose game nobody played yet shares it from Numbers`
- Every count of players is to the nearest 10, so no small group is left after taking one number from another: `tests/features/games/deeper.pg.ts`. What made the money, an extra at a time and members' play time: `tests/features/money/earned.pg.ts`. The score and what it was: `tests/features/reviews/reviews.pg.ts`
- What is counted once, a group under 10, games like it, and what goes with an account: `tests/features/games/deeper.pg.ts`. The day it all starts (`DEEPER_SINCE`), the owner's Privacy lines letter for letter, and what a feed may send: `tests/features/games/deeper.test.ts`. The spreadsheet's rows: `tests/features/studio/numbers.test.ts`. Each card at the four layouts: `tests/stories/studio-numbers.pw.ts`. The migration and its rollback: `tests/scripts/slice4b-deeper-numbers.pg.ts`
- A game with a release day comes out at its moment: `tests/journeys/studio-live.pw.ts` › `a game let in with a future day shows Comes out and is playable once the day arrives`

## Make it yours (slice 4)

- The maker's colours, title font, and banner: `tests/journeys/make-it-yours.pw.ts` › `a maker picks colours, swaps two, picks a title font, and players see the dressed game page`
- A new banner waits for a check: `tests/journeys/make-it-yours.pw.ts` › `a new banner shows Being checked and reaches players only after a staff yes`

## Staff review and game reports (slice 4)

- A game to check opens with its picture, Play it yourself and the call. What players see and its files come after: `tests/stories/staff-names.pw.ts`
- `tests/journeys/staff-review.pw.ts` › `staff addresses answer 404 to members, makers, and signed-out visitors`
- `tests/journeys/staff-review.pw.ts` › `a curator checks flagged files and sends back three parts with different reasons`
- `tests/journeys/staff-review.pw.ts` › `a curator who hasn't played a changed game is sent to play it, then lets it in for players`
- `tests/journeys/staff-review.pw.ts` › `a moderator sees anonymous reports and takes the game down for players`
- `tests/journeys/game-page.pw.ts` › `a player reports a game, changes the reason and takes back the report`
- What can't wait (harm to a child, a private picture, someone in danger) comes first for staff, whatever else has more reports: `tests/features/staff/reports-queue.pg.ts` › `puts what can't wait first, whatever else has more reports`
- A page's owner is never told that someone reported it for one of those: `tests/features/profiles/profiles.test.ts` › `accepts only page reasons and at most 500 characters of plain text`
- `tests/journeys/game-page-edges.pw.ts` › `a report on a game that doesn't send keeps what was written and sends once on the next press`
- `tests/journeys/staff-review.pw.ts` › `a curator sees held changes and plays a waiting game without a player session`
- A game nobody has seen before, sent by its maker's own press, is played and let in from its staff page: `tests/journeys/staff-review.pw.ts` › `a checker plays a new game and lets it in, and its maker reads the day it comes out`
- `tests/journeys/staff-review.pw.ts` › `a reported game is left up, and whoever reported it hears`
- `tests/journeys/staff-review.pw.ts` › `a game that is out is taken down from its own staff page, with no report`

## Actions on a clip (slice 5)

- Like a clip with two taps, open its game with one, and hold a finger on it for the taste card, except where `taste` is hidden, as on ruken.io: `tests/journeys/feed-actions.pw.ts` › `two taps on a clip like it and never take a like back, one tap opens the game, and a held finger opens the taste card`
- Like, Save, and Repost save once and go back when they fail: `tests/journeys/feed-actions.pw.ts` › `a player likes, saves, and reposts a clip, a failed save goes back, and a double tap saves once`
- A tap made offline goes through when the connection is back: `tests/journeys/feed-actions.pw.ts` › `a like made with no connection waits and is saved once when the connection returns`
- More or less like this, and Report this game: `tests/journeys/feed-actions.pw.ts` › `the taste card keeps more and less of a game and its maker and reports the game`
- A signed-out tap asks to sign in: `tests/journeys/feed-actions.pw.ts` › `a signed-out visitor tapping Like is asked to sign in and the like is kept after`
- Signing in shows Ruken in the account's language, and keeps the Like: `tests/journeys/feed-actions.pw.ts` › `signing in brings the language of the account, and a Like pressed in English is still kept`
- `tests/journeys/feed-actions.pw.ts` › `a Like tapped while a tab is on its way is kept after signing in`
- A Like left at the sign-in card is over, also once they are signed in: `tests/journeys/feed-touch.pw.ts` › `a Like left at the sign-in card doesn't come true when they are signed in later`
- `tests/journeys/feed-edges.pw.ts` › `More or less like this that doesn't load offers Try again, and a choice that didn't save can be made again`

## Follow, Followed, and the tabs (slice 5)

- Follow a maker and see their clips in Followed: `tests/journeys/feed-followed.pw.ts` › `a player follows a maker from a clip, finds their games in Followed, and unfollows with Undo`
- `tests/journeys/feed-followed.pw.ts` › `Followed left while loading shows a maker followed since`
- Followed's empty, end, and signed-out states: `tests/journeys/feed-followed.pw.ts` › `Followed shows No makers yet, the end card, and the sign-in card`
- The tabs swipe sideways and are the same size: `tests/journeys/feed-followed.pw.ts` › `a sideways swipe, the shoulder buttons, and the arrow keys move between three equal tabs`

## Sends and Your turn (slice 5)

- Send a game to friends: `tests/journeys/feed-send.pw.ts` › `a player sends a game to one friend and to all friends, undoes one, and sees it didn't send with no connection`
- Share with no friends or signed out: `tests/journeys/feed-send.pw.ts` › `Share offers the link, more ways, and the QR code to a visitor and to a player with no friends`
- Your turn, the dot, and Remove confirmed by the server: `tests/journeys/your-turn.pw.ts` › `a friend's game shows in Your turn with a dot, Remove takes it away only at the server's yes, and Undo brings it back`
- An 18+ game sent to an under-18 friend never shows: `tests/journeys/your-turn.pw.ts` › `a game a friend's age may not see is left out of their Your turn`

## Wishlist and the game page's actions (slice 5)

- Wishlist in place of Play on the feed: `tests/journeys/feed-wishlist.pw.ts` › `a game not out yet shows Wishlist on its clip with no day and cannot be played`
- Release-day layout on the game page: `tests/journeys/game-actions.pw.ts` › `the release-day countdown keeps the actions at their first-paint position`
- Wishlist, the day, and coming out on the game page: `tests/journeys/game-actions.pw.ts` › `a game page shows Comes out with Wishlist, takes it off with Undo, and offers Play when the day arrives`
- The day is counted by the server's clock, and a page with no connection waits for it: `tests/features/games/until-out.test.ts`
- Wishlist pressed after the game came out turns into Play: on a clip, `a game not out yet shows Wishlist on its clip with no day and cannot be played`, and on the game page, the ruken.io journey under Playtests.
- Follow, the bell, and Repost on the game page: `tests/journeys/game-actions.pw.ts` › `a player follows the maker, turns the game's updates on and off, and reposts from the game page`
- Follow on a maker's page: `tests/journeys/game-actions.pw.ts` › `a player follows a maker from the maker's page and the two become friends when followed back`
- Signed out on the game page: `tests/journeys/game-page-edges.pw.ts` › `signed out, each button on the game page asks first, and the one pressed is kept after signing in`
- `tests/journeys/game-page-edges.pw.ts` › `a press that someone came back from without signing in doesn't come true when they sign in later`

## The You page (slice 5)

- Keep playing and the library: `tests/journeys/you-page.pw.ts` › `the You page shows Keep playing with hours and the library's Played, Wishlist, and Playtests tabs`
- Saved, Liked, Reposts, and Sent: `tests/journeys/you-page.pw.ts` › `saved, liked, reposted, and sent games are listed and each empty state shows`
- Your feed: `tests/journeys/you-page.pw.ts` › `Your feed shows what it learned, takes a chip off, turns learning off, and starts fresh with Undo`
- Your own page is one page, at your username, with Library, Saved and Liked that only you see: `tests/journeys/you-page.pw.ts` › `You opens your own page at Library, with Saved and Liked beside what others see`
- Press something else while your page is still coming: `tests/journeys/you-page.pw.ts` › `a later press wins over You while your page is still on its way`
- A later press keeps its page when yours answers after it: `tests/journeys/you-page.pw.ts` › `a later press keeps its page when You answers after it`
- `/me` works for anyone: it asks a visitor to sign in, and leads to your username, also after you change it: `tests/journeys/you-page.pw.ts` › `You goes to your own username, and Back leaves it with one press`
- Your studios on You, each with its page and, for an Owner, its editor: `tests/journeys/studio/team.pw.ts` › `You shows each studio someone is on, with its page one press away, and the page's editor for an Owner`
- Wishlist Undo restores the original row: `tests/journeys/you-page.pw.ts` › `wishlist Undo restores the original row and focus before and after release`

## Reviews (slice 5)

- Write, change, and delete a review: `tests/journeys/reviews.pw.ts` › `a player who played 15 minutes writes a review with stars, changes it, and deletes it at once`
- The 15-minute wait: `tests/journeys/reviews.pw.ts` › `a player with nine minutes sees how long is left and cannot write a review`
- The score, the bars, the sorts, and Helpful: `tests/journeys/reviews.pw.ts` › `the game page shows the score with star bars, sorts all reviews four ways, and counts a Helpful vote once`
- The glance in the Play card: `tests/journeys/reviews.pw.ts` › `the Play card shows a glance of reviews with Keep playing and opens all reviews`
- Report a review and an answer: `tests/journeys/reviews.pw.ts` › `a player reports a review and its maker answer separately`
- Leave while sorting: `tests/journeys/reviews.pw.ts` › `leaving a slow review sort keeps the late response off the game page`

## Talks and reports (slice 5)

- Start a talk and reply: `tests/journeys/talks.pw.ts` › `a player starts a talk, replies, replies to a reply, likes one, and deletes their own`
- Thread privacy: `tests/journeys/talks.pw.ts` › `missing and taken-down talks give non-writers the same uncached 404`
- Pinned and closed talks: `tests/journeys/talks.pw.ts` › `a pinned talk leads the list and a closed talk takes no new reply`
- Report a reply and a talk: `tests/journeys/talks.pw.ts` › `a player reports a reply and a talk with the reasons for a post`
- Leave during a slow request: `tests/journeys/talks.pw.ts` › `leaving during a slow like keeps the next page clear`
- Staff decide on a reported post: `tests/journeys/staff-posts.pw.ts` › `a reported review and reply show in the staff reports with no reporter named and Take it down hides them`

## The maker's side of reviews and talks (slice 5)

- Studio reviews, talks and playtest invitations: `tests/journeys/studio-social.pw.ts` › `a maker answers and edits, pins and reopens a talk, replies as Maker and invites a friend`
- Reporting a review and a talk: `tests/journeys/studio/report-players.pw.ts` › `a maker reports a review and a talk on their game from the Studio`

## Terms, Privacy and Cookies (slice 6)

- `tests/journeys/legal.pw.ts` › `terms open for anyone, are whole, and lead to the maker agreement, the licenses, copied work, contact and privacy`
- `tests/journeys/legal.pw.ts` › `privacy opens for anyone, says what they can ask for and where, and leads to the terms`
- Terms, Privacy and Cookies are whole in each of the seven other languages, with the address to email: `tests/journeys/legal.pw.ts`, once for each language
- `tests/journeys/contact.pw.ts` › `the contact and copied work pages give the address to email`
- `tests/journeys/legal.pw.ts` › `sign-up links to the terms and to privacy, and the keyboard alone reaches them`
- `tests/journeys/legal.pw.ts` › `the Privacy page names what marks, follows, sends, reviews and talks keep`
- `tests/journeys/legal.pw.ts` › `Privacy explains inbox activity, maker questions and report decisions`
- `tests/journeys/legal.pw.ts` › `the Cookies page lists every cookie and keeps a changed switch`
- `tests/journeys/legal.pw.ts` › `a long read is readable at twice the size on a phone`

## Help (slice 6)

- `tests/journeys/help.pw.ts` › `Help lists its topics and a typed word narrows the answers`
- Help says how to report, block, delete an account, ask again after a warning and get in, with each button named as it is written: `tests/features/pages/help.test.ts` › `names each button in the safety answers as it is written on the button, in every language`
- The house rules say what happens after breaking one, with the days an account is really paused for: `tests/features/pages/rules.test.ts` › `says the days and the year an account is really stopped for`
- `tests/journeys/help.pw.ts` › `a word with no answer says so and leads back to the topics`
- At 400% zoom no short word is broken and nothing runs off the side: `tests/journeys/zoomed.pw.ts` › `pages still read at 400% zoom`
- `tests/journeys/help.pw.ts` › `every answer people ask for most is listed on the help page and opens`
- `tests/journeys/help.pw.ts` › `the guide needs no account, and its how-tos come back to it`
- `tests/journeys/help.pw.ts` › `the guide for each game engine says how to export, and leads back to the guide`
- `tests/journeys/help.pw.ts` › `How the feed works opens at its old address and says what Ruken never does`
- `tests/journeys/help.pw.ts` › `an answer that does not exist shows the way back to Help`
- `tests/journeys/help.pw.ts` › `every link on Help goes somewhere`
- `When do I get paid?` is there only where makers can be paid, so production answers `404` for it and its search finds nothing: `tests/features/pages/help.test.ts`.

## One address (slice 6)

- `tests/journeys/site/address.pw.ts` › `an old address from V1 lands on its new page`
- `tests/journeys/site/address.pw.ts` › `a maker's old address without the @ opens their page`
- `tests/journeys/site/address.pw.ts` › `robots and the sitemap answer, and a preview is kept out of search`
- `tests/journeys/public-pages.pw.ts` › `every address in the sitemap opens as itself, with a name of its own`
- A shared game link shows its picture, name and one line: `tests/journeys/shared-links.pw.ts` › `a shared game shows its picture, its name and its one line`
- A shared person's page names them: `tests/journeys/shared-links.pw.ts` › `a shared person's page says who it is`
- A sign-in sheet names its tab: `tests/journeys/shared-links.pw.ts` › `a sign-in sheet names the tab`
- On the web the page the server drew shows while the script comes, and the apps keep the opening screen: `tests/journeys/home.pw.ts` › `the feed shows what the server drew under a thin line until its script comes, and Ruken's own apps show the whole opening screen`
- `tests/journeys/site/address.pw.ts` › `each page to read has its own name, and a link to it shows a card with its picture`
- `tests/journeys/site/smoke.pw.ts` › `the cutover smoke checks pass on the local build`

## Inbox and notices (slice 5b)

- `tests/journeys/studio/studio-inbox.pw.ts` › `a maker finds what needs them`
- `tests/journeys/inbox/get-help.pw.ts` › `the maker answers and the player is told`
- `tests/journeys/inbox/get-help.pw.ts` › `a player asks a maker for help`
- `tests/journeys/inbox/get-help.pw.ts` › `someone in Japan isn't offered a question to the maker`. One already asked stays to read and nobody can write in it, whichever side lives there: `tests/features/gethelp/gethelp.pg.ts`.
- `tests/journeys/inbox/help-thread.pw.ts` › `a player writes back, says it is fixed, and reopens`
- `tests/journeys/inbox/help-thread.pw.ts` › `after two days the player can add more and nothing leads nowhere`
- `tests/journeys/inbox/help-report.pw.ts` › `a reported answer reaches staff without a name`
- talk shared: `tests/journeys/inbox/talk-shared.pw.ts` › `a talk sent to a friend lands in their inbox`
- tell my followers: `tests/journeys/inbox/tell-followers.pw.ts` › `an update reaches the maker's followers when asked`
- report outcome: `tests/journeys/inbox/report-outcome.pw.ts` › `a reporter hears what was decided`
- what pings you: `tests/journeys/inbox/alerts.pw.ts` › `a switch decides what lights the bell`
- `tests/journeys/inbox/bell.pw.ts` › `the bell shows a dot until the inbox is opened`
- `tests/journeys/inbox/bell.pw.ts` › `the feed's bell opens the inbox`
- `tests/journeys/inbox/inbox-private.pw.ts` › `a younger member never sees an 18+ game in the inbox or the bell`
- `tests/journeys/inbox/inbox-keys.pw.ts` › `the inbox works with keys alone`
- `tests/journeys/inbox/inbox-keys.pw.ts` › `the inbox works with a gamepad`
- `tests/journeys/inbox/inbox-states.pw.ts` › `an empty inbox says so`
- `tests/journeys/inbox/inbox-states.pw.ts` › `a failed inbox offers Try again`
- `tests/journeys/inbox/inbox-states.pw.ts` › `a visitor is asked to sign in`
- `tests/journeys/inbox/inbox.pw.ts` › `a member sees what happened, new first`
- `tests/journeys/inbox/inbox.pw.ts` › `Answers and Games show only their rows`
- `tests/journeys/inbox/inbox.pw.ts` › `Show more adds the next rows`
- `tests/journeys/inbox/wishlist-out.pw.ts` › `a wishlisted game that comes out lands in the inbox`
- `tests/journeys/inbox/leads.pw.ts` › `each notice leads to what it is about, and Back returns to the inbox`
- `tests/journeys/you/library.pw.ts` › `the wishlist says where the news will come`

## People (slice 7)

### A. Foundations

- The migrations add person limits, friend settings and page extras. The preview seed exercises them twice in `tests/scripts/seed.pg.ts`. Account deletion clears limits in both directions.

### B. Video quality

- A gamepad works without storage: `tests/journeys/people/video-quality.pw.ts` › `the pad can pick Save data for a visit with storage disabled`
- Settings keeps Auto, Save data or Best on this device: `tests/journeys/people/video-quality.pw.ts` › `the choice is kept on this device`
- Feed and game clips use the chosen size, including the full-screen viewer: `tests/journeys/people/video-quality.pw.ts` › `Save data plays the small size`

### C. Saving a block, mute or restriction

- `PUT /api/people/[handle]/[kind=limit]` saves one switch per person. Repeating the same command returns its saved answer. A member can hold 1,000 of each kind and remove a limit after a page goes down.
- Blocking clears the blocker's mute and restriction, both follows and both directions of game and talk shares. Undo changes only the switch.
- `GET /api/people/limits` lists 20 people at a time, newest first. Pictures stay hidden for under-18s, unlisted pages and leaving accounts.
- [Route checks](../tests/features/people/routes.test.ts) and [Postgres coverage](../tests/features/people/limits.pg.ts) cover privacy, replay, rate limits, pagination, concurrent writes, rollback and undo.

### D. Filtering what people see

- `tests/features/people/apart.pg.ts` checks both directions of every listed read for blocks, mutes, restrictions, leaving accounts and under-18s. The architecture test requires every repository showing people to import the shared rule.

### E. Members’ pages

- a member's page: `tests/journeys/people/page.pw.ts` › `a member's page shows their reposts and reviews`
- the menu, the details beside the lists, the Member, Maker and Creator switch, Share, and your own tabs, as drawn at four sizes: `tests/stories/drawn-shapes.pw.ts`; a creator's clips and streams: `tests/stories/profile-clips.pw.ts`. Contact, Open to work, Work and a studio's name on a maker's page wait for the features they belong to.
- your own page before it is up: `tests/journeys/people/page.pw.ts` › `only you see your page until you put it up`
- under 18: `tests/journeys/people/page-teen.pw.ts` › `a stranger sees only the name of an under-18 member`
- `tests/journeys/people/page-teen.pw.ts` › `a friend sees more`
- page states: `tests/journeys/people/page-states.pw.ts` › `a page that didn't load offers Try again`
- `tests/journeys/people/page-states.pw.ts` › `a page that is gone says so`
- a tab can recover: `tests/journeys/people/page-states.pw.ts` › `a failed tab leaves the other list and the page usable`
- `tests/journeys/people/page-states.pw.ts` › `a failed Show more keeps the first games and retries the same page`

### F. Banners and sections

- A banner shows in its row and in the page's preview: `tests/journeys/people/editor.pw.ts` › `a member adds a banner`
- `tests/journeys/people/editor.pw.ts` › `a member arranges and hides sections`

### G. Block, mute and report, and restrictions made before

- `tests/journeys/people/mute.pw.ts` › `muting hides their posts and can be undone`
- `tests/journeys/people/restrict.pw.ts` › `a restricted reply shows only to its writer`
- `tests/journeys/people/block.pw.ts` › `blocking hides each from the other`
- `tests/journeys/people/block.pw.ts` › `a blocked visitor finds nothing there`
- `tests/journeys/people/report.pw.ts` › `a member reports a page and mutes them too`
- `tests/journeys/people/people-keys.pw.ts` › `block works with keys alone`
- `tests/journeys/people/people-keys.pw.ts` › `block works with a gamepad`

### H. The People list

- `tests/journeys/people/people-list.pw.ts` › `the People list undoes each kind`
- `tests/journeys/people/people-list.pw.ts` › `an empty list says so`
- `tests/journeys/people/people-list.pw.ts` › `a failed list offers Try again`

### I. What friends see

- `tests/journeys/people/friends-see.pw.ts` › `a friend sees what you are playing and each switch hides its line`
- The same journey checks the keyboard, gamepad and a failed save that puts the switch back.

### J. Followers and following

- `tests/journeys/people/follows.pw.ts` › `anyone opens followers and following`
- `tests/journeys/people/follows.pw.ts` › `the list searches and shows more`
- `tests/journeys/people/visits.pw.ts` › `a visitor who presses More is asked to sign in, and comes back to the page`
- `tests/journeys/people/visits.pw.ts` › `a member follows someone from their page, and blocking them ends it`
- `tests/journeys/people/visits.pw.ts` › `a page report that doesn't send keeps its answer, is sent once, and can be taken back`

### K. Finding members

- `tests/journeys/people/search-members.pw.ts` › `search finds members for a signed-in member`
- `tests/journeys/people/search-members.pw.ts` › `an under-18 is found only by their address`

### M. Privacy and closeout

- `tests/journeys/legal.pw.ts` › `Privacy explains member pages, friend activity and limits`
- Keyboard and gamepad journeys are listed with the controls they exercise in B, G and I. The owner read the Cookies and Privacy lines that waited for Gate 6 on 2026-12-28.

## Staff (slice 8)

Every unit has its journeys under its own heading, with the tests that hold the rules under them.

### A. Foundations

- The words for the new staff rooms are in `src/lib/words/staff/` before any room is built, held by `tests/lib/words/staff.test.ts`. The consent choice covers every `/staff` page and `/held`, and the page editor and new games refuse `held` as an address. No journey changes.

### B. The door

- `tests/journeys/staff/sign-in.pw.ts` › `staff addresses answer 404 without a staff session`
- `tests/journeys/staff/sign-in.pw.ts` › `a new staff member sets up a code app`
- `tests/journeys/staff/sign-in.pw.ts` › `set-up opened somewhere else shows a new picture and says so`
- `tests/journeys/staff/sign-in.pw.ts` › `six numbers open the Desk`
- Staff photos show at the door, in the room list, on Who you are, and on the People and Record pages: `tests/journeys/staff/photos.pw.ts` › `a photo someone picks shows at the staff door and beside their name on the staff pages`, `tests/features/staff/faces.pg.ts`. A reported page's photo stays covered until someone taps it, and off the lists until staff decide.
- `tests/journeys/staff/sign-in.pw.ts` › `wrong numbers say so and too many lock`
- `tests/journeys/staff/sign-in.pw.ts` › `a lost phone asks a Lead`
- Every other staff journey passes the door with `tests/support/staff.ts`. The six numbers open the Desk.

### C. The shell and jobs

- Each job's powers are one table, `src/features/staff/jobs.ts`, held cell by cell by `tests/features/staff/jobs.test.ts`. `tests/features/staff/powers.pg.ts` opens every staff address as every job.
- The room list stands on the left from 1000 px wide and slides in from a Rooms button below that. The Desk lists the same rooms.
- Each room in the list has how many things wait in it for this person, as the Desk counts them. Money and Held payouts count the yeses that are theirs to give, and Money its disputes, questions, close and payday too. Set up counts its switches. It counts again after a press, and no page waits for it: `tests/features/staff/desk.pg.ts`, `tests/features/staff/send.test.ts` and `tests/stories/staff-names.pw.ts`
- Every room says its name in large letters at the top, and a page inside a room says its whole name there, with the page above it in the top row: `tests/stories/staff-names.pw.ts`
- A job sees and opens only its rooms: `tests/journeys/staff/rooms.pw.ts` › `each job sees only its rooms`
- Keys, the gamepad and a press beside it work the slid-in list: `tests/journeys/staff/rooms.pw.ts` › `the room list opens on a phone`
- Back returns to the staff page you came from, and the tab names the room: `tests/journeys/staff/rooms.pw.ts` › `Back goes to the page you came from, and each room names its tab`
- Who you are, and Sign out: `tests/journeys/staff/rooms.pw.ts` › `signing out from the room list shuts the staff door`

### D. The record

- Every press writes one line in its own transaction, and one that is refused or whose line cannot be kept changes nothing: `tests/features/staff/presses.pg.ts`, which makes every press in the manifest and reads every table round it.
- What staff and the AI did, by filter and by search: `tests/journeys/staff/record.pw.ts` › `every press shows in the Record`
- `tests/journeys/staff/record.pw.ts` › `a Checker sees only their own lines`. The same rule for every job, on the server's answer: `tests/features/staff/record-room.pg.ts`
- `tests/journeys/staff/record.pw.ts` › `the Record saves as a file`
- `tests/journeys/staff/record.pw.ts` › `the focus stays with the lines when a control goes away`

### E. Reports on pages and people

- A page Ruken took down answers a visitor as one that never was, stays down until that is lifted, and tells its owner the reason and nothing else: `tests/features/profiles/page-down.pg.ts`.
- `tests/journeys/staff/page-reports.pw.ts` › `a reported page is taken down and the reporter hears`
- `tests/journeys/staff/page-reports.pw.ts` › `a page left up tells the reporter`
- `tests/journeys/staff/page-down.pw.ts` › `an owner whose page was taken down sees why, and can't put it back`
- Every report waits in one list, with how many there are, how long they waited and who took it last. Taking one is a line in the record and stops nobody from deciding: `tests/features/staff/reports-queue.pg.ts`.
- A reported page, post or help message leads to the account of whoever wrote it, for someone who may look one up, and never names who reported it: `tests/features/staff/reports-queue.pg.ts` and `tests/stories/looks.pw.ts`.
- A maker whose help answer is taken down hears it once, with the reason, and not when it stays up: `tests/features/gethelp/report.pg.ts`.
- `tests/journeys/staff/page-reports.pw.ts` › `many reports are decided at once`
- Everything Ruken decides reaches one inbox, the person's own or the maker's Studio one, with its reason, never says who reported or what, and is gone after 90 days. A new kind with no row and words fails: `tests/features/inbox/notices.pg.ts` and `tests/features/inbox/rows.test.ts`.
- `tests/journeys/inbox/notices.pw.ts` › `a member reads what Ruken decided about them`, and asks us to look at a strike again from its notice
- `tests/journeys/studio/studio-inbox.pw.ts` › `a maker reads what Ruken decided in the Studio inbox`
- A maker reports a player's message in a question about their own game, and no other. Staff decide on it as on an answer, the player hears why it went, and the maker hears in the Studio inbox: `tests/features/gethelp/maker-report.pg.ts`.
- `tests/journeys/studio/help-report.pw.ts` › `a maker reports a player's message`
- `tests/journeys/studio/help-report.pw.ts` › `the maker hears in the Studio inbox`
- What has the focus in that list stays in sight, and one that fails loses no other's answer: `tests/stories/reports.pw.ts`.
- `tests/journeys/staff/staff-keys.pw.ts` › `a report is decided with keys alone`
- `tests/journeys/staff/staff-keys.pw.ts` › `a report is decided with a gamepad`

### F. Strikes, suspensions and look again

- `tests/features/staff/standing.pg.ts` holds the steps (a warning, 7 days off, 30 days off), who may give, suspend and lift, that a press sent twice counts once, and that each one is in the record. A 4th strike, fraud, threats and harming a child go to gone for good.
- A suspended account is shut out at every door: `tests/features/staff/gate.pg.ts` for the site, the staff rooms and their sessions, `tests/features/accounts/computer-keys.pg.ts` for linked computers, and `tests/api/v1-cli.pg.ts` for every CLI address.
- `tests/journeys/staff/standing.pw.ts` › `a second strike pauses the account`
- `tests/journeys/staff/standing.pw.ts` › `a paused member sees only the paused page`
- `tests/journeys/staff/standing.pw.ts` › `a paused member deletes their account, and keeping it leaves the pause as it was`
- `tests/journeys/staff/standing.pw.ts` › `a page open since before the pause goes to the paused page when it is saved`
- `tests/journeys/staff/standing.pw.ts` › `a card left open shows what someone else did, and the next press is about that`
- `tests/journeys/staff/standing.pw.ts` › `a press holds while the line about the last one arrives`
- `tests/journeys/staff/standing.pw.ts` › `a hold is lifted`
- `tests/features/staff/bans.pg.ts` holds gone for good: who may ask and who may answer, that it signs the person out everywhere, that the number is kept only as a keyed hash, that a banned number is told what one with an account is told, that everyone whose suspension runs is kept from the second yes, and that a deletion doesn't undo it or lock against it.
- `tests/journeys/staff/ban.pw.ts` › `gone for good waits for a second person`
- `tests/journeys/staff/ban.pw.ts` › `an ask to close an account is taken back, and nobody can say yes to it any more`
- Someone nobody else could answer closes an account alone, and an answer whose reply was lost is finished by the same button: `tests/stories/bans.pw.ts`.
- On a short sideways phone the card's buttons stay clear of Close, and what a gamepad types shows: `tests/stories/pad.pw.ts`.
- A game open since before the pause stops counting play: `tests/features/play/sessions.pg.ts`.
- `tests/features/staff/look-again.pg.ts` holds Ask us to look again: one ask for each decision about a person's own thing, who may answer it, that whoever decided first can't unless nobody else could, and that what is undone, its line and what the person is told are one change. A strike is asked about once its suspension is over. A suspension for harming a child answers the person exactly as "something else" does, and only the Owner sees and answers the ask. A locked picture answers like one that never was. A name or a line that staff took down can be asked about in the page's editor, until there is a new one: `tests/stories/held.pw.ts`. A private message that staff took down can be asked about in its chat, by whoever wrote it: `tests/stories/look-again.pw.ts`. On ruken.io that waits until the Privacy page covers it.
- The writer of a talk that was taken down still finds it in the game's talks, to ask us to look again. Nobody else does, and the Studio list never has it: `tests/features/talks/talks.pg.ts`.
- `tests/journeys/staff/look-again.pw.ts` › `a different person looks again`
- `tests/journeys/staff/look-again.pw.ts` › `a second look keeps the first call, and the person hears that it stands`
- `tests/features/staff/look-again-games.pg.ts` holds the same for a maker's game: one ask each time it is sent back or taken down. A game that was sent back waits again in To check, where whoever sent it back can't answer, and its next decision is the answer. A game that was taken down is in the list of asks, and a changed call puts it back if it was live then.
- A maker asks from the CLI and MCP too: `tests/api/v1-cli.pg.ts` and `tests/packages/ruken-parity.test.ts`.
- `tests/journeys/staff/look-again.pw.ts` › `a maker asks once about a sent-back game`
- `tests/journeys/staff/page-down.pw.ts` › `the owner sees why and asks once to be looked at again`
- An ask or a second look whose answer was lost can be sent again and counts once, and the focus lands on what happened: `tests/stories/look-again.pw.ts`.
- What is under Ask us to look again stays where it is when the button comes, on a page, a review, an answer, a talk and a reply that we took down: `tests/stories/look-again.pw.ts`.

### G. Look up and the account page

- Who finds whom, and by what, is held by `tests/features/staff/find.pg.ts`: a whole phone number finds its account, a part of one answers what an unknown number does, each one is written down without the number, and 30 in an hour is the most.
- `tests/features/staff/account.pg.ts` holds that the account page's first response has no phone number and no sign-in place, that a why is in the record before either is read, and that a note is kept once with its line.
- `tests/journeys/staff/look-up.pw.ts` › `look up finds a member and opens their account`
- `tests/journeys/staff/look-up.pw.ts` › `personal details wait for a why`
- `tests/journeys/staff/look-up.pw.ts` › `a staff note is kept`
- `tests/journeys/staff/look-up.pw.ts` › `an account that is gone and too many looks both say so on a staff page`

### H. Pictures, banners and links checked first

- `tests/journeys/people/checks.pw.ts` › `a new picture says it is being checked, and visitors keep seeing the old one`
- `tests/journeys/people/checks.pw.ts` › `a picture we couldn't use says why and asks for another`
- `tests/journeys/people/checks.pw.ts` › `what is under a no stays where it is when Ask us to look again comes`
- `tests/journeys/people/checks.pw.ts` › `a new link is left off the page until it is checked`
- Every photo, banner and game picture is cleaned of extra data on the server before it is checked or stored, and looks the same: `tests/lib/files/picture.test.ts`, `tests/stories/pictures.pw.ts`. A colour profile keeps its colours and loses its date, its words and the names in it. An Ultra HDR photo keeps the photo and loses the part that makes some screens brighter.
- Everything a check held waits in one room, the longest wait first. Each decision writes its line and its notice with the change: `tests/features/staff/held.pg.ts`.
- What has the focus in that room stays in sight, comes back to the button pressed, and only that button says it is saving: `tests/stories/held.pw.ts`.
- `tests/journeys/staff/held.pw.ts` › `a new picture is checked before anyone else sees it`
- `tests/journeys/staff/held.pw.ts` › `a held picture is blurred until tapped`
- `tests/journeys/staff/held.pw.ts` › `a refused picture tells its owner`
- `tests/journeys/staff/held.pw.ts` › `a held link is let in`
- Posts our AI wants a person to look at stay up and wait in the same room, those it would have hidden first. One decision ends the card and any reports on the post, and a reported post waits in Reports alone: `tests/features/staff/flags.pg.ts`. A post the Owner has a child safety case about is theirs alone, so it isn't there: `tests/features/staff/hide.pg.ts`. A press sent again after a lost answer is one press, and the main button goes the way our AI is sure of: `tests/stories/held.pw.ts`.
- Nobody can lock a post until the live Privacy page says what that keeps, in production or on a preview: there is no button, the server refuses it, and every button on a post says to hide it and tell the owner: `tests/lib/server/root.test.ts`, `tests/features/looks/harm.pg.ts` and `tests/stories/held.pw.ts`. A picture's lock is open.
- Until then a post that staff took down still opens at its staff address for the Owner, to read and report it, and for nobody else on staff: `tests/features/staff/reports-queue.pg.ts`. It is gone if its writer deletes it. From that day it opens for anyone who may decide on it, and they can lock it there, with the same press and the same line in the record. Opening one writes a line too, the Owner's as well, as opening an account does, and nobody gets its words before that is kept. Its page says when it is locked already, and when it was deleted, and then shows nothing of what it said: `tests/features/looks/harm.pg.ts`, `tests/features/staff/reports-queue.pg.ts` and `tests/stories/held.pw.ts`.
- Once it does, anyone who may decide on a post can lock it when it could harm a child, in Held or on a report, with one press and one question. It is hidden at once, the Owner gets a case with its words, and every check may be off. It locks only the words that were read. While our file store is down it is hidden all the same, nobody can put it back, not even at that same moment, the page says that the owner gets it once the store works, and the hourly job opens the case. Whoever locked it reads the same again after a lost answer. Its reports stay open for after a wrong call: `tests/features/looks/harm.pg.ts` and `tests/stories/held.pw.ts`.
- `tests/journeys/staff/held.pw.ts` › `a Checker answers a post the AI wasn't sure about`
- `tests/journeys/staff/held.pw.ts` › `a Checker leaves a name up, takes a line down, and says they have looked at an address and at someone who posts a lot`
- `tests/journeys/staff/held.pw.ts` › `many held things are decided at once, with keys and a gamepad`
- Our AI reads a new name, line and page address too, each by itself. A clearly bad name shows as "Player" and four digits, and a clearly bad line is blank, until staff decide in the same room or their owner picks a new one. An address is only listed. It reads the title and address of an adult's link too, once our own rules let that show, and never those of anyone under 18. A clearly bad link is hidden and listed once, until staff decide or it has a new address: `tests/features/looks/labels.pg.ts`. `tests/journeys/staff/held.pw.ts` › `a hidden name shows a stand-in until staff put it back, or its owner picks a new one`
- Our AI looks at a clean copy of an adult's new photo or banner once it shows, and never at one of anyone under 18. One that is clearly bad comes off the page and waits in Held with the rest, until staff decide or its owner picks another. One it isn't sure about stays up with a card, and so does one it couldn't look at. One that could harm a child goes to the Owner. What someone put up before they turned 18 is looked at after that: `tests/features/looks/pictures.pg.ts`. One that its owner swaps or takes off meanwhile is off the page at once, and its file goes when the look is over: `tests/features/looks/pictures.pg.ts`. When only the question about someone hurting themselves is refused, the picture stays up and staff get that card: `tests/features/looks/looks.test.ts`. Staff see a picture before they leave it up: `tests/stories/held.pw.ts`. A browser keeps a photo, a banner, and a game's pictures and clips for an hour. For a day more it shows its own copy while it asks again: `tests/routes/media.test.ts`
- Our AI also looks at each new clip and picture that an adult puts in a game, within an hour or two, and at a clip by its stills and by what is said in it. Its word stands under each one on the game's case and on its report. It hides none of them and sends no card, and a game can be let in with no answer. One that could harm a child is locked for the Owner. One that was taken out of its game meanwhile, or whose game was thrown away, still reaches the Owner whole: nobody is served it from then on, and its file goes once the look is over. A picture that only a piece of news has, a banner that was let in at once, and the picture of an extra in a game's store are looked at too. What a clip says is kept nowhere, and its stills go once it was looked at: `tests/features/looks/files.pg.ts`, `tests/features/games/media.pg.ts` and `tests/stories/child-safety.pw.ts`.
- When the picture of an extra is locked, the extra stays in the store with a bag in its place. It can still be bought, and whoever bought it keeps it. The picture's address opens for nobody, its maker and staff too. A wrong lock puts it back where it was, and never in the store when nobody had let it in: `tests/features/childsafety/game-files.pg.ts`. An account's deletion never deletes a locked one: `tests/features/accounts/store-purge.pg.ts`.
- With its own switch on, our AI also asks whether someone may want to hurt themselves. Their post stays up and they hear nothing. Staff get a card that comes before all else in Held and on the Desk, whatever becomes of the post, with the steps to take. One press shows the phone number and the state or province that a call to 911 needs, and the record keeps why. Another sends our message with the help lines to their inbox, once, for them alone: `tests/features/looks/care.pg.ts` and `tests/stories/held.pw.ts`. The switch can't go on, and How we do it has no page about it, before the Owner says yes to the staff guide: `tests/features/staff/switches.pg.ts` and `tests/features/staff/how.pg.ts`. Where 911 can't send help, the card says so and what to do instead: `tests/stories/getting-in.pw.ts` › `staff aren't told to call 911 about someone in Australia`.
- `tests/journeys/staff/held.pw.ts` › `a Checker writes to someone who may need help`
- `tests/journeys/staff/held.pw.ts` › `a Checker leaves up what our AI worried about, and sends no message`
- With its own switch on, our AI also reads each new message between a player and a maker, for harm to a child and scams alone, and it isn't told who wrote it. A clearly bad one is hidden in the chat, both sides read "We're checking this message", and staff see that one message in Held until they decide. One that stays up gets no card, so nobody reads it. When someone reports one, staff see it and what came before it in that chat, and may lock it if it could harm a child. A message that nobody reported and our AI didn't flag can't be locked. The player and the maker of that chat can't decide on it: `tests/features/looks/messages.pg.ts` and `tests/stories/held.pw.ts`. While our AI checks messages, the places where someone writes one say so, and for what. They name scams only while a scam would be hidden: `tests/features/looks/messages.pg.ts` and `tests/stories/look-again.pw.ts`. They also say that Ruken staff see the chat if one of the two reports it.
- `tests/journeys/staff/held.pw.ts` › `Held says so when someone else got there first, or a press never lands`
- `tests/journeys/staff/held.pw.ts` › `a lost answer is never called a decision that didn't go through`
- `tests/journeys/staff/held.pw.ts` › `picks and lists hold while a decision is on its way`
- `tests/journeys/staff/child-safety.pw.ts` › `a picture that could harm a child is locked, reported and kept`
- `tests/journeys/staff/child-safety.pw.ts` › `a picture on someone's page is locked from their account`
- `tests/journeys/staff/child-safety.pw.ts` › `a picture on a reported page is locked from its report`
- `tests/journeys/staff/child-safety.pw.ts` › `a post that could harm a child is locked, and the owner reads its words`
- `tests/journeys/staff/child-safety.pw.ts` › `while nobody can lock a post, staff hide one that could harm a child, and nothing more is kept of it`
- `tests/journeys/staff/child-safety.pw.ts` › `a wrong call goes back to Held`
- `tests/journeys/staff/child-safety.pw.ts` › `a wrong call about a picture with no check goes back to Held`
- A locked picture is never served or deleted, whatever else is pressed and whenever its account goes, unless the Owner says it isn't harm: `tests/features/staff/child-safety.pg.ts`. A lock beats every other rule about who may see the file. A picture locked twice keeps when it was sent and that it was up.
- A move that stops anywhere, in either direction, leaves a whole copy, and the hourly job finishes it without taking the only one: `tests/features/staff/child-safety.pg.ts` and `tests/features/childsafety/move.test.ts`.
- 7 days after a wrong call, the hourly job clears what the case copied about the person and deletes the locked copy of the picture, with one line in the Record. The picture is deleted only once the rest is saved, so a case that can still be reported always has it. It waits while another case of theirs, or of the same picture, is open or reported, and one that fails or waits holds up nobody else. When the job was away for over 2 hours, as after a rollback, each gets that time back. Until it is cleared, the Owner can still type a report's number, which locks the picture again for good. Wrong calls from before this are left as they are: `tests/features/staff/child-safety.pg.ts` and `tests/stories/child-safety.pw.ts`. The database refuses the rest by itself: `tests/scripts/slice8-migrations.pg.ts`.
- `This isn't harm` is there only once the picture or the words were opened, and the server refuses it from anyone who never opened that case: `tests/features/staff/child-safety.pg.ts`, `tests/features/looks/harm.pg.ts` and `tests/stories/child-safety.pw.ts`.
- `This isn't harm` is taken only once the locked copy is there. Each hour, a picture that went back and lost its file gets it again. One that another case reported can't go back, and says to type the same number: `tests/features/staff/child-safety.pg.ts` and `tests/stories/child-safety.pw.ts`.
- `This isn't harm` says which page the Owner was shown, there or gone, and an older tab, or one where that has changed, changes nothing: `tests/features/staff/child-safety.pg.ts`.
- One case works by keys and gamepad on every size, and drops its picture when the page is left: `tests/stories/child-safety.pw.ts`. So does the lock on the account page and on a reported page, and while its card is up nothing else there takes a press.
- A lock beats a page Ruken took down, whichever came first, and a lock from a report has the page opened again before anyone decides on it: `tests/features/staff/child-safety.pg.ts` and `tests/stories/child-safety.pw.ts`.
- The account page and a reported page give what is up only to someone who may lock it, and nobody taken off staff meanwhile locks, opens or answers anything: `tests/features/staff/child-safety.pg.ts`.
- A post that our AI locks is the Owner's alone. When they say it isn't harm it shows again as it was, for a writer with a page and for one without. Staff then get a card for whatever else our AI said of it. One that was hidden for another reason too stays down, one that was deleted stays gone, and one that is reported after all is hidden again, with a copy of what it says by then: `tests/features/looks/harm.pg.ts`. Its words show after a press, as nothing but text, and the case says which game it was in, where, and what it answers: `tests/stories/child-safety.pw.ts`. Nobody can say that words aren't harm before they opened them: the page has no button for it, and the server refuses it too.
- One that was changed or deleted before our AI could hide it still gives the Owner a case with the copy. If it says those words again while that case is open or reported, it is hidden with nobody asked, also while the checks are off. The post is hidden before its words are copied, so a store that is down leaves nothing up. No edit, deletion, stopped Worker or store that is down loses those words, and an account goes for good only once the case is there: `tests/features/looks/run.pg.ts`, `tests/features/looks/posts.pg.ts` and `tests/features/looks/harm.pg.ts`.
- Its writer reads "We're checking this post" and gets one notice with no reason, the same as for every post our AI hid that nobody has decided, and a report changes nothing they see: `tests/features/looks/harm.pg.ts` and `tests/journeys/reviews.pw.ts`. Second looks and the check of our AI leave such a post out, also while its case isn't there yet, until the Owner has said it isn't harm: `tests/features/staff/look-again.pg.ts` and `tests/features/staff/our-ai.pg.ts`.
- Our AI can lock a picture the way a person does, and the case says that it did. Its owner reads only that we hid something of theirs until a person looks: `tests/features/staff/child-safety.pg.ts`.
- A clip or a picture of a game is locked from its case in To check or on its report. It leaves the game at once, wherever it was in it, and no size of a clip is served from then on, also while its file still has to move. A wrong one goes back where it was, up for players or waiting for its check, and one with no place left stays locked. One that is reported after all comes out again: `tests/features/childsafety/game-files.pg.ts`, `tests/routes/media.test.ts` and `tests/stories/child-safety.pw.ts`.
- Nothing deletes the only copy of a locked file. When its game is thrown away, its maker's account goes, or an undo runs out before the file has moved, that file stays and the rest goes: `tests/features/childsafety/game-files.pg.ts` and `tests/features/accounts/purge-leftovers.pg.ts`. A lock that waits while an account's deletion takes the file hears that it is gone, and a file that the Owner said isn't harm goes with the account, sizes and all: the second of those.
- A picture or a clip that its owner took away while our AI looked at it still gives the Owner a case, with who and when. It has the file, or else what our AI was sent, or it says that there is nothing to show. It never goes back, and an undo for it is refused: `tests/features/looks/files.pg.ts`, `tests/features/looks/pictures.pg.ts` and `tests/stories/child-safety.pw.ts`.
- The lock for words, private messages included, and for what is in a game is shut until the Privacy page covers it, on ruken.io and on a preview. The screens say what to do: hide a post and tell the owner, and leave a name, a line, a message or a game as it is until the owner knows. Nobody can ask us to look again at a private message until then either. The lock for a person's own photo and banner works: `tests/features/childsafety/game-files.pg.ts`, `tests/features/staff/look-again.pg.ts`, `tests/lib/server/root.test.ts`, `tests/stories/held.pw.ts` and `tests/stories/child-safety.pw.ts`.
- A big clip is moved in pieces, and compared to its last byte before the old one goes: `tests/features/childsafety/move.test.ts`.
- The Record has a line for each lock. Only the Owner sees those that our AI made, in the room, in a search and in a saved file: `tests/features/staff/record-room.pg.ts`.
- Once a case is reported, the Owner can ask from it for the account to be closed for good. The server takes that ask for a reported case about that account alone: `tests/features/staff/child-safety.pg.ts` and `tests/stories/child-safety.pw.ts`.

### I. The staff AI

- Once an hour the AI looks at what is reported and at games sent in, and writes what it found. It is asked a rule and the words, with phone numbers, emails and birth dates taken out: `tests/features/staff/ai.pg.ts` and `tests/features/staff/ai.test.ts`. With no AI service it does nothing, which is so in production today.
- Each case in To check, Reports and Held shows what it found, how sure it is and what it would do. A person presses every button. To check and Reports put the most serious first once it has looked.
- It hides a reported review, answer, topic or reply that it is sure is bad, and tells whoever wrote it, without a reason. They read the reason once a person keeps it hidden: `tests/journeys/staff/ai.pw.ts` › `a clearly bad reported post is hidden until a person looks`. Each thing that must hold is in `tests/features/staff/hide.pg.ts`.
- Only a person can put one back: `tests/journeys/staff/ai.pw.ts` › `a person puts a hidden post back`
- Once the Owner lets it, it also hides a new review, answer, topic or reply that is clearly bad, with nobody reporting it. Its writer sees "We're checking this post" and gets one notice, and staff decide in Held: `tests/journeys/staff/held.pw.ts` › `a clearly bad review is hidden, its writer is told, and staff put it back`. A person, an edit and a deletion always come first, and a post that staff once let stay only gets a card: `tests/features/looks/run.pg.ts` and `tests/features/staff/hide.pg.ts`.
- It stops hiding new posts by itself once staff put back more than 1 in 10 of what it hid in the last 30 days, with at least 20 decided: `tests/features/staff/hide.pg.ts`. The Desk tells the Owner for a week, and Our AI and Set up say it until the Owner turns it on again: `tests/features/staff/desk.pg.ts`, `tests/features/staff/our-ai.pg.ts` and `tests/features/staff/switches.pg.ts`.
- It sends a game back when it is sure of one of six plain reasons, such as ads or a game that doesn't start. It never lets one in. Its maker reads that a machine looked and can ask a person to: `tests/journeys/staff/ai.pw.ts` › `a maker asks a person to look again at new files the AI sent back`. Each thing that must hold is in `tests/features/staff/send-back.pg.ts`.
- Staff check five of its calls from the last full week. The five stay the same all week, and a no says what the person would have said: `tests/journeys/staff/ai.pw.ts` › `five calls are checked this week`. Nobody checks a call about their own post, page or game while somebody else on staff can: `tests/features/staff/our-ai.pg.ts`.
- Our AI says what it may cost this month, how often people disagreed, who answers now, and what it does and never does. Only the Owner changes the limit, and a Checker sees only the five calls: `tests/features/staff/our-ai.pg.ts`. What a press leaves behind is in `tests/stories/our-ai.pw.ts`. It also says how many new posts were looked at today, how many weren't, how often staff agreed, and when only the full check of new posts has used up its share.
- A Lead asks for more, the Owner says yes in their own room, and starts what stopped itself: `tests/journeys/staff/ai-limit.pw.ts` › `a Lead asks for a higher AI limit, and the Owner raises it and starts the AI again`
- Our AI says too whether it puts games' pages in other languages now, and what that cost this month: `tests/features/staff/our-ai.pg.ts`.
- When nothing checks new posts, the Owner reads it at the top of the Desk, with why: the key, the credit, or no key at all. It leads to Our AI, where the same words come first, in red. What else our AI stopped has a card of its own on the Desk, which names the button in Our AI: `tests/stories/desk.pw.ts` and `tests/stories/our-ai.pw.ts`. On the Desk, in Our AI and in Set up the red line goes once something looks again, and at once after `Try again`. A day with no posts doesn't end it while the full check rests: `tests/features/staff/desk.pg.ts`, `tests/features/staff/switches.pg.ts` and `tests/stories/desk.pw.ts`.

### J. The Desk, the Owner room and Set up

- Waiting now counts what waits in the rooms a person may open, each thing once and from the longest wait, as the room itself lists it: `tests/features/staff/desk.pg.ts`. It leaves out a game whose newest files didn't copy, and an ask to look again that this person can't answer.
- A game whose newest files didn't copy can't be let in, sent back or refused until its maker fixes them, and its case says so: `tests/features/staff/own-case.pg.ts` and `tests/stories/looks.pw.ts`.
- `tests/journeys/staff/desk.pw.ts` › `the Desk says what needs a person`
- `tests/journeys/staff/desk.pw.ts` › `the Ask box answers with where it looked`
- `tests/journeys/staff/desk.pw.ts` › `the Ask box says when the AI is resting`
- A question about a room somebody can't open is told so before anything is sent, and what the AI is told is kept to the asker's rooms: `tests/features/staff/desk.pg.ts` and `tests/features/staff/ask-rooms.test.ts`. A lost or refused question can be asked again: `tests/stories/desk.pw.ts`.
- `tests/journeys/staff/set-up.pw.ts` › `the owner sets away mode`
- `tests/journeys/staff/owner-room.pw.ts` › `the owner gives someone a room, who then finds it, and takes it back`
- The Owner's Numbers, how many people play Ruken, join it and come back: totals only, of rows it keeps already, without staff's plays or a maker's own: `tests/features/staff/numbers-room.pg.ts`.
- `tests/journeys/staff/owner-room.pw.ts` › `the owner changes what our AI may cost in a month, and a Lead can't`
- The Owner room is the Owner's alone: a Lead's ask for a higher AI limit, lost phones nobody else can reset, who does what, and each outside service as set up or not, never with its key. The Desk tells the Owner about staff sign-ins, lock-outs, anyone at 30 looks at personal details in an hour, and an account that waits over a day to be deleted because of what could harm a child: `tests/features/staff/owner.pg.ts`. A Lead's ask is held by `tests/features/staff/our-ai.pg.ts`, and giving a room by `tests/stories/owner.pw.ts`.
- `tests/journeys/staff/set-up.pw.ts` › `a Lead turns the AI game checker off and on again`
- While our own data doesn't answer, Set up doesn't say that a report or a new picture still gets through: `tests/stories/set-up.pw.ts`.
- Set up turns joining, sending games, the AI game checker, the AI's send-backs and its hiding of reported posts off for everyone with a reason, and back on with one more press. Joining, and buying since Slice 9, come back only with a second yes, asked for in Set up and answered there or on the Desk: `tests/features/staff/switches.pg.ts` and `tests/stories/set-up.pw.ts`.
- The four switches for new posts start off and are the Owner's alone. Each says what it still waits for, and refuses until that is there. Hiding before 28 days are over, or before staff agreed with 48 of the last 50, takes a reason, and turning off the checks turns off the others: `tests/features/staff/switches.pg.ts` and `tests/stories/set-up.pw.ts`.
- The Owner turns the first of them on, and off again with a reason: `tests/journeys/staff/ai-limit.pw.ts` › `the Owner lets our AI look at new posts, and turns it off again with a reason`
- With joining off, the sign-up card says so, for someone who has their code too. With new games off, nobody sends a game or a new version from Studio, the API, `npx @ruken/cli` or an AI tool, and a send that is still fetching files stops too: `tests/features/staff/switches.pg.ts`, `tests/features/gamefiles/pull.pg.ts` and `tests/api/v1-cli.pg.ts`. An unchanged game can still be put back, and a maker can still ask us to look again.
- Is everything working says how each part of Ruken is by the kind of service that answers, and never a key: `tests/features/staff/ask-rooms.test.ts`.

### K. The team

- `tests/journeys/staff/people.pw.ts` › `the owner adds someone to staff and changes what they can do`
- `tests/journeys/staff/people.pw.ts` › `a Lead pauses someone, resets their code app and takes them off, with a gamepad`
- `tests/journeys/staff/people.pw.ts` › `a Lead can't change another Lead, and can't make one`
- What gives someone more on the staff pages takes six new numbers from the presser's own code app. Five wrong tries lock the door too, and what takes something away needs none: `tests/features/staff/team.pg.ts`.
- `tests/features/staff/team.pg.ts` holds the rules under them: a job and its roles in one transaction, who may touch whom, and a suspension and a place on staff at once.
- `tests/journeys/staff/first-week.pw.ts` › `a first-week call is looked over`
- `tests/journeys/staff/first-week.pw.ts` › `a practice call changes nothing`
- `tests/features/staff/first-week.pg.ts` holds the rules under them: which calls are looked over, by whom and once, what a first week's end does, and that a practice case gives nothing away before the call.
- `tests/journeys/staff/how.pw.ts` › `a suggested handbook change is taken`
- `tests/journeys/staff/how.pw.ts` › `a Lead changes a page by hand, and a Checker only reads it`
- `tests/features/staff/how.pg.ts` holds the rules under them: who may change a page and who answers a suggestion, two changes at once, and a page nobody has changed yet.

### L. The refund rule

- `tests/journeys/staff/refund.pw.ts` › `Help refunds one payment alone`
- `tests/journeys/staff/refund.pw.ts` › `a second refund asks Money`
- `tests/features/staff/refund.pg.ts` holds the rules under them: one refund for each key, nobody's own account, who counts as someone else to ask, and nothing in production. It holds the answer too: a yes gives that one payment back once, a no or a take-back makes room for another ask, and someone with the Money tick alone can answer.
- A yes on the Desk whose answer was lost can be sent again, and a no shows on the account with who said it: `tests/stories/bans.pw.ts`.

### M. Privacy and closeout

- No journey changes. The keys-only and gamepad-only journeys that were still owed are under E.
- Deciding something that tells people, and one of them asking to delete their account, take their locks in one order: accounts first, then the post. `tests/features/staff/hide.pg.ts` has them meet, for a person's decision, for the AI's hide and for the last step of a deletion.
- Every press that changes something for staff has a row in the manifest, with no list of exceptions left: `tests/staff-rules.test.ts`, and `tests/features/staff/presses.pg.ts` for what each writes in the Record.
- Each link in Child safety says what it opens: `tests/stories/child-safety.pw.ts`.
- A preview has a refund that waits for Money, on Test Case Reported: `tests/scripts/seed.pg.ts`.
- Privacy says what Ruken keeps when staff act, and Terms and Privacy give the age of 14 in Quebec. The owner read these lines, and the ones Slices 7 and 8 had put up, on 2026-12-28 (Gate 6).

## Store (slice 9)

### D. The store on the game page

- `tests/journeys/store/store.pw.ts` › `a game's extras and season pass show with their prices`
- `tests/journeys/store/store.pw.ts` › `a season that ended says so`
- `tests/journeys/store/store.pw.ts` › `a game with nothing to sell has no store on its page`
- What is on sale, what Buy does for each person, and what the tile and the page say: `tests/features/store/shop.test.ts`.
- Age, a block, a game that left, one query, and no trace of a store while buying is off: `tests/features/store/store.pg.ts`.
- Every state at the four layouts: the stories of `Games/Store`, checked by `tests/stories/store.pw.ts` and the catalogue.

### E1. Buying: the server

- Nobody is charged twice, or charged without the extra, or given it unpaid, whatever the provider answers and in which order, with two tabs, a new price, a leaving buyer or maker, and two makers buying from each other at once: `tests/features/store/buying.pg.ts`.
- No lock is held while the provider is asked, and nothing at all is written while buying is off. The same file.
- Whatever ends or changes between opening a checkout and starting its payment stops it, and a payment already started is finished. The same file.
- Who may ask, from where and in what shape, and that no price is taken: `tests/features/store/buy-route.test.ts`.

### E2. Buying: the card

- `tests/journeys/store/buy.pw.ts` › `a member buys an extra once`
- `tests/journeys/store/buy.pw.ts` › `a member buys a season pass and has it until its day`
- `tests/journeys/store/buy.pw.ts` › `a payment whose answer was lost is there after a reload, and is paid once`
- `tests/journeys/store/buy.pw.ts` › `a payment goes on when Back leaves its page, and the extra is there`
- `tests/journeys/store/buy.pw.ts` › `a second tab pays while the first one's press is on its way, and it is paid once`
- `tests/journeys/store/buy.pw.ts` › `a declined card takes nothing and can be tried again`
- `tests/journeys/store/buy.pw.ts` › `a card stays when the store behind it doesn't load, and pays once it does`
- `tests/journeys/store/buy.pw.ts` › `a signed-out person signs in and comes back to the store`
- `tests/journeys/store/buy.pw.ts` › `an extra is bought with keys alone`
- `tests/journeys/store/buy.pw.ts` › `an extra is bought with a gamepad`
- Every state at the four layouts, a double press, a lost or refused answer, a new price that is read slowly or not at all, Back, crypto on this device and by scan, the maker's test, and the age check's way back: the stories of `Games/Buy`, checked by `tests/stories/buy.pw.ts` and the catalogue.
- The machine against its drawing: `tests/lib/machines/arrows.test.ts`. A payment that was started or pressed, as the store reads it, and what an age check that came back said: `tests/features/store/store.pg.ts`. Join's way back: `tests/features/membership/routes.test.ts` and `next.test.ts`.

### H. What you own

- `tests/journeys/you/owned.pw.ts` › `what you own lists each extra, also of a game that left`
- Everything a person bought, for them alone, also when the game, its maker or the extra is gone, when they blocked the maker and while buying is off. A game above their age waits until they are older, and the list says that something does. Someone who owns nothing sees no trace of it until buying opens: `tests/features/you/owned.pg.ts`.
- Each state, and the list at the four layouts: the stories of `Accounts/Settings/You`, checked by `tests/stories/you.pw.ts` and the catalogue.

### K1. Making extras in the terminal and the API

- No journey changes: Studio's room comes with K2. A maker lists, adds, changes, takes out, puts back and deletes extras, and sends them for a check, with `npx @ruken/cli extras`, its AI tools and the API: `tests/api/v1-cli.pg.ts` and `tests/packages/ruken-parity.test.ts`.
- Only for their own game, 20 at most, one code each also when two are added at once, and a change stays beside what players see: `tests/features/store/making.pg.ts`.
- Every picture is cleaned. One that waits is for its maker and staff only, and an accepted one is for all. The same file.

### L1. Making achievements in the terminal and the API

- No journey changes: Studio's room comes with L2. A maker lists, adds, changes, retires and deletes achievements, and sends them for a check, with `npx @ruken/cli achievements`, its AI tools and the API. Retiring asks for its code first. In production none is sent until Privacy covers what players earn, and Ruken says so: `tests/api/v1-cli.pg.ts` and `tests/packages/ruken-parity.test.ts`.
- Only for their own game, 100 at most besides retired ones, one code each among new, live and retired ones, and a change stays beside what players see. An answer that is what is there already saves nothing, so one that waits keeps its place. Whoever earned a retired one keeps it, and nobody new can earn it: `tests/features/kit/making.pg.ts`.

### M1a. The answer about an extra or an achievement

- No journey changes: the case and its press come with M1b. What waits is listed the oldest first, a yes puts it out at once and a no goes back with its reasons, each with one line in the record or not at all: `tests/features/checks/listings.pg.ts`.
- An old version, one its maker took back, a second person's answer and a person's own are refused, and nothing changes. The same file. The reasons: `tests/features/checks/listings.test.ts`. What the record says: `tests/features/staff/record-lines.test.ts`.

### M1b. The check of an extra or an achievement on its page

- A checker opens one from To check, plays the game with it locked and unlocked, and lets it in: `tests/journeys/staff/listings.pw.ts` › `a checker sees an extra unlock and accepts it`
- An achievement's note shows when the game sends its code, and one that isn't right goes back with a reason: `tests/journeys/staff/listings.pw.ts` › `a checker earns an achievement in the game and sends it back with why`
- A game that never answers as one with the kit says so over the game: `tests/journeys/staff/listings.pw.ts` › `a checker is told that a game doesn't use the kit`
- A yes needs a person who played it since it was sent, for an extra, an achievement and a game alike. A no never does: `tests/features/checks/listings.pg.ts` and `tests/features/checks/review.pg.ts`.
- What waits is beside what players have now, and one that can't go in says why. "Let it in" asks once first: `tests/features/checks/listings.pg.ts` and `tests/stories/looks.pw.ts`. A buy at the old price after a yes is told the new one: `tests/features/store/buying.pg.ts`.
- The Desk, To check and the staff AI count the same, without a game that is decided and waits for its day, and someone taken off staff meanwhile gets a missing page: `tests/features/staff/desk.pg.ts`.
- Whoever looks over a first-week call about one sees its name, its words and what its maker was told: `tests/features/staff/first-week.pg.ts`.

### J. Leaving

- No journey changes. Of a buyer who leaves, only their sales and what may still be paid are kept, and those name nothing but the emptied account: `tests/features/accounts/store-purge.pg.ts`.
- A maker who leaves has every extra taken out of the store, and no draft or unaccepted picture is left. Buyers keep what they bought. The same file.
- A payment, a refusal, a page edit or a yes from staff at the same moment as the deletion waits its turn, and none is lost. The same file.

### C. The kit

- A game's one script line gives it Sound, Pause and Restart: `tests/journeys/store/kit.pw.ts` › `a game loads the kit from Ruken's address and its Sound button works`
- `tests/journeys/store/kit.pw.ts` › `a game that never took sound shows no Sound button`
- `tests/journeys/store/kit.pw.ts` › `a game made without the kit still has its Sound button, and is told only what changed`
- `tests/journeys/store/kit.pw.ts` › `a game that says too much at once is heard 20 times`
- `tests/journeys/store/kit.pw.ts` › `a game still plays when the kit can't be loaded`
- What a game may say to Ruken, how often, and what is dropped: `tests/features/play/bridge.test.ts`. The kit itself, in Ruken and outside it: `tests/features/play/kit.test.ts`, also what it says in the console on a maker's own computer and about a call Ruken would drop.
- The file check lets the kit's own address through and no other: `tests/features/gamefiles/scan.test.ts`.
- `tests/journeys/site/store-budget.pw.ts` › `the game page's script stays within its limit`
- `tests/journeys/site/store-budget.pw.ts` › `on ruken.io the game page brings no script for what is hidden there`
- `tests/journeys/site/store-budget.pw.ts` › `the play page's script stays within its limit`

### F. Achievements a game reports

- A game says one, a lost connection holds it back, and it counts once: `tests/journeys/store/achievements.pw.ts` › `a game reports an achievement and the note shows once`
- `tests/journeys/store/achievements.pw.ts` › `a retired achievement stays with those who earned it`
- One that is sent after the game is closed: `tests/journeys/store/achievements.pw.ts` › `an achievement a lost connection held back is sent after the game is closed`
- The Studio's own play page: `tests/journeys/store/achievements.pw.ts` › `a maker who tries their own game sees the note, and nothing is kept`
- Whose play it is, what is kept, and the number from the 50th player on once ten have it: `tests/features/kit/reports.pg.ts` and `tests/features/games/page.test.ts`. What the address refuses: `tests/features/kit/reports.test.ts`.
- What the page sends, keeps and sends again: `tests/features/kit/reporter.test.ts`. Where the note stands, the empty line the first one comes into, two in turn, and one that waits while the game is paused: `tests/stories/play-note.pw.ts`.

### G. Buying from inside a game

- `tests/journeys/store/extras-playing.pw.ts` › `an extra bought while playing unlocks in the game`
- `tests/journeys/store/extras-playing.pw.ts` › `a game opens the buy card and only the person can pay`
- `tests/journeys/store/extras-playing.pw.ts` › `a game whose cards were closed twice opens no more, and Extras still sells`
- `tests/journeys/store/extras-playing.pw.ts` › `a paused game that fills the screen is taken out of it, and a press on the card starts nothing`
- `tests/journeys/store/extras-playing.pw.ts` › `a card that a game opened can't be pressed while someone still steers`
- `tests/journeys/store/extras-playing.pw.ts` › `a paused game that takes the focus gives it back to the card on top`
- `tests/journeys/store/extras-playing.pw.ts` › `someone can tab to Close while a paused game keeps taking the focus`
- `tests/journeys/store/extras-playing.pw.ts` › `a mouse that only moves keeps a card that a game opened from being pressed for three seconds at most`
- `tests/journeys/store/extras-playing.pw.ts` › `a screen reader's press is heard after a finger that went down too early`
- `tests/journeys/store/extras-playing.pw.ts` › `a finger that went down too early presses nothing, though a second one came and went`
- `tests/journeys/store/extras-playing.pw.ts` › `a screen reader's press is heard after a finger on a button that is switched off`
- `tests/journeys/store/extras-playing.pw.ts` › `a game isn't told that someone owns nothing when nobody could read it`
- `tests/journeys/store/extras-playing.pw.ts` › `someone who has to join first is told that the game closes, and can stay`
- `tests/journeys/store/extras-playing.pw.ts` › `a game that asks for what this person can't buy opens nothing and hears nothing`
- `tests/journeys/store/extras-playing.pw.ts` › `buying turned off under an open card says so, and the card still closes`
- `tests/journeys/store/extras-playing.pw.ts` › `a payment whose answer was lost while playing is told in the game`
- `tests/journeys/store/extras-playing.pw.ts` › `an extra is bought while playing with keys alone, and Extras rests with no connection`
- `tests/journeys/store/extras-playing.pw.ts` › `an extra is bought while playing with a gamepad`
- `tests/journeys/store/hostile-game.pw.ts` › `a game without the kit that fills the screen again and again gets no press onto the buy card`
- The ten seconds, one ask at a time, and an answer that comes too late: `tests/features/play/asks.test.ts`.
- What a play is told, also when the store is slow or can't be read, who has Extras, and no trace of a store while buying is off: `tests/features/store/store.pg.ts` and `extras-route.test.ts`.
- Extras at the four layouts, loading and failed, and one press back to the game: the stories of `Play/PlayScreen`, checked by `tests/stories/play-extras.pw.ts` and the catalogue.

### K2a. The Store room and one extra

- `tests/journeys/studio/extras.pw.ts` › `a maker takes an extra out and puts it back`
- `tests/journeys/studio/extras.pw.ts` › `a sent-back extra tells its maker why`
- `tests/journeys/studio/listing-changes.pw.ts` › `a maker changes an extra's price, and players see the old one until it is checked`
- `tests/journeys/studio/listing-changes.pw.ts` › `a maker deletes an extra and an achievement that aren't finished`
- Every state at the four layouts, with one main button at most: the stories of `Studio/Store`, checked by `tests/stories/studio-store.pw.ts` and the catalogue. What each row says: `tests/features/studio/extras.test.ts`.
- Studio's commands ask for the page's own address, a signed-in maker and their own game before they read anything, and stop at 60 a minute: `tests/features/store/maker-api.test.ts` and `tests/features/store/making.pg.ts`.
- A season can be picked and sent until its last day ends in Chicago: `tests/features/store/making.pg.ts`.
- A change put back to what players have is gone, also out of the queue: `tests/features/store/making.pg.ts`, and for an achievement `tests/features/kit/making.pg.ts`.
- An answer that changes nothing saves nothing, Studio sends only what its page showed, and nothing of a game that is off Ruken is sent: `tests/features/store/making.pg.ts`.
- Why no player sees the store, in the room and on an extra, a game that is off can only be read, and the focus goes to the heading once the pressed button is gone: `tests/stories/studio-store.pw.ts`. The terminal's list and the API say it too, and say nothing of a game Ruken took down: `tests/api/v1-cli.pg.ts` and `tests/packages/ruken-parity.test.ts`.
- Why one was sent back stands beside it until it is sent again, on its screen, under its row and in the terminal's lists, and the Studio inbox's row opens the extra: `tests/features/checks/listings.pg.ts`, `tests/api/v1-cli.pg.ts` and `tests/stories/studio-inbox.pw.ts`.

### K2b. Making an extra in five questions

- `tests/journeys/studio/extras.pw.ts` › `a maker adds a season pass and sends it for a check`
- With no pointer, from the empty room to waiting for a check: `tests/journeys/studio/extras.pw.ts` › `an extra is made and sent with keys alone`
- `tests/journeys/studio/extras.pw.ts` › `a maker reads why no player sees their store, and only reads it while their game is off Ruken`
- Each question at the four layouts, the days a season can end, and a code asked for when a name makes none: the stories of `Studio/Store`, checked by `tests/stories/studio-store.pw.ts` and the catalogue. The days and the counts on the game's home: `tests/features/studio/extras.test.ts`. The last day a season may end: `tests/features/store/season.test.ts`.
- The store's tile on the game's home while a new game waits, while it is off and when its extras didn't load, the last row at the foot of a phone, a season pass kept without its day, and `Back` once a picture is saved: `tests/stories/studio-store.pw.ts`.

### What many pages share

- The studio's top row, headings and column, one row at the top of a card on a phone, and the colour of a box to type in: `tests/stories/drawn-shapes.pw.ts`.
- That row clear of the menu, and the app's own row in its place with no connection: `tests/journeys/studio/top-row.pw.ts` › `a studio page's own top row stays clear of the menu, and the app's row takes its place with no connection`

### L2a. The Achievements room, its three questions and one achievement

- `tests/journeys/studio/achievements.pw.ts` › `a maker adds an achievement, sends it for a check, and retires one that is live`
- `tests/journeys/studio/listing-changes.pw.ts` › `a sent-back achievement is fixed and sent again, and a change to it waits beside it`
- Every state at the four layouts, with one main button at most, what each row says, and what the last question sends: the stories of `Studio/Achievements`, checked by `tests/stories/studio-achievements.pw.ts` and the catalogue. The rows and the counts on the game's home: `tests/features/studio/awards.test.ts`.
- A refused save gives the focus back, here and in the questions about a new game: `tests/stories/studio-questions.pw.ts`.
- The achievements' tile on the game's home, also when they didn't load, no tile where no game may have them, and only reading while the game is off Ruken: `tests/stories/studio-achievements.pw.ts`.
- In production there is no room and nothing is sent until Privacy covers what players earn, only what the page showed is sent, and an answer that is the same changes nothing: `tests/features/kit/making.pg.ts`. Studio's commands ask for the page's own address, a signed-in maker and their own game first: `tests/features/kit/maker-api.test.ts`.
- The Studio inbox's row opens the achievement: `tests/features/checks/listings.pg.ts` and `tests/stories/studio-inbox.pw.ts`.

### L2b. The kit page and its guide lines

- L2a's journey goes from the Achievements room to the kit page, and reads the line for an achievement that is live.
- Every guide line runs with no kit loaded, and with it says what the page says, with a code the server takes that can't change any more, or an example that the page calls one: `tests/features/studio/kit-lines.test.ts`.
- What is copied, one guide at a time, where Back goes, and no achievement, stat or event where no game may have one: the stories of `Studio/Kit`, checked by `tests/stories/studio-kit.pw.ts` and the catalogue. What the server counts, in production too: `tests/features/kit/making.pg.ts`.

### N1. Stats and events a game reports

- `tests/journeys/store/signals.pw.ts` › `a game's stats and events go in one report, and events only with the person's yes`
- `tests/journeys/store/signals.pw.ts` › `turning Shows what people like off deletes the events games told us, on Cookies, in Settings and on the cookie card`
- That no, pressed twice, with reports on their way, and what it leaves alone: `tests/features/kit/signals.pg.ts`. One that failed is asked for again on the next visit, with how long ago it was said, and never for another account: `tests/features/shell/forget-events.test.ts`. A late one leaves what a newer yes allowed on a later day: `tests/features/kit/signals.pg.ts`. While Ruken keeps no events, no page asks: `tests/routes/layout-inbox.test.ts`.
- What the page gathers, holds back and never sends twice, when it is hidden, after a no and when what sends it doesn't come: `tests/features/kit/sender.test.ts`. What a play may send: `tests/features/store/store.pg.ts`. Numbers shows them with N2b.
- What the server takes and what a maker reads of it is in `tests/features/kit/signals.pg.ts`: a person's best value, also of many at once; an event for each person and Chicago day, only with that person's own yes; nothing from a test play, or for one the maker never listed or has stopped; 20 a game; and totals only, with `Fewer than 10` for 9 people and a number for 10.
- Nothing is kept in production until Privacy covers it, and an older yes to the switch doesn't count: `tests/features/kit/covered.test.ts` and `signals.pg.ts`. Until then no achievement is let in, and none is on a game's page or in `Just earned`: `tests/features/checks/listings.pg.ts`, `tests/features/kit/reports.pg.ts` and `tests/features/people/friends-see.pg.ts`.
- What the address refuses: `tests/features/kit/reports.test.ts`.

### O1. Buying off for everyone

- No journey: one that turned buying off on the shared preview would stop every purchase beside it. `tests/features/staff/switches.pg.ts` turns it off at its real address, buys nothing, and buys again once a second person said yes, with `404` for whoever hasn't the switch. In production the switch opens nothing.
- A press that came in before the switch starts no payment after it, and a payment nobody knows about waits and is then taken once. Nothing starts when the switch can't be read, and someone whose payment landed is told it is theirs while buying is off: `tests/features/store/buying.pg.ts`.
- Set up with two asks at once, and what it says where nothing is sold: `tests/stories/set-up.pw.ts`. A store that is opened while buying is off keeps the card of a started payment: `tests/features/store/shop.test.ts` and `store.pg.ts`.

### O2. One game's store off

- `tests/journeys/staff/store-off.pw.ts` › `one game's store is turned off and on`
- While it is off nothing of that game is sold and what was bought stays. Two presses at once, an old page that can't lift a newer stop, no press without a why, the same tile on the reports of a game, also once none is left, and nothing to press where nobody can buy, as in production: `tests/features/staff/store-off.pg.ts`. A payment that had started is still finished: `tests/features/store/buying.pg.ts`.
- A try that fails, somebody else who was first, someone who may only read it, the tile on a game's reports, and a gamepad: `tests/stories/game-store.pw.ts`.
- The games whose store is off are over the list of reports, the newest first, only for whoever may turn one on again, and never where nobody can buy: `tests/features/staff/store-off.pg.ts` and `tests/stories/reports.pw.ts`.
- The account page says whether someone is a member now and how many extras they bought. Which ones comes after a why: `tests/features/staff/account.pg.ts`.

### I. Membership in Settings

- With keys, after a try that fails: `tests/journeys/store/membership.pw.ts` › `a member cancels and joins again`
- With a gamepad: `tests/journeys/store/membership.pw.ts` › `a paid member keeps their membership`
- The money back, after a try whose answer is lost: `tests/journeys/store/membership.pw.ts` › `a membership payment is refunded and extras stay`
- `tests/features/membership/refund.pg.ts` holds the refund's rules: once in 12 months to the day, one refund from two presses, one key, an answer that was lost, is no or comes late, money that went back after a no, one of two payments for the same days, no day left after the last one paid for, a later payment that keeps them a member, the hourly job's own address, nothing locked meanwhile, and off in production. `tests/features/staff/refund.pg.ts` holds the staff's side of it, with a payment the provider refuses.
- `tests/features/membership/cancel.pg.ts` holds the rules under them: each press twice and two at once, the last millisecond, no day lost or added, a failed payment remembered, no payment touched, a press waiting for whoever holds the account, and a paid membership past its last day joining again once.
- A cancel whose answer was lost, a double click that must not reach Keep, too many tries, what each answer to a refund says, a refund that has started, one of two payments, changing your mind, and a last day in Auckland: `tests/stories/membership.pw.ts`.

### M3. A maker's own test

- `tests/journeys/store/maker-test.pw.ts` › `a maker tries buying an extra and earning an achievement in their own game, and nothing is sent or kept`
- What is in it, all locked, also in production while nobody can buy, and a game that still plays when its extras or achievements can't be read: `tests/features/store/store.pg.ts`. An achievement's note, once and with nothing sent: `tests/features/kit/test-reporter.test.ts`.
- What Extras, the card and both notes say in a test, at the four layouts: the stories of `Play/PlayScreen`, checked by `tests/stories/play-extras.pw.ts`, `play-note.pw.ts` and the catalogue.

### N2b. What a game reported, in Numbers

- `tests/journeys/studio/signals.pw.ts` › `a maker sees how many people finished a level`
- For the period Numbers shows, and nothing in production until Privacy covers it: `tests/features/kit/signals.pg.ts`.
- Each card at the four layouts, a group under 10, a name of 40 letters, a game nobody earned anything in, Numbers without any of it, and Numbers when it didn't load: `tests/stories/studio-numbers.pw.ts` and the catalogue.

### N2c. Adding and stopping stats and events

- `tests/journeys/studio/signals.pw.ts` › `a maker adds a best time on the kit page, stops it and starts it again`
- What is sent, a code asked for when a name makes none, the second press before one stops, the focus after a refused save and the limit of 20, at the four layouts: the stories of `Studio/Kit`, checked by `tests/stories/studio-kit.pw.ts` and the catalogue.
- `ruken kit`, `kit add` and `kit stop`, which asks for the code first, and the API: `tests/api/v1-cli.pg.ts`. The AI tools send the same: `tests/packages/ruken-parity.test.ts`.
- None can be added in production until Privacy covers it, two at once, and another maker's game: `tests/features/kit/signals.pg.ts` and `making.pg.ts`. Studio's commands ask for the page's own address, a signed-in maker and their own game first: `tests/features/kit/maker-api.test.ts`.

## Maker money (slice 10)

All of it is built and shut. In production the three outside services are `off` in the code, so every page and command that is only about money answers `404` there, both jobs do nothing, and no row about money is written. Settings, Numbers, the Store room, the Studio's home and inbox, the delete card and Privacy are live, and only their lines about pay are hidden there: `tests/features/money/shut.pg.ts` walks them all with production's own settings. Sharing and Bring a fan have a gate of their own each, below. Previews run on made-up money, from `scripts/seed-money.ts`.

These would change the books that every other journey reads, so their journeys run over books of their own, in `tests/journeys/staff/money-presses.pw.ts` (I1 to I7, below): closing a month, holding money, a payday, a fix, answering a bank, Ruken's cash-out and the `payouts` switch. The tests in `tests/features/staff` press each of them too, for every refusal and sum.

### A and L. The tables, the made-up money and the size of a month

- The migrations only add, run on a database with rows in it, and can be taken back: `tests/scripts/slice10-migrations.pg.ts`.
- The preview's money, once and the same after a second run, its books adding up, and refused anywhere but on this computer and the preview: `tests/scripts/seed.pg.ts` and `tests/scripts/seed.test.ts`. It has two final months and a closed one, a maker for each thing that can stand between someone and their pay, August's payday with a payout nobody can find, September's stopped half way with one paid, one refused and one sent back, held money, a dispute with an ask to give it back, a question, and one cash-out by Ruken that arrived.
- A month of 500 studios and 50,000 rows of play goes final in under 20 seconds: `tests/features/money/final-budget.pg.ts`.

### B1 to B3. The rules of the money

- Who may send money and who may settle it, that nothing else posts in the books, and that no outside service is reached from anywhere but its own file, each with a change that breaks it: `tests/architecture.test.ts`. That all three are `off` in production and throw when asked: `tests/features/money/adapters.test.ts`.
- How a payment is split to the cent, months and days in Chicago with both clock changes, the promised percents and when they can change: `tests/features/money/sums.test.ts`, `calendar.test.ts` and `rules.test.ts` beside it.
- How the members' pool goes by each member's own play, what fans, refunds and longer payments do to it, and a statement: `tests/features/money/month.test.ts`. Ten thousand made-up months lose no cent: `tests/features/money/made-up-months.test.ts`.
- Whether someone can be paid, or the first reason why not: `tests/features/money/pay-state.test.ts`. Whose share counts from when: `tests/features/money/split.test.ts`.

### C1 to C4. The books, from a payment to a statement

- One month from its rows of sales, memberships and play to one person's pay, adding up at each step: `tests/features/money/whole-month.pg.ts`.
- Every cent somewhere after each of many random acts of makers and staff: `tests/features/money/adds-up.pg.ts`. A payout that came back, held money, a fix and a dispute, two at a time: `tests/features/money/pairs.pg.ts`.
- Payments and refunds, each once, also from two jobs at once or after a stop half way: `tests/features/money/incoming.pg.ts`. Play added up by day: `tests/features/money/play-days.pg.ts`. Closing a month: `tests/features/money/months.pg.ts`.
- The check against what the provider holds, and a final month with its statements: `tests/features/money/final.pg.ts`.
- Disputes that are opened, won, lost and turned round, and a fix: `tests/features/money/disputes.pg.ts` and `tests/features/money/fixes.pg.ts`.
- The daily and the hourly job, who may start them and when: `tests/features/checks/jobs.test.ts` and `tests/cloudflare/worker.test.ts`.

### H1 to H3. Paying people

- The list, the second yes and Stop: `tests/features/money/payday.pg.ts`. Sending each person's once, also when two runs meet or one stops half way, and stopping by itself when something looks wrong: `tests/features/money/sending.pg.ts`.
- What became of a payout, asked again until it is known, and the answer that two people enter when nobody can explain it: `tests/features/money/looks.pg.ts` and `looks.test.ts` beside it. A thousand random orders of crash, retry, late answer, stop, pause and hold, and then the next month's list for the same people, lose nobody's money and send one payout only once: the same file. One that counted as lost, was paid again and arrived after all comes off what that person earns next, and is asked about for 30 days.

### J. Closing an account with money

- An account stays until its last pay went or can't, for a limited time, and what is deleted then: `tests/features/money/leaving.pg.ts`, `tests/features/money/last-pay.test.ts` and `tests/features/accounts/has-money.pg.ts`.

### E1. Banks and wallets

- A proof before anything is saved, which one a payday uses, one that was refused and one that staff ask about: `tests/features/money/ways.pg.ts`.

### I1 to I7. Ruken's money rooms

- `tests/journeys/staff/money.pw.ts` › `a Money person sees what came in and one payment`
- `tests/journeys/staff/money.pw.ts` › `a Checker opens held money and its maker reads why`
- `tests/journeys/staff/money.pw.ts` › `Help can't open the money rooms`
- `tests/journeys/staff/money-presses.pw.ts` › `a month is checked against Coinflow, and two people close it`
- `tests/journeys/staff/money-presses.pw.ts` › `staff fight a dispute with an answer to the bank`
- `tests/journeys/staff/money-presses.pw.ts` › `two people give a disputed payment back`
- `tests/journeys/staff/money-presses.pw.ts` › `two people add a fix line to a maker's next statement`
- `tests/journeys/staff/money-presses.pw.ts` › `two people start a payday, and one of them stops it`
- `tests/journeys/staff/money-presses.pw.ts` › `staff hold what fake-looking plays brought, and two people send it back to the pool`
- `tests/journeys/staff/money-presses.pw.ts` › `held money is let go only when a second person says yes`
- `tests/journeys/staff/money-presses.pw.ts` › `staff ask someone to confirm a new wallet, who isn't paid until they do`
- `tests/journeys/staff/money-presses.pw.ts` › `two people cash out Ruken's share, and the hourly job sends it`
- `tests/journeys/staff/money-presses.pw.ts` › `payouts turned off send nothing until a second person turns them on again`
- The ten in `money-presses.pw.ts` run on a second copy of the app: `tests/support/own-books.ts`. They empty only a local database made for them: `tests/support/own-books.test.ts`.
- `tests/journeys/staff/money-rooms.pw.ts` › `a Money person opens every money room from Money, and comes back to it`
- `tests/journeys/staff/money-rooms.pw.ts` › `someone who may only look reads the money rooms, and can press nothing that moves money`
- `tests/journeys/staff/money-rooms.pw.ts` › `who paid waits for a why, and the Record keeps it`
- `tests/journeys/staff/money-rooms.pw.ts` › `a final month's books save as a file with no names in it`
- Who may open and press what: `tests/features/staff/powers.pg.ts` and `tests/features/staff/presses.pg.ts`. The second yes, the six numbers, someone alone, and nobody saying yes to their own money: `tests/features/staff/money-asks.pg.ts`.
- Where the money went, for a month and a year: `tests/features/staff/ruken-money.pg.ts` and `tests/features/money/went.test.ts`.
- Cashing out Ruken's own share. What is ready, to the cent: `tests/features/money/cash-out.test.ts`. The ask, the yes, the send, stopping it and where it goes: `tests/features/money/cash-out.pg.ts` and `tests/features/staff/cash-out-room.pg.ts`. The page in each state: `tests/stories/cash-out.pw.ts`.
- Closing a month: `tests/features/staff/close-month.pg.ts`. Disputes: `tests/features/staff/disputes-room.pg.ts`. A fix: `tests/features/staff/fixes-room.pg.ts`.
- Holding money, letting it go and the plays behind it: `tests/features/staff/holds-room.pg.ts`, `tests/features/staff/plays-room.pg.ts`, `tests/features/money/holds.pg.ts` and `tests/stories/held-plays.pw.ts`.
- Payday, a payout nobody can explain, and the `payouts` switch: `tests/features/staff/payday-room.pg.ts` and `tests/features/staff/switches.pg.ts`.
- Who can be paid, asking someone about a new wallet, and one payment with who paid behind a why: `tests/features/staff/who-paid.pg.ts`, `tests/features/staff/payments.pg.ts` and `tests/stories/who-paid.pw.ts`.
- Every state at the four layouts: the stories in `src/stories/StaffMoney.stories.svelte`, checked by the catalogue, and with axe by `tests/stories/staff-money.pw.ts` where `AXE_PATH` is set.

### E2. How someone is paid

- `tests/journeys/money/pay.pw.ts` › `a maker adds a bank after their password`
- `tests/journeys/money/pay.pw.ts` › `a maker adds a wallet and sees it twice`
- `tests/journeys/money/pay.pw.ts` › `a maker sends the tax form`
- `tests/journeys/money/pay.pw.ts` › `a maker adds a bank with the keyboard alone`
- `tests/journeys/money/pay.pw.ts` › `a maker adds a wallet with the keyboard alone`
- `tests/journeys/money/pay.pw.ts` › `a maker adds a wallet with a gamepad alone`
- `tests/journeys/money/choices.pw.ts` › `a maker with a bank and a wallet picks which one is paid`
- A bank can't be added with a gamepad alone, because Coinflow's form is a page of theirs. The page says so: `tests/stories/studio-money-pay.pw.ts`.
- Every state at the four layouts with one main button, a whole wallet at 360 pixels, Coinflow down and back, `Try this bank again`, where a code went, the tax form from empty to done, and what each press sends: the stories of `Studio/How you're paid`, checked by `tests/stories/studio-money-pay.pw.ts` and the catalogue.
- While nobody can be paid, every pay page and command answers `404` to everyone and sends no text: `tests/features/money/pay-routes.test.ts`. It also holds the origin, sign-in and shape of each command, and that the pretend form goes back only to Ruken.
- A slip in a wallet's address, by its own checksum: `tests/features/money/wallet-address.test.ts`. Which payday is set, and with what: `tests/features/money/pay-page.test.ts`. A wallet is whole only for its owner, and only while staff ask about it: `tests/features/money/ways.pg.ts`.
- Which way a code went, by text, by email or not at all: `tests/features/accounts/pay-proof.pg.ts`.
- Privacy says what is kept of how someone is paid only where someone can be: `tests/features/pages/moved.test.ts`.

### D2. Answering an ask for shares

- `tests/journeys/money/share-ask.pw.ts` › `someone says no, is asked again a week later, and says yes on another device`
- `tests/journeys/money/share-ask.pw.ts` › `an ask that is taken back is gone for the person who was asked`
- Every state at the four layouts with one main button and no amount, old and new shares next to each other, ten people with long names, a no that only whoever asked reads, and what each press sends: the stories of `Studio/An ask for shares`, checked by `tests/stories/studio-share-ask.pw.ts` and the catalogue.
- `404` for a stranger, and for everyone while nobody has asked; two devices of one person; an answer that comes after the last yes or a take-back; the limit of 20 presses an hour: `tests/features/money/share-ask-routes.pg.ts`. The origin, the sign-in and the shape of a press: `tests/features/money/share-ask-routes.test.ts`.

### D3. Sharing a studio's money

- Shut in production until the owner's date: nobody can ask, no studio has a public split page, and Privacy doesn't have the line. The gate is `SHARES_SINCE` in `src/features/money/shares.ts`, checked by `tests/features/money/shares-open.test.ts`, with the Privacy line letter for letter.
- `tests/journeys/money/shares.pw.ts` › `two people agree new shares and they start next month`
- `tests/journeys/money/shares.pw.ts` › `one no keeps the old shares`
- `tests/journeys/money/shares.pw.ts` › `two people share with the keyboard alone`
- `tests/journeys/money/shares.pw.ts` › `two people share with a gamepad alone`
- `tests/journeys/money/split.pw.ts` › `anyone sees shares and no amounts`
- The public split page, `/@…/money`, at the four layouts, with ten people with long names and with someone whose name isn't shown: the stories of `Pages/How a studio's money is shared`, checked by `tests/stories/split-page.pw.ts` and the catalogue. Who may open it, and the whole of what its data holds: `tests/features/money/split-page.pg.ts`. Whose names it shows: `tests/features/money/shares.pg.ts`.
- The form in every state at the four layouts with one main button, and the two parts that Money places, `ShareAsks` and `SharesCard`: the stories of `Studio/Who gets a share`, checked by `tests/stories/studio-shares.pw.ts` and the catalogue. Where Money places the two parts: `tests/stories/studio-money.pw.ts`.
- Who may ask, what is wrong with an ask, a changed ask that takes the old one's place, an ask that ends when someone in it closes their account, and what each person sees of it: `tests/features/money/shares.pg.ts` and `tests/features/money/shares-routes.pg.ts`. The first also holds that someone new isn't asked again for 7 days after a no and someone who shares not before the next day, that someone who doesn't answer is asked once a day, that a maker asks at most 5 new people a day, that only a friend or a sharer asks someone under 18, that a block ends an ask, that `Ask again` keeps to the rules of a new ask, and that a name stays off the page after an 18th birthday until that person says yes to it. That blocking someone does so from their page, and that the block stands when the ask can't be ended: `tests/features/people/limits.pg.ts`. The origin, the sign-in and the shape of a press: `tests/features/money/shares-routes.test.ts`.

### F1. Money

- `tests/journeys/money/money.pw.ts` › `a maker sees what they earned and when it's paid`
- `tests/journeys/money/money.pw.ts` › `someone who shares a studio's money sees the studio's and only their own pay`
- `tests/journeys/money/money.pw.ts` › `a statement adds up and saves as a file`
- `tests/journeys/money/money.pw.ts` › `a maker with nothing yet sees no money, and can add a bank or share already`
- `tests/journeys/site/money-budget.pw.ts` › `Money's script stays within its limit over the Studio's home`
- Who gets in, what each of them reads to the cent, the two words that are all anyone is told of someone else's pay, someone only an ask names, a late statement, a paused payday and the last pay: `tests/features/money/money-page.pg.ts`. The same file has who may read one statement, and what of the others in it.
- A statement's lines when they are opened, a fix, a month below zero, two games, and a file that didn't save, at the four layouts: the stories of `Studio/Statement`, checked by `tests/stories/studio-statement.pw.ts` and the catalogue.
- What is in the file, to the cent, and no cell that a spreadsheet would run: `tests/features/studio/statement-file.test.ts`.
- Every state of the page and of a pay at the four layouts, that no day is promised while something is in the way or to someone under 18, and no bank offered before there is a page for it: the stories of `Studio/Money`, checked by `tests/stories/studio-money.pw.ts` and the catalogue.
- While nobody can be paid, a statement and its file answer `404` to everyone, and so does `/studio/money` until shares or Bring a fan open: `tests/features/money/money-routes.test.ts`.

### F2. Asking about a line

- `tests/journeys/money/questions.pw.ts` › `a maker asks about a line and reads Ruken's answer`
- Who may ask and about what, 90 days to the day, ten a day, one at a time about a line, two at once also for the last of the day, and that everyone sees only their own: `tests/features/money/questions.pg.ts` and `tests/features/money/questions.test.ts`.
- Asking about held money while it is held, only by whoever has a part in it, and where the answer is once somebody has looked: `tests/features/money/questions.pg.ts` and the stories of `Studio/Money`, checked by `tests/stories/studio-money.pw.ts`.
- What staff read of each one with the asked line marked and its game named, those about their own money last, its one answer also from two at once, the room shut in production, a record line without the question or the answer, and that nobody answers about their own money while someone else can: `tests/features/staff/money-questions.pg.ts`.
- The buttons, what was asked and answered under its line, and the card with each reason a question wasn't kept: the stories of `Studio/Statement` and `Cards/Ask about a line`, checked by `tests/stories/studio-statement.pw.ts` and the catalogue.
- Asking from the terminal by the line's number: `tests/api/v1-money.pg.ts` and `tests/packages/ruken-parity.test.ts`. A computer that was let in before money opened asks nothing: `tests/api/v1-money-keys.pg.ts`. Shut while the pages are: `tests/features/money/money-routes.test.ts`.

### F3. What someone earned, in the Store room and Numbers

- Each person's own part of each extra, for the days Numbers shows and the same time before them, a lost dispute and one turned round, two extras that add up to what the statement gives, a game that never sold anything or was off for a while, someone with no share, and both rooms while nobody can be paid or when it can't be read: `tests/features/money/earned.pg.ts`.
- What a row says, also of an extra whose money isn't counted yet: `tests/features/studio/extras.test.ts` and `tests/stories/studio-store.pw.ts`. The card in Numbers at the four layouts: `tests/stories/studio-numbers.pw.ts` and the catalogue.

### K2. Money in the terminal and the API

- No journey changes. Whoever's key it is reads their own money, a statement and who shares, with `npx @ruken/cli money`, its AI tools and the API, and never anyone else's: `tests/api/v1-money.pg.ts`. The commands and the tools ask the same, and none of them, nor a route, changes who gets money or where it goes: `tests/packages/ruken-parity.test.ts`.
- What it says in each state, from the same words as the pages, why someone's share waits, and that it is shut while the pages are: `tests/features/studio/money-told.test.ts` and `tests/features/money/money-routes.test.ts`.
- A computer that was let in before money opened reads none of it, and the page that lets one in says that it can: `tests/features/money/adapters.test.ts`, `tests/features/accounts/computer-keys.pg.ts` and `tests/stories/looks.pw.ts`.
- `page set address` says that the Bring a fan link changes with it: `tests/api/v1-cli.pg.ts`.

### K1. Money in the Studio inbox

- Asking about a line, above, ends in the Studio inbox: the home counts the answer, and its row opens the statement.
- A final statement, pay that was sent, a bank that said no, a changed way, a wallet or a tax form to look at, held money and what came of it, an ask for shares, new shares and an answer. Each once and only to whose it is, none to someone with no share, no reason to anyone else, gone once it isn't true, 90 days of news, the filters, and nothing in production. What stops a pay is told also with nothing owed and while another is on its way. The home counts the same without opening a statement, and neither asks the database more for ten statements than for one. When one kind can't be read the others still show: `tests/features/money/news.pg.ts`.
- What each row says and where it leads: `tests/features/studio/money-notices.test.ts`. How they stand beside the rest, and when they don't load: the stories of `Studio/Adding a game`, checked by `tests/stories/studio-inbox.pw.ts` and the catalogue.
- A saved bank or wallet says that the Studio inbox has it too, only when it does: `tests/features/money/ways.pg.ts` and `tests/stories/studio-money-pay.pw.ts`.

### G. Bring a fan

- Shut in production until the owner's date: no maker has a link, a join keeps nothing of who brought anyone, and Privacy, For makers and the split page say nothing of it. The gate is `FANS_SINCE` in `src/features/money/fans.ts`, checked by `tests/features/money/fans-open.test.ts`, with the Privacy line and the owner's line for makers letter for letter.
- `tests/journeys/money/fans.pw.ts` › `a fan joins from a maker's link and the maker sees one more`
- `tests/journeys/money/fans.pw.ts` › `someone who was a member already doesn't count`
- `tests/journeys/money/choices.pw.ts` › `a maker copies the link that brings them fans, and finds every other way to share it`
- Whose link is whose, who counts and who doesn't, the maker's own link, a maker who left, is banned or is suspended, one under 18, V1's members, an address nobody has, two joins at once, and the whole of what a maker is told: `tests/features/money/fans.pg.ts`. What they brought is what their statements say, to the cent, through a refund and a lost dispute that is turned round: `tests/features/money/final.pg.ts`.
- What a new address does to a maker's link, said where they change it, on their page and in Settings: `tests/features/money/fans-open.test.ts`, `tests/features/money/fans.pg.ts` and the stories `address, with a fan link` and `sname, with a fan link`.
- No address goes to PostHog, a maker's link neither: `tests/features/shell/analytics.test.ts`.
- The page and the card that Money places, at the four layouts with a long name, what each state says, and the link on the clipboard: the stories of `Studio/Bring a fan`, checked by `tests/stories/studio-fans.pw.ts` and the catalogue. Money has the card under the maker's own studio, and only while makers have links: `tests/stories/studio-money.pw.ts` and `tests/features/money/money-page.pg.ts`.
- The join page from a maker's link: the stories of `Membership/Join`, checked by the same test.

## Creators (slice 10a)

The gates are shut in production. The journeys use preview games, channels and money.

### Playing now

- `tests/journeys/creators/pulse.pw.ts` › `a maker turns Playing now on and the feed shows how many`
- `tests/journeys/creators/pulse.pw.ts` › `with fewer than 10 the feed shows nothing and the maker reads Fewer than 10`
- Shut in production until the owner's day, `PULSE_SINCE` in `src/features/play/playing-now.ts`: no card in the Studio, nothing counted, and nothing more in the feed. Checked by `tests/features/play/playing-now.test.ts`.
- Who counts, one answer for each five-minute mark, and what the count costs: `tests/features/play/playing-now.pg.ts`. Which clips have a number: `tests/features/feed/service.test.ts` and `tests/features/feed/repository.pg.ts`.
- The mark beside a long name, in thousands and with the playtest mark, and the maker's switch in each state, at the four layouts: the stories `Playing now` and `live playing now`, checked by `tests/stories/playing-now.pw.ts` and the catalogue.

### Creator studio

- `tests/journeys/creator-streams.pw.ts` › `the local form needs no app script, and only a linked player's beat follows through to on-air`
- `tests/journeys/creators/post.pw.ts` › `keys only: pick a game, write during upload and see the checked clip`
- `tests/journeys/creators/post.pw.ts` › `Go on resumes an uploaded draft without another upload`
- `tests/journeys/creators/post.pw.ts` › `pad only: replace a sent-back clip on the same post and keep its words`
- `tests/journeys/creators/post.pw.ts` › `a break is visible before a game or a file can be picked`
- `tests/journeys/creators/post.pw.ts` › `reject size and length before upload, stop, then retry after losing the connection`
- `tests/journeys/creators/own-clip.pw.ts` › `a creator shares a clip and deletes it, and its link opens nothing any more`
- `tests/journeys/creators/own-clip.pw.ts` › `a creator asks for another look at a clip that was sent back and at one that was taken down`
- `tests/journeys/creators/channel.pw.ts` › `a creator links their Twitch, keeps it, and unlinks it`
- The Studio tile, private clip totals, Delete and Unlink after the gates close are covered by `tests/features/creators/own.pg.ts`.
- Each clip state, empty lists, long names, keyboard and gamepad are covered by `tests/stories/creator-studio.pw.ts`.
- Picking a game, posting, replacing a file, limits and two uploads at once are in `tests/features/creators/pick.pg.ts`, `posts.pg.ts` and `files.pg.ts`. The upload and file addresses have fast checks in `upload.test.ts` and `files.test.ts`.
- Linking a channel and going live while playing are in `tests/features/creators/channels.pg.ts`, `on-air.pg.ts` and `fake-streams.test.ts`. See `tests/stories/creator-streams.pw.ts`.

### In the feed, on the game and on a person's page

- `tests/journeys/creators/feed.pw.ts` › `Watch here asks first and covers nothing`
- `tests/journeys/creators/feed.pw.ts` › `a stream that ends says so, and a failed check can be retried`
- `tests/journeys/creators/feed.pw.ts` › `Kick opens only its local channel, never a player`
- `tests/journeys/creators/feed.pw.ts` › `no creator script or question before moving, then one fan clip after five games`
- `tests/journeys/creators/feed.pw.ts` › `Back restores the stream card without its old title or audience`
- `tests/journeys/creators/feed.pw.ts` › `Enter follows the creator link and Back restores the fan clip`
- `tests/journeys/creators/feed.pw.ts` › `a late answer leaves the current game and the next one in place`
- `tests/journeys/creators/feed.pw.ts` › `a failed posts module leaves the next game playable`
- `tests/journeys/creators/game-fans.pw.ts` › `the maker keeps fan clips, hides them and brings them back from the game page`
- `tests/journeys/creators/pages.pw.ts` › `a game shows who is live and its clips`
- `tests/journeys/creators/pages.pw.ts` › `a creator's page has clips and streams`
- `tests/journeys/creators/pages.pw.ts` › `a stranger sees no more of someone under 18`
- Shut in production with the gates `uploads` and `streams`: a page says nothing of posts, and `GET /api/feed/posts` answers `404`.
- Which post goes after which clip, over 1,000 seeds: `tests/features/creators/feed-posts.test.ts`.
- The ranker's page and cursor stay as they are, a first page brings no post itself, and Followed: `tests/features/feed/posts.test.ts`.
- Who sees a post, what its card says, what a list of one's own can ask, and what the reading costs: `tests/features/creators/cards.pg.ts`.
- `/c/<post>` opens the feed with that post first, is one missing page for every post somebody can't see, and names no creator in a link's preview: `tests/features/creators/post-page.pg.ts`. No answer under it is for search engines: `tests/features/shell/host.test.ts`.
- The gated game tile, its newest twelve signed posters and the maker's switch for both clips and streams are covered by `tests/features/creators/game-fans.pg.ts` and `tests/stories/game-fans.pw.ts`.
- Who can see a post and who can mark it are in `tests/features/creators/can-see.test.ts` and `marks.pg.ts`. The profile has `tests/features/profiles/fan-clips.pg.ts` and `tests/stories/profile-clips.pw.ts`.
- See `tests/stories/creator-feed.pw.ts` and `tests/stories/stream-viewer.pw.ts` for the card and player. The feed journeys refuse outside requests. The phone budget is under [The feed](#the-feed-slice-2) in `tests/journeys/site/feed-budget.pw.ts`.

### Checks, reports and the inbox

- `tests/journeys/staff/fan-clips.pw.ts` › `a clip that may harm a child goes to the owner alone and comes back when it isn't harm`
- `tests/journeys/creators/report.pw.ts` › `a member reports a fan clip and staff takes it down`
- A reported fan clip stays blurred and silent until opened in `tests/stories/reports.pw.ts`.
- The look and the lock each have a Postgres check in `tests/features/looks/fan-clips.pg.ts` and `tests/features/childsafety/fan-clips.pg.ts`. Reports, appeals and Delete with an open child report are in `tests/features/creators/reports.pg.ts`. Leaving and the sweep are in `tests/features/creators/leaving.pg.ts`.
- Which notices go out and where they lead are in `tests/features/creators/notices.pg.ts`, `tests/features/inbox/creators.pg.ts` and `tests/stories/inbox-creators.pw.ts`.

### Who brought a player

- `tests/journeys/creators/brought.pw.ts` › `someone signed out opens a game from a clip, signs in, joins and plays, and the clip counts`
- `tests/journeys/creators/brought.pw.ts` › `Play in the feed, signed out, keeps the clip through sign-in`
- `tests/journeys/creators/brought.pw.ts` › `an adult opens an 18+ game from a clip, passes the age check, joins and plays, and the clip counts`
- Shut in production until the owner's day, `BRINGS_SINCE` in `src/features/creators/gates.ts`: which post somebody came from isn't read. Checked by `tests/features/creators/brought.pg.ts`.
- Who counts as new, two posts at once, and that the game opens before it is kept and when it can't be: `tests/features/creators/brought.pg.ts`.
- The return to Play shares the [age check journey](#slice-3-game-pages-and-age-check) in `tests/journeys/age-check.pw.ts`.

### The pool and what a creator earned

- `tests/journeys/money/creator-earned.pw.ts` › `read and ask about posting by keys`
- `tests/journeys/money/creator-earned.pw.ts` › `read and ask about posting by pad`
- `tests/journeys/money/creator-pool.pw.ts` › `everyone agrees and it starts next month`
- `tests/journeys/money/creator-pool.pw.ts` › `one no changes nothing, and nobody is asked again for 7 days`
- `tests/journeys/money/choices.pw.ts` › `a maker who shares with nobody turns the creator pool on by themselves, and off again`
- `tests/journeys/money/choices.pw.ts` › `a creator saves a month of what they earned as a file`
- `tests/features/money/leaving.pg.ts` checks when a creator sees their pay while deleting an account.
- In `tests/features/money/`, `creators.test.ts`, `creator-pool.test.ts` and `made-up-creators.test.ts` check the split, consent and 10,000 made-up months. The pool, final month, statements and payday have `creator-pool.pg.ts`, `pool-pages.pg.ts`, `creator-final.pg.ts`, `creator-earned.pg.ts` and `creator-lines.pg.ts`.
- `tests/features/money/creator-lines.pg.ts` checks holds, refunds and reversals in different orders against an independent calculation. `tests/features/money/creator-budget.pg.ts` times the split across 1,000 studios.
- The stories are in `tests/stories/creator-pool.pw.ts`, `tests/stories/earned.pw.ts` and `tests/stories/creator-payday.pw.ts`.

### What stays shut

- `tests/features/creators/gates.test.ts` checks the dates and both production hosts. `tests/architecture.test.ts` checks imports, table access, route coverage and unfinished stubs. Key access has `tests/api/v1-creators.test.ts`, `tests/api/v1-creators.pg.ts` and `tests/api/v1-cli.pg.ts`.
- The four migration and rollback rehearsals are in `tests/scripts/slice10a-*.pg.ts`. Section 13 of the Slice 10 design, in the private repository, lists the full checks still to verify, including the encoder, late scripts, accessibility and both browsers.

## Public pages

- The frame round every public page: `src/features/pages/frame/`, drawn by `src/routes/(public)/+layout.svelte`. Its stories: `tests/stories/public.pw.ts`.
- How we choose, For makers and How makers are paid: `src/features/pages/makerpages/`, with their words in `src/lib/words/makerpages/`. Every public page to read shares `PageTop`, `Idea`, `Steps`, `Ticks`, `PlayNote`, `Questions`, `Ways` and `Close` in `src/features/pages/`.
- `tests/journeys/maker-pages.pw.ts` › `a stranger reads how a game gets in, and why one is sent back`
- `tests/journeys/maker-pages.pw.ts` › `a maker goes from For makers to the guide`
- `tests/journeys/maker-pages.pw.ts` › `a maker reads how pay works, and opens the maker agreement`
- `tests/journeys/maker-pages.pw.ts` › `keys reach everything on each maker page, and none hides under a bar`
- `tests/journeys/maker-pages.pw.ts` › `a gamepad's first press lands on the blue button, and Choose opens it`
- `tests/journeys/maker-pages.pw.ts` › `the blue button of each maker page is on the first screen at every size`
- `tests/journeys/maker-pages.pw.ts` › `a member reads each maker page and goes back to the feed`
- `tests/journeys/maker-pages.pw.ts` › `every link on each maker page goes somewhere`
- `tests/journeys/maker-pages.pw.ts` › `each maker page still fits a phone with words at twice their size`
- The notes makers get come from the list staff choose from, and nothing untrue today is said: `tests/features/pages/makerpages.test.ts`.
- The pay examples add up, and none rests on a payment fee: `tests/features/pages/money.test.ts`.
- How we choose and For makers also stand ready for the day the AI looks first: `tests/stories/maker-pages.pw.ts`.
- Open the guide for the tool a game is made with: `tests/journeys/maker-pages.pw.ts` › `each tool a game can be made with leads to how to send one in`
- About and the Press kit: `src/features/pages/company/`, with their words in `src/lib/words/company/`.
- The changelog: `src/features/pages/changelog/`. A change needs its line in `changes.ts` (the day it went live, and whether it is new, changed or fixed) and its words in `src/lib/words/changelog/`, in every language. It names only what ruken.io shows: `tests/features/pages/changelog.test.ts`.
- `tests/journeys/company.pw.ts` › `a stranger reads what Ruken is on About's own page, and goes to see the games`
- `tests/journeys/company.pw.ts` › `a reader sees what changed on Ruken, day by day, and follows a link under a change`
- `tests/journeys/company.pw.ts` › `a link to the old News page, or to a post on it, opens the changelog where that is told`
- `tests/journeys/company.pw.ts` › `a reporter copies the paragraph about Ruken and downloads each logo`
- `tests/journeys/company.pw.ts` › `a reporter downloads every picture of Ruken, and sees the day they were taken`
- `tests/journeys/company.pw.ts` › `the Press kit's colours are the ones Ruken is drawn in`
- `tests/journeys/company.pw.ts` › `keys reach everything on About, the changelog and the Press kit, and nothing hides under a bar`
- `tests/journeys/company.pw.ts` › `a gamepad's first press lands on each blue button, and Choose copies the Press kit's paragraph`
- `tests/journeys/company.pw.ts` › `the blue button of About, the changelog and the Press kit is on the first screen at every size`
- `tests/journeys/company.pw.ts` › `a member reads About, the changelog and the Press kit, and goes back to the feed`
- `tests/journeys/company.pw.ts` › `every link on About, the changelog and the Press kit goes somewhere`
- `tests/journeys/company.pw.ts` › `About, the changelog and the Press kit still fit a phone with words at twice their size`
- Their sentences, the colours read from `tokens.css`, and both sizes of every picture: `tests/features/pages/company.test.ts`.
- The Press kit's pictures are of ruken.io itself. `node scripts/press-screens.ts` takes all eight again, as a visitor sees them, and writes the day they were taken.
- Both ways of saying who looks at a game, the Press kit while Ruken is invite only, and a copy the browser refuses: `tests/stories/company.pw.ts`.
- `tests/journeys/public-pages.pw.ts` › `Help and the legal pages open in the public frame for a visitor`
- `tests/journeys/public-pages.pw.ts` › `Help and the legal pages open in the public frame for a member, with the way back to the feed`
- `tests/journeys/public-pages.pw.ts` › `the legal pages say every word they said before they moved`
- `tests/journeys/public-pages.pw.ts` › `a wrong address of a machine, the staff or a file says no more than it did`
- `tests/journeys/public-pages.pw.ts` › `the menu goes from one public page to the next, and closes on the way`
- `tests/journeys/public-pages.pw.ts` › `every page to read opens with the database down`
- `tests/journeys/public-pages.pw.ts` › `a page to read has its words and its links`, with no script running
- Say that the app needs JavaScript: `tests/journeys/public-pages.pw.ts` › `the app says that it needs JavaScript`
- Go from place to place quickly in another language: `tests/journeys/words-on-the-way.pw.ts` › `a second place pressed before the first opens is in the person's language too`
- See Help's name in your language in the tab: `tests/journeys/words-on-the-way.pw.ts` › `Help opened from another page is named in the person's language`
- Who looks at a game first, in step 4 of the maker guide: `tests/features/pages/moved.test.ts`
- Home, ruken.io's front page: `src/features/pages/home/`, on `src/routes/(public)/+page.svelte`. The page before it, `src/features/pages/landing/`, is in the catalogue only and goes in Unit 8.
- `tests/journeys/home.pw.ts` › `a stranger reads what Ruken is, sees the game picked for today and presses Play`
- `tests/journeys/home.pw.ts` › `the picked game's clip comes from the site's own files and plays without its sound`
- `tests/journeys/home.pw.ts` › `Ruken's own apps never show Home: opening it and pressing Ruken's name both lead to the feed`
- `tests/journeys/home.pw.ts` › `a signed-in person opening ruken.io lands on the feed`
- `tests/journeys/home.pw.ts` › `a signed-in person presses Ruken in the feed's menu, sees Home, and plays from there without being asked to sign in`
- `tests/journeys/home.pw.ts` › `Home stands with no game when the database is down or never answers`
- `tests/journeys/home.pw.ts` › `Home's blue button is on the first screen at every size, with a game and with none`
- `tests/journeys/home.pw.ts` › `Play is on the first screen, and nothing runs off the side, in every language`
- `tests/journeys/home.pw.ts` › `keys reach everything on Home, and nothing hides under a bar`
- `tests/journeys/home.pw.ts` › `a gamepad's first press on Home lands on Play, and Choose asks to sign in`
- `tests/journeys/home.pw.ts` › `a stranger goes from Home to How we choose, and a maker to For makers`
- `tests/journeys/home.pw.ts` › `every link on Home, in its menu and in its foot goes somewhere`
- `tests/journeys/home.pw.ts` › `Home still fits a phone with words at twice their size`
- `tests/journeys/home.pw.ts` › `a new visitor is tracked by nothing until they choose`
- `tests/journeys/home.pw.ts` › `Home is there to read and press before its script comes`. No page on the site waits behind the opening screen: the others show what the server drew under a thin line until they can be pressed. Ruken's own apps keep the whole screen.
- Go to Ruken's own pages on other sites from the foot of every public page, and to its newsletter from the changelog. One line in `src/features/pages/socials.ts` adds a site: `tests/features/pages/frame.test.ts`, `tests/features/pages/company.test.ts`, `tests/journeys/home.pw.ts`, `tests/journeys/company.pw.ts`
- `tests/stories/private-beta.pw.ts` › `Home's main button joins the wait list, or opens the feed for someone who is on it, and Play is no dead end`
- What a shared link to a game or a person shows, and each tab's name: `tests/journeys/shared-links.pw.ts`
- Fresh never ends. With no page left to ask for it shows its clips again, without asking the server, even with one game: `tests/journeys/feed-endless.pw.ts` › `a feed with one game goes on without end, by key, gamepad and finger, and asks the server for nothing` and `tests/journeys/feed-endless.pw.ts` › `a game hidden while the feed goes round leaves every round, and pulling down starts the feed over`, and `tests/features/feed/list-share.test.ts` › `a feed that has no more goes round its own clips again, each place with its own name`
- `tests/journeys/site/landing-budget.pw.ts` › `Home on a phone stays under 105 KiB of script and 400 KB in all, and shows its headline and poster within 2.5 seconds on 4G`
- `tests/journeys/site/landing-budget.pw.ts` › `Home on a computer stays under 600 KB with the maker's pictures, and nothing moves as it loads`
- The game Home shows in the journeys: `tests/support/home-game.ts`.
- Which game Home picks on which day, and what it does when that game is gone, slow or can't be read: `tests/features/pages/picks.test.ts`.
- What a visitor may be shown by name, with a paused maker's games left out, and what a game plays with: `tests/features/feed/shown.pg.ts` and `tests/features/feed/service.test.ts`.
- Ruken's own eight games: `tests/features/games/ruken-games.test.ts`.
- What the server draws, and that each of the eight games has its two drawings and its line: `tests/features/pages/home.test.ts`.
- Play on the first screen, the card that asks a visitor to sign in, the clip, keys and a gamepad: `tests/stories/home.pw.ts`.

### Get the apps

What it gives out and how: [app-downloads.md](app-downloads.md). The page is `src/features/pages/apps/`, on `src/routes/(public)/apps`.

- `tests/journeys/apps.pw.ts` › `a stranger goes from Home to Get the apps, and picks another device`
- `tests/journeys/apps.pw.ts` › `only a listed file has an address, and it comes as a file to keep`
- `tests/journeys/apps.pw.ts` › `Get the apps fits every size, and a phone with words at twice their size`
- Every device's button and steps, an iPad, Ruken's own apps and a device with no file yet: `tests/stories/apps.pw.ts`.
- Which device a browser is on, and that each listed file says its version, size and SHA-256: `tests/features/pages/apps.test.ts`.

## Playing from the terminal

- No journey changes, as no page does. Someone finds games, likes, saves, reposts, follows, reviews, talks, asks a maker, shares with friends, reads their inbox and library, and changes their settings with `npx @ruken/cli`. Each runs the site's own address as that person, so its rules and limits are the site's: `tests/api/v1-player.pg.ts`.
- Only a key that does everything may, and only from a computer let in since `/me/link` says that it can. A key with a role, a visitor and an older computer get a plain no at every address, and a job at Ruken gives a key nothing: the same file.
- No AI helper has these as tools: `packages/ruken/parity/player.json` and `tests/packages/ruken-parity.test.ts`.
- What others wrote is printed without anything that could touch the terminal, and never passes for a row: the same file.
- Left to the site on purpose: signing in, passwords, email and phone, the age check, a parent's answers, paying, keeping a membership that was canceled, leaving Ruken, and watching or playing.

## Staff work from the terminal

- No journey changes, as no page does. Somebody on staff lists what waits, reads a game and lets it in or sends it back, reads a report and leaves the thing up or takes it down, and answers a help chat, with `npx @ruken/cli staff`: `tests/api/v1-staff.pg.ts`.
- Each command brings six numbers from their code app, which work once. The computer's key alone opens nothing, a wrong code counts and locks as at the staff door, and the staff session is over with the command: the same file.
- A key with a role, a member, somebody paused and a computer let in before `/me/link` said so are refused. Somebody who isn't on staff hears the same as for anything that isn't there, code or not: the same file.
- Every decision carries a mark of the case as it was read. One that changed since isn't decided: the same file.
- What a decision does, who may make it and what the record keeps are the staff pages' own: the same functions run (`src/features/staff/rooms/terminal.ts`). The record says that somebody typed a staff command on their computer.
- No AI helper has these as tools: `packages/ruken/parity/staff.json`.
- Left to ruken.io/staff on purpose: money, anything that could harm a child, strikes and suspensions, appeals, who is on staff, switches, a help chat about money, the law, or somebody in danger or under 13, and what has to be seen or tried (extras, achievements, versions, clips and streams).
- Help chats are shut on ruken.io while `HELP_CHAT_SINCE` is null, so `staff chat` finds none there until then.

## Texts we send (slice 11a)

Built and shut: `NOTICE_TEXTS_SINCE` in `src/features/texts/gate.ts` is null, so ruken.io doesn't offer the card and texts no notice. Previews have it, and their texts go nowhere. A STOP is heard, shut or open, from the day `TWILIO_AUTH_TOKEN` is set.

- `tests/journeys/texts.pw.ts` › `Settings turns a text on and off, and a texted STOP turns them all off until START`
- `tests/journeys/texts.pw.ts` › `a text choice that doesn't save goes back, says so, and saves on the next press`
- `tests/journeys/texts.pw.ts` › `keys alone can turn on a text`
- `tests/journeys/texts.pw.ts` › `a gamepad alone can turn on a text`
- `tests/journeys/texts.pw.ts` › `a child isn't offered texts, and can't turn one on`
- `tests/journeys/texts.pw.ts` › `someone with only an email is offered no texts, and an old link leads back to Settings`
- `tests/journeys/texts.pw.ts` › `someone who asked for it is texted once when they get into a playtest, and not at night or after a no`
- Which notices are texted, to whom and when, each at most once, and what Twilio must sign: `tests/features/texts/texts.pg.ts` and `tests/features/texts/texts.test.ts`.
- The two tables go in and come out again: `tests/scripts/slice11-notice-texts.pg.ts`.
- Each state of the card at the four layouts: the `snote` stories of `Accounts/Settings`, checked by the catalogue.
- Every email has Ruken's look and the same words in plain text, in each language: `tests/lib/server/mail-look.test.ts`.
- When emails or texts as a whole stop going out, Sentry says so, with a code and no address or number: `tests/lib/server/mail.test.ts` and `tests/lib/server/text.test.ts`.
- `Answers from Ruken` texts when a person at Ruken answers a help chat (slice 11b), at once.
- Not here yet: the public page about our texts and Twilio's own STOP, START and HELP words. They come with the carrier registration.

## Ask Ruken, the help chat (slice 11b)

Built and shut: `HELP_CHAT_SINCE` in `src/features/helpchat/gate.ts` is null, so ruken.io has no Ask Ruken, no chat page and no Help room for staff. That file lists what has to be ready first. Previews have it, and their helper is made up and calls nobody.

- `tests/journeys/ask-ruken.pw.ts` › `Help leads to Ask Ruken, the helper answers from a page, and That fixed it ends the chat`
- `tests/journeys/ask-ruken.pw.ts` › `a person at Ruken takes a chat over, answers it in the Help room, and the inbox says so`
- `tests/journeys/ask-ruken.pw.ts` › `words that don't send are kept, and sent once on the next press`
- `tests/journeys/ask-ruken.pw.ts` › `words written in another tab while the helper answers get an answer too`
- `tests/journeys/ask-ruken.pw.ts` › `a helper that is down hands the chat to a person`
- `tests/journeys/ask-ruken.pw.ts` › `a reported answer goes to a person`
- `tests/journeys/ask-ruken.pw.ts` › `keys alone can ask Ruken and reach a person`
- `tests/journeys/ask-ruken.pw.ts` › `a gamepad alone can ask Ruken and reach a person`
- `tests/journeys/ask-ruken.pw.ts` › `a visitor is sent to sign in and back to Ask Ruken`
- `tests/journeys/ask-ruken.pw.ts` › `words about danger go straight to a person, with the help lines beside them`
- `tests/journeys/ask-ruken.pw.ts` › `an answer that never comes says so, and Try again brings it`
- `tests/journeys/ask-ruken.pw.ts` › `a chat that was fixed opens again for a person, takes more words, and is nobody else's to read`
- `tests/journeys/ask-ruken.pw.ts` › `a report on an answer that doesn't send keeps its reason, and is sent on the next press`
- `tests/journeys/ask-ruken.pw.ts` › `a chat that didn't load says so, and Try again brings it back`
- What always goes to a person, what the helper may say, and what is never sent to it: `tests/features/helpchat/rules.test.ts` and `tests/features/helpchat/helpchat.pg.ts`.
- Who each address lets in, and the job that clears chats after 90 days: `tests/features/helpchat/routes.pg.ts`.
- What is sent to Claude, what a call costs, and every way it can fail: `tests/lib/server/claude.test.ts`.
- The Help room, who has which chat, and each press on one: `tests/features/staff/chats-room.pg.ts`.
- The three tables go in and come out again: `tests/scripts/slice11-help-chat.pg.ts`.
- Staff take a help chat, hand it on, close it and open it again: `tests/journeys/staff/help-chats.pw.ts` › `a chat is taken, handed to Money, closed and opened again, and the person who asked can tell`
- Each state of the chat, the Help room and the Ask Ruken card at the four layouts: the stories `HelpChat`, `Staff` (Chats and Chat) and `Pages/Help`, checked by the catalogue.
- Not here yet: handing a question for a studio on to Ruken with what was said, and an editor for saved answers.

## Writing to Ruken without an account

`/contact` is for anyone, signed in or not. A private picture and copied work ask for what US law lists; a picture has to be down 48 hours after its message.

- A private picture, from the foot of the front page to the staff's answer: `tests/journeys/contact.pw.ts` › `someone without an account reports a private picture, and staff answer it`
- Copied work: `tests/journeys/contact.pw.ts` › `copied work leads to its notice, which says what it needs by keys alone`
- The other ways to write, `/accessibility` and `/.well-known/security.txt`: `tests/journeys/contact.pw.ts` › `every way to write fits, and so does the page about using Ruken with a disability`
- The promise to people who look for security problems is the same on `/contact/security` and in `SECURITY.md`: `tests/features/pages/security-promise.test.ts` › `promises security researchers the same on GitHub as on ruken.io`
- `/licenses` names what other people made that Ruken is built with, and its lists open: `tests/journeys/contact.pw.ts` › `the lists of other people's code open from the Licenses page`. The site's list is made at each build, and stops the build when a license is missing. The apps' two are made by `node scripts/licenses.ts`: `tests/scripts/licenses.test.ts`.
- What each kind needs, how many one place may send, the emails to the writer and the Owner, and when a message is deleted: `tests/features/letters/`

## The computer app (slice 12b)

ruken.io in a window of its own, for Linux, Mac and Windows: `apps/desktop`, whose README says how it's built and tested. Nothing on ruken.io offers it yet.

- The real app on Linux: it opens on the feed, never the front page, and says which app it is, no game can call it, other sites open in the person's own browser, `ruken://` links open in the window that is there, a page that stays because the next one can't come gives way to No connection, Back works from the keys, files go to Downloads, a notice is the computer's own, No connection goes back to the same page, and it keeps the sign-in: `apps/desktop/tests/app.test.ts`, run by CI's `desktop` job.
- Which addresses stay in the window, what a link may open, and what a page may ask of the app: the tests in `apps/desktop/src-tauri/src/`.
- Ruken's page runs under a Mac window's own buttons, with the bar still there to drag and no room kept for it in full screen: `apps/desktop/src-tauri/src/bar.rs`, tried by hand on a Mac before its file is listed. What the website does with that room: `tests/journeys/behind-the-clock.pw.ts`.
- "A new version is ready" can wait, and "This version is too old" can't be closed, both to Get the apps in the person's own browser: `tests/stories/app-version.pw.ts`; which versions, and never over a game: `tests/features/app-version.test.ts`; in the built site: `tests/journeys/apps.pw.ts` › `a computer app that is too old goes no further than the feed, and a browser is never asked`
- A file that came whole but couldn't be moved is still there the next time Ruken opens: the tests in `apps/desktop/src-tauri/src/lib.rs`.
- Not here yet: updates by itself (its key is made in the paid step), and signed Mac and Windows apps.
