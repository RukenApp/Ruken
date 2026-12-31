import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { readFileSync } from "node:fs";
import type { Decider } from "../../../src/features/actions/actions.ts";
import {
  decidePage,
  makerPage,
  pageEditor,
  reportedPage,
  undoTakedown,
} from "../../../src/features/profiles/profiles.ts";
import { feedRepository } from "../../../src/features/feed/repository.ts";
import { playtestRepository } from "../../../src/features/playtest/repository.ts";
import { GET as media } from "../../../src/routes/media/[...key]/+server.ts";
import { pageReports } from "../../../src/features/profiles/page-reports.ts";
import { editorRepository, profileRepository } from "../../../src/features/profiles/repository.ts";
import type { PageCall } from "../../../src/features/profiles/ports.ts";
import type { FileStore } from "../../../src/lib/files/store.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createFakePictureChecker } from "../../../src/lib/server/picture-check.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { jpegFile } from "../../support/picture-files.ts";
import { pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// A reported page: what a decision changes, what it tells, and what a page that is down answers (staff spec, section 4.1).
setDefaultTimeout(60_000);
const owner = "page-owner",
  handle = "fast-frog",
  people = ["one", "two", "gone"] as const,
  staff = "checker";
const clock = new TestClock("2026-12-22T12:00:00Z");
let database: TestDatabase, db: TestDatabase["prisma"];
const by = pressBy(staff);
const down: PageCall = { do: "take-down", reason: "copied" },
  leave: PageCall = { do: "leave-up" };
const version = async () => (await reportedPage(handle, db))!.version;
const decide = async (call: PageCall, seen?: string, who: Decider = by) =>
  decidePage(handle, who, seen ?? (await version()), call, clock, db);
const editor = () => pageEditor(owner, new MemoryFileStore(), {} as never, editorRepository(owner, db, clock));
const page = () => db.makerPage.findUniqueOrThrow({ where: { userId: owner } });
const written = async () => [
  await db.staffRecord.count(),
  await db.moderationNotice.count(),
  await db.pageTakedown.count(),
  await db.pageReport.count(),
  (await page()).listed,
];

async function inside<T>(work: () => Promise<T>): Promise<T> {
  let answer: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer!;
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const id of [owner, staff, ...people])
    await db.user.create({
      data: {
        id,
        name: "Name of " + id,
        email: id + "@example.test",
        adultOn: new Date("2000-01-01"),
        status: id === "gone" ? "pending_deletion" : "active",
      },
    });
  await db.makerPage.create({ data: { userId: owner, handle, name: "Fast Frog", oneLine: "Quick" } });
});
beforeEach(async () => {
  await db.moderationNotice.deleteMany();
  await db.pageTakedown.deleteMany();
  await db.pageReport.deleteMany();
  await db.makerPage.update({ where: { userId: owner }, data: { listed: true, oneLine: "Quick" } });
  const at = new Date(clock.epochMs());
  await db.pageReport.createMany({
    data: people.map(userId => ({
      userId,
      pageUserId: owner,
      reason: "copied" as const,
      note: "Note of " + userId,
      madeAt: at,
      changedAt: at,
    })),
  });
});
afterAll(async () => {
  await database?.stop();
});

for (const [name, call, kind] of [
  ["leaves it up", leave, "page_report_left_up"],
  ["takes it down", down, "page_report_taken_down"],
] as const) {
  it(name + ", closes the reports, writes one line and tells each active reporter once", async () => {
    const lines = await db.staffRecord.count(),
      at = new Date(clock.epochMs()),
      gone = call === down;
    expect(await decide({ ...call, why: "Call 312-555-0101" })).toBe("done");
    expect((await page()).listed).toBe(!gone);
    expect(await db.pageReport.count()).toBe(0);
    expect(await db.staffRecord.count()).toBe(lines + 1);
    expect(
      await db.staffRecord.findFirst({
        orderBy: { id: "desc" },
        where: { subjectId: owner, action: gone ? "report.page.take_down" : "report.page.leave_up" },
        omit: { id: true },
      }),
    ).toEqual({
      at,
      actor: "person",
      actorId: staff,
      job: "checker",
      action: gone ? "report.page.take_down" : "report.page.leave_up",
      room: "reports",
      subjectKind: "page",
      subjectId: owner,
      why: "Call •••",
      doneAlone: false,
      aiCallId: null,
      detail: { reports: 3, ...(gone && { reason: "copied" }) },
    });
    // The rows whole: nothing in one names the page, its owner or anyone else.
    const notice = { id: expect.any(String), at, studio: false, reason: null };
    expect(await db.moderationNotice.findMany({ orderBy: { userId: "asc" } })).toEqual(
      [
        { ...notice, userId: "one", kind },
        ...(gone ? [{ ...notice, userId: owner, kind: "page_taken_down" as const, reason: "copied" }] : []),
        { ...notice, userId: "two", kind },
      ].sort((a, b) => (a.userId < b.userId ? -1 : 1)) as never,
    );
    expect(await db.reportOutcome.count()).toBe(0);
    expect(await db.pageTakedown.findMany({ omit: { id: true } })).toEqual(
      gone
        ? [
            {
              pageUserId: owner,
              reason: "copied",
              note: "Call •••",
              byId: staff,
              at,
              liftedAt: null,
              liftedById: null,
              wasUp: true,
            },
          ]
        : [],
    );
  });
}

