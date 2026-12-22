import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { tileTitleOffsets } from "../../support/layout.ts";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const room = (page: Page) => page.locator('[data-staff-room="find"]');
const box = (page: Page) => page.getByRole("searchbox", { name: "Look up anyone" });

/** Someone on Help, and a member for them to find. Real accounts have ids of this shape, and the seeded ones don't. */
async function helper(page: Page, info: TestInfo, area: string) {
  const staff = await settingsFixture(page, info, area), { db, id } = staff;
  await passStaffDoor(db, page.context(), id, { id: staff.sessionId }, "help");
  const mark = crypto.randomUUID().replaceAll("-", "").slice(0, 12), member = "a" + mark.padEnd(23, "0");
  const phone = "+1" + area + "55501" + (40 + Number(staff.phone.slice(-2))), name = "Marsh " + mark;
  await db.user.deleteMany({ where: { phoneNumber: phone } });
  await db.user.create({ data: { id: member, name, email: member + "@test.ruken.invalid", phoneNumber: phone, phoneNumberVerified: true,
    makerPage: { create: { handle: "marsh-" + mark, name } } } });
  return { db, id, member, name, phone, handle: "marsh-" + mark,
    async finish() {
      await db.makerPage.deleteMany({ where: { userId: member } });
      await db.user.deleteMany({ where: { id: member } });
      await takeOffStaff(db, id);
      await staff.finish();
    },
  };
}

test("look up finds a member", async ({ page }, info) => {
  const { db, id, member, name, phone, handle, finish } = await helper(page, info, "875");
  try {
    await plugInPad(page);
    await openApp(page, "/staff/find");
    await waitForState(room(page), "ready");
    await checkPage(page);
    // Keys alone: into the box, type, and Enter.
    for (let i = 0; i < 24 && !await box(page).evaluate(el => el === document.activeElement); i++) await page.keyboard.press(tabKey(page));
    await page.keyboard.type("@" + handle);
    await page.keyboard.press("Enter");
    const found = page.getByRole("region", { name: "People" }).or(page.locator(".tile", { hasText: "People" }));
    await expect(found).toContainText(name);
    await expect(found).toContainText("Member");
    expect(await tileTitleOffsets(page)).toEqual([0]);
    await checkPage(page);
    expect(await db.staffRecord.count({ where: { actorId: id, room: "find" } })).toBe(0);

    // A part of a phone number finds nobody, and says what an unknown one does.
    const search = async (typed: string) => {
      await box(page).fill(typed);
      await page.getByRole("button", { name: "Search", exact: true }).click();
    };
    await search(phone.slice(2, 11));
    await expect(room(page)).toContainText("No account uses that whole phone number.");
    await expect(room(page)).toContainText("Part of a number never matches. Type all of it, with the area code.");
    await waitForState(room(page), "empty");
    await checkPage(page);
    // The whole one does, and the look is written down. The number is in no address and no answer.
    const answered = page.waitForResponse("**/api/staff/find");
    await search(phone);
    const raw = await (await answered).text();
    await expect(found).toContainText("Found by phone number. This look is in the record.");
    expect(raw).toContain(member);
    expect(raw).not.toContain(phone.slice(2));
    expect(page.url()).not.toContain("?");
    expect(await db.staffRecord.findMany({ where: { actorId: id, room: "find" }, select: { action: true, subjectId: true }, orderBy: { at: "asc" } }))
      .toEqual([{ action: "account.miss", subjectId: null }, { action: "account.open", subjectId: member }]);

    // An answer that never comes says so, and the pad asks again.
    await page.route("**/api/staff/find", route => route.abort(), { times: 1 });
    await search(handle);
    await waitForState(room(page), "failed");
    await checkPage(page);
    await page.getByRole("button", { name: "Try again" }).focus();
    await pressPad(page, PAD.a);
    await expect(found).toContainText(name);
    // Try again went with the failed card, so the focus is on Search. Clear goes too, and leaves it in the box.
    await expect(page.getByRole("button", { name: "Search", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Clear" }).click();
    await expect(box(page)).toHaveValue("");
    await expect(box(page)).toBeFocused();

    // Next time, who was looked up is there first.
    await openApp(page, "/staff/find");
    await expect(room(page)).toContainText("You looked up lately");
    await expect(room(page)).toContainText(name);
    await pageHasSettled(page);
    await padReachesEverything(page);
  } finally { await finish(); }
});
