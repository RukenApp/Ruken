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
  if (line > 99)
    throw new Error(`Journeys have made-up numbers for ${Math.floor(100 / projects.length)} workers at most`);
  return "+1" + area + "55501" + String(line).padStart(2, "0");
}
/** Six numbers that aren't the code. */
export const notTheCode = (code: string) => code.slice(0, 5) + ((Number(code[5]) + 1) % 10);
/** Somewhere no other journey is. Joining and codes are counted by the place they are asked from, too. */
/** What to pick for somebody who is `years` old, with a birthday half a year back: near one, how old they are goes by the time zone. */
export function birthdayOf(years: number) {
  const day = new Date();
  day.setUTCMonth(day.getUTCMonth() - 6, 1);
  return {
    month: day.toLocaleString("en", { month: "long", timeZone: "UTC" }),
    day: "1",
    year: String(day.getUTCFullYear() - years),
  };
}

export const somewhereElse = (page: Page) => {
  const [a, b, c] = crypto.getRandomValues(new Uint8Array(3));
  return page.setExtraHTTPHeaders({ "cf-connecting-ip": `10.${a}.${b}.${c}` });
};
export function accountFixture(page: Page, info: TestInfo, area: string) {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error("Missing journey database");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const phone = phoneOf(info, area);
  const hashOf = (name: string) =>
      createHmac("sha256", secret)
        .update("phone:" + name)
        .digest("hex"),
    numberHash = hashOf(phone);
  const text = async (to = phone) =>
    (await page.request.get("/api/test-sink/texts", { params: { number: to } })).json();
  /** The last code sent to their number, or to an address. */
  async function readCode(to = phone) {
    await expect.poll(async () => (await text(to))?.code).toMatch(/^\d{6}$/);
    return (await text(to)).code as string;
  }
  return {
    db,
    phone,
    numberHash,
    text,
    readCode,
    button: (name: string) => page.getByRole("dialog").getByRole("button", { name, exact: true }),
    /** A code may be asked for every 30 seconds. The server's own clock says so, so a journey can't make that time pass and forgets the last ask instead. */
    mayAskAgain: (to = phone) =>
      db.rateLimit.deleteMany({ where: { key: { contains: hashOf(to), endsWith: ":soon" } } }),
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
      } finally {
        await db.$disconnect();
      }
    },
  };
}
