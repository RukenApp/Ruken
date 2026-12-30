import { afterAll, beforeAll, beforeEach, expect, it, spyOn } from "bun:test";
import { appendRecord } from "../../../src/features/record/record.ts";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { gate } from "../../../src/features/creators/creators.ts";
import { answerMoneyQuestion, questionsRoom, questionsRow, staffLoad } from "../../../src/features/staff/staff.ts";
import type { QuestionsView } from "../../../src/features/staff/rooms/questions.browser.ts";
import { PUT } from "../../../src/routes/api/staff/money/questions/[question=id]/+server.ts";
import { asRequest } from "../../support/books.ts";
import { creatorMonth } from "../../support/creator-statement.ts";
import { atWork } from "../../support/press.ts";
import { aStatement } from "../../support/statement.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Money questions: what staff read of each one, the one answer it gets, and who may not give it.
const origin = "http://localhost:5173",
  crew = { ava: "owner", noor: "money", lena: "read_only" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: string) => ("asks" + who).padEnd(24, "0"),
  [maker, leo] = [idOf("fern"), idOf("leo")];
let database: TestDatabase,
  db: TestDatabase["prisma"],
  here: Record<Who, Awaited<ReturnType<typeof atWork>>>,
  statementId: string,
  noors: string,
  started = 0;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people)
    await db.user.create({
      data: {
        id: idOf(who),
        name: who,
        email: who + "@example.test",
        staffAssignments: { create: rolesOf(crew[who]).map(role => ({ role })) },
      },
    });
  for (const [id, name] of [
    [maker, "Fern"],
    [leo, "Leo"],
  ] as const)
    await db.user.create({ data: { id, name, email: id + "@example.test" } });
  [statementId, noors] = [
    await aStatement(db, { maker, other: leo, period: "1911-01" }),
    await aStatement(db, { maker: leo, other: idOf("noor"), period: "1911-01" }),
  ];
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  started = Date.now();
  await db.rateLimit.deleteMany();
  await db.statementQuestion.deleteMany();
  await db.creatorQuestion.deleteMany();
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
});

const event = (who: Who, params: object, body?: object, production = false) =>
  ({
    params,
    url: new URL(origin),
    request: new Request(origin, {
      method: body ? "PUT" : "GET",
      body: body && JSON.stringify(body),
      headers: { origin, "content-type": "application/json", "Idempotency-Key": crypto.randomUUID() },
    }),
    locals: {
      root: { auth: { baseURL: origin, secret: "test", production } },
      viewer: { userId: idOf(who), name: who },
      staff: here[who],
    },
  }) as never;
const room = (who: Who) => asRequest(db, () => staffLoad(event(who, {}), "money_see", questionsRoom));
async function press(who: Who, question: string, answer: string, production = false) {
  const response = await asRequest(db, async () => PUT(event(who, { question }, { answer }, production))),
    raw = await response.text();
  return {
    status: response.status,
    said: raw ? (JSON.parse(raw) as { says?: string; now?: QuestionsView } & Partial<QuestionsView>) : null,
  };
}
const asks = async (
  says: string,
  more: { userId?: string; statementId?: string; lineKey?: string; askedAt?: Date } = {},
) =>
  (
    await db.statementQuestion.create({
      data: { statementId, lineKey: "fans", userId: maker, says, askedAt: new Date(), ...more },
    })
  ).id;

it("shows the longest wait first, with the line in words and the statement as its maker reads it", async () => {
  const late = await asks("Is this mine?", { userId: leo, lineKey: "person:1" }),
    first = await asks("Why so few?", { askedAt: new Date("2026-12-01T18:00:00Z") });
  const { rows, n, can, most } = await room("noor");
  expect([rows.map(({ id }) => id), n, can, most]).toEqual([[first, late], 2, true, 1000]);
  expect(rows[0]).toEqual({
    id: first,
    name: "Fern",
    studio: null,
    month: "January 1911",
    about: "Bring a fan · 4 fans",
    says: "Why so few?",
    askedAt: "2026-12-01T18:00:00.000Z",
    held: null,
    own: false,
    statement: {
      studio: "Fern",
      total: { says: "Fern's money", cents: "$7.80" },
      lines: [
        { says: "Bring a fan · 4 fans", more: expect.any(String), cents: "$8.80", asked: true },
        { says: "A fix to January 1911", more: "Counted twice", cents: "−$1.00" },
      ],
      people: [
        { says: "Fern · 60%", cents: "$4.68" },
        { says: "Leo · 40%", cents: "$3.12" },
      ],
    },
  });
  expect(rows[1]).toMatchObject({
    name: "Leo",
    studio: "Fern",
    about: "Leo · 40%",
    statement: { people: [{ says: "Fern · 60%" }, { says: "Leo · 40%", asked: true }] },
  });
  const { id: holdId } = await db.moneyHold.create({
    data: {
      studioUserId: maker,
      period: "1911-01",
      cents: 300,
      says: "plays",
      byId: idOf("noor"),
      at: new Date(),
      parts: { create: { userId: maker, cents: 300 } },
    },
  });
  await db.$transaction(tx =>
    appendRecord(tx, {
      actor: "person",
      actorId: idOf("noor"),
      job: "money",
      at: new Date(),
      action: "hold.make",
      room: "money_held",
      subjectKind: "hold",
      subjectId: holdId,
      why: "Forty accounts from one flat.",
    }),
  );
  await asks("Which plays?", { lineKey: "held:" + holdId, askedAt: new Date("2026-11-30T18:00:00Z") });
  // They read what its people read: the reason in words, never the key it is kept as, and never the note of whoever held it.
  const {
    rows: [held],
  } = await room("noor");
  expect(held).toMatchObject({ about: "Held money", held: "$3.00 · We're checking this month's plays." });
  expect(JSON.stringify(held)).not.toContain("Forty accounts");
  // Someone who can only read gets no box.
  expect((await room("lena")).can).toBe(false);
  // Nobody ever paid here, so Money has no row for them.
  expect(await asRequest(db, questionsRow)).toBeNull();
});

