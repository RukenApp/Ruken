import { afterAll, beforeAll, beforeEach, expect, it as test } from "bun:test";
import pg from "pg";
import type { StaffJob } from "../../../src/features/record/record.ts";
import type { HeldQueue } from "../../../src/features/staff/rooms/held.browser.ts";
import { HELD_PAGE } from "../../../src/features/staff/repository.ts";
import type { Tick } from "../../../src/features/staff/staff.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { GET as media } from "../../../src/routes/media/[...key]/+server.ts";
import { GET } from "../../../src/routes/api/staff/held/+server.ts";
import { POST } from "../../../src/routes/api/staff/held/[id=id]/+server.ts";
import { load } from "../../../src/routes/staff/held/+page.server.ts";
import { empty } from "../../support/empty.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The room where a person decides what a check held, asked and pressed through its own addresses. What a decision changes
// on a page, file by file, is proved in tests/features/profiles/checks.pg.ts.
const origin = "https://example.test",
  HOUR = 3600_000,
  now = Date.now();
type Staff = { userId: string; job: StaffJob; ticks: Tick[] };
const rae: Staff = { userId: "rae", job: "checker", ticks: [] },
  ava: Staff = { userId: "ava", job: "owner", ticks: [] };
let database: TestDatabase, db: TestDatabase["prisma"], files: MemoryFileStore;

/** Runs on the request's own database, as the site does. Postgres itself does the locking. */
async function inside<T>(work: () => Promise<T>, client: () => typeof db = () => db): Promise<T> {
  let answer!: T;
  await databasePerRequest(client, () => {})({
    event: {} as never,
    resolve: async () => {
      answer = await work();
      return new Response();
    },
  });
  return answer;
}
const it = (title: string, body: () => Promise<void>) => test(title, () => inside(body), 60_000);
const locals = (staff: Staff | null) => ({
  root: { files, looks: { postLockSince: null }, play: {}, auth: {} },
  viewer: { userId: staff?.userId ?? "leo", ageBand: "adult", isStaff: true },
  staff: staff && { ...staff, firstWeek: false, solo: false, sessionId: staff.userId + "-staff" },
});
const thrown = (cause: { status?: number }) => {
  if (!cause.status) throw cause;
  return new Response(null, { status: cause.status });
};
const ask = async (staff: Staff | null, query = "") => {
  const url = new URL("/api/staff/held" + query, origin);
  return Promise.resolve(GET({ url, params: {}, locals: locals(staff) } as never)).catch(thrown);
};
const queue = async (staff = rae, query = ""): Promise<HeldQueue> => (await ask(staff, query)).json();
async function press(staff: Staff | null, id: string, body: unknown, headers: Record<string, string> = {}) {
  const url = new URL(origin),
    text = typeof body === "string" ? body : JSON.stringify(body);
  const request = new Request(url, {
    method: "POST",
    body: text,
    headers: { origin, "content-type": "application/json", ...headers },
  });
  return POST({ request, url, params: { id }, locals: locals(staff) } as never);
}
const keepOut = { do: "keep-out", reason: "copied" };
/** Everything a decision could touch, so nothing at all is shown to have changed. */
const everything = async () =>
  JSON.stringify([
    await db.mediaCheck.findMany({ orderBy: { id: "asc" } }),
    await db.makerPage.findMany({ orderBy: { id: "asc" } }),
    await db.moderationNotice.count(),
    await db.staffRecord.count(),
    files.keys(),
  ]);

let made = 0;
async function held(
  kind: "photo" | "banner" | "link",
  ownerId = "leo",
  more: { at?: Date; state?: "checking" | "held"; why?: string; stored?: false } = {},
) {
  const n = String(made++).padStart(16, "0"),
    id = "waiting0" + n,
    { at = new Date(now - HOUR + made), state = "held", why = null, stored } = more;
  let key = { photo: "photos/", banner: "pages/banners/", link: "" }[kind] + n + ".jpg";
  if (kind === "link") {
    const { id: pageId } = await db.makerPage.findUniqueOrThrow({ where: { userId: ownerId } });
    ({ id: key } = await db.pageLink.create({
      data: { pageId, kind: "link", title: "Shop " + n, url: "https://bit.ly/" + n, position: made },
    }));
  } else if (stored !== false) await files.put(key, new Uint8Array([255, 216, 255]));
  await db.mediaCheck.create({ data: { id, ownerId, kind, key, state, at, why } });
  return { id, key };
}

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "User", "StaffRecord", "RateLimit");
  files = new MemoryFileStore();
  for (const id of ["leo", "mia", "rae", "ava"])
    await db.user.create({
      data: {
        id,
        name: "Name of " + id,
        email: id + "@example.test",
        phoneNumber: "+1312555010" + id.length + id.charCodeAt(0),
        makerPage: { create: { handle: id, name: "Name of " + id, listed: true } },
      },
    });
  await atWork(db, "rae", "checker");
  await atWork(db, "ava", "owner");
});

