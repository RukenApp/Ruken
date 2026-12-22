import { afterEach, beforeEach, expect, it as test } from "bun:test";
import { readFileSync } from "node:fs";
import { makerPage, mediaAccess, outgoing, pageEditor, refuseHeld, showHeld } from "../../../src/features/profiles/profiles.ts";
import { editorRepository, profileRepository } from "../../../src/features/profiles/repository.ts";
import type { Press } from "../../../src/features/record/record.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker, UNSAFE_TEST_HOST, type LinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakePictureChecker, createOffPictureChecker, type Finding, type PictureChecker } from "../../../src/lib/server/picture-check.ts";
import { GET as openLink } from "../../../src/routes/out/[link]/+server.ts";
import { GET, HEAD } from "../../../src/routes/media/[...key]/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase;
let db: TestDatabase["prisma"];
let files: MemoryFileStore;
const clock = new TestClock("2026-12-22T12:00:00Z");
const now = new Date(clock.epochMs());
const press: Press = { actorId: "checker", job: "checker", why: "Looked", doneAlone: true };
const me = { userId: "member", ageBand: "adult" } as const;
const jpeg = { bytes: new Uint8Array([255, 216, 255]), contentType: "image/jpeg" };
const seeded = (name: string) => ({ bytes: new Uint8Array(readFileSync(`tests/support/pictures/${name}.png`)), contentType: "image/png" });
const fine: Finding = { verdict: "fine", sure: 97, saw: "", costMicros: 0 };
const kinds = ["photo", "banner"] as const;
type Kind = typeof kinds[number];

function it(title: string, body: () => Promise<void>) {
  test(title, async () => {
    const run = databasePerRequest(() => db, () => {});
    await run({ event: {} as never, resolve: async () => { await body(); return new Response(); } });
  }, 60_000);
}
const edit = (pictures: PictureChecker = createFakePictureChecker(), store = files) =>
  pageEditor("member", store, { pictures, links: createFakeLinkChecker() }, editorRepository("member", db, clock));
const checker = (check: PictureChecker["check"]): PictureChecker => ({ name: "vendor", check });
const off = createOffPictureChecker();
const page = (viewer: typeof me | null) => makerPage("member", viewer, clock, profileRepository(clock, db));
const check = (kind: Kind) => db.mediaCheck.findFirstOrThrow({ where: { kind, state: { not: "shown" } } });
async function up(kind: Kind) {
  const row = await db.makerPage.findUniqueOrThrow({ where: { userId: "member" }, include: { extra: true } });
  return kind === "photo" ? row.photoKey : row.extra?.bannerKey ?? null;
}
async function serve(key: string, userId: string | null, method = GET, headers: Record<string, string> = {}) {
  const answer = await method({ request: new Request("https://example.test/media/" + key, { headers, method: method === HEAD ? "HEAD" : "GET" }),
    params: { key }, locals: { viewer: userId ? { userId, isStaff: userId === "checker" } : null, root: { files } } } as never);
  return [answer.status, answer.headers.get("cache-control"), answer.headers.get("vary")];
}

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  files = new MemoryFileStore();
  await db.user.createMany({ data: ["checker", "member", "other"].map(id => ({
    id, name: "Name of " + id, email: id + "@example.test", adultOn: new Date("2000-01-01") })) });
  await db.makerPage.create({ data: { userId: "member", handle: "member", name: "Member", listed: true } });
}, 60_000);
afterEach(async () => { await database?.stop(); });

