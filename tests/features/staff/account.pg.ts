import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import type { AccountView } from "../../../src/features/staff/staff.browser.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// The account page and its two presses, through their own routes, on the real database.
const origin = "https://example.test",
  at = new Date();
const dana = "d".repeat(24),
  other = "e".repeat(24),
  left = "f".repeat(24),
  staffer = "s".repeat(24),
  birthday = "2001-02-03";
type Job = "owner" | "lead" | "checker" | "help" | "money" | "read_only";
let database: TestDatabase, db: TestDatabase["prisma"];

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  const person = (id: string, name: string, more: object = {}) =>
    db.user.create({ data: { id, name, email: "mail-" + name + "@example.test", ...more } });
  await person(staffer, "Kai");
  await person(other, "Reporter Rosa");
  await person(left, "Gone", { status: "deleted" });
  await person(dana, "Dana", {
    phoneNumber: "+13125550142",
    paperEmail: "paper@example.test",
    adultOn: new Date(birthday),
    countryCode: "US",
    regionCode: "TX",
    makerPage: { create: { handle: "dana", name: "Dana" } },
    games: { create: { id: "game", publicId: "testgamesa", slug: "marsh-run", name: "Marsh Run" } },
    sessions: {
      create: [
        {
          id: "one",
          token: "a-secret-token",
          expiresAt: new Date(at.getTime() + 864e5),
          userAgent: "phone|AUSTIN, TX",
          ipAddress: "203.0.113.9",
        },
        { id: "two", token: "an-old-token", expiresAt: new Date(at.getTime() - 1000), userAgent: "tablet|BOISE, ID" },
      ],
    },
  });
  const report = { userId: other, reason: "other" as const, note: "a reporter's words" };
  await db.pageReport.create({ data: { ...report, pageUserId: dana, changedAt: at } });
  await db.gameReport.create({ data: { ...report, gameId: "game", madeAt: at, changedAt: at } });
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
});
afterAll(async () => {
  await database?.stop();
});

const event = (job: Job, id: string, request?: Request) =>
  ({
    request,
    url: new URL(origin),
    params: { id },
    locals: {
      root: { auth: { baseURL: origin, secret: "test", production: false } },
      viewer: { userId: staffer, name: "Kai" },
      staff: { userId: staffer, sessionId: staffer + "-staff", job, ticks: [], firstWeek: false, solo: false },
    },
  }) as never;
async function inside(work: () => unknown) {
  return databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      try {
        const said = await work();
        return said instanceof Response ? said : Response.json(said);
      } catch (cause) {
        const { status } = cause as { status?: number };
        if (!status) throw cause;
        return new Response(null, { status });
      }
    },
  });
}
async function open(id = dana, job: Job = "help") {
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  const response = await inside(() => load(event(job, id))),
    raw = await response.text();
  return { status: response.status, raw, view: raw ? (JSON.parse(raw) as { view: AccountView }).view : null };
}
async function press(
  path: "details" | "notes",
  body: object,
  { id = dana, job = "help" as Job, key = crypto.randomUUID() as string } = {},
) {
  const { POST } =
    path === "notes"
      ? await import("../../../src/routes/api/staff/notes/+server.ts")
      : await import("../../../src/routes/api/staff/accounts/[id=id]/details/+server.ts");
  const request = new Request(origin, {
    method: "POST",
    body: JSON.stringify(body),
    headers: { origin, "content-type": "application/json", "Idempotency-Key": key },
  });
  await atWork(db, staffer, job);
  const response = await inside(() => POST(event(job, id, request)));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const raw = await response.text();
  return { status: response.status, raw, said: raw ? JSON.parse(raw) : null };
}
const lines = (action?: string) => db.staffRecord.findMany({ where: { action }, orderBy: [{ at: "asc" }] });
/**
 * Refuses to give a phone number, or anything of a session or of what was bought, to a transaction that has not written its
 * why. The tables are read through views while `work` runs, and only a column that is asked for runs its check.
 */
