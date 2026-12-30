import { afterEach, beforeEach, expect, it as test, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { readFileSync } from "node:fs";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import {
  makerPage,
  mediaAccess,
  outgoing,
  pageEditor,
  refuseHeld,
  showHeld,
} from "../../../src/features/profiles/profiles.ts";
import { editorRepository, profileRepository } from "../../../src/features/profiles/repository.ts";
import type { Decider } from "../../../src/features/actions/actions.ts";
import { r2FileStore, type R2Bucket } from "../../../src/lib/files/r2-store.ts";
import type { FileStore } from "../../../src/lib/files/store.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker, UNSAFE_TEST_HOST, type LinkChecker } from "../../../src/lib/server/link-check.ts";
import { createOffLooker } from "../../../src/lib/server/looker.ts";
import {
  createFakePictureChecker,
  createOffPictureChecker,
  type Finding,
  type PictureChecker,
} from "../../../src/lib/server/picture-check.ts";
import { load as studio } from "../../../src/routes/make/+page.server.ts";
import { PUT as sendBanner } from "../../../src/routes/api/make/page/banner/+server.ts";
import { actions } from "../../../src/routes/make/page/[room]/+page.server.ts";
import { GET as openLink } from "../../../src/routes/out/[link]/+server.ts";
import { GET, HEAD } from "../../../src/routes/media/[...key]/+server.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { cameraNotes, JFIF, join, jpegFile, PLACE, segment } from "../../support/picture-files.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { holdingPictures } from "../../support/holding-pictures.ts";

let database: TestDatabase;
let db: TestDatabase["prisma"];
let files: MemoryFileStore;
const clock = new TestClock("2026-12-22T12:00:00Z");
const now = new Date(clock.epochMs());
const press: Decider = { ...pressBy("checker"), why: "Looked" };
const me = { userId: "member", ageBand: "adult" } as const;
const jpeg = { bytes: jpegFile(), contentType: "image/jpeg" };
const seeded = (name: string) => ({
  bytes: new Uint8Array(readFileSync(`tests/support/pictures/${name}.png`)),
  contentType: "image/png",
});
const fine: Finding = { verdict: "fine", sure: 97, saw: "" };
const kinds = ["photo", "banner"] as const;
/** How a browser keeps one that is up. */
const KEPT = "public, max-age=31536000, immutable";
type Kind = (typeof kinds)[number];

function it(title: string, body: () => Promise<void>) {
  test(
    title,
    async () => {
      const run = databasePerRequest(
        () => db,
        () => {},
      );
      await run({
        event: {} as never,
        resolve: async () => {
          await body();
          return new Response();
        },
      });
    },
    60_000,
  );
}
const edit = (pictures: PictureChecker = createFakePictureChecker(), store: FileStore = files) =>
  pageEditor("member", store, { pictures, links: createFakeLinkChecker() }, editorRepository("member", db, clock));
const checker = (check: PictureChecker["check"]): PictureChecker => ({ name: "fake", check });
const holds = holdingPictures;
const page = (viewer: typeof me | null) => makerPage("member", viewer, clock, profileRepository(clock, db));
const check = (kind: Kind) =>
  db.mediaCheck.findFirstOrThrow({ where: { kind, state: { not: "shown" } }, orderBy: { at: "desc" } });
async function up(kind: Kind) {
  const row = await db.makerPage.findUniqueOrThrow({ where: { userId: "member" }, include: { extra: true } });
  return kind === "photo" ? row.photoKey : (row.extra?.bannerKey ?? null);
}
async function serve(key: string, userId: string | null, method = GET, headers: Record<string, string> = {}) {
  const answer = await method({
    request: new Request("https://example.test/media/" + key, { headers, method: method === HEAD ? "HEAD" : "GET" }),
    params: { key },
    locals: {
      viewer: userId ? { userId, isStaff: userId === "checker" } : null,
      root: { files, looks: { postLockSince: null } },
    },
  } as never);
  return [answer.status, answer.headers.get("cache-control"), answer.headers.get("vary")];
}

beforeEach(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  files = new MemoryFileStore();
  await db.user.createMany({
    data: ["checker", "member", "other"].map(id => ({
      id,
      name: "Name of " + id,
      email: id + "@example.test",
      adultOn: new Date("2000-01-01"),
    })),
  });
  await db.makerPage.create({ data: { userId: "member", handle: "member", name: "Member", listed: true } });
}, 60_000);
afterEach(async () => {
  await database?.stop();
});

it("puts a fine picture up in the upload, keeps a line of the check and deletes the old file", async () => {
  for (const kind of kinds) {
    expect(await edit()[kind](jpeg)).toBeNull();
    const first = await up(kind);
    expect(await edit()[kind](jpeg)).toBeNull();
    const second = await up(kind);
    expect(second).not.toBe(first);
    expect(files.keys().filter(key => key === first || key === second)).toEqual([second!]);
    const { id, aiCallId, ...row } = await db.mediaCheck.findFirstOrThrow({ where: { kind } });
    expect(row).toEqual({
      ownerId: "member",
      kind,
      key: second!,
      state: "shown",
      why: null,
      at: now,
      decidedAt: now,
      decidedById: null,
    });
    expect(await db.aiCall.findUniqueOrThrow({ where: { id: aiCallId! }, omit: { id: true } })).toEqual({
      at: now,
      port: "pictures",
      adapter: "fake",
      purpose: kind,
      subjectKind: kind,
      subjectId: id,
      verdict: "fine",
      sure: 97,
      costMicros: 0n,
      askedById: null,
      question: null,
      answer: null,
    });
    expect(await serve(second!, null)).toEqual([200, KEPT, null]);
  }
  expect(await db.mediaCheck.count()).toBe(2);
  expect(await db.aiCall.count()).toBe(4);
  expect(await db.moderationNotice.count()).toBe(0);
  expect((await page(me))?.details?.checks).toEqual({ photo: null, banner: null });
});