it("puts a fine picture up in the upload, keeps a line of the check and deletes the old file", async () => {
  for (const kind of kinds) {
    expect(await edit()[kind](jpeg)).toBeNull();
    const first = await up(kind);
    expect(await edit()[kind](jpeg)).toBeNull();
    const second = await up(kind);
    expect(second).not.toBe(first);
    expect(files.keys().filter(key => key === first || key === second)).toEqual([second!]);
    const { id, aiCallId, ...row } = await db.mediaCheck.findFirstOrThrow({ where: { kind } });
    expect(row).toEqual({ ownerId: "member", kind, key: second!, state: "shown", why: null, at: now, decidedAt: now, decidedById: null });
    expect(await db.aiCall.findUniqueOrThrow({ where: { id: aiCallId! }, omit: { id: true } })).toEqual({ at: now, port: "pictures", adapter: "fake",
      purpose: kind, subjectKind: kind, subjectId: id, verdict: "fine", sure: 97, costMicros: 0n, askedById: null, question: null, answer: null });
    expect(await serve(second!, null)).toEqual([200, "public, max-age=31536000, immutable", null]);
  }
  expect(await db.mediaCheck.count()).toBe(2);
  expect(await db.aiCall.count()).toBe(4);
  expect(await db.moderationNotice.count()).toBe(0);
  expect((await page(me))?.details?.checks).toEqual({ photo: null, banner: null });
});

it("holds anything but fine, and the upload still succeeds with the old picture up", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    const old = await up(kind);
    for (const [pictures, upload, why] of [
      [off, jpeg, null], [createFakePictureChecker(), seeded("refused"), "seeded_refused"], [createFakePictureChecker(), seeded("unsure"), "seeded_unsure"],
      [checker(async () => { throw new Error("down"); }), jpeg, "slow"], [checker(async () => ({}) as Finding), jpeg, "slow"],
    ] as const) {
      expect(await edit(pictures)[kind](upload)).toBeNull();
      expect(await up(kind)).toBe(old);
      const row = await check(kind);
      expect(row).toMatchObject({ state: "held", why, decidedAt: null, decidedById: null });
      expect(row.aiCallId).toBeTruthy();
      expect(files.keys().toSorted()).toContain(row.key);
      expect(await serve(old!, null)).toEqual([200, "public, max-age=31536000, immutable", null]);
    }
    expect(await db.mediaCheck.count({ where: { kind } })).toBe(2);
  }
  expect(files.keys()).toHaveLength(4);
});

it("lets a slow check go at 5 seconds and holds the picture", async () => {
  const began = performance.now();
  expect(await edit(checker(() => new Promise(() => {}))).photo(jpeg)).toBeNull();
  expect(performance.now() - began).toBeWithin(4_900, 8_000);
  expect(await check("photo")).toMatchObject({ state: "held", why: "slow" });
});

it("hides a held picture from everyone but its owner, at every way in", async () => {
  await edit()["photo"](jpeg);
  const old = await up("photo");
  await edit(off).photo(jpeg);
  await edit(off).banner(jpeg);
  const { key, id } = await check("photo");
  for (const state of ["held", "checking"] as const) {
    await db.mediaCheck.update({ where: { id }, data: { state } });
    for (const [method, headers, status] of [
      [GET, {}, 200], [HEAD, {}, 200], [GET, { range: "bytes=0-1" }, 206], [GET, { "if-none-match": (await files.head(key))!.etag }, 304],
    ] as const) {
      expect(await serve(key, "member", method, headers)).toEqual([status, "private, no-store", "Cookie"]);
      // A member's own `isStaff` is not a staff session.
      for (const viewer of [null, "other", "checker"]) expect(await serve(key, viewer, method, headers)).toEqual([404, "no-store", null]);
    }
    expect([await mediaAccess(key, null, true), await mediaAccess(key, "other", false), await mediaAccess(old!, null, false)]).toEqual(["private", null, "public"]);
    const mine = await page(me);
    expect(mine?.details).toMatchObject({ photo: "/media/" + key, checks: { photo: { state: "held" }, banner: { state: "held" } } });
    for (const viewer of [null, { userId: "other", ageBand: "adult" } as const]) {
      const theirs = await makerPage("member", viewer, clock, profileRepository(clock, db));
      expect(theirs?.details).toMatchObject({ photo: "/media/" + old, banner: null });
      expect(JSON.stringify(theirs)).not.toContain(key);
      expect(theirs?.details).not.toHaveProperty("checks");
    }
  }
  const { photoKey, bannerKey, own } = await edit().read();
  expect([photoKey, bannerKey, own.photo]).toEqual([old, null, "/media/" + key]);
});

