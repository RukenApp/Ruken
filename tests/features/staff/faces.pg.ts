import { afterAll, beforeAll, beforeEach, expect, it, setDefaultTimeout } from "bun:test";
import type { StaffJob } from "../../../src/features/staff/jobs.ts";
import { shellOf, staffDoor, staffLoad } from "../../../src/features/staff/staff.ts";
import { facesOf } from "../../../src/features/accounts/accounts.ts";
import { facesInList } from "../../../src/features/staff/repository.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { openDoor, origin, type Door } from "./door.ts";

// Owner, 2027-01-02: the staff sign-in showed the plain square in place of their photo.
setDefaultTimeout(60_000);
let database: TestDatabase, door: Door;
beforeAll(async () => {
  database = await startTestDatabase();
});
afterAll(async () => {
  await database?.stop();
});
const key = (id: string) => "photos/" + id.padEnd(16, "0") + ".png",
  photo = (id: string) => "/media/" + key(id);
const withPage = (id: string, listed = true) =>
  door.db.user.update({
    where: { id },
    data: {
      adultOn: new Date("2000-01-01"),
      makerPage: { create: { handle: id + "page", name: id, photoKey: key(id), listed } },
    },
  });
let lead: Awaited<ReturnType<Door["person"]>>;
beforeEach(async () => {
  door = await openDoor(database);
  lead = await door.person("lead", { job: "lead", app: true });
  await door.person("kai", { job: "help", app: true });
  await withPage("lead");
});

/** What a staff page or address is asked with, by the Lead. */
const event = (path: string, body?: object, job: StaffJob = "lead") => {
  const url = new URL(path, origin);
  return {
    url,
    route: { id: path },
    params: {},
    request: new Request(url, {
      ...(body && { method: "POST", body: JSON.stringify(body) }),
      headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    }),
    locals: {
      root: door.root,
      viewer: { ...lead, ageBand: "adult" },
      staff: { userId: "lead", sessionId: "lead-staff", job, ticks: [], firstWeek: false, solo: true },
    },
  } as never;
};

it("shows someone's own photo at the door and beside their name on every staff page", async () => {
  const open = () => door.inside(() => staffDoor(door.root, door.clock).open(lead));
  expect(await open()).toMatchObject({ state: "code", name: "Name of lead", photo: photo("lead") });
  const shell = () => door.inside(() => staffLoad(event("/staff/desk"), "every_job", shellOf(["/staff/desk"])));
  expect(await shell()).toMatchObject({ photo: photo("lead") });
  // A page that is down takes its photo with it.
  await door.db.makerPage.update({ where: { userId: "lead" }, data: { listed: false } });
  expect([await open(), await shell()]).toMatchObject([{ photo: null }, { photo: null }]);
});

it("shows each person's photo in the team's list and on the record's lines", async () => {
  const { load: team } = await import("../../../src/routes/staff/people/+page.server.ts"),
    { load: record } = await import("../../../src/routes/staff/record/+page.server.ts");
  const list = await door.inside(async () => (await team(event("/staff/people"))) as { view: { people: object[] } });
  expect(list.view.people).toMatchObject([
    { id: "kai", photo: null },
    { id: "lead", photo: photo("lead") },
  ]);
  const at = new Date(door.clock.epochMs()),
    line = { action: "game.let_in", room: "games", subjectKind: "game", subjectId: "gone" };
  await door.db.staffRecord.createMany({
    data: [
      { ...line, actor: "person", actorId: "lead", job: "lead", at },
      { ...line, actor: "person", actorId: "kai", job: "help", at: new Date(at.getTime() - 1000) },
      { ...line, actor: "ai", at: new Date(at.getTime() - 2000) },
    ],
  });
  const room = await door.inside(async () => (await record(event("/staff/record"))) as { view: { lines: object[] } });
  expect(room.view.lines).toMatchObject([
    { actorName: "Name of lead", photo: photo("lead") },
    { actorName: "Name of kai", photo: null },
    { actor: "ai", photo: null },
  ]);
});

it("shows who is about to be put on staff, and only to someone who may", async () => {
  await door.person("rae");
  await withPage("rae");
  await door.db.staffSession.create({
    data: {
      id: "lead-staff",
      userId: "lead",
      memberSessionId: "lead-session",
      tokenHash: "a token",
      madeAt: new Date(),
      seenAt: new Date(),
      expiresAt: new Date(Date.now() + 3600_000),
    },
  });
  const { POST } = await import("../../../src/routes/api/staff/find/+server.ts");
  const find = async (job?: StaffJob) => {
    const answer = await door.inside(async () => POST(event("/api/staff/find", { q: "raepage" }, job)));
    return ((await answer.json()) as { people: object[] }).people[0];
  };
  expect(await find()).toMatchObject({ id: "rae", photo: photo("rae") });
  const report = { userId: "kai", pageUserId: "rae", reason: "scam" as const, changedAt: new Date() };
  await door.db.pageReport.create({ data: report });
  expect(await find()).toMatchObject({ id: "rae", photo: null });
  await door.db.staffMember.update({ where: { userId: "lead" }, data: { job: "help" } });
  expect(await find("help")).not.toHaveProperty("photo");
});

it("keeps the photo of someone whose page is reported off the lists until staff decide, and shows them their own", async () => {
  const at = new Date(door.clock.epochMs());
  await withPage("kai");
  await door.person("fan");
  const faces = () => door.inside(async () => facesInList(["lead", "kai", null], "lead"));
  for (const pageUserId of ["kai", "lead"])
    await door.db.pageReport.create({ data: { userId: "fan", pageUserId, reason: "scam", changedAt: at } });
  await door.db.staffRecord.create({
    data: { actor: "person", actorId: "kai", job: "help", action: "game.let_in", room: "games", at },
  });
  const { load: team } = await import("../../../src/routes/staff/people/+page.server.ts"),
    { load: record } = await import("../../../src/routes/staff/record/+page.server.ts");
  const shown = () =>
    door.inside(async () => {
      const list = (await team(event("/staff/people"))) as { view: { people: { id: string; photo: string | null }[] } },
        room = (await record(event("/staff/record"))) as { view: { lines: { photo: string | null }[] } };
      return [...list.view.people.map(({ photo }) => photo), room.view.lines[0]!.photo];
    });
  expect(await shown()).toEqual([null, photo("lead"), null]);
  expect([(await faces())("kai"), (await faces())("lead")]).toEqual([null, photo("lead")]);
  await door.db.pageReport.deleteMany();
  expect(await shown()).toEqual([photo("kai"), photo("lead"), photo("kai")]);
});

it("shows nobody under 18, and nobody whose account is going", async () => {
  await withPage("kai");
  const shown = () => door.inside(async () => (await facesOf(["kai", null, "nobody"], door.clock))("kai"));
  expect(await shown()).toBe(photo("kai"));
  await door.db.user.update({ where: { id: "kai" }, data: { adultOn: null } });
  expect(await shown()).toBeNull();
  await door.db.user.update({
    where: { id: "kai" },
    data: { adultOn: new Date("2000-01-01"), status: "pending_deletion" },
  });
  expect(await shown()).toBeNull();
});