async function withDetailsGuarded(work: () => unknown) {
  await db.$executeRaw`CREATE FUNCTION after_why(value text) RETURNS text STABLE LANGUAGE plpgsql AS $$ BEGIN
    IF NOT EXISTS (SELECT FROM "StaffRecord" WHERE action = 'account.details' AND xmin = pg_current_xact_id()::xid) THEN RAISE 'read before the why'; END IF;
    RETURN value; END $$`;
  const guarded = { User: "phoneNumber", Session: "userAgent", ExtraPurchase: "extraId" };
  for (const [table, column] of Object.entries(guarded)) {
    const names = await db.$queryRaw<
      { name: string }[]
    >`SELECT column_name AS name FROM information_schema.columns WHERE table_name = ${table} AND table_schema = 'public'`;
    await db.$executeRawUnsafe(`ALTER TABLE "${table}" RENAME TO "${table}Kept"`);
    await db.$executeRawUnsafe(
      `CREATE VIEW "${table}" AS SELECT ${names.map(({ name }) => (name === column ? `after_why("${name}") AS "${name}"` : `"${name}"`)).join(", ")} FROM "${table}Kept"`,
    );
  }
  try {
    await work();
  } finally {
    for (const table of Object.keys(guarded)) {
      await db.$executeRawUnsafe(`DROP VIEW "${table}"`);
      await db.$executeRawUnsafe(`ALTER TABLE "${table}Kept" RENAME TO "${table}"`);
    }
    await db.$executeRaw`DROP FUNCTION after_why`;
  }
}
/** Refuses every new line while `work` runs, as a record that cannot be written would. */
async function withNoRecord(work: () => unknown) {
  await db.$executeRaw`ALTER TABLE "StaffRecord" ADD CONSTRAINT no_more CHECK (false) NOT VALID`;
  try {
    await work();
  } finally {
    await db.$executeRaw`ALTER TABLE "StaffRecord" DROP CONSTRAINT no_more`;
  }
}

it("opens an account with no personal detail anywhere in the first response, and writes the look", async () => {
  const { status, raw, view } = await open();
  expect(status).toBe(200);
  // The page's own clock value can hold any four digits, so the end of the number counts only when it stands alone.
  expect(raw).not.toMatch(/(?<!\d)0142(?!\d)/);
  for (const hidden of [
    "5550142",
    "555-0142",
    "mail-",
    "paper@",
    birthday,
    String(Date.parse(birthday)),
    "AUSTIN",
    "Austin",
    "203.0.113",
    "token",
    "phone",
    "TX",
    "Reporter",
    other,
    "a reporter's words",
    "adult",
    "region",
  ])
    expect(raw, hidden).not.toContain(hidden);
  expect(view).toMatchObject({
    id: dana,
    name: "Dana",
    handle: "dana",
    state: "maker",
    own: false,
    page: "up",
    law: false,
    decide: null,
    games: [{ name: "Marsh Run", state: "draft", href: null }],
    reports: [
      { kind: "game", count: 1 },
      { kind: "page", count: 1 },
    ],
    notes: [],
  });
  const [line, ...more] = await lines("account.open");
  expect(more).toEqual([]);
  expect(line).toMatchObject({
    actorId: staffer,
    job: "help",
    room: "find",
    subjectKind: "account",
    subjectId: dana,
    why: null,
    detail: null,
  });
});

it("answers 404 for no account and for one that left, with no line, and shows nothing when the look cannot be written", async () => {
  const before = (await lines()).length;
  for (const id of ["z".repeat(24), left, "ruken-custodian"])
    expect([(await open(id)).status, (await press("details", { why: "help" }, { id })).status]).toEqual([404, 404]);
  await withNoRecord(() => expect(open()).rejects.toThrow());
  expect(await lines()).toHaveLength(before);
});

it("shows the details after a why, and the why is in the record", async () => {
  const { status, said, raw } = await press("details", { why: "report" });
  expect([status, said]).toEqual([
    200,
    {
      phone: "+1 312 555 0142",
      extras: [],
      places: [{ id: "one", device: "phone", place: "AUSTIN, TX", at: expect.any(String) }],
    },
  ]);
  for (const hidden of ["token", "203.0.113", "@example.test", "BOISE", birthday, String(Date.parse(birthday))])
    expect(raw).not.toContain(hidden);
  const [line, ...more] = await lines("account.details");
  expect(more).toEqual([]);
  expect(line).toMatchObject({ actorId: staffer, subjectId: dana, why: "A report", detail: { why: "report" } });
  expect(JSON.stringify(line)).not.toMatch(/0142|AUSTIN/);
  // Every look is asked for again, and each one is written.
  await press("details", { why: "report" });
  expect(await lines("account.details")).toHaveLength(2);
});