it("changes nothing on a page or reports that moved on, a page of their own, or one they reported", async () => {
  const seen = await version(),
    before = await written();
  expect(await decidePage("nobody-here", by, seen, down, clock, db)).toBe("missing");
  for (const who of [owner, "one"]) expect(await decide(down, seen, { ...by, actorId: who })).toBe("missing");
  await db.makerPage.update({ where: { userId: owner }, data: { oneLine: "Something else now" } });
  expect(await decide(leave, seen)).toBe("changed");
  const next = await version();
  await db.pageReport.update({
    where: { userId_pageUserId: { userId: "one", pageUserId: owner } },
    data: { note: "And more" },
  });
  expect(await decide(down, next)).toBe("changed");
  expect(await written()).toEqual(before);
  // Opening the page counts a visit, which is no change to it.
  const last = await version();
  await makerPage(handle, null, clock, profileRepository(clock, db));
  expect(await version()).toBe(last);
  expect(await decide(down, last, { ...by, actorId: "one", alone: async () => true })).toBe("done");
  expect(await db.staffRecord.findFirst({ where: { actorId: "one" }, select: { doneAlone: true } })).toEqual({
    doneAlone: true,
  });
  expect(await decide(down, last)).toBe("changed");
});

it("lets one of two decisions through at once, and a report or a put back can't slip in between", async () => {
  const seen = await version(),
    rows = profileRepository(clock, db);
  const results = await Promise.all([decide(down, seen), decide(leave, seen), decide(down, seen)]);
  expect(results.filter(result => result === "done")).toHaveLength(1);
  expect(results.filter(result => result === "changed")).toHaveLength(2);
  await db.makerPage.update({ where: { userId: owner }, data: { listed: true } });
  await db.pageTakedown.deleteMany();
  await db.moderationNotice.deleteMany();
  await rows.save("one", owner, { reason: "scam", note: null });
  const again = await version();
  await Promise.all([
    decide(down, again),
    editor().putBack(),
    editor().putBack(),
    rows.save("two", owner, { reason: "other", note: null }),
  ]);
  if (await db.pageTakedown.count()) expect(await written()).toMatchObject({ 2: 1, 3: 0, 4: false });
  else expect(await db.pageReport.count()).toBe(2);
});

it("keeps a page Ruken took down from going back up, and tells its owner why", async () => {
  await decide(down);
  expect(await editor().putBack()).toEqual({ problem: "Ruken took your page down." });
  expect((await page()).listed).toBe(false);
  expect(await editor().read()).toMatchObject({ listed: false, takenDown: "copied" });
  const see = (viewer: string) =>
    inside(() => makerPage(handle, { userId: viewer, ageBand: "adult" }, clock, profileRepository(clock, db)));
  expect(await see(owner)).toMatchObject({ own: true, privacy: "hidden", takenDown: "copied" });
  const reports = await pageReports("one", handle, profileRepository(clock, db));
  expect(reports).toBe(404);
  await db.pageTakedown.updateMany({ data: { liftedAt: new Date(), liftedById: staff } });
  expect(await editor().putBack()).toBeNull();
  expect(await see(owner)).not.toHaveProperty("takenDown");
  // One its owner took down is theirs to put back, and says nothing of Ruken.
  expect(await editor().takeDown("@" + handle)).toBeNull();
  expect(await see(owner)).not.toHaveProperty("takenDown");
  expect(await editor().putBack()).toBeNull();
});

