// The migration that keeps what our AI makes of games' pages, rehearsed on a database of its own: it adds one table and three triggers, the
// older Worker's writes still go in, and its rollback puts the database back exactly.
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
const unit = folders.find(folder => folder.endsWith("_page_translations"))!;
const rollback = readFileSync("tests/scripts/rollback/page_translations.sql", "utf8");

it("adds a table and its triggers and changes no other column, gives up behind a lock, and goes back exactly", async () => {
  const name = `ruken_page_translations_${crypto.randomUUID().replaceAll("-", "")}`,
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
    const before = await whole(db);
    await second.query(`BEGIN; LOCK TABLE "Game" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);

    await db.query(sql(unit));
    // The previews' shared database had it under an older name, so it runs there again.
    const once = await whole(db);
    await db.query(sql(unit));
    expect(await whole(db)).toEqual(once);
    const names = async () =>
      (
        await db.query<{ tgname: string }>(
          `SELECT tgname FROM pg_trigger WHERE tgname LIKE '%old_translations' ORDER BY tgname`,
        )
      ).rows.map(({ tgname }) => tgname);
    expect(await names()).toEqual([
      "GameAchievement_old_translations",
      "GameUpdate_old_translations",
      "Game_old_translations",
    ]);
    const { tables } = await whole(db);
    expect(
      tables.map(table => table.tablename).filter(table => !before.tables.some(old => old.tablename === table)),
    ).toEqual(["PageTranslation"]);
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
    expect(await names()).toEqual([]);
    await db.query(sql(unit));
  } finally {
    await second.end().catch(() => {});
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