it("says how many extras someone bought, and which ones only after a why", async () => {
  expect((await open()).view).toMatchObject({ extras: 0, member: false });
  const bought = { userId: dana, provider: "fake", priceCents: 299 };
  for (const [n, name] of ["Red hat", "Frog Island"].entries()) {
    const when = new Date(at.getTime() + n);
    const { id: extraId } = await db.gameExtra.create({
      data: {
        gameId: "game",
        code: "extra-" + n,
        kind: "keep",
        name,
        says: "It is nice.",
        priceCents: 299,
        version: 1,
        position: n,
        acceptedAt: at,
      },
    });
    const { id: checkoutId } = await db.extraCheckout.create({
      data: {
        ...bought,
        extraId,
        extraVersion: 1,
        providerSessionId: "session-" + n,
        state: "paid",
        openedAt: when,
        paidAt: when,
      },
    });
    await db.extraPurchase.create({
      data: {
        ...bought,
        extraId,
        gameId: "game",
        makerUserId: dana,
        checkoutId,
        providerPaymentId: "payment-" + n,
        boughtAt: when,
      },
    });
  }
  const { raw, view } = await open();
  expect(view!.extras).toBe(2);
  for (const hidden of ["Red hat", "Frog Island", "payment-"]) expect(raw, hidden).not.toContain(hidden);
  const { said, raw: shown } = await press("details", { why: "money" });
  expect(said.extras).toEqual(["Frog Island", "Red hat"]);
  expect(shown).not.toContain("payment-");
});

it("says who is a member now, and no row about extras where nobody can buy one", async () => {
  const day = 86_400_000,
    membership = {
      userId: other,
      provider: "fake",
      plan: "monthly",
      providerSubscriptionId: "sub-other",
      state: "active",
      currentPeriodEnd: new Date(at.getTime() + day),
    } as const;
  await db.premiumMembership.create({ data: membership });
  expect((await open(other)).view).toMatchObject({ member: true, extras: 0 });
  await db.premiumMembership.update({
    where: { userId: other },
    data: { currentPeriodEnd: new Date(at.getTime() - day) },
  });
  expect((await open(other)).view).toMatchObject({ member: false });
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  const asked = event("help", other) as { locals: { root: { auth: { production: boolean } } } };
  asked.locals.root.auth.production = true;
  const { view } = (await (await inside(() => load(asked as never))).json()) as { view: AccountView };
  expect(view.extras).toBeNull();
});

it("reads no detail before the why is written, and writes no why when the read fails", async () => {
  await withDetailsGuarded(async () => {
    // Read on its own, each one is refused.
    await expect(
      (async () => await db.user.findUnique({ where: { id: dana }, select: { phoneNumber: true } }))(),
    ).rejects.toThrow("read before the why");
    await expect(
      (async () => await db.session.findFirst({ where: { userId: dana }, select: { userAgent: true } }))(),
    ).rejects.toThrow("read before the why");
    await expect(
      (async () => await db.extraPurchase.findFirst({ where: { userId: dana }, select: { extraId: true } }))(),
    ).rejects.toThrow("read before the why");
    expect((await press("details", { why: "help" })).said).toMatchObject({
      phone: "+1 312 555 0142",
      extras: ["Frog Island", "Red hat"],
      places: [{ place: "AUSTIN, TX" }],
    });
  });
  // An address they proved shows too. A stand-in never does.
  expect((await press("details", { why: "help" })).said).not.toHaveProperty("email");
  const { email } = await db.user.update({ where: { id: dana }, data: { emailVerified: true } });
  expect((await press("details", { why: "help" })).said).toMatchObject({ email });
  await db.user.update({ where: { id: dana }, data: { emailVerified: false } });
  const before = await lines("account.details");
  await withNoRecord(() => expect(press("details", { why: "help" })).rejects.toThrow());
  // The read breaks after the line is written, so the line goes with it.
  await db.$executeRaw`ALTER TABLE "Session" RENAME COLUMN "userAgent" TO away`;
  try {
    await expect(press("details", { why: "help" })).rejects.toThrow();
  } finally {
    await db.$executeRaw`ALTER TABLE "Session" RENAME COLUMN away TO "userAgent"`;
  }
  expect(await lines("account.details")).toEqual(before);
});