it("shows a held picture when a person lets it in, with a line, a notice and the old file gone after", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    const old = await up(kind);
    await edit(off)[kind](jpeg);
    const { id, key, aiCallId } = await check(kind);
    const seen: (string | null)[] = [];
    const store = Object.assign(new MemoryFileStore(), { delete: async (gone: string) => { seen.push(gone, await up(kind)); } });
    expect(await showHeld(id, press, store, clock)).toBe(true);
    // The page had the new picture before the old file went.
    expect(seen).toEqual([old, key]);
    expect(await db.mediaCheck.findMany({ where: { kind } })).toMatchObject([{ id, state: "shown", decidedAt: now, decidedById: "checker", why: null }]);
    expect(await db.staffRecord.findFirstOrThrow({ where: { subjectId: id }, omit: { id: true } })).toEqual({ at: now, actor: "person", actorId: "checker",
      job: "checker", action: "held.show", room: "held", subjectKind: kind, subjectId: id, why: "Looked", doneAlone: true, aiCallId, detail: null });
    expect(await serve(key, null)).toEqual([200, "public, max-age=31536000, immutable", null]);
    // Too late to decide again.
    expect(await showHeld(id, press, files, clock)).toBe(false);
    expect(await refuseHeld(id, "other", press, files, clock)).toBe(false);
  }
  expect(await showHeld("nothing", press, files, clock)).toBe(false);
  expect(await db.moderationNotice.findMany({ select: { userId: true, kind: true, reason: true } }))
    .toEqual(kinds.map(() => ({ userId: "member", kind: "picture_back", reason: null })));
  expect(await db.staffRecord.count()).toBe(2);
});

it("keeps a refused picture out, tells its owner why and deletes its file, and the old one stays", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    const old = await up(kind);
    await edit(off)[kind](jpeg);
    const { id, key } = await check(kind);
    expect(await refuseHeld(id, "copied", press, files, clock)).toBe(true);
    expect(await up(kind)).toBe(old);
    expect(files.keys()).toContain(old!);
    expect(files.keys()).not.toContain(key);
    expect(await db.mediaCheck.findUniqueOrThrow({ where: { id } })).toMatchObject({ state: "refused", why: "copied", decidedById: "checker" });
    expect(await db.staffRecord.findFirstOrThrow({ where: { subjectId: id } })).toMatchObject({ action: "held.keep_out", detail: { reason: "copied" } });
    expect((await page(me))?.details).toMatchObject({ [kind]: "/media/" + old, checks: { [kind]: { state: "refused", reason: "copied" } } });
    expect(await serve(key, null)).toEqual([404, "no-store", null]);
    // Another picture takes the refusal away.
    await edit()[kind](jpeg);
    expect((await page(me))?.details?.checks?.[kind]).toBeNull();
  }
  expect(await db.moderationNotice.findMany({ select: { kind: true, reason: true } }))
    .toEqual(kinds.map(() => ({ kind: "picture_refused", reason: "copied" })));
});

it("changes nothing when the decision's line is refused", async () => {
  await edit(off).photo(jpeg);
  const { id, key } = await check("photo");
  const bad = { ...press, why: "a".repeat(501) };
  await expect(showHeld(id, bad, files, clock)).rejects.toThrow();
  await expect(refuseHeld(id, "other", bad, files, clock)).rejects.toThrow();
  expect(await check("photo")).toMatchObject({ state: "held", key });
  expect([await up("photo"), files.keys(), await db.moderationNotice.count()]).toEqual([null, [key], 0]);
});

