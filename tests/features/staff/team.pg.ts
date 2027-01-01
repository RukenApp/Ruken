import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import { beginDeletion, claimPreview, repository as accountRows } from "../../../src/features/accounts/repository.ts";
import { may, rolesOf, type StaffJob, type Tick } from "../../../src/features/staff/jobs.ts";
import { addPerson, aloneWith, stillOnStaff, teamMember } from "../../../src/features/staff/repository.ts";
import type { PersonView, TeamView } from "../../../src/features/staff/rooms/people.browser.ts";
import { systemClock } from "../../../src/lib/clock.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { openDoor, origin, type Door } from "./door.ts";

// The team: who is on staff, what they may do, and who may change it (staff spec, sections 2.4, 7.6 and 7.8).
setDefaultTimeout(60_000);
let database: TestDatabase, door: Door, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
});
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  door = await openDoor(database);
  await door.person("owner", { job: "owner", app: true });
  await door.person("lead", { job: "lead", app: true });
  for (const [userId, job] of [
    ["owner", "owner"],
    ["lead", "lead"],
  ] as const) {
    await db.staffAssignment.createMany({ data: rolesOf(job).map(role => ({ userId, role })) });
    await atWork(db, userId, job);
  }
});

type By = { id: string; job: StaffJob; ticks?: Tick[] };
const owner: By = { id: "owner", job: "owner" },
  lead: By = { id: "lead", job: "lead" };
const eventOf = (
  { id, job, ticks = [] }: By,
  method: string,
  params: object,
  body?: object,
  key: string = crypto.randomUUID(),
) => {
  const url = new URL(origin),
    request = new Request(
      url,
      body && {
        method,
        body: JSON.stringify(body),
        headers: { origin, "content-type": "application/json", "Idempotency-Key": key },
      },
    );
  return {
    request,
    url,
    params,
    locals: {
      root: door.root,
      viewer: { userId: id, ageBand: "adult" },
      staff: { userId: id, sessionId: id + "-staff", job, ticks, firstWeek: false, solo: true },
    },
  } as never;
};
/** The numbers their app shows now, which count again, so a test needn't wait 30 seconds between two presses. */
const numbers = async (by: By) => {
  await db.staffCodeApp.updateMany({ where: { userId: by.id }, data: { lastStep: null } });
  return door.code();
};
/** What takes something away needs no numbers. */
const takes = ({ do: act, on }: { do?: string; on?: unknown }) =>
  act === "pause" || act === "end" || (act === "tick" && on === false);
const add = async (by: By, account: string, job: string, key?: string) => {
  const code = await numbers(by);
  const { POST } = await import("../../../src/routes/api/staff/people/+server.ts");
  return door.inside(async () => POST(eventOf(by, "POST", {}, { account, job, code }, key)));
};
const versionOf = (id: string) => door.inside(async () => (await teamMember(id))?.version ?? "none");
const change = async (by: By, id: string, order: object, key?: string) => {
  const { PUT } = await import("../../../src/routes/api/staff/people/[id=id]/+server.ts");
  const body = { version: await versionOf(id), ...(!takes(order) && { code: await numbers(by) }), ...order };
  return door.inside(async () => PUT(eventOf(by, "PUT", { id }, body, key)));
};
const page = async (by: By, id: string) => {
  const { load } = await import("../../../src/routes/staff/people/[id=id]/+page.server.ts");
  return door.inside(async () => ((await load(eventOf(by, "GET", { id }))) as { view: PersonView }).view);
};
const list = async (by: By) => {
  const { load } = await import("../../../src/routes/staff/people/+page.server.ts");
  return door.inside(async () => ((await load(eventOf(by, "GET", {}))) as { view: TeamView }).view);
};
const rolesNow = async (userId: string) =>
  (await db.staffAssignment.findMany({ where: { userId } })).map(({ role }) => role as string).sort();
const sorted = (roles: readonly string[]) => [...roles].sort();
const says = async (response: Response) => [response.status, ((await response.json()) as { says: string }).says];
const live = (userId: string) => db.staffSession.count({ where: { userId, endedAt: null } });
const linesOf = async (subjectId: string) =>
  (
    await db.staffRecord.findMany({ where: { subjectId, room: "people" }, orderBy: [{ at: "asc" }, { id: "asc" }] })
  ).map(({ action }) => action);

