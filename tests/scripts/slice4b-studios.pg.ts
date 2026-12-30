// The migration behind studios with a team, rehearsed on databases of its own: it only creates three tables, keeps each rule of a team, and
// its rollback refuses while a studio exists and puts an empty database back exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { audit, fingerprint, oneByOne, statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice4b_studios"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_studios.sql", "utf8");
const TABLES = ["Studio", "StudioMember", "StudioInvite"];

const people = `INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['fern','frog','mia','jo']) AS id;`;
const studio = (id = "fern") => `INSERT INTO "Studio" ("userId","startedAt") VALUES ('${id}',now());`;
const member = (who = "mia", at = "fern", working = true) =>
  `INSERT INTO "StudioMember" ("studioId","userId",role,"joinedAt",working) VALUES ('${at}','${who}','owner',now(),${working});`;
const invite = (who = "jo", by = "mia", id = "i") =>
  `INSERT INTO "StudioInvite" (id,"studioId","userId",role,"byId",at) VALUES ('${id}','fern','${who}','numbers','${by}',now());`;

it("only creates, and its rollback locks, checks and then drops", () => {
  expect(() => audit(sql(unit))).not.toThrow();
  const back = statementsOf(rollback);
  expect(back.filter(statement => !statement.startsWith("DO $$"))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "Studio", "StudioMember", "StudioInvite" IN ACCESS EXCLUSIVE MODE',
    'DROP TABLE "StudioInvite"',
    'DROP TABLE "StudioMember"',
    'DROP TABLE "Studio"',
    'DROP TYPE "StudioRole"',
    "COMMIT",
  ]);
  expect(back[3]).toStartWith("DO $$");
});

it("adds the teams and nothing else, keeps each rule, refuses to drop a studio, restores an empty database exactly and applies again", async () => {
  const name = `ruken_slice4b_studios_${crypto.randomUUID().replaceAll("-", "")}`,
    address = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: address }),
    second = new pg.Client({ connectionString: address });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    await second.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(people);
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing. Once the lock is gone it goes in.
    await second.query(`BEGIN; LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));

    const forward = await whole(db);
    expect(forward.tables.map(table => table.tablename as string).sort()).toEqual(
      [...before.tables.map(table => table.tablename as string), ...TABLES].sort(),
    );
    expect(forward.functions).toEqual(before.functions);
    expect(await fingerprint(db, TABLES)).toEqual(before.tables);

    await undone(db, studio() + member() + member("jo", "fern", false) + invite("frog"));
    for (const [bad, constraint] of [
      [studio() + member("fern"), "StudioMember_self_check"],
      [studio() + member() + member(), "StudioMember_pkey"],
      [studio() + studio("frog") + member() + member("mia", "frog"), "StudioMember_working_key"],
      [member(), "StudioMember_studioId_fkey"],
      [studio() + invite("fern"), "StudioInvite_self_check"],
      [studio() + invite("mia"), "StudioInvite_self_check"],
      [studio() + invite() + invite("jo", "mia", "two"), "StudioInvite_studioId_userId_key"],
      [studio() + member() + `DELETE FROM "Studio";`, "StudioMember_studioId_fkey"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });

    // The rollback refuses a studio, as one query and as `psql -f` sends it.
    await db.query(studio());
    const populated = await whole(db);
    await expect(undone(db, rollback)).rejects.toThrow("slice4b rollback refused");
    expect((await oneByOne(db, rollback))[0]).toStartWith("slice4b rollback refused");
    expect(await whole(db)).toEqual(populated);
    await db.query(`DELETE FROM "Studio"`);
    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await whole(db)).toEqual(before);

    // It goes in again, and the Prisma schema agrees with the SQL.
    await db.query(sql(unit));
    expect(await whole(db)).toEqual(forward);
    for (const folder of folders) if (folder > unit) await db.query(sql(folder));
    execFileSync(
      "pnpm",
      ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
      {
        env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: address, DIRECT_DATABASE_URL: address },
      },
    );
  } finally {
    await Promise.allSettled([db.end(), second.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
