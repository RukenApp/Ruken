import { expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import {
  caseForStaff,
  decide,
  forGame,
  forMaker,
  makerHelp,
  report,
  reported,
  studioInboxCount,
  threadForAsker,
  threadForMaker,
} from "../../../src/features/gethelp/gethelp.ts";
import { inboxPage } from "../../../src/features/inbox/inbox.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "../accounts/database.ts";

it("keeps reports private and closes each case with a flat outcome and the chosen visibility", async () => {
  const database = await startTestDatabase();
  const db = database.prisma,
    clock = new TestClock("2026-12-20T12:00Z");
  const handle = databasePerRequest(
    () => db,
    () => {},
  );
  const { makerUserId: maker, id: gameId, slug } = GAMES[0];
  const viewer = { userId: "private-id", ageBand: "adult" as const };
  const { userId } = viewer,
    staff = "seed-staff-one",
    key = () => crypto.randomUUID();
  const press = pressBy(staff);
  const time = () => new Date(clock.epochMs());
  try {
    await seed(db as unknown as PrismaClient);
    await db.user.create({
      data: {
        id: userId,
        name: "Private Name",
        email: "private@example.test",
        makerPage: {
          create: { name: "Private Page", handle: "private-handle", listed: true, photoKey: "private.jpg" },
        },
      },
    });
    const { id } = await db.helpThread.create({
      data: {
        userId,
        gameId,
        topic: "save",
        state: "open",
        madeAt: time(),
        lastAt: time(),
        messages: { create: { userId, fromMaker: false, words: "Lost save", madeAt: time() } },
      },
    });
    clock.advance(10);
    const { id: messageId } = await db.helpMessage.create({
      data: { userId: maker, threadId: id, fromMaker: true, words: "The answer", madeAt: time() },
    });
    const where = { messageId };
    await handle({
      event: {} as never,
      resolve: async () => {
        const makerReads = async () =>
          Promise.all([
            forMaker(maker, { clock }),
            forGame(maker, gameId),
            threadForMaker(maker, id),
            studioInboxCount(maker, clock),
            ...[undefined, id].map(async thread => {
              const response = await makerHelp(maker, slug, thread);
              return [response.status, await response.text()];
            }),
          ]);
        const submit = () => report(viewer, key(), messageId, "spam", "  Check  ", clock);
        const baseline = await makerReads();
        expect(await decide(press, key(), messageId, "leave", undefined, clock)).toBe(404);
        expect(await report(viewer, key(), messageId, "other", "", clock)).toEqual({ result: { reported: true } });
        expect(await makerReads()).toEqual(baseline);
        const madeAt = time();
        clock.advance(100);
        expect(await submit()).toEqual({ result: { reported: true } });
        expect(await db.helpReport.findMany({ where })).toMatchObject([
          { reason: "spam", note: "Check", madeAt, changedAt: time() },
        ]);
        expect(await reported(maker)).toBeNull();
        expect(await caseForStaff(maker, messageId)).toBeNull();
        expect(await decide(pressBy(maker), key(), messageId, "leave")).toBe(404);
        await db.user.update({ where: { id: userId }, data: { status: "pending_deletion" } });
        expect((await reported(staff))?.some(row => row.id === messageId)).toBe(false);
        expect(await caseForStaff(staff, messageId)).toBeNull();
        expect(await decide(press, key(), messageId, "leave")).toBe(404);
        await db.user.update({ where: { id: userId }, data: { status: "active" } });
        const queue = await reported(staff),
          view = await caseForStaff(staff, messageId);
        expect(queue?.find(row => row.id === messageId)).toMatchObject({ count: 1, words: "The answer" });
        expect(view).toMatchObject({
          notes: ["Check"],
          reasons: { spam: 1, other: 0 },
          before: [{ words: "Lost save", fromMaker: false }],
        });
        expect(JSON.stringify([queue, view])).not.toMatch(/private|userId|handle|photo|reporter|asker/i);
        const inbox = async () => (await inboxPage(viewer, { clock, opensAt: null })).rows;
        for (const down of [false, true]) {
          if (down) await submit();
          clock.advance(100);
          const command = key();
          const run = () =>
            decide(press, command, messageId, down ? "take_down" : "leave", down ? "scam" : undefined, clock);
          expect(await run()).toEqual({ result: { hidden: down } });
          expect(await run()).toEqual({ result: { hidden: down } });
          expect(await db.helpReport.count({ where })).toBe(0);
          expect(await caseForStaff(staff, messageId)).toBeNull();
          // The maker hears once that it was taken down, and why, and nothing when it stays.
          expect(
            await db.moderationNotice.findMany({
              where: { userId: maker, kind: "message_taken_down" },
              select: { reason: true, studio: true },
            }),
          ).toEqual(down ? [{ reason: "scam", studio: false }] : []);
          const outcome = down ? "taken_down" : "left_up";
          expect(await db.reportOutcome.count({ where: { userId, kind: "help_answer", outcome } })).toBe(1);
          expect(await db.helpMessage.findUnique({ where: { id: messageId } })).toMatchObject({
            hiddenAt: down ? time() : null,
            hiddenById: down ? staff : null,
            hiddenReason: down ? "scam" : null,
          });
          expect((await threadForAsker(viewer, id, clock))?.messages.at(-1)).toMatchObject({
            hidden: down,
            words: down ? null : "The answer",
          });
          expect((await threadForMaker(maker, id))?.messages.at(-1)).toMatchObject({
            hidden: down,
            words: "The answer",
          });
          const rows = await inbox();
          expect(rows.some(row => row.kind === "help_answer")).toBe(!down);
          expect(rows[0]).toMatchObject({
            kind: "report_outcome",
            href: null,
            targetId: null,
            extra: { kind: "help_answer", outcome },
          });
        }
        expect(await submit()).toBe(404);
        expect(
          (await db.commandReceipt.findMany({ where: { userId, kind: "help-report" } })).map(row => row.result),
        ).toEqual(Array(3).fill({ reported: true }));
        return new Response();
      },
    });
  } finally {
    await database.stop();
  }
}, 60_000);
