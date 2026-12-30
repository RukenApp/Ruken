// The migration behind signing in with an email, rehearsed on databases of its own: rows and writes from the Worker before it still go
// in, and its rollback refuses to strand anyone and puts the database back exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { oneByOne, statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice11_email_sign_in"))!;
const rollback = readFileSync("tests/scripts/rollback/slice11_email_sign_in.sql", "utf8");

/** What the Worker of one version back writes. */
const olderWrite = (n: number) =>
  `INSERT INTO "CountryWaitlist" (id,"phoneNumber","countryCode") VALUES ('phone${n}','+4477009000${n}','GB');`;
const byEmail = (email: string, id = email) =>
  `INSERT INTO "CountryWaitlist" (id,email,"countryCode") VALUES ('${id}','${email}','GB');`;
const joined = `INSERT INTO "User" (id,name,email,"emailVerified","updatedAt") VALUES ('joined','Dana','dana@example.com',true,now());`;

it("locks before it checks, and checks before it drops", () => {
  const statements = statementsOf(rollback);
  expect(statements.slice(0, 3)).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "CountryWaitlist" IN ACCESS EXCLUSIVE MODE',
  ]);
  expect(statements[3]).toStartWith("DO $$");
  expect([statements.length, statements.at(-1)]).toEqual([6, "COMMIT"]);
});

it("keeps every row, lets the older Worker write, refuses to strand anyone, and undoes itself exactly", async () => {
  const name = `ruken_slice11_email_${crypto.randomUUID().replaceAll("-", "")}`,
    address = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: address });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(olderWrite(1));
    const before = await whole(db);
    await db.query(sql(unit));
    const forward = await whole(db);

    await undone(db, olderWrite(2) + byEmail("a@example.com"));
    for (const [bad, constraint] of [
      [`INSERT INTO "CountryWaitlist" (id,"countryCode") VALUES ('none','GB');`, "CountryWaitlist_reach_check"],
      [
        `INSERT INTO "CountryWaitlist" (id,"phoneNumber",email,"countryCode") VALUES ('both','+447700900009','a@example.com','GB');`,
        "CountryWaitlist_reach_check",
      ],
      [byEmail("a@example.com") + byEmail("a@example.com", "again"), "CountryWaitlist_email_countryCode_key"],
      [byEmail("A@example.com"), "CountryWaitlist_email_check"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });

    // Someone who waits by email, or who has no other way in, stops it.
    for (const [row, table, why] of [
      [byEmail("a@example.com"), "CountryWaitlist", "holds emails"],
      [joined, "User", "signs in with an email alone"],
    ] as const) {
      await db.query(row);
      expect((await oneByOne(db, rollback))[0]).toContain(why);
      await db.query(`DELETE FROM "${table}" WHERE email IS NOT NULL`);
      expect(await whole(db)).toEqual(forward);
    }

    // Someone who also has a number keeps it, so they don't.
    await undone(
      db,
      joined.replace('updatedAt")', 'updatedAt","phoneNumber")').replace("now());", "now(),'+13125550149');") +
        rollback.replace("BEGIN;", "").replace("COMMIT;", ""),
    );
    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await whole(db)).toEqual(before);

    // It goes in again, and the Prisma schema agrees with the SQL.
    await db.query(sql(unit));
    for (const folder of folders) if (folder > unit) await db.query(sql(folder));
    execFileSync(
      "pnpm",
      ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
      {
        env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: address, DIRECT_DATABASE_URL: address },
      },
    );
  } finally {
    await db.end().catch(() => {});
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
