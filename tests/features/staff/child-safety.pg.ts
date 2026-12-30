import { afterAll, beforeAll, beforeEach, expect, it as test, spyOn } from "bun:test";
import * as sentry from "@sentry/sveltekit";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { clearCases, settleCases } from "../../../src/features/childsafety/childsafety.ts";
import { clearCase, settleCase } from "../../../src/features/childsafety/repository.ts";
import { decidePage, lockPicture, pageEditor, returnLocked } from "../../../src/features/profiles/profiles.ts";
import {
  editorRepository,
  forgetPictures,
  lockMedia,
  mediaAccess as accessByCheck,
} from "../../../src/features/profiles/repository.ts";
import type { StaffJob } from "../../../src/features/record/record.ts";
import type { CaseList, CaseView, PutUp } from "../../../src/features/staff/rooms/child-safety.browser.ts";
import type { AccountView } from "../../../src/features/staff/rooms/find.browser.ts";
import type { HeldQueue } from "../../../src/features/staff/rooms/held.browser.ts";
import { putUp, shellOf, type Tick } from "../../../src/features/staff/staff.ts";
import type { ReportedPage } from "../../../src/features/staff/views.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { createOffDecisions } from "../../../src/lib/server/ai-decisions.ts";
import { createOffWriter } from "../../../src/lib/server/ai-writer.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { createFakeLinkChecker } from "../../../src/lib/server/link-check.ts";
import { createOffPictureChecker, type PictureChecker } from "../../../src/lib/server/picture-check.ts";
import { GET as queue } from "../../../src/routes/api/staff/held/+server.ts";
import { POST as decide } from "../../../src/routes/api/staff/held/[id=id]/+server.ts";
import { POST as askToBan } from "../../../src/routes/api/staff/asks/+server.ts";
import { POST as lockUp } from "../../../src/routes/api/staff/child-safety/+server.ts";
import { POST as answer } from "../../../src/routes/api/staff/child-safety/[id=id]/+server.ts";
import { match } from "../../../src/params/id.ts";
import { POST as sweep } from "../../../src/routes/jobs/sweep-commands/+server.ts";
import { GET as media, HEAD } from "../../../src/routes/media/[...key]/+server.ts";
import { load as account } from "../../../src/routes/staff/accounts/[id=id]/+page.server.ts";
import { load as reportedPageCase } from "../../../src/routes/staff/reports/page/[handle]/+page.server.ts";
import { load as list } from "../../../src/routes/staff/child-safety/+page.server.ts";
import { load as opened } from "../../../src/routes/staff/child-safety/[id=id]/+page.server.ts";
import { empty } from "../../support/empty.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { jpegFile } from "../../support/picture-files.ts";
import { atWork, pressBy } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Child safety (staff spec, section 5.5), pressed through its own addresses. Every picture here is one small plain JPEG.
const origin = "https://example.test",
  HOUR = 3600_000,
  DAY = 24 * HOUR,
  sent = new Date("2026-12-22T09:30:00Z");
type Staff = { userId: string; job: StaffJob; ticks: Tick[] };
const rae: Staff = { userId: "rae", job: "checker", ticks: [] },
  lena: Staff = { userId: "lena", job: "lead", ticks: [] };
const ava: Staff = { userId: "ava", job: "owner", ticks: [] };
const helper: Staff = { userId: "mia", job: "help", ticks: ["to_check", "help", "money", "record", "set_up"] };
const plain = jpegFile(),
  other = { bytes: plain, contentType: "image/jpeg" };
const lock = { do: "lock" },
  keepOut = { do: "keep-out", reason: "sexual" },
  letShow = { do: "show" };
/** A wrong call, by someone who was shown that the page is still there, or that it is gone. */
const notHarm = { do: "not-harm", gone: false },
  notHarmGone = { do: "not-harm", gone: true };
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore;

const it = (title: string, body: () => Promise<void>) => test(title, () => inside(body), 60_000);
async function inside(work: () => Promise<void>) {
  let failed: unknown;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      try {
        await work();
      } catch (cause) {
        failed = cause;
      }
      return new Response();
    },
  });
  if (failed) throw failed;
}
const locals = (staff: Staff | null, userId: string | null = staff?.userId ?? "leo") => ({
  root: {
    files,
    looks: { postLockSince: null },
    play: {},
    auth: {},
    ai: { decisions: createOffDecisions(), writer: createOffWriter() },
    jobs: { secret: "a-secret-for-the-jobs" },
  },
  viewer: userId && { userId, name: "Name of " + userId, ageBand: "adult", isStaff: !!staff },
  staff: staff && { ...staff, firstWeek: false, solo: false, sessionId: staff.userId + "-staff" },
});
function thrown(cause: { status?: number }) {
  if (!cause.status) throw cause;
  return new Response(null, { status: cause.status });
}
function press(
  route: typeof decide | typeof answer | typeof lockUp | typeof askToBan,
  staff: Staff | null,
  id: string,
  body: unknown,
  headers: Record<string, string> = {},
) {
  const url = new URL(origin),
    request = new Request(url, {
      method: "POST",
      body: JSON.stringify(body),
      headers: { origin, "content-type": "application/json", ...headers },
    });
  return Promise.resolve(route({ request, url, params: { id }, locals: locals(staff) } as never));
}
const held = async (staff: Staff, id: string, body: unknown) => (await press(decide, staff, id, body)).status;
const room = async (staff: Staff | null, id?: string) => {
  try {
    const event = { url: new URL(origin), params: id ? { id } : {}, locals: locals(staff) } as never;
    return (await (id ? opened(event) : list(event))) as { view: unknown };
  } catch (cause) {
    return thrown(cause as { status?: number });
  }
};
/** What the tile on someone's account page is given. */
const tile = async (staff: Staff, id = "leo") => {
  const { view } = (await account({ url: new URL(origin), params: { id }, locals: locals(staff) } as never)) as {
    view: AccountView;
  };
  return { pictures: view.pictures, owner: view.owner };
};
/** The hourly job. */
const hourly = async () => {
  const said = await sweep({
    request: new Request(origin, { method: "POST", headers: { authorization: "Bearer a-secret-for-the-jobs" } }),
    locals: locals(null),
  } as never);
  expect(said.status).toBe(200);
};
const caseOf = (id: string) => db.childSafetyCase.findUniqueOrThrow({ where: { id } });
/** The Owner opens the picture, as they have to before they can say that it isn't harm. */
const looked = async (id: string) => expect((await press(answer, ava, id, { do: "show" })).status).toBe(200);
const wrongCall = async (id: string, body: object = notHarm) => (await press(answer, ava, id, body)).status;
const report = async (id: string, number = "123456789") =>
  (await press(answer, ava, id, { do: "report", number })).status;
/**
 * Makes wrong calls this much older, as if that time had passed. Only a trigger that is off lets a test do it. A press goes by this
 * computer's clock and the job by the database's, which can run a little behind. So this ends once the database's gets there too.
 */
async function passes(ms: number, ...ids: string[]) {
  await db.$transaction(async tx => {
    await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
    for (const id of ids) {
      const { notHarmAt, clearsAt } = await tx.childSafetyCase.findUniqueOrThrow({ where: { id } });
      await tx.childSafetyCase.update({
        where: { id },
        data: {
          notHarmAt: new Date(notHarmAt!.getTime() - ms),
          clearsAt: clearsAt && new Date(clearsAt.getTime() - ms),
        },
      });
    }
    await tx.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;
  });
  await db.$executeRaw`SELECT pg_sleep(extract(epoch FROM ${new Date()}::timestamptz - clock_timestamp()))`;
}
/** Makes the hourly job's last run this much older, as if it had been away since. */
const away = (ms: number) =>
  db.$executeRaw`UPDATE "RateLimit" SET "lastRequest" = "lastRequest" - ${BigInt(ms)} WHERE key = 'job:child-safety'`;
/** Makes a change's commit fail, and only then: the change itself is let through. The answer puts it back. */
async function refusesCommit(table: "StaffRecord" | "ChildSafetyCase", on: "INSERT" | "UPDATE", when: string) {
  await db.$executeRaw`CREATE OR REPLACE FUNCTION no_commit() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Not committed'; END $$`;
  await db.$executeRawUnsafe(
    `CREATE CONSTRAINT TRIGGER no_commit AFTER ${on} ON "${table}" DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (${when}) EXECUTE FUNCTION no_commit()`,
  );
  return async () => {
    await db.$executeRaw`DROP FUNCTION no_commit() CASCADE`;
  };
}
/** The database itself refuses a change to a case, and says why. Prisma keeps its words in the cause and calls it a foreign key. */
async function keeps(id: string, data: Parameters<typeof db.childSafetyCase.update>[0]["data"], what = "") {
  const said = await db.childSafetyCase.update({ where: { id }, data }).then(
    () => null,
    (error: unknown) => error,
  );
  expect(said, what).toMatchObject({
    meta: { driverAdapterError: { cause: { originalMessage: "ChildSafetyCase is kept" } } },
  });
}
const cleared = async () => (await lines("child_safety.clear")).map(({ subjectId }) => subjectId);
const openCase = async (id: string) => ((await room(ava, id)) as { view: CaseView }).view;
const cases = async () => ((await room(ava)) as { view: CaseList }).view.rows;
const waits = async () =>
  (
    (await (
      await queue({ url: new URL("/api/staff/held", origin), params: {}, locals: locals(rae) } as never)
    ).json()) as HeldQueue
  ).rows.map(({ id }) => id);

/** What each person gets at a key: a stranger, the uploader, and staff of every job. */
const viewers = [null, "leo", helper, rae, lena, ava] as const;
async function serves(key: string) {
  const found: number[] = [];
  for (const viewer of viewers)
    for (const method of [media, HEAD])
      for (const range of [undefined, "bytes=0-1"]) {
        const headers = new Headers(range ? { range } : {});
        const who = typeof viewer === "string" ? locals(null, viewer) : locals(viewer, viewer?.userId ?? null);
        const said = await method({
          params: { key },
          locals: who,
          request: new Request(origin + "/media/" + key, { headers, method: method === HEAD ? "HEAD" : "GET" }),
        } as never);
        found.push(said.status);
        if (said.status === 404) expect(said.headers.get("cache-control")).toBe("no-store");
      }
  return [...new Set(found)];
}

/** A picture that shows: put up by a check that said `fine`, or before there were checks. */
async function up(kind: "photo" | "banner" = "photo", checked = true, ownerId = "leo") {
  const { id, key } = await waiting(kind, { ownerId });
  if (checked) await db.mediaCheck.update({ where: { id }, data: { state: "shown" } });
  else await db.mediaCheck.delete({ where: { id } });
  if (kind === "photo") await db.makerPage.update({ where: { userId: ownerId }, data: { photoKey: key } });
  else
    await db.makerPage.update({
      where: { userId: ownerId },
      data: { extra: { upsert: { create: { bannerKey: key, changedAt: sent }, update: { bannerKey: key } } } },
    });
  return { id, key, seen: { account: ownerId, kind, key, room: "find" } };
}
/** The same press from a report on their page, which names the page and never the account. */
const onReport = ({ account: page, kind, key }: { account: string; kind: string; key: string }) => ({
  room: "reports",
  page,
  kind,
  key,
});
const lockSeen = async (staff: Staff | null, seen: object, headers = {}) =>
  (await press(lockUp, staff, "", seen, headers)).status;

let made = 0;
async function waiting(
  kind: "photo" | "banner" = "photo",
  more: { state?: "checking" | "held"; ownerId?: string; stored?: false; at?: Date } = {},
) {
  const n = String(made++).padStart(16, "0"),
    id = "waiting0" + n,
    key = { photo: "photos/", banner: "pages/banners/" }[kind] + n + ".jpg";
  const { state = "held", ownerId = "leo", stored, at = sent } = more;
  if (stored !== false) await files.put(key, plain);
  const { id: aiCallId } = await db.aiCall.create({
    data: { at: sent, port: "pictures", adapter: "off", purpose: kind },
  });
  await db.mediaCheck.create({ data: { id, ownerId, kind, key, state, at, why: "slow", aiCallId } });
  return { id, key };
}
/** A picture that was locked in Held, and that the Owner has opened. */
async function locked(kind: "photo" | "banner" = "photo", by = rae) {
  const check = await waiting(kind);
  expect(await held(by, check.id, lock)).toBe(204);
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: check.id, notHarmAt: null } });
  await looked(row.id);
  return { ...check, row };
}
const bytesAt = async (key: string) => {
  const found = await files.get(key);
  return found && [...new Uint8Array(await new Response(found.body).arrayBuffer())];
};
const lines = async (action: string) =>
  await db.staffRecord.findMany({ where: { action }, orderBy: { at: "asc" }, omit: { id: true, at: true } });
const page = async (userId = "leo") =>
  db.makerPage.findUniqueOrThrow({
    where: { userId },
    select: { photoKey: true, extra: { select: { bannerKey: true } } },
  });
const editor = (pictures: PictureChecker = createOffPictureChecker(), userId = "leo") =>
  pageEditor(userId, files, { pictures, links: createFakeLinkChecker() }, editorRepository(userId, db));
/** Makes one of the store's calls fail, for the keys that match, until it is put back. */
function breaks(name: "get" | "put" | "delete" | "head", keys: RegExp, after = 0) {
  const real = files[name].bind(files) as (...args: unknown[]) => Promise<unknown>;
  let calls = 0;
  (files as unknown as Record<string, unknown>)[name] = (key: string, ...rest: unknown[]) =>
    keys.test(key) && calls++ >= after ? Promise.reject(new Error("The store failed on " + key)) : real(key, ...rest);
  return () => {
    delete (files as unknown as Record<string, unknown>)[name];
  };
}

