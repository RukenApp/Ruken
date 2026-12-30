import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { sweepCommands } from "../../../src/features/actions/actions.ts";
import { forMaker, studioInboxCount } from "../../../src/features/gethelp/gethelp.ts";
import { decodeCursor, inboxNew, inboxPage, markSeen } from "../../../src/features/inbox/inbox.ts";
import { tell, type NewNotice } from "../../../src/features/record/record.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { ModerationNoticeKind } from "../../support/generated/prisma/client.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
let db: TestDatabase["prisma"];
const handle = databasePerRequest(
  () => db,
  () => {},
);
const inside = async (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
const clock = new TestClock("2026-12-20T12:00:00Z"),
  now = new Date(clock.epochMs()),
  DAY = 86_400_000;
const viewer = (userId: string) => ({
  userId,
  ageBand: "adult" as const,
  name: "Moss",
  handle: "moss",
  sessionId: "session",
  ageVerified: false,
  isMember: false,
  isStaff: false,
});
const options = { clock, opensAt: null };
const [moss, other] = [viewer("moss"), viewer("other")];

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await db.user.createMany({ data: ["moss", "other"].map(id => ({ id, name: id, email: id + "@example.test" })) });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await db.moderationNotice.deleteMany();
  await db.inboxState.deleteMany();
  await db.aiFlag.deleteMany();
});

const write = (...notices: object[]) =>
  db.$transaction(async tx => {
    for (const notice of notices) await tell(tx, { userId: "moss", at: now, ...notice } as NewNotice);
  });
const member = async (who = moss) => (await inboxPage(who, options)).rows;
const studio = async (who = moss) => (await forMaker(who.userId, { clock })).notices;
const counts = async (who = moss) => [await inboxNew(who, options), await studioInboxCount(who.userId, clock)];

// Every kind of the database's, so one added later fails here until an inbox shows it.
const kinds = Object.values(ModerationNoticeKind);
const forStudio = ["message_report_left_up", "message_report_taken_down"];

it(
  "shows every kind in one inbox and never the other",
  () =>
    inside(async () => {
      for (const kind of kinds)
        for (const aboutGame of kind.startsWith("appeal") ? [false, true] : [undefined]) {
          await db.moderationNotice.deleteMany();
          await write({ kind, aboutGame });
          const { id } = await db.moderationNotice.findFirstOrThrow();
          if (aboutGame ?? forStudio.includes(kind)) {
            expect(await studio()).toEqual([{ id, kind, at: now.toISOString(), fresh: true } as never]);
            expect([await member(), await counts()]).toEqual([[], [0, 1]]);
          } else {
            // Nothing here says who reported, or what.
            expect(await member()).toEqual([
              {
                key: "moderation:" + id,
                at: now.toISOString(),
                kind: "moderation",
                name: null,
                photoKey: null,
                href: null,
                game: null,
                slug: null,
                targetId: null,
                n: 1,
                extra: { told: kind },
              } as never,
            ]);
            expect([await studio(), await counts()]).toEqual([[], [1, 0]]);
          }
          expect([await member(other), await studio(other), await counts(other)]).toEqual([[], [], [0, 0]]);
        }
    }),
  60_000,
);

it("lights the bell whatever pings are off, until that inbox is opened", () =>
  inside(async () => {
    await db.inboxState.create({
      data: {
        userId: "moss",
        changedAt: now,
        pingAnswers: false,
        pingPlaytests: false,
        pingWishlist: false,
        pingUpdates: false,
        pingLikes: false,
      },
    });
    await write({ kind: "strike", reason: "scam" }, { kind: "message_report_left_up" });
    expect((await member())[0]!.extra).toEqual({ told: "strike", reason: "scam" });
    expect(await counts()).toEqual([1, 1]);
    await markSeen(moss, now, clock, true);
    expect(await counts()).toEqual([1, 0]);
    expect(await studio()).toMatchObject([{ fresh: false }]);
    await markSeen(moss, now, clock);
    expect(await counts()).toEqual([0, 0]);
    expect(await member()).toHaveLength(1);
  }));

it("holds our message about help lines for its one reader, once staff sent it, whatever pings are off", () =>
  inside(async () => {
    const card = {
      kind: "care",
      personId: "moss",
      reason: "self_harm",
      wouldHide: false,
      at: new Date(+now - DAY),
      decidedAt: now,
      decidedById: "other",
    };
    await db.aiFlag.createMany({
      data: [
        { ...card, id: "sent", thingId: "reply/one", decision: "wrote" },
        { ...card, id: "left", thingId: "reply/two", decision: "left" },
        { ...card, id: "waits", thingId: "reply/three", decidedAt: null, decidedById: null },
        { ...card, id: "scam", kind: "reply", thingId: "four", reason: "scam", decision: "taken_down" },
      ],
    });
    await db.inboxState.create({
      data: {
        userId: "moss",
        changedAt: now,
        pingAnswers: false,
        pingPlaytests: false,
        pingWishlist: false,
        pingUpdates: false,
        pingLikes: false,
      },
    });
    const row = {
      key: "care:sent",
      at: now.toISOString(),
      kind: "care",
      name: null,
      photoKey: null,
      href: null,
      game: null,
      slug: null,
      targetId: null,
      n: 1,
    };
    expect(await member()).toEqual([{ ...row, extra: { country: null } } as never]);
    expect([await counts(), await studio(), await member(other), await counts(other)]).toEqual([
      [1, 0],
      [],
      [],
      [0, 0],
    ]);
    await db.user.update({ where: { id: "moss" }, data: { countryCode: "CA", regionCode: "ON" } });
    try {
      expect(await member()).toEqual([{ ...row, extra: { country: "CA" } } as never]);
    } finally {
      await db.user.update({ where: { id: "moss" }, data: { countryCode: null, regionCode: null } });
    }
  }));