it("writes the job and its roles together, and leaves no role from before", async () => {
  await door.person("kai");
  expect((await add(lead, "kai", "help")).status).toBe(200);
  expect(
    await db.staffMember.findUnique({
      where: { userId: "kai" },
      select: { job: true, aloneAt: true, addedById: true },
    }),
  ).toEqual({ job: "help", aloneAt: null, addedById: "lead" });
  expect(await rolesNow("kai")).toEqual(["support"]);
  expect((await change(lead, "kai", { do: "tick", tick: "to_check", on: true })).status).toBe(200);
  expect(await rolesNow("kai")).toEqual(["curator", "support"]);
  expect((await change(lead, "kai", { do: "tick", tick: "money", on: true })).status).toBe(200);
  expect((await change(lead, "kai", { do: "tick", tick: "to_check", on: false })).status).toBe(200);
  expect(await rolesNow("kai")).toEqual(["finance", "support"]);
  expect((await change(lead, "kai", { do: "job", job: "checker" })).status).toBe(200);
  expect(await rolesNow("kai")).toEqual(["curator"]);
  expect(await db.staffTick.count({ where: { userId: "kai" } })).toBe(0);
  expect((await change(owner, "kai", { do: "job", job: "lead" })).status).toBe(200);
  expect(await rolesNow("kai")).toEqual(sorted(rolesOf("lead")));
  expect((await change(owner, "kai", { do: "end", reason: "left" })).status).toBe(200);
  expect(await rolesNow("kai")).toEqual([]);
  expect((await change(owner, "kai", { do: "put-back" })).status).toBe(200);
  expect(await rolesNow("kai")).toEqual(sorted(rolesOf("lead")));
  expect(await linesOf("kai")).toEqual([
    "staff.add",
    "staff.tick",
    "staff.tick",
    "staff.untick",
    "staff.job",
    "staff.job",
    "staff.end",
    "staff.put_back",
  ]);
});

it("changes nothing at all when a role can't be written", async () => {
  await door.person("kai", { job: "help" });
  await db.$executeRaw`CREATE FUNCTION no_role() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'no role today'; END $$`;
  await db.$executeRaw`CREATE TRIGGER no_role BEFORE INSERT ON "StaffAssignment" FOR EACH ROW EXECUTE FUNCTION no_role()`;
  try {
    await expect(change(owner, "kai", { do: "job", job: "money" })).rejects.toThrow("no role today");
  } finally {
    await db.$executeRaw`DROP FUNCTION no_role() CASCADE`;
  }
  expect((await db.staffMember.findUniqueOrThrow({ where: { userId: "kai" } })).job).toBe("help");
  expect(await linesOf("kai")).toEqual([]);
});

const CHANGES = [
  { do: "job", job: "help" },
  { do: "tick", tick: "money", on: true },
  { do: "tick", tick: "money", on: false },
  { do: "reset" },
  { do: "pause", why: "Away" },
  { do: "end", reason: "left" },
  { do: "let-back" },
  { do: "put-back" },
];
/** Everything the team's presses could write about someone. */
const everything = async () =>
  JSON.stringify([
    await db.staffMember.findMany({ orderBy: { userId: "asc" } }),
    await db.staffAssignment.findMany({ orderBy: { id: "asc" } }),
    await db.staffTick.findMany(),
    await db.staffCodeApp.findMany({ select: { userId: true }, orderBy: { userId: "asc" } }),
    await db.staffSession.findMany({ orderBy: { id: "asc" } }),
    await db.staffRecord.count(),
    await db.commandReceipt.count(),
  ]);

