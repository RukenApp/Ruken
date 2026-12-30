import { afterAll, beforeAll, expect, it, spyOn } from "bun:test";
import { readdirSync } from "node:fs";
import { startOf } from "../../../src/features/money/calendar.ts";
import { FANS_SINCE } from "../../../src/features/money/fans.ts";
import { payHour, runMoneyDay } from "../../../src/features/money/money.ts";
import { SHARES_SINCE } from "../../../src/features/money/shares.ts";
import { shellOf, staffLoad } from "../../../src/features/staff/staff.ts";
import { asRequest, booksIn } from "../../support/books.ts";
import { listed, owing, payee } from "../../support/payday.ts";
import { atWork } from "../../support/press.ts";
import { aStatement } from "../../support/statement.ts";
import { TestClock } from "../../support/test-clock.ts";
import { startTestDatabase, type TestDatabase } from "../accounts/database.ts";

// Money in production, all of it at once: every address on disk that has to do with it, asked by an Owner with a studio, over books that hold
// something. And money in a preview, from a payment to someone's pay. Neither asks anyone outside Ruken for anything.
const origin = "https://test.ruken.invalid",
  jobSecret = "the jobs' secret",
  owner = "shutowner";
const rootOf = (production: boolean) =>
  ({
    auth: { production, baseURL: origin, secret: "test-secret-long-enough-for-better-auth" },
    jobs: { secret: jobSecret },
    staff: { sealKey: new Uint8Array(32) },
    texter: { send: noText, sendCode: noText },
  }) as unknown as App.Locals["root"];
const noText = () => {
  throw new Error("A text was sent");
};

let database: TestDatabase,
  db: TestDatabase["prisma"],
  books: ReturnType<typeof booksIn>,
  staff: Awaited<ReturnType<typeof atWork>>;
const sent = spyOn(globalThis, "fetch");
beforeAll(async () => {
  database = await startTestDatabase();
  db = database.prisma;
  books = booksIn(db);
  await books.person(owner);
  staff = await atWork(db, owner, "owner");
  sent.mockImplementation((() => {
    throw new Error("no request may leave");
  }) as never);
}, 60_000);
afterAll(async () => {
  sent.mockRestore();
  await database?.stop();
});

/** Every page and command about money, and both of its jobs, as they are on disk. */
const FILES = readdirSync("src/routes", { recursive: true, encoding: "utf8" })
  .map(path => path.replaceAll("\\", "/"))
  .filter(path => /(?:^|\/)(?:money(?:-held)?|payouts)\/(?:.*\/)?\+(?:page\.server|server)\.ts$/.test(path))
  .sort();
/** These stay shut for as long as nobody can be paid. The others open on one of the owner's two dates, for shares or for Bring a fan. */
const NEEDS_PAY =
  /^(?:staff|api\/staff)\/|^studio\/money\/(?:statements|pay|tax)\/|^api\/money\/(?:sure|pay|tax)\/|^api\/v1\/money\/(?:statements|questions)\//;
const PARAMS: Record<string, string> = {
  handle: "@pixelfern",
  month: "2026-11",
  ask: "a".repeat(24),
  dispute: "a".repeat(24),
  hold: "a".repeat(24),
  run: "a".repeat(24),
  payout: "a".repeat(24),
  payment: "a".repeat(24),
  question: "a".repeat(24),
  id: owner,
};