it("takes only a why from the list, and the law from the owner and Leads", async () => {
  const before = (await lines()).length;
  for (const body of [{}, { why: "" }, { why: "curious" }, { why: ["help"] }, { why: "help", more: 1 }])
    expect((await press("details", body)).status).toBe(400);
  for (const job of ["checker", "help", "money"] as const)
    expect((await press("details", { why: "law" }, { job })).status).toBe(404);
  expect((await press("details", { why: "help" }, { job: "read_only" })).status).toBe(404);
  expect(await lines()).toHaveLength(before);
  for (const job of ["owner", "lead"] as const)
    expect([(await press("details", { why: "law" }, { job })).status, (await open(dana, job)).view!.law]).toEqual([
      200,
      true,
    ]);
});

it("stops at 60 whys in an hour and 120 looks in a minute, before anything is read or written", async () => {
  const lastRequest = BigInt(Date.now());
  await db.rateLimit.createMany({
    data: [
      { id: "a", key: "api:staff:details:" + staffer, count: 60, lastRequest },
      { id: "b", key: "api:staff:look-up:" + staffer, count: 120, lastRequest },
    ],
  });
  const before = (await lines()).length;
  expect([
    (await press("details", { why: "help" })).status,
    (await open()).status,
    (await press("notes", { account: dana, words: "Hello" })).status,
  ]).toEqual([429, 429, 429]);
  expect(await lines()).toHaveLength(before);
});

it("keeps a note once however often it is sent, with one line that does not hold its words", async () => {
  const key = crypto.randomUUID(),
    note = { account: dana, words: "  They asked about\nstrikes. " };
  const [first, again] = [await press("notes", note, { key }), await press("notes", note, { key })];
  expect(first.said).toEqual({ id: key, words: "They asked about\nstrikes.", by: "Kai", at: expect.any(String) });
  expect(again.said).toEqual(first.said);
  expect((await press("notes", { ...note, words: "Something else" }, { key })).status).toBe(409);
  const written = await lines("account.note");
  expect(written).toHaveLength(1);
  expect(JSON.stringify(written)).not.toContain("strikes");
  expect((await open()).view!.notes).toEqual([first.said]);
});

it("refuses an empty note, one too long and one about nobody, and keeps nothing without its line", async () => {
  const before = [await db.staffNote.count(), (await lines()).length];
  for (const body of [
    { account: dana },
    { account: dana, words: " \n " },
    { account: dana, words: "a\0b" },
    { words: "Hello" },
    { account: dana, words: "Hi", by: "me" },
  ])
    expect((await press("notes", body)).status).toBe(400);
  expect((await press("notes", { account: dana, words: "x".repeat(1001) })).said).toEqual({
    says: "Keep it under 1000 letters.",
  });
  expect((await press("notes", { account: left, words: "Hello" })).status).toBe(404);
  expect((await press("notes", { account: dana, words: "Hello" }, { key: "again" })).status).toBe(400);
  await withNoRecord(() => expect(press("notes", { account: dana, words: "Hello" })).rejects.toThrow());
  expect([await db.staffNote.count(), (await lines()).length]).toEqual(before);
  expect((await press("notes", { account: dana, words: "é".repeat(1000) })).status).toBe(200);
});

it("blots out an email address, a phone number and a birthday before it keeps a note, and still takes the same press twice", async () => {
  const key = crypto.randomUUID();
  const note = {
    account: dana,
    words:
      "Rang from (312) 555-0142, wrote from dana@example.test, born 3 February 2001. Asked on " +
      at.toISOString().slice(0, 10) +
      ".",
  };
  const [first, again] = [await press("notes", note, { key }), await press("notes", note, { key })];
  const kept = "Rang from •••, wrote from •••, born •••. Asked on " + at.toISOString().slice(0, 10) + ".";
  expect(first.said).toMatchObject({ id: key, words: kept });
  expect(again.said).toEqual(first.said);
  expect(await db.staffNote.findUnique({ where: { id: key } })).toMatchObject({ words: kept });
  expect((await open()).raw).toContain(kept);
});

