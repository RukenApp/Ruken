import { createHmac } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import type { Page } from "@playwright/test";
import { PrismaClient } from "./generated/prisma/client.ts";
import { secret } from "./accounts.ts";

/**
 * Signs in as one of the makers in the preview seed's money (scripts/seed-money.ts), with a session of their own that `out` ends. Every
 * journey shares these people, so a journey only reads what is theirs.
 */
export async function signInAs(page: Page, code: "lantern" | "wilhelmina" | "kite" | "harbor" | "acorn" | "pebble") {
  const userId = ("seedmoney" + code).padEnd(24, "x");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL! }) }),
    token = crypto.randomUUID();
  await db.session.create({ data: { userId, token, expiresAt: new Date(Date.now() + 3_600_000) } });
  const signed = token + "." + createHmac("sha256", secret).update(token).digest("base64");
  await page
    .context()
    .addCookies([
      { name: "rk_session", value: encodeURIComponent(signed), url: "http://localhost:4173", httpOnly: true },
    ]);
  return {
    async out() {
      try {
        await db.session.deleteMany({ where: { token } });
      } finally {
        await db.$disconnect();
      }
    },
  };
}
