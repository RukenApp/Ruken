import { expect, type BrowserContext, type Page } from "@playwright/test";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { makeSignature } from "better-auth/crypto";
import { rolesOf } from "../../src/features/staff/jobs.ts";
import { codeAt } from "../../src/features/staff/totp.ts";
import { seal } from "../../src/features/staff/seal.ts";
import { staffSealKey } from "../../src/lib/server/keys.ts";
import { secret } from "./accounts.ts";
import type { PrismaClient } from "./generated/prisma/client.ts";

type Job = "owner" | "lead" | "checker" | "help" | "money" | "read_only";
/** The secret in every code app the journeys make. `codeAt` says what it shows. */
export const codeAppSecret = new TextEncoder().encode("ruken-preview-secret");

/** Puts an account on staff with the roles its job holds, and its code app set up unless a journey is about setting it up. */
export async function putOnStaff(db: PrismaClient, userId: string, job: Job, app = true) {
  const at = new Date();
  await db.staffMember.createMany({
    data: { userId, job, addedAt: at, addedById: userId, aloneAt: at },
    skipDuplicates: true,
  });
  await db.staffAssignment.createMany({ data: rolesOf(job).map(role => ({ userId, role })), skipDuplicates: true });
  if (app)
    await db.staffCodeApp.createMany({
      data: {
        userId,
        ...(await seal(staffSealKey(secret), userId, codeAppSecret)),
        confirmedAt: at,
        madeAt: at,
      },
      skipDuplicates: true,
    });
}

/**
 * Lets a signed-in account past the staff door. It gives the browser a staff session and does not type the six numbers,
 * because journeys share the seeded staff and one code opens the door once. `staff/sign-in.pw.ts` types them.
 */
export async function passStaffDoor(
  db: PrismaClient,
  context: BrowserContext,
  userId: string,
  member: { id: string } | { token: string },
  job: Job = "checker",
) {
  await putOnStaff(db, userId, job, false);
  const { id: memberSessionId } = await db.session.findUniqueOrThrow({ where: member });
  const token = randomBytes(32).toString("base64url"),
    at = new Date();
  await db.staffSession.create({
    data: {
      userId,
      memberSessionId,
      tokenHash: createHash("sha256").update(token).digest("hex"),
      madeAt: at,
      seenAt: at,
      expiresAt: new Date(at.getTime() + 3600_000),
    },
  });
  await context.addCookies([
    { name: "rk_staff", value: token, url: "http://localhost:4173", httpOnly: true, sameSite: "Strict" },
  ]);
}

/** There is one Owner at a time, so the journeys share the seeded one, each with a sign-in of its own. */
export async function passAsOwner(db: PrismaClient, context: BrowserContext, id: string) {
  const userId = "seed-staff-owner",
    token = randomUUID();
  await db.session.create({ data: { id, userId, token, expiresAt: new Date(Date.now() + 3600_000) } });
  await context.addCookies([
    {
      name: "rk_session",
      url: "http://localhost:4173",
      httpOnly: true,
      value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
    },
  ]);
  await passStaffDoor(db, context, userId, { id }, "owner");
}
export async function endOwner(db: PrismaClient, id: string) {
  await db.staffSession.deleteMany({ where: { memberSessionId: id } });
  await db.session.deleteMany({ where: { id } });
}

/**
 * Types what this person's code app shows now in the card that asks. `passStaffDoor` gives nobody an app, so they get one here. Numbers used a
 * moment ago count again, so nobody waits 30 seconds for new ones.
 */
export async function typeNumbers(db: PrismaClient, page: Page, userId: string) {
  const at = new Date(),
    app = { ...(await seal(staffSealKey(secret), userId, codeAppSecret)), confirmedAt: at, lastStep: null };
  await db.staffCodeApp.upsert({
    where: { userId },
    create: { userId, madeAt: at, ...app },
    update: { lastStep: null },
  });
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: "The 6 numbers from your code app" })
    .fill(await codeAt(codeAppSecret, Date.now()));
}

/** Staff rows hold on to their account, so they go before it does. */
export async function takeOffStaff(db: PrismaClient, userId: string) {
  // Being staff goes first: a page still on its way would set up a new code app for staff who aren't signed in.
  for (const rows of [db.staffMember, db.staffSession, db.staffCodeApp, db.staffAssignment])
    await (rows as typeof db.staffSession).deleteMany({ where: { userId } });
  await db.rateLimit.deleteMany({ where: { key: { startsWith: "staff:code:" + userId } } });
}

/**
 * Closing the card a button opens gives that button the focus back, by Escape and by Close. The last time round the press
 * gives the button no focus, which is what WebKit does with every press.
 */
export async function cardGivesFocusBack(page: Page, name: string) {
  const opener = page.getByRole("button", { name, exact: true }),
    card = page.getByRole("dialog");
  const escape = () => page.keyboard.press("Escape");
  const close = () => card.getByRole("button", { name: "Close", exact: true }).click();
  for (const [shut, unfocused] of [
    [escape, false],
    [close, false],
    [close, true],
  ] as const) {
    if (unfocused)
      await page.evaluate(() => {
        (document.activeElement as HTMLElement).blur();
        addEventListener("mousedown", event => event.preventDefault(), { capture: true, once: true });
      });
    await opener.click();
    await expect(card).toBeVisible();
    await shut();
    await expect(card).toHaveCount(0);
    await expect(opener).toBeFocused();
  }
}