it("cleans a photo and a banner sent through the page's own editor, and checks the very file it stores", async () => {
  const bytes = jpegFile({ before: [JFIF, segment(0xe1, join("Exif\0\0", cameraNotes(1))), segment(0xfe, PLACE)] });
  const seen: Uint8Array[] = [];
  const pictures = checker(async picture => {
    seen.push(picture.bytes);
    return fine;
  });
  const url = new URL("https://example.test/make/page/photo"),
    headers = { origin: url.origin };
  const send = (body: Uint8Array<ArrayBuffer>) => {
    const form = new FormData();
    form.set("photo", new File([body], "photo.jpg", { type: "image/jpeg" }));
    const common = {
      url,
      params: { room: "photo" },
      cookies: { get: () => "en" },
      locals: {
        viewer: { userId: "member", handle: "member" },
        root: { files, pictures, links: createFakeLinkChecker(), looker: createOffLooker(), runInBackground: () => {} },
      },
    };
    return {
      photo: async () =>
        actions.default!({ ...common, request: new Request(url, { method: "POST", headers, body: form }) } as never),
      banner: async () =>
        sendBanner({
          ...common,
          request: new Request(url, {
            method: "PUT",
            body,
            headers: { ...headers, "content-type": "image/jpeg", "content-length": String(body.length) },
          }),
        } as never),
    };
  };
  // Cut before its pixels.
  const cut = bytes.slice(0, 60);
  expect(await send(cut).photo()).toMatchObject({
    status: 400,
    data: { problem: expect.stringContaining("doesn't look like a picture") },
  });
  expect((await send(cut).banner()).status).toBe(400);
  expect([files.keys(), await db.mediaCheck.count(), seen]).toEqual([[], 0, []]);
  await expect(send(bytes).photo()).rejects.toMatchObject({ status: 303 });
  expect((await send(bytes).banner()).status).toBe(204);
  expect(seen).toEqual([jpegFile(), jpegFile()]);
  for (const kind of kinds)
    expect(new Uint8Array(await new Response((await files.get((await up(kind))!))!.body).arrayBuffer())).toEqual(
      jpegFile(),
    );
});

it("puts every picture up at once while there is no picture service", async () => {
  for (const kind of kinds)
    for (const upload of [jpeg, seeded("refused")]) {
      expect(await edit(createOffPictureChecker())[kind](upload)).toBeNull();
      const key = (await up(kind))!;
      expect(await db.mediaCheck.findMany({ where: { kind } })).toMatchObject([
        { key, state: "shown", decidedById: null },
      ]);
      expect(await serve(key, null)).toEqual([200, KEPT, null]);
    }
});

it("holds anything but fine, and the upload still succeeds with the old picture up", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    const old = await up(kind);
    for (const [pictures, upload, why] of [
      [holds, jpeg, null],
      [createFakePictureChecker(), seeded("refused"), "seeded_refused"],
      [createFakePictureChecker(), seeded("unsure"), "seeded_unsure"],
      [
        checker(async () => {
          throw new Error("down");
        }),
        jpeg,
        "slow",
      ],
      [checker(async () => ({}) as Finding), jpeg, "slow"],
    ] as const) {
      expect(await edit(pictures)[kind](upload)).toBeNull();
      expect(await up(kind)).toBe(old);
      const row = await check(kind);
      expect(row).toMatchObject({ state: "held", why, decidedAt: null, decidedById: null });
      expect(row.aiCallId).toBeTruthy();
      expect(files.keys().toSorted()).toContain(row.key);
      expect(await serve(old!, null)).toEqual([200, KEPT, null]);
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
  await edit().photo(jpeg);
  const old = await up("photo");
  await edit(holds).photo(jpeg);
  await edit(holds).banner(jpeg);
  const { key, id } = await check("photo");
  for (const state of ["held", "checking"] as const) {
    await db.mediaCheck.update({ where: { id }, data: { state } });
    for (const [method, headers, status] of [
      [GET, {}, 200],
      [HEAD, {}, 200],
      [GET, { range: "bytes=0-1" }, 206],
      [GET, { "if-none-match": (await files.head(key))!.etag }, 304],
    ] as const) {
      expect(await serve(key, "member", method, headers)).toEqual([status, "private, no-store", "Cookie"]);
      // A member's own `isStaff` is not a staff session.
      for (const viewer of [null, "other", "checker"])
        expect(await serve(key, viewer, method, headers)).toEqual([404, "no-store", null]);
    }
    expect([
      await mediaAccess(key, null, true),
      await mediaAccess(key, "other", false),
      await mediaAccess(old!, null, false),
    ]).toEqual(["private", null, "public"]);
    const mine = await page(me);
    expect(mine?.details).toMatchObject({
      photo: "/media/" + key,
      checks: { photo: { state: "held" }, banner: { state: "held" } },
    });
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
    await edit(holds)[kind](jpeg);
    const { id, key, aiCallId } = await check(kind);
    const seen: (string | null)[] = [];
    const remove = files.delete.bind(files);
    files.delete = async gone => {
      seen.push(gone, await up(kind));
      await remove(gone);
    };
    expect(await showHeld(id, press, files, clock)).toBe("done");
    files.delete = remove;
    // The page had the new picture before the old file went.
    expect(seen).toEqual([old, key]);
    expect(await db.mediaCheck.findMany({ where: { kind } })).toMatchObject([
      { id, state: "shown", decidedAt: now, decidedById: "checker", why: null },
    ]);
    expect(await db.staffRecord.findFirstOrThrow({ where: { subjectId: id }, omit: { id: true } })).toEqual({
      at: now,
      actor: "person",
      actorId: "checker",
      job: "checker",
      action: "held.show",
      room: "held",
      subjectKind: kind,
      subjectId: id,
      why: "Looked",
      doneAlone: false,
      aiCallId,
      detail: null,
    });
    expect(await serve(key, null)).toEqual([200, KEPT, null]);
    // Too late to decide again.
    expect(await showHeld(id, press, files, clock)).toBe("gone");
    expect(await refuseHeld(id, "other", press, files, clock)).toBe("gone");
  }
  expect(await showHeld("nothing", press, files, clock)).toBe("gone");
  expect(await db.moderationNotice.findMany({ select: { userId: true, kind: true, reason: true } })).toEqual(
    kinds.map(() => ({ userId: "member", kind: "picture_back", reason: null })),
  );
  expect(await db.staffRecord.count()).toBe(2);
});

