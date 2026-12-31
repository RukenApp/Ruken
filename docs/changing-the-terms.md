# Changing the Terms, Privacy or the maker agreement

Read this before a pull request that changes what these pages promise. A change that only makes a line match what Ruken already does can go out at once, with a new date at the top.

The Terms promise that when a change matters to people, they get an email **at least 30 days before it starts** and are asked to agree the next time they open Ruken. Ruken has no button that emails everyone yet, so build and test that first. Until everyone has been emailed, the change can't start.

1. The owner reads the exact new lines and says yes. Record the time in `OWNER_READ` (`src/features/pages/legal/signed.ts`). Never write that a lawyer read them unless one did.
2. Email everyone with an account, in their own language: what changes, from which day, and that they can delete their account if they don't agree. This is a message about their account, so it goes to people who turned news off too.
3. Keep the old lines up until that day, at least 30 days later.
4. On that day, change the lines in all eight languages, the date in `src/features/pages/changed.ts`, and:
   - for the Terms, `TERMS_VERSION` in `src/features/accounts/terms.ts`. Everyone is then asked to agree once, on `/agree`.
   - for the maker agreement, `MAKER_AGREEMENT_VERSION` in `src/features/games/agreement.ts`. Makers are then asked before their next game or change. Keep each old version's text.
5. The person who wrote the change isn't the one who checks its translations.
