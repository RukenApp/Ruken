import { afterAll, beforeAll, expect, it } from "bun:test";
import { GAMES, seed } from "../../../scripts/seed-preview.ts";
import { applyDecision, createGames, gamePage, themeEditor } from "../../../src/features/games/games.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { GET } from "../../../src/routes/media/[...key]/+server.ts";
import { POST as look } from "../../../src/routes/api/make/[game]/look/+server.ts";
import { POST as banner } from "../../../src/routes/api/make/[game]/look/banner/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { chunk, PLACE, pngFile } from "../../support/picture-files.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
const files = new MemoryFileStore();
const handle = databasePerRequest(
  () => database.prisma,
  () => {},
);
const request = (work: () => Promise<void>) =>
  handle({
    event: {} as never,
    resolve: async () => {
      await work();
      return new Response();
    },
  });
beforeAll(async () => {
  database = await startTestDatabase();
  await seed(database.prisma as unknown as PrismaClient);
}, 60000);
afterAll(async () => {
  await database?.stop();
});

const { id, slug, makerUserId, publicId, pullId } = GAMES[0];
const row = () => database.prisma.game.findUniqueOrThrow({ where: { id } });
const url = new URL("https://ruken.test/api/make/" + slug + "/look");
const png = pngFile({ width: 1200, height: 400 });
const style = { set: 253, order: [1, 0, 2, 3], font: "bold" };

function post(body: string | Uint8Array, userId: string = makerUserId, length = body.length) {
  const headers = new Headers({ origin: url.origin });
  if (length) headers.set("content-length", String(length));
  const request = new Request(url, {
    method: "POST",
    headers,
    body: typeof body === "string" ? body : new Uint8Array(body),
  });
  const handler = typeof body === "string" ? look : banner;
  return {
    request,
    answer: handler({ url, request, params: { game: slug }, locals: { viewer: { userId }, root: { files } } } as never),
  };
}
const media = (key: string, viewer: { userId: string; isStaff: boolean } | null = null, job?: string) =>
  GET({
    request: new Request(url),
    params: { key },
    locals: { viewer, staff: job && { job, ticks: [] }, root: { files, looks: { postLockSince: null } } },
  } as never);

async function expectPrivate(key: string) {
  for (const viewer of [null, { userId: "other", isStaff: false }, { userId: "staff", isStaff: true }]) {
    const answer = await media(key, viewer);
    expect(answer.status).toBe(404);
    expect(answer.headers.get("cache-control")).toBe("no-store");
  }
  for (const [viewer, job] of [
    [{ userId: makerUserId, isStaff: false }],
    [{ userId: "staff", isStaff: true }, "checker"],
  ] as const) {
    const answer = await media(key, viewer, job);
    expect(answer.status).toBe(200);
    expect(answer.headers.get("cache-control")).toBe("private, no-store");
    expect(answer.headers.get("vary")).toBe("Cookie");
  }
}

it("checks ownership and length before consuming any bytes", async () => {
  await request(async () => {
    expect(await themeEditor(slug, ["other"])).toBeNull();
    for (const body of ["{}", png]) {
      for (const [who, length, status] of [
        ["other", 0, 404],
        [makerUserId, 0, 411],
        [makerUserId, 5000001, 413],
      ] as const) {
        const sent = post(body, who, length);
        expect((await sent.answer).status).toBe(status);
        expect(sent.request.bodyUsed).toBe(false);
      }
    }
  });
});

it("publishes a look immediately and refuses an unreadable replacement", async () => {
  await request(async () => {
    const saved = await post(JSON.stringify(style)).answer;
    expect(saved.status).toBe(204);
    expect(saved.headers.get("cache-control")).toBe("no-store");
    expect((await post(JSON.stringify({ ...style, order: [2, 1, 0, 3] })).answer).status).toBe(400);
    expect((await row()).look).toEqual(style);
    expect(await gamePage(slug, null)).toMatchObject({ look: { titleWeight: 800, bg: "#f68c50" } });
  });
});

