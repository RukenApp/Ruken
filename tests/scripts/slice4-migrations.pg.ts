import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_slice4_${process.pid}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const migrations = "prisma/migrations";
const sql = (folder: string) => readFileSync(`${migrations}/${folder}/migration.sql`, "utf8");
const enums = "20261219090000_slice4_enum_values";
const units = [
  "20261219090100_slice4_game_answers",
  "20261219090200_slice4_media_and_files",
  "20261219090300_slice4_page_reports",
];
const back = (unit: string) => db.query(readFileSync(`tests/scripts/rollback/slice4_${unit}.sql`, "utf8"));
const snapshot = async () => {
  const rows: Record<string, unknown[]> = {};
  for (const table of ["User", "Game", "GamePull", "GameClip", "GameHeldClip", "GameUpdate"])
    rows[table] = (await db.query(`SELECT * FROM "${table}" ORDER BY id`)).rows;
  return rows;
};

let before: Awaited<ReturnType<typeof snapshot>>;

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  await db.connect();
  for (const folder of readdirSync(migrations).sort()) {
    if (folder >= enums) break;
    await db.query(sql(folder));
  }
  await db.query(`
    INSERT INTO "User" (id,name,email,"updatedAt") VALUES
      ('maker','Maker','maker@test.ruken.invalid',now()), ('player','Player','player@test.ruken.invalid',now());
    INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"oneLine","repoFullName","playsOn","ageRating","updatedAt")
      VALUES ('g','testorbit2','orbit','maker','Orbit','Jump','test/orbit','computer_only','age_7',now());
    INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","connectHosts","pulledAt")
      VALUES ('p','g',repeat('a',40),1,10,'{}',now());
    UPDATE "Game" SET state='live', "livePullId"='p';
    INSERT INTO "GameClip" (id,"gameId",shape,key,"contentType",bytes,"updatedAt")
      VALUES ('clip','g','wide','clips/testorbit2/wide-1234567890abcdef.mp4','video/mp4',10,now());
    INSERT INTO "GameHeldClip" (id,"gameId",shape,key,"contentType",bytes,"updatedAt")
      VALUES ('held','g','wide','clips/testorbit2/wide-2234567890abcdef.mp4','video/mp4',10,now());
    INSERT INTO "GameUpdate" (id,"gameId",title,body,"publishedAt","updatedAt")
      VALUES ('post','g',repeat('t',120),repeat('b',2000),now(),now());
  `);
  before = await snapshot();
  await db.query(sql(enums));
  for (const unit of units) await db.query(sql(unit));
}, 60_000);

afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  await admin.end();
});

it("isolates the nine enum additions from every other statement", () => {
  expect(
    sql(enums)
      .trim()
      .split(/\s*;\s*/),
  ).toEqual([
    ...["about", "kind", "facts", "pictures", "release", "updates", "page_look"].map(
      value => `ALTER TYPE "GamePart" ADD VALUE '${value}'`,
    ),
    `ALTER TYPE "PageLinkKind" ADD VALUE 'social'`,
    `ALTER TYPE "ReviewDecision" ADD VALUE 'taken_down'`,
    "",
  ]);
});

