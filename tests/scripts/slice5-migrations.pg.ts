import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_slice5_${process.pid}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const migrations = "prisma/migrations";
const sql = (folder: string) => readFileSync(`${migrations}/${folder}/migration.sql`, "utf8");
const units = [
  "20261220090000_slice5_commands_and_follows",
  "20261220090100_slice5_reviews",
  "20261220090200_slice5_talks",
];

async function snapshot() {
  return (
    await db.query('SELECT row_to_json(u), row_to_json(g) AS game FROM "User" u CROSS JOIN "Game" g ORDER BY u.id')
  ).rows;
}

let before: Awaited<ReturnType<typeof snapshot>>;

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  await db.connect();
  for (const folder of readdirSync(migrations).sort()) {
    if (folder >= units[0]!) break;
    await db.query(sql(folder));
  }
  await db.query(`
    INSERT INTO "User" (id,name,email,"updatedAt") VALUES
      ('maker','Test Maker','maker@test.ruken.invalid',now()), ('player','Test Player','player@test.ruken.invalid',now());
    INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt")
      VALUES ('g','testorbit2','test-orbit','maker','Test Orbit',now());
  `);
  before = await snapshot();
  for (const unit of units) {
    expect(sql(unit)).not.toMatch(/^\s*(INSERT|UPDATE|DELETE|ALTER|DROP|TRUNCATE)\b/im);
    await db.query(sql(unit));
  }
}, 60_000);

afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  await admin.end();
});

it("preserves existing rows forward, back and forward and matches Prisma", async () => {
  expect(await snapshot()).toEqual(before);
  for (const unit of units.toReversed()) {
    const back = readFileSync(`tests/scripts/rollback/${unit.replace(/^\d+_/, "")}.sql`, "utf8");
    expect(back).not.toMatch(/\bCASCADE\b/i);
    await db.query(back);
  }
  expect(await snapshot()).toEqual(before);
  for (const unit of units) await db.query(sql(unit));
  expect(await snapshot()).toEqual(before);
  for (const folder of readdirSync(migrations).sort())
    if (/^\d/.test(folder) && folder > units.at(-1)!) await db.query(sql(folder));
  execFileSync(
    "pnpm",
    ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
    {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        DATABASE_URL: connectionString,
        DIRECT_DATABASE_URL: connectionString,
      },
    },
  );
}, 60_000);

async function rejects(table: string, check: string, ...assignments: string[]) {
  for (const assignment of assignments)
    await expect(db.query(`UPDATE "${table}" SET ${assignment}`)).rejects.toMatchObject({
      constraint: `${table}_${check}_check`,
    });
}

it("requires a lower-case UUID, command name, digest and bounded object result with consistent undo", async () => {
  await db.query(`INSERT INTO "CommandReceipt" ("userId",id,kind,fingerprint,"madeAt")
    VALUES ('player','00000000-0000-4000-8000-000000000000','save-game',repeat('a',64),now())`);
  await rejects("CommandReceipt", "id", "id='missing'", "id='A0000000-0000-4000-8000-000000000000'");
  await rejects("CommandReceipt", "kind", "kind='Save'", "kind='save--game'", "kind=repeat('a',31)");
  await rejects("CommandReceipt", "fingerprint", "fingerprint=repeat('f',63)", "fingerprint=repeat('G',64)");
  await rejects("CommandReceipt", "result", "result='[]'", "result=jsonb_build_object('key',repeat('a',2000))");
  await rejects("CommandReceipt", "undo", "undo='true'", '"undoneAt"=now()');
});

it("bounds review, answer, talk and reply text, times, counts, moderation and report targets", async () => {
  await db.query(`
    INSERT INTO "PlayerReview" (id,"gameId","userId",stars,"playedSeconds","madeAt","changedAt")
      VALUES ('r','g','player',5,900,now(),now());
    INSERT INTO "ReviewAnswer" ("reviewId","userId",words,"madeAt","changedAt") VALUES ('r','maker','Test answer',now(),now());
    INSERT INTO "ReviewReport" (id,"userId","reviewId",reason,"madeAt","changedAt") VALUES ('rr','maker','r','other',now(),now());
    INSERT INTO "Talk" (id,"gameId","userId",title,"madeAt","changedAt") VALUES ('t','g','maker','Test talk',now(),now());
    INSERT INTO "TalkReply" (id,"talkId","userId",words,"madeAt","changedAt") VALUES ('p','t','player','Test reply',now(),now());
    INSERT INTO "TalkLike" (id,"userId","talkId","likedAt") VALUES ('l','player','t',now());
    INSERT INTO "TalkReport" (id,"userId","talkId",reason,"madeAt","changedAt") VALUES ('tr','player','t','other',now(),now());
  `);
  await rejects("PlayerReview", "stars", "stars=0", "stars=6");
  await rejects("PlayerReview", "played", '"playedSeconds"=899');
  await rejects("PlayerReview", "counts", '"yesCount"=-1', '"noCount"=-1');
  await rejects("PlayerReview", "words", "words=''", "words=repeat('a',501)");
  await rejects("ReviewAnswer", "words", "words=''", "words=repeat('a',1001)");
  await rejects("Talk", "counts", '"replyCount"=-1', '"likeCount"=-1');
  await rejects("Talk", "title", "title=''", "title=repeat('a',81)");
  await rejects("Talk", "body", "body=''", "body=repeat('a',2001)");
  await rejects("TalkReply", "words", "words=''", "words=repeat('a',2001)");
  await rejects("TalkReply", "likeCount", '"likeCount"=-1');
  await rejects("TalkReply", "parent", '"parentId"=id');
  for (const table of ["PlayerReview", "ReviewAnswer", "Talk", "TalkReply"]) {
    await rejects(table, "changed", `"changedAt"="madeAt"-interval '1 second'`);
    await rejects(table, "hidden", '"hiddenAt"=now()', `"hiddenReason"='other'`, `"hiddenById"='maker'`);
  }
  for (const table of ["ReviewReport", "TalkReport"]) await rejects(table, "note", "note=repeat('a',501)");
  for (const table of ["TalkLike", "TalkReport"]) await rejects(table, "one", '"talkId"=NULL', `"replyId"='p'`);
});
