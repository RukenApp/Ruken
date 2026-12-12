# Feature map

One line per journey: what a person does, and the test that proves it, written `file` › `test title`
(`tests/features-map.test.ts` fails when a line names a test that does not exist, or a journey test is on no line).

## The frame (slice 1)

- Opening the app shows the frame: `tests/journeys/frame.pw.ts` › `the frame opens ready with the top row, the wordmark, the language button and the menu`
- The frame fits every layout: `tests/journeys/frame.pw.ts` › `nothing spills past the screen and no two controls overlap`
- Keys reach every control, with the ring only for keys: `tests/journeys/frame.pw.ts` › `Tab reaches every control and the ring shows only for keyboard focus`
- The gamepad reaches every control: `tests/journeys/frame.pw.ts` › `the stand-in gamepad reaches every control`
- Leaving while it loads, then coming back: `tests/journeys/frame.pw.ts` › `a page closed while it loads opens ready next time`
- Fonts come from Ruken itself: `tests/journeys/frame.pw.ts` › `fonts come from the app's own address`
- The first load stays small: `tests/journeys/frame.pw.ts` › `the app's own script on first load is under 150 KB compressed`

## No connection (slice 1)

- Losing the network and getting it back: `tests/journeys/connection.pw.ts` › `with the network gone the frame says No connection, and Try again brings it back`

## Health (slice 1)

- The health check, database up: `tests/journeys/site/health.pw.ts` › `/health says ok when the database answers`
- The health check, database down: `tests/journeys/site/health.pw.ts` › `/health says failed with 503 when the database is down`
- The health check, database silent: `tests/journeys/site/health.pw.ts` › `/health says failed with 503 within the budget when the database never answers`
- The app opens with the database down: `tests/journeys/site/health.pw.ts` › `the app still opens while the database is down`