it("gives a 404 to anyone who touches the Owner or themselves, and to a Lead who touches a Lead", async () => {
  await door.person("lead2", { job: "lead", app: true });
  await door.person("kai", { job: "help", app: true });
  await door.person("member");
  for (const who of ["owner", "lead", "lead2"]) await door.signedIn({ userId: who, sessionId: who + "-session" });
  const before = await everything();
  for (const [by, about] of [
    [lead, "owner"],
    [owner, "owner"],
    [lead, "lead"],
    [lead, "lead2"],
  ] as const) {
    for (const order of CHANGES)
      expect((await change(by, about, order)).status, `${by.id} ${about} ${order.do}`).toBe(404);
    // They are told nothing more about it by an order that makes no sense, or by one about an older page.
    expect((await change(by, about, {})).status).toBe(404);
    expect((await change(by, about, { do: "reset", version: "old" })).status).toBe(404);
  }
  for (const [by, about, job] of [
    [lead, "member", "lead"],
    [lead, "member", "owner"],
    [owner, "member", "owner"],
    [owner, "owner", "help"],
    [lead, "lead", "help"],
  ] as const)
    expect((await add(by, about, job)).status, `${by.id} ${about} ${job}`).toBe(404);
  for (const [by, job] of [
    [lead, "lead"],
    [lead, "owner"],
    [owner, "owner"],
  ] as const)
    expect((await change(by, "kai", { do: "job", job })).status).toBe(404);
  expect(await everything()).toBe(before);
  // The Owner can do all of it to a Lead.
  expect((await change(owner, "lead2", { do: "reset" })).status).toBe(200);
  expect(await live("lead2")).toBe(0);
});

it("shows a page that can't be changed, and says why", async () => {
  await door.person("lead2", { job: "lead" });
  await door.person("kai", { job: "help" });
  for (const [by, about, shut] of [
    [owner, "owner", "own"],
    [lead, "lead", "own"],
    [lead, "owner", "owner"],
    [lead, "lead2", "lead"],
    [owner, "lead2", null],
    [lead, "kai", null],
  ] as const)
    expect((await page(by, about)).shut, by.id + " " + about).toBe(shut);
  await expect(page(owner, "nobody")).rejects.toMatchObject({ status: 404 });
  await door.person("member");
  await expect(page(owner, "member")).rejects.toMatchObject({ status: 404 });
});

it("says what is ticked, by whom, and what the job has already", async () => {
  await door.person("kai", { job: "help" });
  await change(lead, "kai", { do: "tick", tick: "money", on: true });
  const { ticks } = await page(owner, "kai");
  expect(ticks.map(({ room, state, by }) => [room, state, by])).toEqual([
    ["to_check", "off", null],
    ["safety", "off", null],
    ["help", "inJob", null],
    ["money", "on", "Name of lead"],
    ["record", "off", null],
    ["set_up", "off", null],
  ]);
  expect((await change(owner, "kai", { do: "tick", tick: "help", on: true })).status).toBe(409);
  for (const tick of ["owner", "people", "constructor", "", 1])
    expect((await change(owner, "kai", { do: "tick", tick, on: true })).status).toBe(400);
});

const hold = (userId: string, kind: "days" | "for_good" = "days", until: Date | null = new Date(Date.now() + 864e5)) =>
  db.accountHold.create({
    data: { userId, kind: kind as never, reason: "scam" as never, fromAt: new Date(), until, madeById: "owner" },
  });
it("refuses someone suspended, gone or leaving at add, let back in and put back, and nobody else", async () => {
  await db.user.create({ data: { id: "ruken-custodian", name: "Ruken", email: "custodian@example.test" } });
  expect((await add(owner, "ruken-custodian", "help")).status).toBe(404);
  expect((await add(owner, "nobody", "help")).status).toBe(404);
  for (const id of ["new", "off", "paused"]) await door.person(id, id === "new" ? {} : { job: "help" });
  await db.staffMember.update({ where: { userId: "off" }, data: { endedAt: new Date() } });
  await db.staffMember.update({ where: { userId: "paused" }, data: { pausedAt: new Date() } });
  // One after another: the same numbers count for one press.
  const tries = async () => [
    await add(owner, "new", "help"),
    await change(owner, "off", { do: "put-back" }),
    await change(owner, "paused", { do: "let-back" }),
  ];
  const held = async () => await Promise.all((await tries()).map(says));
  for (const id of ["new", "off", "paused"]) await hold(id);
  expect((await held()).map(([status, said]) => [status, /suspended or gone/.test(String(said))])).toEqual([
    [409, true],
    [409, true],
    [409, true],
  ]);
  await db.accountHold.updateMany({ data: { kind: "for_good", until: null } });
  expect((await held()).map(([status]) => status)).toEqual([409, 409, 409]);
  await db.accountHold.updateMany({ data: { liftedAt: new Date() } });
  await db.user.updateMany({ where: { id: { in: ["new", "off", "paused"] } }, data: { status: "pending_deletion" } });
  expect((await held()).map(([status, said]) => [status, /asked to delete/.test(String(said))])).toEqual([
    [409, true],
    [409, true],
    [409, true],
  ]);
  expect(await db.staffRecord.count({ where: { room: "people" } })).toBe(0);
  await db.user.updateMany({ data: { status: "active" } });
  // A suspension that ran out holds nobody.
  await hold("new", "days", new Date(Date.now() - 1000));
  expect((await tries()).map(({ status }) => status)).toEqual([200, 200, 200]);
});

