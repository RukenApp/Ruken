import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Look up, through its own route, on the real database.
const origin = "https://example.test",
  number = "+13125550142",
  at = new Date();
let database: TestDatabase, db: TestDatabase["prisma"];

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  const person = (id: string, name: string, more: object = {}) =>
    db.user.create({ data: { id, name, email: id + "@example.test", ...more } });
  const page = (handle: string, name: string) => ({ makerPage: { create: { handle, name } } });
  let games = 0;
  const game = (id: string, name: string, state: "draft" | "thrown_away" = "draft") => ({
    id,
    publicId: "testgames" + "abc"[games++],
    slug: id,
    name,
    state,
  });
  await person("looker", "Looker", { phoneNumber: "+13125550100" });
  await atWork(db, "looker", "help");
  await person("dana", "Dana Marsh", {
    phoneNumber: number,
    ...page("danamarsh", "Dana Marsh"),
    games: { create: game("marsh-run", "Marsh Run") },
  });
  await person("percent", "100% Frog");
  await person("marsh", "Marsh", { status: "pending_deletion", ...page("tomtom", "Marsh") });
  await person("old-marsh", "Marsh Gone", { status: "deleted" });
  await person("ruken-custodian", "Marsh Ruken", {
    games: { create: [game("old-marsh-game", "Marsh Before"), game("bin", "Marsh Bin", "thrown_away")] },
  });
  await person("staffer", "Marsha", { staffMember: { create: { job: "help", addedAt: at, addedById: "looker" } } });
  const hold = (kind: "days" | "for_good", until: Date | null, more = {}) => ({
    holds: { create: { kind, reason: "scam" as const, fromAt: at, until, madeById: "looker", ...more } },
  });
  // One had a role before the staff pages and has not set up yet. The other's old role is still there after their job ended.
  await person("early", "Marsh Early", { staffAssignments: { create: { role: "support" } } });
  await person("ended", "Marsh Ended", {
    staffAssignments: { create: { role: "support" } },
    staffMember: { create: { job: "help", addedAt: at, addedById: "looker", endedAt: at } },
  });
  await person("paused", "Marsh Paused", hold("days", new Date(at.getTime() + 864e5)));
  // Suspended or closed, and going: nobody can decide about either.
  await person("going", "Marsh Going", { status: "pending_deletion", ...hold("days", new Date(at.getTime() + 864e5)) });
  await person("shut", "Marsh Shut", { status: "pending_deletion", ...hold("for_good", null) });
  await person("back", "Marsh Back", hold("days", new Date(at.getTime() - 1000)));
  await person("banned", "Marsh Banned", hold("for_good", null));
  await db.pageReport.create({
    data: { userId: "looker", pageUserId: "marsh", reason: "other", note: "a secret note", changedAt: at },
  });
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
});
afterAll(async () => {
  await database?.stop();
});

const inside = async <T>(work: () => Promise<T>) => {
  let answer!: T;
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
  return answer;
};
const locals = {
  root: {},
  viewer: { userId: "looker" },
  staff: { userId: "looker", sessionId: "looker-staff", job: "help", ticks: [], firstWeek: false, solo: false },
};
async function search(q: unknown) {
  const { POST } = await import("../../../src/routes/api/staff/find/+server.ts");
  const url = new URL(origin + "/api/staff/find");
  const request = new Request(url, {
    method: "POST",
    body: JSON.stringify({ q }),
    headers: { origin, "content-type": "application/json" },
  });
  const response = await inside(async () => POST({ request, url, params: {}, locals } as never));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const raw = await response.text();
  return { status: response.status, raw, found: response.status === 200 ? JSON.parse(raw) : null };
}
const names = async (q: string) => (await search(q)).found.people.map(({ name }: { name: string }) => name);
const lines = () => db.staffRecord.findMany({ where: { room: "find" }, orderBy: { at: "asc" } });

it("finds a member by name or address, the nearest first, and nobody who left", async () => {
  const [nearest, ...others] = await names("  MARSH ");
  expect([nearest, others.sort()]).toEqual([
    "Marsh",
    [
      "Dana Marsh",
      "Marsh Back",
      "Marsh Banned",
      "Marsh Early",
      "Marsh Ended",
      "Marsh Going",
      "Marsh Paused",
      "Marsh Shut",
      "Marsha",
    ],
  ]);
  for (const q of [
    "danamarsh",
    "@danamarsh",
    "ruken.io/@danamarsh",
    "https://ruken.io/@DanaMarsh?from=x",
    "dana  marsh",
  ])
    expect(await names(q), q).toEqual(["Dana Marsh"]);
  // The exact address comes first, and the middle of a word is no match.
  expect((await names("tomtom"))[0]).toBe("Marsh");
  expect(await names("arsh")).toEqual([]);
  // What Postgres reads as signs are letters here.
  expect(await names("100%")).toEqual(["100% Frog"]);
  for (const q of ["%", "_arsh", "\\"]) expect(await names(q), q).toEqual([]);
  expect(await lines()).toEqual([]);
});

