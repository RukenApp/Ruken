import { afterAll, beforeAll, expect, it as test } from "bun:test";
import { repository } from "../../../src/features/accounts/repository.ts";
import { seed } from "../../../scripts/seed-preview.ts";
import {
  makerPage,
  personItems,
  outgoing,
  pageEditor,
  pageReports,
  type Visitor,
} from "../../../src/features/profiles/profiles.ts";
import { editorRepository, profileRepository } from "../../../src/features/profiles/repository.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { jpegFile } from "../../support/picture-files.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

import { databasePerRequest } from "../../../src/lib/server/db.ts";

function it(title: string, body: () => Promise<void>) {
  test(title, async () => {
    const run = databasePerRequest(
      () => database.prisma,
      () => {},
    );
    await run({
      event: {} as never,
      resolve: async () => {
        await body();
        return new Response();
      },
    });
  });
}

let database: TestDatabase;
const checkers = { pictures: createFakePictureChecker(), links: createFakeLinkChecker() };
const clock = new TestClock("2026-12-20T12:00:00Z");
const owner = "seed-maker-pixel";
const handle = "test-pixel";
const visitor = { userId: "seed-member-two", ageBand: "adult" } as const;
const rows = () => profileRepository(clock, database.prisma);
const read = (viewer: Visitor) => makerPage(handle, viewer, clock, rows());
const tap = (viewer: Visitor) => outgoing("seed-link-link", viewer, clock, rows());

beforeAll(async () => {
  database = await startTestDatabase();
  const db = database.prisma;
  await seed(db as unknown as PrismaClient);
  await db.game.update({
    where: { slug: "test-drift" },
    data: { ageRating: "age_16", releasedAt: new Date(clock.epochMs()) },
  });
  await db.game.update({ where: { slug: "test-orbit-hop" }, data: { releasedAt: null } });
  await db.game.update({ where: { slug: "test-tide-racer" }, data: { releasedAt: new Date("2099-01-01") } });
  await db.game.update({ where: { slug: "test-bloom" }, data: { state: "taken_off", livePullId: null } });
}, 60000);
afterAll(async () => {
  await database?.stop();
});

it("filters live tiles by release and the visitor's age, including on your own page", async () => {
  expect((await read(null))?.noindex).toBe(false);
  for (const ageBand of [null, "under16", "under18", "adult"] as const) {
    const page = await read(ageBand ? { ...visitor, ageBand } : null);
    const slugs = page!.games.map(game => game.slug);
    expect(slugs).toContain("test-orbit-hop");
    expect(slugs).not.toContain("test-bloom");
    expect(slugs).not.toContain("test-tide-racer");
    expect(slugs.includes("test-drift")).toBe(ageBand !== "under16");
    expect(slugs.includes("test-night")).toBe(ageBand === "adult");
  }
  expect((await read({ userId: owner, ageBand: "under16" }))!.games.some(game => game.slug === "test-drift")).toBe(
    false,
  );
});

it("uses the first upright clip for a tile even when another was uploaded earlier", async () => {
  const { gameClip } = database.prisma;
  const clip = await gameClip.update({
    where: { id: "seed-clip-testorbit2-upright" },
    data: { position: 1 },
  });
  await gameClip.create({
    data: {
      gameId: clip.gameId,
      shape: clip.shape,
      position: 0,
      key: "clips/testorbit2/upright-0123456789abcdef.mp4",
      bytes: clip.bytes,
      contentType: clip.contentType,
      encodedAt: clip.encodedAt,
      ladder: clip.ladder,
      width: clip.width,
      height: clip.height,
      durationMs: clip.durationMs,
    },
  });
  const game = (await read(null))!.games.find(game => game.slug === "test-orbit-hop");
  expect(game?.poster).toBe("/media/clips/testorbit2/mp4/upright-0123456789abcdef/poster.jpg");
});