it("lists what waits, the longest first, with what each check said and nothing personal", async () => {
  const banner = await held("banner", "leo", { why: "slow" }),
    link = await held("link", "mia", { why: "short_link" });
  const photo = await held("photo"),
    dying = await held("photo", "mia", { state: "checking" });
  const odd = await held("photo", "mia", { why: "seeded_refused" }),
    old = await held("link", "leo", { at: new Date(now - 48 * HOUR), why: "punycode" });
  for (const [state, id] of [
    ["shown", "shown"],
    ["refused", "refused"],
  ] as const)
    await db.mediaCheck.create({
      data: { id, ownerId: "leo", kind: "photo", key: id, state, at: new Date(now - 72 * HOUR) },
    });
  const view = await queue();
  expect(view.rows.map(({ id, said }) => [id, said])).toEqual([
    [old.id, "letters"],
    [banner.id, "slow"],
    [link.id, "short"],
    [photo.id, null],
    [dying.id, "slow"],
    [odd.id, null],
  ]);
  expect([view.next, view.owner, (await queue(ava)).owner]).toEqual([null, false, true]);
  expect(view.rows[1]).toEqual({
    id: banner.id,
    kind: "banner",
    name: "Name of leo",
    handle: "leo",
    since: expect.any(String),
    picture: "/media/" + banner.key,
    link: null,
    said: "slow",
    hidden: false,
    own: null,
  });
  expect(view.rows[2]).toMatchObject({
    kind: "link",
    picture: null,
    link: { title: "Shop " + link.id.slice(-16), url: "https://bit.ly/" + link.id.slice(-16) },
  });
  expect((await queue(rae, "?show=links")).rows.map(({ id }) => id)).toEqual([old.id, link.id]);
  expect((await queue(rae, "?show=pictures")).rows.map(({ id }) => id)).toEqual([
    banner.id,
    photo.id,
    dying.id,
    odd.id,
  ]);
  expect(JSON.stringify(view)).not.toMatch(/@example|\+1312|ownerId/);
  const page = (await load({ url: new URL("/staff/held", origin), params: {}, locals: locals(rae) } as never)) as {
    view: HeldQueue;
  };
  expect(page.view.rows).toEqual(view.rows);
});

it("says what the AI found on a picture, and nothing where nothing looked", async () => {
  const call = async (id: string, port: "pictures" | "links", adapter: string, sure: number) => {
    const { id: aiCallId } = await db.aiCall.create({
      data: {
        at: new Date(now),
        port,
        adapter,
        purpose: "photo",
        subjectKind: "photo",
        subjectId: id,
        verdict: "no",
        sure,
        costMicros: 0,
      },
    });
    await db.mediaCheck.update({ where: { id }, data: { aiCallId } });
  };
  const seen = await held("photo"),
    unseen = await held("photo", "mia"),
    link = await held("link");
  await call(seen.id, "pictures", "fake", 75);
  await call(unseen.id, "pictures", "off", 0);
  await call(link.id, "links", "rules", 100);
  const { rows } = await queue(),
    found = (id: string) => rows.find(row => row.id === id)!.ai;
  expect(found(seen.id)).toEqual({ state: "fairly", verdict: "no", saw: "" });
  expect([found(unseen.id), found(link.id)]).toEqual([undefined, undefined]);
});

it("leaves out what belonged to an account deleted while the list was read", async () => {
  await held("photo", "leo");
  const { id } = await held("photo", "mia");
  // The owner goes and the row stays, which is what the second of the two reads finds.
  await db.$transaction([
    db.$executeRaw`SET LOCAL session_replication_role = replica`,
    db.$executeRaw`DELETE FROM "User" WHERE id = 'leo'`,
  ]);
  expect((await queue()).rows.map(row => row.id)).toEqual([id]);
});