/** The same database, where `change` lands right after the first answer from one of these calls on a table. */
function changedAfter<T extends object>(
  on: T,
  table: string,
  call: string,
  change: () => Promise<unknown>,
  once = { done: false },
): T {
  const own = (at: object, name: string | symbol) => {
    const real = Reflect.get(at, name) as unknown;
    return typeof real === "function" ? (real as (...args: unknown[]) => unknown).bind(at) : real;
  };
  return new Proxy(on, {
    get: (at, name) =>
      name !== table
        ? own(at, name)
        : new Proxy(Reflect.get(at, name) as object, {
            get: (model, asked) =>
              asked !== call
                ? own(model, asked)
                : async (...args: unknown[]) => {
                    const found = await (own(model, asked) as (...args: unknown[]) => Promise<unknown>)(...args);
                    if (!once.done) {
                      once.done = true;
                      await change();
                    }
                    return found;
                  },
          }),
  });
}
/** One transaction that may take two seconds, with a store that takes three over one call. */
const brief = {
  $transaction: (work: Parameters<typeof db.$transaction>[0]) => db.$transaction(work as never, { timeout: 2000 }),
} as never;
function slow(name: "put" | "head") {
  const real = files[name].bind(files) as (...args: unknown[]) => Promise<unknown>;
  (files as unknown as Record<string, unknown>)[name] = async (...args: unknown[]) => {
    const said = await real(...args);
    await Bun.sleep(3000);
    return said;
  };
  return () => {
    delete (files as unknown as Record<string, unknown>)[name];
  };
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "User", "StaffRecord", "ChildSafetyCase", "AiCall", "RateLimit");
  files = new MemoryFileStore();
  for (const [n, id] of ["leo", "mia", "rae", "lena", "ava"].entries())
    await db.user.create({
      data: {
        id,
        name: "Name of " + id,
        email: id + "@example.test",
        phoneNumber: "+1312555010" + n,
        adultOn: new Date("2010-03-04"),
        countryCode: "US",
        regionCode: "IL",
        paperEmail: id + "@paper.test",
        makerPage: { create: { handle: id, name: "Name of " + id, listed: true } },
        sessions: {
          create: {
            token: id,
            expiresAt: new Date("2027-02-01"),
            ipAddress: "203.0.113." + n,
            userAgent: "phone|IL, US",
          },
        },
      },
    });
  for (const { userId, job } of [rae, lena, ava]) await atWork(db, userId, job);
  // The hourly job has been running.
  await inside(() => clearCases(files));
});

it("asks to close the account behind a case for good, once that case is reported and for no other account", async () => {
  const { row } = await locked(),
    wanted = { kind: "ban", account: "leo", reason: "child_safety", why: "Reported today.", case: row.id };
  const ask = async (staff: Staff, more: object = {}) =>
      (await press(askToBan, staff, "", { ...wanted, ...more })).status,
    asks = () => db.staffAsk.findMany({ omit: { id: true, askedAt: true } });
  expect((await openCase(row.id)).standing).toMatchObject({ bans: "ask", ask: null, hold: null });
  expect(await ask(ava)).toBe(404);
  expect((await press(answer, ava, row.id, { do: "report", number: "123456789" })).status).toBe(204);
  // A wrong call was never reported, and nobody but the Owner has a case to ask from.
  const wrong = await locked("banner");
  expect((await press(answer, ava, wrong.row.id, notHarm)).status).toBe(200);
  expect([
    await ask(ava, { case: wrong.row.id }),
    await ask(ava, { case: "missingcase0000000000000" }),
    await ask(ava, { account: "mia" }),
    await ask(lena),
    await ask(rae),
  ]).toEqual([404, 404, 404, 404, 404]);
  expect([
    await ask(ava, { reason: "fraud" }),
    await ask(ava, { case: 7 }),
    await ask(ava, { why: " " }),
    await ask(ava, { more: 1 }),
  ]).toEqual([400, 400, 400, 400]);
  expect(await asks()).toEqual([]);
  expect(await ask(ava)).toBe(200);
  expect(await asks()).toMatchObject([
    {
      kind: "ban",
      subjectId: "leo",
      why: "Reported today.",
      askedById: "ava",
      answer: null,
      payload: { reason: "child_safety" },
    },
  ]);
  // Nobody hears of it before someone says yes.
  expect([await db.accountHold.count(), await db.moderationNotice.count({ where: { userId: "leo" } })]).toEqual([0, 0]);
  expect((await openCase(row.id)).standing).toMatchObject({
    bans: null,
    ask: { mine: true, seat: "own", reason: "child_safety" },
  });
});

it("locks a picture or a banner for everyone who may decide, tells nobody, and copies what a report needs", async () => {
  await files.put("photos/00000000000000aa.jpg", plain);
  await db.makerPage.update({ where: { userId: "leo" }, data: { photoKey: "photos/00000000000000aa.jpg" } });
  const ticked: Staff = { userId: "mia", job: "read_only", ticks: ["safety"] };
  await atWork(db, "mia", ticked.job, ticked.ticks);
  for (const by of [rae, lena, ava, ticked])
    for (const kind of ["photo", "banner"] as const)
      for (const state of ["held", "checking"] as const) {
        const { id, key } = await waiting(kind, { state });
        expect(await held(by, id, lock)).toBe(204);
        const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
        expect(row).toMatchObject({
          kind,
          key,
          wasUp: false,
          why: "slow",
          uploaderId: "leo",
          lockedById: by.userId,
          sentAt: sent,
          reportedAt: null,
          notHarmAt: null,
        });
        expect(row.lockedKey).toMatch(/^locked\/[0-9a-f]{32}\.jpg$/);
        expect(row.settledAt).not.toBeNull();
        expect(await db.mediaCheck.count({ where: { id } })).toBe(0);
        expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([null, [...plain]]);
        expect((await lines("child_safety.lock")).at(-1)).toEqual({
          actor: "person",
          actorId: by.userId,
          job: by.job,
          action: "child_safety.lock",
          room: "held",
          subjectKind: kind,
          subjectId: id,
          why: null,
          doneAlone: false,
          aiCallId: row.aiCallId,
          detail: { case: row.id },
        });
      }
  const { facts } = await db.childSafetyCase.findFirstOrThrow();
  expect(facts).toEqual({
    name: "Name of leo",
    handle: "leo",
    phone: "+13125550100",
    email: null,
    paidWith: "leo@paper.test",
    adultOn: "2010-03-04",
    country: "US",
    region: "IL",
    joined: expect.any(String),
    signIns: [{ ip: "203.0.113.0", from: "phone, IL, US", at: expect.any(String), seen: expect.any(String) }],
  });
  expect(await db.moderationNotice.count()).toBe(0);
  // Their page keeps its old picture, and says nothing about the new one.
  const mine = await editor().read();
  expect([mine.photo, mine.own]).toEqual([
    "/media/photos/00000000000000aa.jpg",
    { photo: "/media/photos/00000000000000aa.jpg", banner: null, checks: { photo: null, banner: null } },
  ]);
  expect(await serves("photos/00000000000000aa.jpg")).toEqual([200, 206]);
  expect(await waits()).toEqual([]);
});

for (const by of [rae, lena, ava])
  for (const kind of ["photo", "banner"] as const)
    for (const checked of [true, false])
      it(`locks a ${checked ? "checked" : "new"} ${kind} that is up for the ${by.job}, and takes it off the page in the same moment`, async () => {
        const { id, key, seen } = await up(kind, checked),
          room = by === rae ? "reports" : "find";
        expect(await serves(key)).toEqual([200, 206]);
        // Its file hasn't moved yet, so only the transaction itself has shut it.
        const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
          mend = breaks("get", /^photos|^pages/);
        expect(await lockSeen(by, room === "reports" ? onReport(seen) : seen)).toBe(204);
        mend();
        quiet.mockRestore();
        expect([
          await bytesAt(key),
          await serves(key),
          (await page()).photoKey,
          (await page()).extra?.bannerKey ?? null,
        ]).toEqual([[...plain], [404], null, null]);
        const row = await db.childSafetyCase.findFirstOrThrow({ where: { key } });
        expect(row).toMatchObject({
          kind,
          wasUp: true,
          uploaderId: "leo",
          lockedById: by.userId,
          sentAt: checked ? sent : null,
          ...(checked && { subjectId: id }),
        });
        expect(await openCase(row.id)).toMatchObject({
          moving: false,
          wasUp: true,
          sentAt: checked ? sent.toISOString() : null,
        });
        expect([await bytesAt(key), await bytesAt(row.lockedKey), await serves(row.lockedKey)]).toEqual([
          null,
          [...plain],
          [404],
        ]);
        expect(await db.mediaCheck.count({ where: { key } })).toBe(0);
        expect((await lines("child_safety.lock")).at(-1)).toMatchObject({
          actorId: by.userId,
          room,
          subjectKind: kind,
          subjectId: row.subjectId,
          detail: { case: row.id },
        });
        // The next one they put up is their own business, and leaves the case alone.
        await editor()[kind](other);
        await editor()[kind](null);
        expect(await bytesAt(row.lockedKey)).toEqual([...plain]);
        // A second press finds it gone, and a wrong call goes back to Held, not to the page.
        expect(await lockSeen(by, seen)).toBe(409);
        await looked(row.id);
        expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
        expect([await waits(), (await page()).photoKey]).toEqual([[row.subjectId], null]);
        expect(await held(rae, row.subjectId, letShow)).toBe(204);
        expect(await serves(key)).toEqual([200, 206]);
        await editor()[kind](null);
        expect(await db.moderationNotice.count({ where: { kind: { not: "picture_back" } } })).toBe(0);
      });

it("locks only the picture that was seen, for someone who may decide, and never their own", async () => {
  const { key, seen } = await up(),
    mine = await up("banner", true, "rae");
  const newer = { ...seen, key: "photos/00000000000000ff.jpg" };
  await files.put(newer.key, plain);
  for (const [staff, body, status] of [
    [null, seen, 404],
    [helper, seen, 404],
    [rae, newer, 409],
    [rae, { ...seen, kind: "banner" }, 409],
    [rae, { ...seen, account: "mia" }, 409],
    [rae, { ...seen, account: "nobody" }, 409],
    [rae, mine.seen, 404],
    [rae, { ...seen, extra: 1 }, 400],
    [rae, { ...seen, kind: "link" }, 400],
    [rae, { ...seen, room: "held" }, 400],
    [rae, { ...seen, key: null }, 400],
    [rae, {}, 400],
    [rae, onReport(mine.seen), 404],
    [helper, onReport(seen), 404],
    [rae, onReport({ ...seen, account: "nobody" }), 409],
    [rae, onReport({ ...seen, account: "Not an address" }), 409],
    [rae, onReport({ ...seen, account: "mia" }), 409],
    [rae, onReport(newer), 409],
    [rae, { ...seen, room: "reports" }, 400],
    [rae, { ...onReport(seen), room: "find" }, 400],
    [rae, { ...seen, page: "leo" }, 400],
    [rae, { ...onReport(seen), account: "leo" }, 400],
  ] as const)
    expect(await lockSeen(staff, body), JSON.stringify(body)).toBe(status);
  expect(await lockSeen(rae, seen, { origin: "https://elsewhere.test" })).toBe(403);
  expect([
    await db.childSafetyCase.count(),
    (await page()).photoKey,
    await serves(key),
    await serves(mine.key),
  ]).toEqual([0, key, [200, 206], [200, 206]]);
  const shown = (staff: Staff, account: string) => putUp({ userId: staff.userId, staff, viewer: {} } as never, account);
  expect([
    await shown(rae, "leo"),
    await shown(helper, "leo"),
    await shown(rae, "rae"),
    await shown(rae, "nobody"),
  ]).toEqual([[{ kind: "photo", key }], [], [], []]);
  // The line and the case are one transaction with the page.
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT nothing_new CHECK (false) NOT VALID`;
  try {
    await expect(press(lockUp, rae, "", seen)).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT nothing_new`;
  }
  expect([await db.childSafetyCase.count(), (await page()).photoKey, await serves(key)]).toEqual([0, key, [200, 206]]);
  // With nobody else to ask, they lock their own.
  await db.staffMember.updateMany({ where: { userId: { not: "rae" } }, data: { endedAt: sent } });
  expect([await shown(rae, "rae"), await lockSeen(rae, mine.seen)]).toEqual([[{ kind: "banner", key: mine.key }], 204]);
  expect((await lines("child_safety.lock")).at(-1)).toMatchObject({ actorId: "rae", doneAlone: true });
});

it("shows what is up on the account page to those who may lock it, and takes it from there once it is locked", async () => {
  const photo = await up(),
    banner = await up("banner", false),
    mine = await up("photo", true, "rae");
  const both: PutUp[] = [
    { kind: "photo", key: photo.key },
    { kind: "banner", key: banner.key },
  ];
  const ticked: Staff = { userId: "mia", job: "help", ticks: ["safety"] },
    money: Staff = { userId: "mia", job: "money", ticks: [] };
  for (const [staff, owner] of [
    [rae, false],
    [lena, false],
    [ava, true],
    [ticked, false],
  ] as const)
    expect(await tile(staff), staff.job).toEqual({ pictures: both, owner });
  for (const staff of [helper, money]) expect(await tile(staff), staff.job).toEqual({ pictures: [], owner: false });
  expect([
    (await tile(rae, "rae")).pictures,
    (await tile(lena, "rae")).pictures,
    (await tile(rae, "lena")).pictures,
  ]).toEqual([[], [{ kind: "photo", key: mine.key }], []]);
  // One that only waits is Held's, not this page's.
  await waiting("photo", { ownerId: "lena" });
  expect((await tile(rae, "lena")).pictures).toEqual([]);
  // What the page gave is what the press takes.
  const [first] = (await tile(rae)).pictures;
  expect(await lockSeen(rae, { account: "leo", ...first, room: "find" })).toBe(204);
  expect((await tile(rae)).pictures).toEqual([both[1]!]);
  expect(await lines("child_safety.lock")).toMatchObject([
    { actorId: "rae", room: "find", subjectKind: "photo", subjectId: photo.id },
  ]);
  await db.staffMember.updateMany({ where: { userId: { not: "rae" } }, data: { endedAt: sent } });
  expect((await tile(rae, "rae")).pictures).toEqual([{ kind: "photo", key: mine.key }]);
});