it("only counts visitors, never calls the page changed for one, and redirects only to public adult links", async () => {
  const db = database.prisma;
  const counts = () =>
    db.makerPage.findUniqueOrThrow({
      where: { handle },
      select: {
        views: true,
        updatedAt: true,
        links: { where: { id: "seed-link-link" }, select: { taps: true, updatedAt: true } },
      },
    });
  const before = await counts();
  const me = { ...visitor, userId: owner };
  expect((await read(me))?.own).toBe(true);
  expect(await tap(me)).toBe("https://pixel.example/");
  expect(await counts()).toEqual(before);
  expect((await read(null))?.details?.social).toHaveLength(1);
  expect(await tap(null)).toBe("https://pixel.example/");
  expect(await counts()).toEqual({
    ...before,
    views: before.views + 1,
    links: [{ ...before.links[0]!, taps: before.links[0]!.taps + 1 }],
  });
  await db.user.update({ where: { id: owner }, data: { adultOn: new Date("2028-01-01") } });
  expect((await read(visitor))?.details).toBeNull();
  expect(await tap(visitor)).toBeNull();
  await db.user.update({ where: { id: owner }, data: { adultOn: new Date("2000-01-01") } });
  await db.pageLink.update({ where: { id: "seed-link-link" }, data: { hidden: true } });
  expect(await tap(null)).toBeNull();
  expect(await outgoing("no-such-link", null, clock, rows())).toBeNull();
  await db.makerPage.update({ where: { userId: "ruken-custodian" }, data: { listed: true } });
  expect(await makerPage("ruken", null, clock, rows())).toBeNull();
});

it("limits reports per person by hour and day, separate from game reports and from other people", async () => {
  expect(await pageReports(owner, handle, rows())).toBe(403);
  expect(await pageReports(visitor.userId, "test-moss", rows())).toBe(404);
  const reports = await pageReports(visitor.userId, handle, rows());
  const other = await pageReports("seed-member-three", handle, rows());
  if (typeof reports === "number" || typeof other === "number") throw new Error("missing page");
  const input = { reason: "copied", note: "mine" } as const;
  for (let hour = 0; hour < 3; hour++) {
    for (let i = 0; i < 10; i++) expect(await reports.save(input)).toBeNull();
    expect(await reports.save(input)).toHaveProperty("limited");
    clock.advance({ hours: 1 });
  }
  expect(await reports.save(input)).toHaveProperty("limited");
  expect(await other.mine()).toBeNull();
  await other.withdraw();
  expect(await reports.mine()).toEqual(input);
  expect(await database.prisma.rateLimit.count({ where: { key: "api:report:hour:" + visitor.userId } })).toBe(0);
  await reports.withdraw();
  expect(await reports.mine()).toBeNull();
});

it("edits only your page, serializes the last link slot and restores the same page", async () => {
  const db = database.prisma;
  const id = "seed-maker-moss";
  const files = new MemoryFileStore();
  const editor = pageEditor(id, files, checkers, editorRepository(id, db));
  expect((await editor.handle("feed"))?.suggestions).toHaveLength(3);
  expect((await editor.handle(handle))?.suggestions).toHaveLength(3);
  expect(await editor.handle("new.moss")).toBeNull();
  expect(await editor.name("Moss")).toBeNull();
  expect(await editor.oneLine("A short line")).toBeNull();
  expect(await editor.theme(2)).toBeNull();
  expect(await editor.theme(999)).toBeTruthy();
  expect(await editor.photo({ bytes: jpegFile(), contentType: "image/jpeg" })).toBeNull();
  expect(await editor.putBack()).toBeNull();
  expect(await editor.hidden("seed-link-link", false)).toBeTruthy();
  const input = { title: "A link", kind: "link", url: "https://example.org" } as const;
  const result = await Promise.all(Array.from({ length: 31 }, () => editor.link(input)));
  expect(result.filter(Boolean)).toHaveLength(1);
  const first = (await editor.read()).links[0]!.id;
  await editor.move(first, "down");
  expect((await editor.read()).links[1]!.id).toBe(first);
  expect(await editor.takeDown("wrong")).toBeTruthy();
  expect(await editor.takeDown("@new.moss")).toBeNull();
  expect(await outgoing(first, null, clock, rows())).toBeNull();
  expect(await makerPage("new.moss", null, clock, rows())).toBeNull();
  await editor.putBack();
  expect(await outgoing(first, null, clock, rows())).toBe("https://example.org/");
  expect((await makerPage("new.moss", null, clock, rows()))?.details?.links).toHaveLength(30);
});

