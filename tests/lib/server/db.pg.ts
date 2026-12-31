// The request's database against a real Postgres (CI's postgres job; TEST_DATABASE_URL): each request's connection is
// open while it runs and closed once it ends, failed or not, so no request leaves a connection behind (spec slice 1,
// edge case "leaving mid-request"). Run with `pnpm test:pg`.
import { afterAll, describe, expect, it } from "bun:test";
import { createServer, connect, type AddressInfo } from "node:net";
import pg from "pg";
import { WAIT_BUDGET_MS } from "../../../src/lib/machines/budget.ts";
import { createSharedClient, databasePerRequest, prisma } from "../../../src/lib/server/db.ts";
import { connectRequest } from "../../../src/lib/server/pool.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "")
  throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

// Each run marks its connections with a name of its own, so the count sees only this test's.
const NAME = `ruken-db-test-${process.pid}`;
const marked = `${DATABASE}${DATABASE.includes("?") ? "&" : "?"}application_name=${NAME}`;

const watcher = new pg.Client({ connectionString: DATABASE });
await watcher.connect();
afterAll(() => watcher.end());
const countConnections = async () =>
  Number(
    (await watcher.query("SELECT count(*) FROM pg_stat_activity WHERE application_name = $1", [NAME])).rows[0].count,
  );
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

let address = marked;
const reports: string[] = [];
const client = createSharedClient(
  () => connectRequest(address, why => reports.push(why.message)),
  PrismaClient as never,
);
// What the Worker finishes after the answer has gone (its waitUntil): the closes, awaited before each count.
let after: Promise<unknown>[] = [];
const closing = async () => {
  await Promise.all(after);
  after = [];
};
const handle = databasePerRequest(
  () => client,
  work => after.push(work),
);
const request = (work: () => Promise<unknown>) =>
  handle({
    event: {} as never,
    resolve: (async () => new Response(JSON.stringify(await work()))) as never,
  }) as Promise<Response>;

