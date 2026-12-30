import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { createHmac } from "node:crypto";
import {
  accountsOf,
  closable,
  closeForGood,
  lockComputers,
  newBrowserValue,
} from "../../../src/features/accounts/accounts.ts";
import { purgeDueAccounts, requestDeletion } from "../../../src/features/accounts/deletion.ts";
import { leavers } from "../../../src/features/money/store/leaving.ts";
import { exchangeComputerKey, isTaken, repository } from "../../../src/features/accounts/repository.ts";
import { words as messages } from "../../../src/lib/words/messages/en.ts";
import type { AccountView, SafetyView, Standing } from "../../../src/features/staff/staff.browser.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import { bannedPhoneKey } from "../../../src/lib/server/keys.ts";
import { createSinkMailer } from "../../../src/lib/server/mail.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { TestClock } from "../../support/test-clock.ts";
import { createCaptureTexter } from "../accounts/capture-texter.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Gone for good, and the second yes it waits for, through their own routes on the real database.
const origin = "http://localhost:5173",
  secret = "test-secret-long-enough-for-better-auth",
  DAY = 864e5;
const texter = createCaptureTexter(),
  tasks: Promise<void>[] = [];
const root = {
  auth: { baseURL: origin, secret, production: false },
  bans: { phoneKey: bannedPhoneKey(secret) },
  mailer: createSinkMailer(),
  texter,
  runInBackground: (task: () => Promise<void>) => tasks.push(task()),
} as unknown as App.Locals["root"];
const crew = { ava: "owner", sam: "lead", theo: "checker", noor: "money", kai: "help" } as const;
type Who = keyof typeof crew;
const staffer = (who: Who) => ("staff" + who).padEnd(24, "0");
let database: TestDatabase,
  db: TestDatabase["prisma"],
  made = 0;
let here: Record<Who, Awaited<ReturnType<typeof atWork>>>;

beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of Object.keys(crew) as Who[])
    await db.user.create({ data: { id: staffer(who), name: who, email: who + "@example.test" } });
}, 60_000);
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  here = {} as typeof here;
  for (const [who, job] of Object.entries(crew) as [Who, (typeof crew)[Who]][])
    here[who] = await atWork(db, staffer(who), job);
});
afterAll(async () => {
  await database?.stop();
});

/** Leaves only these people at work. */
const only = (...who: Who[]) =>
  db.staffMember.updateMany({ where: { userId: { notIn: who.map(staffer) } }, data: { pausedAt: new Date() } });
const numberOf = (n: number) => `+1${312 + Math.floor(n / 100)}55501${String(n % 100).padStart(2, "0")}`;
async function person(more: object = {}) {
  const id = "member" + String(++made).padStart(18, "0"),
    phoneNumber = numberOf(made);
  await db.user.create({
    data: { id, name: "Dana", email: id + "@example.test", phoneNumber, phoneNumberVerified: true, ...more },
  });
  return { id, phoneNumber };
}
const hashOf = (phoneNumber: string) => createHmac("sha256", bannedPhoneKey(secret)).update(phoneNumber).digest("hex");
const isBanned = async (phoneNumber: string) =>
  (await db.bannedPhone.count({ where: { phoneHash: hashOf(phoneNumber) } })) === 1;

const event = (who: Who, params: object, request?: Request) =>
  ({
    request,
    url: new URL(origin),
    params,
    locals: { root, viewer: { userId: staffer(who), name: who }, staff: here[who] },
  }) as never;
