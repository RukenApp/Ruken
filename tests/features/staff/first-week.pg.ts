import { afterAll, beforeAll, expect, it, setDefaultTimeout } from "bun:test";
import { GAMES, seed, WEEK_PERSON } from "../../../scripts/seed-preview.ts";
import type { StaffJob, Tick } from "../../../src/features/staff/jobs.ts";
import { CALLS } from "../../../src/features/staff/repository.ts";
import type { PracticeAnswer, PracticeView, WeekView } from "../../../src/features/staff/rooms/first-week.browser.ts";
import { databasePerRequest } from "../../../src/lib/server/db.ts";
import type { PrismaClient } from "../../support/generated/prisma/client.ts";
import { MemoryFileStore } from "../../support/memory-file-store.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";
import { callBy, onStaff, versionOf } from "./presses/k.drives.ts";
import { presses } from "./presses.ts";

// A first week: calls that are real and looked over, and practice that changes nothing (staff spec, section 7.6).
setDefaultTimeout(60_000);
const origin = "https://example.test", lead = "seed-staff-lead";
const root = { files: new MemoryFileStore(), auth: { production: false }, play: {
  siteOrigin: origin, gameAddressPattern: "https://{name}.games.test", pathHost: "", passSecret: "example" } };
let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
  for (const [id, job] of [[lead, "lead"], ["seed-staff-owner", "owner"], [WEEK_PERSON.id, "checker"]] as const) await atWork(db, id, job);
});
afterAll(async () => { await database?.stop(); });

