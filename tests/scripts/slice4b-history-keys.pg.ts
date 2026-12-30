// The migration behind a game's history and the keys with a role, rehearsed on databases of its own: it adds four tables and four columns, keeps
// each rule, says nothing to the older Worker, and its rollback takes them out again and leaves everything else exactly.
import { expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";
import { statementsOf, undone, unnumbered, whole } from "../support/migrations.ts";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const folders = readdirSync("prisma/migrations")
  .filter(folder => /^\d/.test(folder))
  .sort();
const sql = (folder: string) => readFileSync(`prisma/migrations/${folder}/migration.sql`, "utf8");
/** Found by name, so a new date changes nothing here. */
const unit = folders.find(folder => folder.endsWith("_slice4b_history_keys"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_history_keys.sql", "utf8");

const people = `INSERT INTO "User" (id,name,email,"updatedAt") SELECT id,id,id||'@test.ruken.invalid',now() FROM unnest(ARRAY['fern','mia','jo']) AS id;
  INSERT INTO "Studio" ("userId","startedAt") VALUES ('fern',now());
  INSERT INTO "StudioMember" ("studioId","userId",role,"joinedAt",working) VALUES ('fern','mia','owner',now(),true),('fern','jo','numbers',now(),true);
  INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','abcdefghij','moss-run','fern','Moss Run',now());`;
const change = (more = "", values = "") =>
  `INSERT INTO "GameChange" (id,"gameId",what,"byId",at${more}) VALUES (900,'g','about','jo',now()${values});`;
const key = (role = "numbers", edits = false, name = "Build") =>
  `INSERT INTO "HelperKey" (id,"userId","makerId",name,"keyHash",role,edits,"createdAt") VALUES ('k','jo','fern','${name}','h','${role}',${edits},now());`;
const signIn = `INSERT INTO "ComputerSignIn" (id,code,"deviceSecretHash",name,"expiresAt") VALUES ('s','c','d','Laptop',now());`;

it("only adds: four tables, four columns that are empty in every row there is, and what holds them", () => {
  const kinds = statementsOf(sql(unit)).map(statement =>
    statement
      .replace(/\s+/g, " ")
      .replace(/^(CREATE (?:TABLE|TYPE) "\w+").*/, "$1")
      .replace(/^(CREATE (?:UNIQUE )?INDEX).*/, "$1")
      .replace(/^(ALTER TABLE "\w+" ADD (?:CONSTRAINT)).*/, "$1"),
  );
  expect(kinds.filter(kind => !kind.startsWith("CREATE") && !kind.endsWith("ADD CONSTRAINT"))).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'ALTER TABLE "ComputerSignIn" ADD COLUMN "edits" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "helperOfId" TEXT, ADD COLUMN "makerId" TEXT, ADD COLUMN "role" "StudioRole"',
    "COMMIT",
  ]);
  expect(kinds.filter(kind => /^CREATE T/.test(kind))).toEqual([
    'CREATE TYPE "ChangeKind"',
    ...["GameChange", "HelperKey", "GitHubSend", "GitHubSeen"].map(name => `CREATE TABLE "${name}"`),
  ]);
  // Only sign-ins that are on their way are read under the lock, and each of those is there for minutes.
  expect(new Set(kinds.filter(kind => kind.endsWith("ADD CONSTRAINT")))).toEqual(
    new Set(
      ["ComputerSignIn", "GameChange", "HelperKey", "GitHubSend", "GitHubSeen"].map(
        name => `ALTER TABLE "${name}" ADD CONSTRAINT`,
      ),
    ),
  );
});

it("goes in under a studio that is at work, keeps each rule, and comes out again without a trace", async () => {
  const name = `ruken_slice4b_history_keys_${crypto.randomUUID().replaceAll("-", "")}`,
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
    await db.query(people + signIn);
    const before = await whole(db);

    // Behind a held lock it gives up and leaves nothing. Once the lock is gone it goes in.
    await second.query(`BEGIN; LOCK TABLE "ComputerSignIn" IN ACCESS EXCLUSIVE MODE`);
    await expect(db.query(sql(unit))).rejects.toMatchObject({ code: "55P03" });
    await db.query("ROLLBACK");
    await second.query("ROLLBACK");
    expect(await whole(db)).toEqual(before);
    await db.query(sql(unit));
    // The older Worker writes none of the new columns.
    await undone(db, `UPDATE "ComputerSignIn" SET answer = 'yes', "userId" = 'jo';`);

    const role = `answer = 'role', "helperOfId" = 'jo', "makerId" = 'fern', role = 'numbers'`;
    await undone(
      db,
      change() +
        `UPDATE "GameChange" SET "undoneAt" = now(); INSERT INTO "GameChange" (id,"gameId",what,at,"undoesId",helper) VALUES (901,'g','about',now(),900,'GitHub');` +
        key() +
        key("owner").replace("'k'", "'l'").replace("'h'", "'i'") +
        `UPDATE "ComputerSignIn" SET ${role}, edits = true;`,
    );
    for (const [bad, constraint] of [
      [change(`,"undoesId","undoneAt"`, ",900,now()"), "GameChange_undone_check"],
      [change(",helper", ",''"), "GameChange_helper_check"],
      [
        change() + change().replace("900", "901") + `UPDATE "GameChange" SET "undoesId" = 900;`,
        "GameChange_undoesId_key",
      ],
      [key("owner", true), "HelperKey_owner_check"],
      [key("numbers", false, ""), "HelperKey_name_check"],
      [key() + key().replace("'k'", "'l'"), "HelperKey_keyHash_key"],
      [`UPDATE "ComputerSignIn" SET answer = 'role';`, "ComputerSignIn_role_check"],
      [`UPDATE "ComputerSignIn" SET ${role}, "userId" = 'jo';`, "ComputerSignIn_role_check"],
      [`UPDATE "ComputerSignIn" SET answer = 'yes', role = 'owner';`, "ComputerSignIn_role_check"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });
    // Its person's account goes, and the line stays without them.
    await undone(
      db,
      change() + key() + `DELETE FROM "StudioMember" WHERE "userId" = 'jo'; DELETE FROM "User" WHERE id = 'jo';`,
    );

    // There are lines, keys and a Yes on its way when it is undone. The Yes gives nothing then.
    const forward = await whole(db);
    await db.query(
      change() +
        key() +
        `INSERT INTO "GitHubSend" VALUES ('fern','mia',now()); INSERT INTO "GitHubSeen" VALUES ('g','abc',now());`,
    );
    await db.query(rollback);
    expect(await whole(db)).toEqual(before);
    // It goes in again. A column that was dropped keeps its number, so the new one has the next.
    await db.query(sql(unit));
    expect(unnumbered(await whole(db))).toEqual(unnumbered(forward));

    // The Prisma schema agrees with the SQL.
    // An undo that was written before it could say so itself says so after.
    await db.query(
      change() + `INSERT INTO "GameChange" (id,"gameId",what,at,"undoesId") VALUES (901,'g','about',now(),900);`,
    );
    for (const folder of folders) if (folder > unit) await db.query(sql(folder));
    expect((await db.query(`SELECT id, "isUndo" FROM "GameChange" ORDER BY id`)).rows).toEqual([
      { id: 900, isUndo: false },
      { id: 901, isUndo: true },
    ]);
    for (const bad of [
      `UPDATE "GameChange" SET "isUndo" = false;`,
      `UPDATE "GameChange" SET "undoneAt" = now() WHERE "isUndo";`,
    ])
      await expect(undone(db, bad), bad).rejects.toMatchObject({ code: "23514" });
    execFileSync(
      "pnpm",
      ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
      {
        env: { PATH: process.env.PATH, HOME: process.env.HOME, DATABASE_URL: address, DIRECT_DATABASE_URL: address },
      },
    );
    // The one rollback takes that column out too.
    await undone(db, rollback.replace(/^(BEGIN|COMMIT|SET LOCAL.*);$/gm, ""));
  } finally {
    await Promise.allSettled([db.end(), second.end()]);
    await admin.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await admin.end();
  }
}, 120_000);