async function inside<T>(run: () => Promise<T>) {
  let said!: T;
  await databasePerRequest(
    () => db,
    () => {},
  )({
    event: {} as never,
    resolve: async () => {
      said = await run();
      return new Response();
    },
  });
  return said;
}
async function send(who: Who, id: string | null, body: object, from = origin) {
  const request = new Request(origin, {
    method: id ? "PUT" : "POST",
    body: JSON.stringify(body),
    headers: { origin: from, "content-type": "application/json" },
  });
  const { POST } = await import("../../../src/routes/api/staff/asks/+server.ts"),
    { PUT } = await import("../../../src/routes/api/staff/asks/[id=id]/+server.ts");
  const response = await inside(async () => (id ? PUT(event(who, { id }, request)) : POST(event(who, {}, request))));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const raw = await response.text();
  return {
    status: response.status,
    raw,
    said: (raw ? JSON.parse(raw) : null) as { standing: Standing; says?: string },
  };
}
const wanted = (account: string, over: object = {}) => ({
  kind: "ban",
  account,
  reason: "fraud",
  why: "Three stolen cards.",
  ...over,
});
/** Asks for it, and answers the ask's id. */
async function asked(who: Who, account: string, over: object = {}) {
  const { status, said } = await send(who, null, wanted(account, over));
  expect(status).toBe(200);
  return said.standing.ask!.id;
}
const yes = { do: "yes" },
  no = { do: "no", why: "A strike is enough." },
  back = { do: "take-back" };
async function open(who: Who, id: string) {
  const { load } = await import("../../../src/routes/staff/accounts/[id=id]/+page.server.ts");
  return (await inside(async () => (await load(event(who, { id }))) as { view: AccountView })).view;
}
async function room(who: Who) {
  const { load } = await import("../../../src/routes/staff/safety/+page.server.ts");
  return (await inside(async () => (await load(event(who, {}))) as { view: SafetyView })).view;
}
/** Everything an ask or a ban writes about someone. */
const kept = async (id: string) => ({
  asks: await db.staffAsk.findMany({ where: { subjectId: id }, orderBy: { askedAt: "asc" } }),
  holds: await db.accountHold.findMany({ where: { userId: id }, orderBy: { fromAt: "asc" } }),
  told: (await db.moderationNotice.findMany({ where: { userId: id } })).map(({ kind, reason }) => ({ kind, reason })),
  lines: (
    await db.staffRecord.findMany({ where: { subjectId: id, action: { not: "account.open" } }, orderBy: { at: "asc" } })
  ).map(({ action, actorId, job, room, why, detail, doneAlone }) => ({
    action,
    actorId,
    job,
    room,
    why,
    detail,
    doneAlone,
  })),
});
const doors = async (userId: string) => [
  await db.session.count({ where: { userId } }),
  await db.computerKey.count({ where: { userId } }),
  await db.computerSignIn.count({ where: { userId } }),
];
/** Someone signed in, with a linked computer and one that waits to collect its key. */
async function signedIn() {
  const member = await person(),
    { id } = member,
    later = new Date(Date.now() + DAY);
  await db.session.create({ data: { userId: id, token: id, expiresAt: later } });
  await db.computerKey.create({ data: { userId: id, name: "Desk", keyHash: id } });
  const waiting = await db.computerSignIn.create({
    data: { code: id.slice(-8), name: "Mac", deviceSecretHash: id, userId: id, answer: "yes", expiresAt: later },
  });
  return { ...member, waiting: waiting.id };
}

