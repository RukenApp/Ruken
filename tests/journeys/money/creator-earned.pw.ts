import { expect, test, type Browser, type Page, type TestInfo } from "@playwright/test";
import { creatorMonth } from "../../support/creator-statement.ts";
import { handOn } from "../../support/hands.ts";
import { plugInPad } from "../../support/pad.ts";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { twoPeople } from "./two-people.ts";

test("read and ask about posting by keys", async ({ browser, page }, info) => posting(browser, page, info, "keys"));
test("read and ask about posting by pad", async ({ browser, page }, info) => posting(browser, page, info, "pad"));

async function posting(browser: Browser, page: Page, info: TestInfo, hand: "keys" | "pad") {
  const { db, leo, maker, on, finish } = await twoPeople(browser, page, info, hand === "keys" ? "837" : "838");
  try {
    const game = await db.game.findFirstOrThrow({ where: { makerUserId: maker } });
    await creatorMonth(db, leo, null, maker, game.id);
    const phone = await on(leo),
      at = handOn(phone, hand);
    if (hand === "pad") await plugInPad(phone);
    await openApp(phone, "/studio/creator");
    await at.press(phone.getByRole("link", { name: "What you earned" }));
    await waitForState(phone.locator("[data-earned=so-far]"), "ready");
    await checkPage(phone);
    await at.press(phone.getByRole("link", { name: /Lantern Frog/ }));
    await waitForState(phone.locator("[data-earned=month]"), "ready");
    await checkPage(phone);
    await at.press(phone.getByRole("button", { name: /Ask about Lantern Frog/ }));
    const card = phone.getByRole("dialog", { name: "Ask about this line" });
    await at.type(card.getByRole("textbox", { name: "Your question" }), "why");
    await at.press(card.getByRole("button", { name: "Send" }));
    await expect(phone.locator("[data-asked=waiting]")).toContainText("why");
  } finally {
    await db.creatorQuestion.deleteMany({ where: { userId: leo } });
    await finish();
  }
}
