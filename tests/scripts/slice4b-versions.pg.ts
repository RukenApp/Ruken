// The migration behind .zip files and versions, rehearsed on databases of its own: old games get their versions, writes from the
// Worker before it still go in, and its rollback refuses to strand a game and puts the database back exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { oneByOne, statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice4b_versions"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_versions.sql", "utf8");

const pull = (
  id: string,
  day: number,
) => `INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","pulledAt","connectHosts")
  VALUES ('${id}','g','${"a".repeat(40)}',1,1,'2026-11-0${day}T00:00:00Z','{}');`;
const review = (
  id: string,
  pullId: string,
  decision: string,
  day: number,
  goesOutOn = "NULL",
) => `INSERT INTO "GameReview" (id,"gameId","pullId","staffUserId",decision,"decidedAt","goesOutOn")
  VALUES ('${id}','g','${pullId}','staff','${decision}','2026-11-1${day}T00:00:00Z',${goesOutOn});`;
/** A live game that was sent back once, let in twice, and waits with a fourth. Its second copy was never sent. */
const old =
  `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('maker','Dana','maker@example.com',now()),('staff','Sam','staff@example.com',now());
  INSERT INTO "Game" (id,"publicId",slug,name,"updatedAt","makerUserId") VALUES ('g','testmoss22','moss','Moss',now(),'maker');` +
  [1, 2, 3, 4, 5].map(n => pull("p" + n, n)).join("") +
  review("r1", "p1", "sent_back", 1) +
  review("r2", "p3", "accepted", 2) +
  review("r3", "p4", "accepted", 3) +
  `UPDATE "Game" SET state='live',"oneLine"='Jump.',"playsOn"='computer_only',"repoFullName"='maker/game',"ageRating"='age_7',"livePullId"='p4',"pendingPullId"='p5',"pendingSince"=now();`;

it("locks before it checks, and checks before it drops", () => {
  const statements = statementsOf(rollback);
  expect(statements.slice(0, 3)).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "Game", "GamePull", "GameVersion", "GameVersionLive" IN ACCESS EXCLUSIVE MODE',
  ]);
  expect(statements[3]).toStartWith("DO $$");
  expect(statements.at(-1)).toBe("COMMIT");
});

it("gives old games their versions, lets the older Worker write, refuses to strand a game, and undoes itself exactly", async () => {
  const name = `ruken_slice4b_versions_${crypto.randomUUID().replaceAll("-", "")}`,
    address = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: address });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(old);
    const before = await whole(db);
    await db.query(sql(unit));
    const forward = await whole(db);
    const rows = async (query: string) => (await db.query({ text: query, rowMode: "array" })).rows;
    expect(await rows('SELECT "pullId",number FROM "GameVersion" ORDER BY number')).toEqual([
      ["p1", 0],
      ["p3", 1],
      ["p4", 2],
      ["p5", 3],
    ]);
    // Nobody wrote down who the version before was rated for.
    expect(
      await rows(
        `SELECT "pullId","ageRating"::text,to_char(at AT TIME ZONE 'UTC','DD') FROM "GameVersionLive" ORDER BY id`,
      ),
    ).toEqual([
      ["p3", null, "12"],
      ["p4", "age_7", "13"],
    ]);

    await undone(db, pull("p6", 6) + `UPDATE "Game" SET "repoFullName"='maker/other',"livePullId"='p6';`);
    for (const [bad, constraint] of [
      [`UPDATE "Game" SET "zipName"='a.zip';`, "Game_answered_check"],
      [`UPDATE "Game" SET "repoFullName"=NULL;`, "Game_answered_check"],
      [`UPDATE "Game" SET "repoFullName"=NULL,"zipName"='';`, "Game_zipName_check"],
      [`UPDATE "GameVersion" SET number=1 WHERE number=0;`, "GameVersion_gameId_number_key"],
      [`UPDATE "GameVersion" SET name='';`, "GameVersion_name_check"],
      [pull("p8", 8).replace('"commitSha"', 'title,"commitSha"').replace("'g',", "'g','',"), "GamePull_title_check"],
      [`INSERT INTO "GameVersionLive" ("gameId","pullId",at) VALUES ('g','p2',now());`, "GameVersionLive_pullId_fkey"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });
    await expect(undone(db, `UPDATE "GameVersionLive" SET at=now();`)).rejects.toThrow();

    for (const [row, back, why] of [
      [
        `UPDATE "Game" SET "repoFullName"=NULL,"zipName"='a.zip';`,
        `UPDATE "Game" SET "repoFullName"='maker/game',"zipName"=NULL;`,
        "a game came from a .zip",
      ],
      [
        `UPDATE "Game" SET "heldAnswers"='{"files":{"zipName":"a.zip"}}';`,
        `UPDATE "Game" SET "heldAnswers"=NULL;`,
        "a game came from a .zip",
      ],
    ] as const) {
      await db.query(row);
      expect((await oneByOne(db, rollback))[0]).toContain(why);
      await db.query(back);
      expect(await whole(db)).toEqual(forward);
    }
    await undone(db, pull("p7", 7).replace(`'${"a".repeat(40)}'`, "NULL"));

    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await whole(db)).toEqual(before);

    // It goes in again, and the Prisma schema agrees with the SQL.
    await db.query(sql(unit));
    for (const folder of folders) if (folder > unit) await db.query(sql(folder));
    execFileSync(
      "pnpm",
      ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
      {
        env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: address, DIRECT_DATABASE_URL: address },
      },
    );
  } finally {
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