it("keeps a refused picture out, tells its owner why and deletes its file, and the old one stays", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    const old = await up(kind);
    await edit(holds)[kind](jpeg);
    const { id, key } = await check(kind);
    expect(await refuseHeld(id, "copied", press, files, clock)).toBe("done");
    expect(await up(kind)).toBe(old);
    expect(files.keys()).toContain(old!);
    expect(files.keys()).not.toContain(key);
    expect(await db.mediaCheck.findUniqueOrThrow({ where: { id } })).toMatchObject({
      state: "refused",
      why: "copied",
      decidedById: "checker",
    });
    expect(await db.staffRecord.findFirstOrThrow({ where: { subjectId: id } })).toMatchObject({
      action: "held.keep_out",
      detail: { reason: "copied" },
    });
    expect((await page(me))?.details).toMatchObject({
      [kind]: "/media/" + old,
      checks: { [kind]: { state: "refused", reason: "copied" } },
    });
    expect(await serve(key, null)).toEqual([404, "no-store", null]);
    // Another picture takes the refusal away.
    await edit()[kind](jpeg);
    expect((await page(me))?.details?.checks?.[kind]).toBeNull();
  }
  expect(await db.moderationNotice.findMany({ select: { kind: true, reason: true } })).toEqual(
    kinds.map(() => ({ kind: "picture_refused", reason: "copied" })),
  );
});

it("changes nothing when the decision's line is refused", async () => {
  await edit(holds).photo(jpeg);
  const { id, key } = await check("photo");
  const bad = { ...press, why: "a".repeat(501) };
  await expect(showHeld(id, bad, files, clock)).rejects.toThrow();
  await expect(refuseHeld(id, "other", bad, files, clock)).rejects.toThrow();
  expect(await check("photo")).toMatchObject({ state: "held", key });
  expect([await up("photo"), files.keys(), await db.moderationNotice.count()]).toEqual([null, [key], 0]);
});

it("leaves one waiting and no spare file when two are sent at once", async () => {
  for (const kind of kinds) {
    for (let round = 0; round < 3; round++)
      await Promise.all([edit(holds)[kind](jpeg), edit(holds)[kind](jpeg), edit(holds)[kind](jpeg)]);
    const waiting = await db.mediaCheck.findMany({ where: { kind } });
    expect(waiting).toMatchObject([{ state: "held" }]);
    expect(files.keys().filter(key => key.startsWith(kind === "photo" ? "photos/" : "pages/"))).toEqual([
      waiting[0]!.key,
    ]);
    await Promise.all([edit()[kind](jpeg), edit()[kind](jpeg), edit(holds)[kind](jpeg)]);
    const keys = [
      await up(kind),
      ...(await db.mediaCheck.findMany({ where: { kind, state: "held" } })).map(row => row.key),
    ].filter(Boolean);
    expect(
      files
        .keys()
        .filter(key => key.startsWith(kind === "photo" ? "photos/" : "pages/"))
        .toSorted(),
    ).toEqual(keys.toSorted() as string[]);
    expect(await db.mediaCheck.count({ where: { kind, state: { in: ["checking", "refused"] } } })).toBe(0);
  }
});

it("lets the newer upload win over a check that answers late", async () => {
  let answer: (found: Finding) => void = () => {};
  let asked = () => {};
  const asking = new Promise<void>(resolve => {
    asked = resolve;
  });
  const slow = edit(
    checker(() => {
      asked();
      return new Promise(resolve => {
        answer = resolve;
      });
    }),
  ).photo(jpeg);
  await asking;
  await edit(holds).photo(jpeg);
  const { key } = await check("photo");
  answer(fine);
  expect(await slow).toBeNull();
  expect([await up("photo"), files.keys(), await db.aiCall.count()]).toEqual([null, [key], 2]);
});

