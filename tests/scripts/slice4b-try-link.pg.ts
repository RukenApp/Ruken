// The migration behind a game's try link, rehearsed on a database of its own: it creates one table and nothing else, and its rollback
// puts the database back exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { audit, oneByOne, statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice4b_try_link"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_try_link.sql", "utf8");

const game = `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('mia','mia','mia@test.ruken.invalid',now());
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','moon','mia','Moon',now());`;
const link = (token: string, gameId = "g") =>
  `INSERT INTO "TryLink" ("gameId",token,"madeAt") VALUES ('${gameId}','${token}',now());`;

it("only creates", () => {
  expect(() => audit(statementsOf(sql(unit)).join(";\n") + ";")).not.toThrow();
  expect(statementsOf(rollback)).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'", 'DROP TABLE "TryLink"', "COMMIT"]);
});

it("adds the table and nothing else, keeps a link's rules, goes back exactly and applies again", async () => {
  const name = `ruken_slice4b_try_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await db.query(game);
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing.
    await second.query(`BEGIN; LOCK TABLE "Game" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));

    const forward = await whole(db);
    expect(forward.tables.filter(table => table.tablename !== "TryLink")).toEqual(before.tables);
    await undone(db, link("abcdefg234"));
    for (const [bad, constraint] of [
      [link("ABCDEFG234"), "TryLink_token_check"],
      [link("abc"), "TryLink_token_check"],
      [link("abcdefg019"), "TryLink_token_check"],
      [link("abcdefg234") + link("bbcdefg234"), "TryLink_pkey"],
      [link("abcdefg234", "none"), "TryLink_gameId_fkey"],
      [link("abcdefg234") + `DELETE FROM "Game" WHERE id='g';`, "TryLink_gameId_fkey"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });

    await db.query(link("abcdefg234"));
    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await whole(db)).toEqual(before);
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
