import { expect, test, type Page, type TestInfo } from "@playwright/test";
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

test("look up finds a member and opens their account", async ({ page }, info) => {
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

    // Their row opens their account, and Back finds them again.
    await found.getByRole("link", { name: new RegExp(name) }).click();
    await expect(page).toHaveURL("/staff/accounts/" + member);
    await waitForState(room(page), "ready");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await checkPage(page);
    expect(await db.staffRecord.count({ where: { actorId: id, action: "account.open", subjectId: member } })).toBe(2);
    await page.getByRole("button", { name: "Back", exact: true }).click();
    await expect(page).toHaveURL("/staff/find");
    await expect(box(page)).toHaveValue(handle);
    await expect(found).toContainText(name);

    // Next time, who was looked up is there first.
    await openApp(page, "/staff/desk");
    await openApp(page, "/staff/find");
    await expect(room(page)).toContainText("You looked up lately");
    await expect(room(page)).toContainText(name);
    await pageHasSettled(page);
    await padReachesEverything(page);
  } finally { await finish(); }
});

test("personal details wait for a why", async ({ page }, info) => {
  const { db, id, member, phone, finish } = await helper(page, info, "876");
  const gate = page.locator("[data-why-gate]"), number = phone.replace(/^\+1(...)(...)/, "+1 $1 $2 ");
  try {
    await plugInPad(page);
    // Nothing in the page as it came, or in what the site sends for it, says the number or the place.
    await db.session.create({ data: { userId: member, token: crypto.randomUUID(), expiresAt: new Date(Date.now() + 3600_000), userAgent: "phone|AUSTIN, TX" } });
    const raw = await (await page.request.get("/staff/accounts/" + member)).text();
    const data = await (await page.request.get("/staff/accounts/" + member + "/__data.json")).text();
    for (const sent of [raw, data]) {
      expect(sent).toContain(member);
      for (const hidden of [phone, phone.slice(2), number, phone.slice(-4), "AUSTIN"]) expect(sent).not.toContain(hidden);
    }
    await openApp(page, "/staff/accounts/" + member);
    await waitForState(gate, "closed");
    await pageHasSettled(page);
    await padReachesEverything(page);

    // The pad alone: open the card, pick, and show.
    await gate.getByRole("button", { name: "Show them" }).focus();
    await pressPad(page, PAD.a);
    await waitForState(gate, "asking");
    const card = page.getByRole("dialog", { name: "Why do you need to see them?" });
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    // Only the owner and Leads can say the law.
    await expect(card.getByRole("radio")).toHaveCount(3);
    await expect(card.getByRole("button", { name: "Show them" })).toBeDisabled();
    await card.getByRole("radio", { name: "A report" }).focus();
    await pressPad(page, PAD.a);
    expect(await db.staffRecord.count({ where: { actorId: id, action: "account.details" } })).toBe(0);
    await page.route("**/details", route => route.abort(), { times: 1 });
    await card.getByRole("button", { name: "Show them" }).focus();
    await pressPad(page, PAD.a);
    await waitForState(gate, "failed");
    await expect(card.getByRole("alert")).toHaveText("We couldn't show them. Try again.");
    await pressPad(page, PAD.a);
    await waitForState(gate, "open");
    await expect(gate).toContainText(number);
    await expect(gate).toContainText("AUSTIN, TX");
    await expect(gate.getByRole("button", { name: "Hide again" })).toBeFocused();
    await expect(gate).toContainText("You said why: A report. This look is in the record.");
    await checkPage(page);
    expect(await db.staffRecord.findMany({ where: { actorId: id, action: "account.details" }, select: { subjectId: true, why: true } }))
      .toEqual([{ subjectId: member, why: "A report" }]);

    // They hide again, and leaving hides them too.
    await gate.getByRole("button", { name: "Hide again" }).click();
    await waitForState(gate, "closed");
    await expect(page.locator("body")).not.toContainText(number);
    await expect(gate.getByRole("button", { name: "Show them" })).toBeFocused();
    await gate.getByRole("button", { name: "Show them" }).click();
    await card.getByRole("radio", { name: "Money" }).click();
    await card.getByRole("button", { name: "Show them" }).click();
    await waitForState(gate, "open");
    await page.goto("/staff/desk");
    await page.goBack();
    await waitForState(gate, "closed");
    await expect(page.locator("body")).not.toContainText(number);
  } finally { await finish(); }
});

test("a staff note is kept", async ({ page }, info) => {
  const { db, member, finish } = await helper(page, info, "877");
  const notes = page.locator("[data-staff-notes]"), said = "Wrote to them about the ads.";
  try {
    await openApp(page, "/staff/accounts/" + member);
    await expect(notes).toContainText("No notes yet.");
    // Keys alone.
    await notes.getByRole("button", { name: "Add a note" }).focus();
    await page.keyboard.press("Enter");
    const card = page.getByRole("dialog", { name: "Add a note" });
    await expect(card).toBeFocused();
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await card.getByRole("button", { name: "Save note" }).click();
    await expect(card).toContainText("Write something first.");
    await card.getByRole("textbox", { name: "Your note" }).fill(said);
    // The save arrives and its answer is lost: pressing again is still one note.
    await page.route("**/api/staff/notes", async route => { await route.fetch(); await route.abort(); }, { times: 1 });
    await card.getByRole("button", { name: "Save note" }).click();
    await waitForState(notes, "failed");
    await card.getByRole("button", { name: "Save note" }).click();
    await waitForState(notes, "done");
    await expect(page.getByText("Note saved.")).toBeVisible();
    await expect(notes.locator("article")).toHaveText([new RegExp(said)]);
    await expect(notes.getByRole("button", { name: "Add a note" })).toBeFocused();
    expect(await db.staffNote.count({ where: { subjectId: member } })).toBe(1);
    expect(await db.staffRecord.count({ where: { subjectId: member, action: "account.note" } })).toBe(1);
    await openApp(page, "/staff/accounts/" + member);
    await expect(notes).toContainText(said);
    await expect(page.locator(".tile", { hasText: "What happened" })).toContainText("wrote a note on");
  } finally { await finish(); }
});
