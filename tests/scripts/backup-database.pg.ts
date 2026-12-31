// The nightly copy of the database (scripts/backup-database.ts), made from one database and put back into another, as the
// workflow does every night.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import pg from "pg";
import { backUp, contents, differences } from "../../scripts/backup-database.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const tag = crypto.randomUUID().replaceAll("-", ""),
  names = [`ruken_live_${tag}`, `ruken_back_${tag}`, `ruken_other_${tag}`],
  [live, back, other] = names.map(name => new URL("/" + name, database).href) as [string, string, string],
  folder = mkdtempSync(join(tmpdir(), "ruken-backup-")),
  file = join(folder, "copy.dump");
const admin = new pg.Client({ connectionString: database }),
  db = new pg.Client({ connectionString: live });
/** `pg_dump` refuses a database that is newer than itself, so the test needs one that isn't older. */
const programs = { dump: process.env.PG_DUMP ?? "pg_dump", restore: process.env.PG_RESTORE ?? "pg_restore" };

beforeAll(async () => {
  await admin.connect();
  for (const name of names) await admin.query(`CREATE DATABASE "${name}"`);
  await db.connect();
  for (const migration of readdirSync("prisma/migrations")
    .filter(name => /^\d/.test(name))
    .sort())
    await db.query(readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8"));
  await db.query(
    `INSERT INTO "User" (id,name,email,"updatedAt") SELECT 'u' || n, 'Zoë ' || n, n || '@test.ruken.invalid', now() FROM generate_series(1, 500) n`,
  );
}, 120_000);
afterAll(async () => {
  await db.end();
  for (const name of names) await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await admin.end();
  rmSync(folder, { recursive: true });
});

it("takes a copy that comes back the same, and never writes to the database it copies", async () => {
  const before = await contents(db),
    { tables, bytes } = await backUp(live, back, file, programs);
  expect(tables).toBeGreaterThan(50);
  expect(bytes).toBeGreaterThan(10_000);
  expect(differences(before, await contents(db))).toEqual([]);
  expect(execFileSync(programs.restore, ["--list", file], { encoding: "utf8" })).toContain("TABLE DATA public User");
}, 120_000);

it("notices one changed letter, and a table that is missing", async () => {
  const before = await contents(db);
  await db.query(`UPDATE "User" SET name = 'Zoe 7' WHERE id = 'u7'`);
  expect(differences(before, await contents(db))).toEqual(['public."User"']);
  before.delete('public."User"');
  expect(differences(before, await contents(db))).toEqual(['public."User"']);
});

it("refuses to try a copy anywhere but in an empty database on this machine", async () => {
  await expect(backUp(live, "postgres://x:y@db.example.test/live", file, programs)).rejects.toThrow("on this machine");
  await expect(backUp(live, back, file, programs)).rejects.toThrow("isn't empty");
  await expect(backUp(other, other, file, programs)).rejects.toThrow("has no tables");
});
