// The migration behind "What we tell you about", rehearsed on a database of its own: it adds two tables, and its rollback takes them out again
// and leaves everything else exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
const unit = folders.find(folder => folder.endsWith("_player_notices"))!;
const rollback = readFileSync("tests/scripts/rollback/player_notices.sql", "utf8");

it("only adds two tables, and its rollback only drops them", () => {
  expect(
    statementsOf(sql(unit)).map(statement =>
      statement.replace(/\s+/g, " ").replace(/^(CREATE TABLE "\w+"|ALTER TABLE "\w+" ADD CONSTRAINT).*/, "$1"),
    ),
  ).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'CREATE TABLE "PlayerNotices"',
    'ALTER TABLE "PlayerNotices" ADD CONSTRAINT',
    'CREATE TABLE "GameOut"',
    'ALTER TABLE "GameOut" ADD CONSTRAINT',
    "COMMIT",
  ]);
  expect(statementsOf(rollback)).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'DROP TABLE "GameOut"',
    'DROP TABLE "PlayerNotices"',
    "COMMIT",
  ]);
});

it("goes in, starts everyone with both on, and comes out again without a trace", async () => {
  const name = `ruken_player_notices_${crypto.randomUUID().replaceAll("-", "")}`,
    address = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: address });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(
      `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('mia','Mia','mia@test.ruken.invalid',now())`,
    );
    const before = await whole(db),
      row = `INSERT INTO "PlayerNotices" ("userId") VALUES ('mia');`;
    await db.query(sql(unit));
    await undone(
      db,
      row + `DO $$ BEGIN ASSERT (SELECT playtest AND wishlist AND "toldAt" IS NULL FROM "PlayerNotices"); END $$;`,
    );
    await expect(undone(db, row + row)).rejects.toMatchObject({ constraint: "PlayerNotices_pkey" });
    await expect(undone(db, row + `DELETE FROM "User" WHERE id = 'mia';`)).rejects.toMatchObject({
      code: expect.stringMatching(/^23/),
    });
    const forward = await whole(db);
    await db.query(row);
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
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
    await Promise.allSettled([db.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
