// Our AI's money and its switches for new posts (staff.html #ai and #set-up), on the copy of the app with a database of its own, as the whole site has one limit: a Lead asks for
// more, the Owner says yes, and starts again what stopped itself.
import { expect, test } from "@playwright/test";
import { rolesOf } from "../../../src/features/staff/jobs.ts";
import { words } from "../../../src/lib/words/staff/en.ts";
import type { TestDatabase } from "../../features/accounts/database.ts";
import { BOOKS_ORIGIN } from "../../support/books-app.ts";
import { withOwnBooks } from "../../support/own-books.ts";
import { openApp } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test.use({ baseURL: BOOKS_ORIGIN });

const w = words.ai;

/** The Owner's screens, for the person the copy starts with in Money. */
async function makeOwner(db: TestDatabase["prisma"], userId: string) {
  await db.staffMember.updateMany({ where: { userId }, data: { job: "owner" } });
  await db.staffAssignment.createMany({
    data: rolesOf("owner").map(role => ({ userId, role })),
    skipDuplicates: true,
  });
}

/** $5 for our AI this month, and how much of it is gone. */
async function fiveDollars(db: TestDatabase["prisma"], changedById: string, spentMicros = 0) {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago" }).format(new Date()),
    month = new Date(day.slice(0, 7) + "-01");
  await db.aiBudget.deleteMany();
  await db.aiBudget.create({
    data: { month, limitMicros: 5_000_000, spentMicros, changedById, changedAt: new Date() },
  });
}

test("a Lead asks for a higher AI limit, and the Owner raises it and starts the AI again", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, noor, sam }) => {
    await makeOwner(db, noor.id);
    // All of the month's money is spent, and the AI that helps staff stopped after a call that cost too much.
    await fiveDollars(db, noor.id, 5_000_000);
    await db.staffSwitch.create({
      data: { name: "ai_over_staff", off: true, why: "A call cost more", byId: "system", at: new Date() },
    });
    try {
      const lead = sam.page,
        ask = lead.getByRole("dialog"),
        send = ask.getByRole("button", { name: w.limit.ask });
      await openApp(lead, "/staff/ai");
      const room = lead.locator('[data-staff-room="ai"]');
      await waitForState(room, "ready");
      await expect(room).toContainText(w.limit.reached);
      await expect(room).toContainText(w.stopped.ownerOnly);
      await room.getByRole("button", { name: w.limit.ask }).click();
      await ask.getByRole("textbox", { name: w.limit.label }).fill("20");
      await send.click();
      await expect(ask).toContainText(words.shell.noWhy);
      await ask.getByRole("textbox", { name: w.limit.askWhy }).fill("Three more games came in.");
      await pageHasSettled(lead, "dialog[open]");
      await checkPage(lead);
      await send.click();
      await expect(ask).toHaveCount(0);
      await expect(lead.locator(".toast")).toContainText(w.limit.asked);

      // The Owner reads why in their own room, and says yes.
      const asked = page.locator("[data-ask]");
      await openApp(page, "/staff/owner");
      await expect(asked).toContainText("Three more games came in.");
      await checkPage(page);
      await asked.getByRole("button", { name: words.secondYes.asks.ai_limit.yes }).click();
      await page.getByRole("dialog").getByRole("button", { name: words.secondYes.asks.ai_limit.yes }).click();
      await expect(asked).toHaveCount(0);
      const own = page.locator('[data-staff-room="ai"]');
      await openApp(page, "/staff/ai");
      await waitForState(own, "ready");
      await own.getByRole("button", { name: w.stopped.again.staff }).click();
      await expect(page.locator(".toast")).toContainText(w.stopped.started);
      await expect(own.locator("[data-stopped]")).toHaveCount(0);

      // Both are kept: the Lead reads the new limit, and that nothing is stopped.
      await openApp(lead, "/staff/ai");
      await waitForState(room, "ready");
      await expect(room).toContainText(/of a \$20(\.00)? limit/);
      await expect(room).not.toContainText(w.stopped.title);
      expect(
        (await db.staffRecord.findMany({ where: { room: "ai" }, select: { action: true, actorId: true } })).filter(
          ({ action }) => action === "ai.again",
        ),
      ).toEqual([{ action: "ai.again", actorId: noor.id }]);
    } finally {
      await db.aiBudget.deleteMany();
    }
  });
});

test("the Owner lets our AI look at new posts, and turns it off again with a reason", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, noor }) => {
    await makeOwner(db, noor.id);
    const { setUp } = words,
      its = setUp.looks.switches.ai_looks,
      room = page.locator('[data-staff-room="set_up"]'),
      row = room.locator('[data-look="ai_looks"]'),
      card = page.getByRole("dialog");
    /** The room as somebody finds it who opens it now. */
    const opened = async (state: "on" | "off") => {
      await openApp(page, "/staff/set-up");
      await waitForState(room, "ready");
      await waitForState(row, state);
    };
    await fiveDollars(db, noor.id);
    try {
      await opened("off");
      await row.getByRole("switch").click();
      await expect(card).toContainText(its.on);
      await pageHasSettled(page, "dialog[open]");
      await checkPage(page);
      await card.getByRole("button", { name: setUp.turnOn }).click();
      await expect(card).toHaveCount(0);
      await expect(page.locator(".toast")).toContainText(setUp.looks.isOn(its.title));
      await opened("on");
      await row.getByRole("switch").click();
      await card.getByRole("radio", { name: setUp.reasons.broken }).click();
      await card.getByRole("button", { name: setUp.turnOff }).click();
      await expect(card).toHaveCount(0);
      await opened("off");
      await expect(row.locator("[data-off]")).toContainText(setUp.reasons.broken);
    } finally {
      await db.aiBudget.deleteMany();
    }
  });
});