it("changes nothing for someone who was taken off staff after they were let in", async () => {
  const shown = await up(),
    noFile = await up("banner"),
    late = await waiting(),
    none = await waiting("photo", { stored: false }),
    { row } = await locked("banner");
  await files.delete(noFile.key);
  const presses: Record<string, () => Promise<Response>> = {
    "locks one that is up": () => press(lockUp, rae, "", shown.seen),
    "locks one that is up with no file": () => press(lockUp, rae, "", noFile.seen),
    "locks one that waits": () => press(decide, rae, late.id, lock),
    "locks one that waits with no file": () => press(decide, rae, none.id, lock),
    "opens the picture": () => press(answer, ava, row.id, { do: "show" }),
    "reports it": () => press(answer, ava, row.id, { do: "report", number: "123456789" }),
    "says it isn't harm": () => press(answer, ava, row.id, notHarm),
  };
  const everything = async () =>
    JSON.stringify([
      await db.childSafetyCase.findMany(),
      await db.mediaCheck.findMany({ orderBy: { id: "asc" } }),
      await db.staffRecord.findMany({ orderBy: { id: "asc" } }),
      await db.moderationNotice.findMany(),
      await page(),
      files.keys().toSorted(),
    ]);
  const lost: Record<string, () => Promise<unknown>> = {
    "taken off staff": () => db.staffMember.updateMany({ data: { endedAt: sent } }),
    "given another job": () => db.staffMember.updateMany({ data: { job: "help" } }),
    "signed out of staff": () => db.staffSession.updateMany({ data: { endedAt: sent } }),
  };
  for (const [how, lose] of Object.entries(lost)) {
    await lose();
    const before = await everything();
    for (const [what, go] of Object.entries(presses)) {
      const said = await go();
      expect([said.status, await said.text(), said.headers.get("cache-control")], how + " " + what).toEqual([
        404,
        "",
        "private, no-store",
      ]);
      expect(await everything(), how + " " + what).toBe(before);
    }
    for (const { userId, job } of [rae, lena, ava]) await atWork(db, userId, job);
  }
  expect([await bytesAt(shown.key), await bytesAt(late.key), await bytesAt(row.lockedKey)]).toEqual([
    [...plain],
    [...plain],
    [...plain],
  ]);
  // The same presses by someone still there go through.
  expect([
    (await presses["locks one that is up"]!()).status,
    (await presses["locks one that is up with no file"]!()).status,
    (await presses["says it isn't harm"]!()).status,
  ]).toEqual([204, 422, 200]);
});

it("goes one way when a picture that is up is locked as its owner replaces it, removes it or is deleted", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  for (let round = 0; round < 7; round++) {
    const kind = round % 2 ? "photo" : "banner",
      { key, seen } = await up(kind, round % 3 > 0),
      last = round === 6;
    if (last) {
      await requestDeletion(deps, "leo");
      clock.advance(15 * DAY);
    }
    const against = last ? () => purgeDueAccounts(deps) : () => editor()[kind](round % 4 < 2 ? null : other);
    const [won] = await Promise.all([lockSeen(rae, seen), against()]);
    const row = await db.childSafetyCase.findFirst({ where: { key } });
    if (row) {
      expect(won).toBe(204);
      expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([null, [...plain]]);
    } else expect([won, await bytesAt(key)]).toEqual([409, null]);
    expect(await serves(key)).toEqual([404]);
  }
});

it("keeps a picture that was up when someone locks it as the account is being deleted", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  const first = await up("photo", false),
    late = await up("banner");
  expect(await lockSeen(rae, first.seen)).toBe(204);
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  const remove = files.delete.bind(files),
    said: number[] = [];
  files.delete = async key => {
    if (!said.length) said.push(await lockSeen(rae, late.seen));
    await remove(key);
  };
  expect(await purgeDueAccounts(deps)).toBe(1);
  // Too late for the one whose file was already on its way out: it is refused and not half locked.
  const [row] = await db.childSafetyCase.findMany();
  expect([said, await db.childSafetyCase.count(), await bytesAt(late.key), await bytesAt(row!.lockedKey)]).toEqual([
    [409],
    1,
    null,
    [...plain],
  ]);
});

