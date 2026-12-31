// The nightly copy of the live database (.github/workflows/backup.yml): takes it, puts it back into an empty database that is
// thrown away, and compares the two table by table. Only a copy that came back whole is worth keeping.
//
// node scripts/backup-database.ts <file>
// DIRECT_DATABASE_URL: the database to copy, which is only read. RESTORE_DATABASE_URL: an empty one on this machine.
// PG_DUMP and PG_RESTORE: the programs, of the same version as the database.
//
// The log is public. It says how many tables there are and never a table's rows, an address or an error's own words.
import { spawnSync } from "node:child_process";
import { closeSync, openSync, statSync } from "node:fs";
import pg from "pg";

const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** What each table holds, in any order: how many rows, and a sum over their contents. */
const TABLES = `SELECT format('%I.%I', schemaname, tablename) AS name FROM pg_tables
  WHERE schemaname NOT IN ('pg_catalog', 'information_schema') ORDER BY 1`;

/** Says what broke without its details, which can hold a row or an address. */
class Broke extends Error {}

export async function contents(db: pg.Client): Promise<Map<string, string>> {
  const { rows } = await db.query<{ name: string }>(TABLES),
    found = new Map<string, string>();
  for (const { name } of rows) {
    const { rows: sums } = await db.query<{ sum: string }>(
      `SELECT count(*) || ' ' || coalesce(sum(hashtextextended(t::text, 0)::numeric), 0) AS sum FROM ${name} t`,
    );
    found.set(name, sums[0]!.sum);
  }
  return found;
}

/** The tables that aren't the same on both sides. */
export const differences = (one: ReadonlyMap<string, string>, other: ReadonlyMap<string, string>) =>
  [...new Set([...one.keys(), ...other.keys()])].filter(name => one.get(name) !== other.get(name));

/** Runs a program over a file. The address goes in its environment, so no list of processes shows it. */
function run(program: string, args: string[], address: string, file: string, writes: boolean) {
  const at = openSync(file, writes ? "w" : "r");
  const url = new URL(address),
    [name, ...first] = program.split(" ");
  try {
    const { status, stderr } = spawnSync(name!, [...first, ...args], {
      stdio: [writes ? "ignore" : at, writes ? at : "ignore", "pipe"],
      env: {
        PATH: process.env.PATH,
        PGHOST: url.hostname,
        PGPORT: url.port || "5432",
        PGUSER: decodeURIComponent(url.username),
        PGPASSWORD: decodeURIComponent(url.password),
        PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
        PGSSLMODE: LOCAL.has(url.hostname) ? "disable" : "require",
      },
    });
    // Only how much it said: its words can name the host.
    if (status !== 0) throw new Broke(`${args[0]} ended with ${status}, and said ${stderr?.length ?? 0} characters`);
  } finally {
    closeSync(at);
  }
}

export async function backUp(
  live: string,
  empty: string,
  file: string,
  programs = { dump: "pg_dump", restore: "pg_restore" },
) {
  if (!LOCAL.has(new URL(empty).hostname)) throw new Broke("The database to try the copy in must be on this machine");
  const db = new pg.Client({ connectionString: live }),
    back = new pg.Client({ connectionString: empty });
  // A connection that breaks fails the query that waits on it.
  for (const client of [db, back]) client.on("error", () => {});
  try {
    await db.connect();
    await back.connect();
    if ((await contents(back)).size) throw new Broke("The database to try the copy in isn't empty");
    // The copy and the count see the same moment, however much is written meanwhile. This one waits while the copy is made.
    await db.query("SET statement_timeout = 0; SET idle_in_transaction_session_timeout = 0");
    await db.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const { rows } = await db.query<{ id: string }>("SELECT pg_export_snapshot() AS id");
    run(
      programs.dump,
      ["--format=custom", "--no-owner", "--no-privileges", `--snapshot=${rows[0]!.id}`],
      live,
      file,
      true,
    );
    const before = await contents(db);
    await db.query("COMMIT");
    if (!before.size) throw new Broke("The database has no tables");
    run(
      programs.restore,
      ["--exit-on-error", "--no-owner", "--no-privileges", `--dbname=${new URL(empty).pathname.slice(1)}`],
      empty,
      file,
      false,
    );
    const wrong = differences(before, await contents(back));
    if (wrong.length)
      throw new Broke(`${wrong.length} of ${before.size} tables came back different: ${wrong.join(", ")}`);
    return { tables: before.size, bytes: statSync(file).size };
  } finally {
    await Promise.allSettled([db.end(), back.end()]);
  }
}

if (import.meta.main) {
  const { DIRECT_DATABASE_URL, RESTORE_DATABASE_URL, PG_DUMP = "pg_dump", PG_RESTORE = "pg_restore" } = process.env,
    file = process.argv[2];
  try {
    if (!DIRECT_DATABASE_URL || !RESTORE_DATABASE_URL || !file)
      throw new Broke("An address or the file's name is missing");
    const { tables, bytes } = await backUp(DIRECT_DATABASE_URL, RESTORE_DATABASE_URL, file, {
      dump: PG_DUMP,
      restore: PG_RESTORE,
    });
    console.log(`The copy came back whole: ${tables} tables, ${Math.ceil(bytes / 1024)} KB.`);
  } catch (error) {
    const said = error instanceof Broke ? error.message : `stopped (${(error as { code?: string }).code ?? "unknown"})`;
    console.error(`::error::The backup failed: ${said}`);
    process.exitCode = 1;
  }
}
