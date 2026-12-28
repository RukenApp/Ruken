import { expect, it } from "bun:test";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { OWNER_READ } from "../../../src/features/pages/legal/signed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import { EDITORS_SINCE, editorsOpen, STUDIOS_SINCE, studiosOpen } from "../../../src/features/studios/gate.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const production = { auth: { production: true } }, preview = { auth: { production: false } };
const keep = (team: boolean, editors = false) => privacyParts(pickLegalWords("en"), { team, editors }).find(({ id }) => id === "keep")!.bullets!;
/** As the owner approved it on 2026-12-28, the same way. A move keeps this in the staff record, so it may not go without it. */
const MOVED = "If you move a game to a studio, we keep that you had it before and when you moved it.";
/** As the owner approved it on 2026-12-28, the same way. */
const EDITS = "If you change a studio's game, we keep what you changed and when, and the team can see it was you. If an Owner sends a change back, we keep what they wrote until you send it again. When you leave the team, your name comes off what you changed.";
/** As the owner approved it on 2026-12-27. A changed letter needs their new yes. */
const LINE = "If you join a studio's team, we keep that you're on it, what you can do there and when you joined. The team can see your name, photo and what you can do, and so can visitors to the studio's page unless you hide yourself there. An invite is kept until you answer it or it's taken back. When you leave, we delete your place on the team.";

it("is shut in production until the owner's date, and open in a preview", () => {
  const last = new TestClock("2027-01-30T23:59:59Z"), first = new TestClock("2027-01-31T00:00:00Z"), since = "2027-01-31";
  expect([studiosOpen(production, null, first), studiosOpen(production, since, last), studiosOpen(production, since, first), studiosOpen(preview, null, last)]).toEqual([false, false, true, true]);
});

it("has a date only once the live Privacy page moved to it and the owner read it", () => {
  if (STUDIOS_SINCE === null) return;
  expect(new Date(STUDIOS_SINCE).toISOString().slice(0, 10)).toBe(STUDIOS_SINCE);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= STUDIOS_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-27T21:11:14Z").toBe(true);
});

it("says who is on a team on Privacy, letter for letter, wherever someone can start a studio", async () => {
  expect(keep(false)).not.toContain(LINE);
  expect(keep(true).filter(line => !keep(false).includes(line))).toEqual([LINE, MOVED]);
  const says = async (root: object) => (await load({ locals: { root } } as never) as { team: boolean }).team;
  expect([await says(production), await says(preview)]).toEqual([studiosOpen(production), true]);
});

it("lets nobody edit before the day the live Privacy page says what the team sees of it, letter for letter", async () => {
  const before = new TestClock("2027-01-30T23:59:59Z"), first = new TestClock("2027-01-31T00:00:00Z"), since = "2027-01-31";
  expect([editorsOpen(production, null, first), editorsOpen(production, since, before), editorsOpen(production, since, first), editorsOpen(preview, null, before)]).toEqual([false, false, true, true]);
  expect(keep(true, true).filter(line => !keep(true).includes(line))).toEqual([EDITS]);
  const says = async (root: object) => (await load({ locals: { root } } as never) as { editors: boolean }).editors;
  expect([await says(production), await says(preview)]).toEqual([editorsOpen(production), true]);
  if (EDITORS_SINCE === null) return;
  expect(EDITORS_SINCE >= STUDIOS_SINCE!).toBe(true);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= EDITORS_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-28T00:43:04Z").toBe(true);
});