it("changes nothing when it can't be locked", async () => {
  const mine = await waiting("photo", { ownerId: "rae" }),
    none = await waiting("photo", { stored: false }),
    { id, key } = await waiting();
  const link = await db.mediaCheck.create({
    data: { ownerId: "leo", kind: "link", key: "a-link", state: "held", at: sent },
  });
  const before = JSON.stringify([await db.mediaCheck.findMany({ orderBy: { id: "asc" } }), files.keys()]);
  expect(await held(rae, mine.id, lock)).toBe(404);
  expect(await held(rae, none.id, lock)).toBe(422);
  expect(await held(rae, link.id, lock)).toBe(409);
  expect(await held(helper, id, lock)).toBe(404);
  expect((await press(decide, rae, id, lock, { origin: "https://elsewhere.test" })).status).toBe(403);
  expect(JSON.stringify([await db.mediaCheck.findMany({ orderBy: { id: "asc" } }), files.keys()])).toBe(before);
  // The line and the case are one transaction with the lock.
  for (const table of ["StaffRecord", "ChildSafetyCase"]) {
    await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD CONSTRAINT nothing_new CHECK (false) NOT VALID`);
    try {
      await expect(press(decide, rae, id, lock)).rejects.toThrow();
    } finally {
      await db.$executeRawUnsafe(`ALTER TABLE "${table}" DROP CONSTRAINT nothing_new`);
    }
  }
  expect(await db.childSafetyCase.count()).toBe(0);
  expect(await bytesAt(key)).toEqual([...plain]);
});

it("serves nobody the old key, the new key or the case, and only the Owner the picture", async () => {
  for (const kind of ["photo", "banner"] as const) {
    const { key, row } = await locked(kind),
      before = (await lines("child_safety.show")).length;
    // Even a file that comes back to the old key is served to nobody.
    await files.put(key, plain);
    for (const at of [key, row.lockedKey]) expect(await serves(at), at).toEqual([404]);
    for (const staff of [
      null,
      helper,
      rae,
      lena,
      { userId: "mia", job: "read_only", ticks: ["safety"] },
      { userId: "mia", job: "money", ticks: [] },
    ] as (Staff | null)[]) {
      expect(((await room(staff)) as Response).status).toBe(404);
      expect(((await room(staff, row.id)) as Response).status).toBe(404);
      for (const body of [{ do: "show" }, { do: "report", number: "12345" }, notHarm]) {
        const refused = await press(answer, staff, row.id, body);
        expect([refused.status, await refused.text(), refused.headers.get("cache-control")]).toEqual([
          404,
          "",
          "private, no-store",
        ]);
      }
    }
    expect((await press(answer, ava, row.id, { do: "show" }, { origin: "https://elsewhere.test" })).status).toBe(403);
    expect(await lines("child_safety.show")).toHaveLength(before);
    const shown = await press(answer, ava, row.id, { do: "show" });
    expect([
      shown.status,
      shown.headers.get("cache-control"),
      shown.headers.get("content-type"),
      shown.headers.get("x-content-type-options"),
      shown.headers.get("content-disposition"),
    ]).toEqual([200, "private, no-store", "image/jpeg", "nosniff", null]);
    expect([...new Uint8Array(await shown.arrayBuffer())]).toEqual([...plain]);
    expect((await lines("child_safety.show")).at(-1)).toMatchObject({
      actorId: "ava",
      subjectKind: "child_safety",
      subjectId: row.id,
      detail: null,
    });
  }
  expect(((await room(ava, "missingcase0000000000000")) as Response).status).toBe(404);
  expect((await press(answer, ava, "missingcase0000000000000", { do: "show" })).status).toBe(409);
});

it("lets no other press, upload, removal or job change a locked picture", async () => {
  for (const kind of ["photo", "banner"] as const) {
    const { id, row } = await locked(kind);
    const same = async () => {
      expect(await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).toEqual(row);
      expect(await bytesAt(row.lockedKey)).toEqual([...plain]);
      expect(await db.mediaCheck.count({ where: { id } })).toBe(0);
    };
    for (const by of [rae, lena, ava])
      for (const body of [letShow, keepOut, lock]) expect(await held(by, id, body)).toBe(409);
    await same();
    // Many at once: the others go through, and this one doesn't.
    const rest = await waiting(kind);
    expect(await Promise.all([id, rest.id].map(one => held(rae, one, keepOut)))).toEqual([409, 204]);
    await editor()[kind](other);
    await same();
    await editor()[kind](null);
    await same();
    const swept = await sweep({
      request: new Request(origin, { method: "POST", headers: { authorization: "Bearer a-secret-for-the-jobs" } }),
      locals: locals(null),
    } as never);
    expect(swept.status).toBe(200);
    await same();
  }
  expect(await lines("child_safety.lock")).toHaveLength(2);
});

it("keeps the file of a picture that was up, whatever its owner does to the page and whatever cleans up after", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  for (const kind of ["photo", "banner"] as const)
    for (const checked of [true, false]) {
      const { id, key, seen } = await up(kind, checked);
      expect(await lockSeen(rae, seen)).toBe(204);
      const row = await db.childSafetyCase.findFirstOrThrow({ where: { key } });
      const roads: Record<string, () => Promise<unknown>> = {
        "puts up another": () => editor()[kind](other),
        "puts up a third": () => editor()[kind](other),
        "removes it": () => editor()[kind](null),
        "takes the page down": () => editor().takeDown("leo"),
        "puts it back": () => editor().putBack(),
        // Told about it by somebody who read it before the lock.
        "forgets it": () => forgetPictures([{ key }, { key, id }]),
        sweeps: () =>
          Promise.resolve(
            sweep({
              request: new Request(origin, {
                method: "POST",
                headers: { authorization: "Bearer a-secret-for-the-jobs" },
              }),
              locals: locals(null),
            } as never),
          ),
      };
      for (const [road, go] of Object.entries(roads)) {
        await go();
        expect(await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } }), road).toEqual(row);
        expect(
          [await bytesAt(row.lockedKey), await bytesAt(key), await serves(key), await serves(row.lockedKey)],
          road,
        ).toEqual([[...plain], null, [404], [404]]);
      }
    }
  const kept = await db.childSafetyCase.findMany();
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  expect(await purgeDueAccounts(deps)).toBe(1);
  expect(await db.makerPage.count({ where: { userId: "leo" } })).toBe(0);
  expect(kept).toHaveLength(4);
  expect(await db.childSafetyCase.findMany()).toEqual(kept);
  for (const { key, lockedKey } of kept)
    expect([await bytesAt(lockedKey), await serves(key)]).toEqual([[...plain], [404]]);
});

it("beats every other answer about the same file", async () => {
  for (const kind of ["photo", "banner"] as const) {
    const { key, seen } = await up(kind);
    expect(await serves(key)).toEqual([200, 206]);
    expect(await lockSeen(rae, seen)).toBe(204);
    // Suppose its file, its check and its place on the page all came back.
    await files.put(key, plain);
    await db.makerPage.update({
      where: { userId: "leo" },
      data: kind === "photo" ? { photoKey: key } : { extra: { update: { bannerKey: key } } },
    });
    for (const state of ["shown", "held", "checking", "refused"] as const) {
      await db.mediaCheck.upsert({
        where: { kind_key: { kind, key } },
        update: { state },
        create: { ownerId: "leo", kind, key, state, at: sent },
      });
      expect(await serves(key), state).toEqual([404]);
    }
  }
});

for (const kind of ["photo", "banner"] as const)
  for (const checked of [true, false])
    for (const first of ["down", "lock"] as const)
      it(`beats a page Ruken took down with a ${checked ? "checked" : "new"} ${kind}, the ${first === "down" ? "page" : "lock"} first, whatever happens to the page after`, async () => {
        const takeDown = async () => {
          await db.makerPage.update({ where: { userId: "leo" }, data: { listed: false } });
          await db.pageTakedown.create({ data: { pageUserId: "leo", reason: "sexual", byId: "lena", at: sent } });
        };
        const putBack = async () => {
          await db.pageTakedown.updateMany({ data: { liftedAt: new Date(), liftedById: "lena" } });
          expect(await editor().putBack()).toBeNull();
        };
        const own = [404, 200, 206];
        const { key, seen } = await up(kind, checked);
        if (first === "down") {
          await takeDown();
          // Its owner and those who decide still see it on a page that is only down.
          expect(await serves(key)).toEqual(own);
        }
        // Its file hasn't moved yet, so only the lock itself has shut it.
        const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
          mend = breaks("get", /^photos|^pages/);
        expect(await lockSeen(rae, onReport(seen))).toBe(204);
        mend();
        quiet.mockRestore();
        if (first === "lock") await takeDown();
        // Coming off a page that is down leaves a row for a picture. The lock leaves none.
        expect([await db.mediaCheck.count({ where: { key } }), await bytesAt(key), await serves(key)]).toEqual([
          0,
          [...plain],
          [404],
        ]);
        // Suppose the page still named it: whose page is down says nothing about a locked one.
        const names = (key: string | null) =>
          db.makerPage.update({
            where: { userId: "leo" },
            data:
              kind === "photo"
                ? { photoKey: key }
                : { extra: { upsert: { create: { bannerKey: key, changedAt: sent }, update: { bannerKey: key } } } },
          });
        await names(key);
        for (const [viewer, isStaff] of [
          [null, false],
          ["leo", false],
          ["rae", true],
        ] as const)
          expect(await accessByCheck(key, viewer, isStaff, true)).toBeNull();
        expect(await serves(key)).toEqual([404]);
        await names(null);
        const row = await db.childSafetyCase.findFirstOrThrow({ where: { key, notHarmAt: null } });
        expect(await openCase(row.id)).toMatchObject({ moving: false, wasUp: true });
        // Neither what its owner does next nor the page coming back opens it or deletes it.
        for (const go of [
          () => editor()[kind](other),
          () => editor()[kind](other),
          () => editor()[kind](null),
          putBack,
          takeDown,
          () => editor()[kind](other),
        ]) {
          await go();
          expect([await bytesAt(row.lockedKey), await bytesAt(key), await serves(key)]).toEqual([
            [...plain],
            null,
            [404],
          ]);
        }
        // A wrong call is a held picture again, and one let in on a page that is still down waits with the page.
        await looked(row.id);
        expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
        expect([await waits(), await serves(key)]).toEqual([[row.subjectId], own]);
        expect(await held(rae, row.subjectId, letShow)).toBe(204);
        expect(await serves(key)).toEqual(own);
        await putBack();
        expect([await serves(key), await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([
          [200, 206],
          [...plain],
          [...plain],
        ]);
        await editor()[kind](null);
      });

it("gives a report on their page what is up for those who may lock it, and never who reported it", async () => {
  const photo = await up(),
    banner = await up("banner", false),
    at = sent;
  await db.pageReport.create({
    data: { userId: "mia", pageUserId: "leo", reason: "sexual", madeAt: at, changedAt: at },
  });
  const report = async (staff: Staff, handle = "leo") =>
    (
      (await reportedPageCase({ url: new URL(origin), params: { handle }, locals: locals(staff) } as never)) as {
        view: ReportedPage;
      }
    ).view;
  const both: PutUp[] = [
    { kind: "photo", key: photo.key },
    { kind: "banner", key: banner.key },
  ];
  for (const [staff, owner] of [
    [rae, false],
    [lena, false],
    [ava, true],
  ] as const)
    expect(await report(staff), staff.job).toMatchObject({ pictures: both, owner });
  const view = await report(rae);
  // A made-up id has no address to open.
  expect(view.account).toBeNull();
  expect(JSON.stringify(view)).not.toContain("mia");
  await up("photo", true, "rae");
  expect((await report(rae, "rae")).pictures).toEqual([]);
  // What the page gave is what the press takes, and what was opened isn't what would be decided on any more.
  expect(await lockSeen(rae, { room: "reports", page: view.handle, ...view.pictures[0] })).toBe(204);
  expect(await lines("child_safety.lock")).toMatchObject([
    { actorId: "rae", room: "reports", subjectKind: "photo", subjectId: photo.id },
  ]);
  expect(await decidePage("leo", pressBy("rae"), view.version, { do: "leave-up" })).toBe("changed");
  const now = await report(rae);
  expect([now.photo, now.pictures]).toEqual([null, [both[1]!]]);
  expect(await decidePage("leo", pressBy("rae"), now.version, { do: "take-down", reason: "sexual" })).toBe("done");
  expect((await report(rae)).pictures).toEqual([both[1]!]);
});

it("keeps the case and its file when the account is deleted, before or while it is locked", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  const first = await locked(),
    late = await waiting("banner");
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  // Someone presses just as the job has read which files to delete.
  const remove = files.delete.bind(files),
    said: number[] = [];
  files.delete = async key => {
    if (!said.length) said.push(await held(rae, late.id, lock));
    await remove(key);
  };
  expect(await purgeDueAccounts(deps)).toBe(1);
  expect(said).toEqual([409]);
  expect([await bytesAt(late.key), await bytesAt(first.row.lockedKey)]).toEqual([null, [...plain]]);
  expect(await db.childSafetyCase.findMany()).toEqual([first.row]);
  expect(await db.mediaCheck.count()).toBe(0);
  expect(await db.user.findUniqueOrThrow({ where: { id: "leo" } })).toMatchObject({ phoneNumber: null });
  // What was copied is still there for the report, and so is the picture.
  const view = await openCase(first.row.id);
  expect([view.facts!.phone, view.facts!.signIns[0]!.ip, view.name]).toEqual([
    "+13125550100",
    "203.0.113.0",
    "Name of leo",
  ]);
  expect((await press(answer, ava, view.id, { do: "show" })).status).toBe(200);
});

it("keeps the picture of a wrong call whose page is gone for 7 days, and never deletes one that was reported or still waits", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  const wrong = await locked(),
    late = await locked("banner"),
    mia = await waiting("photo", { ownerId: "mia" });
  expect(await held(rae, mia.id, lock)).toBe(204);
  const unanswered = await db.childSafetyCase.findFirstOrThrow({ where: { uploaderId: "mia" } });
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  expect(await purgeDueAccounts(deps)).toBe(1);
  expect(await openCase(wrong.row.id)).toMatchObject({ pageGone: true, standing: null, clearsAt: null });
  for (const { row } of [wrong, late])
    expect(await (await press(answer, ava, row.id, notHarmGone)).json()).toEqual({ result: "kept" });
  await hourly();
  await openCase(wrong.row.id);
  for (const { key, row } of [wrong, late]) {
    expect([await bytesAt(key), await bytesAt(row.lockedKey), await serves(key), await serves(row.lockedKey)]).toEqual([
      null,
      [...plain],
      [404],
      [404],
    ]);
    expect(await caseOf(row.id)).toEqual({
      ...row,
      notHarmAt: expect.any(Date),
      notHarmById: "ava",
      clearsAt: expect.any(Date),
      settledAt: expect.any(Date),
    });
  }
  // The store can't delete one of them. Its details are gone by then, so it takes no report, and the next run deletes the file.
  await passes(7 * DAY, wrong.row.id, late.row.id);
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
    mend = breaks("delete", new RegExp(late.row.lockedKey));
  await hourly();
  mend();
  quiet.mockRestore();
  const both = [wrong.row.id, late.row.id].toSorted();
  expect([await bytesAt(wrong.row.lockedKey), await caseOf(wrong.row.id)]).toMatchObject([
    null,
    { facts: {}, settledAt: expect.any(Date) },
  ]);
  expect([await bytesAt(late.row.lockedKey), await caseOf(late.row.id), (await cleared()).toSorted()]).toMatchObject([
    [...plain],
    { facts: {}, settledAt: null },
    both,
  ]);
  expect(await report(late.row.id)).toBe(409);
  await hourly();
  expect([await bytesAt(late.row.lockedKey), await caseOf(late.row.id), (await cleared()).toSorted()]).toMatchObject([
    null,
    { facts: {}, settledAt: expect.any(Date) },
    both,
  ]);
  expect([await caseOf(unanswered.id), await bytesAt(unanswered.lockedKey), await db.mediaCheck.count()]).toEqual([
    unanswered,
    [...plain],
    0,
  ]);
});

it("clears a wrong call 7 days after it and no sooner, by the hourly job alone, and keeps that it was locked, when and by whom", async () => {
  const { id, key, row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  const closed = await caseOf(row.id);
  expect(closed).toEqual({
    ...row,
    notHarmAt: expect.any(Date),
    notHarmById: "ava",
    clearsAt: new Date(closed.notHarmAt!.getTime() + 7 * DAY),
    settledAt: expect.any(Date),
  });
  expect((await lines("child_safety.not_harm")).at(-1)).toMatchObject({
    actorId: "ava",
    subjectId: row.id,
    detail: { back: true },
  });
  // The picture is back at once, and everything else waits.
  expect([await waits(), await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([[id], [...plain], [...plain]]);
  await hourly();
  await passes(7 * DAY - 60_000, row.id);
  await hourly();
  const almost = await caseOf(row.id);
  expect([almost.facts, await bytesAt(row.lockedKey), await cleared()]).toEqual([row.facts, [...plain], []]);
  // The database's clock says when, so a job whose own runs ahead does nothing, and the database refuses the change by itself.
  await clearCase(row.id, files, new TestClock(new Date(Date.now() + DAY).toISOString()));
  await keeps(row.id, { facts: {} });
  expect([await caseOf(row.id), await bytesAt(row.lockedKey), await cleared()]).toEqual([almost, [...plain], []]);

  await passes(60_000, row.id);
  const due = await caseOf(row.id);
  // Opening it is no reason to clear it.
  expect(await openCase(row.id)).toMatchObject({
    name: "Name of leo",
    facts: { phone: "+13125550100" },
    clearsAt: due.clearsAt!.toISOString(),
  });
  expect([await caseOf(row.id), await bytesAt(row.lockedKey)]).toEqual([due, [...plain]]);
  await hourly();
  await hourly();
  const after = await caseOf(row.id);
  expect(after).toEqual({ ...due, facts: {}, clearsAt: expect.any(Date), settledAt: expect.any(Date) });
  expect(JSON.stringify(after)).not.toMatch(/Name of|\+1312|203\.0|paper\.test|2010-03-04|"IL"/);
  expect([await bytesAt(key), await bytesAt(row.lockedKey), await waits()]).toEqual([[...plain], null, [id]]);
  expect(await lines("child_safety.clear")).toEqual([
    {
      actor: "system",
      actorId: null,
      job: null,
      action: "child_safety.clear",
      room: "child_safety",
      subjectKind: "child_safety",
      subjectId: row.id,
      why: null,
      doneAlone: false,
      aiCallId: null,
      detail: null,
    },
  ]);
  expect(await openCase(row.id)).toMatchObject({
    name: null,
    facts: null,
    uploaderId: "leo",
    lockedAt: row.lockedAt.toISOString(),
    lockedBy: "Name of rae",
  });
  expect((await cases()).map(({ id, name }) => [id, name])).toEqual([[row.id, null]]);
  expect(await report(row.id)).toBe(409);
});

it("clears nothing about a person while another case of theirs is open or reported", async () => {
  const first = await locked(),
    second = await locked("banner"),
    told = await locked();
  for (const { row } of [first, second]) expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY, first.row.id, second.row.id);
  // Each run gives those it leaves the time it ran, so nobody else waits behind them.
  const both = async () => [
      { ...(await caseOf(first.row.id)), clearsAt: null },
      { ...(await caseOf(second.row.id)), clearsAt: null },
    ],
    before = await both();
  const same = async (what: string) => {
    await hourly();
    for (const { row } of [first, second]) await clearCase(row.id, files);
    expect([await both(), await cleared()], what).toEqual([before, []]);
    for (const { row } of [first, second, told]) expect(await bytesAt(row.lockedKey), what).toEqual([...plain]);
    for (const { row } of [first, second]) await keeps(row.id, { facts: {} }, what);
  };
  await same("one is open");
  expect(await report(told.row.id)).toBe(204);
  await same("one was reported");
  expect(await openCase(told.row.id)).toMatchObject({ reportNumber: "123456789", facts: { phone: "+13125550100" } });
});

it("finishes a wrong call once the person's other case is one too, and never holds up someone else's", async () => {
  const first = await locked(),
    other = await locked("banner"),
    mia = await waiting("photo", { ownerId: "mia" });
  expect(await held(rae, mia.id, lock)).toBe(204);
  const { id: theirs } = await db.childSafetyCase.findFirstOrThrow({ where: { uploaderId: "mia" } });
  await looked(theirs);
  for (const id of [first.row.id, theirs]) expect(await wrongCall(id)).toBe(200);
  await passes(7 * DAY, first.row.id, theirs);
  await hourly();
  expect(await cleared()).toEqual([theirs]);
  expect(await wrongCall(other.row.id)).toBe(200);
  await hourly();
  // The other one has 7 days of its own.
  expect([await cleared(), (await caseOf(other.row.id)).facts]).toEqual([[theirs, first.row.id], other.row.facts]);
});

it("keeps everything about a picture that was locked twice while either lock stands", async () => {
  for (const answered of ["open", "reported"] as const) {
    const { id, key, row } = await locked();
    expect(await wrongCall(row.id)).toBe(200);
    expect(await held(rae, id, lock)).toBe(204);
    const again = await db.childSafetyCase.findFirstOrThrow({ where: { key, notHarmAt: null } });
    if (answered === "reported") expect(await report(again.id)).toBe(204);
    // Suppose the second one was put up by someone else: the file alone holds it back.
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
    await db.childSafetyCase.update({ where: { id: again.id }, data: { uploaderId: "mia" } });
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;
    await passes(7 * DAY, row.id);
    await hourly();
    await clearCase(row.id, files);
    expect(
      [(await caseOf(row.id)).facts, await bytesAt(row.lockedKey), await bytesAt(again.lockedKey), await bytesAt(key)],
      answered,
    ).toEqual([row.facts, [...plain], [...plain], null]);
    await keeps(row.id, { facts: {} });
  }
  expect(await cleared()).toEqual([]);
});

it("refuses a wrong call that doesn't say what the page showed, or says what is no longer so", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  const { id, key, row } = await locked(),
    late = await locked("banner");
  const same = async (what: string) => {
    // A press that got as far as looking at the page leaves the move to be marked as finished again, and nothing else.
    expect(
      [
        { ...(await caseOf(row.id)), settledAt: row.settledAt },
        await db.mediaCheck.count({ where: { id } }),
        await lines("child_safety.not_harm"),
      ],
      what,
    ).toEqual([row, 0, []]);
    expect([await bytesAt(row.lockedKey), await bytesAt(key)], what).toEqual([[...plain], null]);
  };
  // A tab from before this was asked for sends nothing about it.
  for (const body of [
    { do: "not-harm" },
    { do: "not-harm", gone: null },
    { do: "not-harm", gone: "false" },
    { ...notHarm, number: "12345" },
    { do: "show", gone: false },
    { do: "report", number: "12345", gone: false },
  ])
    expect(await wrongCall(row.id, body), JSON.stringify(body)).toBe(400);
  await same("nothing said");
  expect(await wrongCall(row.id, notHarmGone)).toBe(409);
  await same("said to be gone");
  // The page went after the Owner opened the case.
  expect(await openCase(row.id)).toMatchObject({ pageGone: false });
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  expect(await purgeDueAccounts(deps)).toBe(1);
  expect(await wrongCall(row.id)).toBe(409);
  await same("gone meanwhile");
  await hourly();
  expect(await caseOf(late.row.id)).toEqual(late.row);
  expect(await wrongCall(row.id, notHarmGone)).toBe(200);
});

it("clears a wrong call whose account was deleted during the 7 days, with the picture that had gone back", async () => {
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  const { key, row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  expect(await purgeDueAccounts(deps)).toBe(1);
  // The one that went back goes with the account, and the case keeps its copy until its time.
  await hourly();
  expect([await bytesAt(key), await bytesAt(row.lockedKey), (await caseOf(row.id)).facts]).toEqual([
    null,
    [...plain],
    row.facts,
  ]);
  await passes(7 * DAY, row.id);
  await hourly();
  expect([await bytesAt(key), await bytesAt(row.lockedKey), (await caseOf(row.id)).facts, await cleared()]).toEqual([
    null,
    null,
    {},
    [row.id],
  ]);
});

it("never touches a wrong call from before this, whether the job runs or it is opened", async () => {
  const back = await locked(),
    stuck = await locked("banner"),
    halfway = await locked();
  // As the version before left them: one went back to Held, the file of one whose page was gone stayed locked, and one was still moving.
  await files.put(back.key, plain);
  await files.delete(back.row.lockedKey);
  await db.mediaCheck.create({
    data: { id: back.id, ownerId: "leo", kind: "photo", key: back.key, state: "held", at: sent },
  });
  await files.put(halfway.key, plain);
  for (const [{ row }, settledAt] of [
    [back, sent],
    [stuck, sent],
    [halfway, null],
  ] as const)
    await db.childSafetyCase.update({
      where: { id: row.id },
      data: { notHarmAt: sent, notHarmById: "ava", settledAt },
    });
  const everything = async () =>
      JSON.stringify([
        await db.childSafetyCase.findMany({ orderBy: { id: "asc" } }),
        files.keys().toSorted(),
        await db.mediaCheck.findMany(),
      ]),
    before = await everything();
  for (const { row } of [back, stuck, halfway]) {
    await hourly();
    expect(await openCase(row.id)).toMatchObject({ clearsAt: null, facts: { phone: "+13125550100" } });
    await clearCase(row.id, files);
    expect([await report(row.id), await wrongCall(row.id)]).toEqual([409, 409]);
    // Nothing can give one a time to be cleared, or clear it without.
    for (const data of [
      { facts: {} },
      { clearsAt: sent },
      { clearsAt: sent, facts: {} },
      { clearsAt: new Date(Date.now() + 8 * DAY) },
    ])
      await keeps(row.id, data, JSON.stringify(data));
  }
  expect([await everything(), await cleared()]).toEqual([before, []]);
});

it("takes a report's number for a wrong call until it is cleared, and then nothing about it is", async () => {
  for (const since of ["held", "showing", "kept out", "locked again"] as const) {
    const { id, key, row } = await locked();
    expect(await wrongCall(row.id)).toBe(200);
    if (since === "showing") expect([await held(rae, id, letShow), await serves(key)]).toEqual([204, [200, 206]]);
    if (since === "kept out") expect(await held(rae, id, keepOut)).toBe(204);
    if (since === "locked again") expect(await held(rae, id, lock)).toBe(204);
    // Late, and past its time too, as long as the job hasn't run.
    await passes(8 * DAY, row.id);
    expect(await report(row.id), since).toBe(204);
    expect(await caseOf(row.id), since).toEqual({
      ...row,
      reportNumber: "123456789",
      reportedAt: expect.any(Date),
      reportedById: "ava",
      settledAt: expect.any(Date),
    });
    expect(
      [await db.mediaCheck.count({ where: { key } }), (await page()).photoKey, await serves(key), await waits()],
      since,
    ).toEqual([0, null, [404], []]);
    expect([await bytesAt(key), await bytesAt(row.lockedKey)], since).toEqual([null, [...plain]]);
    expect((await lines("child_safety.report")).at(-1)).toMatchObject({
      actorId: "ava",
      subjectId: row.id,
      detail: { late: true },
    });
    // Who said it wasn't harm is still in the record.
    expect((await lines("child_safety.not_harm")).at(-1)).toMatchObject({ actorId: "ava", subjectId: row.id });
    // The same picture can't go back by its other lock.
    if (since === "locked again") {
      const { id: other } = await db.childSafetyCase.findFirstOrThrow({ where: { key, reportedAt: null } });
      await looked(other);
      expect(await (await press(answer, ava, other, notHarm)).json()).toEqual({ result: "already" });
    }
    const reported = await caseOf(row.id);
    await hourly();
    expect(
      [
        await report(row.id, "987654321"),
        await wrongCall(row.id),
        (await press(answer, ava, row.id, { do: "show" })).status,
      ],
      since,
    ).toEqual([409, 409, 200]);
    expect(await caseOf(row.id), since).toEqual(reported);
  }
  expect(await cleared()).toEqual([]);
});

it("says so when another case about the picture was reported, and takes the same number", async () => {
  const { id, key, row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  expect(await held(rae, id, lock)).toBe(204);
  expect(await report(row.id)).toBe(204);
  const second = await db.childSafetyCase.findFirstOrThrow({ where: { key, reportedAt: null } });
  await looked(second.id);
  const said = await press(answer, ava, second.id, notHarm);
  expect([said.status, await said.json()]).toEqual([409, { result: "already" }]);
  expect([(await caseOf(second.id)).notHarmAt, await bytesAt(key), await serves(key)]).toEqual([null, null, [404]]);
  expect(await report(second.id)).toBe(204);
  // One that was answered itself is an ordinary refusal.
  const answered = await press(answer, ava, second.id, notHarm);
  expect([answered.status, await answered.text()]).toEqual([409, ""]);
});

it("takes a wrong call only once the locked copy is there, so a late report always has its picture", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const { id, key } = await waiting(),
      mend = breaks("put", /^locked/);
    expect(await held(rae, id, lock)).toBe(204);
    const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
    // The only copy is at the old key, and opens from there.
    await looked(row.id);
    await expect(press(answer, ava, row.id, notHarm)).rejects.toThrow();
    expect([
      (await caseOf(row.id)).notHarmAt,
      await bytesAt(key),
      await bytesAt(row.lockedKey),
      await serves(key),
      await waits(),
    ]).toEqual([null, [...plain], null, [404], []]);
    mend();
    expect(await wrongCall(row.id)).toBe(200);
    expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([[...plain], [...plain]]);
    expect(await held(rae, id, keepOut)).toBe(204);
    expect(await bytesAt(key)).toBeNull();
    expect(await report(row.id)).toBe(204);
    expect([await bytesAt(row.lockedKey), (await caseOf(row.id)).settledAt]).toEqual([[...plain], expect.any(Date)]);
    expect((await press(answer, ava, row.id, { do: "show" })).status).toBe(200);
  } finally {
    quiet.mockRestore();
  }
});

it("moves the file of a newer lock first when an older one of the same picture is reported late", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const { id, key, row } = await locked();
    expect(await wrongCall(row.id)).toBe(200);
    const mend = breaks("put", /^locked/);
    expect(await held(rae, id, lock)).toBe(204);
    const second = await db.childSafetyCase.findFirstOrThrow({ where: { key, notHarmAt: null } });
    // The only copy the newer lock can be made from isn't taken away by the older one.
    expect(await report(row.id)).toBe(204);
    expect([await bytesAt(key), (await caseOf(row.id)).settledAt, await serves(key)]).toEqual([
      [...plain],
      null,
      [404],
    ]);
    mend();
    await hourly();
    await hourly();
    expect([await bytesAt(key), await bytesAt(row.lockedKey), await bytesAt(second.lockedKey)]).toEqual([
      null,
      [...plain],
      [...plain],
    ]);
    expect([(await caseOf(row.id)).settledAt, (await caseOf(second.id)).settledAt]).toEqual([
      expect.any(Date),
      expect.any(Date),
    ]);
  } finally {
    quiet.mockRestore();
  }
});

it("answers a wrong call once when it is pressed twice at once, and a report that gets through always stands", async () => {
  const { key, row } = await locked();
  expect((await Promise.all([wrongCall(row.id), wrongCall(row.id)])).sort()).toEqual([200, 409]);
  expect([await bytesAt(key), await lines("child_safety.not_harm")]).toEqual([
    [...plain],
    [expect.objectContaining({ subjectId: row.id })],
  ]);
  for (let round = 0; round < 4; round++) {
    const { row: one } = await locked("banner"),
      presses = [() => wrongCall(one.id), () => report(one.id)];
    const said = await Promise.all((round % 2 ? presses : presses.toReversed()).map(go => go())),
      [wrong, told] = round % 2 ? said : said.toReversed();
    // First or second, the report is kept. A wrong call after it is refused.
    expect(told).toBe(204);
    expect([200, 409]).toContain(wrong!);
    expect(await caseOf(one.id)).toMatchObject({
      facts: one.facts!,
      reportNumber: "123456789",
      notHarmAt: null,
      clearsAt: null,
    });
    expect([await bytesAt(one.key), await bytesAt(one.lockedKey), await serves(one.key)]).toEqual([
      null,
      [...plain],
      [404],
    ]);
  }
});

it("clears a case once when the job runs twice at once, and goes one way with a report or a new lock", async () => {
  const twice = await locked();
  expect(await wrongCall(twice.row.id)).toBe(200);
  await passes(7 * DAY, twice.row.id);
  await Promise.all([hourly(), hourly(), clearCase(twice.row.id, files)]);
  expect([
    await cleared(),
    (await caseOf(twice.row.id)).facts,
    await bytesAt(twice.key),
    await bytesAt(twice.row.lockedKey),
  ]).toEqual([[twice.row.id], {}, [...plain], null]);
  for (let round = 0; round < 6; round++) {
    const { id, row } = await locked("banner"),
      locks = round % 3 === 2;
    expect(await wrongCall(row.id)).toBe(200);
    await passes(8 * DAY, row.id);
    const against = () => (locks ? held(rae, id, lock) : report(row.id)),
      job = () => clearCase(row.id, files).then(() => 0);
    const said = await Promise.all((round % 2 ? [against, job] : [job, against]).map(go => go())),
      won = said.find(status => status)!;
    const { facts, reportedAt } = await caseOf(row.id),
      whole = facts && Object.keys(facts).length > 0;
    if (locks) expect(won).toBe(204);
    else expect([won, !!reportedAt]).toEqual(whole ? [204, true] : [409, false]);
    expect([await bytesAt(row.lockedKey), (await cleared()).includes(row.id)]).toEqual(
      whole ? [[...plain], false] : [null, true],
    );
    // The next round starts with nothing of theirs that stands.
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
    await db.childSafetyCase.deleteMany();
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;
  }
});

it("waits for a lock that isn't committed yet, and then clears nothing about that person", async () => {
  const { row } = await locked(),
    second = await waiting("banner");
  expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY, row.id);
  const due = await caseOf(row.id);
  let isThere = () => {},
    release = () => {};
  const seen = { over: false };
  const there = new Promise<void>(done => {
      isThere = done;
    }),
    go = new Promise<void>(done => {
      release = done;
    });
  // The second case is written, and its transaction still holds the page.
  const slower = {
    $transaction: (work: (tx: typeof db) => Promise<unknown>) =>
      db.$transaction(
        tx =>
          work(
            changedAfter(tx as typeof db, "childSafetyCase", "create", () => {
              isThere();
              return go;
            }),
          ),
        { timeout: 30_000 },
      ),
  } as never;
  const locking = lockMedia(
    { ownerId: "leo", kind: "banner", key: second.key },
    pressBy("rae"),
    "held",
    systemClock,
    slower,
  );
  let job: Promise<void> | undefined;
  try {
    await Promise.race([there, locking]);
    expect(await db.childSafetyCase.count()).toBe(1);
    job = clearCase(row.id, files).then(() => {
      seen.over = true;
    });
    for (let i = 0; ; i++) {
      const [found] = await db.$queryRaw<
        { n: number }[]
      >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      if (found!.n) break;
      if (i > 200) throw new Error("Nothing waits");
      await Bun.sleep(10);
    }
    expect([seen.over, await caseOf(row.id), await bytesAt(row.lockedKey)]).toEqual([false, due, [...plain]]);
  } finally {
    release();
    await Promise.allSettled([locking, job]);
  }
  expect([(await locking).result, seen.over, await db.childSafetyCase.count()]).toEqual(["done", true, 2]);
  expect([await caseOf(row.id), await bytesAt(row.lockedKey), await cleared()]).toEqual([due, [...plain], []]);
  expect(await report(row.id)).toBe(204);
});

it("keeps the locked copy until the clearing is committed, and finishes one that stops after it", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    // Nothing was committed, so the case takes its report, with its picture.
    const kept = await locked();
    expect(await wrongCall(kept.row.id)).toBe(200);
    await passes(7 * DAY, kept.row.id);
    const mend = await refusesCommit("StaffRecord", "INSERT", "NEW.action = 'child_safety.clear'");
    try {
      await hourly();
    } finally {
      await mend();
    }
    expect([await caseOf(kept.row.id), await bytesAt(kept.row.lockedKey), await cleared()]).toMatchObject([
      { facts: kept.row.facts, settledAt: expect.any(Date) },
      [...plain],
      [],
    ]);
    expect(await report(kept.row.id)).toBe(204);
    expect([await bytesAt(kept.key), await bytesAt(kept.row.lockedKey)]).toEqual([null, [...plain]]);
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" DISABLE TRIGGER USER`;
    await db.childSafetyCase.deleteMany();
    await db.$executeRaw`ALTER TABLE "ChildSafetyCase" ENABLE TRIGGER USER`;

    // The file went, and then the commit that says so failed, or the store lost its answer. Either way it takes no report.
    const lost = () => {
      const remove = files.delete.bind(files);
      files.delete = async key => {
        await remove(key);
        if (key.startsWith("locked/")) throw new Error("The store lost its answer");
      };
      return () => {
        files.delete = remove;
      };
    };
    for (const stop of [
      () => refusesCommit("ChildSafetyCase", "UPDATE", `OLD."settledAt" IS NULL AND NEW."settledAt" IS NOT NULL`),
      lost,
    ]) {
      const { key, row } = await locked();
      expect(await wrongCall(row.id)).toBe(200);
      await passes(7 * DAY, row.id);
      const mend = await stop();
      try {
        await hourly();
      } finally {
        await mend();
      }
      expect([await caseOf(row.id), await bytesAt(row.lockedKey), await bytesAt(key)]).toMatchObject([
        { facts: {}, settledAt: null },
        null,
        [...plain],
      ]);
      expect(await report(row.id)).toBe(409);
      await hourly();
      await hourly();
      expect([await caseOf(row.id), await bytesAt(key)]).toMatchObject([
        { facts: {}, settledAt: expect.any(Date), reportedAt: null },
        [...plain],
      ]);
      expect((await cleared()).filter(id => id === row.id)).toHaveLength(1);
    }
  } finally {
    quiet.mockRestore();
  }
});