it("lists a picture once when its check answers while the list is read", async () => {
  const { id } = await held("photo", "leo", { state: "checking" }),
    other = await held("photo", "mia");
  let read = () => {};
  const looked = new Promise<void>(resolve => {
    read = resolve;
  });
  // The first read finds it still being checked. Its answer comes in, and then the second finds it held.
  const client = db.$extends({
    query: {
      mediaCheck: {
        async findMany({ args, query }) {
          if (args.where?.state === "held") {
            await looked;
            await db.mediaCheck.update({ where: { id }, data: { state: "held", why: "short_link" } });
          }
          const rows = await query(args);
          if (args.where?.state === "checking") read();
          return rows;
        },
      },
    },
  });
  const { rows } = await inside(
    () => queue(),
    () => client as unknown as typeof db,
  );
  expect(rows.map(row => [row.id, row.said])).toEqual([
    [id, "short"],
    [other.id, null],
  ]);
});

it("answers 404 to every job without the power, for the list, a press and the picture itself", async () => {
  const { id, key } = await held("photo"),
    before = await everything();
  const picture = async (staff: Staff | null, userId = staff?.userId) => {
    const answer = await media({
      request: new Request(origin + "/media/" + key),
      params: { key },
      locals: { ...locals(staff), viewer: userId ? { userId, isStaff: true } : null },
    } as never);
    return [answer.status, answer.headers.get("cache-control")];
  };
  const closed: (Staff | null)[] = [
    null,
    ...(["help", "money", "read_only"] as const).map(job => ({ userId: "mia", job, ticks: [] })),
    { userId: "mia", job: "help", ticks: ["to_check", "help", "money", "record", "set_up"] },
  ];
  for (const staff of closed) {
    expect((await ask(staff)).status, staff?.job).toBe(404);
    for (const body of [{ do: "show" }, keepOut]) {
      const refused = await press(staff, id, body);
      expect([refused.status, await refused.text(), refused.headers.get("cache-control")], staff?.job).toEqual([
        404,
        "",
        "private, no-store",
      ]);
    }
    expect(await picture(staff, "mia"), staff?.job).toEqual([404, "no-store"]);
  }
  expect(await everything()).toBe(before);
  for (const staff of [
    rae,
    ava,
    { userId: "mia", job: "lead", ticks: [] },
    { userId: "mia", job: "read_only", ticks: ["safety"] },
  ] as Staff[]) {
    const listed = await ask(staff);
    expect([listed.status, listed.headers.get("cache-control")]).toEqual([200, "private, no-store"]);
    expect(await picture(staff)).toEqual([200, "private, no-store"]);
  }
});

it("lets each kind in and keeps each kind out, with one line and one notice each", async () => {
  for (const kind of ["photo", "banner", "link"] as const)
    for (const body of [{ do: "show" }, keepOut]) {
      const { id, key } = await held(kind),
        refused = body !== keepOut ? null : "copied";
      const answer = await press(rae, id, { ...body, doneAlone: true, job: "owner", why: "me" });
      expect([answer.status, await answer.text(), answer.headers.get("cache-control")]).toEqual([
        204,
        "",
        "private, no-store",
      ]);
      expect(
        await db.mediaCheck.findUnique({ where: { id }, select: { state: true, why: true, decidedById: true } }),
      ).toEqual({ state: refused ? "refused" : "shown", why: refused, decidedById: "rae" });
      expect(await db.staffRecord.findMany({ where: { subjectId: id }, omit: { id: true, at: true } })).toEqual([
        {
          actor: "person",
          actorId: "rae",
          job: "checker",
          action: refused ? "held.keep_out" : "held.show",
          room: "held",
          subjectKind: kind,
          subjectId: id,
          why: null,
          doneAlone: false,
          aiCallId: null,
          detail: refused && { reason: refused },
        },
      ]);
      const [notice, ...rest] = await db.moderationNotice.findMany({ orderBy: { at: "desc" } });
      expect(notice).toMatchObject({
        userId: "leo",
        kind: (kind === "link" ? "link" : "picture") + (refused ? "_refused" : "_back"),
        studio: false,
        reason: refused,
      });
      expect(rest).toEqual([]);
      await db.moderationNotice.deleteMany();
      if (kind !== "link") expect(files.keys().includes(key)).toBe(!refused);
      if (kind === "photo" && !refused)
        expect((await db.makerPage.findUnique({ where: { userId: "leo" } }))!.photoKey).toBe(key);
    }
});

it("changes nothing when the line or the notice can't be written", async () => {
  for (const [table, kind] of [
    ["StaffRecord", "photo"],
    ["ModerationNotice", "link"],
  ] as const)
    for (const body of [{ do: "show" }, keepOut]) {
      const { id } = await held(kind),
        before = await everything();
      await db.$executeRawUnsafe(`ALTER TABLE "${table}" ADD CONSTRAINT nothing_new CHECK (false) NOT VALID`);
      try {
        await expect(press(rae, id, body)).rejects.toThrow();
      } finally {
        await db.$executeRawUnsafe(`ALTER TABLE "${table}" DROP CONSTRAINT nothing_new`);
      }
      expect(await everything()).toBe(before);
      expect((await press(rae, id, body)).status).toBe(204);
    }
});

