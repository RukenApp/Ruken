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

## Privacy and Cookies (slice 1)

- Reading the Privacy page: `tests/journeys/legal.pw.ts` › `the Privacy page opens with its short version and names Sentry and PostHog`
- Jumping to a part of a reading page: `tests/journeys/legal.pw.ts` › `a chip on a reading page jumps to its part`
- Saving, reading back, changing and taking back the cookie choices: `tests/journeys/legal.pw.ts` › `the Cookies page saves a choice, reads it back, changes it and takes it back`
- V1's old cookie yes asks again: `tests/journeys/legal.pw.ts` › `V1's old cookie yes shows both switches off`

## Analytics and error reports (slice 1)

- No record, nothing sent or stored: `tests/journeys/site/telemetry.pw.ts` › `with no record, nothing goes to PostHog or Sentry and nothing is stored`
- V1's old yes, nothing sent or stored: `tests/journeys/site/telemetry.pw.ts` › `with V1's old yes, nothing goes to PostHog or Sentry and nothing is stored`
- Both switches off, nothing sent or stored: `tests/journeys/site/telemetry.pw.ts` › `with both switches off, nothing goes to PostHog or Sentry and nothing is stored`
- PostHog after "Shows what people like": `tests/journeys/site/telemetry.pw.ts` › `with Shows what people like on, PostHog starts and Sentry stays off`
- Browser errors after "Finds what breaks": `tests/journeys/site/telemetry.pw.ts` › `with Finds what breaks on, a broken page reaches Sentry with its environment and release`
- Sentry's code lost on the way, the page still works: `tests/journeys/site/telemetry.pw.ts` › `when Sentry's code cannot come in, the page still works and says errors failed to start`
- Worker errors, always: `tests/journeys/site/telemetry.pw.ts` › `an error in a route on the Worker reaches Sentry with its environment and release`