it("leaves one waiting and no spare file when two are sent at once", async () => {
  for (const kind of kinds) {
    for (let round = 0; round < 3; round++) await Promise.all([edit(off)[kind](jpeg), edit(off)[kind](jpeg), edit(off)[kind](jpeg)]);
    const waiting = await db.mediaCheck.findMany({ where: { kind } });
    expect(waiting).toMatchObject([{ state: "held" }]);
    expect(files.keys().filter(key => key.startsWith(kind === "photo" ? "photos/" : "pages/"))).toEqual([waiting[0]!.key]);
    await Promise.all([edit()[kind](jpeg), edit()[kind](jpeg), edit(off)[kind](jpeg)]);
    const keys = [await up(kind), ...(await db.mediaCheck.findMany({ where: { kind, state: "held" } })).map(row => row.key)].filter(Boolean);
    expect(files.keys().filter(key => key.startsWith(kind === "photo" ? "photos/" : "pages/")).toSorted()).toEqual(keys.toSorted() as string[]);
    expect(await db.mediaCheck.count({ where: { kind, state: { in: ["checking", "refused"] } } })).toBe(0);
  }
});

it("lets the newer upload win over a check that answers late", async () => {
  let answer: (found: Finding) => void = () => {};
  let asked = () => {};
  const asking = new Promise<void>(resolve => { asked = resolve; });
  const slow = edit(checker(() => { asked(); return new Promise(resolve => { answer = resolve; }); })).photo(jpeg);
  await asking;
  await edit(off).photo(jpeg);
  const { key } = await check("photo");
  answer(fine);
  expect(await slow).toBeNull();
  expect([await up("photo"), files.keys(), await db.aiCall.count()]).toEqual([null, [key], 2]);
});

it("keeps one picture and no spare file when a person decides while another is sent", async () => {
  for (const kind of kinds) for (let round = 0; round < 4; round++) {
    await edit(off)[kind](jpeg);
    const { id } = await check(kind);
    const [decided] = await Promise.all([round % 2 ? showHeld(id, press, files, clock) : refuseHeld(id, "other", press, files, clock), edit(off)[kind](jpeg)]);
    const waiting = await check(kind);
    expect(waiting).toMatchObject({ state: "held" });
    expect(waiting.id).not.toBe(id);
    const kept = [await up(kind), waiting.key].filter(key => key !== null);
    expect(files.keys().filter(key => key.startsWith(kind === "photo" ? "photos/" : "pages/")).toSorted()).toEqual(kept.toSorted());
    expect(await db.staffRecord.count({ where: { subjectId: id } })).toBe(Number(decided));
  }
});

it("takes off the picture that is up and the one that waits", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    await edit(off)[kind](jpeg);
    expect(await edit()[kind](null)).toBeNull();
    expect([await up(kind), files.keys(), await db.mediaCheck.count()]).toEqual([null, [], 0]);
  }
});

it("never serves a replaced picture while its file is being deleted, and tries again next time", async () => {
  await edit(off).photo(jpeg);
  const { key } = await check("photo");
  const stuck = files.delete.bind(files);
  files.delete = async () => { throw new Error("storage is down"); };
  await expect(edit(off).photo(jpeg)).rejects.toThrow("storage is down");
  files.delete = stuck;
  expect(files.keys()).toContain(key);
  expect(await serve(key, null)).toEqual([404, "no-store", null]);
  expect((await page(me))?.details?.checks?.photo).toEqual({ state: "held" });
  await edit(off).photo(jpeg);
  expect(files.keys()).toEqual([(await check("photo")).key]);
});

it("leaves no file when the row can't be written", async () => {
  const rows = { ...editorRepository("member", db, clock), addPicture: async () => { throw new Error("database is down"); } };
  await expect(pageEditor("member", files, { pictures: off, links: createFakeLinkChecker() }, rows).photo(jpeg)).rejects.toThrow("database is down");
  expect(files.keys()).toEqual([]);
});

it("shows a picture that was up before there were checks exactly as before", async () => {
  const photoKey = "photos/0123456789abcdef.jpg", bannerKey = "pages/banners/0123456789abcdef.jpg";
  for (const key of [photoKey, bannerKey]) await files.put(key, jpeg.bytes);
  await db.makerPage.update({ where: { userId: "member" }, data: { photoKey, extra: { create: { bannerKey, changedAt: now } } } });
  for (const viewer of [me, null]) expect((await page(viewer))?.details).toMatchObject({ photo: "/media/" + photoKey, banner: "/media/" + bannerKey });
  for (const key of [photoKey, bannerKey]) expect(await serve(key, null)).toEqual([200, "public, max-age=31536000, immutable", null]);
  expect(await db.mediaCheck.count()).toBe(0);
});

