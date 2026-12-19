import { afterAll, beforeAll, expect, it } from "bun:test";
import { seed } from "../../../scripts/seed-preview.ts";
import { makerPage, outgoing, pageEditor, pageReports, type Visitor } from "../../../src/features/profiles/profiles.ts";
import { editorRepository, profileRepository } from "../../../src/features/profiles/repository.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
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
  await db.game.update({ where: { slug: "test-drift" }, data: { ageRating: "age_16", releasedAt: new Date(clock.epochMs()) } });
  await db.game.update({ where: { slug: "test-orbit-hop" }, data: { releasedAt: null } });
  await db.game.update({ where: { slug: "test-tide-racer" }, data: { releasedAt: new Date("2099-01-01") } });
  await db.game.update({ where: { slug: "test-bloom" }, data: { state: "taken_off", livePullId: null } });
}, 60000);
afterAll(async () => { await database?.stop(); });

it("filters live tiles by release and the visitor's age, including on your own page", async () => {
  for (const ageBand of [null, "under16", "under18", "adult"] as const) {
    const page = await read(ageBand ? { ...visitor, ageBand } : null);
    const slugs = page!.games.map(game => game.slug);
    expect(slugs).toContain("test-orbit-hop");
    expect(slugs).not.toContain("test-bloom");
    expect(slugs).not.toContain("test-tide-racer");
    expect(slugs.includes("test-drift")).toBe(ageBand !== "under16");
    expect(slugs.includes("test-night")).toBe(ageBand === "adult");
  }
  expect((await read({ userId: owner, ageBand: "under16" }))!.games.some(game => game.slug === "test-drift")).toBe(false);
});

it("uses the first upright clip for a tile even when another was uploaded earlier", async () => {
  const { gameClip } = database.prisma;
  const clip = await gameClip.update({
    where: { id: "seed-clip-testorbit2-upright" }, data: { position: 1 },
  });
  await gameClip.create({ data: {
    gameId: clip.gameId, shape: clip.shape, position: 0, key: "clips/testorbit2/upright-0123456789abcdef.mp4",
    bytes: clip.bytes, contentType: clip.contentType, encodedAt: clip.encodedAt, ladder: clip.ladder,
    width: clip.width, height: clip.height, durationMs: clip.durationMs,
  } });
  const game = (await read(null))!.games.find(game => game.slug === "test-orbit-hop");
  expect(game?.poster).toBe("/media/clips/testorbit2/mp4/upright-0123456789abcdef/poster.jpg");
});

it("only counts visitors and redirects only to public adult links", async () => {
  const db = database.prisma;
  const counts = () => db.makerPage.findUniqueOrThrow({ where: { handle }, select: {
    views: true, links: { where: { id: "seed-link-link" }, select: { taps: true } },
  } });
  const before = await counts();
  const me = { ...visitor, userId: owner };
  expect((await read(me))?.own).toBe(true);
  expect(await tap(me)).toBe("https://pixel.example/");
  expect(await counts()).toEqual(before);
  expect((await read(null))?.details?.social).toHaveLength(1);
  expect(await tap(null)).toBe("https://pixel.example/");
  expect(await counts()).toEqual({ views: before.views + 1, links: [{ taps: before.links[0]!.taps + 1 }] });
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
  const editor = pageEditor(id, files, editorRepository(id, db));
  expect((await editor.handle("feed"))?.suggestions).toHaveLength(3);
  expect((await editor.handle(handle))?.suggestions).toHaveLength(3);
  expect(await editor.handle("new.moss")).toBeNull();
  expect(await editor.name("Moss")).toBeNull();
  expect(await editor.oneLine("A short line")).toBeNull();
  expect(await editor.theme(2)).toBeNull();
  expect(await editor.theme(999)).toBeTruthy();
  expect(await editor.photo({ bytes: new Uint8Array([255, 216, 255]), contentType: "image/jpeg" })).toBeNull();
  expect(await editor.putBack()).toBe(true);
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
