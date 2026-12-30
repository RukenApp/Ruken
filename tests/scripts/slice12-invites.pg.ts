// The migration behind invite links and the wait list, rehearsed on a database of its own: it adds one table and one column, empty for
// everybody, and its rollback puts the database back exactly.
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
const unit = folders.find(folder => folder.endsWith("_slice12_invites"))!;
const rollback = readFileSync("tests/scripts/rollback/slice12_invites.sql", "utf8");
const person = (id: string) =>
  `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('${id}','${id}','${id}@test.ruken.invalid',now());`;
const TOKEN = "aB3_-aB3_-aB3_-aB3_-aB";
const invite = (token = TOKEN, places = 5, used = 0) =>
  `INSERT INTO "Invite" (token,places,used,"madeAt") VALUES ('${token}',${places},${used},now());`;

it("adds the links and an empty column, keeps a link's rules, goes back exactly and applies again", async () => {
  const name = `ruken_slice12_invites_${crypto.randomUUID().replaceAll("-", "")}`,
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
    expect(forward.tables.filter(table => !["User", "Invite"].includes(String(table.tablename)))).toEqual(
      before.tables.filter(table => table.tablename !== "User"),
    );
    expect(await values(db, `SELECT "waitingSince" FROM "User"`)).toEqual([null as never]);
    // The Worker before it knows nothing of the column.
    await undone(db, person("ben"));
    await undone(db, invite() + `UPDATE "Invite" SET used=5;`);
    for (const [bad, constraint] of [
      [invite("short"), "Invite_token_check"],
      [invite(TOKEN.replace("a", "/")), "Invite_token_check"],
      [invite() + invite(), "Invite_pkey"],
      [invite(TOKEN, 0), "Invite_places_check"],
      [invite(TOKEN, 101), "Invite_places_check"],
      [invite(TOKEN, 5, 6), "Invite_places_check"],
      [invite(TOKEN, 5, -1), "Invite_places_check"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });

    await db.query(
      invite() +
        `UPDATE "User" SET "waitingSince"=now(); INSERT INTO "MakerPage" (id,"userId",handle,name,listed,"updatedAt") VALUES ('mia','mia','mia','Mia',false,now());`,
    );
    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await values(db, `SELECT listed FROM "MakerPage"`)).toEqual([true as never]);
    await db.query(`DELETE FROM "MakerPage"`);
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
