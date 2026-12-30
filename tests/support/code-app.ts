import { seal } from "../../src/features/staff/seal.ts";
import { codeAt } from "../../src/features/staff/totp.ts";
import { staffSealKey } from "../../src/lib/server/keys.ts";
import type { TestDatabase } from "../features/accounts/database.ts";

/** The key a root under test seals code apps with. */
export const sealKey = staffSealKey("test");
const app = new TextEncoder().encode("a secret of 20 bytes");

/** Gives each of these people a code app that was just set up, all with one secret. Numbers used before count again. */
export async function codeApps(db: TestDatabase["prisma"], ...people: string[]) {
  await db.staffCodeApp.deleteMany({ where: { userId: { in: people } } });
  for (const userId of people)
    await db.staffCodeApp.create({
      data: { userId, ...(await seal(sealKey, userId, app)), confirmedAt: new Date(), madeAt: new Date() },
    });
}
/** What their app shows now, or this many steps of 30 seconds from now. */
export const numbersNow = (steps = 0) => codeAt(app, Date.now() + steps * 30_000);
/** Six numbers that no step near now has. */
export async function wrongNumbers() {
  const near = await Promise.all([-2, -1, 0, 1, 2].map(numbersNow));
  return ["000000", "111111", "222222", "333333", "444444", "555555"].find(typed => !near.includes(typed))!;
}
