// Every new migration says how it is undone, and can't hold up the site while it waits for a table (docs/superpowers/rollback.md).
import { expect, it } from "bun:test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { statementsOf } from "../support/migrations.ts";

/** The ones before were looked at one by one, and have run on ruken.io. */
const SINCE = "20270101000000";
const notes = readFileSync("docs/superpowers/rollback.md", "utf8");
const added = readdirSync("prisma/migrations").filter(name => /^\d{14}_/.test(name) && name >= SINCE);

it("finds the new ones", () => expect(added.length).toBeGreaterThan(1));

it.each(added)("%s is one transaction that gives up on a lock, and says how to undo it", name => {
  const statements = statementsOf(readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"));
  expect(statements.slice(0, 2)).toEqual(["BEGIN", "SET LOCAL lock_timeout = '5s'"]);
  expect(statements.at(-1)).toBe("COMMIT");
  // By a file, or by a line on what the version before does with it, where undoing it would lose what people sent.
  const short = name.slice(15);
  expect(existsSync(`tests/scripts/rollback/${short}.sql`) || notes.includes(`\`${short}\``)).toBe(true);
});
