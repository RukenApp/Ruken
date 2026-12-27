import { PrismaPg } from "@prisma/adapter-pg";
import { createHmac } from "node:crypto";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { PrismaClient } from "./generated/prisma/client.ts";
import { waitForState } from "./wait.ts";

export const secret = "ruken-synthetic-preview-accounts-only";
/**
 * A made-up number no other journey running now can have. A worker runs one test at a time, so its place among the
 * workers keeps two journeys apart even when they ask for the same area code. One test's own people need different codes.
 */
export function phoneOf(info: Pick<TestInfo, "parallelIndex" | "config" | "project">, area: string) {
  const { projects } = info.config;
  const line = info.parallelIndex * projects.length + projects.findIndex(({ name }) => name === info.project.name);
  // Only 555 0100 to 555 0199 are made-up numbers, so nothing is ever texted to a real person.
  if (line > 99) throw new Error(`Journeys have made-up numbers for ${Math.floor(100 / projects.length)} workers at most`);
  return "+1" + area + "55501" + String(line).padStart(2, "0");
}
export function accountFixture(page: Page, info: TestInfo, area: string) {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("Missing journey database");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const phone = phoneOf(info, area);
  const numberHash = createHmac("sha256", secret).update("phone:" + phone).digest("hex");
  const text = async (to = phone) => (await page.request.get("/api/test-sink/texts", { params: { number: to } })).json();
  /** The last code sent to their number, or to an address. */
  async function readCode(to = phone) {
    await expect.poll(async () => (await text(to))?.code).toMatch(/^\d{6}$/);
    return (await text(to)).code as string;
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
