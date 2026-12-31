// The migration behind the third switch in "Emails we send", rehearsed on a database of its own: everyone starts with it on, whatever
// they picked before, and its rollback takes only that out again.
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

it("goes in with everyone's switch on, keeps what they picked, and comes out again without a trace", async () => {
  const name = `ruken_follow_emails_${crypto.randomUUID().replaceAll("-", "")}`;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: new URL("/" + name, database).href });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(`
      INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('mia','Mia','mia@test.ruken.invalid',now());
      INSERT INTO "PlayerNotices" ("userId", wishlist) VALUES ('mia', false);`);
    const before = await whole(db);
    await db.query(sql(unit));
    expect((await db.query(`SELECT playtest, wishlist, follow FROM "PlayerNotices"`)).rows).toEqual([
      { playtest: true, wishlist: false, follow: true },
    ]);
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
  } finally {
    await Promise.allSettled([db.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
