// The migration that keeps the language someone picked, rehearsed on a database of its own: it adds one column, empty for everybody,
// and its rollback puts the database back exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { oneByOne, undone, unnumbered, values, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice11_language"))!;
const rollback = readFileSync("tests/scripts/rollback/slice11_language.sql", "utf8");
const person = (id: string) =>
  `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('${id}','${id}','${id}@test.ruken.invalid',now());`;
const pick = (language: string) => `UPDATE "User" SET language='${language}' WHERE id='mia';`;

it("adds an empty column, holds it to a language's name, goes back exactly and applies again", async () => {
  const name = `ruken_slice11_language_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await db.query(person("mia"));
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing.
    await second.query(`BEGIN; LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));

    const forward = await whole(db);
    expect(forward.tables.filter(table => table.tablename !== "User")).toEqual(
      before.tables.filter(table => table.tablename !== "User"),
    );
    expect(await values(db, `SELECT language FROM "User"`)).toEqual([null as never]);
    // The Worker before it knows nothing of the column.
    await undone(db, person("ben"));
    for (const language of ["en", "pt", "zh-Hans", "fil"]) await undone(db, pick(language));
    for (const bad of ["", "e", "english", "en_US", "en;", "en-"])
      await expect(undone(db, pick(bad)), bad).rejects.toMatchObject({ constraint: "User_language_check" });

    await db.query(pick("ja"));
    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
    expect(unnumbered(await whole(db))).toEqual(unnumbered(forward));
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