it("keeps one picture and no spare file when a person decides while another is sent", async () => {
  for (const kind of kinds)
    for (let round = 0; round < 4; round++) {
      await edit(holds)[kind](jpeg);
      const { id } = await check(kind);
      const [decided] = await Promise.all([
        round % 2 ? showHeld(id, press, files, clock) : refuseHeld(id, "other", press, files, clock),
        edit(holds)[kind](jpeg),
      ]);
      const waiting = await check(kind);
      expect(waiting).toMatchObject({ state: "held" });
      expect(waiting.id).not.toBe(id);
      const kept = [await up(kind), waiting.key].filter(key => key !== null);
      expect(
        files
          .keys()
          .filter(key => key.startsWith(kind === "photo" ? "photos/" : "pages/"))
          .toSorted(),
      ).toEqual(kept.toSorted());
      expect(await db.staffRecord.count({ where: { subjectId: id } })).toBe(Number(decided === "done"));
    }
});

it("takes off the picture that is up and the one that waits", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    await edit(holds)[kind](jpeg);
    expect(await edit()[kind](null)).toBeNull();
    expect([await up(kind), files.keys(), await db.mediaCheck.count()]).toEqual([null, [], 0]);
  }
});

it("never serves a replaced picture while its file is being deleted, and tries again next time", async () => {
  await edit(holds).photo(jpeg);
  const { key } = await check("photo");
  const stuck = files.delete.bind(files);
  files.delete = async () => {
    throw new Error("storage is down");
  };
  await expect(edit(holds).photo(jpeg)).rejects.toThrow("storage is down");
  files.delete = stuck;
  expect(files.keys()).toContain(key);
  expect(await serve(key, null)).toEqual([404, "no-store", null]);
  expect((await page(me))?.details?.checks?.photo).toEqual({ state: "held" });
  await edit(holds).photo(jpeg);
  expect(files.keys()).toEqual([(await check("photo")).key]);
});

it("leaves no file when the row can't be written", async () => {
  const rows = {
    ...editorRepository("member", db, clock),
    addPicture: async () => {
      throw new Error("database is down");
    },
  };
  await expect(
    pageEditor("member", files, { pictures: holds, links: createFakeLinkChecker() }, rows).photo(jpeg),
  ).rejects.toThrow("database is down");
  expect(files.keys()).toEqual([]);
});

it("shows a picture that was up before there were checks exactly as before", async () => {
  const photoKey = "photos/0123456789abcdef.jpg",
    bannerKey = "pages/banners/0123456789abcdef.jpg";
  for (const key of [photoKey, bannerKey]) await files.put(key, jpeg.bytes);
  await db.makerPage.update({
    where: { userId: "member" },
    data: { photoKey, extra: { create: { bannerKey, changedAt: now } } },
  });
  for (const viewer of [me, null])
    expect((await page(viewer))?.details).toMatchObject({ photo: "/media/" + photoKey, banner: "/media/" + bannerKey });
  for (const key of [photoKey, bannerKey]) expect(await serve(key, null)).toEqual([200, KEPT, null]);
  expect(await db.mediaCheck.count()).toBe(0);
});

const good = "https://example.org/",
  short = "https://bit.ly/fern";
const fake = createFakeLinkChecker();
const linkEditor = (links: LinkChecker = fake) =>
  pageEditor("member", files, { pictures: holds, links }, editorRepository("member", db, clock));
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
  expect(row).toEqual({
    ownerId: "member",
    kind: "link",
    key: id,
    state: "shown",
    why: null,
    at: now,
    decidedAt: now,
    decidedById: null,
  });
  expect(await db.aiCall.findUniqueOrThrow({ where: { id: aiCallId! } })).toMatchObject({
    port: "links",
    adapter: "fake",
    purpose: "link",
    subjectKind: "link",
    subjectId: checkId,
    verdict: "fine",
  });
  for (const viewer of [me, null]) {
    expect(await onPage(viewer)).toEqual([{ id, title: "My site", gameOn: null }]);
    expect(await opens(id, viewer)).toBe(good);
  }
});

