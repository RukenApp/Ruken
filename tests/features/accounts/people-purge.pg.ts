import { expect, it } from "bun:test";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase } from "./database.ts";

it("deletes the banner before the page and purges limits in both directions", async () => {
  const { prisma, stop } = await startTestDatabase();
  const clock = new TestClock("2026-12-01T12:00:00Z");
  const madeAt = new Date(clock.epochMs());
  const files = new MemoryFileStore();
  const deps = {
    prisma,
    clock,
    files,
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, clock, prisma),
  };
  const bannerKey = "pages/banners/0123456789abcdef.jpg";
  try {
    await prisma.user.createMany({
      data: ["member", "friend", "other"].map(id => ({
        id,
        name: id,
        email: id + "@test.ruken.invalid",
      })),
    });
    for (const id of ["member", "friend"]) {
      await prisma.makerPage.create({
        data: {
          id,
          userId: id,
          handle: id,
          name: id,
          extra: { create: { bannerKey: id === "member" ? bannerKey : null, changedAt: madeAt } },
        },
      });
      await prisma.friendSettings.create({ data: { userId: id, changedAt: madeAt } });
    }
    for (const kind of ["block", "mute", "restrict"] as const)
      await prisma.personLimit.createMany({
        data: [
          { userId: "member", otherId: "friend", kind, madeAt },
          { userId: "friend", otherId: "member", kind, madeAt },
          { userId: "friend", otherId: "other", kind, madeAt },
        ],
      });
    await files.put(bannerKey, new Uint8Array([1]));
    const remove = files.delete.bind(files);
    files.delete = async key => {
      expect(await prisma.pageExtra.findUnique({ where: { bannerKey } })).toMatchObject({ pageId: "member" });
      await remove(key);
    };
    await requestDeletion(deps, "member");
    expect(await prisma.personLimit.count()).toBe(9);
    expect(await files.head(bannerKey)).not.toBeNull();
    clock.advance(15 * 86400000);
    expect(await purgeDueAccounts(deps)).toBe(1);
    expect(await files.head(bannerKey)).toBeNull();
    expect(await prisma.pageExtra.findMany({ select: { pageId: true } })).toEqual([{ pageId: "friend" }]);
    expect(await prisma.friendSettings.findMany({ select: { userId: true } })).toEqual([{ userId: "friend" }]);
    expect(await prisma.personLimit.count()).toBe(3);
    expect(await prisma.personLimit.count({ where: { userId: "friend", otherId: "other" } })).toBe(3);
  } finally {
    await stop();
  }
}, 60_000);
