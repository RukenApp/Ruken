import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { codeAppSecret, putOnStaff, takeOffStaff } from "../../support/staff.ts";
import { codeAt } from "../../../src/features/staff/totp.ts";
import { waitForState } from "../../support/wait.ts";

// Owner, 2027-01-02: "This doesn't show our pfp", of the plain square on Staff sign-in.
test("a photo someone picks shows at the staff door and beside their name on the staff pages", async ({
  page,
}, info) => {
  const staff = await settingsFixture(page, info, "922"),
    { db, id } = staff;
  const mark = crypto.randomUUID().replaceAll("-", "").slice(0, 12),
    member = "k" + mark.padEnd(23, "0"),
    name = "Kai " + mark,
    // Of the photo's kind, so it is one the app itself could have given.
    others = "photos/" + mark.padEnd(16, "0") + ".png";
  try {
    await db.makerPage.create({ data: { userId: id, handle: "dana" + mark, name: "Dana" } });
    await openApp(page, "/make/page/photo");
    await page.locator('input[type="file"]').setInputFiles("src/stories/clips/ladder/maker-photo.jpg");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page).toHaveURL(/\/make\/page(\?|$)/);
    const { photoKey } = await db.makerPage.findUniqueOrThrow({ where: { userId: id } });
    expect(photoKey).not.toBeNull();
    const shows = async (within: string, key = photoKey) => {
      const picture = page.locator(`${within} img.face[src="/media/${key}"]`).first();
      // It is there to be seen, and not only asked for.
      await expect(picture, within).toBeVisible();
      await expect
        .poll(() => picture.evaluate(img => (img as HTMLImageElement).naturalWidth), within)
        .toBeGreaterThan(0);
    };

    await putOnStaff(db, id, "lead");
    await openApp(page, "/staff/sign-in");
    await waitForState(page.locator("[data-staff-sign-in]"), "code");
    await shows("[data-staff-sign-in]");
    await page.screenshot({ path: info.outputPath("door.png") });
    await page.getByRole("textbox", { name: "The 6 numbers" }).fill(await codeAt(codeAppSecret, Date.now()));
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page).toHaveURL("/staff/desk");

    await openApp(page, "/staff/record");
    await waitForState(page.locator('[data-staff-room="record"]'), "ready");
    await shows("[data-line]");

    await db.user.create({
      data: {
        id: member,
        name,
        email: member + "@test.ruken.invalid",
        adultOn: new Date("2020-01-01"),
        makerPage: { create: { handle: "kai" + mark, name, photoKey: others } },
      },
    });
    await page.route("**/media/" + others, route =>
      route.fulfill({ path: "src/stories/clips/ladder/maker-photo.jpg" }),
    );
    await openApp(page, "/staff/people");
    await waitForState(page.locator('[data-staff-room="people"]'), "ready");
    await shows('[data-staff-room="people"]');
    await page.getByRole("button", { name: "Add someone", exact: true }).click();
    await page
      .getByRole("dialog")
      .getByRole("textbox", { name: "Their ruken.io address" })
      .fill("kai" + mark);
    await waitForState(page.locator("[data-add-person]"), "found");
    await shows("[data-add-person]", others);
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // The button at the foot of the room list, which a small screen keeps behind Rooms, and the card it opens.
    const me = page.locator("[data-staff-shell] button.me");
    if (!(await me.isVisible())) await page.getByRole("button", { name: "Rooms" }).click();
    await shows("[data-staff-shell] button.me");
    await me.click();
    await shows("[data-staff-me]");
    await page.screenshot({ path: info.outputPath("me.png") });
  } finally {
    await db.makerPage.deleteMany({ where: { userId: member } });
    await db.user.deleteMany({ where: { id: member } });
    await takeOffStaff(db, id);
    await staff.finish();
  }
});
