# Slice 8: end-to-end walk

**Commit walked: 3bde826e (`main`). 5 Important findings (F1 to F5), 8 Minor (F6 to F13), and the nits.** Nothing is fixed yet: the list goes to the coordinator first. The owner's own walk is still to come.

Walked 2026-12-23, 23:00 to 23:35 UTC, on the Mac.

## Where and how

- **Build:** `main` in its own worktree, `pnpm build:app`, `prisma migrate deploy` and `scripts/seed-preview.ts` on a Postgres 16 container used by nobody else, then `wrangler dev` on port 4373. Production was not opened. No outside service was called: the AI, picture, link and refund ports were the practice ones.
- **Who walked:** the session that also built parts of this slice, so this is not the fresh pair of eyes the plan asks for. The owner's walk matters more because of it.
- **Engines:** Chromium, and Playwright's WebKit on macOS. That is Safari's engine, not Safari itself.
- **People:** Checker, Lead and Owner in full. Help, Money, Read only and a Checker in their first week: sign-in, Desk and which rooms open. Of these, Help also gave a refund, and the first-week Checker opened My first week and made a practice call.
- **Input:** taps and clicks, keys alone, and a stand-in gamepad (`tests/support/pad.ts`).
- **Sizes:** phone 360x640, tablet 820x1180, sideways 844x390, computer 1440x900.

| | Checker | Lead | Owner |
|---|---|---|---|
| Sign-in typed by hand | Chromium pointer, WebKit keys | Chromium keys, WebKit gamepad | Chromium gamepad, WebKit pointer |
| Every room opened, read only | Chromium pointer (phone), Chromium gamepad (sideways), WebKit keys (computer) | Chromium keys (computer), WebKit pointer (phone), WebKit gamepad (tablet) | Chromium pointer (sideways), Chromium gamepad (tablet), WebKit pointer (computer) |
| Decisions made | Chromium pointer, WebKit keys | Chromium keys and gamepad, WebKit pointer and gamepad | Chromium gamepad, WebKit pointer, keys and gamepad |

**Decisions made for real, then read back:**

- To check: let in, send back with a reason.
- Reports: a page taken down and one left up, a game left up, a review taken down, a message left up, two at once taken down, "I'll take it".
- Asks to look again: a call changed.
- Held: put back, let show, keep out (a picture and a link), lock.
- Child safety: open a case, show the picture, type the report number, mark it reported.
- Safety and accounts: close for good asked, taken back, and given a second yes; strike; lift; note; see details with a reason; refund alone and with a second yes.
- Set up: sign-ups off, asked back on, second yes.
- Our AI: disagree, ask a question.
- Staff: add, tick, pause, let back in, take off.
- Owner: away. How we do it: save. Record: filter, save as a file. Sign out.

**Opened but not finished:** suspend, "This isn't harm", keep the call, change the AI limit, change who does what, change a job, reset a code app, agree on a looked-over call, let someone work alone.

**Not done:** axe (no copy of it was at hand), real Safari, a real phone, a real gamepad, playing the waiting game through "Play it yourself", and uploading a clip.

**Pictures:** branch `t3/shots-slice8-end`, 49 screens at the four sizes, 195 pictures, with one page that shows them by room in flow order.

## What passed

- Each job got the rooms the spec gives it, and `404` at the others I asked for.
- No page was wider than its screen, and the layout check found nothing at any size.
- With keys, every stop was in view on both tours. With the gamepad, every control was reached in each room whose round finished. None of the three rounds covered Safety, because the walk's own helper lost its way back up from Held; pressing Up by hand gets there, so it isn't a trap, and the Owner gave a second yes in Safety with the gamepad. The Lead's round also broke off inside Reports and Staff, when the page moved on under the check.
- After every decision the focus landed on something. Once, on a phone, it landed on a button outside the view.
- The Desk's counts went down as things were decided.
- A locked child-safety case went to the top of the Owner's Desk and room list, and only the Owner could open it.

## Important

### F1: a reported game shows nothing of the game

- **WHERE:** `/staff/reports/<game>`, `src/features/staff/ReportCase.svelte`
- **SEEN:** the page for Test Bloom has the name, "1 report · Ads" and two buttons. There is no picture, no words from its page and no link to open or play it. A reported page, review and message each show the thing itself.
- **WHY IT MATTERS:** the person decides blind, or leaves to search for the game. "Take it down" is also the big red first button here; everywhere else in Reports "Leave it up" comes first.
- **EXPECTED:** what players see, and a way to open and play it, as in To check. The same button order as the other reports.
- **NOTE:** the screen dates from Slice 4, so this is older than Slice 8.

### F2: "yesterday" can be the wrong day