it("adds nobody twice, and sends someone who left to Put them back", async () => {
  await door.person("kai");
  const key = crypto.randomUUID();
  expect((await add(owner, "kai", "help", key)).status).toBe(200);
  // The answer was lost, and the same press comes again.
  expect((await add(owner, "kai", "help", key)).status).toBe(200);
  expect(await says(await add(owner, "kai", "money"))).toEqual([409, "They're already on staff."]);
  await change(owner, "kai", { do: "end", reason: "changed" });
  expect((await says(await add(owner, "kai", "help")))[1]).toStartWith("They were on staff before.");
  expect(await linesOf("kai")).toEqual(["staff.add", "staff.end"]);
});

it("shows nothing of the team to someone taken off staff who sends a press again", async () => {
  await door.person("kai");
  const [added, changed] = [crypto.randomUUID(), crypto.randomUUID()],
    order = { do: "job", job: "money", version: "" };
  const lose = () => db.staffMember.update({ where: { userId: "lead" }, data: { endedAt: new Date() } });
  expect((await add(lead, "kai", "help", added)).status).toBe(200);
  order.version = await versionOf("kai");
  expect((await change(lead, "kai", order, changed)).status).toBe(200);
  await lose();
  for (const again of [await add(lead, "kai", "help", added), await change(lead, "kai", order, changed)])
    expect([again.status, await again.text()]).toEqual([404, ""]);
  // A key that made another press shows nothing either.
  expect(await (await change(lead, "kai", { ...order, job: "checker" }, changed)).text()).toBe("");
  await atWork(db, "lead", "lead");
  expect([(await add(lead, "kai", "help", added)).status, (await change(lead, "kai", order, changed)).status]).toEqual([
    200, 200,
  ]);
});

it("lets the Owner take a Lead off staff while that Lead presses on someone else", async () => {
  await door.person("kai", { job: "help" });
  for (let n = 0; n < 4; n++) {
    await atWork(db, "kai", "help");
    await atWork(db, "lead", "lead");
    const answers = await Promise.all([
      change(owner, "lead", { do: "end", reason: "left" }),
      change(lead, "kai", { do: "tick", tick: n % 2 ? "money" : "record", on: true }),
    ]);
    expect(answers[0].status).toBe(200);
    expect([200, 404]).toContain(answers[1].status);
  }
});

it("refuses a change about a page that has moved on, and one that changes nothing", async () => {
  await door.person("kai", { job: "help", app: true });
  const version = await versionOf("kai");
  expect((await change(lead, "kai", { do: "tick", tick: "money", on: true })).status).toBe(200);
  const old = await change(owner, "kai", { do: "job", job: "checker", version });
  expect(old.status).toBe(409);
  // It comes with the person as they are now, so the next press is about that.
  expect(await old.json()).toMatchObject({
    says: "Someone changed this while you had it open. This is how it is now.",
    now: { version: await versionOf("kai"), job: "help" },
  });
  for (const order of [
    { do: "job", job: "help" },
    { do: "tick", tick: "money", on: true },
    { do: "let-back" },
    { do: "put-back" },
  ])
    expect((await change(owner, "kai", order)).status, order.do).toBe(409);
  await change(owner, "kai", { do: "end", reason: "left" });
  for (const order of CHANGES.filter(({ do: act }) => act !== "put-back"))
    expect((await change(owner, "kai", order)).status, order.do).toBe(409);
});