const eventAt = (path: string, method: string, production: boolean) => {
  const url = new URL("/" + path.slice(0, path.lastIndexOf("/")), origin);
  const headers = { origin, "content-type": "application/json", authorization: "Bearer " + jobSecret };
  // Only what the address has: another part of an address can be refused before money is asked about.
  const params = Object.fromEntries([...path.matchAll(/\[(\w+)/g)].map(([, name]) => [name, PARAMS[name!]]));
  return {
    url,
    params,
    request: new Request(
      url,
      method === "GET" || method === "load" ? { headers } : { method, headers, body: '{"answer":"yes"}' },
    ),
    cookies: { get: () => undefined },
    setHeaders: () => {},
    depends: () => {},
    getClientAddress: () => "192.0.2.1",
    parent: async () => ({ languages: ["en"] }),
    locals: {
      root: rootOf(production),
      viewer: { userId: owner, name: owner, sessionId: owner + "-member", ageBand: "adult" },
      held: null,
      staff,
    },
  } as never;
};
/** What an address answers. Kit turns what a load throws into the answer, and this reads it the same way. */
async function visit(path: string, method: string, handler: (event: never) => unknown, production = true) {
  return asRequest(db, async () => {
    try {
      const said = await handler(eventAt(path, method, production));
      return said instanceof Response
        ? { status: said.status, body: await said.text() }
        : { status: 200, body: JSON.stringify(said) };
    } catch (cause) {
      const { status } = cause as { status?: number };
      if (!status) throw cause;
      return { status, body: "" };
    }
  });
}
/** How many rows each table has. */
const rows = () => db.$queryRaw<{ name: string; count: string }[]>`
  SELECT table_name::text AS name, (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I', table_name), false, true, '')))[1]::text AS count
  FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`;

it("has no money in production: every page and command answers 404, both jobs are idle, and nothing is written", async () => {
  await owing(db, [owner, 9000], ["friend", 5000]);
  await books.sale(await books.game(owner), owner, "2026-11-06T12:00:00Z");
  await books.charge("2026-11-07T12:00:00Z");
  await listed(db, "nobody");
  // A real one of the reader's own, so what answers 404 is that money is shut, and not that there is no such statement.
  PARAMS.statement = await aStatement(db, { maker: owner, period: "2026-01" });
  const before = await rows();
  const open: boolean = SHARES_SINCE !== null || FANS_SINCE !== null;
  let asked = 0;
  for (const path of FILES) {
    const route = (await import(`../../../src/routes/${path}`)) as Record<string, (event: never) => unknown>;
    expect(route, path).not.toHaveProperty("actions");
    for (const method of ["load", "GET", "POST", "PUT", "PATCH", "DELETE"])
      if (route[method]) {
        const said = await visit(path, method, route[method]);
        if (path.startsWith("jobs/")) expect(said, path).toEqual({ status: 200, body: '{"idle":true}' });
        else if (!open || NEEDS_PAY.test(path)) expect(said.status, `${method} ${path}`).toBe(404);
        asked++;
      }
  }
  // The same id opens the page and the file in a preview.
  const written = FILES.filter(path => path.startsWith("studio/") && path.includes("[statement"));
  expect(written).toHaveLength(2);
  for (const path of written) {
    const route = (await import(`../../../src/routes/${path}`)) as Record<string, (event: never) => unknown>,
      method = route.load ? "load" : "GET",
      said = await visit(path, method, route[method]!, false);
    expect([said.status, said.body.includes("Counted twice")], path).toEqual([200, true]);
  }
  // Someone who moves the folders finds this test looking at nothing.
  expect(asked).toBeGreaterThan(40);
  if (!open) expect(await rows()).toEqual(before);
  expect(sent).not.toHaveBeenCalled();
});

it("names no money room to anyone on staff in production, and both in a preview", async () => {
  const pages = ["/staff/desk", "/staff/money", "/staff/money-held"];
  const listedRooms = async (production: boolean) =>
    (
      await asRequest(db, async () =>
        staffLoad(eventAt("staff/desk/+page.server.ts", "load", production), "every_job", shellOf(pages)),
      )
    ).rooms
      .map(({ href }) => href)
      .sort();
  expect([await listedRooms(true), await listedRooms(false)]).toEqual([["/staff/desk"], pages]);
});

it("asks nobody outside Ruken in a preview, from a payment to someone's pay", async () => {
  await books.clear();
  const maker = await books.person();
  await books.sale(await books.game(maker), maker, "2027-03-05T12:00:00Z");
  await books.refund(await books.charge("2027-03-05T12:00:00Z"), "2027-03-06T12:00:00Z");
  expect(await asRequest(db, () => runMoneyDay(rootOf(false), new TestClock("2027-03-08T09:17:00Z")))).toMatchObject({
    did: { payments: { posted: 2 }, refunds: { posted: 1 } },
    failed: [],
  });

  await payee(db, "wren");
  await owing(db, ["wren", 9000]);
  const { askId, runId, day } = await listed(db, "nobody"),
    at = new Date();
  await db.staffAsk.update({ where: { id: askId }, data: { answer: "yes", answeredById: "someone", answeredAt: at } });
  await db.payRun.update({ where: { id: runId }, data: { state: "approved", approvedAt: at } });
  // Last month's payday can still be to come. The list goes from its own day on, and what became of a payout is asked an hour later.
  const clock = new TestClock(new Date(Math.max(+at, +startOf(day) + 12 * 3600_000)).toISOString());
  expect(await asRequest(db, () => payHour(rootOf(false), clock))).toMatchObject({
    did: { sends: { sent: 1 } },
    failed: [],
  });
  clock.advance({ hours: 1 });
  expect(await asRequest(db, () => payHour(rootOf(false), clock))).toMatchObject({ failed: [] });
  expect(await db.payout.findFirstOrThrow({ where: { runId } })).toMatchObject({ state: "paid", sentCents: 9000 });
  expect(sent).not.toHaveBeenCalled();
});