it("says what each one is, and whether a report is open", async () => {
  const { found, raw } = await search("marsh");
  expect(Object.fromEntries(found.people.map(({ id, state }: { id: string; state: string }) => [id, state]))).toEqual({
    marsh: "leaving",
    dana: "maker",
    back: "member",
    banned: "gone",
    paused: "paused",
    going: "leaving",
    shut: "leaving",
    staffer: "staff",
    early: "staff",
    ended: "member",
  });
  expect(
    found.people.filter(({ reported }: { reported: boolean }) => reported).map(({ id }: { id: string }) => id),
  ).toEqual(["marsh"]);
  for (const hidden of [number, "3125550142", "@example.test", "looker", "a secret note"])
    expect(raw).not.toContain(hidden);
});

it("says how many strikes count against someone to who may put them on staff, and to nobody else", async () => {
  const strike = (fadesAt: number, more = {}) => ({
    userId: "dana",
    reason: "scam" as const,
    givenById: "looker",
    givenAt: at,
    fadesAt: new Date(at.getTime() + fadesAt),
    ...more,
  });
  await db.accountStrike.createMany({
    data: [strike(864e5), strike(2 * 864e5), strike(-1000), strike(864e5, { liftedAt: at, liftedById: "looker" })],
  });
  const found = async () => (await search("@danamarsh")).found.people[0];
  expect(await found()).not.toHaveProperty("strikeCount");
  locals.staff.job = "lead";
  await db.staffMember.update({ where: { userId: "looker" }, data: { job: "lead" } });
  try {
    expect(await found()).toMatchObject({ name: "Dana Marsh", strikeCount: 2 });
    expect((await search("percent")).found.people).toEqual([]);
    expect((await search("100%")).found.people[0]).toMatchObject({ strikeCount: 0 });
  } finally {
    locals.staff.job = "help";
    await db.staffMember.update({ where: { userId: "looker" }, data: { job: "help" } });
  }
});

it("finds a game by name or address, and says who makes it", async () => {
  expect((await search("marsh")).found.games).toEqual([
    { id: "old-marsh-game", name: "Marsh Before", maker: "Ruken", makerId: null },
    { id: "marsh-run", name: "Marsh Run", maker: "Dana Marsh", makerId: "dana" },
  ]);
  expect((await search("ruken.io/g/marsh-run")).found.games.map(({ id }: { id: string }) => id)).toEqual(["marsh-run"]);
});

it("finds a whole phone number however it is typed, writes the look, and answers no number", async () => {
  for (const [i, q] of [
    "+1 312 555 0142",
    "(312) 555-0142",
    "13125550142",
    "312.555.0142",
    "+1\u00a0312\u2011555\u20110142",
    "0013125550142",
  ].entries()) {
    const { found, raw } = await search(q);
    expect([found.by, found.people.map(({ id }: { id: string }) => id), found.games], q).toEqual([
      "phone",
      ["dana"],
      [],
    ]);
    expect(raw.replace(/\D/g, "")).not.toContain("5550142");
    expect(await lines()).toHaveLength(i + 1);
  }
  const [line] = await lines();
  expect(line).toMatchObject({
    actorId: "looker",
    job: "help",
    action: "account.open",
    subjectKind: "account",
    subjectId: "dana",
    detail: { by: "phone" },
  });
  // An id or a time can hold those digits by chance.
  expect(JSON.stringify((await lines()).map(one => ({ ...one, id: "", at: null })))).not.toMatch(/555|0142/);
});