it("shows on the list who lost their phone, until it is reset", async () => {
  await door.person("kai", { job: "help", app: true });
  const asked = async () => (await list(lead)).people.filter(one => one.asked).map(({ id }) => id);
  expect(await asked()).toEqual([]);
  await db.staffCodeApp.update({ where: { userId: "kai" }, data: { lostAskedAt: new Date() } });
  expect(await asked()).toEqual(["kai"]);
  await change(lead, "kai", { do: "reset" });
  expect(await asked()).toEqual([]);
});

it("says on the list whose calls wait to be looked over, to who may look them over", async () => {
  await door.person("kai", { job: "checker", app: true });
  const call = (action: string) =>
    db.staffRecord.create({
      data: { at: new Date(), actor: "person", actorId: "kai", job: "checker", action, room: "held" },
    });
  await call("held.show");
  const { id } = await call("held.keep_out");
  expect([(await list(owner)).calls, (await list(lead)).calls]).toEqual([{ kai: 2 }, { kai: 2 }]);
  await db.staffLookOver.create({ data: { recordId: id, byId: "lead", agreed: true, at: new Date() } });
  expect((await list(lead)).calls).toEqual({ kai: 1 });
  // They work alone now, so nobody has to look.
  await db.staffMember.update({ where: { userId: "kai" }, data: { aloneAt: new Date() } });
  expect((await list(lead)).calls).toEqual({});
});

it("refuses an order that says too little, too much or nonsense", async () => {
  await door.person("kai", { job: "help" });
  for (const order of [
    {},
    { do: "constructor" },
    { do: "job" },
    { do: "job", job: "boss" },
    { do: "tick", tick: "money" },
    { do: "tick", tick: "money", on: 1 },
    { do: "pause" },
    { do: "pause", why: "  " },
    { do: "pause", why: "a\0b" },
    { do: "pause", why: "a".repeat(301) },
    { do: "end" },
    { do: "end", reason: "other" },
    { do: "end", reason: "bored" },
    { do: "end", reason: "left", why: "More" },
    { do: "reset", job: "lead" },
    { do: "reset", version: 1 },
  ])
    expect((await change(owner, "kai", order)).status, JSON.stringify(order).slice(0, 60)).toBe(400);
  for (const [account, job] of [
    ["kai", "boss"],
    ["", "help"],
    ["a b", "help"],
    ["a".repeat(65), "help"],
  ] as const)
    expect((await add(owner, account, job)).status).toBe(400);
});

it("ends their sign-ins on a reset, a pause and when they are taken off, and never says a personal detail", async () => {
  const kai = await door.person("kai", { job: "help", app: true });
  await door.signedIn(kai);
  expect(await live("kai")).toBe(1);
  expect((await change(owner, "kai", { do: "pause", why: "Ask kai@example.test or +1 312 555 0100" })).status).toBe(
    200,
  );
  expect(await live("kai")).toBe(0);
  expect((await door.signIn(kai, await door.code(1))).outcome).not.toBe("in");
  expect((await db.staffRecord.findFirstOrThrow({ where: { action: "staff.pause" } })).why).not.toMatch(
    /example\.test|0100/,
  );
  await change(owner, "kai", { do: "let-back" });
  // The wrong try above counted, and the numbers after it do too.
  await db.staffCodeApp.updateMany({ where: { userId: "kai" }, data: { lastStep: null } });
  await door.signedIn(kai);
  expect((await change(owner, "kai", { do: "reset" })).status).toBe(200);
  expect(await live("kai")).toBe(0);
  expect(await db.staffCodeApp.count({ where: { userId: "kai" } })).toBe(0);
  expect((await page(owner, "kai")).setUp).toBe(false);
  await change(owner, "kai", { do: "end", reason: "other", why: "Write to kai@example.test" });
  expect((await db.staffMember.findUniqueOrThrow({ where: { userId: "kai" } })).endedWhy).not.toContain("example.test");
  const view = await page(owner, "kai");
  expect(view.off).toEqual({ by: "Name of owner", why: expect.any(String) });
  for (const said of [JSON.stringify(view), JSON.stringify(await list(owner))])
    for (const hidden of [kai.phone, "kai@", "kai-session", "token"]) expect(said).not.toContain(hidden);
});

