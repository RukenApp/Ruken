import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_slice7_${crypto.randomUUID().replaceAll("-", "")}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const migrations = "prisma/migrations";
const sql = (folder: string) => readFileSync(`${migrations}/${folder}/migration.sql`, "utf8");
const units = ["20261222090000_slice7_people", "20261222090100_slice7_page_extras"];
const tables = ["PersonLimit", "FriendSettings", "PageExtra"];
const enums = ["PersonLimitKind", "PageSectionKind"];

function audit(source: string) {
  const created = new Set<string>();
  const statements = source
    .split(";")
    .map(s => s.trim())
    .filter(Boolean);
  expect(statements.shift()).toBe("SET LOCAL lock_timeout = '5s'");
  for (const statement of statements) {
    expect(statement.replace(/ON (DELETE|UPDATE) (CASCADE|RESTRICT)/g, "")).not.toMatch(
      /\b(UPDATE|DELETE|INSERT|DROP|RENAME|ALTER\s+TYPE|ALTER\s+COLUMN)\b/i,
    );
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
    if (/^\d/.test(folder) && folder <= "20261221090300_beta_membership_provider") await db.query(sql(folder));
  await db.query(`
    INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now()
      FROM unnest(ARRAY['maker','player','state','outcome','sender','recipient','asker','writer','reporter']) AS id;
    INSERT INTO "MakerPage" (id,"userId",handle,name,"updatedAt") VALUES ('page','maker','test-maker','Maker',now());
    INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','test-orbit','maker','Orbit',now());
    INSERT INTO "PageLink" (id,"pageId",kind,title,url,position,"updatedAt")
      VALUES ('link','page','link','Example','https://test.ruken.invalid',0,now());
    INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","connectHosts","pulledAt")
      VALUES ('pull','g',repeat('a',40),1,10,'{}',now());
    INSERT INTO "GameClip" (id,"gameId",shape,key,"contentType",bytes,"updatedAt")
      VALUES ('clip','g','wide','clips/testorbit2/wide-0123456789abcdef.mp4','video/mp4',100,now());
    INSERT INTO "PlayPass" (id,"gameId","pullId","userId","madeAt","expiresAt")
      VALUES (repeat('a',22),'g','pull','player',now(),now()+interval '1 hour');
    INSERT INTO "PlaySession" (id,"gameId","pullId","passId","userId",basis,"tokenHash","startedAt")
      VALUES (repeat('b',22),'g','pull',repeat('a',22),'player','member',repeat('c',64),now());
    INSERT INTO "PlayBeat" ("sessionId","receivedAt",attentive) VALUES (repeat('b',22),now(),true);
    INSERT INTO "GameAchievement" (id,"gameId",code,title,description,position,"updatedAt")
      VALUES ('award','g','first','First','Win once',0,now());
    INSERT INTO "PlayerAchievement" (id,"userId","achievementId") VALUES ('earned','player','award');
    INSERT INTO "GameMark" (id,"userId","gameId",kind,"madeAt") VALUES ('mark','player','g','repost',now());
    INSERT INTO "GameSend" (id,"fromId","toId","gameId","sentAt") VALUES ('send','player','maker','g',now());
    INSERT INTO "InboxState" ("userId","changedAt") VALUES ('player',now());
    INSERT INTO "HelpThread" (id,"gameId","userId",topic,state,"madeAt","lastAt")
      VALUES ('question','g','player','save','open',now(),now());
    INSERT INTO "HelpMessage" (id,"threadId","userId","fromMaker",words,"madeAt")
      VALUES ('message','question','player',false,'How?',now());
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
    INSERT INTO "TalkSend" (id,"fromId","toId","talkId","sentAt") VALUES ('sent','maker','player','t',now());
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
  const mute = `INSERT INTO "PersonLimit" VALUES ('sender','recipient','mute',now())`;
  await db.query(`
    ${mute};
    INSERT INTO "PersonLimit" VALUES ('sender','recipient','restrict',now());
    INSERT INTO "FriendSettings" ("userId","changedAt") VALUES ('state',now());
    INSERT INTO "MakerPage" (id,"userId",handle,name,"updatedAt") VALUES ('extra','asker','another','Another',now());
    INSERT INTO "PageExtra" VALUES ('extra',NULL,'{}',now());
    DELETE FROM "MakerPage" WHERE id='extra';
  `);
  expect((await db.query('SELECT * FROM "PageExtra"')).rows).toEqual([]);
  await db.query(`INSERT INTO "PageExtra" VALUES ('page','pages/banners/1234567890abcdef.jpg',NULL,now())`);
  expect((await db.query('SELECT * FROM "FriendSettings"')).rows[0]).toMatchObject({
    showPlaying: true,
    showPlayed: true,
    showEarned: true,
  });
  await expect(db.query(mute)).rejects.toMatchObject({ constraint: "PersonLimit_pkey" });
  for (const [constraint, query] of Object.entries({
    PersonLimit_self_check: 'UPDATE "PersonLimit" SET "otherId"="userId"',
    PageExtra_bannerKey_check: `UPDATE "PageExtra" SET "bannerKey"='bad'`,
    PageExtra_sections_check: `UPDATE "PageExtra" SET sections='{games,games,games,games,games,games}'`,
  }))
    await expect(db.query(query)).rejects.toMatchObject({ constraint });
  for (const [id, key] of Object.entries({
    sender: "PersonLimit_userId",
    recipient: "PersonLimit_otherId",
    state: "FriendSettings_userId",
  }))
    await expect(db.query('DELETE FROM "User" WHERE id=$1', [id])).rejects.toMatchObject({ constraint: key + "_fkey" });
}

it("adds only new objects, refuses populated rollbacks, restores empty tables exactly and reapplies the Prisma schema", async () => {
  const before = await fingerprint();
  const original = await types();
  const locker = new pg.Client({ connectionString });
  await locker.connect();
  try {
    await locker.query('BEGIN; LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE');
    const start = Date.now();
    await expect(db.query(sql(units[0]!))).rejects.toMatchObject({ code: "55P03" });
    expect(Date.now() - start).toBeGreaterThanOrEqual(4800);
    expect(Date.now() - start).toBeLessThan(7500);
  } finally {
    await locker.end();
  }
  expect(await types()).toEqual(original);
  expect(await fingerprint()).toEqual(before);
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
      "PersonLimit_otherId_kind_idx",
      "PersonLimit_userId_kind_madeAt_idx",
      "PageExtra_bannerKey_key",
    ].sort(),
  );
  await exercise();
  expect(await fingerprint(tables)).toEqual(before);
  for (const unit of units.toReversed()) {
    const back = readFileSync(`tests/scripts/rollback/${unit.replace(/^\d+_/, "")}.sql`, "utf8");
    expect(back).not.toMatch(/\bCASCADE\b|DROP .*IF EXISTS/i);
    for (const table of unit === units[0] ? tables.slice(0, 2) : ["PageExtra"]) {
      const populated = await fingerprint();
      await expect(db.query(back)).rejects.toThrow('slice7 rollback refused: "' + table + '" holds rows');
      expect(await fingerprint()).toEqual(populated);
      await db.query('DELETE FROM "' + table + '"');
    }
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
