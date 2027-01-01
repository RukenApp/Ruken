// The migration behind the third switch in "Emails we send", rehearsed on a database of its own: everyone starts with it on, but
// whoever had every email off keeps it that way. Games that are out already never count as new. Its rollback takes only the switch out again.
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
const unit = folders.find(folder => folder.endsWith("_follow_emails"))!;
const rollback = readFileSync("tests/scripts/rollback/follow_emails.sql", "utf8");

it("goes in with the switch on, off for whoever had every one off, and tells of no game that is out already", async () => {
  const name = `ruken_follow_emails_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: new URL("/" + name, database).href });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(`
      INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('mia','Mia','mia@test.ruken.invalid',now()), ('ola','Ola','ola@test.ruken.invalid',now());
      INSERT INTO "PlayerNotices" ("userId", playtest, wishlist) VALUES ('mia', true, false), ('ola', false, false);
      INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"releasedAt","updatedAt") VALUES ('out','abcdefghij','moss-run','mia','Moss Run','2026-11-01Z',now()),
        ('soon','abcdefghik','fern-run','mia','Fern Run',NULL,now());`);
    const before = await whole(db);
    await db.query(sql(unit));
    expect((await db.query(`SELECT playtest, wishlist, follow FROM "PlayerNotices" ORDER BY "userId"`)).rows).toEqual([
      { playtest: true, wishlist: false, follow: true },
      { playtest: false, wishlist: false, follow: false },
    ]);
    expect((await db.query(`SELECT "gameId", at FROM "GameOut"`)).rows).toEqual([
      { gameId: "out", at: new Date("2026-11-01") },
    ]);
    await db.query(rollback);
    // Those days stay: the table was there before, and they are true.
    await db.query(`DELETE FROM "GameOut"`);
    expect(await whole(db)).toEqual(before);
  } finally {
    await Promise.allSettled([db.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
