// A page Ruken took down, as its owner and everyone else see it (staff spec, section 7.8). Asking us to look again is Unit F's.
import { expect } from "@playwright/test";
import { test } from "../people/member-test.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("an owner whose page was taken down sees why, and can't put it back", async ({ page }, info) => {
  const { db, id, finish } = await settingsFixture(page, info, "889"), handle = "reed-" + id.slice(0, 8), origin = info.project.use.baseURL!;
  await db.makerPage.create({ data: { userId: id, name: "Reed", handle, listed: false } });
  const { id: takedown } = await db.pageTakedown.create({ data: { pageUserId: id, reason: "copied", note: "Only for staff.", byId: "seed-staff-one", at: new Date() } });
  const listed = async () => (await db.makerPage.findUniqueOrThrow({ where: { userId: id } })).listed;
  try {
    const down = page.locator("[data-page-down]"), says = ["Ruken took your page down", "It pretended to be someone else.", "Nobody else can see your page."];
    await openApp(page, "/@" + handle);
    for (const text of says) await expect(down).toContainText(text);
    expect(await page.content()).not.toContain("Only for staff.");
    await checkPage(page);
    await openApp(page, "/make/page");
    await waitForState(page.locator("[data-editor]"), "rest");
    for (const text of says) await expect(down).toContainText(text);
    await expect(page.getByRole("button", { name: "Put it back" })).toHaveCount(0);
    await checkPage(page);
    // Pressed from a page that was open before.
    const put = await page.request.post("/make/page", { headers: { origin, accept: "application/json", "x-sveltekit-action": "true" }, form: {} });
    expect(await put.text()).toContain("Ruken took your page down.");
    expect(await listed()).toBe(false);
    // Lifted, the page is still down until its owner puts it back.
    await db.pageTakedown.update({ where: { id: takedown }, data: { liftedAt: new Date() } });
    await openApp(page, "/make/page");
    await expect(down).toHaveCount(0);
    await page.getByRole("button", { name: "Put it back" }).click();
    await expect.poll(listed).toBe(true);
    await expect(page.getByRole("button", { name: "Put it back" })).toHaveCount(0);
  } finally {
    await db.pageTakedown.deleteMany({ where: { pageUserId: id } });
    await finish();
  }
});
