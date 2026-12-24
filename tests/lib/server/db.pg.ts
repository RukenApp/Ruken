// The request's database against a real Postgres (CI's postgres job; TEST_DATABASE_URL): each request's connection is
// open while it runs and closed once it ends, failed or not, so no request leaves a connection behind (spec slice 1,
// edge case "leaving mid-request"). Run with `pnpm test:pg`.
import { afterAll, describe, expect, it } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { createSharedClient, databasePerRequest, poolOptions, prisma } from "../../../src/lib/server/db.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "") throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

// Each run marks its connections with a name of its own, so the count sees only this test's.
const NAME = `ruken-db-test-${process.pid}`;
const marked = `${DATABASE}${DATABASE.includes("?") ? "&" : "?"}application_name=${NAME}`;

const watcher = new pg.Client({ connectionString: DATABASE });
await watcher.connect();
afterAll(() => watcher.end());
const countConnections = async () =>
  Number((await watcher.query("SELECT count(*) FROM pg_stat_activity WHERE application_name = $1", [NAME])).rows[0].count);
// The connections still open once Postgres has caught up. A closed connection's server process ends a moment after the
// client lets go, so the count is read again until it reaches `expected` or the wait budget ends.
const openConnections = async (expected = 0) => {
  const until = Date.now() + WAIT_BUDGET_MS;
  let count = await countConnections();
  while (count !== expected && Date.now() < until) {
    count = await countConnections();
  }
  return count;
};

const client = createSharedClient(() => new PrismaPg(poolOptions(marked)).connect(), PrismaClient as never);
// What the Worker finishes after the answer has gone (its waitUntil): the closes, awaited before each count.
let after: Promise<unknown>[] = [];
const closing = async () => {
  await Promise.all(after);
  after = [];
};
const handle = databasePerRequest(
  () => client,
  (work) => after.push(work),
);
const request = (work: () => Promise<unknown>) =>
  handle({ event: {} as never, resolve: (async () => new Response(JSON.stringify(await work()))) as never }) as Promise<Response>;

describe("the request's database, on Postgres", () => {
  it("answers SELECT 1 with the connection open, and closes it when the request ends", async () => {
    let openWhileRunning = -1;
    await request(async () => {
      await prisma().$queryRaw`SELECT 1`;
      openWhileRunning = await openConnections(1);
      return "ok";
    });
    expect(openWhileRunning).toBe(1);
    await closing();
    expect(await openConnections()).toBe(0);
  }, WAIT_BUDGET_MS * 3);

  it("closes the connection of a request that fails", async () => {
    const failing = request(async () => {
      await prisma().$queryRaw`SELECT 1`;
      throw new Error("the page broke");
    });
    expect(failing).rejects.toThrow("the page broke");
    await failing.catch(() => {});
    await closing();
    expect(await openConnections()).toBe(0);
  }, WAIT_BUDGET_MS * 3);

  it("serves requests side by side, each on its own connection", async () => {
    const answers = await Promise.all(
      [1, 2, 3].map((n) => request(async () => (await prisma().$queryRawUnsafe<{ n: number }[]>(`SELECT ${n} AS n`))[0]?.n)),
    );
    expect(await Promise.all(answers.map((answer) => answer.json()))).toEqual([1, 2, 3]);
    await closing();
    expect(await openConnections()).toBe(0);
  }, WAIT_BUDGET_MS * 3);

  it("asks side by side over at most five connections, and closes them all when the request ends", async () => {
    let openWhileRunning = -1;
    await request(async () => {
      const asked = Promise.all(Array.from({ length: 8 }, () => prisma().$queryRaw`SELECT 1 FROM pg_sleep(0.5)`.then(() => {})));
      openWhileRunning = await openConnections(5);
      await asked;
      return "ok";
    });
    expect(openWhileRunning).toBe(5);
    await closing();
    expect(await openConnections()).toBe(0);
  }, WAIT_BUDGET_MS * 3);

  it("answers at once when the page gives up on a query that is still running, and closes it after", async () => {
    const asked = Date.now();
    const answer = await request(async () => {
      // As /health does at the budget: the query keeps running, the page answers without it.
      void prisma().$queryRaw`SELECT pg_sleep(2)`.catch(() => {});
      return "gave up";
    });
    expect(await answer.json()).toBe("gave up");
    expect(Date.now() - asked).toBeLessThan(1_000);
    await closing();
    expect(await openConnections()).toBe(0);
  }, WAIT_BUDGET_MS * 3);
});
