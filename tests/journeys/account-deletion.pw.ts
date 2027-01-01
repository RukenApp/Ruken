import { expect, test } from "@playwright/test";
import { settingsFixture } from "../support/settings.ts";
import { openApp } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";
import { words } from "../../src/lib/words/en.ts";
import { words as settingsWords } from "../../src/lib/words/settings/en.ts";

test("Delete my account starts the 14-day wait, a sign-in keeps the account, and the purge hands live games to Ruken", async ({
  page,
  request,
}, info) => {
  const { db, id, sessionId, phone, password, numberHash, another, button, finish } = await settingsFixture(
    page,
    info,
    "212",
  );
  const w = settingsWords,
    a = words.gettingIn;
  const gameId = crypto.randomUUID();
  const day = 86400000;
  const settings = page.locator('[data-settings="settings"]');
  async function remove() {
    await openApp(page, "/settings/delete");
    await expect(page.getByText(w.maker)).toBeVisible();
    await page.getByLabel(a.yourPassword).and(page.locator("input")).fill(password);
    await button(w.delete).click();
    await waitForState(settings, "deleting");
    await expect(button(w.signOut)).toHaveCount(0);
    await expect(settings.getByRole("button")).toHaveCount(0);
  }
  try {
    const publicId = Array.from(
      crypto.getRandomValues(new Uint8Array(10)),
      b => "abcdefghijklmnopqrstuvwxyz234567"[b % 32],
    ).join("");
    await db.game.create({
      data: {
        id: gameId,
        publicId,
        slug: "handoff-" + publicId,
        makerUserId: id,
        name: "Orbit",
        oneLine: "Fly home.",
        playsOn: "phone_and_computer",
        repoFullName: "acme/game",
        ageRating: "age_12",
      },
    });
    const pull = await db.gamePull.create({
      data: {
        id: crypto.randomUUID(),
        gameId,
        commitSha: "a".repeat(40),
        fileCount: 1,
        totalBytes: 10n,
        connectHosts: [],
        pulledAt: new Date(),
      },
    });
    await db.game.update({ where: { id: gameId }, data: { state: "live", livePullId: pull.id } });
    await another("iPad");
    await db.computerKey.create({ data: { userId: id, keyHash: numberHash, name: "Desk" } });
    await remove();
    const waiting = await db.deletionRequest.findFirstOrThrow({ where: { userId: id } });
    expect(+waiting.purgeAfter - +waiting.requestedAt).toBe(14 * day);
    expect(await db.session.findMany({ where: { userId: id }, select: { id: true } })).toEqual([{ id: sessionId }]);
    expect(await db.computerKey.count({ where: { userId: id } })).toBe(0);
    expect((await page.request.get("/settings/devices", { maxRedirects: 0 })).status()).toBe(303);
    await button(w.keep).click();
    await waitForState(settings, "saved");
    await expect(page.getByText(w.kept)).toBeVisible();

    await remove();
    await openApp(page, "/sign-in?next=/settings");
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(a.password).and(page.locator("input")).fill(password);
    await button(a.signIn).click();
    await waitForState(settings, "rest");
    await expect(page.getByText(a.welcome)).toBeVisible();
    expect((await db.user.findUniqueOrThrow({ where: { id } })).status).toBe("active");

    await remove();
    await db.deletionRequest.updateMany({
      where: { userId: id, cancelledAt: null },
      data: { requestedAt: new Date(Date.now() - 15 * day), purgeAfter: new Date(Date.now() - day) },
    });
    const expired = await page.request.get("/settings", { maxRedirects: 0 });
    expect(expired.status()).toBe(303);
    const destination = new URL(expired.headers().location!, page.url());
    expect(destination.pathname).toBe("/sign-in");
    expect(destination.searchParams.get("next")).toBe("/settings");
    const job = await request.post("/jobs/purge-accounts", {
      headers: { authorization: "Bearer local-journeys-only", "content-type": "application/json" },
    });
    expect(job.status()).toBe(200);
    expect(await db.user.findUnique({ where: { id } })).toMatchObject({ status: "deleted", phoneNumber: null });
    expect(await db.game.findUnique({ where: { id: gameId } })).toMatchObject({
      state: "live",
      makerUserId: "ruken-custodian",
    });
  } finally {
    // GamePull is append-only. Retire this synthetic game with the disposable database.
    await db.game.updateMany({
      where: { id: gameId },
      data: { state: "draft", livePullId: null, makerUserId: "seed-maker-moss" },
    });
    await finish();
  }
});