it("takes no note about yourself, and says when an account has older notes than it shows", async () => {
  const before = [await db.staffNote.count(), (await lines()).length];
  for (const job of ["owner", "help"] as const)
    expect((await press("notes", { account: staffer, words: "All fine" }, { job })).status).toBe(404);
  expect([await db.staffNote.count(), (await lines()).length]).toEqual(before);
  expect((await open()).view).toMatchObject({ olderNotes: false });
  const about = { subjectKind: "account", subjectId: other, byId: staffer };
  await db.staffNote.createMany({
    data: Array.from({ length: 100 }, (_, n) => ({ ...about, words: "Note " + n, at: new Date(at.getTime() + n) })),
  });
  expect((await open(other)).view!.olderNotes).toBe(false);
  await db.staffNote.create({ data: { ...about, words: "The first", at: new Date(at.getTime() - 1) } });
  const { notes, olderNotes } = (await open(other)).view!;
  expect([notes.length, notes[0]!.words, notes.at(-1)!.words, olderNotes]).toEqual([100, "Note 99", "Note 0", true]);
});

it("still opens your own details with a why, and writes the look", async () => {
  expect((await press("details", { why: "help" }, { id: staffer })).said).toMatchObject({
    phone: null,
    places: [{ id: staffer + "-member" }],
  });
  expect((await lines("account.details")).at(-1)).toMatchObject({
    actorId: staffer,
    subjectId: staffer,
    why: "A help chat",
  });
});

it("shows everyone's lines to those who may see the record, and only their own to anyone else", async () => {
  const { appendRecord } = await import("../../../src/features/record/record.ts");
  await db.$transaction(tx =>
    appendRecord(tx as never, {
      actor: "person",
      actorId: other,
      job: "checker",
      at: new Date(),
      action: "account.strike",
      room: "safety",
      subjectKind: "account",
      subjectId: dana,
    }),
  );
  const seen = async (job: Job) => {
    const { view } = await open(dana, job);
    return [view!.everyones, view!.happened.some(({ action }) => action === "account.strike")];
  };
  expect([await seen("lead"), await seen("checker"), await seen("help")]).toEqual([
    [true, true],
    [false, false],
    [false, false],
  ]);
  // Looks fill the record and are not what happened to someone.
  expect((await open(dana, "owner")).view!.happened.map(({ action }) => action)).not.toContain("account.open");
});

it("reads what happened again after a press, with the new line first, and writes no look for it", async () => {
  const { GET } = await import("../../../src/routes/api/staff/accounts/[id=id]/happened/+server.ts");
  const read = async (job: Job) =>
    (await inside(() => GET(event(job, dana)))).json() as Promise<AccountView["happened"]>;
  expect((await press("notes", { account: dana, words: "Asked about a refund." })).status).toBe(200);
  const looks = (await lines("account.open")).length,
    happened = await read("help");
  expect(happened[0]).toMatchObject({ action: "account.note", by: "Kai" });
  expect(await lines("account.open")).toHaveLength(looks);
  expect((await open()).view!.happened).toEqual(happened);
  // Only their own lines for someone who can't see the record.
  expect([
    (await read("help")).some(({ action }) => action === "account.strike"),
    (await read("lead")).some(({ action }) => action === "account.strike"),
  ]).toEqual([false, true]);
});

it("says when it is your own account, and sends a Checker to the games and reports they decide", async () => {
  expect((await open(staffer)).view).toMatchObject({ own: true, solo: false, page: null, games: [] });
  await db.game.update({ where: { id: "game" }, data: { state: "thrown_away" } });
  expect((await open(dana, "checker")).view).toMatchObject({ decide: "/staff/reports", state: "member", games: [] });
  await db.pageTakedown.create({ data: { pageUserId: dana, reason: "other", byId: staffer, at } });
  expect((await open()).view!.page).toBe("down");
});

it("leaves none of a deleted person's details in the notes that outlive them", async () => {
  const id = "q".repeat(24),
    number = "+13125550177",
    email = "quinn@example.test";
  await db.user.create({ data: { id, name: "Quinn", email, phoneNumber: number, adultOn: new Date(birthday) } });
  expect(
    (await press("notes", { account: id, words: `Quinn is ${number} or 312-555-0177, ${email}, 02/03/2001.` })).status,
  ).toBe(200);
  const clock = new TestClock(at.toISOString()),
    deps = {
      prisma: db,
      clock,
      files: new MemoryFileStore(),
      secret: "test-secret-that-is-long-enough",
      money: leavers(false, clock, db),
    };
  await requestDeletion(deps, id);
  clock.advance(15 * 864e5);
  expect(await purgeDueAccounts(deps)).toBe(1);
  expect(await db.staffNote.findMany({ where: { subjectId: id }, select: { words: true } })).toEqual([
    { words: "Quinn is ••• or •••, •••, •••." },
  ]);
  expect((await open(id)).status).toBe(404);
});
