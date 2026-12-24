// The pool behind a request's one connection, against a real Postgres: what is asked side by side goes in one trip, and
// each still gets its own answer or its own error. Run with `pnpm test:pg`.
import { afterAll, beforeAll, beforeEach, expect, test } from "bun:test";
import pg from "pg";
import { openConnection } from "../../../src/lib/server/pool.ts";
import { farDatabase } from "../../support/far-database.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

const DATABASE = process.env.TEST_DATABASE_URL;
if (DATABASE === undefined || DATABASE === "") throw new Error("TEST_DATABASE_URL is not set; the postgres job sets it.");

const table = `pool_test_${process.pid}`;
const watcher = new pg.Client({ connectionString: DATABASE });
const kept = async () => (await watcher.query<{ n: number }>(`SELECT n FROM ${table} ORDER BY n`)).rows.map(({ n }) => n);
let far: Awaited<ReturnType<typeof farDatabase>>;

beforeAll(async () => {
  await watcher.connect();
  await watcher.query(`CREATE TABLE ${table} (n int PRIMARY KEY)`);
  far = await farDatabase(DATABASE);
});
beforeEach(() => watcher.query(`TRUNCATE ${table}`));
afterAll(async () => {
  await watcher.query(`DROP TABLE ${table}`);
  await watcher.end();
  far.stop();
});

const client = (url = far.url) =>
  new PrismaClient({ adapter: { provider: "postgres", adapterName: "@prisma/adapter-pg", connect: () => openConnection(url) } as never });
type Client = ReturnType<typeof client>;
const using = async (work: (db: Client) => Promise<void>) => {
  const db = client();
  try {
    await db.$queryRaw`SELECT 1`;
    await work(db);
  } finally {
    await db.$disconnect();
  }
};
const ask = async (db: Pick<Client, "$queryRawUnsafe">, n: number) => (await db.$queryRawUnsafe<{ n: number }[]>(`SELECT ${n} AS n`))[0]?.n;
const add = (db: Pick<Client, "$executeRawUnsafe">, n: number) => db.$executeRawUnsafe(`INSERT INTO ${table} VALUES (${n})`);

test("asks side by side in one trip and one after another in one each", () => using(async (db) => {
  let answers: unknown;
  expect(await far.during(async () => { answers = await Promise.all([1, 2, 3, 4, 5].map((n) => ask(db, n))); })).toBe(1);
  expect(answers).toEqual([1, 2, 3, 4, 5]);
  expect(await far.during(async () => { await ask(db, 1); await ask(db, 2); })).toBe(2);
}));

test("fails only the query that is wrong, and answers the next one", () => using(async (db) => {
  const answers = await Promise.allSettled([ask(db, 1), db.$queryRawUnsafe("SELECT 1 / 0"), ask(db, 3)]);
  expect(answers.map(({ status }) => status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  expect(await ask(db, 4)).toBe(4);
}));

test("keeps what is asked beside a transaction out of it", () => using(async (db) => {
  const undone = db.$transaction(async (tx) => {
    await add(tx, 1);
    await ask(tx, 0);
    throw new Error("changed my mind");
  });
  await Promise.all([expect(undone).rejects.toThrow("changed my mind"), add(db, 2), ask(db, 0).then(() => add(db, 3))]);
  expect(await kept()).toEqual([2, 3]);
}));

test("fails what a broken connection was asked, and opens another", () => using(async (db) => {
  const [{ pid }] = await db.$queryRaw<[{ pid: number }]>`SELECT pg_backend_pid() AS pid`;
  // Prisma asks only when it is waited for, so the sleep is waited for first.
  const asleep = Promise.allSettled([db.$queryRaw`SELECT 1 FROM pg_sleep(20)`.then(() => {}), ask(db, 2)]);
  await Bun.sleep(100);
  await watcher.query("SELECT pg_terminate_backend($1)", [pid]);
  expect((await asleep).map(({ status }) => status)).toEqual(["rejected", "rejected"]);
  expect(await ask(db, 3)).toBe(3);
}));

test("fails everything asked of a database that isn't there", async () => {
  const db = client("postgresql://nobody@127.0.0.1:1/none");
  const answers = await Promise.allSettled([ask(db, 1), ask(db, 2)]);
  expect(answers.map(({ status }) => status)).toEqual(["rejected", "rejected"]);
  await db.$disconnect();
});
