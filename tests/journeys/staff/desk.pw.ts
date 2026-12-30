// The Desk on the preview, whose fake writer can answer one question (staff spec, sections 6.4 and 7.1).
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const desk = (page: Page) => page.locator('[data-staff-room="desk"]');
const box = (page: Page) => page.locator("[data-ask-ai]");

async function onStaff(page: Page, info: TestInfo, area: string, job: "checker" | "help") {
  const account = await settingsFixture(page, info, area),
    { db, id } = account;
  await db.staffAssignment.create({ data: { userId: id, role: job === "checker" ? "curator" : "support" } });
  await passStaffDoor(db, page.context(), id, { id: account.sessionId }, job);
  const questions = () =>
    db.aiCall.findMany({
      where: { askedById: id },
      orderBy: { at: "asc" },
      select: { adapter: true, question: true, answer: true },
    });
  return {
    db,
    id,
    questions,
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}

test("the Desk says what needs a person", async ({ page }, info) => {
  const { db, finish } = await onStaff(page, info, "899", "checker"),
    tag = crypto.randomUUID().slice(0, 8);
  const [writer, reporter] = await Promise.all(
    ["Pebble", "Fern"].map(name =>
      db.user.create({ data: { name, email: name.toLowerCase() + tag + "@test.ruken.invalid" } }),
    ),
  );
  const { id: gameId } = await db.game.findFirstOrThrow({ where: { slug: "test-orbit-hop" } }),
    at = new Date(Date.now() - 86_400_000);
  const { id: talkId } = await db.talk.create({
    data: { gameId, userId: writer!.id, title: "Tips " + tag, body: "Jump late.", madeAt: at, changedAt: at },
  });
  await db.talkReport.create({ data: { talkId, userId: reporter!.id, reason: "other", madeAt: at, changedAt: at } });
  try {
    await openApp(page, "/staff/desk");
    await waitForState(desk(page), "ready");
    // Other journeys share what waits, so only the row of the report made here is sure to be there.
    await expect(desk(page).getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /);
    await expect(desk(page)).toContainText(/\d+ things? needs? a person\./);
    const reports = page.locator("[data-morning]").getByRole("link", { name: /^Reports/ });
    await expect(reports).toContainText(/\d+ waiting · Oldest: /);
    // The list of rooms, which stands beside the page on a wide window, has the number too.
    if (page.viewportSize()!.width >= 1000)
      await expect(
        page.getByRole("navigation", { name: "Rooms" }).getByRole("link", { name: /^Reports, \d+ waiting$/ }),
      ).toBeVisible();
    await pageHasSettled(page);
    await checkPage(page);
    await reports.click();
    await expect(page).toHaveURL("/staff/reports");
    await expect(page.locator('[data-staff-room="reports"]')).toContainText("Tips " + tag);
  } finally {
    await db.talk.deleteMany({ where: { id: talkId } });
    await db.user.deleteMany({ where: { id: { in: [writer!.id, reporter!.id] } } });
    await finish();
  }
});

test("the Ask box answers with where it looked", async ({ page }, info) => {
  const { questions, finish } = await onStaff(page, info, "807", "checker"),
    input = box(page).getByRole("textbox"),
    answer = box(page).getByRole("status");
  try {
    await plugInPad(page);
    await openApp(page, "/staff/desk");
    await waitForState(box(page), "rest");
    // Keys alone.
    await input.focus();
    await page.keyboard.press("Enter");
    await expect(box(page)).toContainText("Type a question first.");
    await page.keyboard.type("How many reports are open?");
    await page.keyboard.press("Enter");
    await waitForState(box(page), "answered");
    await expect(answer).toBeFocused();
    await expect(answer).toContainText("Test answer: a few reports are open.");
    await expect(answer).toContainText("Read from: Reports. This question is in the record.");
    await pageHasSettled(page);
    await checkPage(page);
    // The gamepad asks the next one. The fake knows only the first.
    await walkTo(page, box(page).getByRole("button", { name: "Ask something else" }));
    await pressPad(page, PAD.a);
    await expect(input).toBeFocused();
    await expect(input).toHaveValue("");
    await input.fill("How many members are left-handed?");
    await walkTo(page, box(page).getByRole("button", { name: "Ask", exact: true }));
    await pressPad(page, PAD.a);
    await waitForState(box(page), "none");
    await expect(answer).toContainText("I couldn't find that in our data.");
    expect(await questions()).toEqual([
      { adapter: "fake", question: "How many reports are open?", answer: "Test answer: a few reports are open." },
      { adapter: "fake", question: "How many members are left-handed?", answer: null },
    ]);
    await openApp(page, "/staff/record");
    await expect(page.locator('[data-staff-room="record"]')).toContainText("asked our AI a question");
  } finally {
    await finish();
  }
});

test("the Ask box says when the AI is resting", async ({ page }, info) => {
  const { questions, finish } = await onStaff(page, info, "808", "help"),
    input = box(page).getByRole("textbox");
  try {
    await openApp(page, "/staff/desk");
    await waitForState(box(page), "rest");
    // Help has no Reports room, so nobody is asked.
    await input.fill("How many reports are open?");
    await box(page).getByRole("button", { name: "Ask", exact: true }).click();
    await waitForState(box(page), "no-role");
    await expect(box(page).getByRole("status")).toContainText(
      "That's in Reports, and your job can't open Reports. Ask a Lead.",
    );
    await checkPage(page);
    expect(await questions()).toEqual([{ adapter: "none", question: "How many reports are open?", answer: null }]);
    // Journeys share one site, so the AI isn't stopped for everyone. This is what the server answers once it is.
    await page.route("**/api/staff/ai/ask", route => route.fulfill({ json: { state: "off" } }));
    await input.fill("How is everything?");
    await box(page).getByRole("button", { name: "Ask", exact: true }).click();
    await waitForState(box(page), "off");
    await expect(box(page).getByRole("heading", { name: "Our AI is resting" })).toBeVisible();
    await expect(box(page).getByRole("status")).toBeFocused();
    await expect(input).toHaveCount(0);
    await checkPage(page);
  } finally {
    await finish();
  }
});
