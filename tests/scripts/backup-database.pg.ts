// The nightly copy of the database (scripts/backup-database.ts), made from one database and put back into another, as the
// workflow does every night.
import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync, spawnSync } from "node:child_process";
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
/**
 * `pg_dump` refuses a database that is newer than itself, and an older one can't take back all that a newer `pg_restore` says. So where
 * this machine's are of another version than the database, they come from the database's own image, as they do every night.
 */
async function programsFor(client: pg.Client) {
  const { rows } = await client.query<{ server_version_num: string }>("SHOW server_version_num"),
    version = Math.floor(Number(rows[0]!.server_version_num) / 10_000),
    here = spawnSync("pg_dump", ["--version"], { encoding: "utf8" }).stdout ?? "",
    passed = ["HOST", "PORT", "USER", "PASSWORD", "DATABASE", "SSLMODE"].map(name => "-e PG" + name).join(" "),
    first = here.includes(` ${version}.`) ? "" : `docker run --rm -i --network host ${passed} postgres:${version} `;
  return { dump: first + "pg_dump", restore: first + "pg_restore" };
}
let programs: Awaited<ReturnType<typeof programsFor>>;

beforeAll(async () => {
  await admin.connect();
  programs = await programsFor(admin);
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
  const [name, ...first] = programs.restore.split(" ");
  expect(execFileSync(name!, [...first, "--list"], { input: readFileSync(file), encoding: "utf8" })).toContain(
    "TABLE DATA public User",
  );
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