it("puts a page back as its owner had it, once the call is changed", async () => {
  const undo = async () => {
    const { id } = await db.pageTakedown.findFirstOrThrow({ where: { liftedAt: null } });
    expect([
      await undoTakedown(db as never, id, "someone-else", new Date()),
      await undoTakedown(db as never, id, "someone-else", new Date()),
    ]).toEqual([true, false]);
    return (await page()).listed;
  };
  const reported = async () => profileRepository(clock, db).save("one", owner, { reason: "scam", note: null });
  await decide(down);
  expect(await undo()).toBe(true);
  // Taken off by its owner first, and then by Ruken.
  await reported();
  expect(await editor().takeDown("@" + handle)).toBeNull();
  expect(await decide(down)).toBe("done");
  expect(await db.pageTakedown.findFirst({ where: { liftedAt: null }, select: { wasUp: true } })).toEqual({
    wasUp: false,
  });
  expect(await undo()).toBe(false);
  // Theirs to put back again.
  expect(await editor().putBack()).toBeNull();
  // Taken off by its owner while Ruken has it down.
  await reported();
  await decide(down);
  expect(await editor().takeDown("@" + handle)).toBeNull();
  expect(await undo()).toBe(false);
  // One from before this was kept was up.
  expect(await editor().putBack()).toBeNull();
  await reported();
  await decide(down);
  await db.pageTakedown.updateMany({ where: { liftedAt: null }, data: { wasUp: null } });
  expect(await undo()).toBe(true);
});

it("keeps the pictures of a page Ruken took down from everyone but its owner and staff", async () => {
  // Neither has a check: they were up before pictures were checked.
  const photoKey = "photos/" + "a".repeat(16) + ".jpg",
    bannerKey = "pages/banners/" + "b".repeat(16) + ".jpg",
    files = new MemoryFileStore();
  const { id: pageId } = await page();
  await db.makerPage.update({
    where: { id: pageId },
    data: { photoKey, extra: { create: { bannerKey, changedAt: new Date() } } },
  });
  for (const key of [photoKey, bannerKey]) await files.put(key, new Uint8Array([1]));
  const see = async (viewer: string | null, job?: "checker" | "help") =>
    inside(() =>
      Promise.all(
        [photoKey, bannerKey].map(async key => {
          const { status, headers } = await media({
            params: { key },
            request: new Request("https://example.test/media/" + key),
            locals: {
              root: { files, looks: { postLockSince: null } },
              viewer: viewer && { userId: viewer },
              staff: job && { userId: staff, job, ticks: [] },
            },
          } as never);
          return status + " " + headers.get("cache-control");
        }),
      ),
    );
  const all = (answer: string) => [answer, answer],
    open = all("200 public, max-age=31536000, immutable");
  const faces = async () =>
    inside(async () => [
      (await feedRepository(clock).makersOf([owner])).get(owner)?.photoKey,
      (await playtestRepository().people("tested", [], 50)).playing.map(({ photo }) => photo),
    ]);
  try {
    await db.game.create({
      data: {
        id: "tested",
        slug: "tested",
        publicId: "abcdefghij",
        name: "Tested",
        makerUserId: staff,
        repoFullName: "a/b",
      } as never,
    });
    await db.playtester.create({
      data: { gameId: "tested", userId: owner, state: "in", via: "ask", decidedAt: new Date(clock.epochMs()) },
    });
    expect(await see(null)).toEqual(open);
    expect(await faces()).toEqual([photoKey, ["/media/" + photoKey]]);
    await decide(down);
    for (const [viewer, job] of [[null], ["one"], ["one", "help"]] as const)
      expect(await see(viewer, job)).toEqual(all("404 no-store"));
    for (const [viewer, job] of [[owner], [staff, "checker"]] as const)
      expect(await see(viewer, job)).toEqual(all("200 private, no-store"));
    expect(await faces()).toEqual([null, [null]]);
    // Lifted, they are like any others. The owner puts the page back, and their face with it.
    await db.pageTakedown.updateMany({ data: { liftedAt: new Date(), liftedById: staff } });
    expect(await see(null)).toEqual(open);
    expect(await editor().putBack()).toBeNull();
    expect(await faces()).toEqual([photoKey, ["/media/" + photoKey]]);
  } finally {
    await db.playtester.deleteMany();
    await db.game.deleteMany({ where: { id: "tested" } });
    await db.pageExtra.deleteMany();
    await db.makerPage.update({ where: { id: pageId }, data: { photoKey: null } });
  }
});

