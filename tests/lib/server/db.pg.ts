// The request's database against a real Postgres (CI's postgres job; TEST_DATABASE_URL): each request's connection is
// open while it runs and closed once it ends, failed or not, so no request leaves a connection behind (spec slice 1,
// edge case "leaving mid-request"). Run with `pnpm test:pg`.
import { afterAll, describe, expect, it } from "bun:test";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { createSharedClient, databasePerRequest, prisma } from "../../../src/lib/server/db.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "") throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

// Each run marks its connections with a name of its own, so the count sees only this test's.
const NAME = `ruken-db-test-${process.pid}`;
const marked = `${DATABASE}${DATABASE.includes("?") ? "&" : "?"}application_name=${NAME}`;

const watcher = new pg.Client({ connectionString: DATABASE });
await watcher.connect();
afterAll(() => watcher.end());
const openConnections = async () =>
  Number((await watcher.query("SELECT count(*) FROM pg_stat_activity WHERE application_name = $1", [NAME])).rows[0].count);

const client = createSharedClient(() => new PrismaPg({ connectionString: marked, max: 1 }).connect(), PrismaClient as never);
const handle = databasePerRequest(() => client);
const request = (work: () => Promise<unknown>) =>
  handle({ event: {} as never, resolve: (async () => new Response(JSON.stringify(await work()))) as never }) as Promise<Response>;

describe("the request's database, on Postgres", () => {
  it("answers SELECT 1 with the connection open, and closes it when the request ends", async () => {
    let openWhileRunning = -1;
    await request(async () => {
      await prisma().$queryRaw`SELECT 1`;
      openWhileRunning = await openConnections();
      return "ok";
    });
    expect(openWhileRunning).toBe(1);
    expect(await openConnections()).toBe(0);
  });

  it("closes the connection of a request that fails", async () => {
    const failing = request(async () => {
      await prisma().$queryRaw`SELECT 1`;
      throw new Error("the page broke");
    });
    expect(failing).rejects.toThrow("the page broke");
    await failing.catch(() => {});
    expect(await openConnections()).toBe(0);
  });

  it("serves requests side by side, each on its own connection", async () => {
    const answers = await Promise.all(
      [1, 2, 3].map((n) => request(async () => (await prisma().$queryRawUnsafe<{ n: number }[]>(`SELECT ${n} AS n`))[0]?.n)),
    );
    expect(await Promise.all(answers.map((answer) => answer.json()))).toEqual([1, 2, 3]);
    expect(await openConnections()).toBe(0);
  });
});