- **WHERE:** `waited()` in `src/features/staff/views.ts:54`; seen in Asks to look again, Held and the Desk's refund ask
- **SEEN:** "First call: Test Staff Lead, December 21, 2026 · yesterday", read on December 23.
- **CAUSE:** it counts blocks of 24 hours, then lets the browser turn "1 day" into "yesterday". Anything 24 to 48 hours old says yesterday, even when it was the day before.
- **EXPECTED:** count calendar days in the staff time zone, or say "1 day ago".

### F3: the Owner room says nothing waits when something does

- **WHERE:** `/staff/owner`, `ownerRoom` in `src/features/staff/rooms/owner.ts:46`
- **SEEN:** "Only you: Nothing waits for you." while the Desk said "Needs your yes: 1 waiting" for closing Test Mod Held's account. The Lead had asked, so only the Owner could answer.
- **CAUSE:** the room counts asks to raise the AI limit and Leads who lost their phone, and no other ask.
- **EXPECTED:** list every ask that only the Owner can answer now, or don't say that nothing waits.

### F4: every staff room has the same page title

- **WHERE:** all staff pages but sign-in; the title comes from `src/routes/+layout.svelte:26`
- **SEEN:** tabs and history all say "Ruken - The Everyday Console", and a screen reader hears that sentence each time a room opens.
- **REQUIREMENT:** WCAG 2.4.2, Page Titled. Members' pages have their own titles.
- **EXPECTED:** the room first, as in "Reports - Ruken staff". Don't put a person's name in it: titles stay in the browser's history.

### F5: Back doesn't go back to where you came from

- **WHERE:** each page's fixed `back` address in `StaffPage`; `docs/superpowers/map/staff.md:48` says "Back returns to the page you came from"
- **SEEN:** Safety, an account, Back: Look up. Safety, Asks to look again, Back: Reports. On a tablet, Owner, Our AI, Back: Desk.
- **EXPECTED:** the page you came from, and the fixed address only when there is none.

## Minor

- **F6: "Let it in" happens on one press, and the page then doesn't say what was decided.** There is no "Sure?" and no way to take it back before Friday, even with "Scan flagged" on the page. Opened again, it says "There's already a decision on Test Sky Catch", not whether it was let in or sent back. Leaving a reported game up does ask first. Older than Slice 8.
- **F7: "Calls to look over: 2 waiting" opens the whole Staff list,** and nothing there says whose calls wait. You open each person to find out.
- **F8: "What happened" on an account misses what you just did.** After a note, a strike or a refund the rest of the page is right, but the line only comes when the page is opened again. A Checker who had just asked to close an account read "You haven't done anything here."
- **F9: a Lead sees "Asks to look again: 1 waiting" on Reports and Safety for one they can't answer,** because they made the first call. The Desk leaves it out. The code does this on purpose; it still reads as work to do.
- **F10: Asks to look again has no main heading,** and its name is cut on a phone ("Asks to look ag…"). Its link "The page as a visitor sees it" opens "What's on the page: Ruken took this page down".
- **F11: two time zones.** Reports and a child-safety case use UTC; the Desk, Set up and the Record use Central. One case said "5:15 PM CST" in the list and "11:15:54 PM UTC" inside. UTC may be right for the tip line; then the page should show both.
- **F12: adding someone to staff says nothing about their strikes.** Someone given a second strike minutes earlier showed only "Member since December 2026 · not on staff", and got a Checker's powers. Whether that should warn or stop is the owner's to say.
- **F13: on a phone, a report marked "Look again" squeezes its title into a narrow column** four or five lines tall.

## Nits

- "1 files, 1 MB" on a game's files.
- "It talks to a website you didn't list" is written to the maker, but staff read it.
- "Our AI" and "Ruken AI" are two names for one thing, often on one screen.
- "Friday 25 December" in To check; every other date is "December 25, 2026".
- "Left up. We told the maker who reported it." can be read as naming the reporter. "We told the maker, who reported it" can't.
- "Look again" on a report and "Asks to look again" are different things with one name.
- "Needs your yes" and "Needs a second yes" are the same thing on one Desk.
- The Record says "asked for a second yes: Test Case Held" without saying what was asked.
- A send-back's typed reason isn't in its Record line, only "Something else (One line)".
- Saving How we do it with nothing changed still says it was changed today, by you.
- "Give a strike" and "Ask for a second yes" look ready before a reason is picked; other cards grey the button.
- "To take a game down, open it and say why." shows when only pages are picked.
- "Keep practising" is British spelling; the rest is American.

## Only in the preview

These come from the seed or the practice services, so members and staff won't meet them: the seeded held pictures never load; Test Mod Held, Test Mod Gone and most of the seeded staff can't be opened; Ask can't answer its own example, "How many reports last week?"; the Owner room says "Not used yet" where Set up says "Practice answers".
