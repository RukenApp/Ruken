import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import {
  caseForStaff,
  decide,
  forGame,
  forMaker,
  report,
  reported,
  studioInboxCount,
  threadForAsker,
  threadForMaker,
} from "../../../src/features/gethelp/gethelp.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "../accounts/database.ts";

// A maker reports what a player wrote to them (staff spec, section 4.1). A player's report of an answer is in report.pg.ts.
const clock = new TestClock("2026-12-20T12:00Z"),
  key = () => crypto.randomUUID();
const { makerUserId: maker, id: gameId } = GAMES[0],
  staff = "seed-staff-one";
const other = GAMES.find(game => game.makerUserId !== maker)!;
const mine = GAMES.find(game => game.makerUserId === maker && game.id !== gameId);
let database: Awaited<ReturnType<typeof startTestDatabase>>,
  db: typeof database.prisma,
  threadId: string,
  first: string,
  rude: string,
  answered: string;
const inside = (run: () => Promise<void>) => async () => {
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      await run();
      return new Response();
    },
  });
};
const time = () => new Date(clock.epochMs());
async function write(words: string, fromMaker = false) {
  clock.advance(1000);
  const { id } = await db.helpMessage.create({
    data: { threadId, userId: fromMaker ? maker : "player", fromMaker, words, madeAt: time() },
  });
  await db.helpThread.update({ where: { id: threadId }, data: { lastAt: time() } });
  return id;
}
const by = {
  userId: maker,
  gameId,
  get threadId() {
    return threadId;
  },
};
const send = (who: Parameters<typeof report>[0] = { ...by }, message = rude, id = key()) =>
  report(who, id, message, "hateful", " Rude. ", clock);
const notices = () =>
  db.moderationNotice.findMany({
    select: { userId: true, kind: true, studio: true, reason: true },
    orderBy: { kind: "asc" },
  });

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.user.create({ data: { id: "player", name: "Rowan Reed", email: "rowan@example.test" } });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  for (const table of [
    db.moderationNotice,
    db.reportOutcome,
    db.helpReport,
    db.helpThread,
    db.commandReceipt,
    db.rateLimit,
  ] as { deleteMany(): Promise<unknown> }[])
    await table.deleteMany();
  ({ id: threadId } = await db.helpThread.create({
    data: { userId: "player", gameId, topic: "save", state: "open", madeAt: time(), lastAt: time() },
  }));
  first = await write("Lost save");
  answered = await write("Try again", true);
  rude = await write("You're useless");
});

it(
  "takes a maker's report of a player's message in one of their questions, and no other pair",
  inside(async () => {
    const player = { userId: "player", ageBand: "adult" as const };
    for (const [who, message] of [
      // Another maker, on this game or their own.
      [{ ...by, userId: other.makerUserId }, rude],
      [{ userId: other.makerUserId, gameId: other.id, threadId }, rude],
      [{ ...by, gameId: other.id }, rude],
      ...(mine ? ([[{ ...by, gameId: mine.id }, rude]] as const) : []),
      [{ ...by, threadId: "another" }, rude],
      // A maker their own answer, a player their own message, and a maker or a stranger at the player's address.
      [{ ...by }, answered],
      [player, rude],
      [{ ...player, userId: maker }, rude],
      [{ ...player, userId: "seed-member-two" }, rude],
    ] as const)
      expect(await send(who, message)).toBe(404);
    expect(await db.helpReport.count()).toBe(0);
    expect(await send(player, answered)).toEqual({ result: { reported: true } });

    const once = key();
    for (let i = 0; i < 2; i++) expect(await send({ ...by }, rude, once)).toEqual({ result: { reported: true } });
    expect(await db.helpReport.findMany({ where: { messageId: rude } })).toMatchObject([
      { userId: maker, reason: "hateful", note: "Rude." },
    ]);
    await db.user.update({ where: { id: "player" }, data: { status: "pending_deletion" } });
    expect(await send({ ...by }, first)).toBe(404);
    await db.user.update({ where: { id: "player" }, data: { status: "active" } });
  }),
);

it(
  "shows staff whose message it is and never who reported it",
  inside(async () => {
    await send({ userId: "player", ageBand: "adult" }, answered);
    await send();
    expect((await reported(staff))!.map(({ id, from, words, count }) => ({ id, from, words, count }))).toEqual([
      { id: rude, from: "player", words: "You're useless", count: 1 },
      { id: answered, from: "maker", words: "Try again", count: 1 },
    ]);
    const view = (await caseForStaff(staff, rude))!,
      answer = (await caseForStaff(staff, answered))!;
    expect(view).toMatchObject({
      from: "player",
      by: "Rowan Reed",
      message: { words: "You're useless" },
      reasons: { hateful: 1 },
      notes: ["Rude."],
      before: [{ words: "Lost save" }, { words: "Try again" }],
    });
    expect(answer.from).toBe("maker");
    const studio = answer.by;
    expect(JSON.stringify(view)).not.toContain(studio);
    expect(JSON.stringify(view)).not.toContain(maker);
    expect(JSON.stringify(answer)).not.toContain("Rowan");
    // An earlier one that our AI hid, and nobody has decided on, is read in Held alone.
    await db.helpMessage.update({ where: { id: first }, data: { hiddenAt: time(), hiddenReason: "scam" } });
    expect((await caseForStaff(staff, rude))!.before).toMatchObject([
      { hidden: true, checking: true, words: null },
      { hidden: false, words: "Try again" },
    ]);
  }),
);

