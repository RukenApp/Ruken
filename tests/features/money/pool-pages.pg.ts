import { afterAll, beforeAll, expect, it } from "bun:test";
import { monthOf } from "../../../src/features/money/calendar.ts";
import { splitStarts } from "../../../src/features/money/split.ts";
import { askForShares } from "../../../src/features/money/store/shares.ts";
import { POST } from "../../../src/routes/api/money/creators/+server.ts";
import { PUT } from "../../../src/routes/api/money/creators/[ask=id]/+server.ts";
import { load as question } from "../../../src/routes/studio/money/creators/[ask=id]/+page.server.ts";
import { load as shares } from "../../../src/routes/studio/money/shares/[ask=id]/+page.server.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import { shared } from "../../support/final-month.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

let database: TestDatabase, db: TestDatabase["prisma"], books: ReturnType<typeof booksIn>;
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
}, 60_000);
afterAll(async () => { await database?.stop(); });

const origin = "https://test.ruken.invalid", deal = { percent: 10, clips: 70 };
const event = (userId: string, ask = "", production = false) => ({
  request: new Request(origin), params: { ask }, locals: { viewer: { userId }, root: { auth: { production } } },
  setHeaders: () => {}, depends: () => {},
});
const read = (load: (event: never) => unknown, userId: string, id = "", production = false) =>
  asRequest(db, async () => load(event(userId, id, production) as never));
async function press(userId: string, body: object, id = "", production = false, from = origin) {
  const url = new URL("/api/money/creators" + (id ? "/" + id : ""), origin);
  const request = new Request(url, { method: id ? "PUT" : "POST", headers: { origin: from, "content-type": "application/json" }, body: JSON.stringify(body) });
  const response = await asRequest(db, async () => (id ? PUT : POST)({ ...event(userId, id, production), request, url } as never));
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response;
}
async function askTwo() {
  const maker = await books.person(), leo = await books.person();
  await books.game(maker);
  await shared(db, maker, splitStarts(Date.now()), { [maker]: 60, [leo]: 40 });
  const { outcome, id } = await (await press(maker, deal)).json() as { outcome: string; id: string };
  expect(outcome).toBe("asked");
  return { maker, leo, id };
}

it("shows the agreed shares on the question, keeps a no open and starts after the last yes", async () => {
  const { maker, leo, id } = await askTwo();
  await expect(read(question, await books.person(), id)).rejects.toMatchObject({ status: 404 });
  const from = splitStarts(Date.now());
  expect(await read(question, leo, id)).toMatchObject({ page: { ask: { yours: false, from, deal }, shares: expect.arrayContaining([expect.objectContaining({ percent: 40 })]) } });
  expect(await (await press(leo, { answer: "no" }, id)).json()).toEqual({ outcome: "open" });
  expect(await read(question, maker, id)).toMatchObject({ page: { again: expect.any(String) } });
  expect(await read(question, leo, id)).toMatchObject({ page: { again: null } });
  expect(await (await press(leo, { answer: "yes" }, id)).json()).toEqual({ outcome: "agreed" });
  expect(await db.poolVersion.findUnique({ where: { askId: id } })).toMatchObject({ fromPeriod: from, ...deal });
  expect(from > monthOf(Date.now())).toBe(true);
});

it("shows an upcoming pool on a share question only with the gate open", async () => {
  const maker = await books.person(), other = await books.person();
  await books.game(maker);
  await db.user.update({ where: { id: other }, data: { adultOn: new Date("2015-01-01") } });
  await db.makerPage.create({ data: { userId: other, name: "Leo", handle: other, listed: true } });
  expect(await (await press(maker, deal)).json()).toMatchObject({ outcome: "agreed" });
  const ask = await asRequest(db, () => askForShares(maker, [{ handle: null, percent: 60 }, { handle: other, percent: 40 }]));
  if (!("asked" in ask)) throw new Error(ask.problem);
  expect(await read(shares, other, ask.asked)).toMatchObject({ pool: 10 });
  expect(await read(shares, other, ask.asked, true)).not.toHaveProperty("pool");
  expect(await (await press(maker, { ...deal, percent: 15 })).json()).toEqual({ outcome: "shares" });
});

it("checks origin and gate before validation, and admits only the drawn choices", async () => {
  const { maker, leo, id } = await askTwo();
  for (const ask of ["", id]) {
    expect((await press(leo, {}, ask, true, "https://elsewhere.invalid")).status).toBe(403);
    expect((await press(leo, {}, ask, true)).status).toBe(404);
  }
  await expect(read(question, leo, id, true)).rejects.toMatchObject({ status: 404 });
  for (const fields of [{ ...deal, clips: 25 }, { ...deal, percent: 7 }, { ...deal, userId: maker }]) expect((await press(maker, fields)).status).toBe(400);
  expect((await press(leo, { answer: "again" }, id)).status).toBe(400);
});