it("shows someone with a role from before the staff pages, and gives them their row with the first change", async () => {
  await door.person("old", { role: "curator" });
  expect((await list(owner)).people.find(({ id }) => id === "old")).toMatchObject({
    job: "checker",
    firstWeek: false,
    setUp: false,
    left: null,
  });
  expect((await add(owner, "old", "help")).status).toBe(409);
  expect((await change(lead, "old", { do: "job", job: "help" })).status).toBe(200);
  expect(await rolesNow("old")).toEqual(["support"]);
  expect((await db.staffMember.findUniqueOrThrow({ where: { userId: "old" } })).aloneAt).not.toBeNull();
  await door.person("older", { role: "owner" });
  expect((await change(owner, "older", { do: "end", reason: "left" })).status).toBe(404);
});

/** Resolves once a session is waiting for a lock. */
async function someoneWaits() {
  for (let i = 0; i < 200; i++) {
    const [{ n }] = await db.$queryRaw<
      [{ n: number }]
    >`SELECT count(*)::int AS n FROM pg_stat_activity WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (n) return;
    await Bun.sleep(10);
  }
  throw new Error("nobody waited");
}
it("lets one of a suspension and a place on staff win, whichever locks the account first", async () => {
  await door.person("first");
  let adding!: Promise<Response>;
  // The suspension has the account, and the press comes meanwhile.
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = 'first' FOR UPDATE`;
      adding = add(owner, "first", "help");
      await someoneWaits();
      await tx.accountHold.create({
        data: {
          userId: "first",
          kind: "for_good" as never,
          reason: "scam" as never,
          fromAt: new Date(),
          until: null,
          madeById: "owner",
        },
      });
    },
    { timeout: 20_000 },
  );
  expect((await adding).status).toBe(409);
  expect(await db.staffMember.count({ where: { userId: "first" } })).toBe(0);
  // The press has the account, and the suspension comes meanwhile and then sees them on staff.
  await door.person("second");
  let holding!: Promise<number>;
  await db.$transaction(
    async tx => {
      expect(
        await addPerson(tx, new Date(), { actorId: "owner", job: "owner", doneAlone: false }, "second", "help"),
      ).toBeNull();
      holding = db.$transaction(
        async other => {
          await other.$queryRaw`SELECT id FROM "User" WHERE id = 'second' FOR UPDATE`;
          return other.staffMember.count({ where: { userId: "second", endedAt: null } });
        },
        { timeout: 20_000 },
      );
      void holding.catch(() => {});
      await someoneWaits();
    },
    { timeout: 20_000 },
  );
  expect(await holding).toBe(1);
});

it("lets a sign-in and a reset, a pause or an end of it cross, and leaves nobody signed in", async () => {
  for (const [n, order] of [
    { do: "reset" },
    { do: "pause", why: "Away" },
    { do: "end", reason: "left" },
    { do: "reset" },
    { do: "pause", why: "Away" },
    { do: "end", reason: "left" },
  ].entries()) {
    const who = await door.person("cross" + n, { job: "help", app: true });
    const [pressed] = await Promise.all([change(owner, who.userId, order), door.signIn(who)]);
    expect(pressed.status, order.do).toBe(200);
    expect(await live(who.userId), order.do).toBe(0);
  }
});

