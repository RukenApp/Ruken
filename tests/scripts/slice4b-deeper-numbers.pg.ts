// The migration behind a maker's deeper Numbers, rehearsed on databases of its own: it only creates, the older Worker's writes still go in,
// and its rollback refuses a row and puts an empty database back exactly.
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
const unit = folders.find(folder => folder.endsWith("_slice4b_deeper_numbers"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_deeper_numbers.sql", "utf8");

/** What the Worker of one version back writes for one person: a play of a game that is live, a day of it, a sale, a share ask and a deleted account. */
const olderWrites = (user: string) => `
  INSERT INTO "PlayPass" (id,"gameId","pullId","userId","madeAt","expiresAt") VALUES ('${user.padEnd(22, "0")}','g','pull','${user}',now(),now()+interval '1 day');
  INSERT INTO "PlaySession" (id,"gameId","pullId","passId","userId",basis,"tokenHash","startedAt")
    VALUES ('play-${user}','g','pull','${user.padEnd(22, "0")}','${user}','member',repeat('a',64),now());
  INSERT INTO "PlayBeat" ("sessionId","receivedAt",attentive) VALUES ('play-${user}',now(),true);
  INSERT INTO "PlayDay" (id,day,"userId","gameId",seconds) VALUES ('day-${user}','2026-11-20','${user}','g',3600);
  INSERT INTO "MoneyIn" (id,kind,"sourceId","paymentId","gameId","makerUserId",period,cents,"taxCents","feeCents","makersCents","rukenCents",rules,at)
    VALUES ('in-${user}','extra','sale-${user}','pay-${user}','g','maker','2027-03',499,0,44,319,136,1,now());
  INSERT INTO "ShareAsk" (id,"studioUserId",state,"askedAt") VALUES ('ask-${user}','${user}','open',now());
  UPDATE "ShareAsk" SET state='taken_back',"endedAt"=now() WHERE id='ask-${user}';
  UPDATE "Game" SET name='Orbit 2',"updatedAt"=now() WHERE id='g';
  UPDATE "User" SET name='',email='gone-${user}@test.ruken.invalid',"phoneNumber"=NULL,status='deleted' WHERE id='${user}';
`;
const existing = `
  INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['maker','player','older']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
  INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","pulledAt") VALUES ('pull','g',repeat('0',40),1,1,now());
  INSERT INTO "LedgerPeriod" (period) VALUES ('2026-11');
  INSERT INTO "JournalEntry" (id,"idempotencyKey",period,kind,"linesHash") VALUES ('entry','v1','2026-11','payment','hash');
  INSERT INTO "JournalLine" (id,"entryId",account,"makerUserId",amount)
    VALUES ('line-1','entry','bank:held',NULL,100),('line-2','entry','maker:maker:payable','maker',-100);
  INSERT INTO "Statement" (id,"makerUserId",period,document,"totalsHash") VALUES ('statement','maker','2026-11','{}','hash');
  ${olderWrites("player")}
`;
const CLIP = "upright-0123456789abcdef";
const came = (play = "play-player") => `INSERT INTO "PlayCame" VALUES ('${play}','feed','phone');`;
const day = (game = "g", clip = CLIP, shown = 1) =>
  `INSERT INTO "ClipDay" ("gameId",clip,day,shown) VALUES ('${game}','${clip}','2026-12-27',${shown});`;
const TABLES = ["PlayCame", "ClipDay"];

it("only creates, and its rollback locks, checks and then drops", () => {
  expect(() => audit(sql(unit))).not.toThrow();
  const statements = statementsOf(rollback);
  expect(statements.filter(statement => !statement.startsWith("DO $$"))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "PlayCame", "ClipDay" IN ACCESS EXCLUSIVE MODE',
    'DROP TABLE "PlayCame"',
    'DROP TABLE "ClipDay"',
    'DROP TYPE "CameFrom"',
    'DROP TYPE "PlayedOn"',
    "COMMIT",
  ]);
  expect(statements[3]).toStartWith("DO $$");
});

it("adds two tables and their two lists and nothing else, refuses to drop a row, restores an empty database exactly and applies again", async () => {
  const name = `ruken_slice4b_numbers_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await db.query(existing);
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing. Once the lock is gone it goes in.
    await second.query(`BEGIN; LOCK TABLE "Game" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));

    // Two tables more, and every older one is as it was.
    const forward = await whole(db);
    expect(forward.tables.map(table => table.tablename as string).sort()).toEqual(
      [...before.tables.map(table => table.tablename as string), ...TABLES].sort(),
    );
    expect(forward.functions).toEqual(before.functions);
    expect(await fingerprint(db, TABLES)).toEqual(before.tables);

    // A play and a clip's day have one row or none. Neither row lets its play or game go, and a clip is only ever a file's name.
    await undone(db, came() + day());
    for (const [bad, constraint] of [
      [came() + came(), "PlayCame_pkey"],
      [came("nobody"), "PlayCame_sessionId_fkey"],
      [day() + day(), "ClipDay_pkey"],
      [day("nobody"), "ClipDay_gameId_fkey"],
      [day("g", "moss"), "ClipDay_clip_check"],
      [day("g", CLIP, -1), "ClipDay_counts_check"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });
    const { rows } = await db.query(
      `SELECT confdeltype FROM pg_constraint WHERE conname IN ('PlayCame_sessionId_fkey','ClipDay_gameId_fkey')`,
    );
    expect(rows).toEqual([{ confdeltype: "r" }, { confdeltype: "r" }]);
    await undone(db, came() + day() + olderWrites("older"));

    // The rollback refuses a row, as one query and as `psql -f` sends it.
    for (const [table, row] of [
      ["PlayCame", came()],
      ["ClipDay", day()],
    ] as const) {
      await db.query(row);
      const populated = await whole(db);
      await expect(undone(db, rollback)).rejects.toThrow(`slice4b rollback refused: "${table}" holds rows`);
      expect((await oneByOne(db, rollback))[0]).toStartWith("slice4b rollback refused");
      expect(await whole(db)).toEqual(populated);
      await db.query(`DELETE FROM "${table}"`);
    }

    // Once its check has passed, no row can arrive before the drop.
    await second.query("SET lock_timeout = '100ms'");
    for (const statement of statementsOf(rollback).slice(0, 4)) await db.query(statement);
    await expect(second.query(day())).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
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
