// The migration behind Ask Ruken, rehearsed on databases of its own: it creates three tables and lets money be set aside for a help
// chat, the older Worker's writes still go in, and its rollback refuses a row and puts an empty database back exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { audit, fingerprint, oneByOne, statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice11_help_chat"))!;
const rollback = readFileSync("tests/scripts/rollback/slice11_help_chat.sql", "utf8");
const TABLES = ["RukenChat", "RukenChatMessage", "RukenChatReport"];
const ofLane = (statement: string) => statement.includes("AiHold_lane_check");

const people = `INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['mia','jo']) AS id;`;
const hold = (lane: string) =>
  `INSERT INTO "AiHold" (id,lane,month,micros,at) VALUES (gen_random_uuid()::text,'${lane}','2026-12-01',5,now());`;
const chat = (state = "helper", why = "NULL", waits = "NULL", done = "NULL", id = "chat", gist = "NULL") =>
  `INSERT INTO "RukenChat" (id,"userId",state,why,"waitsAt","doneAt",gist,"madeAt","lastAt") VALUES ('${id}','mia','${state}',${why},${waits},${done},${gist},now(),now());`;
const message = (writer = "member", words = "'Hi'", by = "NULL", page = "NULL") =>
  `INSERT INTO "RukenChatMessage" (id,"chatId",writer,words,"byId",page,"madeAt") VALUES ('m','chat','${writer}',${words},${by},${page},now());`;
const report = (note = "NULL") =>
  `INSERT INTO "RukenChatReport" ("messageId",reason,note,"madeAt") VALUES ('m','scam',${note},now());`;

it("only creates, but for the list of what money may be set aside for, and its rollback locks, checks and then drops", () => {
  const statements = statementsOf(sql(unit)),
    lanes = statements.filter(ofLane);
  expect(lanes.map(statement => statement.split(/\s+/).slice(3, 5).join(" "))).toEqual([
    "DROP CONSTRAINT",
    "ADD CONSTRAINT",
  ]);
  expect(() => audit(statements.filter(statement => !ofLane(statement)).join(";\n") + ";")).not.toThrow();
  const back = statementsOf(rollback);
  expect(back.filter(statement => !statement.startsWith("DO $$") && !ofLane(statement))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "RukenChat", "RukenChatMessage", "RukenChatReport", "AiHold" IN ACCESS EXCLUSIVE MODE',
    'DROP TABLE "RukenChatReport"',
    'DROP TABLE "RukenChatMessage"',
    'DROP TABLE "RukenChat"',
    'DROP TYPE "RukenChatWhy"',
    'DROP TYPE "RukenChatWriter"',
    'DROP TYPE "RukenChatState"',
    "COMMIT",
  ]);
  expect(back[3]).toStartWith("DO $$");
});

it("adds the chats and a lane and nothing else, keeps each rule of a chat, refuses to drop a row, restores an empty database exactly and applies again", async () => {
  const name = `ruken_slice11_chat_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await db.query(people + hold("words"));
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing. Once the lock is gone it goes in.
    await second.query(`BEGIN; LOCK TABLE "User" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));

    const forward = await whole(db);
    expect(forward.tables.map(table => table.tablename as string).sort()).toEqual(
      [...before.tables.map(table => table.tablename as string), ...TABLES].sort(),
    );
    expect(forward.functions).toEqual(before.functions);
    expect(forward.types).toHaveLength(before.types.length + 3);
    // Every older table is as it was, but for the one rule.
    const old = await fingerprint(db, TABLES),
      changed = old.filter((table, at) => !Bun.deepEquals(table, before.tables[at]));
    expect(changed.map(table => table.tablename)).toEqual(["AiHold"]);

    for (const lane of ["words", "pictures", "staff", "help"]) await undone(db, hold(lane));
    await undone(db, chat() + message() + report());
    await undone(
      db,
      chat("waiting", "'asked'", "now()") +
        message("person", "'Hi'", "'jo'") +
        chat("done", "'asked'", "NULL", "now()", "older"),
    );
    for (const [bad, constraint] of [
      [hold("other"), "AiHold_lane_check"],
      [chat() + chat("waiting", "'asked'", "now()", "NULL", "two"), "RukenChat_open_key"],
      [chat("waiting", "NULL", "now()"), "RukenChat_state_check"],
      [chat("waiting", "'asked'"), "RukenChat_state_check"],
      [chat("answered"), "RukenChat_state_check"],
      [chat("helper", "'asked'"), "RukenChat_state_check"],
      [chat("done"), "RukenChat_state_check"],
      [chat("helper", "NULL", "NULL", "now()"), "RukenChat_state_check"],
      [chat("helper", "NULL", "NULL", "NULL", "chat", "repeat('a',301)"), "RukenChat_words_check"],
      [chat() + message("member", "''"), "RukenChatMessage_words_check"],
      [chat() + message("member", "repeat('a',1001)"), "RukenChatMessage_words_check"],
      [chat() + message("helper", "'Hi'", "'jo'"), "RukenChatMessage_writer_check"],
      [chat() + message("person", "'Hi'", "NULL", "'/terms'"), "RukenChatMessage_writer_check"],
      [chat() + message() + report("repeat('a',501)"), "RukenChatReport_note_check"],
      [message(), "RukenChatMessage_chatId_fkey"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });

    // The rollback refuses a chat, and money set aside for one, as one query and as `psql -f` sends it.
    for (const [row, clear] of [
      [chat(), `DELETE FROM "RukenChat"`],
      [hold("help"), `DELETE FROM "AiHold" WHERE lane = 'help'`],
    ] as const) {
      await db.query(row);
      const populated = await whole(db);
      await expect(undone(db, rollback)).rejects.toThrow("slice11 rollback refused");
      expect((await oneByOne(db, rollback))[0]).toStartWith("slice11 rollback refused");
      expect(await whole(db)).toEqual(populated);
      await db.query(clear);
    }
    expect(await oneByOne(db, rollback)).toEqual([]);
    expect(await whole(db)).toEqual(before);

    // It goes in again, and the Prisma schema agrees with the SQL.
    await db.query(sql(unit));
    expect(await whole(db)).toEqual(forward);
    for (const folder of folders) if (folder > unit) await db.query(sql(folder));
    // Since the next one, a chat that is over can wait too, but only with a reason, and one that was answered can't.
    await undone(db, chat("done", "'report'", "now()", "now()"));
    for (const bad of [
      chat("done", "NULL", "now()", "now()"),
      chat("answered", "'asked'", "now()"),
      chat("helper", "NULL", "now()"),
      chat("waiting", "'asked'"),
    ])
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint: "RukenChat_state_check" });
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
