import { afterAll, beforeAll, expect, it } from "bun:test";
import { moneyId } from "../../scripts/seed-money.ts";
import { seed } from "../../scripts/seed-preview.ts";
import { COMPUTER_WORDS } from "../../src/features/accounts/accounts.ts";
import { sha256 } from "../../src/features/accounts/computer-keys.ts";
import { GET as money } from "../../src/routes/api/v1/money/+server.ts";
import { GET as shares } from "../../src/routes/api/v1/money/shares/+server.ts";
import { POST as question } from "../../src/routes/api/v1/money/questions/+server.ts";
import { GET as statement } from "../../src/routes/api/v1/money/statements/[statement]/+server.ts";
import { createUser } from "../features/accounts/create-user.ts";
import { startTestDatabase, type TestDatabase } from "../features/accounts/database.ts";
import { asRequest } from "../support/books.ts";
import { aStatement } from "../support/statement.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";

// What a key on a computer reads of money, on the seed's books: its owner's, and nobody else's. The seed's months are over, so only
// what no later day changes is looked at here. What each state says is in tests/features/studio/money-told.test.ts.

let database: TestDatabase, db: TestDatabase["prisma"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  await seed(db as unknown as PrismaClient);
}, 120_000);
afterAll(async () => {
  await database?.stop();
});

const root = { auth: { production: false, secret: "test-secret", baseURL: "http://localhost" } },
  MISSING = { problem: "This isn't here." };
/** What Ruken answers this person's computer, or one with no key. */
async function ask(answer: typeof money, userId: string | null, id = "", body?: object) {
  const headers = new Headers();
  if (userId) {
    const key =
      "rk_" +
      Array.from(crypto.getRandomValues(new Uint8Array(52)), n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32]).join("");
    await db.computerKey.create({ data: { userId, name: "Laptop", keyHash: sha256(key) } });
    headers.set("authorization", "Bearer " + key);
  }
  const url = new URL("http://localhost/api/v1/money"),
    text = body && JSON.stringify(body);
  if (text) headers.set("content-length", String(Buffer.byteLength(text)));
  const request = new Request(url, text ? { method: "POST", headers, body: text } : { headers });
  const response = await asRequest(db, () =>
    answer({ request, url, params: { statement: id }, locals: { viewer: null, root } } as never),
  );
  if (response.ok) expect(response.headers.get("cache-control")).toBe("private, no-store");
  return { status: response.status, body: await response.json() };
}
const LANTERN = "Test Lantern Workshop",
  WILHELMINA = "Test Wilhelmina Vandenberghe-Okonkwo-Lee";
const september = async (maker: string) =>
  (
    await db.statement.findFirstOrThrow({
      where: { makerUserId: moneyId(maker), period: "2026-09" },
      select: { id: true },
    })
  ).id;

it("reads the money of whoever's key it is, also for someone who only shares it", async () => {
  const id = await september("lantern");
  for (const code of ["lantern", "wilhelmina"]) {
    const { status, body } = await ask(money, moneyId(code));
    expect([status, body.studios.length, body.studios[0].name]).toEqual([200, 1, LANTERN]);
    const listed = body.studios[0].statements.find((one: { id: string }) => one.id === id);
    expect(listed.says).toMatch(/^September 2026 · .*\$66\.84$/);
    // No answer has anyone's id.
    expect(JSON.stringify(body)).not.toContain("seedmoney" + (code === "lantern" ? "wilhelmina" : "lantern"));
  }
  const kite = await ask(money, moneyId("kite"));
  expect(kite.status).toBe(200);
  expect(JSON.stringify(kite.body)).not.toContain(LANTERN);
});

it("reads a statement only to those it shared something out to", async () => {
  const id = await september("lantern");
  expect((await ask(statement, moneyId("lantern"), id)).body).toMatchObject({
    title: `September 2026 · ${LANTERN}`,
    total: `${LANTERN}'s money · $66.84`,
    below: null,
    people: [
      { says: expect.stringMatching(new RegExp(`^You \\(${LANTERN}\\) · 60% · \\$40\\.10`)) },
      { says: expect.stringMatching(new RegExp(`^${WILHELMINA} · 40% · \\$26\\.74`)) },
    ],
  });
  expect((await ask(statement, moneyId("wilhelmina"), id)).body.people[1].says).toStartWith(
    `You (${WILHELMINA}) · 40% · $26.74`,
  );
  for (const [who, which] of [
    ["kite", id],
    ["lantern", await september("kite")],
    ["lantern", "a".repeat(24)],
    ["lantern", "no"],
  ] as const)
    expect(await ask(statement, moneyId(who), which)).toEqual({ status: 404, body: MISSING });
});