it("closes an account once a second person says yes, and nothing before that", async () => {
  const { id, phoneNumber } = await signedIn();
  const { status, raw, said } = await send("theo", null, wanted(id));
  expect([status, said.standing.hold, said.standing.bans]).toEqual([200, null, null]);
  expect(said.standing.ask).toMatchObject({
    kind: "ban",
    about: { id, name: "Dana" },
    by: "theo",
    mine: true,
    seat: "own",
    reason: "fraud",
    why: "Three stolen cards.",
  });
  expect([await doors(id), await isBanned(phoneNumber), (await kept(id)).holds]).toEqual([[1, 1, 1], false, []]);

  const answer = await send("sam", said.standing.ask!.id, yes);
  expect([answer.status, answer.said.standing.ask, answer.said.standing.bans]).toEqual([200, null, null]);
  expect(answer.said.standing.hold).toMatchObject({ reason: "fraud", until: null, state: "now" });
  const { asks, holds, told, lines } = await kept(id);
  expect(asks).toMatchObject([
    { kind: "ban", askedById: staffer("theo"), answer: "yes", answeredById: staffer("sam"), doneAlone: false },
  ]);
  expect(holds).toMatchObject([{ kind: "for_good", reason: "fraud", until: null, madeById: staffer("theo") }]);
  expect(told).toEqual([{ kind: "hold", reason: "fraud" }]);
  expect(lines).toEqual([
    {
      action: "ask.make",
      actorId: staffer("theo"),
      job: "checker",
      room: "safety",
      why: "Three stolen cards.",
      detail: { reason: "fraud" },
      doneAlone: false,
    },
    {
      action: "account.ban",
      actorId: staffer("sam"),
      job: "lead",
      room: "safety",
      why: null,
      detail: { reason: "fraud" },
      doneAlone: false,
    },
  ]);
  expect([await doors(id), await isBanned(phoneNumber)]).toEqual([[0, 0, 0], true]);
  for (const seen of [raw, answer.raw, JSON.stringify([asks, lines, await db.bannedPhone.findMany()])])
    expect(seen).not.toContain(phoneNumber.slice(2));
  // It can't be asked again, and nobody can answer it twice.
  expect((await send("theo", null, wanted(id))).said.says).toBe("This account is gone for good.");
  expect((await send("ava", said.standing.ask!.id, no)).said.says).toBe("Someone already answered this.");
});

it("takes harm to a child as a reason from a Checker with no case, waits for a second yes, and never tells the person", async () => {
  // It can be in words, with no picture to lock.
  const { id } = await person(),
    over = { reason: "child_safety", why: "Asked a child to meet." };
  // Naming a case is the Owner's alone.
  for (const who of ["theo", "sam"] as const)
    expect(await send(who, null, wanted(id, { ...over, case: "somecase0000000000000000" }))).toMatchObject({
      status: 404,
      raw: "",
    });
  expect((await kept(id)).asks).toEqual([]);
  const ask = await asked("theo", id, over);
  expect(await send("theo", ask, yes)).toMatchObject({ status: 404, raw: "" });
  expect(await kept(id)).toMatchObject({ asks: [{ askedById: staffer("theo"), answer: null }], holds: [], told: [] });
  expect((await send("sam", ask, yes)).status).toBe(200);
  expect(await kept(id)).toMatchObject({
    holds: [{ kind: "for_good", reason: "child_safety" }],
    told: [{ kind: "hold", reason: "other" }],
  });
});

it("lets neither the person who asked nor the one who suspended them first say yes", async () => {
  const { id } = await person();
  await db.accountHold.create({
    data: {
      userId: id,
      kind: "days",
      reason: "scam",
      fromAt: new Date(),
      until: new Date(Date.now() + DAY),
      madeById: staffer("sam"),
    },
  });
  const ask = await asked("theo", id),
    before = await kept(id);
  for (const who of ["theo", "sam", "noor", "kai"] as const)
    for (const body of [yes, no]) expect(await send(who, ask, body)).toMatchObject({ status: 404, raw: "" });
  expect(await kept(id)).toEqual(before);
  const seats = await Promise.all(
    (["theo", "sam", "ava"] as const).map(async who => (await open(who, id)).standing.ask?.seat),
  );
  expect(seats).toEqual(["own", "first", "second"]);
  expect((await send("ava", ask, yes)).status).toBe(200);
});

