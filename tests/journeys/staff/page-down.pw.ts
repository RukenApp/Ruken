// A page Ruken took down, as its owner and everyone else see it, and how its owner asks us to look again (staff spec, section 7.8).
import { expect } from "@playwright/test";
import { test } from "../people/member-test.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("an owner whose page was taken down sees why, and can't put it back", async ({ page }, info) => {
  const { db, id, finish } = await settingsFixture(page, info, "889"),
    handle = "reed-" + id.slice(0, 8),
    origin = info.project.use.baseURL!;
  await db.makerPage.create({ data: { userId: id, name: "Reed", handle, listed: false } });
  const { id: takedown } = await db.pageTakedown.create({
    data: { pageUserId: id, reason: "copied", note: "Only for staff.", byId: "seed-staff-one", at: new Date() },
  });
  const listed = async () => (await db.makerPage.findUniqueOrThrow({ where: { userId: id } })).listed;
  try {
    const down = page.locator("[data-page-down]"),
      says = ["Ruken took your page down", "It pretended to be someone else.", "Nobody else can see your page."];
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
    const put = await page.request.post("/make/page", {
      headers: { origin, accept: "application/json", "x-sveltekit-action": "true" },
      form: {},
    });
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

test("the owner sees why and asks once to be looked at again", async ({ page }, info) => {
  const { db, id, finish } = await settingsFixture(page, info, "913"),
    handle = "reed-" + id.slice(0, 8),
    origin = info.project.use.baseURL!;
  await db.makerPage.create({ data: { userId: id, name: "Reed", handle, listed: false } });
  const { id: subjectId } = await db.pageTakedown.create({
    data: { pageUserId: id, reason: "copied", byId: "seed-staff-one", at: new Date() },
  });
  const down = page.locator("[data-page-down]"),
    ask = down.getByRole("button", { name: "Ask us to look again" }),
    asked = down.locator("[data-look-again=asked]");
  try {
    await openApp(page, "/@" + handle);
    await expect(down).toContainText("It pretended to be someone else.");
    await ask.click();
    const card = page.getByRole("dialog", { name: "Ask us to look again" });
    await checkPage(page);
    // Closed without sending, it can still be asked.
    await card.getByRole("button", { name: "Close", exact: true }).click();
    await expect(ask).toBeFocused();
    await ask.click();
    await card.getByRole("textbox").fill("Reed is my own name.");
    await card.getByRole("button", { name: "Send" }).click();
    await expect(asked.getByRole("status")).toHaveText("We'll look again. We'll tell you in your inbox.");
    await checkPage(page);
    expect(
      await db.appeal.findMany({
        where: { userId: id },
        select: { subjectKind: true, subjectId: true, words: true, firstCallById: true },
      }),
    ).toEqual([{ subjectKind: "page", subjectId, words: "Reed is my own name.", firstCallById: "seed-staff-one" }]);
    // Once, on every page that says it is down.
    await openApp(page, "/make/page");
    await waitForState(page.locator("[data-editor]"), "rest");
    await expect(asked).toBeVisible();
    await expect(ask).toHaveCount(0);
    expect(
      (
        await page.request.post("/api/appeals", { headers: { origin }, data: { kind: "page", words: "Please." } })
      ).status(),
    ).toBe(409);
  } finally {
    await db.appeal.deleteMany({ where: { userId: id } });
    await db.pageTakedown.deleteMany({ where: { pageUserId: id } });
    await finish();
  }
});