it("lets the Owner and a Lead press on one another's people at once", async () => {
  for (let n = 0; n < 4; n++) {
    await door.person("both" + n, { job: "help" });
    const answers = await Promise.all([
      change(owner, "both" + n, { do: "job", job: "money" }),
      change(lead, "both" + n, { do: "tick", tick: "money", on: true }),
    ]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    expect(await linesOf("both" + n)).toHaveLength(1);
  }
});

it("takes all staff power from someone paused, and gives back what they had", async () => {
  const kai = await door.person("kai");
  await add(owner, "kai", "help");
  await change(owner, "kai", { do: "tick", tick: "money", on: true });
  const isStaff = async () =>
    ((await accountRows(db as never, systemClock).identity(kai.sessionId, "kai")) as { isStaff: boolean }).isStaff;
  expect([await isStaff(), await rolesNow("kai")]).toEqual([true, ["finance", "support"]]);
  await change(lead, "kai", { do: "pause", why: "Away" });
  expect([await isStaff(), await rolesNow("kai")]).toEqual([false, []]);
  // Their job and ticks can still change, and nothing opens until they are let back.
  expect((await page(lead, "kai")).ticks.find(({ room }) => room === "money")!.state).toBe("on");
  expect((await change(lead, "kai", { do: "tick", tick: "to_check", on: true })).status).toBe(200);
  expect([await isStaff(), await rolesNow("kai")]).toEqual([false, []]);
  await change(lead, "kai", { do: "let-back" });
  expect([await isStaff(), await rolesNow("kai")]).toEqual([true, ["curator", "finance", "support"]]);
  await change(lead, "kai", { do: "pause", why: "Away" });
  expect((await change(lead, "kai", { do: "job", job: "money" })).status).toBe(200);
  expect(await isStaff()).toBe(false);
  await change(lead, "kai", { do: "let-back" });
  expect([await isStaff(), await rolesNow("kai")]).toEqual([true, ["finance"]]);
});

it("keeps someone paused from deleting their account until they are off staff", async () => {
  await door.person("kai", { job: "help" });
  await change(lead, "kai", { do: "pause", why: "Away" });
  const ask = () => beginDeletion(db as never, "kai", null, Date.now(), new Date(Date.now() + 864e5));
  expect(await ask()).toBe("staff");
  expect((await db.user.findUniqueOrThrow({ where: { id: "kai" } })).status).toBe("active");
  await change(lead, "kai", { do: "end", reason: "left" });
  expect(await ask()).toEqual({ purgeAfter: expect.any(Date) });
});

it("keeps the preview account of someone paused until they are off staff", async () => {
  await door.person("kai", { job: "help" });
  await db.user.update({ where: { id: "kai" }, data: { email: "kai@preview.ruken.invalid", createdAt: new Date(0) } });
  await change(lead, "kai", { do: "pause", why: "Away" });
  const claim = () => claimPreview(db as never, "kai", new Date(), new Date(1));
  expect(await claim()).toBeNull();
  await change(lead, "kai", { do: "end", reason: "left" });
  expect(await claim()).not.toBeNull();
});

it("goes on with a press while something else waits for its presser's account", async () => {
  await door.person("kai", { job: "help" });
  const by = await atWork(db, "lead", "lead"),
    both = Promise.withResolvers<void>(),
    done = Promise.withResolvers<void>();
  // Each press writes a receipt first, and that holds the presser's account this way.
  const two = db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = 'lead' FOR KEY SHARE`;
      both.resolve();
      await done.promise;
    },
    { timeout: 20_000 },
  );
  let third!: Promise<unknown>;
  try {
    await db.$transaction(
      async one => {
        await one.$queryRaw`SELECT id FROM "User" WHERE id = 'lead' FOR KEY SHARE`;
        await both.promise;
        third = db.$transaction(tx => tx.$queryRaw`SELECT id FROM "User" WHERE id = 'lead' FOR UPDATE`, {
          timeout: 20_000,
        });
        void third.catch(() => {});
        await someoneWaits();
        expect(await stillOnStaff(one as never, by, "kai")).toBe(true);
      },
      { timeout: 5000 },
    );
  } finally {
    done.resolve();
  }
  await Promise.all([two, third]);
});

it("refuses a Lead whose press waited while the Owner made that person a Lead", async () => {
  await door.person("kai", { job: "help" });
  let pressed!: Promise<Response>;
  await db.$transaction(
    async tx => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = 'kai' FOR UPDATE`;
      // They wrote the version by hand, so it is the one the row will have.
      pressed = change(lead, "kai", { do: "tick", tick: "money", on: true, version: "lead.-.-.-.-" });
      await someoneWaits();
      await tx.staffMember.update({ where: { userId: "kai" }, data: { job: "lead" } });
    },
    { timeout: 20_000 },
  );
  expect(await versionOf("kai")).toBe("lead.-.-.-.-");
  expect((await pressed).status).toBe(404);
  expect(await linesOf("kai")).toEqual([]);
});

it("tells a Lead who was just given another job nothing about themselves", async () => {
  await db.staffMember.update({ where: { userId: "lead" }, data: { job: "help" } });
  for (const order of [{}, { do: "tick", tick: "money", on: true }])
    expect((await change(lead, "lead", order)).status).toBe(404);
});