it("keeps a picture private when its owner changes or removes it while the page is down, until its file is gone", async () => {
  const files = new MemoryFileStore(),
    { id: pageId } = await page(),
    jpeg = { bytes: jpegFile(), contentType: "image/jpeg" };
  const failing = {
    put: files.put.bind(files),
    delete: async () => {
      throw new Error("The store is down");
    },
  } as unknown as FileStore;
  const edit = (store: FileStore) =>
    pageEditor(
      owner,
      store,
      { pictures: createFakePictureChecker(), links: createFakeLinkChecker() },
      editorRepository(owner, db, clock),
    );
  const see = async (key: string, viewer: string | null) =>
    inside(
      async () =>
        (
          await media({
            params: { key },
            request: new Request("https://example.test/media/" + key),
            locals: {
              root: { files, looks: { postLockSince: null } },
              viewer: viewer && { userId: viewer },
              staff: null,
            },
          } as never)
        ).status,
    );
  try {
    for (const kind of ["photo", "banner"] as const)
      for (const upload of [jpeg, null])
        for (const checked of [true, false]) {
          await db.pageTakedown.deleteMany();
          await edit(files)[kind](jpeg);
          const { photoKey, extra } = await db.makerPage.findUniqueOrThrow({
            where: { id: pageId },
            include: { extra: true },
          });
          const key = (kind === "photo" ? photoKey : extra!.bannerKey)!,
            row = { kind_key: { kind, key } };
          // One a person let in, and one from before the checks.
          if (checked) await db.mediaCheck.update({ where: row, data: { decidedById: staff, decidedAt: new Date() } });
          else await db.mediaCheck.delete({ where: row });
          expect(await see(key, null)).toBe(200);
          await db.pageTakedown.create({
            data: { pageUserId: owner, reason: "copied", byId: staff, at: new Date(clock.epochMs()) },
          });
          await expect(edit(failing)[kind](upload)).rejects.toThrow("The store is down");
          expect(files.keys()).toContain(key);
          expect([await see(key, null), await see(key, "one"), await see(key, owner)]).toEqual([404, 404, 200]);
          expect(await db.mediaCheck.findUnique({ where: row })).toMatchObject({
            ownerId: owner,
            state: "refused",
            decidedById: null,
          });
          // Lifting the page doesn't bring back a picture that is off it.
          await db.pageTakedown.updateMany({ data: { liftedAt: new Date(), liftedById: staff } });
          expect(await see(key, null)).toBe(404);
          await db.pageTakedown.updateMany({ data: { liftedAt: null, liftedById: null } });
          // Once the file goes, so does its row.
          await edit(files)[kind](jpeg);
          expect(files.keys()).not.toContain(key);
          expect(await db.mediaCheck.findUnique({ where: row })).toBeNull();
          const now = await db.makerPage.findUniqueOrThrow({ where: { id: pageId }, include: { extra: true } });
          const next = (kind === "photo" ? now.photoKey : now.extra!.bannerKey)!;
          await edit(files)[kind](upload);
          expect(files.keys()).not.toContain(next);
          expect(await db.mediaCheck.findUnique({ where: { kind_key: { kind, key: next } } })).toBeNull();
        }
  } finally {
    await db.pageExtra.deleteMany();
    await db.mediaCheck.deleteMany();
    await db.makerPage.update({ where: { id: pageId }, data: { photoKey: null } });
  }
});

it("answers a visitor, a reporter and staff the same for a page that is down as for one that was never there", async () => {
  await decide(down);
  const { load } = await import("../../../src/routes/[handle=at]/+page.server.ts");
  const { GET: items } = await import("../../../src/routes/api/pages/[handle]/items/+server.ts");
  const { GET: report } = await import("../../../src/routes/api/pages/[handle]/report/+server.ts");
  const answer = async (name: string, viewer: string | null) => {
    const said: unknown[] = [],
      headers: Record<string, string>[] = [];
    const url = new URL("https://example.test/@" + name + "?tab=reviews"),
      root = { auth: { secret: "test" } };
    for (const [run, at] of [
      [load, "@" + name],
      [items, name],
      [report, name],
    ] as const) {
      const event = {
        params: { handle: at },
        url,
        request: new Request(url),
        cookies: { get: () => undefined },
        getClientAddress: () => "192.0.2.1",
        setHeaders: (set: Record<string, string>) => {
          headers.push(set);
        },
        parent: async () => ({ languages: ["en"] }),
        locals: {
          root,
          viewer: viewer && { userId: viewer, ageBand: "adult" },
          staff: viewer === staff ? { userId: staff, job: "checker", ticks: [] } : null,
        },
      };
      await inside(async () => {
        try {
          const result = await (run as (event: unknown) => unknown)(event);
          said.push(result instanceof Response ? [result.status, await result.text(), [...result.headers]] : result);
        } catch (cause) {
          const { status, body } = cause as { status: number; body: unknown };
          said.push([status, body]);
        }
      });
    }
    return JSON.stringify([said, headers]);
  };
  for (const viewer of [null, "one", staff]) {
    const missing = await answer("nobody-here", viewer),
      gone = await answer(handle, viewer);
    expect(gone).toBe(missing);
    // The page itself, and each thing asked of it. Someone signed out is asked to sign in before anything is looked for.
    expect(gone.match(/\[404,/g)).toHaveLength(viewer ? 3 : 2);
  }
});

it("asks for the page's own row before anything else of it, as deleting an account does", () => {
  const source = readFileSync("src/features/profiles/store/reported.ts", "utf8");
  const decision = source.slice(source.indexOf("export function decidePage"));
  expect(decision.indexOf("lockAnyPage")).toBeLessThan(decision.indexOf('FROM "PageReport"'));
});