it("hides unapproved banners, handles rejection, and returns the old public key only after approval", async () => {
  await request(async () => {
    const old = (await row()).bannerKey!;
    expect((await post(png).answer).status).toBe(204);
    const first = await row();
    expect(first.pendingSince).not.toBeNull();
    expect(first.heldBannerKey).toStartWith("pictures/" + publicId + "/");
    await expectPrivate(first.heldBannerKey!);
    expect(await gamePage(slug, null)).toMatchObject({ banner: "/media/" + old });
    expect(await themeEditor(slug, [makerUserId])).toMatchObject({ held: true });
    const removed = await applyDecision(id, {
      decision: "sent_back",
      state: "live",
      parts: ["page_look"],
      pullId,
      seen: first.changedAt,
    });
    expect(removed).toEqual([first.heldBannerKey!]);
    expect((await row()).heldBannerKey).toBeNull();
    expect((await media(first.heldBannerKey!, { userId: makerUserId, isStaff: false })).status).toBe(404);
    for (const key of removed) await files.delete(key);
    expect(await themeEditor(slug, [makerUserId])).toMatchObject({ held: false, rejected: true });
    expect((await post(png).answer).status).toBe(204);
    const next = await row();
    expect(await files.head(first.heldBannerKey!)).toBeNull();
    await expect(
      applyDecision(id, { decision: "accepted", state: "live", pullId, seen: first.changedAt }),
    ).rejects.toMatchObject({ status: 409 });
    expect((await row()).bannerKey).toBe(old);
    expect(await applyDecision(id, { decision: "accepted", state: "live", pullId, seen: next.changedAt })).toContain(
      old,
    );
    expect(await row()).toMatchObject({ bannerKey: next.heldBannerKey, heldBannerKey: null });
    expect(await gamePage(slug, null)).toMatchObject({ banner: "/media/" + next.heldBannerKey });
    const published = await media(next.heldBannerKey!);
    expect(published.status).toBe(200);
    expect(published.headers.get("cache-control")).toBe("public, max-age=31536000, immutable");
  });
});

it("takes back just the pending banner and leaves the public banner alone", async () => {
  await request(async () => {
    expect((await post(png).answer).status).toBe(204);
    const before = await row();
    expect(await createGames().takeBackHeld(slug, makerUserId, "page_look")).toEqual([before.heldBannerKey!]);
    expect(await row()).toMatchObject({
      heldBannerKey: null,
      bannerKey: before.bannerKey,
      pendingSince: null,
      toFix: [],
    });
  });
});

it("cleans a banner before it is stored, and refuses one cut inside its pixels", async () => {
  await request(async () => {
    const short = await post(png.slice(0, -13)).answer;
    expect(short.status).toBe(400);
    expect((await short.json()).problem).toContain("doesn't look like a picture");
    expect((await row()).heldBannerKey).toBeNull();
    expect((await post(pngFile({ width: 1200, height: 400, before: [chunk("tEXt", PLACE)] })).answer).status).toBe(204);
    const key = (await row()).heldBannerKey!;
    expect(new Uint8Array(await new Response((await files.get(key))!.body).arrayBuffer())).toEqual(png);
    expect(await createGames().takeBackHeld(slug, makerUserId, "page_look")).toEqual([key]);
  });
});

it("drops the held key on take-off and prevents further edits", async () => {
  await request(async () => {
    expect((await post(png).answer).status).toBe(204);
    const before = await row();
    expect(await createGames().takeOff(slug, makerUserId)).toContain(before.heldBannerKey!);
    expect(await row()).toMatchObject({ bannerKey: before.bannerKey, heldBannerKey: null });
    expect((await media(before.heldBannerKey!)).status).toBe(404);
    const picture = await database.prisma.gamePicture.findFirstOrThrow({ where: { gameId: id } });
    await files.put(picture.key, png);
    await expectPrivate(picture.key);
    await files.put(before.bannerKey!, png);
    await expectPrivate(before.bannerKey!);
    expect(await themeEditor(slug, [makerUserId])).toBeNull();
    expect((await post(png).answer).status).toBe(404);
  });
});