it(
  "leaves it up, and tells only the maker, in the Studio inbox",
  inside(async () => {
    await send();
    const before = await studioInboxCount(maker, clock);
    expect(await decide(pressBy(staff), key(), rude, "leave", undefined, clock)).toEqual({ result: { hidden: false } });
    expect(await notices()).toEqual([{ userId: maker, kind: "message_report_left_up", studio: true, reason: null }]);
    expect(await db.reportOutcome.count()).toBe(0);
    expect(await db.helpReport.count()).toBe(0);
    expect(await studioInboxCount(maker, clock)).toBe(before + 1);
    expect((await forMaker(maker, { clock })).notices).toMatchObject([{ kind: "message_report_left_up", fresh: true }]);
    expect((await threadForMaker(maker, threadId))!.messages.at(-1)).toMatchObject({
      hidden: false,
      words: "You're useless",
    });
  }),
);

it(
  "takes it down for the maker, tells the player why, and stops asking the maker for an answer",
  inside(async () => {
    await send();
    const row = async () => (await forGame(maker, gameId))!.find(({ id }) => id === threadId)!;
    const listed = async () => (await forMaker(maker, { show: "needs", clock })).rows.find(({ id }) => id === threadId);
    expect([(await row()).needsAnswer, (await listed())?.quote]).toEqual([true, "You're useless"]);
    expect(await decide(pressBy(staff), key(), rude, "take_down", "hateful", clock)).toEqual({
      result: { hidden: true },
    });
    expect(await notices()).toEqual([
      { userId: "player", kind: "message_taken_down", studio: false, reason: "hateful" },
      { userId: maker, kind: "message_report_taken_down", studio: true, reason: null },
    ]);
    expect(await db.reportOutcome.count()).toBe(0);
    const line = await db.staffRecord.findFirstOrThrow({ where: { subjectId: rude } });
    expect(line).toMatchObject({
      action: "report.message.take_down",
      subjectKind: "message",
      detail: { reports: 1, reason: "hateful" },
    });
    expect(JSON.stringify(line)).not.toContain(maker);

    const seen = (await threadForMaker(maker, threadId))!;
    expect(seen.messages.at(-1)).toMatchObject({ hidden: true, words: null, hiddenReason: null });
    // The answer is now the last thing said that anyone can read.
    expect([seen.needsAnswer, (await row()).needsAnswer, (await row()).quote, await listed()]).toEqual([
      false,
      false,
      "Try again",
      undefined,
    ]);
    expect(JSON.stringify([await forMaker(maker, { clock }), await forGame(maker, gameId), seen])).not.toContain(
      "useless",
    );
    const asked = (await threadForAsker({ userId: "player", ageBand: "adult" }, threadId, clock))!;
    expect(asked.state).toBe("answered");
    expect(asked.messages.at(-1)).toMatchObject({ hidden: true, words: "You're useless" });
    expect(await send()).toBe(404);
    // What the player writes next counts again.
    await write("Sorry. It's still lost.");
    expect((await listed())?.quote).toBe("Sorry. It's still lost.");
  }),
);

it(
  "tells no maker whose account is closing, and lets nobody decide on what they wrote or reported",
  inside(async () => {
    await send();
    for (const userId of [maker, "player"]) {
      await db.staffAssignment.create({ data: { userId, role: "moderator" } });
      expect(await decide(pressBy(userId), key(), rude, "leave", undefined, clock)).toBe(404);
    }
    expect(await notices()).toEqual([]);
    await db.helpReport.create({
      data: { userId: "seed-member-two", messageId: rude, reason: "spam", madeAt: time(), changedAt: time() },
    });
    const { status } = await db.user.findUniqueOrThrow({ where: { id: maker } });
    await db.user.update({ where: { id: maker }, data: { status: "pending_deletion" } });
    try {
      expect(await decide(pressBy(staff), key(), rude, "leave", undefined, clock)).toEqual({
        result: { hidden: false },
      });
      expect((await notices()).map(({ userId }) => userId)).toEqual(["seed-member-two"]);
    } finally {
      await db.user.update({ where: { id: maker }, data: { status } });
    }
  }),
);
