// The migration behind "Someone asked to playtest", rehearsed on a database of its own: makers start with it on, except whoever stopped
// every other one, and its rollback takes only that out again.
import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
const unit = folders.find(folder => folder.endsWith("_playtester_emails"))!;
const rollback = readFileSync("tests/scripts/rollback/playtester_emails.sql", "utf8");

it("goes in switched on, stays off for whoever stopped all they could, and comes out again without a trace", async () => {
  const name = `ruken_playtester_emails_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: new URL("/" + name, database).href });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(`
      INSERT INTO "User" (id,name,email,"updatedAt") VALUES
        ('mia','Mia','mia@test.ruken.invalid',now()), ('sam','Sam','sam@test.ruken.invalid',now()),
        ('ada','Ada','ada@test.ruken.invalid',now()), ('jo','Jo','jo@test.ruken.invalid',now()), ('fern','Fern','fern@studio.invalid',now());
      INSERT INTO "Studio" ("userId", "startedAt") VALUES ('fern', now());
      INSERT INTO "StudioMember" ("studioId", "userId", role, "joinedAt") VALUES ('fern', 'jo', 'owner', now());
      -- Both turned off the two that everyone sees. Jo owns a studio, and still hears about its team.
      INSERT INTO "MakerNotices" ("userId", reports, checks) VALUES ('ada', false, false), ('jo', false, false);
      INSERT INTO "MakerNotices" ("userId", help) VALUES ('mia', false);
      INSERT INTO "MakerNotices" ("userId", help, reports, checks, oks, reviews, sales, team, talks)
      VALUES ('sam', false, false, false, false, false, false, false, false);`);
    const before = await whole(db);
    await db.query(sql(unit));
    expect((await db.query(`SELECT "userId", help, playtesters FROM "MakerNotices" ORDER BY "userId"`)).rows).toEqual([
      { userId: "ada", help: true, playtesters: false },
      { userId: "jo", help: true, playtesters: true },
      { userId: "mia", help: false, playtesters: true },
      { userId: "sam", help: false, playtesters: false },
    ]);
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
  } finally {
    await Promise.allSettled([db.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
