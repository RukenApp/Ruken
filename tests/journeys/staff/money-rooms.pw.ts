import { readFile } from "node:fs/promises";
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { MONEY_NAMES, moneyId } from "../../../scripts/seed-money.ts";
import { openApp, pageRoot } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// Every money room, opened the way a person does, over the seed's money. As in money.pw.ts, these change nothing that another journey reads.
async function atWork(page: Page, info: TestInfo, area: string, job: "money" | "read_only") {
  const account = await settingsFixture(page, info, area),
    { db, id, sessionId } = account;
  await passStaffDoor(db, page.context(), id, { id: sessionId }, job);
  return {
    db,
    id,
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}

/** Each room's row in Money, its address, what it says with the seed's money in it, and a button there that only whoever may move money has. */
const ROOMS = [
  [/^Close /, "/staff/money/close", "Our books", /^Close /],
  [/^Refunds and disputes/, "/staff/money/disputes", "Kite tails", null],
  [/^Add a fix line/, "/staff/money/fix", /fix/i, "See what it does"],
  [/^Payday/, "/staff/money/payday", "Test Kite Loft", "Start it again"],
  [/^Held payouts/, "/staff/money-held", "Test Comet Trail", "Pay it"],
  [/^Who can be paid/, "/staff/money/people", "Test Cleo", null],
  [/^Money questions/, "/staff/money/questions", "Open the statement", "Send the answer"],
  [/^Cash out Ruken's share/, "/staff/money/cash-out", "Set aside for Coinflow's fees", "Ask for a second yes"],
] as const;
type RoomRow = (typeof ROOMS)[number];

async function openEach(page: Page, rows: readonly RoomRow[], moves: boolean) {
  await openApp(page, "/staff/money");
  for (const [name, path, says, press] of rows) {
    await page.locator('[data-staff-room="money"]').getByRole("link", { name }).click();
    await expect(page, path).toHaveURL(path);
    await waitForState(pageRoot(page), "ready");
    const room = page.locator("[data-staff-room]");
    await expect(room, path).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(room, path).toContainText(says);
    await pageHasSettled(page);
    await checkPage(page);
    if (press && moves) await expect(room.getByRole("button", { name: press }).first(), path).toBeVisible();
    else if (press) await expect(room.getByRole("button", { name: press }), path).toHaveCount(0);
    await page.goBack();
    await expect(page).toHaveURL("/staff/money");
  }
}

test("a Money person opens every money room from Money, and comes back to it", async ({ page }, info) => {
  const { finish } = await atWork(page, info, "238", "money");
  try {
    await openEach(page, ROOMS, true);
  } finally {
    await finish();
  }
});

test("someone who may only look reads the money rooms, and can press nothing that moves money", async ({
  page,
}, info) => {
  const { finish } = await atWork(page, info, "239", "read_only"),
    held = "/staff/money-held";
  try {
    await openEach(
      page,
      ROOMS.filter(([, path]) => path !== held),
      false,
    );
    // Held payouts isn't one of their rooms.
    await expect(page.locator(`a[href="${held}"]`)).toHaveCount(0);
    expect((await page.request.get(held)).status()).toBe(404);
  } finally {
    await finish();
  }
});

test("who paid waits for a why, and the Record keeps it", async ({ page }, info) => {
  const { db, id, finish } = await atWork(page, info, "248", "money"),
    whose = page.locator("[data-whose]"),
    card = page.getByRole("dialog");
  // Nobody's bank asks this one back, so its page has no need of a name.
  const sale = { id: moneyId("ocomettrail4") },
    { id: payment } = await db.moneyIn.findFirstOrThrow({ where: { sourceId: sale.id }, select: { id: true } });
  const { userId: buyer } = await db.extraPurchase.findUniqueOrThrow({ where: sale, select: { userId: true } }),
    { name } = await db.user.findUniqueOrThrow({ where: { id: buyer! } });
  const address = "/staff/money/payments/" + payment,
    lines = () =>
      db.staffRecord.findMany({ where: { actorId: id }, select: { action: true, subjectId: true, why: true } });
  try {
    await openApp(page, address);
    await waitForState(whose, "closed");
    // The name isn't on the page, nor in what the server sent for it.
    await expect(pageRoot(page)).not.toContainText(name);
    expect(await (await page.request.get(address)).text()).not.toContain(name);
    await checkPage(page);
    await whose.getByRole("button", { name: "Show the name" }).click();
    await waitForState(whose, "asking");
    const show = card.getByRole("button", { name: "Show the name" });
    await expect(show).toBeDisabled();
    // Only an Owner or a Lead may say that the law asks.
    await expect(card.getByRole("radio", { name: /^The law/ })).toHaveCount(0);
    await card.getByRole("radio", { name: "Money", exact: true }).click();
    await pageHasSettled(page);
    await checkPage(page);
    expect(await lines()).toEqual([]);
    await show.click();
    await waitForState(whose, "open");
    await expect(whose).toContainText(name);
    await expect(whose.getByRole("status")).toHaveText(
      "You said why: Money. It's in the record. The name hides again when you leave this page.",
    );
    expect(await lines()).toEqual([{ action: "account.whose", subjectId: buyer, why: "Money" }]);
    await checkPage(page);
    // It is gone once the page is left.
    await openApp(page, address);
    await waitForState(whose, "closed");
    await expect(pageRoot(page)).not.toContainText(name);
  } finally {
    await finish();
  }
});

test("a final month's books save as a file with no names in it", async ({ page }, info) => {
  const { db, id, finish } = await atWork(page, info, "249", "read_only"),
    room = page.locator('[data-staff-room="money"]');
  try {
    await openApp(page, "/staff/money/close");
    await room.getByRole("link", { name: /^September 2026/ }).click();
    await expect(page).toHaveURL("/staff/money/close?month=2026-09");
    await expect(room.locator('[data-when="final"]')).toBeVisible();
    await checkPage(page);
    const save = room.getByRole("button", { name: "Save the books as a file" });
    // A press that never arrives saves nothing.
    await page.route("**/api/staff/money/months/2026-09/file", route => route.abort(), { times: 1 });
    await save.click();
    await expect(room).toContainText("The file didn't arrive. Try again.");
    expect(await db.staffRecord.count({ where: { actorId: id } })).toBe(0);
    const download = page.waitForEvent("download");
    await save.click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("ruken-books-2026-09.csv");
    await expect(page.locator(".toast")).toContainText("File saved: ruken-books-2026-09.csv.");
    const text = await readFile(await file.path(), "utf8"),
      [head, ...rows] = text.trim().split("\r\n");
    expect(head).toContain("Moved, US dollars");
    expect(rows.length).toBeGreaterThan(10);
    expect(text).toContain(moneyId("ocomettrail7"));
    for (const { name } of MONEY_NAMES) expect(text).not.toContain(name);
    expect(
      await db.staffRecord.findMany({ where: { actorId: id }, select: { action: true, subjectId: true } }),
    ).toEqual([{ action: "month.file", subjectId: "2026-09" }]);
  } finally {
    await finish();
  }
});
