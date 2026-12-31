// The migration that gives the database its own time limits, rehearsed on a database of its own: a new connection has them,
// the next migrations go in under them, and the rollback takes them away. No table changes either way.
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
const unit = folders.find(folder => folder.endsWith("_time_limits"))!;
const rollback = readFileSync("tests/scripts/rollback/time_limits.sql", "utf8");

it("limits every new connection, changes no table, and comes out again", async () => {
  const name = `ruken_time_limits_${crypto.randomUUID().replaceAll("-", "")}`,
    address = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: address });
  /** What a connection opened now is given. */
  const limits = async () => {
    const fresh = new pg.Client({ connectionString: address });
    await fresh.connect();
    try {
      const { rows } = await fresh.query<{ setting: string }>(
        "SELECT current_setting(name) AS setting FROM unnest(ARRAY['statement_timeout','idle_in_transaction_session_timeout']) AS name",
      );
      return rows.map(row => row.setting);
    } finally {
      await fresh.end();
    }
  };
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    const tables = await whole(db),
      before = await limits();
    await db.query(sql(unit));
    expect(await limits()).toEqual(["30s", "2min"]);
    expect(await whole(db)).toEqual(tables);
    await db.query(rollback);
    expect(await limits()).toEqual(before);
    await db.query(sql(unit));
    expect(await limits()).toEqual(["30s", "2min"]);
    for (const folder of folders) if (folder > unit) await db.query(sql(folder));
  } finally {
    await Promise.allSettled([db.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
