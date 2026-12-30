// The migration behind the versions players pick from, rehearsed on databases of its own: writes from the Worker before it still go in,
// its own rules hold, and its rollback refuses to lose a version or an answer and puts the database back exactly.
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
const unit = folders.find(folder => folder.endsWith("_slice4b_editions"))!;
const rollback = readFileSync("tests/scripts/rollback/slice4b_editions.sql", "utf8");

const pull = (id: string) =>
  `INSERT INTO "GamePull" (id,"gameId","commitSha","fileCount","totalBytes","pulledAt","connectHosts") VALUES ('${id}','g','${"a".repeat(40)}',1,1,now(),'{}');`;
const check = (
  id: string,
  kind: string,
) => `INSERT INTO "ListingCheck" (id,"gameId",kind,"listingId",code,version,decision,reasons,"byId",at)
  VALUES ('${id}','g','${kind}','${id}','a-code',1,'accepted','{}','staff',now());`;
const old =
  `INSERT INTO "User" (id,name,email,"updatedAt") VALUES ('maker','Dana','maker@example.com',now()),('staff','Sam','staff@example.com',now());
  INSERT INTO "Game" (id,"publicId",slug,name,"updatedAt","makerUserId") VALUES ('g','testmoss22','moss','Moss',now(),'maker');` +
  pull("p1") +
  check("c1", "extra") +
  check("c0", "language");
const edition = (set: Record<string, string> = {}) => {
  const all = {
    id: "'e'",
    '"gameId"': "'g'",
    code: "'classic'",
    name: "'Classic'",
    line: "'As it was.'",
    adults: "false",
    '"changedAt"': "now()",
    '"createdAt"': "now()",
    ...set,
  };
  return `INSERT INTO "GameEdition" (${Object.keys(all).join()}) VALUES (${Object.values(all).join()});`;
};
const rated = { '"contentAnswers"': "'{}'", '"ageRating"': "'age_3'" };
const live = {
  '"livePullId"': "'p1'",
  '"liveName"': "'Classic'",
  '"liveLine"': "'As it was.'",
  '"liveAge"': "'age_3'",
  '"liveAt"': "now()",
};

it("locks before it checks, and checks before it drops", () => {
  const statements = statementsOf(rollback);
  expect(statements.slice(0, 3)).toEqual([
    "BEGIN",
    "SET LOCAL lock_timeout = '5s'",
    'LOCK TABLE "GamePull", "GameEdition", "ListingCheck" IN ACCESS EXCLUSIVE MODE',
  ]);
  expect(statements[3]).toStartWith("DO $$");
  expect(statements.at(-1)).toBe("COMMIT");
});

it("lets the older Worker write, keeps a version whole, refuses to lose one, and undoes itself exactly", async () => {
  const name = `ruken_slice4b_editions_${crypto.randomUUID().replaceAll("-", "")}`,
    address = new URL("/" + name, database).href;
  const admin = new pg.Client({ connectionString: database }),
    db = new pg.Client({ connectionString: address });
  await admin.connect();
  try {
    await admin.query(`CREATE DATABASE "${name}"`);
    await db.connect();
    for (const folder of folders) if (folder < unit) await db.query(sql(folder));
    await db.query(old);
    const before = await whole(db);
    await db.query(sql(unit));
    const forward = await whole(db);

    // What the Worker before it writes, and each kind of version there can be.
    await undone(db, pull("p2") + check("c2", "achievement") + `UPDATE "Game" SET "livePullId"='p2';`);
    for (const good of [
      {},
      rated,
      { ...rated, ...live },
      { ...rated, state: "'waiting'", '"sentAt"': "now()", '"newPullId"': "'p1'" },
      { '"goneAt"': "now()" },
      { adults: "true", '"contentAnswers"': "'{}'", '"ageRating"': "'age_18'", '"contentMarks"': "'{gore}'" },
    ] as Record<string, string>[])
      await undone(db, edition(good));
    for (const [bad, constraint] of [
      [edition({ code: "'Not A Code'" }), "GameEdition_code_check"],
      [edition({ name: "''" }), "GameEdition_words_check"],
      [edition({ line: `'${"x".repeat(61)}'` }), "GameEdition_words_check"],
      [edition({ '"repoFullName"': "'a/b'", '"zipName"': "'a.zip'" }), "GameEdition_from_check"],
      [edition({ ...rated, adults: "true" }), "GameEdition_age_check"],
      [edition({ ...rated, '"ageRating"': "'age_18'", '"contentMarks"': "'{gore}'" }), "GameEdition_age_check"],
      [edition({ '"ageRating"': "'age_3'" }), "GameEdition_age_check"],
      [edition({ ...rated, state: "'waiting'", '"sentAt"': "now()" }), "GameEdition_sent_check"],
      [edition({ ...live, '"liveName"': "NULL" }), "GameEdition_live_check"],
      [edition({ ...rated, ...live, '"goneAt"': "now()" }), "GameEdition_gone_check"],
      [edition() + edition({ id: "'f'" }), "GameEdition_gameId_code_key"],
    ] as const)
      await expect(undone(db, bad), bad).rejects.toMatchObject({ constraint });

    for (const [row, back, why] of [
      [edition({ '"goneAt"': "now()" }), `DELETE FROM "GameEdition";`, "a game has a version to pick"],
      [
        check("c3", "edition"),
        `ALTER TABLE "ListingCheck" DISABLE TRIGGER USER; DELETE FROM "ListingCheck" WHERE id='c3'; ALTER TABLE "ListingCheck" ENABLE TRIGGER USER;`,
        "staff answered about a version",
      ],
    ] as const) {
      await db.query(row);
      expect((await oneByOne(db, rollback))[0]).toContain(why);
      await db.query(back);
      expect(await whole(db)).toEqual(forward);
    }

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