it("leaves a link that isn't fine off the page for everyone but its owner, and opens it for nobody", async () => {
  const broken: LinkChecker = {
    name: "fake",
    check: async () => {
      throw new Error("down");
    },
  };
  for (const [url, links] of [
    [short, fake],
    [`https://${UNSAFE_TEST_HOST}/`, fake],
    [good, broken],
  ] as const) {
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
  expect(await db.pageLink.count()).toBe(0);
});

it("lets a held link in, or keeps it out and says why, with no file touched", async () => {
  await files.put("photos/0123456789abcdef.jpg", jpeg.bytes);
  const id = await addLink(short);
  const { id: checkId } = await linkCheck();
  expect(await showHeld(checkId, press, files, clock)).toBe("done");
  expect([await opens(id, null), await onPage(null)]).toEqual([short, [{ id, title: "My site", gameOn: null }]]);
  await linkEditor().link(input("https://tinyurl.com/fern"), id);
  const next = await linkCheck();
  expect(await refuseHeld(next.id, "scam", press, files, clock)).toBe("done");
  expect(await opens(id, null)).toBeNull();
  expect(await onPage(null)).toEqual([]);
  expect(await onPage(me)).toMatchObject([{ id, check: { state: "refused", reason: "scam" } }]);
  expect(
    await db.moderationNotice.findMany({ select: { kind: true, reason: true }, orderBy: { kind: "asc" } }),
  ).toEqual(
    expect.arrayContaining([
      { kind: "link_back", reason: null },
      { kind: "link_refused", reason: "scam" },
    ]),
  );
  expect(
    await db.staffRecord.findMany({
      select: { action: true, subjectKind: true, subjectId: true },
      orderBy: { action: "asc" },
    }),
  ).toEqual([
    { action: "held.keep_out", subjectKind: "link", subjectId: next.id },
    { action: "held.show", subjectKind: "link", subjectId: checkId },
  ]);
  expect(files.keys()).toEqual(["photos/0123456789abcdef.jpg"]);
});

it("checks an address again only when it changes, and drops a decision about the old one", async () => {
  const id = await addLink(short);
  const read = await linkCheck();
  await linkEditor().link(input(short, "New name"), id);
  await linkEditor().hidden(id, true);
  await linkEditor().hidden(id, false);
  await linkEditor().move(id, "down");
  const first = await linkCheck();
  expect(first).toEqual({ ...read, id: first.id });
  expect(await asks()).toBe(1);
  // Whoever has the old title in front of them can't let the new one show.
  expect(await showHeld(read.id, press, files, clock)).toBe("gone");
  await linkEditor().link(input("https://tinyurl.com/fern"), id);
  expect((await linkCheck()).id).not.toBe(first.id);
  // The person was looking at the address before.
  expect(await showHeld(first.id, press, files, clock)).toBe("gone");
  expect(await opens(id, null)).toBeNull();
  await linkEditor().link(input(good), id);
  expect([await opens(id, null), await db.mediaCheck.count(), await asks()]).toEqual([good, 1, 3]);
});

it("never lets a late answer about one address show another", async () => {
  const id = await addLink(good);
  let answer: (found: Finding) => void = () => {};
  let asked = () => {};
  const asking = new Promise<void>(resolve => {
    asked = resolve;
  });
  const late = linkEditor({
    name: "fake",
    check: () => {
      asked();
      return new Promise(resolve => {
        answer = resolve;
      });
    },
  }).link(input("https://example.com/"), id);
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
  const other = pageEditor("other", files, { pictures: holds, links: fake }, editorRepository("other", db, clock));
  for (const refused of [
    await other.link(input(good), id),
    await other.remove(id),
    await other.hidden(id, true),
    await other.move(id, "up"),
  ])
    expect(refused).toBeTruthy();
  expect(await linkCheck()).toMatchObject({ ownerId: "member", state: "held", key: id });
  expect(await asks()).toBe(1);
});

/** Starts an upload and stops it inside its put, so what happens next comes before its file does. */
async function storing(kind: Kind, pictures = holds) {
  const put = files.put.bind(files);
  let finish: (error?: Error) => void = () => {};
  const upload = await new Promise<{ done: Promise<unknown> }>(started => {
    files.put = async (key, bytes) => {
      files.put = put;
      const failed = await new Promise<Error | undefined>(resolve => {
        finish = resolve;
        started({ done });
      });
      if (failed) throw failed;
      await put(key, bytes);
    };
    const done = edit(pictures)[kind](jpeg);
  });
  return {
    ...upload,
    finish,
    row: await db.mediaCheck.findFirstOrThrow({ where: { kind, state: "checking" }, orderBy: { at: "desc" } }),
  };
}
const rowsOf = (kind: Kind) => db.mediaCheck.findMany({ where: { kind }, orderBy: { at: "asc" } });

it("lets nobody decide on their own picture or link, unless they are the only one who can", async () => {
  await edit(holds).photo(jpeg);
  await edit(holds).banner(jpeg);
  await addLink(short);
  const waiting = await db.mediaCheck.findMany({ where: { state: "held" } });
  expect(waiting).toHaveLength(3);
  const own = { ...press, actorId: "member" };
  // Says yes only inside the decision's transaction: outside one, each statement is one of its own, so both times are the same.
  const alone: Decider = {
    ...own,
    alone: async (_, tx) =>
      (await tx.$queryRaw<{ joined: boolean }[]>`SELECT transaction_timestamp() < statement_timestamp() AS joined`)[0]!
        .joined,
  };
  for (const { id } of waiting) {
    expect([await showHeld(id, own, files, clock), await refuseHeld(id, "other", own, files, clock)]).toEqual([
      "own",
      "own",
    ]);
  }
  expect(await db.mediaCheck.findMany({ where: { state: "held" } })).toEqual(waiting);
  expect([await db.staffRecord.count(), await db.moderationNotice.count(), files.keys().length]).toEqual([0, 0, 2]);
  const [first, ...rest] = waiting;
  expect(await refuseHeld(first!.id, "other", alone, files, clock)).toBe("done");
  for (const { id } of rest) expect(await showHeld(id, alone, files, clock)).toBe("done");
  expect(await db.staffRecord.findMany({ select: { actorId: true, doneAlone: true } })).toEqual(
    waiting.map(() => ({ actorId: "member", doneAlone: true })),
  );
  // Someone else's needs no such mark.
  await edit(holds).photo(jpeg);
  expect(await showHeld((await check("photo")).id, { ...press, doneAlone: false }, files, clock)).toBe("done");
});

it("says someone's own upload that never finished is their own, before it says it has no file", async () => {
  for (const kind of kinds) {
    const { row, finish, done } = await storing(kind);
    const own = { ...press, actorId: "member" };
    expect([await showHeld(row.id, own, files, clock), await refuseHeld(row.id, "other", own, files, clock)]).toEqual([
      "own",
      "own",
    ]);
    expect(await showHeld(row.id, { ...own, alone: async () => true }, files, clock)).toBe("no_file");
    finish();
    await done;
  }
});

it("keeps a decision done, and reports it, when a file it leaves unused can't be deleted", async () => {
  const reported = spyOn(sentry, "captureException").mockImplementation(() => "");
  const working = files.delete.bind(files);
  try {
    for (const kind of kinds) {
      // Two that wait and one that is up, so letting the newer in leaves two files.
      await edit()[kind](jpeg);
      const old = (await up(kind))!;
      const older = await storing(kind);
      clock.advance({ minutes: 1 });
      await edit(holds)[kind](jpeg);
      older.finish();
      await older.done;
      const { id, key } = await check(kind);
      const broken = new Error("storage is down");
      files.delete = async at => {
        if (at === old || at === key) throw broken;
        await working(at);
      };
      expect(await showHeld(id, press, files, clock)).toBe("done");
      expect([await up(kind), files.keys().includes(old), files.keys().includes(older.row.key)]).toEqual([
        key,
        true,
        false,
      ]);
      await edit(holds)[kind](jpeg);
      const next = await check(kind);
      files.delete = async () => {
        throw broken;
      };
      expect(await refuseHeld(next.id, "copied", press, files, clock)).toBe("done");
      // The one that was kept out is still there, and still nobody's to see.
      expect(files.keys()).toContain(next.key);
      expect(await serve(next.key, null)).toEqual([404, "no-store", null]);
      expect(reported.mock.calls.splice(0)).toEqual([[broken], [broken]]);
      files.delete = working;
    }
  } finally {
    reported.mockRestore();
  }
});

it("answers gone when the account is deleted while a decision waits for its page", async () => {
  await edit(holds).photo(jpeg);
  await addLink(short);
  const rows = await db.mediaCheck.findMany({ where: { state: "held" } });
  expect(rows).toHaveLength(2);
  let answers!: Promise<string[]>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "MakerPage" WHERE "userId" = 'member' FOR UPDATE`;
      answers = Promise.all([
        showHeld(rows[0]!.id, press, files, clock),
        refuseHeld(rows[1]!.id, "other", press, files, clock),
      ]);
      for (;;) {
        const [row] = await db.$queryRaw<{ waiting: number }[]>`SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;
        if (row!.waiting >= 2) break;
        await Bun.sleep(5);
      }
      await tx.mediaCheck.deleteMany({ where: { ownerId: "member" } });
      await tx.makerPage.delete({ where: { userId: "member" } });
    },
    { timeout: 30_000 },
  );
  expect(await answers).toEqual(["gone", "gone"]);
  expect([await db.staffRecord.count(), await db.moderationNotice.count()]).toEqual([0, 0]);
});