it("preserves all Slice 3 rows forward, back and forward and matches Prisma", async () => {
  const migrated = await snapshot();
  expect(migrated).toMatchObject(before);
  expect(migrated.Game).toMatchObject([{ serverAreas: [], goodToKnow: [], heldAnswers: null }]);
  expect(migrated.GameUpdate).toMatchObject([{ waiting: false }]);
  expect(migrated.GameHeldClip).toMatchObject([{ position: 0, ladder: [], encodedAt: null }]);
  await back("page_reports");
  await back("media_and_files");
  await back("game_answers");
  expect(await snapshot()).toEqual(before);
  for (const unit of units) await db.query(sql(unit));
  expect(await snapshot()).toEqual(migrated);
  // Compare the complete schema after rehearsing the Slice 4 rollback.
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

it.each(["GameClip", "GameHeldClip"])("refuses to discard a second %s of one shape", async table => {
  await db.query(`INSERT INTO "${table}" (id,"gameId",shape,position,key,"contentType",bytes,"updatedAt")
    VALUES ('second','g','wide',1,'clips/testorbit2/wide-3234567890abcdef.mp4','video/mp4',10,now())`);
  const withSecondClip = await snapshot();
  await expect(back("media_and_files")).rejects.toThrow("point-in-time restore");
  await db.query("ROLLBACK");
  expect(await snapshot()).toEqual(withSecondClip);
  await db.query(`DELETE FROM "${table}" WHERE id='second'`);
});

async function rejects(table: string, check: string, ...assignments: string[]) {
  for (const assignment of assignments)
    await expect(db.query(`UPDATE "${table}" SET ${assignment}`)).rejects.toMatchObject({
      constraint: `${table}_${check}_check`,
    });
}

it("checks game answers, exclusive areas, banner paths and live-only holds", async () => {
  await db.query(`
    UPDATE "Game" SET "serverAreas"='{anywhere}', "goodToKnow"='{one_hand,needs_sound,subtitles,flashing_lights}',
      "madeWith"='custom_web', "contentNote"=repeat('a',100), "contentAnswers"='{}', look='{}',
      "bannerKey"='pictures/testorbit2/1234567890abcdef.jpg';
    UPDATE "Game" SET "serverAreas"='{eastern_us_canada,australia_new_zealand}', "madeWith"='other';
  `);
  await rejects(
    "Game",
    "serverAreas",
    ...["unknown", "africa,NULL", "anywhere,africa", "anywhere,anywhere"].map(a => `"serverAreas"='{${a}}'`),
  );
  await rejects("Game", "goodToKnow", `"goodToKnow"='{unknown}'`, `"goodToKnow"='{NULL}'`);
  await rejects("Game", "madeWith", `"madeWith"='unknown'`);
  await rejects("Game", "contentNote", `"contentNote"=repeat('a',101)`);
  await rejects("Game", "json", `"contentAnswers"='[]'`, `"heldAnswers"='true'`, `look='null'`);
  await rejects("Game", "banner", `"bannerKey"='pictures/testorbit2/1234567890abcdef.svg'`, `"heldBannerKey"='bad'`);
  const banner = `"heldBannerKey"='pictures/testorbit2/1234567890abcdef.webp'`;
  await rejects("Game", "heldAnswers", `state='draft', "heldAnswers"='{}'`, `state='waiting', ${banner}`);
  await db.query(`UPDATE "Game" SET "heldAnswers"='{"about":"New"}', ${banner}`);
});

it("keeps the live and held V1 mark rules and requires playsOn", async () => {
  for (const mark of ["none", "gore", "drugs", "sex_or_nudity", "gore,drugs,sex_or_nudity"]) {
    await db.query(`UPDATE "Game" SET "ageRating"='age_18', "contentMarks"='{${mark}}',
      "heldAgeRating"='age_18', "heldContentMarks"='{${mark}}'`);
  }
  await rejects("Game", "answered", `"playsOn"=NULL`, `"contentMarks"='{}'`);
  await rejects("Game", "marks", `"ageRating"='age_16'`, `"contentMarks"='{none,gore}'`);
  await rejects(
    "Game",
    "held",
    `"heldAgeRating"='age_16'`,
    `"heldContentMarks"='{}'`,
    `"heldContentMarks"='{none,drugs}'`,
  );
  await db.query(`UPDATE "Game" SET "ageRating"='age_16', "contentMarks"='{}', "contentAnswers"='{"fighting":"with_blood"}',
    "heldAgeRating"='age_16', "heldContentMarks"='{}', "heldAnswers"='{"contentAnswers":{"drugs":"drugs"}}'`);
});

it("holds update text at both length limits and only accepts picture keys", async () => {
  await db.query(`
    UPDATE "GameUpdate" SET "heldTitle"='a', "heldBody"='b', "heldPictureKey"='pictures/testorbit2/1234567890abcdef.png';
    UPDATE "GameUpdate" SET "heldTitle"=repeat('a',120), "heldBody"=repeat('b',2000);
  `);
  await rejects("GameUpdate", "heldTitle", `"heldTitle"=''`, `"heldTitle"=repeat('a',121)`);
  await rejects("GameUpdate", "heldBody", `"heldBody"=''`, `"heldBody"=repeat('a',2001)`);
  await rejects("GameUpdate", "heldPictureKey", `"heldPictureKey"='photos/testorbit2/1234567890abcdef.png'`);
});

it("bounds held clip positions and pairs supported ladders with encoding times", async () => {
  await rejects("GameHeldClip", "ladder", `ladder='{240}'`, `"encodedAt"=now()`);
  await db.query(`UPDATE "GameHeldClip" SET position=4, ladder='{240,360,480,720,1080}', "encodedAt"=now()`);
  await rejects("GameHeldClip", "ladder", `ladder='{999}'`, `ladder='{240,NULL}'`);
  await rejects("GameHeldClip", "position", "position=-1", "position=5");
});

it("checks held picture positions, dimensions, bytes and keys", async () => {
  await db.query(`
    INSERT INTO "GameHeldPicture" (id,"gameId",position,key,"contentType",bytes,alt,"updatedAt")
      VALUES ('picture','g',0,'pictures/testorbit2/1234567890abcdef.png','image/png',1,'Preview',now());
    UPDATE "GameHeldPicture" SET position=9, width=1, height=1;
  `);
  await rejects("GameHeldPicture", "position", "position=-1", "position=10");
  await rejects("GameHeldPicture", "key", `key='pictures/testorbit2/1234.png'`);
  for (const field of ["width", "height", "bytes"])
    await rejects("GameHeldPicture", field, field + "=0", field + "=-1");
});

it("checks file paths, bytes and scan flags", async () => {
  await db.query(`
    INSERT INTO "GameFile" (id,"pullId",path,bytes,"contentType") VALUES ('file','p','a',0,'text/plain');
    UPDATE "GameFile" SET path=repeat('a',300);
    INSERT INTO "GamePullScan" ("pullId","scannedAt") VALUES ('p',now());
    UPDATE "GamePullScan" SET flags='{unlisted_host,offline_mismatch,service_worker,scan_incomplete}';
  `);
  await rejects("GameFile", "path", "path=''", "path='/index.html'", "path=repeat('a',301)");
  await rejects("GameFile", "bytes", "bytes=-1");
  await rejects("GamePullScan", "flags", "flags='{other}'", "flags='{NULL}'");
});

it("bounds a page report note and refuses self reports", async () => {
  await db.query(`INSERT INTO "PageReport" (id,"userId","pageUserId",reason,"changedAt")
    VALUES ('report','player','maker','other',now())`);
  await db.query(`UPDATE "PageReport" SET note=repeat('a',500)`);
  await rejects("PageReport", "note", "note=repeat('a',501)");
  await rejects("PageReport", "self", `"userId"='maker'`);
});
