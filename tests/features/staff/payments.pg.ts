import { afterAll, beforeAll, beforeEach, expect, it } from "bun:test";
import { postPayments, postRefunds } from "../../../src/features/money/store/incoming.ts";
import { paymentRoom, staffLoad } from "../../../src/features/staff/staff.ts";
import { asRequest, booksIn, moneyDay, takingsSaying } from "../../support/books.ts";
import { sealKey } from "../../support/code-app.ts";
import { bankSays, disputed, hears } from "../../support/dispute.ts";
import { empty } from "../../support/empty.ts";
import { atWork } from "../../support/press.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// One payment, as staff read it: what it was for, where each part of it went and what became of it.
const origin = "http://localhost:5173",
  crew = { ava: "owner", noor: "money", lena: "read_only", kai: "help" } as const;
type Who = keyof typeof crew;
const people = Object.keys(crew) as Who[],
  idOf = (who: Who) => ("payments" + who).padEnd(24, "0");
let database: TestDatabase, db: TestDatabase["prisma"], here: Record<Who, Awaited<ReturnType<typeof atWork>>>;
const root = {
  auth: { baseURL: origin, secret: "test", production: false },
  staff: { sealKey },
} as unknown as App.Locals["root"];
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  for (const who of people) await db.user.create({ data: { id: idOf(who), name: who, email: who + "@example.test" } });
}, 60_000);
afterAll(async () => {
  await database?.stop();
});
beforeEach(async () => {
  await empty(db, "StaffRecord");
  here = {} as typeof here;
  for (const who of people) here[who] = await atWork(db, idOf(who), crew[who]);
});

const event = (who: Who, params: object = {}, body?: object, from = origin) =>
  ({
    params,
    url: new URL(origin),
    locals: { root, viewer: { userId: idOf(who), name: who }, staff: here[who] },
    request: new Request(origin, {
      method: body ? "POST" : "GET",
      body: body && JSON.stringify(body),
      headers: { origin: from, "content-type": "application/json" },
    }),
  }) as never;
const page = (who: Who, id: string) =>
  asRequest(db, () => staffLoad(event(who), "money_see", access => paymentRoom(access, id)));
/** Says why, to read who paid. */
async function whose(who: Who, payment: string, body: object = { why: "money" }, from?: string) {
  const { POST } = await import("../../../src/routes/api/staff/money/payments/[payment=id]/+server.ts");
  const response = await asRequest(db, async () => POST(event(who, { payment }, body, from))),
    raw = await response.text();
  return { status: response.status, ...(raw ? (JSON.parse(raw) as object) : {}) } as {
    status: number;
    [key: string]: unknown;
  };
}
/** Its row in the books. */
const paid = (payment: string) =>
  db.moneyIn.findUniqueOrThrow({ where: { paymentId: "pay-" + payment }, select: { id: true, period: true } });
const day = () => moneyDay(takingsSaying(), new Date());

it("says where each part of an extra went, and what its dispute did to that", async () => {
  const { id: dispute, payment, buyer, studio } = await disputed(db),
    { id, period } = await paid(payment);
  const sold = {
    id,
    number: "pay-" + payment,
    thing: "Hat",
    game: "A game",
    cents: 499,
    tax: 0,
    fee: 44,
    ruken: 136,
    pool: null,
    aside: false,
    studio: { id: studio, name: studio, cents: 319, month: period },
    buyer: { id: buyer, name: buyer },
  };
  expect(await page("noor", id)).toMatchObject({
    ...sold,
    back: null,
    dispute: { id: dispute, state: "open" },
    opens: true,
  });
  await hears(db, bankSays(payment, "lost"));
  const lost = await page("noor", id);
  expect(lost).toMatchObject({ ...sold, back: { kind: "dispute", studio: 319 }, dispute: { state: "lost" } });
  expect(lost.back!.month).toBe((await db.moneyBack.findFirstOrThrow({ where: { moneyInId: id } })).period);
  // The bank gave it back after all.
  await hears(db, bankSays(payment, "won"));
  expect(await page("noor", id)).toMatchObject({ ...sold, back: null, dispute: { state: "won" } });
  // Opening it is no press, so nothing is written.
  expect(await db.staffRecord.count()).toBe(0);
});

