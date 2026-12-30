import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_slice5b_${crypto.randomUUID().replaceAll("-", "")}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const migrations = "prisma/migrations";
const sql = (folder: string) => readFileSync(`${migrations}/${folder}/migration.sql`, "utf8");
const units = ["20261221090000_slice5b_inbox", "20261221090100_slice5b_tells", "20261221090200_slice5b_help"];
const tables = ["InboxState", "ReportOutcome", "UpdateTell", "TalkSend", "HelpThread", "HelpMessage", "HelpReport"];
const enums = ["ReportOutcomeKind", "ReportOutcomeResult", "HelpTopic", "HelpState", "HelpReportReason"];

function audit(source: string) {
  const created = new Set<string>();
  for (const statement of source
    .split(";")
    .map(s => s.trim())
    .filter(Boolean)) {
    const table = statement.match(/^CREATE TABLE "(\w+)"\s*\(/);
    if (table) created.add(table[1]!);
    else if (!/^CREATE TYPE "\w+" AS ENUM\s*\(/.test(statement)) {
      const target =
        statement.match(/^ALTER TABLE "(\w+)" ADD CONSTRAINT /) ??
        statement.match(/^CREATE (?:UNIQUE )?INDEX "\w+" ON "(\w+)"\s*\(/);
      expect(target && created.has(target[1]!), statement).toBe(true);
    }
  }
}

async function fingerprint(exclude: string[] = []) {
  const result = await db.query(
    `
    SELECT tablename,
      (SELECT json_agg(c ORDER BY ordinal_position) FROM information_schema.columns c
       WHERE table_schema='public' AND table_name=tablename) AS columns,
      (SELECT json_agg(ARRAY[conname::text,pg_get_constraintdef(oid)] ORDER BY conname)
       FROM pg_constraint WHERE conrelid=quote_ident(tablename)::regclass) AS constraints,
      (SELECT json_agg(indexdef ORDER BY indexname) FROM pg_indexes i
       WHERE i.schemaname='public' AND i.tablename=t.tablename) AS indexes
    FROM pg_tables t WHERE schemaname='public' AND NOT (tablename=ANY($1)) ORDER BY tablename`,
    [exclude],
  );
  for (const row of result.rows)
    row.data = (
      await db.query(`SELECT md5(row_to_json(t)::text) AS hash FROM "${row.tablename}" t ORDER BY hash`)
    ).rows;
  return result.rows;
}

const types = async () =>
  (
    await db.query(`SELECT typname FROM pg_type
  WHERE typnamespace='public'::regnamespace AND typtype='e' ORDER BY typname`)
  ).rows.map(row => row.typname);

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  await db.connect();
  for (const folder of readdirSync(migrations).sort())
    if (/^\d/.test(folder) && folder <= "20261220090200_slice5_talks") await db.query(sql(folder));
  await db.query(`
    INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now()
      FROM unnest(ARRAY['maker','player','state','outcome','sender','recipient','asker','writer','reporter']) AS id;
    INSERT INTO "MakerPage" (id,"userId",handle,name,"updatedAt") VALUES ('page','maker','test-maker','Maker',now());
    INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
    INSERT INTO "GameUpdate" (id,"gameId",title,body,"publishedAt","updatedAt") VALUES ('u','g','News','Ready',now(),now());
    INSERT INTO "MakerFollow" (id,"makerId","followerId","followedAt") VALUES ('f','maker','player',now());
    INSERT INTO "GameFollow" (id,"gameId","userId","followedAt") VALUES ('gf','g','player',now());
    INSERT INTO "Wishlist" (id,"gameId","userId","addedAt") VALUES ('w','g','player',now());
    INSERT INTO "Playtester" (id,"gameId","userId",state,via,"decidedAt") VALUES ('pt','g','player','in','invite',now());
    INSERT INTO "ParentAsk" (id,"teenUserId","phoneHash","tokenHash","askedAt","answeredAt",answer)
      VALUES ('pa','player',repeat('a',64),repeat('b',64),now(),now(),'yes');
    INSERT INTO "PlayerReview" (id,"gameId","userId",stars,"playedSeconds","madeAt","changedAt") VALUES ('r','g','player',5,900,now(),now());
    INSERT INTO "ReviewVote" ("reviewId","userId",helpful,"votedAt") VALUES ('r','maker',true,now());
    INSERT INTO "ReviewAnswer" ("reviewId","userId",words,"madeAt","changedAt") VALUES ('r','maker','Thanks',now(),now());
    INSERT INTO "Talk" (id,"gameId","userId",title,"madeAt","changedAt") VALUES ('t','g','player','Jump',now(),now());
    INSERT INTO "TalkReply" (id,"talkId","userId",words,"madeAt","changedAt") VALUES ('p','t','maker','Go',now(),now());
    INSERT INTO "TalkLike" (id,"userId","talkId","likedAt") VALUES ('l','maker','t',now());
  `);
}, 60_000);

afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE "${name}"`);
  await admin.end();
});

async function exercise() {
  const open = `INSERT INTO "HelpThread" (id,"gameId","userId",topic,state,"madeAt","lastAt")
    VALUES ('second','g','asker','save','open',now(),now())`;
  await db.query(`
    INSERT INTO "InboxState" ("userId","changedAt") VALUES ('state',now());
    INSERT INTO "ReportOutcome" VALUES ('o','outcome','game','left_up',now());
    INSERT INTO "UpdateTell" VALUES ('u',now());
    INSERT INTO "TalkSend" VALUES ('s','sender','recipient','t',now());
    ${open.replace("second", "first")};
    INSERT INTO "HelpMessage" (id,"threadId","userId","fromMaker",words,"madeAt") VALUES ('m','first','writer',true,'Try again',now());
    INSERT INTO "HelpReport" VALUES ('h','reporter','m','other',NULL,now(),now());
  `);
  expect((await db.query('SELECT * FROM "InboxState"')).rows[0]).toMatchObject({
    seenAt: new Date(0),
    studioSeenAt: new Date(0),
    pingAnswers: true,
    pingPlaytests: true,
    pingWishlist: true,
    pingUpdates: false,
    pingLikes: false,
  });
  await expect(db.query(open)).rejects.toMatchObject({ constraint: "HelpThread_open_key" });
  await db.query(`UPDATE "HelpThread" SET state='fixed', "fixedAt"=now()`);
  await db.query(open);
  for (const [table, check, ...bad] of [
    ["HelpMessage", "words", "words=''", "words=repeat('a',1001)"],
    ["HelpMessage", "hidden", '"hiddenAt"=now()', `"hiddenReason"='spam'`, `"hiddenById"='maker'`],
    ["HelpReport", "note", "note=repeat('a',501)"],
    ["TalkSend", "people", '"fromId"="toId"'],
  ])
    for (const assignment of bad)
      await expect(db.query(`UPDATE "${table}" SET ${assignment}`)).rejects.toMatchObject({
        constraint: `${table}_${check}_check`,
      });
  for (const [id, key] of Object.entries({
    state: "InboxState_userId",
    outcome: "ReportOutcome_userId",
    sender: "TalkSend_fromId",
    recipient: "TalkSend_toId",
    asker: "HelpThread_userId",
    writer: "HelpMessage_userId",
    reporter: "HelpReport_userId",
  }))
    await expect(db.query('DELETE FROM "User" WHERE id=$1', [id])).rejects.toMatchObject({ constraint: key + "_fkey" });
  await db.query(`INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('mod','Mod','mod@test.ruken.invalid',now());
    UPDATE "HelpMessage" SET "hiddenAt"=now(),"hiddenReason"='spam',"hiddenById"='mod';
    DELETE FROM "User" WHERE id='mod'`);
  expect((await db.query('SELECT "hiddenById" FROM "HelpMessage"')).rows).toEqual([{ hiddenById: null }]);
}

it("adds only new objects, rolls back populated tables exactly and reapplies the Prisma schema", async () => {
  const before = await fingerprint();
  const original = await types();
  for (const unit of units) {
    audit(sql(unit));
    await db.query(sql(unit));
  }
  expect(await types()).toEqual([...original, ...enums].sort());
  const forward = await fingerprint();
  expect(forward.map(row => row.tablename).sort()).toEqual([...before.map(row => row.tablename), ...tables].sort());
  const indexes = await db.query(
    `SELECT indexname FROM pg_indexes
    WHERE schemaname='public' AND tablename=ANY($1)`,
    [tables],
  );
  expect(indexes.rows.map(row => row.indexname).sort()).toEqual(
    [
      ...tables.map(table => table + "_pkey"),
      "ReportOutcome_userId_decidedAt_idx",
      "ReportOutcome_decidedAt_idx",
      "TalkSend_fromId_toId_talkId_key",
      "TalkSend_toId_sentAt_idx",
      "HelpThread_open_key",
      "HelpThread_gameId_lastAt_idx",
      "HelpThread_userId_lastAt_idx",
      "HelpMessage_threadId_madeAt_idx",
      "HelpReport_userId_messageId_key",
      "HelpReport_messageId_idx",
    ].sort(),
  );
  await exercise();
  expect(await fingerprint(tables)).toEqual(before);
  for (const unit of units.toReversed()) {
    const back = readFileSync(`tests/scripts/rollback/${unit.replace(/^\d+_/, "")}.sql`, "utf8");
    expect(back).not.toMatch(/\bCASCADE\b|IF EXISTS/i);
    await db.query(back);
  }
  expect(await types()).toEqual(original);
  expect(await fingerprint()).toEqual(before);
  for (const unit of units) await db.query(sql(unit));
  expect(await fingerprint()).toEqual(forward);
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