it("lets one of two people pressing at once decide, and tells the other it is gone", async () => {
  for (let round = 0; round < 6; round++) {
    const { id } = await held(round % 2 ? "photo" : "link");
    const answers = await Promise.all([
      press(rae, id, { do: "show" }),
      press(ava, id, round % 3 ? keepOut : { do: "show" }),
    ]);
    expect(answers.map(({ status }) => status).toSorted()).toEqual([204, 409]);
    expect([await db.staffRecord.count({ where: { subjectId: id } }), await db.moderationNotice.count()]).toEqual([
      1,
      round + 1,
    ]);
    expect((await db.mediaCheck.findUnique({ where: { id } }))!.decidedById).toBe(
      answers[0]!.status === 204 ? "rae" : "ava",
    );
  }
  expect((await press(rae, "nothing00000000000000000", { do: "show" })).status).toBe(409);
});

it("says so when the upload never finished, and it can still be kept out", async () => {
  const { id } = await held("photo", "leo", { state: "checking", stored: false }),
    mine = await held("photo", "rae", { state: "checking", stored: false });
  const before = await everything();
  expect((await press(rae, mine.id, { do: "show" })).status).toBe(404);
  expect((await press(rae, id, { do: "show" })).status).toBe(422);
  expect(await everything()).toBe(before);
  expect((await press(rae, id, keepOut)).status).toBe(204);
});

it("lets nobody decide their own while anyone else could, and marks it done alone when nobody can", async () => {
  const mine = await held("photo", "ava"),
    theirs = await held("photo", "leo"),
    before = await everything();
  const own = async () => (await queue(ava)).rows.map(row => row.own);
  expect(await own()).toEqual(["other", null]);
  for (const body of [{ do: "show" }, keepOut, { do: "show", doneAlone: true }]) {
    const answer = await press(ava, mine.id, body);
    expect([answer.status, await answer.text()]).toEqual([404, ""]);
  }
  expect(await everything()).toBe(before);
  // Someone paused, taken off, or without the power can't decide it, so it is the owner's again. A tick is enough.
  const rows = { where: { userId: "rae" } };
  for (const [data, tick, says] of [
    [{ pausedAt: new Date() }, false, "alone"],
    [{ pausedAt: null, endedAt: new Date() }, false, "alone"],
    [{ endedAt: null, job: "help" }, false, "alone"],
    [{ job: "help" }, true, "other"],
  ] as const) {
    await db.staffMember.update({ ...rows, data });
    if (tick)
      await db.staffTick.create({ data: { userId: "rae", room: "safety", givenById: "ava", givenAt: new Date() } });
    expect(await own()).toEqual([says, null]);
  }
  await db.staffTick.deleteMany(rows);
  expect((await press(ava, mine.id, { do: "show" })).status).toBe(204);
  expect((await press(ava, theirs.id, { do: "show" })).status).toBe(204);
  const lines = await db.staffRecord.findMany({
    select: { subjectId: true, doneAlone: true },
    orderBy: { subjectId: "asc" },
  });
  expect(lines).toEqual([
    { subjectId: mine.id, doneAlone: true },
    { subjectId: theirs.id, doneAlone: false },
  ]);
});

it("asks who else could decide when the decision is made, not when it was sent", async () => {
  const mine = await held("photo", "ava"),
    unfinished = await held("photo", "ava", { stored: false }),
    before = await everything();
  const rae = (pausedAt: Date | null) => db.staffMember.update({ where: { userId: "rae" }, data: { pausedAt } });
  const head = files.head.bind(files);
  // Rae is back at work while the storage is asked for the picture.
  files.head = async key => {
    await rae(null);
    return head(key);
  };
  for (const { id } of [mine, unfinished]) {
    await rae(new Date());
    expect((await press(ava, id, { do: "show" })).status).toBe(404);
    expect(await everything()).toBe(before);
  }
  files.head = head;
  await rae(new Date());
  expect((await press(ava, unfinished.id, { do: "show" })).status).toBe(422);
  expect((await press(ava, mine.id, { do: "show" })).status).toBe(204);
});