describe("the request's database, on Postgres", () => {
  it(
    "answers SELECT 1 with the connection open, and closes it when the request ends",
    async () => {
      let openWhileRunning = -1;
      await request(async () => {
        await prisma().$queryRaw`SELECT 1`;
        openWhileRunning = await openConnections(1);
        return "ok";
      });
      expect(openWhileRunning).toBe(1);
      await closing();
      expect(await openConnections()).toBe(0);
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "closes the connection of a request that fails",
    async () => {
      const failing = request(async () => {
        await prisma().$queryRaw`SELECT 1`;
        throw new Error("the page broke");
      });
      expect(failing).rejects.toThrow("the page broke");
      await failing.catch(() => {});
      await closing();
      expect(await openConnections()).toBe(0);
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "serves requests side by side, each on its own connection",
    async () => {
      const answers = await Promise.all(
        [1, 2, 3].map(n =>
          request(async () => (await prisma().$queryRawUnsafe<{ n: number }[]>(`SELECT ${n} AS n`))[0]?.n),
        ),
      );
      expect(await Promise.all(answers.map(answer => answer.json()))).toEqual([1, 2, 3]);
      await closing();
      expect(await openConnections()).toBe(0);
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "asks side by side over at most four connections, and closes them all when the request ends",
    async () => {
      let openWhileRunning = -1;
      await request(async () => {
        const asked = Promise.all(
          Array.from({ length: 8 }, () => prisma().$queryRaw`SELECT 1 FROM pg_sleep(0.5)`.then(() => {})),
        );
        openWhileRunning = await openConnections(4);
        await asked;
        return "ok";
      });
      expect(openWhileRunning).toBe(4);
      await closing();
      expect(await openConnections()).toBe(0);
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "answers at once when the page gives up on a query that is still running, and closes it after",
    async () => {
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
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "keeps a transaction and its settings on one connection, beside other queries",
    async () => {
      const zone = async (db: Pick<PrismaClient, "$queryRaw">) =>
        (await db.$queryRaw<{ zone: string }[]>`SELECT current_setting('TimeZone') AS zone, pg_sleep(0.05)::text`)[0]!
          .zone;
      const answer = await request(async () => {
        const before = await zone(prisma());
        const inside = prisma().$transaction(async tx => {
          await tx.$executeRaw`SET LOCAL TIME ZONE 'Asia/Tokyo'`;
          return [await zone(tx), await zone(tx)];
        });
        const beside = await Promise.all(Array.from({ length: 6 }, () => zone(prisma())));
        const settled = await inside;
        const after = await Promise.all(Array.from({ length: 6 }, () => zone(prisma())));
        return {
          inside: settled,
          outside: [...new Set([before, ...beside, ...after])].length,
          tokyo: [before, ...beside, ...after].includes("Asia/Tokyo"),
        };
      });
      expect(await answer.json()).toEqual({ inside: ["Asia/Tokyo", "Asia/Tokyo"], outside: 1, tokyo: false });
      await closing();
      expect(await openConnections()).toBe(0);
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "undoes a transaction with a step that got no answer, whatever the request keeps after it",
    async () => {
      await watcher.query("CREATE TABLE IF NOT EXISTS left_open (said text)");
      const short = databasePerRequest(
        () => client,
        work => after.push(work),
        true,
        300,
      );
      const say = (db: Pick<PrismaClient, "$executeRaw">, said: string) =>
        db.$executeRaw`INSERT INTO left_open VALUES (${said})`;
      try {
        await short({
          event: {} as never,
          resolve: async () => {
            const undone = prisma().$transaction(
              async tx => {
                await say(tx, "undone");
                await tx.$queryRaw`SELECT 1 FROM pg_sleep(0.6)`;
              },
              { timeout: 60_000 },
            );
            await expect(undone).rejects.toThrow("no answer");
            await prisma().$queryRaw`SELECT 1`;
            // By now the slow step has ended, and its connection would be free for this one.
            await Bun.sleep(600);
            for (const said of ["one", "two", "three", "four"]) await prisma().$transaction(tx => say(tx, said));
            return new Response();
          },
        });
        await closing();
        expect((await watcher.query("SELECT said FROM left_open")).rows.map(row => row.said as string)).toEqual([
          "one",
          "two",
          "three",
          "four",
        ]);
        expect(await openConnections()).toBe(0);
      } finally {
        await watcher.query("DROP TABLE left_open");
      }
    },
    WAIT_BUDGET_MS * 3,
  );

  it(
    "answers everything when one connection opens and is then silent",
    async () => {
      const near = new URL(marked);
      let opened = 0;
      // The third connection reaches nobody.
      const road = createServer(app => {
        if (++opened === 3) return void app.on("error", () => {}).resume();
        const database = connect(Number(near.port || 5432), near.hostname);
        for (const socket of [app, database])
          socket.on("error", () => {
            app.destroy();
            database.destroy();
          });
        app.pipe(database).pipe(app);
      });
      await new Promise<void>(resolve => road.listen(0, "127.0.0.1", resolve));
      const far = new URL(marked);
      far.hostname = "127.0.0.1";
      far.port = String((road.address() as AddressInfo).port);
      address = far.href;
      try {
        const asked = Date.now();
        const answer = await request(async () => {
          await prisma().$queryRaw`SELECT 1`;
          return Promise.all(
            [1, 2, 3].map(async n => (await prisma().$queryRawUnsafe<{ n: number }[]>(`SELECT ${n} AS n`))[0]!.n),
          );
        });
        expect(await answer.json()).toEqual([1, 2, 3]);
        expect(Date.now() - asked).toBeLessThan(WAIT_BUDGET_MS);
        expect(opened).toBe(3);
        expect(reports).toEqual([]);
        await closing();
        // Said once, though the page was served.
        expect(reports).toEqual([`It was still opening after ${WAIT_BUDGET_MS / 1000} seconds.`]);
        expect(await openConnections()).toBe(0);
      } finally {
        address = marked;
        road.close();
      }
    },
    WAIT_BUDGET_MS * 3,
  );
});
