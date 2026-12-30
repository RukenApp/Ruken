// The migration behind "Can edit" and an Owner's OK, rehearsed on databases of its own: it adds two columns and two tables, keeps each rule,
// says nothing to the older Worker, and its rollback takes them out again and leaves everything else exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { statementsOf, undone, unnumbered, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice4b_owners_ok"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_owners_ok.sql", "utf8");

const people = `INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['fern','mia','jo']) AS id;
  INSERT INTO "Studio" ("userId","startedAt") VALUES ('fern',now());
  INSERT INTO "StudioMember" ("studioId","userId",role,"joinedAt",working) VALUES ('fern','mia','owner',now(),true),('fern','jo','numbers',now(),true);
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','abcdefghij','moss-run','fern','Moss Run',now());`;
const ask = (id = "a", more = "") =>
  `INSERT INTO "OwnerAsk" (id,"gameId","byId",at) VALUES ('${id}','g','jo',now());` + more;
const edit = `INSERT INTO "GameEdit" ("gameId",part,"byId",at) VALUES ('g','about','jo',now());`;

it("only adds: two columns with a value for every row there is, two tables, and what holds them", () => {
  const kinds = statementsOf(sql(unit)).map(statement =>
    statement
      .replace(/\s+/g, " ")
      .replace(/^(CREATE TABLE "\w+").*/, "$1")
      .replace(/^(CREATE (?:UNIQUE )?INDEX).*/, "$1")
      .replace(/^(ALTER TABLE "\w+" ADD (?:CONSTRAINT)).*/, "$1"),
  );
  expect(kinds.filter(kind => !kind.startsWith("CREATE") && !kind.endsWith("ADD CONSTRAINT"))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'ALTER TABLE "StudioInvite" ADD COLUMN "edits" BOOLEAN NOT NULL DEFAULT false',
    'ALTER TABLE "StudioMember" ADD COLUMN "edits" BOOLEAN NOT NULL DEFAULT false',
    "COMMIT",
  ]);
  expect(kinds.filter(kind => kind.startsWith("CREATE TABLE"))).toEqual([
    'CREATE TABLE "GameEdit"',
    'CREATE TABLE "OwnerAsk"',
  ]);
  // A rule on a table that has rows would read each of them under the lock.
  expect(new Set(kinds.filter(kind => kind.endsWith("ADD CONSTRAINT")))).toEqual(
    new Set(['ALTER TABLE "GameEdit" ADD CONSTRAINT', 'ALTER TABLE "OwnerAsk" ADD CONSTRAINT']),
  );
  expect(statementsOf(rollback)).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "StudioMember", "StudioInvite", "GameEdit", "OwnerAsk" IN ACCESS EXCLUSIVE MODE',
    'DROP TABLE "OwnerAsk"',
    'DROP TABLE "GameEdit"',
    'ALTER TABLE "StudioInvite" DROP COLUMN "edits"',
    'ALTER TABLE "StudioMember" DROP COLUMN "edits"',
    "COMMIT",
  ]);
});

it("goes in under a studio that is at work, keeps each rule, and comes out again without a trace", async () => {
  const name = `ruken_slice4b_owners_ok_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await second.query(`BEGIN; LOCK TABLE "StudioMember" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
    expect((await db.query(`SELECT "userId", role::text, edits FROM "StudioMember" ORDER BY "userId"`)).rows).toEqual([
      { userId: "jo", role: "numbers", edits: false },
      { userId: "mia", role: "owner", edits: false },
    ]);
    // The older Worker writes neither column.
    await undone(db, `UPDATE "StudioMember" SET role = 'owner' WHERE "userId" = 'jo';`);

    await undone(
      db,
      edit +
        ask() +
        `UPDATE "OwnerAsk" SET words = 'Why', "backAt" = now(), "backBy" = 'mia'; UPDATE "OwnerAsk" SET "backBy" = NULL, "byId" = NULL;`,
    );
    for (const [bad, constraint] of [
      [edit + edit, "GameEdit_pkey"],
      [ask() + ask("b"), "OwnerAsk_game_key"],
      [ask("a", `UPDATE "OwnerAsk" SET words = 'Why';`), "OwnerAsk_back_check"],
      [ask("a", `UPDATE "OwnerAsk" SET "backBy" = 'mia';`), "OwnerAsk_back_check"],
      [edit + `DELETE FROM "User" WHERE id = 'jo';`, undefined],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject(
        constraint ? { constraint } : { code: expect.stringMatching(/^23/) },
      );

    // Someone can edit and an ask waits when it is undone: they see numbers from then on, and their studio is as it was.
    const forward = await whole(db);
    await db.query(edit + ask() + `UPDATE "StudioMember" SET edits = true WHERE "userId" = 'jo';`);
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
    // It goes in again. A column that was dropped keeps its number, so the new one has the next.
    await db.query(sql(unit));
    expect(unnumbered(await whole(db))).toEqual(unnumbered(forward));

    // The Prisma schema agrees with the SQL.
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