it("keeps everyone whose suspension runs from saying yes, not only the one that ends last", async () => {
  const { id } = await person(),
    until = (days: number) => new Date(Date.now() + days * DAY);
  here.kai = await atWork(db, staffer("kai"), "lead");
  const row = { userId: id, kind: "days" as const, reason: "scam" as const, fromAt: new Date() };
  await db.accountHold.createMany({
    data: [
      { ...row, until: until(30), madeById: staffer("sam") },
      { ...row, until: until(1), madeById: staffer("kai") },
      { ...row, until: until(7), madeById: staffer("ava"), liftedAt: new Date(), liftedById: staffer("sam") },
    ],
  });
  const ask = await asked("theo", id),
    before = await kept(id);
  expect(
    await Promise.all((["sam", "kai", "ava"] as const).map(async who => (await open(who, id)).standing.ask?.seat)),
  ).toEqual(["first", "first", "second"]);
  for (const who of ["sam", "kai"] as const)
    for (const body of [yes, no]) expect(await send(who, ask, body)).toMatchObject({ status: 404, raw: "" });
  expect(await kept(id)).toEqual(before);
  expect((await send("ava", ask, yes)).status).toBe(200);
  // An ask from before they were all kept names one.
  const old = await person();
  const { id: named } = await db.staffAsk.create({
    data: {
      kind: "ban",
      subjectKind: "account",
      subjectId: old.id,
      why: "Three stolen cards.",
      payload: { reason: "fraud", first: staffer("sam") },
      askedById: staffer("theo"),
      askedAt: new Date(),
    },
  });
  expect([(await send("sam", named, yes)).status, (await send("ava", named, yes)).status]).toEqual([404, 200]);
});

it("lets nobody say yes to their own ask while someone else could, whatever their job", async () => {
  const { id } = await person(),
    ask = await asked("sam", id);
  expect((await send("sam", ask, yes)).status).toBe(404);
  // A checker may ask, and may not answer.
  expect((await open("theo", id)).standing.ask?.seat).toBe("job");
  expect((await send("theo", ask, yes)).status).toBe(404);
  expect((await kept(id)).holds).toEqual([]);
});

it("is done alone by someone nobody else could answer, and the record says so", async () => {
  await only("ava", "theo");
  const mine = await person(),
    theirs = await person();
  expect([(await open("ava", mine.id)).standing.bans, (await open("theo", mine.id)).standing.bans]).toEqual([
    "alone",
    "ask",
  ]);
  const { said } = await send("ava", null, wanted(mine.id));
  expect(said.standing.ask).toMatchObject({ mine: true, seat: "alone" });
  expect((await send("ava", said.standing.ask!.id, yes)).status).toBe(200);
  // The one Owner suspended them, a Checker asks, and no third person can answer.
  await db.accountHold.create({
    data: {
      userId: theirs.id,
      kind: "days",
      reason: "scam",
      fromAt: new Date(),
      until: new Date(Date.now() + DAY),
      madeById: staffer("ava"),
    },
  });
  const ask = await asked("theo", theirs.id);
  expect((await open("ava", theirs.id)).standing.ask?.seat).toBe("alone");
  expect((await send("ava", ask, yes)).status).toBe(200);
  for (const { id } of [mine, theirs]) {
    const { asks, lines } = await kept(id);
    expect([asks[0]!.doneAlone, ...lines.map(({ action, doneAlone }) => [action, doneAlone])]).toEqual([
      true,
      ["ask.make", false],
      ["account.ban", true],
    ]);
  }
});

it("asks a second person again as soon as there is one", async () => {
  await only("ava");
  const { id } = await person(),
    ask = await asked("ava", id);
  here.sam = await atWork(db, staffer("sam"), "lead");
  expect((await send("ava", ask, yes)).status).toBe(404);
  expect((await send("sam", ask, yes)).status).toBe(200);
  expect((await kept(id)).lines.at(-1)).toMatchObject({ actorId: staffer("sam"), doneAlone: false });
});

