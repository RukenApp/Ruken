// The migration behind a game's own languages, rehearsed on databases of its own: it adds a kind of listing, a column and two tables, keeps each
// rule, says nothing to the older Worker, and its rollback takes them out again and leaves everything else exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { statementsOf, undone, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice4b_languages"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_languages.sql", "utf8");

const people = `INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['fern','jo']) AS id;
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','abcdefghij','moss-run','fern','Moss Run',now());
  INSERT INTO "AchievementDraft" (id,"gameId",code,title,"updatedAt") VALUES ('w','g','win','Win',now());
  INSERT INTO "OwnerAsk" (id,"gameId","awardId","byId",at) VALUES ('page','g',NULL,'jo',now()),('award','g','w','jo',now());`;
const language = (code = "fr", id = code) =>
  `INSERT INTO "GameLanguage" (id,"gameId",code,words,"acceptedAt") VALUES ('${id}','g','${code}','[]',now());`;
const draft = (code = "fr", more = "", id = code) =>
  `INSERT INTO "LanguageDraft" (id,"gameId",code,lines,"updatedAt") VALUES ('${id}','g','${code}','[]',now());` + more;
const ask = (languageId: string | null, id = "a") =>
  `INSERT INTO "OwnerAsk" (id,"gameId","languageId","byId",at) VALUES ('${id}','g',${languageId === null ? "NULL" : `'${languageId}'`},'jo',now());`;

it("only adds: a kind, a column that is empty for every row there is, two tables, and what holds them", () => {
  const kinds = statementsOf(sql(unit)).map(statement =>
    statement
      .replace(/\s+/g, " ")
      .replace(/^(CREATE TABLE "\w+").*/, "$1")
      .replace(/^(CREATE (?:UNIQUE )?INDEX).*/, "$1")
      .replace(/^(ALTER TABLE "\w+" ADD (?:CONSTRAINT)).*/, "$1"),
  );
  expect(kinds.filter(kind => !kind.startsWith("CREATE") && !kind.endsWith("ADD CONSTRAINT"))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    `ALTER TYPE "ListingKind" ADD VALUE 'language'`,
    'ALTER TABLE "OwnerAsk" ADD COLUMN "languageId" TEXT',
    'DROP INDEX "OwnerAsk_game_key"',
    "COMMIT",
  ]);
  expect(kinds.filter(kind => kind.startsWith("CREATE TABLE"))).toEqual([
    'CREATE TABLE "GameLanguage"',
    'CREATE TABLE "LanguageDraft"',
  ]);
  expect(statementsOf(rollback).map(statement => statement.replace(/\s+/g, " "))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "OwnerAsk", "LanguageDraft", "GameLanguage" IN ACCESS EXCLUSIVE MODE',
    'DELETE FROM "OwnerAsk" WHERE "languageId" IS NOT NULL',
    'DROP INDEX "OwnerAsk_game_key"',
    'ALTER TABLE "OwnerAsk" DROP COLUMN "languageId"',
    'CREATE UNIQUE INDEX "OwnerAsk_game_key" ON "OwnerAsk"("gameId") WHERE "awardId" IS NULL',
    'DROP TABLE "LanguageDraft"',
    'DROP TABLE "GameLanguage"',
    "COMMIT",
  ]);
});

it("goes in under a studio that is at work, keeps each rule, and comes out again without a trace but the kind", async () => {
  const name = `ruken_slice4b_languages_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await db.query(people);
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing. Once the lock is gone it goes in.
    await second.query(`BEGIN; LOCK TABLE "OwnerAsk" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
    expect((await db.query(`SELECT id, "languageId" FROM "OwnerAsk" ORDER BY id`)).rows).toEqual([
      { id: "award", languageId: null },
      { id: "page", languageId: null },
    ]);

    // The game's own ask stands beside one about each language, and a draft that goes takes its ask along.
    await undone(
      db,
      language("pt-BR") +
        draft("fr") +
        draft("zh-Hans") +
        ask("fr") +
        ask("zh-Hans", "b") +
        `DELETE FROM "LanguageDraft" WHERE id = 'fr';`,
    );
    for (const [bad, constraint] of [
      [language() + language("fr", "other"), "GameLanguage_gameId_code_key"],
      [draft() + draft("fr", "", "other"), "LanguageDraft_gameId_code_key"],
      [language("en"), "GameLanguage_code_check"],
      [draft("en"), "LanguageDraft_code_check"],
      [draft("FR"), "LanguageDraft_code_check"],
      [draft("fr", `UPDATE "LanguageDraft" SET state = 'waiting';`), "LanguageDraft_sent_check"],
      [draft() + ask("fr") + ask("fr", "b"), "OwnerAsk_languageId_key"],
      [ask(null), "OwnerAsk_game_key"],
      [language() + `DELETE FROM "Game" WHERE id = 'g';`, undefined],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject(
        constraint ? { constraint } : { code: expect.stringMatching(/^23/) },
      );

    // Players read one and an ask waits when it is undone. The answer staff gave about it stays, as every answer does.
    const forward = await whole(db);
    await db.query(language("pt-BR") + draft() + ask("fr"));
    await db.query(rollback);
    const kinds = async () =>
      (await db.query(`SELECT unnest(enum_range(NULL::"ListingKind"))::text AS kind`)).rows.map(
        ({ kind }: { kind: string }) => kind,
      );
    expect(await kinds()).toEqual(["extra", "achievement", "language"]);
    // Only the kind is left, which Postgres can't take out.
    const less = (all: unknown): unknown =>
      JSON.parse(
        JSON.stringify(all, (key, value: unknown) =>
          ["ordinal_position", "dtd_identifier"].includes(key)
            ? undefined
            : Array.isArray(value)
              ? value.filter(one => one !== "language")
              : value,
        ),
      );
    expect(less(await whole(db))).toEqual(less(before));
    // It goes in again, but for the kind that is there already.
    await db.query(sql(unit).replace(`ADD VALUE 'language'`, `ADD VALUE IF NOT EXISTS 'language'`));
    expect(less(await whole(db))).toEqual(less(forward));

    // The Prisma schema agrees with the SQL.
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