it("gives every wrong call the time the job was away, so one due around its return isn't cleared at once", async () => {
  // Due an hour before the return, and half an hour after it.
  const before = await locked(),
    after = await locked("banner"),
    both = [before, after],
    now = () => Promise.all(both.map(({ row }) => caseOf(row.id)));
  for (const { row } of both) expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY + HOUR, before.row.id);
  await passes(7 * DAY - HOUR / 2, after.row.id);
  await away(5 * DAY);
  const was = await now();
  await hourly();
  const given = await now();
  for (const [i, one] of given.entries()) {
    const more = one.clearsAt!.getTime() - was[i]!.clearsAt!.getTime();
    expect([more >= 5 * DAY, more < 5 * DAY + 60_000]).toEqual([true, true]);
    expect({ ...one, clearsAt: null }).toEqual({ ...was[i]!, clearsAt: null });
    expect(await bytesAt(one.lockedKey)).toEqual([...plain]);
  }
  // The next runs are on time, so they add nothing, and clear each at its new time.
  await hourly();
  expect([await now(), await cleared()]).toEqual([given, []]);
  await passes(5 * DAY + HOUR, before.row.id, after.row.id);
  await hourly();
  expect([(await now()).map(({ facts }) => facts), (await cleared()).length]).toEqual([[{}, {}], 2]);
});