it("counts a ticked person as someone else who could decide the Owner's own case", async () => {
  await change(owner, "lead", { do: "end", reason: "left" });
  await door.person("kai", { job: "help" });
  const alone = (power: Parameters<typeof may>[2], reporters: string[] = []) =>
    door.inside(() => aloneWith([power], { writer: "owner", reporters }));
  expect([await alone("to_check"), await alone("reports")]).toEqual([true, true]);
  await change(owner, "kai", { do: "tick", tick: "to_check", on: true });
  expect([await alone("to_check"), await alone("reports")]).toEqual([false, true]);
  // Not when they reported it themselves: then it is their own case too.
  expect(await alone("to_check", ["kai"])).toBe(true);
  await change(owner, "kai", { do: "pause", why: "Away" });
  expect(await alone("to_check")).toBe(true);
  await change(owner, "kai", { do: "let-back" });
  expect(await alone("to_check")).toBe(false);
  await change(owner, "kai", { do: "tick", tick: "to_check", on: false });
  expect(await alone("to_check")).toBe(true);
});

it("asks for new numbers before anyone gets more, and never before something is taken away", async () => {
  await door.person("kai", { app: true });
  const { POST } = await import("../../../src/routes/api/staff/people/+server.ts");
  const adding = (code?: unknown, key?: string) =>
    door.inside(async () => POST(eventOf(owner, "POST", {}, { account: "kai", job: "help", code }, key)));
  for (const none of [undefined, "", "12345", 123456]) expect((await adding(none)).status).toBe(400);
  const wrong = await adding(await door.wrongCode());
  expect([wrong.status, await wrong.json()]).toEqual([409, { code: "wrong" }]);
  expect(await db.staffMember.count({ where: { userId: "kai" } })).toBe(0);
  const once = crypto.randomUUID();
  expect((await adding(await door.code(), once)).status).toBe(200);
  // The same press sent again only gets its answer again.
  expect((await adding(await door.code(), once)).status).toBe(200);

  // The numbers that added them were used up, so they do nothing else.
  const version = await versionOf("kai"),
    used = await door.code();
  await db.staffCodeApp.updateMany({ where: { userId: "owner" }, data: { lastStep: BigInt(2) ** 40n } });
  for (const order of [
    { do: "job", job: "lead" },
    { do: "tick", tick: "money", on: true },
    { do: "alone" },
    { do: "reset" },
  ]) {
    expect((await change(owner, "kai", { ...order, version, code: undefined })).status).toBe(400);
    const { PUT } = await import("../../../src/routes/api/staff/people/[id=id]/+server.ts");
    await db.staffCodeApp.updateMany({ where: { userId: "owner" }, data: { lastStep: BigInt(2) ** 40n } });
    await db.rateLimit.deleteMany();
    const again = await door.inside(async () =>
      PUT(eventOf(owner, "PUT", { id: "kai" }, { ...order, version, code: used })),
    );
    expect([again.status, await again.json()]).toEqual([409, { code: "used" }]);
  }
  expect(await versionOf("kai")).toBe(version);
  // Taking away takes none.
  expect((await change(owner, "kai", { do: "pause", why: "Away" })).status).toBe(200);
  expect((await change(owner, "kai", { do: "end", reason: "left" })).status).toBe(200);
});

it("locks the presses and the door after five wrong tries, and a refused press uses no numbers up", async () => {
  await door.person("kai", { job: "help" });
  const { PUT } = await import("../../../src/routes/api/staff/people/[id=id]/+server.ts");
  const version = await versionOf("kai"),
    reset = async (code: string, about = version) =>
      door.inside(async () => PUT(eventOf(owner, "PUT", { id: "kai" }, { do: "alone", version: about, code })));
  expect((await reset(await door.code(), "old")).status).toBe(409);
  expect((await db.staffCodeApp.findUniqueOrThrow({ where: { userId: "owner" } })).lastStep).toBeNull();
  const said = [];
  for (let n = 0; n < 5; n++)
    said.push(((await (await reset(await door.wrongCode())).json()) as { code: string }).code);
  expect(said).toEqual(["wrong", "wrong", "wrong", "wrong", "locked"]);
  expect(await (await reset(await door.code())).json()).toEqual({ code: "locked" });
  expect((await db.staffMember.findUniqueOrThrow({ where: { userId: "kai" } })).aloneAt).toBeNull();
  expect((await db.staffRecord.findMany({ where: { room: "people" } })).length).toBe(0);
});
