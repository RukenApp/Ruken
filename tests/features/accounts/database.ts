import { readdirSync, readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

export type TestDatabase = Awaited<ReturnType<typeof startTestDatabase>>;

export async function startTestDatabase() {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "");
  const admin = new pg.Client({ connectionString: url.href });
  await admin.connect();
  const name = "accounts_" + crypto.randomUUID().replaceAll("-", "");
  await admin.query(`CREATE DATABASE "${name}"`);
  url.pathname = "/" + name;
  const setup = new pg.Client({ connectionString: url.href });
  await setup.connect();
  try {
    for (const migration of readdirSync("prisma/migrations").filter(name => /^\d/.test(name)).sort()) {
      await setup.query(readFileSync(`prisma/migrations/${migration}/migration.sql`, "utf8"));
    }
  } finally {
    await setup.end();
  }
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
