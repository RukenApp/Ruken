import { expect, it } from "bun:test";
import { PRIVACY_CHANGED } from "../../../src/features/pages/changed.ts";
import { OWNER_READ } from "../../../src/features/pages/legal/signed.ts";
import { privacyParts } from "../../../src/features/pages/long-read.ts";
import {
  EDITORS_SINCE,
  editorsOpen,
  HISTORY_SINCE,
  historyOpen,
  STUDIOS_SINCE,
  studiosOpen,
  USING_SINCE,
  usingOpen,
} from "../../../src/features/studios/gate.ts";
import { pickLegalWords } from "../../../src/lib/words/legal/index.ts";
import { load } from "../../../src/routes/(public)/privacy/+page.server.ts";
import { TestClock } from "../../support/test-clock.ts";

const translator = { name: "off" },
  production = { auth: { production: true }, translator },
  preview = { auth: { production: false }, translator };
const keep = (team: boolean, editors = false, history = false, asStudio = false) =>
  privacyParts(pickLegalWords("en"), { team, editors, history, asStudio }).find(({ id }) => id === "keep")!.bullets!;
/** As the owner approved it on 2026-12-28, the same way. A move keeps this in the staff record, so it may not go without it. */
const MOVED = "If you move a game to a studio, we keep that you had it before and when you moved it.";
/** As the owner approved it on 2026-12-28, the same way. */
const EDITS =
  "If you change a studio's game, we keep what you changed and when, and the team can see it was you. If an Owner sends a change back, we keep what they wrote until you send it again. When you leave the team, your name comes off what you changed.";
/** As the owner approved them later that day. */
const HISTORY = [
  "When you or your team change a game, we keep what changed, when, and who did it. If it was done with a key made for a helper or a script, we keep the key's name too. If we sent new files from GitHub for them, we keep that. For words, answers, prices, colors and where the files came from, we also keep what was there before. We keep who sent it for a check, when players got it, if we checked it, and if it was undone, when and by whom. Each change stays for up to a year. In a studio, its Owners and the people who can edit can see the changes and who made them. When you leave a team, your name and your keys' names come off the changes there.",
  "If you make a key for an AI helper or a script, we keep its name, a scrambled copy of the key, which games it is for, what it can do, and when it was made and last used. We delete that when you remove the key, change your password, leave that team or delete your account. The key's name stays on the changes it made for up to a year, or until you leave that team. If you ask us to send new versions from GitHub, we keep who turned that on and when, the newest version we saw, and when we looked. We delete that when it's turned off.",
];
/** As the owner approved them on 2026-12-31. */
const USING = [
  "If you use Ruken as a studio, we keep what you follow, like or save, what you undo, and when, for up to a year. Its Owners and the people who can edit can see it was you. When you leave the team, your name comes off it.",
  "We keep which studio you're using on each phone or computer, until you switch back or sign out.",
];
/** As the owner approved it on 2026-12-27. A changed letter needs their new yes. */
const LINE =
  "If you join a studio's team, we keep that you're on it, what you can do there and when you joined. The team can see your name, photo and what you can do, and so can visitors to the studio's page unless you hide yourself there. An invite is kept until you answer it or it's taken back. When you leave, we delete your place on the team.";

it("is shut in production until the owner's date, and open in a preview", () => {
  const last = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    studiosOpen(production, null, first),
    studiosOpen(production, since, last),
    studiosOpen(production, since, first),
    studiosOpen(preview, null, last),
  ]).toEqual([false, false, true, true]);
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
  const says = async (root: object) => ((await load({ locals: { root } } as never)) as { team: boolean }).team;
  expect([await says(production), await says(preview)]).toEqual([studiosOpen(production), true]);
});

it("lets nobody edit before the day the live Privacy page says what the team sees of it, letter for letter", async () => {
  const before = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    editorsOpen(production, null, first),
    editorsOpen(production, since, before),
    editorsOpen(production, since, first),
    editorsOpen(preview, null, before),
  ]).toEqual([false, false, true, true]);
  expect(keep(true, true).filter(line => !keep(true).includes(line))).toEqual([EDITS]);
  const says = async (root: object) => ((await load({ locals: { root } } as never)) as { editors: boolean }).editors;
  expect([await says(production), await says(preview)]).toEqual([editorsOpen(production), true]);
  if (EDITORS_SINCE === null) return;
  expect(EDITORS_SINCE >= STUDIOS_SINCE!).toBe(true);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= EDITORS_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-28T00:43:04Z").toBe(true);
});

it("keeps no history and gives no helper a key before the day the live Privacy page says so", async () => {
  const before = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    historyOpen(production, null, first),
    historyOpen(production, since, before),
    historyOpen(production, since, first),
    historyOpen(preview, null, before),
  ]).toEqual([false, false, true, true]);
  expect(keep(true, true, true).filter(line => !keep(true, true).includes(line))).toEqual(HISTORY);
  const says = async (root: object) => ((await load({ locals: { root } } as never)) as { history: boolean }).history;
  expect([await says(production), await says(preview)]).toEqual([historyOpen(production), true]);
  if (HISTORY_SINCE === null) return;
  expect(HISTORY_SINCE >= EDITORS_SINCE!).toBe(true);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= HISTORY_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-28T21:42:56Z").toBe(true);
});

it("lets nobody use Ruken as a studio before the day the live Privacy page says what is kept of it, letter for letter", async () => {
  const before = new TestClock("2027-01-30T23:59:59Z"),
    first = new TestClock("2027-01-31T00:00:00Z"),
    since = "2027-01-31";
  expect([
    usingOpen(production, null, first),
    usingOpen(production, since, before),
    usingOpen(production, since, first),
    usingOpen(preview, null, before),
  ]).toEqual([false, false, true, true]);
  expect(keep(true, true, true, true).filter(line => !keep(true, true, true).includes(line))).toEqual(USING);
  const says = async (root: object) => ((await load({ locals: { root } } as never)) as { asStudio: boolean }).asStudio;
  expect([await says(production), await says(preview)]).toEqual([usingOpen(production), true]);
  if (USING_SINCE === null) return;
  expect(USING_SINCE >= HISTORY_SINCE!).toBe(true);
  expect(PRIVACY_CHANGED.toISOString().slice(0, 10) >= USING_SINCE).toBe(true);
  expect(OWNER_READ! >= "2026-12-31T21:32:54Z").toBe(true);
});