const good = "https://example.org/", short = "https://bit.ly/fern";
const fake = createFakeLinkChecker();
const linkEditor = (links: LinkChecker = fake) => pageEditor("member", files, { pictures: off, links }, editorRepository("member", db, clock));
const input = (url: string, title = "My site") => ({ title, url, kind: "link" as const });
const linkCheck = () => db.mediaCheck.findFirstOrThrow({ where: { kind: "link" } });
const onPage = async (viewer: typeof me | null) => (await page(viewer))!.details!.links;
const opens = (id: string, viewer: typeof me | null) => outgoing(id, viewer, clock, profileRepository(clock, db));
const asks = () => db.aiCall.count({ where: { port: "links" } });
async function addLink(url: string, links = fake) {
  expect(await linkEditor(links).link(input(url))).toBeNull();
  return (await db.pageLink.findFirstOrThrow()).id;
}

it("shows a fine link at once, and keeps a line of the check", async () => {
  const id = await addLink(good);
  const { id: checkId, aiCallId, ...row } = await linkCheck();
  expect(row).toEqual({ ownerId: "member", kind: "link", key: id, state: "shown", why: null, at: now, decidedAt: now, decidedById: null });
  expect(await db.aiCall.findUniqueOrThrow({ where: { id: aiCallId! } })).toMatchObject({ port: "links", adapter: "fake", purpose: "link",
    subjectKind: "link", subjectId: checkId, verdict: "fine" });
  for (const viewer of [me, null]) {
    expect(await onPage(viewer)).toEqual([{ id, title: "My site", gameOn: null }]);
    expect(await opens(id, viewer)).toBe(good);
  }
});

it("leaves a link that isn't fine off the page for everyone but its owner, and opens it for nobody", async () => {
  const broken: LinkChecker = { name: "vendor", check: async () => { throw new Error("down"); } };
  for (const [url, links] of [[short, fake], [`https://${UNSAFE_TEST_HOST}/`, fake], [good, broken]] as const) {
    const id = await addLink(url, links);
    for (const state of ["held", "checking"] as const) {
      await db.mediaCheck.updateMany({ data: { state } });
      expect(await onPage(me)).toEqual([{ id, title: "My site", gameOn: null, check: { state: "held" } }]);
      expect(await onPage(null)).toEqual([]);
      expect(JSON.stringify(await page(null))).not.toContain(id);
      for (const viewer of [me, null]) {
        expect(await opens(id, viewer)).toBeNull();
        const answer = await openLink({ params: { link: id }, locals: { viewer } } as never);
        expect([answer.status, answer.headers.get("location")]).toEqual([404, null]);
      }
    }
    expect((await linkEditor().read()).links).toMatchObject([{ id, check: { state: "held" } }]);
    expect(await linkEditor().remove(id)).toBeNull();
    expect(await db.mediaCheck.count()).toBe(0);
  }
  expect((await db.pageLink.count())).toBe(0);
});

it("lets a held link in, or keeps it out and says why, with no file touched", async () => {
  await files.put("photos/0123456789abcdef.jpg", jpeg.bytes);
  const id = await addLink(short);
  const { id: checkId } = await linkCheck();
  expect(await showHeld(checkId, press, files, clock)).toBe(true);
  expect([await opens(id, null), await onPage(null)]).toEqual([short, [{ id, title: "My site", gameOn: null }]]);
  await linkEditor().link(input("https://tinyurl.com/fern"), id);
  const next = await linkCheck();
  expect(await refuseHeld(next.id, "scam", press, files, clock)).toBe(true);
  expect(await opens(id, null)).toBeNull();
  expect(await onPage(null)).toEqual([]);
  expect(await onPage(me)).toMatchObject([{ id, check: { state: "refused", reason: "scam" } }]);
  expect(await db.moderationNotice.findMany({ select: { kind: true, reason: true }, orderBy: { kind: "asc" } }))
    .toEqual(expect.arrayContaining([{ kind: "link_back", reason: null }, { kind: "link_refused", reason: "scam" }]));
  expect(await db.staffRecord.findMany({ select: { action: true, subjectKind: true, subjectId: true }, orderBy: { action: "asc" } })).toEqual([
    { action: "held.keep_out", subjectKind: "link", subjectId: next.id }, { action: "held.show", subjectKind: "link", subjectId: checkId }]);
  expect(files.keys()).toEqual(["photos/0123456789abcdef.jpg"]);
});

