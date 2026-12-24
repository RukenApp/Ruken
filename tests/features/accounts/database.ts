import { readdirSync, readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

export type TestDatabase = Awaited<ReturnType<typeof startTestDatabase>>;

/**
 * The name of an empty database with every migration run, made once for each set of migrations on a server. A test's own database
 * is a copy of it, which takes less than half as long as running them again.
 */
async function migrated(admin: pg.Client, server: URL) {
  const migrations = readdirSync("prisma/migrations").filter(name => /^\d/.test(name)).sort()
    .map(name => readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"));
  const name = "migrated_" + new Bun.CryptoHasher("sha256").update(JSON.stringify(migrations)).digest("hex").slice(0, 24);
  const { rowCount } = await admin.query("SELECT FROM pg_database WHERE datname = $1", [name]);
  if (rowCount) return name;
  // It gets its name once it is whole, so nobody copies half of one.
  const making = "making_" + crypto.randomUUID().replaceAll("-", ""), url = new URL(server);
  await admin.query(`CREATE DATABASE "${making}"`);
  url.pathname = "/" + making;
  const setup = new pg.Client({ connectionString: url.href });
  await setup.connect();
  try {
    for (const migration of migrations) await setup.query(migration);
  } finally {
    await setup.end();
  }
  try {
    await admin.query(`ALTER DATABASE "${making}" RENAME TO "${name}"`);
  } catch (error) {
    await admin.query(`DROP DATABASE "${making}"`);
    // Another run on this server was first.
    if ((error as { code?: string }).code !== "42P04") throw error;
  }
  return name;
}

export async function startTestDatabase() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "");
  const admin = new pg.Client({ connectionString: url.href });
  await admin.connect();
  const name = "accounts_" + crypto.randomUUID().replaceAll("-", "");
  await admin.query(`CREATE DATABASE "${name}" TEMPLATE "${await migrated(admin, url)}"`);
  url.pathname = "/" + name;
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
  return {
    // The test and Worker clients are generated from the same schema for different runtimes.
    prisma: prisma as unknown as import("../../../src/lib/server/db.ts").PrismaClient, url: url.href,
    async stop() {
      await prisma.$disconnect();
      await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
      await admin.end();
    },
  };
}