it("says what the pool got of a membership, and what whoever brought the member did", async () => {
  const { payment, cents } = await disputed(db, { kind: "membership" }),
    { id, period } = await paid(payment);
  expect(await page("ava", id)).toMatchObject({
    thing: null,
    game: null,
    cents,
    fee: 59,
    ruken: 470,
    pool: 470,
    studio: null,
    aside: false,
  });
  const fan = await booksIn(db).person("fan-studio");
  await db.studioLine.create({
    data: { kind: "fan", refId: id, makerUserId: fan, period, cents: 100, at: new Date() },
  });
  expect(await page("ava", id)).toMatchObject({ pool: 370, studio: { id: fan, name: fan, cents: 100, month: period } });
});

it("says that a refund went back, and that a year's payment waits for its last day", async () => {
  const books = booksIn(db),
    ago = (days: number) => new Date(Date.now() - days * 864e5).toISOString();
  await books.clear();
  const month = await books.charge(ago(5)),
    year = await books.charge(ago(5), { until: new Date(Date.now() + 360 * 864e5).toISOString(), cents: 9_999 });
  await books.refund(month, ago(2));
  await asRequest(db, () => postPayments(day()));
  await asRequest(db, () => postRefunds(day()));
  const [back, waits] = [await page("noor", (await paid(month)).id), await page("noor", (await paid(year)).id)];
  expect([back.back?.kind, back.back?.at, back.aside]).toEqual(["refund", expect.any(String), false]);
  expect(waits).toMatchObject({ aside: true, back: null, cents: 9_999 });
  expect(waits.cents - waits.tax - waits.fee).toBe(waits.ruken + waits.pool!);
});

it("names who paid only when there is a dispute, and otherwise once somebody says why", async () => {
  const books = booksIn(db),
    payer = "payer".padEnd(24, "0");
  await books.clear();
  const { id } = await books
    .charge(new Date(Date.now() - 5 * 864e5).toISOString(), { userId: payer })
    .then(async payment => {
      await asRequest(db, () => postPayments(day()));
      return paid(payment);
    });
  await db.user.update({ where: { id: payer }, data: { name: "Night Owl", email: "owl@secret.test" } });
  for (const who of ["noor", "lena"] as const) {
    const view = await page(who, id);
    expect(view.buyer).toEqual({ id: null, name: null });
    expect(JSON.stringify(view)).not.toMatch(/Night Owl|payer|secret/);
  }
  // Read only opens no accounts, and nobody without a money room is told that there is a payment.
  expect([
    await whose("lena", id),
    await whose("kai", id),
    await whose("noor", id, { why: "law" }),
    await whose("noor", "nopayment".padEnd(24, "0")),
  ]).toEqual(Array(4).fill({ status: 404 }));
  expect([
    (await whose("noor", id, { why: "nosy" })).status,
    (await whose("noor", id, { why: "money", more: true })).status,
    (await whose("noor", id, undefined, "https://other.test")).status,
  ]).toEqual([400, 400, 403]);
  expect(await db.staffRecord.count()).toBe(0);
  expect(await whose("noor", id)).toEqual({ status: 200, name: "Night Owl", href: "/staff/accounts/" + payer });
  expect(
    await db.staffRecord.findMany({
      select: {
        actorId: true,
        action: true,
        room: true,
        subjectKind: true,
        subjectId: true,
        why: true,
        detail: true,
        doneAlone: true,
      },
    }),
  ).toEqual([
    {
      actorId: idOf("noor"),
      action: "account.whose",
      room: "money",
      subjectKind: "account",
      subjectId: payer,
      why: "Money",
      detail: { why: "money" },
      doneAlone: false,
    },
  ]);
});

it("says nothing about who made a dispute but their name", async () => {
  const { payment, buyer } = await disputed(db, { buyer: "payer" }),
    { id } = await paid(payment);
  await db.user.update({ where: { id: buyer }, data: { email: "payer@secret.test", phoneNumber: "+13125550199" } });
  const view = await page("noor", id);
  expect(JSON.stringify(view)).not.toMatch(/secret|5550199/);
  // Read only opens no accounts, so its page has nothing to open one with.
  const read = await page("lena", id);
  expect([view.opens, view.buyer, read.opens, read.buyer]).toEqual([
    true,
    { id: buyer, name: buyer },
    false,
    { id: null, name: buyer },
  ]);
  await db.user.update({ where: { id: buyer }, data: { status: "deleted" } });
  expect((await page("noor", id)).buyer).toBeNull();
});

it("isn't there for someone with no money room, nor for a payment nobody made", async () => {
  const { payment } = await disputed(db),
    { id } = await paid(payment);
  await expect(page("kai", id)).rejects.toMatchObject({ status: 404 });
  await expect(page("noor", "nopayment".padEnd(24, "0"))).rejects.toMatchObject({ status: 404 });
});