type By = { id: string; job: StaffJob; ticks?: Tick[] };
const leader: By = { id: lead, job: "lead" }, owner: By = { id: "seed-staff-owner", job: "owner" };
const event = ({ id, job, ticks = [] }: By, method = "GET", params: object = {}, body?: object, key: string = crypto.randomUUID()) => {
  const url = new URL(origin), request = new Request(url, body && { method, body: JSON.stringify(body), headers: { origin, "content-type": "application/json", "Idempotency-Key": key } });
  return { request, url, params, locals: { root, viewer: { userId: id, ageBand: "adult" }, staff: { userId: id, sessionId: id + "-staff", job, ticks, firstWeek: false, solo: false } } } as never;
};
async function inside<T>(work: () => Promise<T>) {
  let answer!: T;
  await databasePerRequest(() => db, () => {})({ event: {} as never, resolve: async () => { answer = await work(); return new Response(); } });
  return answer;
}
const lookOver = async (by: By, call: string, body: object, key?: string) => {
  const { PUT } = await import("../../../src/routes/api/staff/look-over/[id=id]/+server.ts");
  return inside(async () => PUT(event(by, "PUT", { id: call }, body, key)));
};
const alone = async (by: By, id: string) => {
  const { PUT } = await import("../../../src/routes/api/staff/people/[id=id]/+server.ts"), version = await versionOf(db, id);
  return inside(async () => PUT(event(by, "PUT", { id }, { do: "alone", version })));
};
const weekOf = async (by: By, id: string) => {
  const { load } = await import("../../../src/routes/staff/people/[id=id]/first-week/+page.server.ts");
  return inside(async () => (await load(event(by, "GET", { id })) as { view: WeekView }).view);
};
const myWeek = async (by: By) => {
  const { load } = await import("../../../src/routes/staff/first-week/+page.server.ts");
  return inside(async () => (await load(event(by)) as { view: WeekView }).view);
};
const practice = async (by: By) => {
  const { load } = await import("../../../src/routes/staff/practice/+page.server.ts");
  return inside(async () => (await load(event(by)) as { view: PracticeView }).view);
};
const answer = async (by: By, body: object) => {
  const { POST } = await import("../../../src/routes/api/staff/practice/+server.ts");
  return inside(async () => POST(event(by, "POST", {}, body)));
};
const learner = async (job: StaffJob = "checker", ticks: Tick[] = []): Promise<By> => {
  const id = await onStaff(db, job, { ticks });
  await atWork(db, id, job, ticks);
  return { id, job, ticks };
};
const linesAbout = async (subjectId: string) => (await db.staffRecord.findMany({ where: { subjectId, room: "people" }, orderBy: { at: "asc" } })).map(({ action }) => action);
/** Every row of every table but the ones named. */
async function everything(...but: string[]) {
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`;
  const rows = await db.$queryRawUnsafe<{ name: string; hash: string }[]>(tables.filter(({ name }) => !but.includes(name)).map(({ name }) =>
    `SELECT '${name}' AS name, md5(coalesce(string_agg(t::text, '|' ORDER BY t::text), '')) AS hash FROM "${name}" t`).join(" UNION ALL "));
  return Object.fromEntries(rows.map(({ name, hash }) => [name, hash]));
}

it("knows for every line a press writes whether it is a call to look over", () => {
  // Work on the team, the door, the record and the settings. Nobody looks those over.
  const others = [/^sign_in/, /^staff\./, /^how\./, /^switch\./, /^ai\./, /^ask\./, /^account\.(?:open|miss|details|note)$/, /^record\.save$/, /^practice\.call$/, /^game\.look$/, /^refund\.ask$/, /^owner\./];
  const actions = [...new Set(presses.flatMap(({ lines }) => Object.keys(lines)))];
  expect(actions.filter(action => CALLS.includes(action) === others.some(other => other.test(action)))).toEqual([]);
});

it("lists each call to look over, and keeps what was said about it once", async () => {
  const kai = await learner(), old = await callBy(db, kai.id, { at: new Date(Date.now() - 60_000) }), call = await callBy(db, kai.id, { action: "report.game.leave_up", subjectKind: "game", subjectId: GAMES[0].id });
  await callBy(db, kai.id, { action: "account.open", subjectKind: "account", subjectId: "seed-member-one" });
  expect((await weekOf(leader, kai.id)).calls.map(({ id, href, look }) => [id, href, look])).toEqual([[call, "/staff/games/" + GAMES[0].slug, null], [old, null, null]]);
  const before = await everything("StaffLookOver", "StaffRecord", "CommandReceipt", "RateLimit"), key = crypto.randomUUID(), why = "Take it down. Ask kai@example.test";
  expect((await lookOver(leader, call, { agreed: false, why }, key)).status).toBe(200);
  // The same press sent again after a lost answer.
  expect((await lookOver(leader, call, { agreed: false, why }, key)).status).toBe(200);
  expect((await lookOver(owner, call, { agreed: true })).status).toBe(409);
  expect((await lookOver(owner, old, { agreed: true })).status).toBe(200);
  // The call stands: saying no to it changes nothing else.
  expect(await everything("StaffLookOver", "StaffRecord", "CommandReceipt", "RateLimit")).toEqual(before);
  expect(await linesAbout(kai.id)).toEqual(["staff.look_over", "staff.look_over"]);
  const looks = (await myWeek(kai)).calls.map(({ look }) => look);
  expect(looks).toEqual([{ by: "Test Staff Lead", agreed: false, why: expect.stringContaining("Take it down.") }, { by: "Test Staff Owner", agreed: true, why: null }]);
  expect(JSON.stringify(await db.staffLookOver.findMany()) + JSON.stringify(await db.staffRecord.findMany())).not.toContain("kai@example.test");
});

it("lets one of two people at once look a call over", async () => {
  const kai = await learner(), call = await callBy(db, kai.id);
  const answers = await Promise.all([lookOver(leader, call, { agreed: true }), lookOver(owner, call, { agreed: false, why: "No" })]);
  expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(await linesAbout(kai.id)).toEqual(["staff.look_over"]);
});

it("gives a 404 for a call of one's own, a Lead's, or none at all, and a 400 for half an answer", async () => {
  const other = await learner("lead"), kai = await learner(), mine = await callBy(db, lead), theirs = await callBy(db, other.id), call = await callBy(db, kai.id);
  const look = await callBy(db, kai.id, { action: "account.open", subjectKind: "account", subjectId: "seed-member-one" });
  const before = await everything("RateLimit");
  for (const id of [mine, theirs, look, "z".repeat(24), "seedmodrecord5".padEnd(24, "x")]) for (const body of [{ agreed: true }, {}]) expect((await lookOver(leader, id, body)).status).toBe(404);
  for (const body of [{}, { agreed: "yes" }, { agreed: false }, { agreed: false, why: " " }, { agreed: false, why: "a".repeat(301) }, { agreed: true, why: "Yes" }, { agreed: true, call: "x" }])
    expect((await lookOver(leader, call, body)).status, JSON.stringify(body).slice(0, 50)).toBe(400);
  expect(await everything("RateLimit")).toEqual(before);
  expect((await lookOver(owner, await callBy(db, owner.id), { agreed: true })).status).toBe(404);
  // The Owner looks over a Lead's.
  expect((await lookOver(owner, theirs, { agreed: true })).status).toBe(200);
});

it("ends a first week once, and looks over nothing after it", async () => {
  const kai = await learner(), call = await callBy(db, kai.id);
  expect((await alone(leader, lead)).status).toBe(404);
  expect((await alone(leader, kai.id)).status).toBe(200);
  expect((await db.staffMember.findUniqueOrThrow({ where: { userId: kai.id } })).aloneAt).not.toBeNull();
  expect((await alone(owner, kai.id)).status).toBe(409);
  expect((await lookOver(leader, call, { agreed: true })).status).toBe(409);
  const view = await weekOf(leader, kai.id);
  expect([view.person.firstWeek, view.calls]).toEqual([false, []]);
  expect(await linesAbout(kai.id)).toEqual(["staff.alone"]);
});

it("practises on the team's past calls, and tells nobody what the call was before they make theirs", async () => {
  const week: By = { id: WEEK_PERSON.id, job: "checker" }, first = await practice(week);
  expect([first.done, first.of, first.same]).toEqual([0, 3, 0]);
  // The newest is the review the Lead left up.
  expect(first.now).toEqual({ id: "seedmodrecord12xxxxxxxxx", kind: "review", game: "Test Mod Game", stars: 2, words: "This maker copies every game. [hard to say]" });
  expect(JSON.stringify(first)).not.toMatch(/leave_up|"leave"|what they think/);
  expect(JSON.stringify(await myWeek(week))).not.toContain("what they think");
  const before = await everything("StaffPractice", "StaffRecord", "RateLimit");
  const press = async (id: string, call: string) => { const said = await answer(week, { case: id, call }); return [said.status, await said.json()] as [number, PracticeAnswer]; };
  const [status, said] = await press(first.now!.id, "take_down");
  expect([status, said.call, said.team, said.line.why, said.next.done, said.next.same]).toEqual([200, "take_down", "leave", "It says what they think.", 1, 0]);
  // Pressed again after a lost answer, with another call: the first one stands.
  const [again, same] = await press(first.now!.id, "leave");
  expect([again, same.call, same.team, same.next.done]).toEqual([409, "take_down", "leave", 1]);
  expect(said.next.now).toMatchObject({ kind: "talk", title: "Free coins here" });
  const [, { team, next }] = await press(said.next.now!.id, "take_down");
  expect([team, next.now?.kind, next.now?.game]).toEqual(["take_down", "game", GAMES.at(-1)!.name]);
  // A call that fits another kind of case is no call.
  expect((await answer(week, { case: next.now!.id, call: "leave" })).status).toBe(400);
  expect((await press(next.now!.id, "accept"))[1].team).toBe("accept");
  expect(await practice(week)).toEqual({ done: 3, of: 3, same: 2, now: null });
  // Practice reaches its own table and its own lines, and nothing else.
  expect(await everything("StaffPractice", "StaffRecord", "RateLimit")).toEqual(before);
  expect((await db.staffRecord.findMany({ where: { actorId: week.id, room: "practice" }, orderBy: { at: "asc" } })).map(({ action, subjectId, detail }) => [action, subjectId, detail]))
    .toEqual([["practice.call", null, { same: false }], ["practice.call", null, { same: true }], ["practice.call", null, { same: true }]]);
  // Whoever runs the week sees the answers. The person's own page has the score.
  expect((await weekOf(leader, week.id)).answers.map(({ call, team }) => call + " " + team)).toEqual(["take_down leave", "take_down take_down", "accept accept"]);
  expect((await myWeek(week)).answers).toEqual([]);
});

it("shows no answer to someone taken off staff who sends their press again", async () => {
  const kai = await learner(), boss = await learner("lead"), call = await callBy(db, kai.id), key = crypto.randomUUID();
  const mine = { case: (await practice(kai)).now!.id, call: "leave" };
  expect([(await lookOver({ ...boss }, call, { agreed: true }, key)).status, (await answer(kai, mine)).status]).toEqual([200, 200]);
  await db.staffMember.updateMany({ where: { userId: { in: [kai.id, boss.id] } }, data: { endedAt: new Date() } });
  for (const again of [await lookOver(boss, call, { agreed: true }, key), await answer(kai, mine)]) expect([again.status, await again.text()]).toEqual([404, ""]);
});

it("leaves out a case that has changed, is someone's own, or was the call of someone still learning", async () => {
  const kai = await learner(), learning = await learner(), gameId = GAMES[0].id, hide = { hiddenAt: new Date(), hiddenReason: "scam" };
  const talk = async (userId: string, more: object = {}) => (await db.talk.create({ data: { id: "t" + crypto.randomUUID().replaceAll("-", "").slice(0, 23), gameId, userId, title: "Tips?", body: "How?",
    madeAt: new Date(Date.now() - 9000), changedAt: new Date(Date.now() - 9000), ...more } })).id;
  const calls = async () => { const seen: string[] = []; for (let view = await practice(kai); view.now; view = await practice(kai)) { seen.push(view.now.id); await answer(kai, { case: view.now.id, call: view.now.kind === "game" ? "accept" : "leave" }); } return seen; };
  const about = (subjectId: string, action = "report.post.leave_up", by = lead) => callBy(db, by, { action, subjectKind: "talk", subjectId });
  const good = await about(await talk("seed-member-one")), hidden = await about(await talk("seed-member-one", hide), "report.post.take_down");
  const twice = await talk("seed-member-one"), before = await callBy(db, lead, { action: "report.post.take_down", subjectKind: "talk", subjectId: twice, at: new Date(Date.now() - 5000) }), last = await about(twice);
  const out = [before, await about(await talk(kai.id)), await about(await talk("seed-member-one"), undefined, learning.id), await about(await talk("seed-member-one"), undefined, kai.id),
    await about(await talk("seed-member-one", hide)), await about(await talk("seed-member-one", { changedAt: new Date(Date.now() + 9000) }))];
  const game = (subjectId: string, action: string) => callBy(db, lead, { action, subjectKind: "game", subjectId });
  const back = await game("seed-game-sentback", "game.send_back");
  // One that was let in since it was sent back.
  out.push(await game(GAMES[1].id, "game.send_back"));
  const seen = await calls();
  expect(seen).toEqual(expect.arrayContaining([good, hidden, last, back]));
  expect(seen.filter(id => out.includes(id))).toEqual([]);
});

it("gives nothing to practise on to a job with no such calls, and more with a tick", async () => {
  const help = await learner("help"), ticked = await learner("help", ["to_check"]);
  expect(await practice(help)).toEqual({ done: 0, of: 0, same: 0, now: null });
  expect((await practice(ticked)).now?.kind).toBe("game");
  expect((await answer(help, { case: "seedmodrecord12xxxxxxxxx", call: "leave" })).status).toBe(409);
  for (const body of [{}, { case: 1, call: "leave" }, { case: "x", call: "ban" }, { case: "x", call: "constructor" }, { case: "x", call: "leave", team: "leave" }]) expect((await answer(help, body)).status).toBe(400);
});
