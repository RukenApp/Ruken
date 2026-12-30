import { expect, test } from "bun:test";
import { seed } from "../../scripts/seed-preview.ts";
import { databasePerRequest } from "../../src/lib/server/db.ts";
import { load } from "../../src/routes/(missing)/[bare=bare]/+page.server.ts";
import { startTestDatabase } from "../features/accounts/database.ts";
import type { PrismaClient } from "../support/generated/prisma/client.ts";

test("a bare address opens only a listed maker page, even for its owner", async () => {
  const database = await startTestDatabase();
  try {
    await seed(database.prisma as unknown as PrismaClient);
    const scope = databasePerRequest(
      () => database.prisma,
      () => {},
    );
    const open = (bare: string) =>
      scope({
        event: {} as never,
        resolve: async () => {
          await load({
            params: { bare },
            locals: { viewer: { userId: "seed-maker-pixel" } },
            parent: async () => ({ languages: ["en"] }),
            setHeaders: (headers: object) => expect(headers).toEqual({ "cache-control": "no-store" }),
          } as never);
          throw new Error("Expected a redirect or a missing page");
        },
      });
    const handle = "test-pixel";
    await expect(open(handle)).rejects.toMatchObject({ status: 308, location: "/@test-pixel" });
    await expect(open("missing-maker")).rejects.toMatchObject({ status: 404 });
    await database.prisma.makerPage.update({ where: { handle }, data: { listed: false } });
    await expect(open(handle)).rejects.toMatchObject({ status: 404 });
  } finally {
    await database.stop();
  }
}, 60000);