it("counts nothing for an account that isn't active, in either inbox", () =>
  inside(async () => {
    await write({ kind: "strike" }, { kind: "message_report_left_up" });
    await db.user.update({ where: { id: "moss" }, data: { status: "pending_deletion" } });
    try {
      expect(await counts()).toEqual([0, 0]);
    } finally {
      await db.user.update({ where: { id: "moss" }, data: { status: "active" } });
    }
    expect(await counts()).toEqual([1, 1]);
  }));

it("says which picture was a banner", () =>
  inside(async () => {
    const at = (n: number) => new Date(+now - n * 1000),
      check = { ownerId: "moss", state: "refused" as const, at: at(9) };
    await db.mediaCheck.createMany({
      data: [
        { ...check, kind: "banner", key: "one", decidedAt: at(1) },
        { ...check, kind: "photo", key: "two", decidedAt: at(2) },
        { ...check, kind: "banner", key: "three", decidedAt: at(3), ownerId: "other" },
      ],
    });
    await write(
      { kind: "picture_refused", reason: "copied", at: at(1) },
      { kind: "picture_refused", reason: "copied", at: at(2) },
      { kind: "picture_refused", reason: "copied", at: at(3) },
    );
    const said = { told: "picture_refused", reason: "copied" };
    expect((await member()).map(({ extra }) => extra as object)).toEqual([{ ...said, banner: true }, said, said]);
  }));

it("carries the strike a notice is about, and never someone else's", () =>
  inside(async () => {
    const at = (n: number) => new Date(+now - n * 1000),
      given = (id: string, n: number, userId = "moss") => ({
        id,
        userId,
        reason: "scam" as const,
        givenById: "other",
        givenAt: at(n),
        fadesAt: new Date(+now + DAY),
      });
    await db.accountStrike.createMany({
      data: [given("warning", 1), given("paused", 2), given("theirs", 3, "other"), given("lifting", 4)],
    });
    await write(
      { kind: "strike", reason: "scam", at: at(1) },
      { kind: "hold", reason: "scam", at: at(2) },
      { kind: "strike", reason: "scam", at: at(3) },
      { kind: "hold_lifted", at: at(4) },
    );
    expect((await member()).map(({ extra }) => extra as object)).toEqual([
      { told: "strike", reason: "scam", strike: "warning" },
      { told: "hold", reason: "scam", strike: "paused" },
      { told: "strike", reason: "scam" },
      { told: "hold_lifted" },
    ]);
  }));

it("is news in the Studio, on the first page only, and newest first", () =>
  inside(async () => {
    await write(
      { kind: "message_report_left_up", at: new Date(+now - 1000) },
      { kind: "appeal_kept", aboutGame: true },
      { kind: "message_report_taken_down", at: new Date(+now + 1000) },
    );
    const kindsIn = async (ask: object) => (await forMaker("moss", { clock, ...ask })).notices.map(({ kind }) => kind);
    for (const show of ["everything", "news"] as const)
      expect(await kindsIn({ show })).toEqual(["appeal_kept", "message_report_left_up"]);
    expect(await kindsIn({ show: "needs" })).toEqual([]);
    expect(await kindsIn({ cursor: { at: now.toISOString(), id: "c".repeat(24) } })).toEqual([]);
  }));

it("pages through a member's, and keeps them out of Answers and Games", () =>
  inside(async () => {
    await write(...Array.from({ length: 21 }, () => ({ kind: "page_report_left_up" })));
    const first = await inboxPage(moss, options),
      rest = await inboxPage(moss, options, "everything", decodeCursor(first.next!));
    expect(new Set([...first.rows, ...rest.rows].map(({ key }) => key)).size).toBe(21);
    for (const filter of ["answers", "games"] as const)
      expect((await inboxPage(moss, options, filter)).rows).toEqual([]);
  }));

it("is gone after 90 days, from both inboxes and then from the database", () =>
  inside(async () => {
    const cutoff = +now - 90 * DAY;
    await write(
      ...[cutoff - 1, cutoff, +now].flatMap(at =>
        (["strike", "message_report_left_up"] as const).map(kind => ({ kind, at: new Date(at) })),
      ),
    );
    expect([(await member()).length, (await studio()).length, await counts()]).toEqual([2, 2, [2, 2]]);
    // More than one batch of them.
    await db.moderationNotice.createMany({
      data: Array.from({ length: 501 }, () => ({ userId: "other", kind: "strike" as const, at: new Date(cutoff - 1) })),
    });
    expect(await sweepCommands(clock)).toBe(0);
    expect((await db.moderationNotice.findMany({ orderBy: { at: "asc" } })).map(({ at }) => +at)).toEqual([
      cutoff,
      cutoff,
      +now,
      +now,
    ]);
  }));