it("refuses a press from elsewhere, of the wrong shape, too long or too many, before anything changes", async () => {
  const { id } = await held("photo"),
    before = await everything();
  for (const headers of [{ origin: "https://elsewhere.test" }, { origin: "" }])
    expect((await press(rae, id, { do: "show" }, headers)).status).toBe(403);
  for (const body of [
    {},
    { do: "keep-out" },
    { do: "keep-out", reason: "constructor" },
    { do: "keep-out", reason: ["copied"] },
    { do: "delete" },
    [],
    "{",
  ])
    expect((await press(rae, id, body)).status, JSON.stringify(body)).toBe(400);
  expect((await press(rae, id, { do: "show" }, { "content-type": "text/plain" })).status).toBe(415);
  expect((await press(rae, id, { do: "show", more: "x".repeat(8192) })).status).toBe(413);
  for (const cursor of ["x", "2026-13-45T00:00:00.000Z_a", "2026-12-22T12:00:00.000Z_A'"])
    expect((await ask(rae, "?after=" + encodeURIComponent(cursor))).status, cursor).toBe(400);
  await db.rateLimit.create({
    data: { id: "full", key: "api:staff:held:rae", count: 1000, lastRequest: BigInt(Date.now()) },
  });
  const limited = await press(rae, id, { do: "show" });
  expect([
    limited.status,
    Number(limited.headers.get("retry-after")) > 0,
    limited.headers.get("cache-control"),
  ]).toEqual([429, true, "private, no-store"]);
  expect(await everything()).toBe(before);
  expect((await press(ava, id, { do: "show" })).status).toBe(204);
});

it("pages through 10,000 that wait from the index, without reading or sorting them all", async () => {
  // Several share a moment, so a page can end in the middle of one.
  await db.$executeRaw`INSERT INTO "MediaCheck" (id, "ownerId", kind, key, state, at)
    SELECT 'w' || lpad(n::text, 23, '0'), 'leo', 'photo', 'photos/' || n, (CASE WHEN n % 10 = 0 THEN 'checking' ELSE 'held' END)::"MediaState",
      ${new Date(now - 9000 * HOUR)}::timestamptz + n / 7 * interval '1 minute' FROM generate_series(1, 10000) n`;
  await db.$executeRaw`ANALYZE "MediaCheck"`;
  const seen: { query: string; params: string }[] = [];
  const { PrismaClient } = await import("../../support/generated/prisma/client.ts");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const logged = new PrismaClient({
    adapter: new PrismaPg({ connectionString: database.url }),
    log: [{ emit: "event", level: "query" }],
  });
  logged.$on("query", event => {
    seen.push(event);
  });
  try {
    await inside(
      async () => {
        const ids: string[] = [];
        let next: string | null = null;
        for (let page = 0; page < 5; page++) {
          const view: HeldQueue = await queue(rae, next ? "?after=" + encodeURIComponent(next) : "");
          ids.push(...view.rows.map(({ id }) => id));
          next = view.next;
        }
        expect(ids).toEqual(Array.from({ length: 5 * HELD_PAGE }, (_, i) => "w" + String(i + 1).padStart(23, "0")));
        const deep = new Date(now - 9000 * HOUR + 700 * 60_000).toISOString() + "_w" + "0".repeat(23);
        // A page from the middle costs what the first one does.
        expect((await queue(rae, "?after=" + encodeURIComponent(deep))).rows[0]!.id).toBe(
          "w" + String(4900).padStart(23, "0"),
        );
      },
      () => logged as unknown as typeof db,
    );
  } finally {
    await logged.$disconnect();
  }
  const all = seen.filter(({ query }) => query.includes('FROM "public"."MediaCheck"')),
    reads = all.filter(({ query }) => query.includes("ORDER BY"));
  // The first page also asks once, by their ids, which pictures of the cards above the list are still up.
  expect([reads.length, all.length]).toEqual([12, 13]);
  const client = new pg.Client({ connectionString: database.url });
  await client.connect();
  try {
    for (const { query, params } of reads) {
      const { rows } = await client.query("EXPLAIN (ANALYZE, FORMAT JSON) " + query, JSON.parse(params));
      const plan = JSON.stringify(rows[0]["QUERY PLAN"]);
      expect(plan).toContain("MediaCheck_state_at_idx");
      const most = Math.max(...[...plan.matchAll(/"Actual Rows":([\d.]+)/g)].map(([, count]) => Number(count)));
      const dropped = [...plan.matchAll(/"Rows Removed by [^"]+":(\d+)/g)].reduce(
        (sum, [, count]) => sum + Number(count),
        0,
      );
      expect(most + dropped, plan).toBeLessThan(100);
    }
  } finally {
    await client.end();
  }
});
