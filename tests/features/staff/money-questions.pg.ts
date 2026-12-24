import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { questionsRoom, questionsRow, staffLoad } from "../../../src/features/staff/staff.ts";
import type { QuestionsView } from "../../../src/features/staff/rooms/questions.browser.ts";
import { PUT } from "../../../src/routes/api/staff/money/questions/[question=id]/+server.ts";
import { asRequest } from "../../support/books.ts";
import { atWork } from "../../support/press.ts";
import { aStatement } from "../../support/statement.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Money questions: what staff read of each one, the one answer it gets, and who may not give it.
const origin = "http://localhost:5173", crew = { ava: "owner", noor: "money", lena: "read_only" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[], idOf = (who: string) => ("asks" + who).padEnd(24, "0"), [maker, leo] = [idOf("fern"), idOf("leo")];
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>, statementId: string, noors: string;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test", staffAssignments: { create: rolesOf(crew[who]).map(role => ({ role })) } } });
  for (const [id, name] of [[maker, "Fern"], [leo, "Leo"]] as const) await db.user.create({ data: { id, name, email: id + "@example.test" } });
  [statementId, noors] = [await aStatement(db, { maker, other: leo, period: "1911-01" }), await aStatement(db, { maker: leo, other: idOf("noor"), period: "1911-01" })];
}, 60_000);
afterAll(async () => { await database?.stop(); });
beforeEach(async () => {
  await db.rateLimit.deleteMany();
  await db.statementQuestion.deleteMany();
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
});

const event = (who: Who, params: object, body?: object) => ({
  params, url: new URL(origin), request: new Request(origin, { method: body ? "PUT" : "GET", body: body && JSON.stringify(body), headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() } }),
  locals: { root: { auth: { baseURL: origin, secret: "test", production: false } }, viewer: { userId: idOf(who), name: who }, staff: here[who] },
}) as never;
const room = (who: Who) => asRequest(db, () => staffLoad(event(who, {}), "money_see", questionsRoom));
async function press(who: Who, question: string, answer: string) {
  const response = await asRequest(db, async () => PUT(event(who, { question }, { answer }))), raw = await response.text();
  return { status: response.status, said: raw ? JSON.parse(raw) as { says?: string; now?: QuestionsView } & Partial<QuestionsView> : null };
}
const asks = async (says: string, more: { userId?: string; statementId?: string; lineKey?: string; askedAt?: Date } = {}) =>
  (await db.statementQuestion.create({ data: { statementId, lineKey: "fans", userId: maker, says, askedAt: new Date(), ...more } })).id;

it("shows the longest wait first, with the line in words and the statement as its maker reads it", async () => {
  const late = await asks("Is this mine?", { userId: leo, lineKey: "person:1" }), first = await asks("Why so few?", { askedAt: new Date("2026-12-01T18:00:00Z") });
  const { rows, n, can, most } = await room("noor");
  expect([rows.map(({ id }) => id), n, can, most]).toEqual([[first, late], 2, true, 1000]);
  expect(rows[0]).toEqual({ id: first, name: "Fern", month: "January 1911", about: "Bring a fan · 4 fans", says: "Why so few?", askedAt: "2026-12-01T18:00:00.000Z", held: null, own: false, statement: {
    studio: "Fern", total: { says: "Fern's money", cents: "$7.80" },
    lines: [{ says: "Bring a fan · 4 fans", more: expect.any(String), cents: "$8.80" }, { says: "A fix to January 1911", more: "Counted twice", cents: "−$1.00" }],
    people: [{ says: "Fern · 60%", cents: "$4.68" }, { says: "Leo · 40%", cents: "$3.12" }] } });
  expect(rows[1]).toMatchObject({ name: "Leo", about: "Leo · 40%" });
  const { id: holdId } = await db.moneyHold.create({ data: { studioUserId: maker, period: "1911-01", cents: 300, says: "We are looking.", byId: idOf("noor"), at: new Date(), parts: { create: { userId: maker, cents: 300 } } } });
  await asks("Which plays?", { lineKey: "held:" + holdId, askedAt: new Date("2026-11-30T18:00:00Z") });
  expect((await room("noor")).rows[0]).toMatchObject({ about: "Held money", held: "$3.00 · We are looking." });
  // Someone who can only read gets no box.
  expect((await room("lena")).can).toBe(false);
  // Nobody ever paid here, so Money has no row for them.
  expect(await asRequest(db, questionsRow)).toBeNull();
});

it("answers once, and the record has neither the question nor the answer", async () => {
  const id = await asks("Why so few?");
  expect([(await press("noor", id, " ")).status, (await press("noor", id, "a".repeat(1001))).status, (await press("lena", id, "Four fans paid.")).status]).toEqual([400, 400, 404]);
  const { status, said } = await press("noor", id, " Four fans paid. ");
  expect([status, said!.n, said!.rows]).toEqual([200, 0, []]);
  expect(await db.statementQuestion.findUnique({ where: { id } })).toMatchObject({ answer: "Four fans paid.", answeredById: idOf("noor"), answeredAt: expect.any(Date) });
  const again = await press("ava", id, "Another one.");
  expect([again.status, again.said!.says, again.said!.now!.n]).toEqual([409, "Someone already answered this.", 0]);
  expect((await press("ava", "a".repeat(24), "Hello.")).status).toBe(404);
  const lines = await db.staffRecord.findMany({ where: { action: "question.answer" } });
  expect(lines).toMatchObject([{ actorId: idOf("noor"), job: "money", room: "money", subjectKind: "account", subjectId: maker, why: null, detail: null, doneAlone: false }]);
  expect(JSON.stringify(lines)).not.toMatch(/so few|Four fans/);
});

it("lets nobody answer about their own money while somebody else can", async () => {
  const id = await asks("Why so few?", { statementId: noors, userId: leo });
  expect([(await room("noor")).rows[0]!.own, (await room("ava")).rows[0]!.own]).toEqual([true, false]);
  const { status, said } = await press("noor", id, "Four fans paid.");
  expect([status, said!.says]).toEqual([409, "This is about your own money, so someone else answers."]);
  await db.staffMember.updateMany({ where: { userId: idOf("ava") }, data: { pausedAt: new Date() } });
  expect((await room("noor")).rows[0]!.own).toBe(false);
  expect((await press("noor", id, "Four fans paid.")).status).toBe(200);
  expect(await db.staffRecord.findFirst({ where: { action: "question.answer" }, orderBy: { at: "desc" } })).toMatchObject({ actorId: idOf("noor"), doneAlone: true });
});
