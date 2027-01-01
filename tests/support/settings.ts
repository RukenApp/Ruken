import { createHmac } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import type { Page, TestInfo } from "@playwright/test";
import { words } from "../../src/lib/words/en.ts";
import { words as computers } from "../../src/lib/words/computers/en.ts";
import { openApp } from "./phone.ts";
import { accountFixture, secret } from "./accounts.ts";

export async function settingsFixture(page: Page, info: TestInfo, area: string, id: string = crypto.randomUUID()) {
  const fixture = accountFixture(page, info, area);
  const { db, phone } = fixture;
  const token = crypto.randomUUID();
  const password = "eight123";
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 3600000);
  await db.user.create({
    data: {
      id,
      name: "Dana",
      email: id + "@test.ruken.invalid",
      phoneNumber: phone,
      phoneNumberVerified: true,
      adultOn: new Date("2020-01-01"),
      sessions: { create: { id: sessionId, token, expiresAt } },
      accounts: { create: { accountId: id, providerId: "credential", password: await hashPassword(password) } },
    },
  });
  const signed = token + "." + createHmac("sha256", secret).update(token).digest("base64");
  await page
    .context()
    .addCookies([{ name: "rk_session", value: encodeURIComponent(signed), url: info.project.use.baseURL! }]);
  const another = (userAgent: string) =>
    db.session.create({ data: { userId: id, token: crypto.randomUUID(), expiresAt, userAgent } });
  return {
    ...fixture,
    id,
    sessionId,
    password,
    another,
    async finish() {
      await db.commandReceipt.deleteMany({ where: { userId: id } });
      await db.deletionRequest.deleteMany({ where: { userId: id } });
      await db.inboxState.deleteMany({ where: { userId: id } });
      await db.mediaCheck.deleteMany({ where: { ownerId: id } });
      await db.makerPage.deleteMany({ where: { userId: id } });
      await db.user.deleteMany({ where: { id } });
      await fixture.cleanup();
    },
  };
}

/** Opens the page that lets a computer in and types its code there, as nothing else brings one in. */
export async function typeCode(page: Page, code: string) {
  await openApp(page, "/me/link");
  await page.getByRole("textbox", { name: computers.code }).fill(code);
  await page.getByRole("button", { name: words.gettingIn.next, exact: true }).click();
}

/** A text that went out is only ever added, and holds on to its person. This signs them out and frees their number until the database is dropped. */
export async function keepTexted({ db, id }: Awaited<ReturnType<typeof settingsFixture>>) {
  await db.textChoice.deleteMany({ where: { userId: id } });
  await db.commandReceipt.deleteMany({ where: { userId: id } });
  await db.session.deleteMany({ where: { userId: id } });
  await db.user.update({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
  await db.$disconnect();
}