it("never fails an upload over what a check says it saw", async () => {
  for (const [saw, why, answer] of [
    ["a\0b", "ab", "ab"],
    ["\0", null, null],
    ["\ud83d", "\ufffd", "\ufffd"],
    ["😀".repeat(9_000), "😀".repeat(8_000), "😀".repeat(8_000)],
    [7, "slow", "slow"],
    [undefined, "slow", "slow"],
  ] as const) {
    expect(await edit(checker(async () => ({ ...fine, verdict: "no", saw }) as Finding)).photo(jpeg)).toBeNull();
    const row = await check("photo");
    expect(row).toMatchObject({ state: "held", why });
    expect((await db.aiCall.findUniqueOrThrow({ where: { id: row.aiCallId! } })).answer).toBe(answer);
  }
});

it("has a row before it has a file, and shows nobody a picture that isn't stored", async () => {
  for (const kind of kinds) {
    await edit()[kind](jpeg);
    const old = await up(kind);
    const { row, finish, done } = await storing(kind);
    expect(files.keys()).not.toContain(row.key);
    for (const viewer of [null, "member"]) expect(await serve(row.key, viewer)).toEqual([404, "no-store", null]);
    expect(await showHeld(row.id, press, files, clock)).toBe("no_file");
    expect([await up(kind), files.keys().includes(old!)]).toEqual([old, true]);
    finish();
    expect(await done).toBeNull();
    expect(await serve(row.key, null)).toEqual([404, "no-store", null]);
    expect(await showHeld(row.id, press, files, clock)).toBe("done");
    expect(await up(kind)).toBe(row.key);
  }
});

it("undoes the row when the file can't be stored, and keeps what waited before", async () => {
  for (const kind of kinds) {
    await edit(holds)[kind](jpeg);
    const before = await rowsOf(kind);
    const { finish, done } = await storing(kind);
    finish(new Error("storage is down"));
    await expect(done).rejects.toThrow("storage is down");
    expect(await rowsOf(kind)).toEqual(before);
    expect(files.keys()).toContain(before[0]!.key);
  }
  expect(files.keys()).toHaveLength(2);
});

