# The request's database on Postgres: a closed connection still counted

- Test: `tests/lib/server/db.pg.ts` "serves requests side by side, each on its own connection".
- Seen: once, the `postgres` job in the merge queue for PR 86 (run 49024715445, 2026-12-12): `openConnections()` read 1 where 0 was expected, right after the three requests' closes had finished. The same test passed at every push of PR 86 and three times in a row locally.
- Cause: a race condition. A connection's server process leaves `pg_stat_activity` a moment after the client lets go, so a count read at once can still see it. Since cada220 the close runs after the answer (the Worker's waitUntil); the test awaits those closes, but not Postgres catching up.
- Fix: the count is read again until it reaches the expected number or the wait budget ends (`openConnections` in the test). With the close taken out, all four tests still fail. No rerun was used.
- Closed 2026-12-19. The `postgres` job passed on the first attempt on consecutive pushes to `main`, [50568041313](https://github.com/RukenApp/Ruken/actions/runs/50568041313) and [50569001088](https://github.com/RukenApp/Ruken/actions/runs/50569001088). Reopen if the failure returns.
