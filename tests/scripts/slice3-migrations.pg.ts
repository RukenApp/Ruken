import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_slice3_${process.pid}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const migrations = "prisma/migrations";
const forward = (folder: string) => db.query(readFileSync(`${migrations}/${folder}/migration.sql`, "utf8"));
const back = (unit: string) => db.query(readFileSync(`tests/scripts/rollback/slice3_${unit}.sql`, "utf8"));
const units = [
  "20261218181500_slice3_accounts_country_age",
  "20261218181600_slice3_game_page_data",
  "20261218181700_slice3_coinflow_membership",
];
const billing = ["BillingCustomer", "PremiumMembership", "CheckoutIntent", "WebhookInbox", "MembershipStart"];
const snapshot = async () => {
  const rows: Record<string, unknown> = {};
  for (const table of ["User", "MakerPage", "Game", ...billing])
    rows[table] = (await db.query(`SELECT row_to_json(t)::text AS data FROM "${table}" t ORDER BY id`)).rows;
  return rows;
};
let legacy: Awaited<ReturnType<typeof snapshot>>;

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  await db.connect();
  for (const folder of readdirSync(migrations).sort()) {
    if (folder > "20261217063000_clip_ladders") break;
    await forward(folder);
  }
  await db.query(`
    INSERT INTO "User" (id, name, email, "updatedAt") VALUES ('v1','Dana','dana@test.ruken.invalid',now());
    INSERT INTO "MakerPage" (id, "userId", handle, name, "updatedAt") VALUES ('p','v1','dana-plays','Dana',now());
    INSERT INTO "Game" (id,"publicId",slug,"makerUserId",name,"updatedAt") VALUES ('g','testorbit2','orbit','v1','Orbit',now());
    INSERT INTO "BillingCustomer" (id,"userId","stripeCustomerId") VALUES ('b','v1','customer');
    INSERT INTO "PremiumMembership" (id,"userId","stripeSubscriptionId",plan,state,"currentPeriodEnd","updatedAt")
      VALUES ('m','v1','sub','annual','active',now(),now());
    INSERT INTO "CheckoutIntent" (id,"userId",plan,"stripeCheckoutSessionId","returnTo","updatedAt")
      VALUES ('c','v1','annual','session','/feed',now());
    INSERT INTO "WebhookInbox" (id,"deliveryId",payload,"receivedAt","updatedAt") VALUES ('w','event','{}',now(),now());
    INSERT INTO "MembershipStart" (id,"userId","checkoutIntentId","stripeSubscriptionId",plan,"startedAt")
      VALUES ('s','v1','c','sub','annual',now());
  `);
  legacy = await snapshot();
  for (const unit of units) await forward(unit);
}, 60_000);

afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE IF EXISTS "${name}"`);
  await admin.end();
});

async function appendOnly() {
  for (const sql of [`UPDATE "MembershipStart" SET plan='monthly'`, `DELETE FROM "MembershipStart"`])
    await expect(db.query(sql)).rejects.toThrow("MembershipStart is append-only");
}

it("preserves all V1 fields and the append-only trigger through forward, back and forward", async () => {
  const migrated = await snapshot();
  for (const table of billing)
    expect((await db.query(`SELECT provider FROM "${table}"`)).rows).toEqual([{ provider: "stripe" }]);
  expect((await db.query('SELECT "isBetaFree" FROM "PremiumMembership"')).rows).toEqual([{ isBetaFree: false }]);
  expect((await db.query('SELECT controls, genres FROM "Game"')).rows).toEqual([{ controls: ["gamepad"], genres: [] }]);
  await appendOnly();
  await back("coinflow_membership");
  await back("game_page_data");
  await back("accounts_country_age");
  expect(await snapshot()).toEqual(legacy);
  await appendOnly();
  await expect(db.query(`UPDATE "MakerPage" SET handle='dana.plays'`)).rejects.toMatchObject({
    constraint: "MakerPage_handle_check",
  });
  for (const table of billing.filter(table => table !== "WebhookInbox")) {
    const column =
      table === "BillingCustomer"
        ? "stripeCustomerId"
        : table === "CheckoutIntent"
          ? "stripeCheckoutSessionId"
          : "stripeSubscriptionId";
    const required = await db.query(
      `SELECT is_nullable FROM information_schema.columns WHERE table_name=$1 AND column_name=$2`,
      [table, column],
    );
    expect(required.rows).toEqual([{ is_nullable: "NO" }]);
  }
  for (const unit of units) await forward(unit);
  expect(await snapshot()).toEqual(migrated);
  await appendOnly();
  // Compare Prisma with the current head after rehearsing the Slice 3 rollback.
  for (const folder of readdirSync(migrations).sort())
    if (/^\d/.test(folder) && folder > units.at(-1)!) await forward(folder);
  execFileSync(
    "pnpm",
    ["exec", "prisma", "migrate", "diff", "--from-config-datasource", "--to-schema", "prisma/schema", "--exit-code"],
    {
      env: {
        PATH: process.env.PATH,
        HOME: process.env.HOME,
        DATABASE_URL: connectionString,
        DIRECT_DATABASE_URL: connectionString,
      },
    },
  );
}, 60_000);

async function rejects(table: string, check: string, ...assignments: string[]) {
  for (const assignment of assignments)
    await expect(db.query(`UPDATE "${table}" SET ${assignment}`)).rejects.toMatchObject({
      constraint: `${table}_${check}_check`,
    });
}

it("keeps V1 hyphens and refuses rollback once a dotted handle is in use", async () => {
  await db.query(`UPDATE "MakerPage" SET handle='abc-123.def'`);
  await rejects(
    "MakerPage",
    "handle",
    "handle='ab'",
    "handle=repeat('a',31)",
    "handle='.abc'",
    "handle='a.-b'",
    "handle='abc.'",
  );
  await db.query(`UPDATE "MakerPage" SET handle='dana.plays'`);
  await expect(back("accounts_country_age")).rejects.toMatchObject({ constraint: "MakerPage_handle_check" });
  await db.query("ROLLBACK");
  expect((await db.query('SELECT handle FROM "MakerPage"')).rows).toEqual([{ handle: "dana.plays" }]);
});

it("checks countries, regions, paired age evidence, waitlist numbers, providers and tiers", async () => {
  await rejects("User", "countryCode", `"countryCode"='us'`, `"countryCode"='USA'`);
  await rejects("User", "regionCode", `"regionCode"=''`, `"regionCode"=repeat('a',65)`);
  await rejects(
    "User",
    "ageCheck",
    `"ageVerifiedAt"=now()`,
    `"ageCheckTier"='face'`,
    `"ageVerifiedAt"=now(), "ageCheckTier"='other'`,
  );
  await db.query(`
    UPDATE "User" SET "countryCode"='US', "regionCode"=repeat('a',64), "ageVerifiedAt"=now(), "ageCheckTier"='id';
    INSERT INTO "CountryWaitlist" (id,"countryCode","phoneNumber") VALUES ('one','US','+12345678');
    INSERT INTO "AgeCheckAttempt" (id,"userId",provider,"providerSessionId",tier) VALUES ('one','v1','didit','session','id');
  `);
  await rejects("CountryWaitlist", "countryCode", `"countryCode"='uk'`);
  await rejects(
    "CountryWaitlist",
    "phoneNumber",
    `"phoneNumber"='+1234567'`,
    `"phoneNumber"='12345678'`,
    `"phoneNumber"='+1234567890123456'`,
  );
  await rejects("AgeCheckAttempt", "provider", "provider='other'");
  await rejects("AgeCheckAttempt", "tier", "tier='other'");
});

it("checks the game page, picture metadata and post limits", async () => {
  await db.query(`
    UPDATE "Game" SET about=repeat('a',280), controls='{gamepad,touch,keyboard_mouse}';
    INSERT INTO "GamePicture" (id,"gameId",position,key,"contentType",bytes,alt,"updatedAt")
      VALUES ('one','g',9,'pictures/testorbit2/1234567890abcdef.webp','image/webp',1,'Sample',now());
    INSERT INTO "GameUpdate" (id,"gameId",title,body,"publishedAt","updatedAt")
      VALUES ('one','g',repeat('t',120),repeat('b',2000),now(),now());
  `);
  await rejects("Game", "about", "about=repeat('a',281)");
  await rejects(
    "Game",
    "controls",
    "controls=NULL",
    "controls='{}'",
    "controls='{touch}'",
    "controls='{gamepad,other}'",
    "controls='{gamepad,NULL}'",
  );
  await rejects("GamePicture", "position", "position=-1", "position=10");
  for (const field of ["width", "height", "bytes"]) await rejects("GamePicture", field, field + "=0", field + "=-1");
  for (const key of [
    "photos/testorbit2/1234567890abcdef.png",
    "pictures/testorbit2/1234567890abcdef.svg",
    "pictures/testorbit1/1234567890abcdef.jpg",
    "pictures/testorbit2/12345678.png",
  ]) {
    await rejects("GamePicture", "key", `key='${key}'`);
    await rejects("GameUpdate", "pictureKey", `"pictureKey"='${key}'`);
  }
  await rejects("GameUpdate", "title", "title=''", "title=repeat('a',121)");
  await rejects("GameUpdate", "body", "body=''", "body=repeat('a',2001)");
  await expect(db.query(`DELETE FROM "Game" WHERE id='g'`)).rejects.toMatchObject({
    constraint: "GamePicture_gameId_fkey",
  });
});

it("requires known providers and an id, including on new append-only rows", async () => {
  for (const table of billing.filter(table => table !== "MembershipStart"))
    await rejects(table, "provider", "provider='other'");
  await rejects("BillingCustomer", "id", '"stripeCustomerId"=NULL');
  await rejects("PremiumMembership", "id", '"stripeSubscriptionId"=NULL');
  await rejects("CheckoutIntent", "id", '"stripeCheckoutSessionId"=NULL');
  for (const [provider, sub, check] of [
    ["other", "sub", "provider"],
    ["fake", null, "id"],
  ]) {
    await expect(
      db.query(
        `INSERT INTO "MembershipStart" (id,"userId","checkoutIntentId",provider,"providerSubscriptionId",plan,"startedAt")
      VALUES ('bad','v1','bad',$1,$2,'monthly',now())`,
        [provider, sub],
      ),
    ).rejects.toMatchObject({ constraint: `MembershipStart_${check}_check` });
  }
  await db.query(`INSERT INTO "MembershipStart" (id,"userId","checkoutIntentId","stripeSubscriptionId",plan,"startedAt")
    VALUES ('later','v1','later','sub','monthly',now())`);
  await appendOnly();
});

it.each(["fake", "coinflow"])("accepts %s without Stripe ids and blocks unsafe rollback", async provider => {
  await db.query(`INSERT INTO "User" (id,name,email,"updatedAt") VALUES ($1,$1,$1 || '@test.ruken.invalid',now())`, [
    provider,
  ]);
  await db.query(`INSERT INTO "BillingCustomer" (id,"userId",provider,"providerCustomerId") VALUES ($1,$1,$1,$1)`, [
    provider,
  ]);
  await db.query(
    `INSERT INTO "PremiumMembership" (id,"userId",provider,"providerSubscriptionId",plan,state,"currentPeriodEnd","updatedAt")
    VALUES ($1,$1,$1,$1,'monthly','active',now(),now())`,
    [provider],
  );
  await db.query(
    `INSERT INTO "CheckoutIntent" (id,"userId",provider,"providerSessionId",plan,"returnTo","updatedAt")
    VALUES ($1,$1,$1,$1,'monthly','/feed',now())`,
    [provider],
  );
  await db.query(
    `INSERT INTO "WebhookInbox" (id,provider,"deliveryId",payload,"receivedAt","updatedAt") VALUES ($1,$1,$1,'{}',now(),now())`,
    [provider],
  );
  await db.query(
    `INSERT INTO "MembershipStart" (id,"userId","checkoutIntentId",provider,"providerSubscriptionId",plan,"startedAt")
    VALUES ($1,$1,$1,$1,$1,'monthly',now())`,
    [provider],
  );
  const before = await snapshot();
  await expect(back("coinflow_membership")).rejects.toThrow("Non-Stripe rows require point-in-time restore");
  await db.query("ROLLBACK");
  expect(await snapshot()).toEqual(before);
  await appendOnly();
});