it("shows the rest when a statement isn't as it was written, says how many aren't here, and logs which", async () => {
  await aStatement(db, { maker: leo, period: "1911-03" });
  const { id: broken } = await db.statement.create({
    data: { makerUserId: maker, period: "1911-03", document: { people: [{ userId: maker }] }, totalsHash: "another" },
  });
  const id = await asks("Why so few?"),
    logged = spyOn(console, "error").mockImplementation(() => {});
  try {
    expect((await room("noor")).missing).toBe(0);
    await asks("And here?", { statementId: broken, askedAt: new Date("2026-12-01T18:00:00Z") });
    const { rows, n, missing } = await room("noor");
    expect([rows.map(one => one.id), n, missing]).toEqual([[id], 2, 1]);
    expect(logged.mock.calls).toEqual([
      [`Statement ${broken} isn't as it was written. A person has to look at it now.`],
    ]);
  } finally {
    logged.mockRestore();
  }
});

it("says which of two lines with one name is asked about", async () => {
  const [moss, pond] = await Promise.all(
    (
      [
        ["asksmossaa", "Moss Garden"],
        ["askspondaa", "Pond"],
      ] as const
    ).map(([publicId, name]) =>
      db.game.create({
        data: {
          publicId,
          slug: publicId,
          makerUserId: maker,
          name,
          oneLine: "A game about a thing.",
          playsOn: "phone_and_computer",
          repoFullName: "acme/" + publicId,
          ageRating: "age_12",
        },
        select: { id: true },
      }),
    ),
  );
  const two = await aStatement(db, { maker, other: leo, period: "1911-02", games: [moss!.id, pond!.id] });
  await asks("Why this much?", { statementId: two, lineKey: "fees:" + pond!.id });
  const {
    rows: [row],
  } = await room("noor");
  expect(row!.about).toBe("Tax and payment fees · Pond");
  expect(row!.statement.lines.map(({ says, asked }) => [says, asked])).toEqual([
    ["Extras sold · 1 sale · Moss Garden", undefined],
    ["Tax and payment fees · Moss Garden", undefined],
    ["Extras sold · 1 sale · Pond", undefined],
    ["Tax and payment fees · Pond", true],
    ["Bring a fan · 4 fans", undefined],
    ["A fix to February 1911", undefined],
  ]);
});

it("keeps the answer of one of two who press at once", async () => {
  const id = await asks("Why so few?"),
    both = await Promise.all([press("noor", id, "Four fans paid."), press("ava", id, "Ask again later.")]);
  expect(both.map(({ status }) => status).sort()).toEqual([200, 409]);
  expect(both.find(({ status }) => status === 409)!.said!.says).toBe("Someone already answered this.");
  const won =
    both[0]!.status === 200
      ? { answer: "Four fans paid.", answeredById: idOf("noor") }
      : { answer: "Ask again later.", answeredById: idOf("ava") };
  expect(await db.statementQuestion.findUnique({ where: { id } })).toMatchObject(won);
  expect(await db.staffRecord.count({ where: { action: "question.answer", at: { gte: new Date(started) } } })).toBe(1);
});

it("isn't there in production, where nobody is paid yet", async () => {
  const id = await asks("Why so few?");
  await expect(
    asRequest(db, () => staffLoad(event("noor", {}, undefined, true), "money_see", questionsRoom)),
  ).rejects.toMatchObject({ status: 404 });
  expect((await press("noor", id, "Four fans paid.", true)).status).toBe(404);
  expect(await db.statementQuestion.findUnique({ where: { id } })).toMatchObject({ answer: null, answeredAt: null });
});