it("changes nothing on a no, or when the one who asked takes it back, and can be asked again", async () => {
  const { id } = await signedIn(),
    first = await asked("theo", id);
  const refused = await send("sam", first, no);
  expect([refused.status, refused.said.standing.ask, refused.said.standing.hold]).toEqual([200, null, null]);
  const second = await asked("theo", id);
  // Only the one who asked takes it back.
  for (const who of ["sam", "ava", "kai"] as const) expect((await send(who, second, back)).status).toBe(404);
  expect((await send("theo", second, back)).status).toBe(200);
  expect((await send("sam", second, yes)).status).toBe(409);
  const { asks, holds, told, lines } = await kept(id);
  expect(asks.map(({ answer, answeredById }) => [answer, answeredById])).toEqual([
    ["no", staffer("sam")],
    ["taken_back", staffer("theo")],
  ]);
  expect(lines.map(({ action, actorId, why }) => [action, actorId, why])).toEqual([
    ["ask.make", staffer("theo"), "Three stolen cards."],
    ["ask.refuse", staffer("sam"), "A strike is enough."],
    ["ask.make", staffer("theo"), "Three stolen cards."],
    ["ask.take_back", staffer("theo"), null],
  ]);
  expect([holds, told, await doors(id)]).toEqual([[], [], [1, 1, 1]]);
});

