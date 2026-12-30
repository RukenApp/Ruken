import type { PrismaClient } from "../../src/lib/server/db.ts";

/**
 * Empties these tables, and every table that points at them, between two tests. Some of those refuse to be emptied, which is
 * what their triggers are for, so all triggers step aside for this one transaction. A new append-only table needs nothing here.
 */
export const empty = (db: PrismaClient, ...tables: string[]) =>
  db.$transaction([
    db.$executeRaw`SET LOCAL session_replication_role = replica`,
    db.$executeRawUnsafe(`TRUNCATE ${tables.map(table => `"${table}"`).join(", ")} CASCADE`),
  ]);
