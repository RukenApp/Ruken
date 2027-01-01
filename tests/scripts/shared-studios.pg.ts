// The migration behind using Ruken as a studio, rehearsed on a database of its own: it adds one table and one empty column, keeps each rule, says
// nothing to the older Worker, and its rollback takes them out again and leaves everything else exactly.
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
const unit = folders.find(folder => folder.endsWith("_shared_studios"))!;
const rollback = readFileSync("tests/scripts/rollback/shared_studios.sql", "utf8");

const people = `INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['fern','mia','leo']) AS id;
  INSERT INTO "Studio" ("userId","startedAt") VALUES ('fern',now());
  INSERT INTO "Session" (id,token,"userId","expiresAt","updatedAt") VALUES ('s','t','mia',now(),now());
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','abcdefghij','moss-run','fern','Moss Run',now());`;
const act = (what = "follow", maker = "'leo'", game = "null") =>
  `INSERT INTO "StudioAct" ("studioId","byId",what,"on","makerId","gameId",at) VALUES ('fern','mia','${what}',true,${maker},${game},now());`;

it("only adds: one table, one column that is empty in every sign-in there is, and what holds them", () => {
  const [begin, timeout, once, commit, ...more] = statementsOf(sql(unit));
  expect([begin, timeout, commit, more]).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", "COMMIT", []]);
  // Where it is in place already, it stops before the first of them.
  const inside =
    /^DO \$once\$\s+BEGIN\s+IF to_regclass\('"StudioAct"'\) IS NOT NULL THEN\s+RETURN;\s+END IF;([^]*)END\s+\$once\$$/.exec(
      once!,
    );
  const kinds = statementsOf(inside![1]!).map(statement =>
    statement
      .replace(/\s+/g, " ")
      .replace(/^(CREATE (?:TABLE|TYPE) "\w+").*/, "$1")
      .replace(/^(CREATE INDEX).*/, "$1")
      .replace(/^(ALTER TABLE "\w+" ADD CONSTRAINT).*/, "$1"),
  );
  expect(kinds.filter(kind => kind !== "CREATE INDEX" && !kind.endsWith("ADD CONSTRAINT"))).toEqual([
    'ALTER TABLE "Session" ADD COLUMN "usingId" TEXT',
    'CREATE TYPE "StudioActKind"',
    'CREATE TABLE "StudioAct"',
  ]);
});

it("goes in under people who are signed in, keeps each rule, and comes out again without a trace", async () => {
  const name = `ruken_shared_studios_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await second.query(`BEGIN; LOCK TABLE "Session" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
    // The older Worker signs someone in without the new column.
    await undone(
      db,
      `INSERT INTO "Session" (id,token,"userId","expiresAt","updatedAt") VALUES ('n','u','leo',now(),now());`,
    );

    await undone(db, act() + act("follow", "null", "'g'") + act("like", "null", "'g'") + act("save", "null", "'g'"));
    for (const [bad, constraint] of [
      [act("like"), "StudioAct_about_check"],
      [act("save", "'leo'", "'g'"), "StudioAct_about_check"],
      [act("follow", "null"), "StudioAct_about_check"],
      [act().replace("'fern'", "'mia'"), "StudioAct_studioId_fkey"],
      [`UPDATE "Session" SET "usingId" = 'mia';`, "Session_usingId_fkey"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });
    // Whoever did it goes, and it stays without them. The studio goes, and everyone who used it is themselves.
    await db.query(
      "BEGIN; " + act() + `UPDATE "Session" SET "usingId" = 'fern'; DELETE FROM "Session" WHERE "userId" = 'leo';`,
    );
    await db.query(`UPDATE "StudioAct" SET "byId" = 'leo', "makerId" = 'mia'; DELETE FROM "User" WHERE id = 'leo';`);
    expect((await db.query(`SELECT "byId", "makerId" FROM "StudioAct"`)).rows).toEqual([
      { byId: null, makerId: "mia" },
    ]);
    await db.query(`DELETE FROM "Game"; DELETE FROM "Studio";`);
    expect((await db.query(`SELECT "usingId" FROM "Session"`)).rows).toEqual([{ usingId: null }]);
    expect((await db.query(`SELECT FROM "StudioAct"`)).rowCount).toBe(0);
    await db.query("ROLLBACK");

    const forward = await whole(db);
    await db.query(act() + `UPDATE "Session" SET "usingId" = 'fern';`);
    // Where it ran under its first name it runs once more. It changes nothing, and waits for nobody.
    const used = await whole(db);
    await second.query(`BEGIN; LOCK TABLE "Session", "StudioAct" IN ACCESS EXCLUSIVE MODE`);
    await db.query(sql(unit));
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(used);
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
}, 60_000);