it("keeps one ask and one answer when two people press at once", async () => {
  const { id } = await person();
  const both = await Promise.all([
    send("theo", null, wanted(id)),
    send("sam", null, wanted(id, { reason: "threats" })),
  ]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  const late = both.find(({ status }) => status === 409)!;
  expect([late.said.says, late.said.standing.ask?.id]).toEqual([
    "Someone already asked for this. It waits for a second yes.",
    both.find(({ status }) => status === 200)!.said.standing.ask!.id,
  ]);
  for (let round = 0; round < 5; round++) {
    const member = await person(),
      ask = await asked("theo", member.id);
    const answers = await Promise.all([send("ava", ask, yes), send("sam", ask, no)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    const { asks, holds, lines } = await kept(member.id);
    expect([holds.length, lines.length]).toEqual([asks[0]!.answer === "yes" ? 1 : 0, 2]);
  }
}, 30_000);

it("never closes the account of someone on staff, though they joined after it was asked", async () => {
  const { id } = await person(),
    ask = await asked("theo", id);
  await db.staffMember.create({ data: { userId: id, job: "help", addedAt: new Date(), addedById: staffer("ava") } });
  for (const answer of [await send("sam", ask, yes), await send("sam", null, wanted(staffer("kai")))])
    expect([answer.status, answer.said.says]).toEqual([409, "Take them off staff first"]);
  const { asks, holds } = await kept(id);
  expect([asks[0]!.answer, holds]).toEqual([null, []]);
  // Nobody asks about themselves, or answers an ask about themselves, alone or not.
  await only("ava");
  expect((await send("ava", null, wanted(staffer("ava")))).status).toBe(404);
  const own = await db.staffAsk.create({
    data: {
      kind: "ban",
      subjectKind: "account",
      subjectId: staffer("ava"),
      why: "Because.",
      askedById: staffer("theo"),
      askedAt: new Date(),
    },
  });
  expect((await send("ava", own.id, yes)).status).toBe(404);
  expect((await room("ava")).asks.map(({ id }) => id)).not.toContain(own.id);
  await db.staffAsk.deleteMany({ where: { subjectId: { in: [id, staffer("ava")] } } });
});

it("leaves no key when a computer collects one as the account closes, and takes turns with a deletion", async () => {
  for (let round = 0; round < 6; round++) {
    const { id, waiting } = await signedIn(),
      ask = await asked("theo", id);
    const [answer] = await Promise.all([
      send("sam", ask, yes),
      exchangeComputerKey(db, waiting, id, "Mac", "key" + id, systemClock, 20),
      requestDeletion({ prisma: db, clock: systemClock }, id),
    ]);
    expect([answer.status, await doors(id)]).toEqual([200, [0, 0, 0]]);
  }
}, 30_000);

it("bans the number that is on the account, though it changes at the same moment", async () => {
  for (let round = 0; round < 6; round++) {
    const { id, phoneNumber } = await signedIn(),
      ask = await asked("theo", id);
    await db.account.create({ data: { userId: id, providerId: "credential", accountId: id, password: "hash" } });
    const { id: sessionId } = await db.session.findFirstOrThrow({ where: { userId: id } });
    await Promise.all([
      send("sam", ask, yes),
      repository(db, systemClock).replaceName(
        { userId: id, sessionId } as never,
        { phoneNumber, email: null },
        "hash",
        numberOf(++made),
      ),
    ]);
    expect(await isBanned((await db.user.findUniqueOrThrow({ where: { id } })).phoneNumber!)).toBe(true);
  }
}, 30_000);

it("closes an account that is being deleted, and the ban outlives it", async () => {
  const { id, phoneNumber } = await person(),
    clock = new TestClock(new Date().toISOString());
  const deps = { prisma: db, clock, files: new MemoryFileStore(), secret, money: leavers(false, clock, db) };
  await db.deletionRequest.deleteMany();
  await requestDeletion(deps, id);
  expect((await open("theo", id)).standing.bans).toBe("ask");
  expect((await send("sam", await asked("theo", id), yes)).status).toBe(200);
  const gone = await person(),
    waits = await asked("theo", gone.id);
  await requestDeletion(deps, gone.id);
  clock.advance({ days: 15 });
  expect(await purgeDueAccounts(deps)).toBe(2);
  expect([await isBanned(phoneNumber), await isBanned(gone.phoneNumber)]).toEqual([true, false]);
  // The second one was deleted while its ask waited, so there is nothing left to close.
  const late = await send("sam", waits, yes);
  expect(late.status).toBe(409);
  expect(late.said.says).toBe("That account was deleted, so there's nothing to close.");
  await db.staffAsk.delete({ where: { id: waits } });
});

/** Waits until this many in this database wait for a lock, which they soon do or never will. */
async function waits(many: number) {
  for (const end = Date.now() + 3000; ;) {
    const [row] = await db.$queryRaw<
      { n: number }[]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (row!.n >= many) return;
    if (Date.now() > end) throw new Error(`${String(row!.n)} wait, not ${String(many)}`);
    await Bun.sleep(10);
  }
}
/** Someone signed in whose 14 days are over, and the job that finishes it. */
async function due() {
  const member = await signedIn(),
    clock = new TestClock(new Date().toISOString()),
    deps = { prisma: db, clock, files: new MemoryFileStore(), secret, money: leavers(false, clock, db) };
  await db.deletionRequest.deleteMany();
  await requestDeletion(deps, member.id);
  // The wait signs them out. Someone who signs in at the last moment is signed in again.
  await db.session.create({
    data: { userId: member.id, token: member.id + "-again", expiresAt: new Date(Date.now() + DAY) },
  });
  await db.account.create({
    data: { userId: member.id, providerId: "credential", accountId: member.id, password: "hash" },
  });
  clock.advance({ days: 15 });
  return { ...member, purge: () => purgeDueAccounts(deps) };
}

it("takes turns with the job that finishes a deletion, whichever of them has the account first", async () => {
  // The ban has it, and has yet to end the sessions.
  const one = await due();
  let purge!: Promise<number>;
  await db.$transaction(
    async tx => {
      await lockComputers(tx, one.id);
      expect(await closable(tx, one.id, new Date())).toEqual({ refusal: null, heldBy: [] });
      purge = one.purge();
      purge.catch(() => undefined);
      await waits(1);
      expect(
        await closeForGood(tx, one.id, {
          reason: "fraud",
          calledById: staffer("theo"),
          at: new Date(),
          phoneKey: root.bans.phoneKey,
        }),
      ).toBeNull();
    },
    { timeout: 20_000 },
  );
  expect([await purge, await isBanned(one.phoneNumber), await doors(one.id)]).toEqual([1, true, [0, 0, 0]]);

  // The job has it, has ended the sessions, and waits for a row it takes after them.
  const two = await due(),
    ask = await asked("theo", two.id);
  let answer!: ReturnType<typeof send>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "Account" WHERE "userId" = ${two.id} FOR UPDATE`;
      purge = two.purge();
      purge.catch(() => undefined);
      await waits(1);
      answer = send("sam", ask, yes);
      answer.catch(() => undefined);
      await waits(2);
    },
    { timeout: 20_000 },
  );
  expect(await purge).toBe(1);
  // Nothing is left to close, and nothing was half done.
  expect(await answer).toMatchObject({
    status: 409,
    said: { says: "That account was deleted, so there's nothing to close." },
  });
  expect([await isBanned(two.phoneNumber), (await kept(two.id)).holds, await doors(two.id)]).toEqual([
    false,
    [],
    [0, 0, 0],
  ]);
  await db.staffAsk.delete({ where: { id: ask } });
}, 60_000);

it("tells a banned number what it tells one that has an account, and sends it no code", async () => {
  const service = accountsOf(root, db),
    phone = numberOf(++made),
    address = "192.0.2.1",
    browser = newBrowserValue();
  await db.bannedPhone.create({ data: { phoneHash: hashOf(phone), at: new Date() } });
  const taken = await person(),
    input = {
      country: "US",
      region: null,
      birthDate: { year: 2000, month: 3, day: 4 },
      password: "abcdefgh",
      browser,
      address,
    };
  for (const number of [phone, taken.phoneNumber]) {
    expect(await service.beginSignUp({ ...input, phone: number })).toBe("taken");
    await Promise.all(tasks);
    expect(texter.sent.filter(({ to }) => to === number)).toEqual([
      { to: number, line: "account", body: messages.already.body(origin) },
    ]);
    expect(texter.codes.filter(({ to }) => to === number)).toEqual([]);
    expect(await service.checkSignUp(number, browser, "123456", address)).toBe("old");
  }
  expect(await db.user.count({ where: { phoneNumber: phone } })).toBe(0);
  // Both places are always looked in, so how long the answer takes says nothing either.
  for (const [accounts, bans] of [
    [1, 0],
    [0, 1],
    [0, 0],
  ] as const) {
    const looked: string[] = [],
      count = (where: string, n: number) => ({
        count: async () => {
          looked.push(where);
          return n;
        },
      });
    expect(
      await isTaken(
        { user: count("accounts", accounts), bannedPhone: count("bans", bans) } as never,
        phone,
        root.bans.phoneKey,
      ),
    ).toBe(accounts + bans > 0);
    expect(looked.sort()).toEqual(["accounts", "bans"]);
  }

  // Changing to it from another account says the same as a number someone has.
  const { id, phoneNumber } = await person(),
    password = "eight123";
  await db.account.create({
    data: {
      userId: id,
      providerId: "credential",
      accountId: id,
      password: await (await service.auth().$context).password.hash(password),
    },
  });
  await db.session.create({ data: { id, userId: id, token: id, expiresAt: new Date(Date.now() + DAY) } });
  const viewer = {
    userId: id,
    sessionId: id,
    name: "Dana",
    handle: null,
    ageBand: "adult",
    ageVerified: false,
    isMember: false,
    isStaff: false,
  } as const;
  const run = (step: string, fields: Record<string, string>) =>
    service.credentials(viewer, address, step, key => fields[key] ?? "");
  const check = await run("current", { password });
  if (!("proof" in check)) throw new Error("No password proof");
  for (const number of [phone, taken.phoneNumber])
    expect((await run("phone", { proof: check.proof, country: "US", phone: number })).outcome).toBe("usedph");
  expect((await db.user.findUniqueOrThrow({ where: { id } })).phoneNumber).toBe(phoneNumber);
});

it("lists who waits, who is suspended or gone and who was, for those who decide about it", async () => {
  await db.staffAsk.deleteMany();
  const waits = await person({ name: "Wren" }),
    out = await person({ name: "Olive" }),
    gone = await person({ name: "Gale" }),
    was = await person({ name: "Pip" });
  const day = {
    kind: "days",
    reason: "scam",
    fromAt: new Date(),
    until: new Date(Date.now() + DAY),
    madeById: staffer("theo"),
  } as const;
  await db.accountHold.create({ data: { ...day, userId: out.id } });
  await db.accountHold.create({ data: { ...day, userId: was.id, liftedAt: new Date(), liftedById: staffer("sam") } });
  await send("sam", await asked("theo", gone.id), yes);
  // They were closed for good before and it was undone, so there is an older yes, and one in between that said no.
  const old = {
    kind: "ban",
    subjectKind: "account",
    subjectId: gone.id,
    payload: {},
    askedById: staffer("theo"),
    askedAt: new Date(0),
    answeredById: staffer("ava"),
  };
  await db.staffAsk.createMany({
    data: [
      { ...old, why: "Older.", answer: "yes", answeredAt: new Date(1) },
      { ...old, why: "Between.", answer: "no", answeredAt: new Date(2) },
    ],
  });
  const ask = await asked("theo", waits.id);
  const view = await room("ava"),
    named = (rows: SafetyView["held"], name: string) => rows.find(one => one.name === name);
  expect([view.you, view.asks.map(({ id, seat }) => [id, seat])]).toEqual(["ava", [[ask, "second"]]]);
  expect(named(view.held, "Olive")).toMatchObject({
    account: out.id,
    reason: "scam",
    until: day.until.toISOString(),
    by: "theo",
    yes: null,
  });
  expect(named(view.held, "Gale")).toMatchObject({
    account: gone.id,
    reason: "fraud",
    until: null,
    by: "theo",
    yes: { why: "Three stolen cards.", by: "sam", alone: false },
  });
  expect([named(view.held, "Pip"), named(view.ended, "Pip")?.lifted?.by]).toEqual([undefined, "sam"]);
  expect((await room("theo")).asks.map(({ seat }) => seat)).toEqual(["own"]);
  // Help and Money can open the account, and see neither the ask nor the way to make one.
  for (const who of ["kai", "noor"] as const) {
    expect((await open(who, waits.id)).standing).toMatchObject({ ask: null, bans: null });
    await expect(room(who)).rejects.toMatchObject({ status: 404 });
  }
});

it("takes only what the cards send, from Ruken's own pages, 60 times an hour", async () => {
  const { id } = await person();
  for (const over of [
    { kind: "refund" },
    { kind: "toString" },
    { reason: "nope" },
    { why: " " },
    { why: 1 },
    { why: "a\0b" },
    { why: "x".repeat(501) },
    { more: 1 },
    { account: "not an id" },
    { account: 1 },
  ])
    expect((await send("theo", null, wanted(id, over))).status, JSON.stringify(over)).toBe(400);
  expect((await send("theo", null, wanted(id), "https://elsewhere.test")).status).toBe(403);
  expect((await send("theo", null, wanted("z".repeat(24)))).status).toBe(404);
  expect((await kept(id)).asks).toEqual([]);
  const ask = await asked("theo", id, { reason: "child_safety", why: "Reported. Rang from (312) 555-0142." }),
    before = await kept(id);
  expect([before.asks[0]!.why, before.lines[0]!.why, before.lines[0]!.detail]).toEqual([
    "Reported. Rang from •••.",
    "Reported. Rang from •••.",
    { reason: "child_safety" },
  ]);
  for (const body of [
    {},
    { do: "approve" },
    { do: "yes", why: "Because." },
    { do: "no" },
    { do: "no", why: " " },
    { do: "no", why: "x".repeat(501) },
    { do: "take-back", more: 1 },
  ])
    expect((await send("sam", ask, body)).status, JSON.stringify(body)).toBe(400);
  expect((await send("sam", ask, yes, "https://elsewhere.test")).status).toBe(403);
  expect((await send("sam", "z".repeat(24), yes)).status).toBe(404);
  await db.rateLimit.create({
    data: { id: "limit", key: "api:staff:standing:" + staffer("sam"), count: 60, lastRequest: BigInt(Date.now()) },
  });
  expect((await send("sam", ask, yes)).status).toBe(429);
  expect(await kept(id)).toEqual(before);
  await db.rateLimit.deleteMany();
  expect((await send("sam", ask, yes)).status).toBe(200);
  expect((await kept(id)).holds).toMatchObject([{ kind: "for_good", reason: "child_safety" }]);
});