it("reads who shares, and no amount", async () => {
  const { body } = await ask(shares, moneyId("lantern"));
  expect(body.studios).toMatchObject([{ name: LANTERN, people: ["You · 60%", WILHELMINA + " · 40%"] }]);
  expect((await ask(shares, moneyId("wilhelmina"))).body.studios).toMatchObject([
    { name: LANTERN, people: [LANTERN + " · 60%", "You · 40%"] },
  ]);
  expect(JSON.stringify(body)).not.toContain("$");

  // Why someone else's share waits, in the one word Money has for it, and never their own reason.
  const theirs = { where: { userId: moneyId("wilhelmina") } },
    { confirmedAt } = await db.payoutWay.findFirstOrThrow({ ...theirs, select: { confirmedAt: true } });
  await db.payoutWay.updateMany({ ...theirs, data: { confirmedAt: null } });
  try {
    expect((await ask(shares, moneyId("lantern"))).body.studios[0].people).toEqual([
      "You · 60%",
      `${WILHELMINA} · 40% · ${WILHELMINA}'s share waits`,
    ]);
    expect((await ask(shares, moneyId("wilhelmina"))).body.studios[0].people).toEqual([
      LANTERN + " · 60%",
      "You · 40%",
    ]);
  } finally {
    await db.payoutWay.updateMany({ ...theirs, data: { confirmedAt } });
  }
});

it("asks about a line by its number, and says why it didn't", async () => {
  const [maker, stranger] = [await createUser(db), await createUser(db)],
    statementId = await aStatement(db, { maker, period: "1911-01" });
  const post = async (userId: string | null, body: object) => {
    const { status, body: said } = await ask(question, userId, "", {
      statement: statementId,
      line: 1,
      says: "Why so few?",
      ...body,
    });
    return [status, said.says ?? said.problem];
  };
  // Its two lines, and then the one person in it.
  for (const line of [0, 4, 1.5, "1", undefined])
    expect(await post(maker, { line })).toEqual([400, "Pick a line from 1 to 3."]);
  expect([await post(maker, { says: " " }), await post(maker, { says: "a".repeat(501) })]).toEqual([
    [400, "Type your question first."],
    [400, "Keep it to 500 letters."],
  ]);
  expect([
    await post(stranger, {}),
    await post(maker, { statement: "a".repeat(24) }),
    await post(maker, { statement: "no" }),
  ]).toEqual([
    [404, MISSING.problem],
    [404, MISSING.problem],
    [404, MISSING.problem],
  ]);
  expect(await post(null, {})).toEqual([401, COMPUTER_WORDS.signInAgain]);
  expect(await db.statementQuestion.count({ where: { statementId } })).toBe(0);

  expect(await post(maker, { line: 3, says: "Is this all?" })).toEqual([
    200,
    "Sent. A person answers in your Studio inbox.",
  ]);
  expect(await post(maker, { line: 3, says: "Is it?" })).toEqual([409, "Asked · waiting for an answer"]);
  expect((await ask(statement, maker, statementId)).body).toMatchObject({
    mayAsk: true,
    lines: [{ asked: [] }, { asked: [] }],
    people: [{ asked: ["You asked: Is this all?", "Asked · waiting for an answer"] }],
  });
  await db.statementQuestion.updateMany({
    where: { statementId },
    data: { answer: "Yes.", answeredById: "staff", answeredAt: new Date() },
  });
  expect(await post(maker, { line: 3, says: "Is it?" })).toEqual([200, "Sent. A person answers in your Studio inbox."]);
});

it("has nothing for someone who makes and shares nothing, and asks for a key first", async () => {
  const stranger = await createUser(db),
    id = await september("lantern");
  for (const answer of [money, shares, statement]) {
    expect(await ask(answer, stranger, id)).toEqual({ status: 404, body: MISSING });
    expect(await ask(answer, null, id)).toEqual({ status: 401, body: { problem: COMPUTER_WORDS.signInAgain } });
  }
});
