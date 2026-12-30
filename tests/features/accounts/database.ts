import { readdirSync, readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import type { PrismaClient as ServerClient } from "../../../src/lib/server/db.ts";
import { PrismaClient } from "../../support/generated/prisma/client.ts";

export interface TestDatabase {
  prisma: ServerClient;
  url: string;
  stop(): Promise<void>;
}

/**
 * The name of an empty database with every migration run, made once for each set of migrations on a server. A test's own database
 * is a copy of it, which takes less than half as long as running them again.
 */
async function migrated(admin: pg.Client, server: URL) {
  const migrations = readdirSync("prisma/migrations")
    .filter(name => /^\d/.test(name))
    .sort()
    .map(name => readFileSync(`prisma/migrations/${name}/migration.sql`, "utf8"));
  const name =
    "migrated_" + new Bun.CryptoHasher("sha256").update(JSON.stringify(migrations)).digest("hex").slice(0, 24);
  const { rowCount } = await admin.query("SELECT FROM pg_database WHERE datname = $1", [name]);
  if (rowCount) return name;
  // It gets its name once it is whole, so nobody copies half of one.
  const making = "making_" + crypto.randomUUID().replaceAll("-", ""),
    url = new URL(server);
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
    // Another worker or run on this server was first: the name was taken, or was taken in the same moment.
    if (!["42P04", "23505"].includes((error as { code?: string }).code ?? "")) throw error;
  }
  return name;
}

/** A new database with every migration run, or one that starts as `from` is now, so a set-up that every test needs runs once. */
export async function startTestDatabase(from?: TestDatabase): Promise<TestDatabase> {
  const url = new URL(process.env.TEST_DATABASE_URL ?? "");
  const admin = new pg.Client({ connectionString: url.href });
  await admin.connect();
  const name = "accounts_" + crypto.randomUUID().replaceAll("-", "");
  // Postgres copies a database only while nobody is connected to it.
  await from?.prisma.$disconnect();
  await admin.query(
    `CREATE DATABASE "${name}" TEMPLATE "${from ? new URL(from.url).pathname.slice(1) : await migrated(admin, url)}"`,
  );
  if (process.env.PG_SYNC_COMMIT !== "1") await admin.query(`ALTER DATABASE "${name}" SET synchronous_commit = off`);
  url.pathname = "/" + name;
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.href }) });
  return {
    // The test and Worker clients are generated from the same schema for different runtimes.
    prisma: prisma as unknown as ServerClient,
    url: url.href,
    async stop() {
      await prisma.$disconnect();
      await admin.query(`DROP DATABASE "${name}" WITH (FORCE)`);
      await admin.end();
    },
  };
}