it("answers and records a part of a phone number as it does a whole one nobody has, and no line holds what was typed", async () => {
  const before = (await lines()).length,
    whole = await search("+1 312 555 0199");
  expect(whole.found).toEqual({ by: "phone", people: [], games: [] });
  for (const q of ["5550142", "312555014", "+1 312 555 014", "3125550142 7", "+44 312 555 0142"])
    expect((await search(q)).raw, q).toBe(whole.raw);
  const misses = (await lines()).slice(before).map(line => ({ ...line, id: "", at: null }));
  expect(misses).toHaveLength(6);
  for (const miss of misses) expect(miss).toEqual(misses[0]!);
  expect(misses[0]).toMatchObject({
    actorId: "looker",
    job: "help",
    action: "account.miss",
    subjectKind: null,
    subjectId: null,
    why: null,
    detail: { by: "phone" },
  });
  // Fewer digits are a name, and no name is a number. A name writes no line.
  for (const q of ["0142", "555014"])
    expect((await search(q)).found, q).toEqual({ by: "words", people: [], games: [] });
  expect(await lines()).toHaveLength(before + 6);
});

it("writes the look and reads the account in one step, or does neither", async () => {
  const before = (await lines()).length;
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT no_more CHECK (false) NOT VALID`;
  try {
    for (const q of ["+1 312 555 0142", "+1 312 555 0199"]) await expect(search(q)).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT no_more`;
  }
  expect(await lines()).toHaveLength(before);
});

it("refuses what is not a search, and stops at 120 in a minute", async () => {
  for (const q of ["", "   ", "@", "a\0b", 5, null]) expect((await search(q)).status).toBe(400);
  await db.rateLimit.create({
    data: { id: "one", key: "api:staff:look-up:looker", count: 119, lastRequest: BigInt(Date.now()) },
  });
  expect((await search("nobody")).status).toBe(200);
  const refused = await search("+1 312 555 0142");
  expect([refused.status, refused.raw]).toEqual([
    429,
    JSON.stringify({ says: "You've done that a lot. Wait a little, then try again." }),
  ]);
});

it("stops at 30 phone numbers in an hour, found or not, before the number is read, and names go on", async () => {
  const before = (await lines()).length;
  for (let last = 0; last < 30; last++) expect((await search("+1 312 555 01" + String(last + 30))).status).toBe(200);
  expect(await lines()).toHaveLength(before + 30);
  // The one that would be found is refused like any other, and leaves no line.
  for (const q of ["+1 312 555 0142", "5550142"]) expect((await search(q)).status).toBe(429);
  expect(await lines()).toHaveLength(before + 30);
  expect((await search("dana")).status).toBe(200);
  // The minute goes by and the hour does not.
  await db.rateLimit.updateMany({ data: { lastRequest: BigInt(Date.now() - 61_000) } });
  expect((await search("+1 312 555 0142")).status).toBe(429);
  await db.rateLimit.updateMany({ data: { lastRequest: BigInt(Date.now() - 3_601_000) } });
  expect((await search("+1 312 555 0142")).status).toBe(200);
});

it("finds nobody for someone whose job ended while they typed", async () => {
  await db.staffMember.update({ where: { userId: "looker" }, data: { endedAt: new Date() } });
  try {
    const { status, raw } = await search("dana");
    expect([status, raw]).toEqual([404, ""]);
  } finally {
    await db.staffMember.update({ where: { userId: "looker" }, data: { endedAt: null } });
  }
});

it("lists who this person looked at lately, each once, and nobody else's looks", async () => {
  const { appendRecord } = await import("../../../src/features/record/record.ts");
  const look = (actorId: string, subjectId: string, seconds: number) =>
    db.$transaction(tx =>
      appendRecord(tx as never, {
        actor: "person",
        actorId,
        job: "help",
        at: new Date(Date.now() + seconds * 1000),
        action: "account.open",
        room: "find",
        subjectKind: "account",
        subjectId,
      }),
    );
  await look("looker", "marsh", 1);
  await look("looker", "dana", 2);
  await look("staffer", "paused", 3);
  await look("looker", "old-marsh", 4);
  const { load } = await import("../../../src/routes/staff/find/+page.server.ts");
  const data = (await inside(async () => load({ params: {}, locals } as never))) as {
    view: { lately: { id: string }[] };
  };
  expect(data.view.lately.map(({ id }) => id)).toEqual(["dana", "marsh"]);
  // Numbers nobody has don't push them off the list.
  await db.$transaction(async tx => {
    for (let n = 0; n < 60; n++)
      await appendRecord(tx as never, {
        actor: "person",
        actorId: "looker",
        job: "help",
        at: new Date(Date.now() + 5000),
        action: "account.miss",
        room: "find",
      });
  });
  expect(
    ((await inside(async () => load({ params: {}, locals } as never))) as typeof data).view.lately.map(({ id }) => id),
  ).toEqual(["dana", "marsh"]);
});
