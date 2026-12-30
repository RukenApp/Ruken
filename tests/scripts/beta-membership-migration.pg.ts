import { afterAll, beforeAll, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import pg from "pg";

const database = process.env.TEST_DATABASE_URL;
if (!database) throw new Error("TEST_DATABASE_URL is required");
const name = `ruken_beta_${crypto.randomUUID().replaceAll("-", "")}`;
const connectionString = new URL("/" + name, database).href;
const admin = new pg.Client({ connectionString: database });
const db = new pg.Client({ connectionString });
const migrations = "prisma/migrations";
const sql = (folder: string) => readFileSync(`${migrations}/${folder}/migration.sql`, "utf8");

const beta = "20261221090300_beta_membership_provider";
const folders = readdirSync(migrations)
  .filter(folder => /^\d/.test(folder))
  .sort();
const forward = sql(beta);
const back = readFileSync("tests/scripts/rollback/beta_membership_provider.sql", "utf8");
const inserts = {
  BillingCustomer: `INSERT INTO "BillingCustomer" (id,"userId",provider,"providerCustomerId") VALUES ($1,$1,$1,$1)`,
  WebhookInbox: `INSERT INTO "WebhookInbox" (id,provider,"deliveryId",payload,"receivedAt","updatedAt")
    VALUES ($1,$1,$1,'{}',now(),now())`,
  PremiumMembership: `INSERT INTO "PremiumMembership" (id,"userId",provider,"providerSubscriptionId",plan,state,"currentPeriodEnd","updatedAt")
    VALUES ($1,$1,$1,$1,'monthly','active',now(),now())`,
  CheckoutIntent: `INSERT INTO "CheckoutIntent" (id,"userId",provider,"providerSessionId",plan,"returnTo","updatedAt")
    VALUES ($1,$1,$1,$1,'monthly','/feed',now())`,
  MembershipStart: `INSERT INTO "MembershipStart" (id,"userId","checkoutIntentId",provider,"providerSubscriptionId",plan,"startedAt")
    VALUES ($1,$1,$1,$1,$1,'monthly',now())`,
};

async function fingerprint() {
  const result = await db.query(`
    SELECT tablename,
      (SELECT json_agg(c ORDER BY ordinal_position) FROM information_schema.columns c
       WHERE table_schema='public' AND table_name=tablename) AS columns,
      (SELECT json_agg(ARRAY[conname::text,pg_get_constraintdef(oid)] ORDER BY conname)
       FROM pg_constraint WHERE conrelid=quote_ident(tablename)::regclass) AS constraints,
      (SELECT json_agg(indexdef ORDER BY indexname) FROM pg_indexes i
       WHERE i.schemaname='public' AND i.tablename=t.tablename) AS indexes
    FROM pg_tables t WHERE schemaname='public' ORDER BY tablename`);
  for (const row of result.rows)
    row.data = (
      await db.query(`SELECT md5(row_to_json(t)::text) AS hash FROM "${row.tablename}" t ORDER BY hash`)
    ).rows;
  return result.rows;
}

beforeAll(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE "${name}"`);
  await db.connect();
  for (const folder of folders) if (folder < beta) await db.query(sql(folder));
  for (const provider of ["stripe", "coinflow", "fake", "beta", "other"]) {
    await db.query(`INSERT INTO "User" (id,name,email,"updatedAt") VALUES ($1,$1,$1 || '@test.ruken.invalid',now())`, [
      provider,
    ]);
    if (provider !== "beta" && provider !== "other")
      for (const insert of Object.values(inserts)) await db.query(insert, [provider]);
  }
}, 60_000);

afterAll(async () => {
  await db.end();
  await admin.query(`DROP DATABASE "${name}"`);
  await admin.end();
});

it("preserves every original row and constraint through forward, back and forward", async () => {
  expect(back).not.toMatch(/\bCASCADE\b|IF EXISTS/i);
  const before = await fingerprint();
  await db.query(forward);
  const migrated = await fingerprint();
  await db.query(back);
  expect(await fingerprint()).toEqual(before);
  await db.query(forward);
  expect(await fingerprint()).toEqual(migrated);
  for (const folder of folders) if (folder > beta) await db.query(sql(folder));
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

it("limits beta to the three join records and refuses rollback with any one present", async () => {
  for (const [table, insert] of Object.entries(inserts)) {
    const constraint = table + "_provider_check";
    await expect(db.query(insert, ["other"])).rejects.toMatchObject({ constraint });
    if (table === "BillingCustomer" || table === "WebhookInbox") {
      await expect(db.query(insert, ["beta"])).rejects.toMatchObject({ constraint });
      continue;
    }
    await db.query(insert, ["beta"]);
    const before = await fingerprint();
    await expect(db.query(back)).rejects.toThrow("Beta membership rows require point-in-time restore");
    await db.query("ROLLBACK");
    expect(await fingerprint()).toEqual(before);
    if (table !== "MembershipStart") await db.query(`DELETE FROM "${table}" WHERE provider='beta'`);
  }
  for (const statement of [`UPDATE "MembershipStart" SET plan='monthly'`, `DELETE FROM "MembershipStart"`])
    await expect(db.query(statement)).rejects.toThrow("MembershipStart is append-only");
}, 60_000);