it("lists a new name once and keeps an existing page down when renamed", async () => {
  const db = database.prisma;
  const account = await db.user.create({ data: { name: "New", email: "new-page@example.test" } });
  const accounts = repository(db, clock);
  await accounts.saveName(account.id, "Fern", "new-fern");
  expect(await makerPage("new-fern", null, clock, rows())).toMatchObject({ noindex: true, privacy: "friends" });
  await accounts.saveName("seed-member-four", "Four", "four-again");
  const me = { ...visitor, userId: "seed-member-four" };
  expect(await makerPage("four-again", me, clock, rows())).toMatchObject({ relation: "self", privacy: "hidden" });
  for (const viewer of [visitor, null]) {
    expect(await makerPage("four-again", viewer, clock, rows())).toBeNull();
    expect(await personItems("four-again", viewer, "reviews", 0, clock, rows())).toBeNull();
  }
  expect((await db.makerPage.findUniqueOrThrow({ where: { userId: me.userId } })).views).toBe(0);
});

it("returns only the permitted page and tab fields for each visitor, including an unknown birthday", async () => {
  const db = database.prisma;
  const userId = "seed-member-five",
    address = "test-player-five";
  const me = { userId, ageBand: "under18" } as const;
  const friend = { ...visitor, userId: "seed-member-one" };
  const photoKey = "photos/1234567890abcdef.jpg";
  const bannerKey = "pages/banners/abcdef0123456789.png";
  const extra = { bannerKey, changedAt: new Date(clock.epochMs()) };
  await db.makerPage.update({
    where: { userId },
    data: {
      photoKey,
      oneLine: "Private bio",
      extra: { upsert: { create: extra, update: extra } },
      links: {
        create: { id: "private-link", title: "Private site", url: "https://example.test/", kind: "link", position: 0 },
      },
    },
  });
  const views = async () => (await db.makerPage.findUniqueOrThrow({ where: { userId } })).views;
  for (const adultOn of [new Date("2030-01-01"), null, new Date("2000-01-01")]) {
    await db.user.update({ where: { id: userId }, data: { adultOn } });
    const adult = adultOn?.getUTCFullYear() === 2000;
    for (const viewer of [me, friend, visitor, null]) {
      const full = adult || viewer === me;
      const tabs = full || viewer === friend;
      const before = await views();
      const page = await makerPage(address, viewer, clock, rows());
      expect(await views()).toBe(before + Number(tabs && viewer !== me));
      expect(page).toMatchObject({
        handle: address,
        name: "Test Player Five",
        noindex: true,
        relation: viewer === me ? "self" : viewer === friend ? "friend" : "none",
        privacy: tabs ? "open" : "friends",
        counts: { followers: 1, following: 1, reviews: 1 },
      });
      if (full)
        expect(page?.details).toMatchObject({
          banner: "/media/" + bannerKey,
          photo: "/media/" + photoKey,
          oneLine: "Private bio",
          links: [{ id: "private-link", title: "Private site", gameOn: null }],
        });
      else {
        expect(page?.details).toBeNull();
        expect(JSON.stringify(page)).not.toMatch(
          /Private bio|private-link|Private site|1234567890abcdef|abcdef0123456789/,
        );
      }
      expect(await outgoing("private-link", viewer, clock, rows())).toBe(full ? "https://example.test/" : null);
      for (const tab of ["reposts", "reviews"] as const) {
        const body = await personItems(address, viewer, tab, 0, clock, rows());
        if (tabs) expect(body?.items).toHaveLength(1);
        else expect(body).toBeNull();
      }
    }
  }
});

