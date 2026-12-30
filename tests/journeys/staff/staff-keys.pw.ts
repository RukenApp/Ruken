// A report decided with no mouse and no touch (staff spec, section 13).
import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

async function decide(page: Page, info: TestInfo, pad: boolean) {
  const account = await settingsFixture(page, info, pad ? "228" : "226"),
    { db, id, sessionId } = account,
    tag = crypto.randomUUID().slice(0, 8);
  await passStaffDoor(db, page.context(), id, { id: sessionId }, "checker");
  const person = async (name: string) =>
    (await db.user.create({ data: { name, email: name.toLowerCase() + "-" + tag + "@test.ruken.invalid" } })).id;
  const writer = await person("Pebble"),
    reporter = await person("Fern"),
    both = { in: [writer, reporter] };
  const { id: gameId } = await db.game.findFirstOrThrow({ where: { slug: "test-orbit-hop" } }),
    at = new Date(Date.now() - 86_400_000);
  const { id: talkId } = await db.talk.create({
    data: { gameId, userId: writer, title: "Tips " + tag, body: "Jump late.", madeAt: at, changedAt: at },
  });
  await db.talkReport.create({ data: { talkId, userId: reporter, reason: "other", madeAt: at, changedAt: at } });
  /** Goes to a control and presses it, with nothing but the keys or nothing but the pad. */
  const press = async (control: Locator) => {
    if (pad) await walkTo(page, control);
    else
      for (let i = 0; i < 60 && !(await control.evaluate(el => el === document.activeElement)); i++)
        await page.keyboard.press(tabKey(page));
    await expect(control).toBeFocused();
    if (pad) await pressPad(page, PAD.a);
    else await page.keyboard.press("Space");
  };
  try {
    if (pad) await plugInPad(page);
    await openApp(page, "/staff/reports/post/talk/" + talkId);
    await waitForState(page.locator(".staff"), "ready");
    await pageHasSettled(page);
    await press(page.getByRole("button", { name: "Take it down", exact: true }));
    const card = page.getByRole("dialog"),
      reason = card.getByRole("radio").first();
    await pageHasSettled(page, "dialog[open]");
    await press(reason);
    await expect(reason).toBeChecked();
    await checkPage(page);
    await press(card.getByRole("button", { name: "Take it down", exact: true }));
    await waitForState(page.locator(".staff"), "decided");
    // What was decided takes the focus, as the buttons that held it are gone.
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    await expect(page.locator(".staff [role=status]")).toHaveText("Taken down. The reports are closed.");
    expect((await db.talk.findUniqueOrThrow({ where: { id: talkId } })).hiddenById).toBe(id);
    expect(await db.reportOutcome.findMany({ where: { userId: reporter }, select: { outcome: true } })).toEqual([
      { outcome: "taken_down" },
    ]);
  } finally {
    await db.moderationNotice.deleteMany({ where: { userId: both } });
    await db.reportOutcome.deleteMany({ where: { userId: both } });
    await db.talk.deleteMany({ where: { id: talkId } });
    await db.user.deleteMany({ where: { id: both } });
    await db.commandReceipt.deleteMany({ where: { userId: id } });
    await takeOffStaff(db, id);
    await account.finish();
  }
}

test("a report is decided with keys alone", async ({ page }, info) => decide(page, info, false));
test("a report is decided with a gamepad", async ({ page }, info) => decide(page, info, true));
