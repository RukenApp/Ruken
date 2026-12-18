import { PrismaPg } from "@prisma/adapter-pg";
import { createHmac } from "node:crypto";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { PrismaClient } from "./generated/prisma/client.ts";
import { waitForState } from "./wait.ts";

export const secret = "ruken-synthetic-preview-accounts-only";
export function accountFixture(page: Page, info: TestInfo, area: string) {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("Missing journey database");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const phone = "+1" + area + "55501" + (10 + info.config.projects.findIndex(p => p.name === info.project.name));
  const numberHash = createHmac("sha256", secret).update("phone:" + phone).digest("hex");
  const text = async () => (await page.request.get("/api/test-sink/texts", { params: { number: phone } })).json();
  async function readCode() {
    await expect.poll(async () => (await text())?.code).toMatch(/^\d{6}$/);
    return (await text()).code as string;
  }
  return { db, phone, numberHash, text, readCode,
    button: (name: string) => page.getByRole("dialog").getByRole("button", { name, exact: true }),
    state: (sheet: string, state: string) => waitForState(page.locator('[data-sheet="' + sheet + '"]'), state),
    async cleanup() {
      try {
        const where = { phoneNumber: phone };
        await db.deletionRequest.deleteMany({ where: { user: where } });
        await db.makerPage.deleteMany({ where: { user: where } });
        await db.user.deleteMany({ where });
        await db.countryWaitlist.deleteMany({ where });
        await db.pendingSignUp.deleteMany({ where: { numberHash } });
        await db.signInGuard.deleteMany({ where: { numberHash } });
      } finally { await db.$disconnect(); }
    },
  };
}
