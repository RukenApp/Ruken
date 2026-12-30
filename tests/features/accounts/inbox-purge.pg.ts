import { expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "./database.ts";

it("purges both sides of sends and keeps only surviving players' questions on live games", async () => {
  const { prisma, stop } = await startTestDatabase();
  const clock = new TestClock("2026-12-01T12:00:00Z");
  const madeAt = new Date(clock.epochMs());
  const deps = {
    prisma,
    clock,
    files: new MemoryFileStore(),
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, prisma),
  };
  try {
    await prisma.user.createMany({
      data: ["member", "maker", "player", "other"].map(id => ({
        id,
        name: id,
        email: id + "@test.ruken.invalid",
      })),
    });
    await prisma.game.createMany({
      data: [
        { id: "live", publicId: "testorbit2", name: "Live", slug: "live", makerUserId: "maker" },
        { id: "draft", publicId: "testorbit3", name: "Draft", slug: "draft", makerUserId: "maker" },
        { id: "kept", publicId: "testorbit4", name: "Kept", slug: "kept", makerUserId: "other" },
      ],
    });
    for (const id of ["live", "kept"]) {
      const pull = await prisma.gamePull.create({
        data: {
          id: crypto.randomUUID(),
          gameId: id,
          commitSha: "a".repeat(40),
          fileCount: 1,
          totalBytes: 10n,
          connectHosts: [],
          pulledAt: madeAt,
        },
      });
      await prisma.game.update({
        where: { id },
        data: {
          state: "live",
          livePullId: pull.id,
          oneLine: "A game.",
          playsOn: "phone_and_computer",
          repoFullName: "acme/game",
          ageRating: "age_12",
        },
      });
    }
    await prisma.gameUpdate.create({
      data: {
        gameId: "live",
        title: "Soon",
        body: "News",
        waiting: true,
        publishedAt: madeAt,
        tell: { create: { askedAt: madeAt } },
      },
    });
    await prisma.talk.create({
      data: {
        id: "talk",
        gameId: "kept",
        userId: "other",
        title: "Test",
        madeAt,
        changedAt: madeAt,
      },
    });
    await prisma.talkSend.createMany({
      data: [
        { fromId: "member", toId: "player", talkId: "talk", sentAt: madeAt },
        { fromId: "player", toId: "member", talkId: "talk", sentAt: madeAt },
      ],
    });
    await prisma.inboxState.create({ data: { userId: "member", changedAt: madeAt } });
    await prisma.reportOutcome.create({
      data: { userId: "member", kind: "talk", outcome: "left_up", decidedAt: madeAt },
    });
    for (const id of ["member", "live", "draft", "kept"]) {
      const userId = id === "member" ? id : "player";
      const gameId = id === "member" ? "kept" : id;
      await prisma.helpThread.create({
        data: {
          id,
          gameId,
          userId,
          topic: "save",
          state: "open",
          madeAt,
          lastAt: madeAt,
          messages: {
            create: [
              { id, userId, words: "Where?", fromMaker: false, madeAt },
              {
                id: id + "-answer",
                userId: gameId === "kept" ? "other" : "maker",
                words: "Here",
                fromMaker: true,
                madeAt,
                ...(id === "kept" ? { hiddenById: "member", hiddenAt: madeAt, hiddenReason: "other" } : {}),
                reports: { create: { userId, reason: "other", madeAt, changedAt: madeAt } },
              },
            ],
          },
        },
      });
    }
    await requestDeletion(deps, "member");
    expect(await prisma.helpMessage.count()).toBe(8);
    expect(await purgeDueAccounts(deps)).toBe(0);
    clock.advance(15 * 86400000);
    expect(await purgeDueAccounts(deps)).toBe(1);
    expect(await prisma.inboxState.count()).toBe(0);
    expect(await prisma.reportOutcome.count()).toBe(0);
    expect(await prisma.talkSend.count()).toBe(0);
    expect(await prisma.helpThread.count({ where: { userId: "member" } })).toBe(0);
    expect(await prisma.helpMessage.count({ where: { OR: [{ userId: "member" }, { hiddenById: "member" }] } })).toBe(0);
    expect(await prisma.helpReport.count({ where: { userId: "member" } })).toBe(0);
    expect(await prisma.helpMessage.count()).toBe(6);
    await requestDeletion(deps, "maker");
    clock.advance(15 * 86400000);
    expect(await purgeDueAccounts(deps)).toBe(1);
    expect(await prisma.game.findUniqueOrThrow({ where: { id: "live" } })).toMatchObject({
      makerUserId: "ruken-custodian",
    });
    expect(await prisma.game.findUniqueOrThrow({ where: { id: "draft" } })).toMatchObject({ state: "thrown_away" });
    expect(await prisma.updateTell.count()).toBe(0);
    expect(await prisma.helpThread.findMany({ select: { id: true }, orderBy: { id: "asc" } })).toEqual([
      { id: "kept" },
      { id: "live" },
    ]);
    expect(await prisma.helpMessage.findMany({ select: { id: true, words: true }, orderBy: { id: "asc" } })).toEqual([
      { id: "kept", words: "Where?" },
      { id: "kept-answer", words: "Here" },
      { id: "live", words: "Where?" },
    ]);
    expect(await prisma.helpReport.findMany({ select: { messageId: true } })).toEqual([{ messageId: "kept-answer" }]);
  } finally {
    await stop();
  }
}, 60_000);