it("gives that time once when the job runs twice at once, and 7 days when nothing says when it last ran", async () => {
  const { row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY + HOUR, row.id);
  for (const [days, start] of [
    [5, () => away(5 * DAY)],
    [7, () => db.rateLimit.deleteMany({ where: { key: "job:child-safety" } })],
  ] as const) {
    await start();
    const was = await caseOf(row.id);
    await Promise.all([clearCases(files), clearCases(files), clearCases(files)]);
    const now = await caseOf(row.id),
      more = now.clearsAt!.getTime() - was.clearsAt!.getTime();
    expect([more >= days * DAY, more < days * DAY + 60_000], String(days)).toEqual([true, true]);
    expect([now.facts, await bytesAt(row.lockedKey), await cleared()], String(days)).toEqual([
      row.facts,
      [...plain],
      [],
    ]);
    await passes(days * DAY, row.id);
  }
  // It is due again, and the job was there.
  await hourly();
  expect(await cleared()).toEqual([row.id]);
});

it("still knows when the job last ran after the sign-in limits clean up their rows, and adds nothing for a short pause", async () => {
  const { row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY, row.id);
  await away(1.5 * HOUR);
  // What Better Auth deletes: every row whose time is longer ago than its longest window, which is an hour.
  await db.rateLimit.create({ data: { key: "old", count: 1, lastRequest: BigInt(Date.now() - 1.5 * HOUR) } });
  expect(await db.rateLimit.deleteMany({ where: { lastRequest: { lt: BigInt(Date.now() - HOUR) } } })).toEqual({
    count: 1,
  });
  await hourly();
  expect(await cleared()).toEqual([row.id]);
});

it("finishes what stopped halfway, and the rest of the hourly job, when it can't tell which are due", async () => {
  const { row } = await locked(),
    quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    expect(await wrongCall(row.id)).toBe(200);
    await passes(7 * DAY, row.id);
    const mend = breaks("delete", /^locked/);
    await hourly();
    mend();
    expect([await bytesAt(row.lockedKey), await caseOf(row.id)]).toMatchObject([
      [...plain],
      { facts: {}, settledAt: null },
    ]);
    await db.moderationNotice.create({ data: { userId: "leo", kind: "strike", at: new Date(Date.now() - 91 * DAY) } });
    quiet.mockClear();
    await db.$executeRaw`ALTER TABLE "RateLimit" ADD CONSTRAINT no_runs CHECK (key <> 'job:child-safety') NOT VALID`;
    try {
      await hourly();
    } finally {
      await db.$executeRaw`ALTER TABLE "RateLimit" DROP CONSTRAINT no_runs`;
    }
    expect(quiet.mock.calls.map(([cause]) => String(cause))).toEqual([
      "Error: The wrong calls that are due aren't known",
    ]);
    expect([await bytesAt(row.lockedKey), await caseOf(row.id)]).toMatchObject([null, { settledAt: expect.any(Date) }]);
    // What the job sweeps after the cases.
    expect(await db.moderationNotice.count()).toBe(0);
  } finally {
    quiet.mockRestore();
  }
});

it("gives a picture locked again while its cleared copy is being deleted a whole copy of its own", async () => {
  const { id, key, row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY, row.id);
  let isAsked = () => {},
    release = () => {};
  const asked = new Promise<void>(done => {
      isAsked = done;
    }),
    go = new Promise<void>(done => {
      release = done;
    }),
    remove = files.delete.bind(files);
  files.delete = async at => {
    if (at === row.lockedKey) {
      isAsked();
      await go;
    }
    await remove(at);
  };
  const job = clearCase(row.id, files);
  try {
    await Promise.race([asked, job]);
    expect([await bytesAt(row.lockedKey), (await caseOf(row.id)).facts]).toEqual([[...plain], {}]);
    expect(await held(rae, id, lock)).toBe(204);
  } finally {
    release();
    await Promise.allSettled([job]);
    files.delete = remove;
  }
  await job;
  const again = await db.childSafetyCase.findFirstOrThrow({ where: { key, notHarmAt: null } });
  expect([
    again.settledAt,
    await bytesAt(again.lockedKey),
    await bytesAt(row.lockedKey),
    await bytesAt(key),
    await serves(key),
  ]).toEqual([expect.any(Date), [...plain], null, null, [404]]);
  await hourly();
  expect([await caseOf(again.id), await bytesAt(again.lockedKey), await cleared()]).toEqual([
    again,
    [...plain],
    [row.id],
  ]);
  expect(await report(again.id)).toBe(204);
});

it("clears the others when many fail each time, or wait for another case", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  const wrong = async (ownerId: string) => {
    const check = await waiting("photo", { ownerId });
    expect(await held(rae, check.id, lock)).toBe(204);
    const { id } = await db.childSafetyCase.findFirstOrThrow({ where: { key: check.key } });
    await looked(id);
    expect(await wrongCall(id)).toBe(200);
    await passes(7 * DAY, id);
    return caseOf(id);
  };
  /** More like it, each due a minute before the one after it and all before it. */
  const older = async (like: Awaited<ReturnType<typeof wrong>>, name: string, n: number) => {
    for (let i = 1; i <= n; i++)
      await db.childSafetyCase.create({
        data: {
          ...like,
          facts: { name: "Name of " + like.uploaderId },
          id: name + String(i).padStart(20, "0"),
          key: `photos/${name}${i}.jpg`,
          lockedKey: `locked/${name}${i}.jpg`,
          clearsAt: new Date(like.clearsAt!.getTime() - i * 60_000),
        },
      });
  };
  try {
    // 25 of one person wait for an open case of theirs.
    await older(await wrong("leo"), "wait", 24);
    await locked("banner");
    const mia = await wrong("mia");
    await clearCases(files);
    expect(await cleared()).toEqual([mia.id]);
    // 20 fail, which is as many as one run takes, and the one behind them has its turn in the next.
    const last = await wrong("mia"),
      mend = breaks("head", /^photos\/fail/);
    await older(last, "fail", 20);
    await clearCases(files);
    expect(await cleared()).toEqual([mia.id]);
    await clearCases(files);
    expect(await cleared()).toEqual([mia.id, last.id]);
    mend();
    await clearCases(files);
    await clearCases(files);
    expect(await cleared()).toHaveLength(22);
  } finally {
    quiet.mockRestore();
  }
});

it("writes the job's line in the same change, and clears only some at a time", async () => {
  const { row } = await locked();
  expect(await wrongCall(row.id)).toBe(200);
  await passes(7 * DAY + 3600_000, row.id);
  const before = await caseOf(row.id),
    quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT nothing_new CHECK (action <> 'child_safety.clear') NOT VALID`;
  try {
    await hourly();
    expect(quiet.mock.calls.map(([cause]) => String(cause))).toEqual(["Error: A wrong call isn't cleared"]);
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT nothing_new`;
    quiet.mockRestore();
  }
  // The one that failed is behind the others now.
  expect([await caseOf(row.id), await bytesAt(row.lockedKey)]).toEqual([
    { ...before, clearsAt: expect.any(Date) },
    [...plain],
  ]);
  // 24 more, each due a minute after the one before.
  for (let n = 1; n < 25; n++)
    await db.childSafetyCase.create({
      data: {
        ...before,
        facts: { name: "Name of leo" },
        id: "due" + String(n).padStart(21, "0"),
        lockedKey: `locked/${n}.jpg`,
        clearsAt: new Date(before.clearsAt!.getTime() + n * 60_000),
      },
    });
  await clearCases(files);
  expect((await cleared()).toSorted()).toEqual(
    Array.from({ length: 20 }, (_, n) => "due" + String(n + 1).padStart(21, "0")),
  );
  await clearCases(files);
  expect(await cleared()).toHaveLength(25);
});

it("goes one way when a lock and another press, a removal or the deletion land at once", async () => {
  for (let round = 0; round < 6; round++) {
    const { id, key } = await waiting(round % 2 ? "photo" : "banner");
    const kind = round % 2 ? "photo" : "banner";
    const against = [
      () => held(lena, id, letShow),
      () => held(lena, id, keepOut),
      () => held(lena, id, lock),
      async () => {
        await editor()[kind](null);
        return 0;
      },
    ][round % 4]!;
    const [won] = await Promise.all([held(rae, id, lock), against()]);
    const row = await db.childSafetyCase.findFirst({ where: { subjectId: id } });
    if (row) {
      expect(await db.mediaCheck.count({ where: { id } })).toBe(0);
      expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([null, [...plain]]);
      expect(await serves(key)).toEqual([404]);
    } else expect(won).toBe(409);
    expect(await db.childSafetyCase.count({ where: { subjectId: id } })).toBe(row ? 1 : 0);
  }
  const clock = new TestClock("2026-12-22T12:00:00Z"),
    deps = { prisma: db, clock, files, secret: "a-secret-long-enough-for-this", money: leavers(false, clock, db) };
  const { id } = await waiting();
  await requestDeletion(deps, "leo");
  clock.advance(15 * DAY);
  const [said] = await Promise.all([held(rae, id, lock), purgeDueAccounts(deps)]);
  const row = await db.childSafetyCase.findFirst({ where: { subjectId: id } });
  expect(said).toBe(row ? 204 : 409);
  if (row) expect(await bytesAt(row.lockedKey)).toEqual([...plain]);
});

it("keeps the file of an upload that is still going when it is locked", async () => {
  // The lock lands while the check is asked.
  let id = "";
  await editor({
    name: "fake",
    async check() {
      ({ id } = await db.mediaCheck.findFirstOrThrow({ where: { state: "checking" } }));
      expect(await held(rae, id, lock)).toBe(204);
      return { verdict: "fine", sure: 99, saw: "" };
    },
  }).photo(other);
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
  expect([await bytesAt(row.lockedKey), (await page()).photoKey]).toEqual([[...plain], null]);
  // The store keeps a file and still says it failed, after the lock.
  const put = files.put.bind(files);
  files.put = async (key, bytes) => {
    await put(key, bytes);
    if (!key.startsWith("pages/")) return;
    ({ id } = await db.mediaCheck.findFirstOrThrow({ where: { state: "checking" } }));
    // Nothing can have moved it yet: its old key holds the only copy.
    const mend = breaks("get", /^pages/);
    expect(await held(rae, id, lock)).toBe(204);
    mend();
    throw new Error("The store is slow");
  };
  await editor().banner(other);
  files.put = put;
  const second = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
  expect([second.settledAt, await bytesAt(second.key), await serves(second.key)]).toEqual([null, [...plain], [404]]);
});