it("checks an address again only when it changes, and drops a decision about the old one", async () => {
  const id = await addLink(short);
  const first = await linkCheck();
  await linkEditor().link(input(short, "New name"), id);
  await linkEditor().hidden(id, true);
  await linkEditor().hidden(id, false);
  await linkEditor().move(id, "down");
  expect(await linkCheck()).toEqual(first);
  expect(await asks()).toBe(1);
  await linkEditor().link(input("https://tinyurl.com/fern"), id);
  expect((await linkCheck()).id).not.toBe(first.id);
  // The person was looking at the address before.
  expect(await showHeld(first.id, press, files, clock)).toBe(false);
  expect(await opens(id, null)).toBeNull();
  await linkEditor().link(input(good), id);
  expect([await opens(id, null), await db.mediaCheck.count(), await asks()]).toEqual([good, 1, 3]);
});

it("never lets a late answer about one address show another", async () => {
  const id = await addLink(good);
  let answer: (found: Finding) => void = () => {};
  let asked = () => {};
  const asking = new Promise<void>(resolve => { asked = resolve; });
  const late = linkEditor({ name: "vendor", check: () => { asked(); return new Promise(resolve => { answer = resolve; }); } }).link(input("https://example.com/"), id);
  await asking;
  expect(await opens(id, null)).toBeNull();
  await linkEditor().link(input(short), id);
  answer(fine);
  expect(await late).toBeNull();
  expect([await opens(id, null), (await linkCheck()).state, await db.mediaCheck.count()]).toEqual([null, "held", 1]);
  for (let round = 0; round < 4; round++) {
    await Promise.all([linkEditor().link(input(short), id), linkEditor().link(input(good), id)]);
    const { url } = await db.pageLink.findUniqueOrThrow({ where: { id } });
    expect([(await linkCheck()).state, await db.mediaCheck.count()]).toEqual([url === good ? "shown" : "held", 1]);
  }
});

it("leaves links that were there before there were checks as they are until their address changes", async () => {
  const { id: pageId } = await db.makerPage.findUniqueOrThrow({ where: { userId: "member" } });
  const { id } = await db.pageLink.create({ data: { pageId, ...input(short), position: 0 } });
  await linkEditor().link(input(short, "New name"), id);
  await linkEditor().move(id, "up");
  for (const viewer of [me, null]) {
    expect(await onPage(viewer)).toEqual([{ id, title: "New name", gameOn: null }]);
    expect(await opens(id, viewer)).toBe(short);
  }
  expect([await db.mediaCheck.count(), await asks()]).toEqual([0, 0]);
  await linkEditor().link(input("https://tinyurl.com/fern"), id);
  expect(await onPage(null)).toEqual([]);
});

it("changes, removes and checks only your own links", async () => {
  const id = await addLink(short);
  await db.makerPage.create({ data: { userId: "other", handle: "other", name: "Other" } });
  const other = pageEditor("other", files, { pictures: off, links: fake }, editorRepository("other", db, clock));
  for (const refused of [await other.link(input(good), id), await other.remove(id), await other.hidden(id, true), await other.move(id, "up")])
    expect(refused).toBeTruthy();
  expect(await linkCheck()).toMatchObject({ ownerId: "member", state: "held", key: id });
  expect(await asks()).toBe(1);
});
