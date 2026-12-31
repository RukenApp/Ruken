// Every new migration can be undone by a file, and can't hold up the site while it waits for a table (docs/superpowers/rollback.md).
import { expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { statementsOf } from "../support/migrations.ts";

/** The ones before were looked at one by one, and have run on ruken.io. */
const SINCE = "20270101000000";
const added = readdirSync("prisma/migrations").filter(name => /^\d{14}_/.test(name) && name >= SINCE);

it("finds the new ones", () => expect(added.length).toBeGreaterThan(1));

it.each(added)("%s is one transaction that gives up on a lock, and says how to undo it", name => {
  const statements = statementsOf(readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"));
  expect(statements.slice(0, 2)).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'"]);
  expect(statements.at(-1)).toBe("COMMIT");
  expect(existsSync(`tests/scripts/rollback/${name.slice(15)}.sql`)).toBe(true);
});