it("answers once, and the record has neither the question nor the answer", async () => {
  const id = await asks("Why so few?");
  expect([
    (await press("noor", id, " ")).status,
    (await press("noor", id, "a".repeat(1001))).status,
    (await press("lena", id, "Four fans paid.")).status,
  ]).toEqual([400, 400, 404]);
  const { status, said } = await press("noor", id, " Four fans paid. ");
  expect([status, said!.n, said!.rows]).toEqual([200, 0, []]);
  expect(await db.statementQuestion.findUnique({ where: { id } })).toMatchObject({
    answer: "Four fans paid.",
    answeredById: idOf("noor"),
    answeredAt: expect.any(Date),
  });
  const again = await press("ava", id, "Another one.");
  expect([again.status, again.said!.says, again.said!.now!.n]).toEqual([409, "Someone already answered this.", 0]);
  expect((await press("ava", "a".repeat(24), "Hello.")).status).toBe(404);
  const lines = await db.staffRecord.findMany({ where: { action: "question.answer", at: { gte: new Date(started) } } });
  expect(lines).toMatchObject([
    {
      actorId: idOf("noor"),
      job: "money",
      room: "money",
      subjectKind: "account",
      subjectId: maker,
      why: null,
      detail: null,
      doneAlone: false,
    },
  ]);
  expect(JSON.stringify(lines)).not.toMatch(/so few|Four fans/);
});

it("keeps maker questions open but omits creator counts, rows and answers when the pool gate is shut", async () => {
  const userId = idOf("noor"),
    statementId = await creatorMonth(db, userId, "1911-04", maker, "game");
  const { id } = await db.creatorQuestion.create({
    data: { statementId, userId, lineKey: "players-back", says: "What changed?", askedAt: new Date() },
  });
  const other = await asks("Which month?");
  const request = event("ava", { question: id }, { answer: "A refund." });
  await asRequest(db, () =>
    staffLoad(request, "money_move", async access => {
      const pool = gate({ auth: { production: true } }, "pool");
      expect(pool).toBe(false);
      const shut = { ...access, pool };
      expect(await questionsRoom(shut)).toMatchObject({ n: 1, rows: [{ id: other }] });
      expect(await questionsRow(pool)).toBeNull();
      expect(await questionsRow(true)).toBe(2);
      expect((await answerMoneyQuestion(shut, { answer: "A refund." }, request)).status).toBe(404);
    }),
  );
  expect((await db.creatorQuestion.findUniqueOrThrow({ where: { id } })).answer).toBeNull();
});

it("merges both queues and takes only one answer from somebody else for posting", async () => {
  const userId = idOf("noor"),
    statementId = await creatorMonth(db, userId, "1911-05", maker, "game");
  const { id } = await db.creatorQuestion.create({
    data: { statementId, userId, lineKey: "players-back", says: "Why did this change?", askedAt: new Date(0) },
  });
  const other = await asks("How much?");
  expect(await room("noor")).toMatchObject({ n: 2, rows: [{ id: other }, { id, own: true, posting: true }] });
  expect(await room("ava")).toMatchObject({
    n: 2,
    rows: [{ id, about: "Fewer than 10 players got their money back" }, { id: other }],
  });
  expect((await press("noor", id, "My answer")).status).toBe(409);
  expect((await press("ava", id, "A payment went back.")).status).toBe(200);
  expect((await press("ava", id, "Again")).status).toBe(409);
  expect(await db.creatorQuestion.findUnique({ where: { id } })).toMatchObject({
    answer: "A payment went back.",
    answeredById: idOf("ava"),
  });
  expect((await room("ava")).n).toBe(1);
});

it("lets nobody answer about their own money while somebody else can", async () => {
  const id = await asks("Why so few?", { statementId: noors, userId: leo });
  expect([(await room("noor")).rows[0]!.own, (await room("ava")).rows[0]!.own]).toEqual([true, false]);
  const { status, said } = await press("noor", id, "Four fans paid.");
  expect([status, said!.says]).toEqual([409, "This is about your own money, so someone else answers."]);
  await db.staffMember.updateMany({ where: { userId: idOf("ava") }, data: { pausedAt: new Date() } });
  expect((await room("noor")).rows[0]!.own).toBe(false);
  expect((await press("noor", id, "Four fans paid.")).status).toBe(200);
  expect(
    await db.staffRecord.findFirst({ where: { action: "question.answer" }, orderBy: { at: "desc" } }),
  ).toMatchObject({ actorId: idOf("noor"), doneAlone: true });
});