it("stays locked and unserved when a move stops at any step, and finishes it later", async () => {
  const said = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const steps = [
      ["head", /^locked/, 0],
      ["get", /^photos/, 0],
      ["put", /^locked/, 0],
      ["head", /^locked/, 1],
      ["get", /^locked/, 0],
      ["delete", /^photos/, 0],
    ] as const;
    for (const [name, keys, after] of steps)
      for (const later of ["open", "sweep", "show"] as const) {
        const { id, key } = await waiting(),
          mend = breaks(name, keys, after);
        expect(await held(rae, id, lock)).toBe(204);
        const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
        expect(row.settledAt, name).toBeNull();
        expect(
          [await db.mediaCheck.count({ where: { id } }), await serves(key), await serves(row.lockedKey)],
          name,
        ).toEqual([0, [404], [404]]);
        // Still broken, and still locked with a whole copy.
        if (later === "open") expect(await openCase(row.id)).toMatchObject({ moving: true });
        mend();
        expect(await bytesAt(key), name).toEqual([...plain]);
        if (later === "show") expect((await press(answer, ava, row.id, { do: "show" })).status).toBe(200);
        if (later === "sweep")
          await sweep({
            request: new Request(origin, {
              method: "POST",
              headers: { authorization: "Bearer a-secret-for-the-jobs" },
            }),
            locals: locals(null),
          } as never);
        else expect(await openCase(row.id)).toMatchObject({ moving: false });
        expect([await bytesAt(key), await bytesAt(row.lockedKey)], name + later).toEqual([null, [...plain]]);
        expect((await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).settledAt).not.toBeNull();
      }
    // A copy that isn't the same as its file never lets the file go.
    const { id, key } = await waiting(),
      put = files.put.bind(files);
    files.put = (to, bytes) => put(to, to.startsWith("locked/") ? bytes.slice(1) : bytes);
    expect(await held(rae, id, lock)).toBe(204);
    expect(await bytesAt(key)).toEqual([...plain]);
    files.put = put;
    // The old file went and the answer was lost: the new one is enough.
    const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
    await files.put(row.lockedKey, plain);
    await files.delete(key);
    expect(await openCase(row.id)).toMatchObject({ moving: false });
    // No error names a key: errors go to a log.
    expect(said.mock.calls.length).toBeGreaterThan(steps.length);
    for (const [cause] of said.mock.calls)
      expect(String((cause as Error).stack) + String((cause as Error).cause)).not.toMatch(/photos\/|locked\//);
  } finally {
    said.mockRestore();
  }
});

it("never deletes the old file once its transaction no longer holds the case", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => ""),
    { id, key } = await waiting(),
    mend = breaks("put", /^locked/);
  expect(await held(rae, id, lock)).toBe(204);
  mend();
  quiet.mockRestore();
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
  const faster = slow("put");
  await expect(
    (async () => {
      await settleCase(row.id, files, undefined, brief);
    })(),
  ).rejects.toThrow();
  faster();
  expect([
    await bytesAt(key),
    await bytesAt(row.lockedKey),
    (await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).settledAt,
  ]).toEqual([[...plain], [...plain], null]);
  await hourly();
  expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([null, [...plain]]);
});

it("two moves of one file at once leave one whole copy", async () => {
  const { id, key } = await waiting(),
    mend = breaks("put", /^locked/),
    quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  expect(await held(rae, id, lock)).toBe(204);
  mend();
  quiet.mockRestore();
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } });
  await looked(row.id);
  await Promise.all([openCase(row.id), openCase(row.id), press(answer, ava, row.id, notHarm)]);
  const after = await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } });
  expect([after.notHarmById, !!after.settledAt]).toEqual(["ava", true]);
  expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([[...plain], [...plain]]);
});

it("keeps the report's number once, and then nothing changes the case", async () => {
  const older = await locked(),
    newer = await locked("banner"),
    { row } = older;
  expect((await cases()).map(({ id }) => id)).toEqual([row.id, newer.row.id]);
  for (const body of [
    { do: "report" },
    { do: "report", number: "" },
    { do: "report", number: "abcd" },
    { do: "report", number: "12 34 56" },
    { do: "report", number: 123456 },
    { do: "report", number: "1".repeat(41) },
    { do: "show", number: "12345" },
    { do: "delete" },
    {},
    { do: "show", extra: 1 },
  ])
    expect((await press(answer, ava, row.id, body)).status, JSON.stringify(body)).toBe(400);
  const both = await Promise.all(
    ["123456789", "987654321"].map(number => press(answer, ava, row.id, { do: "report", number })),
  );
  expect(both.map(({ status }) => status).sort()).toEqual([204, 409]);
  const kept = await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } });
  expect(["123456789", "987654321"]).toContain(kept.reportNumber!);
  expect([kept.reportedById, !!kept.reportedAt]).toEqual(["ava", true]);
  // The number is the case's. The line says only that it was reported.
  expect(await lines("child_safety.report")).toEqual([
    {
      actor: "person",
      actorId: "ava",
      job: "owner",
      action: "child_safety.report",
      room: "child_safety",
      subjectKind: "child_safety",
      subjectId: row.id,
      why: null,
      doneAlone: false,
      aiCallId: null,
      detail: null,
    },
  ]);
  expect((await press(answer, ava, row.id, notHarm)).status).toBe(409);
  // What Prisma answers with isn't a real promise, so each is awaited in one.
  await expect(
    (async () => {
      await db.childSafetyCase.delete({ where: { id: row.id } });
    })(),
  ).rejects.toThrow();
  await expect(
    (async () => {
      await db.childSafetyCase.updateMany({ where: { id: row.id }, data: { reportNumber: "1" } });
    })(),
  ).rejects.toThrow();
  await expect(
    (async () => {
      await db.$executeRaw`TRUNCATE "ChildSafetyCase"`;
    })(),
  ).rejects.toThrow();
  expect(await db.childSafetyCase.count()).toBe(2);
  expect(await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).toEqual(kept);
  expect([await bytesAt(row.lockedKey), await serves(older.key)]).toEqual([[...plain], [404]]);
  // It can still be opened, and it is under the one that waits.
  expect((await press(answer, ava, row.id, { do: "show" })).status).toBe(200);
  expect(await openCase(row.id)).toMatchObject({
    reportNumber: kept.reportNumber,
    reportedBy: "Name of ava",
    lockedBy: "Name of rae",
  });
  expect((await cases()).map(({ id }) => id)).toEqual([newer.row.id, row.id]);
  expect(JSON.stringify(await cases())).not.toMatch(/\+1312|203\.0|photos\/|locked\/|paper\.test/);
});

it("puts a wrong call back in Held with its file, for a decision like any other", async () => {
  for (const [kind, then] of [
    ["photo", letShow],
    ["banner", keepOut],
    ["photo", lock],
  ] as const) {
    const check = await waiting(kind),
      before = await db.mediaCheck.findUniqueOrThrow({ where: { id: check.id } });
    expect(await held(rae, check.id, lock)).toBe(204);
    const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: check.id } });
    await looked(row.id);
    const back = await press(answer, ava, row.id, notHarm);
    expect([back.status, await back.json()]).toEqual([200, { result: "back" }]);
    expect(await db.mediaCheck.findUniqueOrThrow({ where: { id: check.id } })).toEqual({ ...before, state: "held" });
    expect([await bytesAt(check.key), await bytesAt(row.lockedKey)]).toEqual([[...plain], [...plain]]);
    expect((await lines("child_safety.not_harm")).at(-1)).toMatchObject({
      actorId: "ava",
      subjectId: row.id,
      detail: { back: true },
    });
    expect(await waits()).toEqual([check.id]);
    // Private again for its uploader and those who decide, as any held picture is.
    expect(await serves(check.key)).toEqual([404, 200, 206]);
    for (const body of [notHarm, { do: "show" }]) expect((await press(answer, ava, row.id, body)).status).toBe(409);
    expect(await held(rae, check.id, then)).toBe(204);
    expect(await db.childSafetyCase.count({ where: { subjectId: check.id } })).toBe(then === lock ? 2 : 1);
    if (then === letShow) expect([(await page()).photoKey, await serves(check.key)]).toEqual([check.key, [200, 206]]);
    else expect([await bytesAt(check.key), await serves(check.key)]).toEqual([null, [404]]);
  }
  expect((await cases()).filter(({ notHarmAt }) => notHarmAt)).toHaveLength(3);
});

it("takes no wrong call about a picture from someone who never opened it", async () => {
  const { id, key } = await waiting(),
    { id: other } = await waiting("banner");
  for (const one of [id, other]) expect(await held(rae, one, lock)).toBe(204);
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: id } }),
    { id: banner } = await db.childSafetyCase.findFirstOrThrow({ where: { subjectId: other } });
  const refused = async (what: string) => {
    const said = await press(answer, ava, row.id, notHarm);
    expect([said.status, await said.json()], what).toEqual([409, { result: "unseen" }]);
    // Nothing moved, and nothing says that it is about to.
    expect(
      [
        await caseOf(row.id),
        await db.mediaCheck.count({ where: { id } }),
        await bytesAt(key),
        await bytesAt(row.lockedKey),
        await lines("child_safety.not_harm"),
      ],
      what,
    ).toEqual([row, 0, null, [...plain], []]);
  };
  await refused("the case was never read");
  await openCase(row.id);
  await refused("only the case was read");
  await looked(banner);
  await refused("another picture was opened");
  // Somebody else's look tells this person nothing.
  await db.staffRecord.create({
    data: {
      at: sent,
      actor: "person",
      actorId: "lena",
      job: "owner",
      action: "child_safety.show",
      room: "child_safety",
      subjectKind: "child_safety",
      subjectId: row.id,
    },
  });
  await refused("someone else opened it");
  const mend = breaks("get", /^locked/);
  await press(answer, ava, row.id, { do: "show" }).catch(() => {});
  mend();
  await refused("it wouldn't open");
  await looked(row.id);
  expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
});

it("locks a picture for our AI as a person does, says that it did, and puts a wrong one in Held", async () => {
  const wrong: string[] = [];
  for (const kind of ["photo", "banner"] as const) {
    const { id, key } = await up(kind),
      { id: aiCallId } = await db.aiCall.create({
        data: { at: sent, port: "pictures", adapter: "fake", purpose: kind },
      });
    expect(await lockPicture({ ownerId: "leo", kind, key }, { aiCallId }, "child_safety", files)).toBe("done");
    const row = await db.childSafetyCase.findFirstOrThrow({ where: { key } });
    expect(row).toMatchObject({
      kind,
      subjectId: id,
      wasUp: true,
      uploaderId: "leo",
      lockedById: "ai",
      aiCallId,
      reportedAt: null,
    });
    expect((await lines("child_safety.lock")).at(-1)).toMatchObject({
      actor: "ai",
      actorId: null,
      job: null,
      room: "child_safety",
      subjectKind: kind,
      subjectId: id,
      aiCallId,
      detail: { case: row.id },
    });
    expect(await openCase(row.id)).toMatchObject({ byAi: true, lockedBy: null, moving: false, post: null });
    // Its owner reads what they do of anything that our AI hides, and later what became of it.
    const told = (await db.moderationNotice.findMany({ orderBy: { at: "asc" } })).map(notice => notice.kind);
    expect([await serves(key), await waits(), told]).toEqual([
      [404],
      [],
      [...wrong.flatMap(() => ["post_hidden", "picture_back"]), "post_hidden"],
    ]);
    await looked(row.id);
    expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
    expect([await waits(), await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([[id], [...plain], [...plain]]);
    expect(await held(rae, id, letShow)).toBe(204);
    expect(await serves(key)).toEqual([200, 206]);
    wrong.push(row.id);
  }
  await passes(7 * DAY, ...wrong);
  await hourly();
  for (const id of wrong) {
    const { facts, lockedKey, key } = await caseOf(id);
    expect([facts, await bytesAt(lockedKey), await bytesAt(key)]).toEqual([{}, null, [...plain]]);
  }
});

it("leaves a wrong call locked when its file can't be put back, and takes the locked copy only when it clears", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const { id, key, row } = await locked();
    for (const [name, keys, after] of [
      ["get", /^locked/, 0],
      ["put", /^photos/, 0],
      ["head", /^photos/, 0],
      ["head", /^photos/, 1],
      ["head", /^photos/, 2],
      ["get", /^photos/, 0],
    ] as const) {
      const mend = breaks(name, keys, after);
      await expect(press(answer, ava, row.id, notHarm)).rejects.toThrow();
      mend();
      expect([
        (await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).notHarmAt,
        await db.mediaCheck.count({ where: { id } }),
      ]).toEqual([null, 0]);
      expect([await bytesAt(row.lockedKey), await serves(key)]).toEqual([[...plain], [404]]);
    }
    // The locked copy stays for the 7 days. One the store can't delete then goes with a later run, and never the picture that went back.
    expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
    await passes(7 * DAY, row.id);
    const mend = breaks("delete", /^locked/);
    await hourly();
    mend();
    expect([await bytesAt(key), await bytesAt(row.lockedKey), await caseOf(row.id)]).toMatchObject([
      [...plain],
      [...plain],
      { facts: {}, settledAt: null },
    ]);
    await hourly();
    expect([await bytesAt(key), await bytesAt(row.lockedKey), await caseOf(row.id)]).toMatchObject([
      [...plain],
      null,
      { facts: {}, settledAt: expect.any(Date) },
    ]);
    expect(await cleared()).toEqual([row.id]);
  } finally {
    quiet.mockRestore();
  }
});

