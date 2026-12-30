// What the migration rehearsals share: a reader for the SQL files, and a way to compare a whole database.
import type pg from "pg";

/**
 * Cuts SQL into statements in one walk. A semicolon cuts only outside a string, a quoted name, a dollar-quoted body and
 * a comment. Comments are left out, so a statement always starts with its own first word. Given a comma instead, it
 * cuts one statement into its actions, at the commas outside parentheses too.
 */
export function statementsOf(source: string, separator: ";" | "," = ";"): string[] {
  const statements: string[] = [];
  let current = "";
  let at = 0;
  let depth = 0;
  const cut = () => {
    if (current.trim()) statements.push(current.trim());
    current = "";
  };
  const end = (index: number, length: number) => {
    if (index < 0) throw new Error("The SQL ends inside a quote or a comment");
    return index + length;
  };
  while (at < source.length) {
    const from = at;
    const char = source[at]!;
    const tag =
      char === "$" && !/[\w$]/.test(source[at - 1] ?? "")
        ? /^\$(?:[A-Za-z_]\w*)?\$/.exec(source.slice(at, at + 66))?.[0]
        : undefined;
    if (source.startsWith("--", at)) {
      // Postgres ends one at either character.
      const line = source.slice(at).search(/[\n\r]/);
      at = line < 0 ? source.length : at + line;
      current += " ";
    } else if (source.startsWith("/*", at)) {
      // Postgres nests these.
      let nested = 0;
      do {
        const next = /\/\*|\*\//g;
        next.lastIndex = at;
        const mark = next.exec(source);
        at = end(mark?.index ?? -1, 2);
        nested += mark![0] === "/*" ? 1 : -1;
      } while (nested);
      current += " ";
    } else if (char === "'" || char === '"') {
      // A doubled quote reads as two quoted runs side by side. Only E'' strings take a backslash.
      const escapes = char === "'" && /(?:^|[^\w$])E$/i.test(source.slice(Math.max(0, at - 2), at));
      at++;
      while (at < source.length && source[at] !== char) at += escapes && source[at] === "\\" ? 2 : 1;
      at = end(at < source.length ? at : -1, 1);
      current += source.slice(from, at);
    } else if (tag) {
      at = end(source.indexOf(tag, at + tag.length), tag.length);
      current += source.slice(from, at);
    } else {
      at++;
      if (char === "(") depth++;
      if (char === ")") depth--;
      if (char === separator && (separator === ";" || depth === 0)) cut();
      else current += char;
    }
  }
  cut();
  return statements;
}

/** The one trigger that a file may put on an older table. A stream is a post, and a post and its stream's rows have to agree at COMMIT. */
const ON_OLDER =
  /^CREATE CONSTRAINT TRIGGER "CreatorPost_stream_whole" AFTER INSERT OR UPDATE OF "state" ON "CreatorPost"\s+DEFERRABLE INITIALLY DEFERRED\s/;

/**
 * Throws on anything but one transaction that holds the lock timeout and then the seven kinds below, each on a table this
 * same file creates. `prisma migrate deploy` sends each statement on its own, so the file has to open the transaction:
 * without one SET LOCAL does nothing, and a migration that fails halfway leaves its first half behind.
 */
