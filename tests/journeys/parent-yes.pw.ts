import { expect, test } from "@playwright/test";
import { PrismaPg } from "@prisma/adapter-pg";
import { createHmac, randomUUID } from "node:crypto";
import { PrismaClient } from "../support/generated/prisma/client.ts";
import { accountsOf } from "../../src/features/accounts/accounts.ts";
import { askingOf } from "../../src/features/feed/feed.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as parents } from "../../src/lib/words/parents/en.ts";
import { openApp, pageRoot } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

test("a teen texts a parent link, the parent says yes to unlock the learned feed, and Change to no turns it off", async ({
  page,
  request,
  baseURL,
}, info) => {
  // Each layout gets its own synthetic teen and text sink number. The parent's browser has no session.
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString || !baseURL) throw new Error("Missing journey database or origin");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  const id = randomUUID();
  const token = randomUUID();
  const secret = "ruken-synthetic-preview-accounts-only";
  const phone =
    "+131255501" + String(60 + info.config.projects.findIndex(project => project.name === info.project.name));
  const signed = token + "." + createHmac("sha256", secret).update(token).digest("base64");
  const accounts = accountsOf({ auth: { secret, baseURL, production: false } } as App.Locals["root"], db as never);
  const asking = () =>
    askingOf({ learned: true, teenPersonal: true, windowDays: 7 }, { userId: id, consented: true }, accounts.learnerOf);
  try {
    await db.user.create({
      data: {
        id,
        name: "Dana",
        email: id + "@test.ruken.invalid",
        adultOn: new Date(Date.now() + 500 * 86400000),
        sessions: { create: { token, expiresAt: new Date(Date.now() + 3600000) } },
      },
    });
    const ask = await request.post("/api/accounts/parent-ask", {
      headers: { cookie: "rk_session=" + encodeURIComponent(signed), origin: baseURL },
      data: { country: "US", phone },
    });
    expect(ask.status()).toBe(200);
    expect(await ask.json()).toEqual({ outcome: "texted" });
    const text = await (await request.get("/api/test-sink/texts", { params: { number: phone } })).json();
    const link = text.body.match(/\/parent\/[\w-]+$/)?.[0];
    expect(link).toBeTruthy();
    const card = page.locator("[data-parent]");
    await openApp(page, link, "unset");
    await waitForState(card, "ask");
    await expect(pageRoot(page)).toHaveAttribute("data-consent-notice", "closed");
    await expect(page.locator("nav.menu, [data-feed]")).toHaveCount(0);
    await expect(page.getByRole("button", { name: words.language.button })).toBeVisible();
    expect(await asking()).toEqual({ kind: "crowd" });
    await page.getByRole("button", { name: parents.yes }).press("Enter");
    await waitForState(card, "yes");
    expect(await asking()).toEqual({ kind: "full", id });
    await db.feedTaste.create({
      data: { userId: id, direction: "more", kind: "genre", value: "action", createdAt: new Date() },
    });
    await db.goodPickAsked.create({ data: { userId: id, gameId: "seed-game-orbit", askedAt: new Date() } });
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    await waitForState(card, "saidyes");
    await page.getByRole("button", { name: parents.change }).click();
    await waitForState(card, "nope");
    expect(await asking()).toEqual({ kind: "crowd" });
    expect(await db.feedTaste.count({ where: { userId: id } })).toBe(0);
    expect(await db.goodPickAsked.count({ where: { userId: id } })).toBe(0);
    const user = await db.user.findUniqueOrThrow({ where: { id } });
    expect(user.feedResetAt).not.toBeNull();
    expect((await db.parentAsk.findFirstOrThrow({ where: { teenUserId: id } })).revokedAt).toEqual(user.feedResetAt);
    await openApp(page, "/parent/unknown", "unset");
    await waitForState(card, "gone");
  } finally {
    await db.user.deleteMany({ where: { id } });
    await db.$disconnect();
  }
});