it("filters both tab bodies and the review count by release, state and viewer age", async () => {
  const db = database.prisma;
  const userId = "seed-member-one",
    address = "test-player-one";
  const madeAt = new Date(clock.epochMs());
  for (const slug of ["test-night", "test-tide-racer", "test-bloom", "test-orbit-hop"]) {
    const { id: gameId } = await db.game.findUniqueOrThrow({ where: { slug } });
    await db.gameMark.createMany({ data: [{ userId, gameId, kind: "repost", madeAt }], skipDuplicates: true });
    await db.playerReview.createMany({
      data: [{ userId, gameId, stars: 4, madeAt, changedAt: madeAt, playedSeconds: 900 }],
      skipDuplicates: true,
    });
  }
  for (const viewer of [null, visitor, { ...visitor, ageBand: "under18" as const }]) {
    for (const tab of ["reposts", "reviews"] as const) {
      const list = await personItems(address, viewer, tab, 0, clock, rows());
      const slugs = list!.items.map(item => item.slug);
      expect(slugs).toContain("test-orbit-hop");
      expect(slugs.includes("test-night")).toBe(viewer === visitor);
      expect(slugs).not.toContain("test-bloom");
      expect(slugs).not.toContain("test-tide-racer");
      if (tab === "reviews")
        expect((await makerPage(address, viewer, clock, rows()))?.counts.reviews).toBe(slugs.length);
    }
  }
});

it("leaves inactive accounts out of both follow counts", async () => {
  const db = database.prisma;
  const id = "seed-member-one";
  await db.user.update({ where: { id }, data: { status: "pending_deletion" } });
  try {
    const page = await makerPage("test-player-five", null, clock, rows());
    expect(page?.counts).toMatchObject({ followers: 0, following: 0 });
  } finally {
    await db.user.update({ where: { id }, data: { status: "active" } });
  }
});

it("serializes banner swaps and preserves both standing and all-hidden orders", async () => {
  const id = "seed-member-two";
  const files = new MemoryFileStore();
  const store = editorRepository(id, database.prisma);
  const edit = pageEditor(id, files, checkers, store);
  const upload = { bytes: jpegFile(), contentType: "image/jpeg" };
  expect(await edit.banner({ ...upload, contentType: "image/png" })).toBeTruthy();
  expect(files.keys()).toEqual([]);
  await edit.banner(upload);
  await Promise.all([edit.banner(upload), edit.banner(upload)]);
  const current = await store.read();
  expect(current.bannerKey).toMatch(/^pages\/banners\/[0-9a-f]{16}\.jpg$/);
  expect(files.keys()).toEqual([current.bannerKey!]);
  expect(current.sections).toBeNull();
  expect((await edit.read()).sections).toEqual(["links", "activity", "reposts", "reviews"]);
  await edit.banner(null);
  expect(files.keys()).toEqual([]);
  expect((await store.read()).sections).toBeNull();
  expect(await edit.sections(["links", "links"])).toBeTruthy();
  expect((await store.read()).sections).toBeNull();
  expect(await edit.section("reviews", "up")).toBeNull();
  expect((await store.read()).sections).toEqual(["links", "activity", "reviews", "reposts"]);
  for (const id of ["links", "reposts", "reviews", "activity"]) expect(await edit.section(id, "hide")).toBeNull();
  expect((await store.read()).sections).toEqual([]);
  expect(await edit.section("links", "show")).toBeNull();
  expect((await store.read()).sections).toEqual(["links"]);
  expect(await edit.sections([])).toBeNull();
  await edit.banner(upload);
  await edit.banner(null);
  expect((await store.read()).sections).toEqual([]);
  expect((await makerPage(current.handle, null, clock, rows()))?.sections).toEqual([]);
});