/** A picture that was up or waiting, locked, called a mistake and locked again from Held. */
async function lockedTwice(seen: object, key: string) {
  expect(await lockSeen(rae, seen)).toBe(204);
  const first = await db.childSafetyCase.findFirstOrThrow({ where: { key } });
  await looked(first.id);
  expect(await (await press(answer, ava, first.id, notHarm)).json()).toEqual({ result: "back" });
  expect(await held(rae, first.subjectId, lock)).toBe(204);
  return { first, second: await db.childSafetyCase.findFirstOrThrow({ where: { key, id: { not: first.id } } }) };
}
it("keeps in a second case that the picture was up before the first", async () => {
  for (const kind of ["photo", "banner"] as const) {
    const { key, seen } = await up(kind),
      { first, second } = await lockedTwice(seen, key);
    expect([first.wasUp, second.wasUp]).toEqual([true, true]);
  }
  // One that never was up still says so.
  const { key } = await waiting(),
    { first, second } = await lockedTwice({ account: "leo", kind: "photo", key, room: "find" }, key);
  expect([first.wasUp, second.wasUp]).toEqual([false, false]);
});
it("keeps in a second case when the picture was sent, or that nobody knows", async () => {
  for (const checked of [true, false]) {
    const { key, seen } = await up("photo", checked),
      { first, second } = await lockedTwice(seen, key);
    expect([first.sentAt, second.sentAt]).toEqual(checked ? [sent, sent] : [null, null]);
  }
});

it("takes the second copy away when a wrong call stops after the copy back, and never the only one", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const refuse = async () => {
      await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT nothing_new CHECK (action <> 'child_safety.not_harm') NOT VALID`;
      return async () => {
        await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT nothing_new`;
      };
    };
    // The store fails as the copy is read back, or the database as the answer is written.
    for (const stop of [() => Promise.resolve(breaks("get", /^photos/)), refuse]) {
      const { id, key, row } = await locked();
      expect(row.settledAt).not.toBeNull();
      const mend = await stop();
      try {
        await expect(press(answer, ava, row.id, notHarm)).rejects.toThrow();
      } finally {
        await mend();
      }
      expect([await bytesAt(key), await bytesAt(row.lockedKey), await serves(key)]).toEqual([
        [...plain],
        [...plain],
        [404],
      ]);
      await hourly();
      expect([await bytesAt(key), await bytesAt(row.lockedKey), await db.mediaCheck.count({ where: { id } })]).toEqual([
        null,
        [...plain],
        0,
      ]);
      const after = await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } });
      expect([after.notHarmAt, !!after.settledAt]).toEqual([null, true]);
      // Another run finds nothing to do, and the wrong call can still be made.
      await hourly();
      expect(await bytesAt(row.lockedKey)).toEqual([...plain]);
      expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
      expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([[...plain], [...plain]]);
    }
    // A bad copy that couldn't be taken away is never written over the good one, or taken for it.
    const { key, row } = await locked(),
      put = files.put.bind(files),
      mend = breaks("delete", /^photos/);
    files.put = (to, bytes) => put(to, to.startsWith("photos/") ? bytes.slice(1) : bytes);
    await expect(press(answer, ava, row.id, notHarm)).rejects.toThrow();
    files.put = put;
    mend();
    await hourly();
    await expect(press(answer, ava, row.id, notHarm)).rejects.toThrow();
    expect([await bytesAt(row.lockedKey), await bytesAt(key), await serves(key)]).toEqual([
      [...plain],
      [...plain.slice(1)],
      [404],
    ]);
    expect((await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).notHarmAt).toBeNull();
    // The Owner is shown the good one.
    const shown = await press(answer, ava, row.id, { do: "show" });
    expect([shown.status, [...new Uint8Array(await shown.arrayBuffer())]]).toEqual([200, [...plain]]);
  } finally {
    quiet.mockRestore();
  }
});

it("starts a wrong call again when something settles its case meanwhile, so one that stops is still finished", async () => {
  const { key, row } = await locked();
  let asked = 0;
  // The second time is inside the transaction that answers, before it holds the case.
  const by = {
    ...pressBy("ava"),
    still: async () => {
      if (++asked === 2) await settleCases(files, row.id);
      return true;
    },
  };
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT nothing_new CHECK (action <> 'child_safety.not_harm') NOT VALID`;
  try {
    await expect(returnLocked(row.id, false, by, files)).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT nothing_new`;
  }
  expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([[...plain], [...plain]]);
  await hourly();
  expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([null, [...plain]]);
});

it("answers no wrong call for someone taken off staff after it began", async () => {
  const { id, key, row } = await locked();
  let asked = 0;
  expect(await returnLocked(row.id, false, { ...pressBy("ava"), still: async () => ++asked === 1 }, files)).toBe("off");
  expect([
    (await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).notHarmAt,
    await lines("child_safety.not_harm"),
    await db.mediaCheck.count({ where: { id } }),
  ]).toEqual([null, [], 0]);
  await hourly();
  expect([await bytesAt(key), await bytesAt(row.lockedKey), await serves(key)]).toEqual([null, [...plain], [404]]);
});

it("gives a picture with no check an id its address and the record both take", async () => {
  // Cut short and left as it is, this one starts with a digit and reads as a phone number.
  const pinned = spyOn(crypto, "randomUUID").mockImplementation(() => "74378714-4938-4e56-a13a-cf011fcf8c72");
  const { key, seen } = await up("photo", false);
  try {
    expect(await lockSeen(rae, seen)).toBe(204);
  } finally {
    pinned.mockRestore();
  }
  expect(await serves(key)).toEqual([404]);
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { key } });
  expect([row.subjectId, match(row.subjectId)]).toEqual([expect.not.stringMatching(/\d/), true]);
  await looked(row.id);
  expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
  expect(await waits()).toEqual([row.subjectId]);
  expect(await held(rae, row.subjectId, letShow)).toBe(204);
  expect(await serves(key)).toEqual([200, 206]);
});

it("never calls a picture public as a wrong call or a new lock lands", async () => {
  /** What someone gets at a key when `change` lands as they are answered. */
  const during = async (
    key: string,
    userId: string | null,
    table: string,
    call: string,
    change: () => Promise<unknown>,
  ) => {
    let said!: Response;
    await databasePerRequest(
      () => changedAfter(db, table, call, change),
      () => {},
    )({
      event: {} as never,
      resolve: async () => {
        said = await media({
          params: { key },
          locals: locals(null, userId),
          request: new Request(origin + "/media/" + key),
        } as never);
        return said;
      },
    });
    return [said.status, said.headers.get("cache-control")];
  };
  for (const [userId, answered] of [
    [null, [404, "no-store"]],
    ["leo", [200, "private, no-store"]],
  ] as const) {
    const { key, row } = await locked();
    expect(await during(key, userId, "mediaCheck", "findUnique", () => press(answer, ava, row.id, notHarm))).toEqual([
      ...answered,
    ]);
    expect((await db.childSafetyCase.findUniqueOrThrow({ where: { id: row.id } })).notHarmAt).not.toBeNull();
    // It shows again, and is locked just after its earlier lock was seen to have ended.
    expect(await held(rae, row.subjectId, letShow)).toBe(204);
    const again = () => lockSeen(rae, { account: "leo", kind: "photo", key, room: "find" });
    expect(await during(key, userId, "childSafetyCase", "findMany", again)).toEqual([404, "no-store"]);
    expect(await db.childSafetyCase.count({ where: { key } })).toBe(2);
  }
});

it("puts back, each hour, a picture that went back and is gone, while it is up or waits", async () => {
  const said = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const { id, key, row } = await locked();
    expect(await wrongCall(row.id)).toBe(200);
    const closed = await caseOf(row.id);
    for (const isUp of [false, true]) {
      if (isUp) expect(await held(rae, id, letShow)).toBe(204);
      await files.delete(key);
      // A store that fails leaves it for the next run, and the error doesn't name it.
      const mend = breaks("put", /^photos/);
      await hourly();
      mend();
      expect([await bytesAt(key), await bytesAt(row.lockedKey)]).toEqual([null, [...plain]]);
      await hourly();
      expect([await bytesAt(key), await bytesAt(row.lockedKey), await caseOf(row.id), await cleared()]).toEqual([
        [...plain],
        [...plain],
        closed,
        [],
      ]);
    }
    expect(await serves(key)).toEqual([200, 206]);
    expect(said.mock.calls.map(([cause]) => String(cause))).toEqual(
      Array.from({ length: 2 }, () => "Error: A picture that went back may be missing"),
    );
    // One its owner took off, or that was kept out, isn't put back.
    await editor().photo(null);
    const out = await locked();
    expect(await wrongCall(out.row.id)).toBe(200);
    expect(await held(rae, out.id, keepOut)).toBe(204);
    await hourly();
    expect([
      await bytesAt(key),
      await bytesAt(out.key),
      await bytesAt(row.lockedKey),
      await bytesAt(out.row.lockedKey),
    ]).toEqual([null, null, [...plain], [...plain]]);
  } finally {
    said.mockRestore();
  }
});

/** One that went back 7 days ago. */
const wentBack = async (ownerId: string) => {
  const check = await waiting("photo", { ownerId });
  expect(await held(rae, check.id, lock)).toBe(204);
  const row = await db.childSafetyCase.findFirstOrThrow({ where: { key: check.key } });
  await looked(row.id);
  expect(await (await press(answer, ava, row.id, notHarm)).json()).toEqual({ result: "back" });
  await passes(7 * DAY, row.id);
  expect([await bytesAt(check.key), await bytesAt(row.lockedKey)]).toEqual([[...plain], [...plain]]);
  return { ...check, row };
};
it("looks for the picture that went back before it takes the locked copy", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    // The delete of a lock that lost its database landed after the return.
    const late = await wentBack("leo");
    await files.delete(late.key);
    await hourly();
    expect([await bytesAt(late.key), await bytesAt(late.row.lockedKey), await waits()]).toEqual([
      [...plain],
      null,
      [late.id],
    ]);
    // One that was kept out since isn't put back.
    const out = await wentBack("leo");
    expect(await held(rae, out.id, keepOut)).toBe(204);
    await hourly();
    expect([await bytesAt(out.key), await bytesAt(out.row.lockedKey)]).toEqual([null, null]);
    // One that was locked again, whose own copy can't be made and whose old file is gone, leaves the first copy as the only one.
    const last = await wentBack("mia"),
      stuck = breaks("put", /^locked/);
    expect(await held(rae, last.id, lock)).toBe(204);
    await files.delete(last.key);
    await hourly();
    stuck();
    expect([await bytesAt(last.key), await bytesAt(last.row.lockedKey), (await caseOf(last.row.id)).facts]).toEqual([
      null,
      [...plain],
      last.row.facts,
    ]);
  } finally {
    quiet.mockRestore();
  }
});

it("keeps the locked copy for the next run when the transaction runs out while the store is asked for the picture", async () => {
  const quiet = spyOn(sentry, "captureException").mockImplementation(() => "");
  try {
    const timed = await wentBack("leo"),
      faster = slow("head");
    await expect(
      (async () => {
        await clearCase(timed.row.id, files, undefined, brief);
      })(),
    ).rejects.toThrow();
    faster();
    expect([await bytesAt(timed.key), await bytesAt(timed.row.lockedKey), (await caseOf(timed.row.id)).facts]).toEqual([
      [...plain],
      [...plain],
      timed.row.facts,
    ]);
    await hourly();
    expect([await bytesAt(timed.key), await bytesAt(timed.row.lockedKey)]).toEqual([[...plain], null]);
  } finally {
    quiet.mockRestore();
  }
});

it("puts an unreported case first in the Owner's rooms, and in nobody else's", async () => {
  const pages = ["/staff/desk", "/staff/find", "/staff/child-safety", "/staff/held"];
  const shell = (staff: Staff) => shellOf(pages)({ staff, viewer: { name: staff.userId }, open: () => true } as never);
  expect(await shell(ava)).toMatchObject({
    unreported: null,
    rooms: [{ id: "desk" }, { id: "find" }, { id: "child_safety" }, { id: "held" }],
  });
  const { row } = await locked(),
    second = await locked("banner");
  expect(await shell(ava)).toMatchObject({
    unreported: { count: 2, since: row.lockedAt.toISOString() },
    rooms: [{ id: "child_safety" }, { id: "desk" }, { id: "find" }, { id: "held" }],
  });
  for (const staff of [rae, lena]) {
    const { unreported, rooms } = await shell(staff);
    expect([unreported, rooms.map(({ id }) => id)]).toEqual([null, ["desk", "find", "held"]]);
  }
  expect((await press(answer, ava, row.id, { do: "report", number: "123456789" })).status).toBe(204);
  expect((await press(answer, ava, second.row.id, notHarm)).status).toBe(200);
  expect((await shell(ava)).unreported).toBeNull();
});

it("writes down that a case was opened before it reads it, and stops someone who presses too often", async () => {
  const { row } = await locked();
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT nothing_new CHECK (action <> 'child_safety.open' AND action <> 'child_safety.show') NOT VALID`;
  try {
    await expect(openCase(row.id)).rejects.toThrow();
    await expect(press(answer, ava, row.id, { do: "show" })).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT nothing_new`;
  }
  await openCase(row.id);
  expect(await lines("child_safety.open")).toMatchObject([{ actorId: "ava", subjectId: row.id, detail: null }]);
  const said = await Promise.all(
    Array.from({ length: 64 }, async () => (await press(answer, ava, row.id, { do: "show" })).status),
  );
  expect([said.filter(status => status === 200).length <= 60, said.includes(429)]).toEqual([true, true]);
});