it("never deletes the file of a picture that was let in while its store was losing the answers", async () => {
  // R2 can keep a file and still throw. The real store then tries again, and staff can press in the pause.
  const lossy = (pause: () => Promise<unknown>) =>
    r2FileStore(
      {
        head: async (key: string) => {
          const file = await files.head(key);
          return file && { size: file.size, httpEtag: file.etag };
        },
        put: async (key: string, bytes: Uint8Array) => {
          await files.put(key, bytes);
          throw new Error("Network connection lost.");
        },
        delete: (key: string) => files.delete(key),
      } as unknown as R2Bucket,
      {
        wait: async () => {
          await pause();
        },
      },
    );
  for (const kind of kinds)
    for (const pressed of ["show", "nothing", "keep out"]) {
      await edit()[kind](jpeg);
      const old = (await up(kind))!;
      const answers: unknown[] = [];
      const store = lossy(async () => {
        if (answers.length || pressed === "nothing") return;
        const { id } = await check(kind);
        answers.push(
          pressed === "show"
            ? await showHeld(id, press, store, clock)
            : await refuseHeld(id, "other", press, store, clock),
        );
      });
      const [told] = await Promise.allSettled([edit(holds, store)[kind](jpeg)]);
      if (pressed === "show") {
        const now = (await up(kind))!;
        expect([answers, now === old, files.keys()], kind).toEqual([["done"], false, [now]]);
        // The picture is up, so the uploader is told that it went well.
        expect(told).toEqual({ status: "fulfilled", value: null });
        expect(await serve(now, null)).toEqual([200, KEPT, null]);
        expect((await rowsOf(kind)).map(({ key, state }) => [key, state])).toEqual([[now, "shown"]]);
      } else {
        expect(told).toMatchObject({ status: "rejected", reason: { message: "Network connection lost." } });
        expect([answers, await up(kind), files.keys()], pressed).toEqual([
          pressed === "nothing" ? [] : ["done"],
          old,
          [old],
        ]);
        expect((await rowsOf(kind)).map(({ state }) => state)).toEqual(
          pressed === "nothing" ? ["shown"] : ["shown", "refused"],
        );
      }
      await edit()[kind](null);
      expect(files.keys(), pressed).toEqual([]);
    }
});

it("leaves no file behind when an upload is overtaken while it is being stored", async () => {
  for (const kind of kinds) {
    const overtaken: [string, (id: string) => Promise<unknown>][] = [
      ["a newer upload that waits", () => edit(holds)[kind](jpeg)],
      ["a newer upload that shows", () => edit()[kind](jpeg)],
      ["a removal", () => edit()[kind](null)],
      ["a refusal", id => refuseHeld(id, "other", press, files, clock)],
    ];
    for (const [what, overtake] of overtaken)
      for (const pictures of [holds, createFakePictureChecker()]) {
        const { row, finish, done } = await storing(kind, pictures);
        await overtake(row.id);
        const shown = await up(kind);
        finish();
        expect(await done, what).toBeNull();
        expect(await up(kind), what).toBe(shown);
        expect(files.keys(), what).not.toContain(row.key);
        const left = await rowsOf(kind);
        expect(
          left.map(({ id, state }) => [id === row.id, state]),
          what,
        ).toEqual(
          what === "a refusal"
            ? [[true, "refused"]]
            : what === "a removal"
              ? []
              : [[false, what.endsWith("waits") ? "held" : "shown"]],
        );
        await edit()[kind](null);
        expect([await rowsOf(kind), files.keys()], what).toEqual([[], []]);
      }
  }
});

it("keeps the row of a picture being stored until its own upload ends, however often the picture is removed", async () => {
  for (const kind of kinds) {
    const { row, finish, done } = await storing(kind);
    for (let time = 0; time < 2; time++) await edit()[kind](null);
    expect((await rowsOf(kind)).map(({ id, state }) => [id, state])).toEqual([[row.id, "refused"]]);
    finish();
    await done;
    expect([await rowsOf(kind), files.keys()]).toEqual([[], []]);
  }
});

it("lets the newer of two win, whichever is stored first", async () => {
  for (const kind of kinds) {
    const older = await storing(kind, createFakePictureChecker()),
      newer = await storing(kind);
    expect(newer.row.at.getTime()).toBeGreaterThan(older.row.at.getTime());
    newer.finish();
    await newer.done;
    older.finish();
    await older.done;
    expect([await up(kind), files.keys(), (await rowsOf(kind)).map(row => row.id)]).toEqual([
      null,
      [newer.row.key],
      [newer.row.id],
    ]);
    await edit()[kind](null);
  }
  const older = await storing("photo"),
    newer = await storing("photo");
  older.finish();
  await older.done;
  // The newer one isn't there yet, so the older one can still be let in.
  expect(await showHeld(older.row.id, press, files, clock)).toBe("done");
  newer.finish();
  await newer.done;
  expect([await up("photo"), await showHeld(newer.row.id, press, files, clock)]).toEqual([older.row.key, "done"]);
  expect([await up("photo"), files.keys()]).toEqual([newer.row.key, [newer.row.key]]);
});