export function audit(source: string) {
  const [begin, timeout, ...statements] = statementsOf(source);
  if (begin !== "BEGIN") throw new Error(`The file must open with BEGIN: ${begin}`);
  if (timeout !== "SET LOCAL lock_timeout = '5s'")
    throw new Error(`BEGIN must be followed by the lock timeout, not by ${timeout}`);
  if (statements.pop() !== "COMMIT") throw new Error("The file must end with COMMIT");
  const created = new Set<string>();
  for (const statement of statements) {
    const forbidden = /^(UPDATE|DELETE|INSERT|DROP|TRUNCATE|DO|ALTER\s+TYPE)\b/i.exec(statement);
    if (forbidden) throw new Error(`${forbidden[1]!.toUpperCase()} is not allowed: ${statement}`);
    if (/^CREATE TYPE "\w+" AS ENUM\s*\(/.test(statement)) continue;
    if (/^CREATE FUNCTION "\w+"\(\) RETURNS trigger\s/.test(statement) || ON_OLDER.test(statement)) continue;
    const table = /^CREATE TABLE "(\w+)"\s*\(/.exec(statement);
    if (table) {
      created.add(table[1]!);
      continue;
    }
    const target =
      /^ALTER TABLE "(\w+)" ADD CONSTRAINT "\w+"\s+(?:CHECK|FOREIGN KEY)\s*\(/.exec(statement) ??
      /^CREATE (?:UNIQUE )?INDEX "\w+" ON "(\w+)"\s*\(/.exec(statement) ??
      /^CREATE TRIGGER "\w+" BEFORE (?:INSERT|UPDATE|UPDATE OR DELETE|TRUNCATE) ON "(\w+)"\s/.exec(statement) ??
      /^CREATE TRIGGER "PlayerCounted_(?:fits|open_period)" AFTER INSERT ON "(PlayerCounted)"\s+REFERENCING NEW TABLE AS inserted\s+FOR EACH STATEMENT EXECUTE FUNCTION "PlayerCounted_(?:fits|open_period)"\(\)$/.exec(
        statement,
      ) ??
      /^CREATE CONSTRAINT TRIGGER "\w+" AFTER INSERT(?: OR UPDATE)? ON "(\w+)"\s+DEFERRABLE INITIALLY DEFERRED\s/.exec(
        statement,
      );
    if (!target) throw new Error(`Not one of the seven kinds: ${statement}`);
    if (statement.startsWith("ALTER") && statementsOf(statement, ",").length > 1)
      throw new Error(`More than one action: ${statement}`);
    if (!created.has(target[1]!)) throw new Error(`"${target[1]!}" is not made by this file: ${statement}`);
  }
}

export const values = async (db: pg.Client, query: string, params: unknown[] = []) =>
  (await db.query({ text: query, values: params, rowMode: "array" })).rows.map(row => row[0] as string);

/** Without the columns' numbers: one that was dropped keeps its number, so the same column added again has the next. */
export const unnumbered = (all: unknown): unknown =>
  JSON.parse(
    JSON.stringify(all, (key, value: unknown) =>
      ["ordinal_position", "dtd_identifier"].includes(key) ? undefined : value,
    ),
  );

/** Every table's columns (without the database's own name), constraints, indexes, triggers and rows. */
export async function fingerprint(db: pg.Client, exclude: string[] = []) {
  const found = (
    await db.query(
      `
    SELECT t.tablename,
      (SELECT json_agg(to_jsonb(c) - '{table_catalog,udt_catalog}'::text[] ORDER BY ordinal_position) FROM information_schema.columns c
       WHERE table_schema='public' AND table_name=t.tablename) AS columns,
      (SELECT json_agg(ARRAY[conname::text,pg_get_constraintdef(oid)] ORDER BY conname)
       FROM pg_constraint WHERE conrelid=quote_ident(t.tablename)::regclass) AS constraints,
      (SELECT json_agg(indexdef ORDER BY indexname) FROM pg_indexes i
       WHERE i.schemaname='public' AND i.tablename=t.tablename) AS indexes,
      (SELECT json_agg(pg_get_triggerdef(oid) ORDER BY tgname) FROM pg_trigger
       WHERE tgrelid=quote_ident(t.tablename)::regclass AND NOT tgisinternal) AS triggers
    FROM pg_tables t WHERE schemaname='public' AND NOT (tablename=ANY($1)) ORDER BY tablename`,
      [exclude],
    )
  ).rows;
  for (const table of found)
    table.data = await values(db, `SELECT md5(row_to_json(t)::text) AS hash FROM "${table.tablename}" t ORDER BY hash`);
  return found;
}
const typesOf = async (db: pg.Client) =>
  (
    await db.query(`SELECT typname, json_agg(enumlabel ORDER BY enumsortorder) AS labels
  FROM pg_type JOIN pg_enum ON enumtypid=pg_type.oid WHERE typnamespace='public'::regnamespace GROUP BY typname ORDER BY typname`)
  ).rows;
export const functionsOf = (db: pg.Client) =>
  values(
    db,
    `SELECT pg_get_functiondef(oid) FROM pg_proc
  WHERE pronamespace='public'::regnamespace ORDER BY proname`,
  );
export const whole = async (db: pg.Client, exclude: string[] = []) => ({
  tables: await fingerprint(db, exclude),
  types: await typesOf(db),
  functions: await functionsOf(db),
});

/** Runs a query and puts everything back, whether it worked or not. */
export async function undone(db: pg.Client, query: string) {
  await db.query("BEGIN");
  try {
    await db.query(query);
  } finally {
    await db.query("ROLLBACK");
  }
}

/** Sends a file as `psql -f` does: each statement on its own, going on after an error. Answers what went wrong. */
export async function oneByOne(db: pg.Client, source: string) {
  const errors: string[] = [];
  for (const statement of statementsOf(source))
    await db.query(statement).catch((error: Error) => errors.push(error.message));
  return errors;
}
