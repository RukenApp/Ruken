// The migration that lets money be set aside for our AI to write a language, rehearsed on a database of its own: it changes one rule, the older
// Worker's writes still go in, and its rollback refuses a row and puts the database back exactly.
import { expect, it } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
const unit = folders.find(folder => folder.endsWith("_ai_languages"))!;
const rollback = readFileSync("tests/scripts/rollback/ai_languages.sql", "utf8");
const hold = (lane: string) =>
  `INSERT INTO "AiHold" (id,lane,month,micros,at) VALUES (gen_random_uuid()::text,'${lane}','2026-12-01',5,now());`;

it("adds one lane and nothing else, gives up behind a lock, refuses to go back while money is set aside, and then goes back exactly", async () => {
  const name = `ruken_ai_languages_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await expect(undone(db, hold("languages"))).rejects.toMatchObject({ constraint: "AiHold_lane_check" });

    await second.query(`BEGIN; LOCK TABLE "AiHold" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);

    await db.query(sql(unit));
    const { tables, ...rest } = await whole(db),
      { tables: old, ...others } = before;
    expect(rest).toEqual(others);
    expect(tables.filter((table, at) => !Bun.deepEquals(table, old[at])).map(table => table.tablename)).toEqual([
      "AiHold",
    ]);
    for (const lane of ["words", "pictures", "staff", "help", "languages"]) await undone(db, hold(lane));
    await expect(undone(db, hold("other"))).rejects.toMatchObject({ constraint: "AiHold_lane_check" });

    await db.query(hold("languages"));
    await expect(undone(db, rollback)).rejects.toThrow("ai languages rollback refused");
    await db.query(`DELETE FROM "AiHold"`);
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
  } finally {
    await second.end().catch(() => {});
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