it("takes an older waiting picture away when a newer one is let in before its check answers", async () => {
  await edit(holds).photo(jpeg);
  let answer: (found: Finding) => void = () => {};
  let asked = () => {};
  const asking = new Promise<void>(resolve => {
    asked = resolve;
  });
  const slow = edit(
    checker(() => {
      asked();
      return new Promise(resolve => {
        answer = resolve;
      });
    }),
  ).photo(jpeg);
  await asking;
  const [, newer] = await rowsOf("photo");
  expect(await showHeld(newer!.id, press, files, clock)).toBe("done");
  answer({ ...fine, verdict: "no" });
  expect(await slow).toBeNull();
  expect([await up("photo"), files.keys(), (await rowsOf("photo")).map(({ id, state }) => [id, state])]).toEqual([
    newer!.key,
    [newer!.key],
    [[newer!.id, "shown"]],
  ]);
});

it("leaves a dead upload's row private, refusable, and gone from the page with the next upload", async () => {
  const at = new Date(clock.epochMs() - 1000);
  const dead = { ownerId: "member", kind: "photo" as const, state: "checking" as const, at };
  const { id } = await db.mediaCheck.create({ data: { ...dead, key: "photos/00000000000000aa.jpg" } });
  expect([await showHeld(id, press, files, clock), await refuseHeld(id, "other", press, files, clock)]).toEqual([
    "no_file",
    "done",
  ]);
  const stored = "photos/00000000000000bb.jpg";
  await db.mediaCheck.create({ data: { ...dead, key: stored } });
  await files.put(stored, jpeg.bytes);
  await edit(holds).photo(jpeg);
  const { key } = await db.mediaCheck.findFirstOrThrow({ where: { state: "held" } });
  expect(files.keys()).toEqual([key]);
  expect(await serve(stored, null)).toEqual([404, "no-store", null]);
  expect((await page(me))?.details).toMatchObject({ photo: "/media/" + key, checks: { photo: { state: "held" } } });
});

it("leaves no file and no row when the account is deleted while a picture is being stored", async () => {
  await edit().photo(jpeg);
  const { finish, done } = await storing("banner");
  const later = new TestClock("2026-12-22T12:00:00Z");
  await requestDeletion({ prisma: db, clock: later }, "member");
  later.advance({ hours: 24 * 15 });
  expect(
    await purgeDueAccounts({
      prisma: db,
      clock: later,
      files,
      secret: "test-secret-that-is-long-enough",
      money: leavers(false, later, db),
    }),
  ).toBe(1);
  finish();
  expect(await done).toBeNull();
  expect([files.keys(), await db.mediaCheck.count()]).toEqual([[], 0]);
});

it("lets an upload end while its account is being deleted, and neither waits for the other for ever", async () => {
  const { finish, done } = await storing("photo");
  await db.friendSettings.create({ data: { userId: "member", changedAt: now } });
  const later = new TestClock("2026-12-22T12:00:00Z");
  await requestDeletion({ prisma: db, clock: later }, "member");
  later.advance({ hours: 24 * 15 });
  const stuck = async (count: number) => {
    for (;;) {
      const [row] = await db.$queryRaw<{ waiting: number }[]>`SELECT count(*)::int AS waiting FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (row!.waiting >= count) return;
      await Bun.sleep(5);
    }
  };
  let release = () => {};
  const released = new Promise<void>(resolve => {
    release = resolve;
  });
  // The deletion takes this row after the checks and before the page, so holding it stops the deletion between the two.
  const holding = await new Promise<{ ended: Promise<unknown> }>(held => {
    const ended = db.$transaction(
      async tx => {
        await tx.$queryRaw`SELECT "userId" FROM "FriendSettings" WHERE "userId" = 'member' FOR UPDATE`;
        held({ ended });
        await released;
      },
      { timeout: 30_000 },
    );
  });
  const purge = purgeDueAccounts({
    prisma: db,
    clock: later,
    files,
    secret: "test-secret-that-is-long-enough",
    money: leavers(false, later, db),
  });
  await stuck(1);
  finish();
  await stuck(2);
  release();
  await holding.ended;
  expect(await Promise.allSettled([purge, done])).toEqual([
    { status: "fulfilled", value: 1 },
    { status: "fulfilled", value: null },
  ]);
  expect([files.keys(), await db.mediaCheck.count(), await db.makerPage.count()]).toEqual([[], 0, 0]);
});

it("counts the page as done in Studio once a first photo is sent, and not when it was refused", async () => {
  const done = async () =>
    (
      (await studio({
        request: new Request("https://example.test/make"),
        url: new URL("https://example.test/make"),
        setHeaders: () => {},
        locals: {
          viewer: { userId: "member", handle: "member", name: "Member" },
          root: { files, pictures: holds, links: fake, auth: { production: true } },
        },
      } as never)) as { pageDone: boolean }
    ).pageDone;
  expect(await done()).toBe(false);
  await edit(holds).banner(jpeg);
  expect(await done()).toBe(false);
  await edit(holds).photo(jpeg);
  expect(await done()).toBe(true);
  await refuseHeld((await check("photo")).id, "other", press, files, clock);
  expect(await done()).toBe(false);
  await edit().photo(jpeg);
  expect(await done()).toBe(true);
});
