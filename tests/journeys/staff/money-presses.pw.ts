// What staff press in the money rooms (staff spec, sections 3 and 7.7). Two people agree on most of it, so each is at a browser of their own, over
// books that no other journey reads (tests/support/own-books.ts). What each refusal says, and every sum to the cent, is in tests/features/staff.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { monthOf as named } from "../../../src/features/staff/views.ts";
import { BOOKS_ORIGIN } from "../../support/books-app.ts";
import { cashAgreed, ownMoney } from "../../support/cash-out.ts";
import { closedMonth } from "../../support/closed-month.ts";
import { disputed } from "../../support/dispute.ts";
import { finalMonth, heldOf } from "../../support/final-month.ts";
import { idOf, named as people, payoutsRun, recordOf, typeNumbers, withOwnBooks } from "../../support/own-books.ts";
import { lastMonth, owing, walletOf } from "../../support/payday.ts";
import { openApp } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test.use({ baseURL: BOOKS_ORIGIN });

const card = (page: Page) => page.getByRole("dialog"),
  toast = (page: Page) => page.locator(".toast"),
  monthName = (month: string) => named(month + "-15", "en");
const room = (page: Page) => page.locator("[data-staff-room]"),
  press = (on: Page | Locator, name: string | RegExp) => on.getByRole("button", { name, exact: true }).click();
async function open(page: Page, path: string, state = "ready") {
  await openApp(page, path);
  await waitForState(room(page), state);
}
/** The card that is open now, measured once it is at rest. */
async function checkCard(page: Page) {
  await expect(card(page)).toBeVisible();
  await pageHasSettled(page, "dialog[open]");
  await checkPage(page);
}
/** Asks for the second yes on the card, with the numbers where money can leave. */
async function asks(page: Page, numbers = true) {
  await expect(card(page)).toContainText("A second person must say yes.");
  if (numbers) await typeNumbers(card(page));
  await press(card(page), "Ask for a second yes");
  await expect(card(page)).toHaveCount(0);
}
/** The other person reads the ask and says yes to it, on the page it is about. */
async function saysYes(page: Page, title: string, yes: string, numbers = true) {
  const ask = page.locator("[data-ask]");
  await expect(ask).toContainText(title);
  await expect(ask).toContainText("You're the second person.");
  await checkPage(page);
  await press(ask, yes);
  await checkCard(page);
  if (numbers) await typeNumbers(card(page));
  await press(card(page), yes);
  await expect(card(page)).toHaveCount(0);
  await expect(ask).toHaveCount(0);
}

test("a month is checked against Coinflow, and two people close it", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const { month } = await closedMonth(db),
      name = monthName(month),
      close = "Close " + name,
      state = async () => (await db.ledgerPeriod.findUniqueOrThrow({ where: { period: month } })).state;
    await open(page, "/staff/money/close");
    await expect(room(page)).toContainText("Not checked yet");
    await expect(page.getByRole("button", { name: close, exact: true })).toBeDisabled();
    await press(page, "Check it against Coinflow");
    await expect(room(page).getByRole("status").filter({ hasText: "Everything matches." })).toBeVisible();
    await checkPage(page);
    await press(page, close);
    await checkCard(page);
    await asks(page, false);
    await expect(toast(page)).toContainText("Waiting for a second yes. Nothing is final until then.");
    // Whoever asked can only take it back.
    await expect(page.locator("[data-ask]").getByRole("button")).toHaveText(["Take it back"]);
    expect(await state()).toBe("closed");

    await open(sam.page, "/staff/money/close");
    await saysYes(sam.page, `Noor asks: close ${name}?`, "Yes, close it", false);
    await expect(toast(sam.page)).toContainText(`${name} is closed. Its statements are final.`);
    expect(await state()).toBe("final");
    await open(page, "/staff/money/close?month=" + month);
    await expect(page.locator('[data-when="final"]')).toBeVisible();
    await expect(room(page)).toContainText("Noor asked and Sam said yes");
    expect((await recordOf(db, "money")).slice(-2)).toEqual([
      ["ask.make", "Noor", "It agrees with Coinflow.", false],
      ["month.final", "Sam", null, false],
    ]);
  });
});

test("staff fight a dispute with an answer to the bank", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db }) => {
    const [buyer, maker] = await people(db, "Robin", "Pixel"),
      { id } = await disputed(db, { buyer, maker }),
      said = "They bought the hat and played for three hours that day.";
    await open(page, "/staff/money/disputes");
    await page.getByRole("link", { name: /Robin · \$4\.99 · Hat/ }).click();
    const dispute = page.locator("[data-dispute]");
    await expect(dispute).toHaveAttribute("data-dispute", "open");
    await press(page, "Send the answer");
    await expect(room(page).getByRole("alert")).toHaveText("Write an answer first.");
    await page.getByRole("textbox", { name: "Your answer to the bank" }).fill(said);
    await pageHasSettled(page);
    await checkPage(page);
    await press(page, "Send the answer");
    await expect(dispute).toHaveAttribute("data-dispute", "answered");
    await expect(toast(page)).toContainText("Answer sent to Coinflow.");
    await expect(room(page)).toContainText("Sent by Noor");
    // It can't be changed, nor given back, after it was sent.
    for (const name of ["Send the answer", "Don't fight it, give it back"])
      await expect(page.getByRole("button", { name })).toHaveCount(0);
    await checkPage(page);
    expect(await db.moneyDispute.findUniqueOrThrow({ where: { id } })).toMatchObject({
      state: "answered",
      answer: "fight",
    });
    expect(await recordOf(db, "money")).toEqual([["dispute.fight", "Noor", said, false]]);
  });
});

test("two people give a disputed payment back", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const [buyer, maker] = await people(db, "Robin", "Pixel"),
      { id } = await disputed(db, { buyer, maker }),
      path = "/staff/money/disputes/" + id,
      why = "They were charged twice.";
    await open(page, path);
    await press(page, "Don't fight it, give it back");
    await expect(card(page)).toContainText("Give Robin's $4.99 back?");
    await expect(card(page)).toContainText("If it goes back, the $4.99 comes from");
    await checkCard(page);
    // Wrong numbers ask nothing, and the card stays with what was typed.
    await card(page).getByRole("textbox", { name: "Why give it back?" }).fill(why);
    await typeNumbers(card(page), false);
    await press(card(page), "Ask for a second yes");
    await expect(card(page)).toContainText("Those numbers didn't work.");
    expect(await db.staffAsk.count()).toBe(0);
    await expect(card(page).getByRole("textbox", { name: "Why give it back?" })).toHaveValue(why);
    await asks(page);
    await expect(toast(page)).toContainText("Waiting for a second yes. Nothing changes until then.");
    expect((await db.moneyDispute.findUniqueOrThrow({ where: { id } })).state).toBe("open");

    await open(sam.page, path);
    await saysYes(sam.page, "Noor asks: give Robin's $4.99 back?", "Yes, give it back");
    await expect(sam.page.locator('[data-dispute="answered"]')).toHaveText(
      "We won't fight this one. Waiting for the bank.",
    );
    expect(await db.moneyDispute.findUniqueOrThrow({ where: { id } })).toMatchObject({
      state: "answered",
      answer: "give_back",
    });
    expect(await recordOf(db, "money")).toEqual([
      ["ask.make", "Noor", why, false],
      ["dispute.give_back", "Sam", null, false],
    ]);
  });
});

test("two people add a fix line to a maker's next statement", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const [maker] = await people(db, "Pixel"),
      { books } = await disputed(db, { maker }),
      about = lastMonth(),
      why = "We missed one of your sales.";
    await db.makerPage.create({ data: { userId: maker!, handle: "pixel-loft", name: "Pixel" } });
    await books.final(about);
    await open(page, "/staff/money/fix");
    await press(page, "See what it does");
    await expect(room(page).getByRole("alert")).toHaveText("Pick what needs fixing first.");
    await page.getByRole("radio", { name: /^A maker's statement/ }).click();
    await page.getByRole("textbox", { name: "Whose statement?" }).fill("pixel-loft");
    // Its list closes when the page moves, so the page comes to rest first: a click that scrolls there would close what it opens.
    const months = page.getByRole("button", { name: /^Which month was wrong\?/ });
    await months.scrollIntoViewIfNeeded();
    await pageHasSettled(page);
    await months.click();
    await page.getByRole("option", { name: monthName(about) }).click();
    await page.getByRole("radio", { name: "Give them money" }).click();
    await page.getByRole("textbox", { name: "How much, in US dollars?" }).fill("5");
    await page.getByRole("textbox", { name: "What happened?" }).fill(why);
    await pageHasSettled(page);
    await checkPage(page);
    await press(page, "See what it does");
    await expect(card(page).locator('[data-fix="maker"]')).toContainText(
      "$5.00 goes from Ruken's own money to Pixel's",
    );
    await expect(card(page)).toContainText(why);
    await checkCard(page);
    await asks(page);
    await expect(toast(page)).toContainText("Asked. Nothing changes until a second person says yes.");
    expect(await db.studioLine.count({ where: { kind: "fix" } })).toBe(0);

    await open(sam.page, "/staff/money/fix");
    await saysYes(sam.page, "Noor asks: add a fix line of $5.00 for Pixel?", "Yes, add it");
    await expect(toast(sam.page)).toContainText("statement. It's in the record.");
    expect(
      await db.studioLine.findMany({
        where: { kind: "fix" },
        select: { makerUserId: true, aboutPeriod: true, cents: true, says: true },
      }),
    ).toEqual([{ makerUserId: maker, aboutPeriod: about, cents: 500, says: why }]);
    expect(await recordOf(db, "money")).toEqual([
      ["ask.make", "Noor", why, false],
      ["money.fix", "Sam", null, false],
    ]);
  });
});

test("two people start a payday, and one of them stops it", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const [fern, moss] = await people(db, "Fern", "Moss"),
      payday = page.locator("[data-payday]"),
      why = "One of the banks is closed.";
    const { books } = await owing(db, [fern!, 90_000], [moss!, 40_000]),
      before = await books.accounts();
    await open(page, "/staff/money/payday");
    await expect(payday).toHaveAttribute("data-payday", "ready");
    await press(page, "See all 2");
    await expect(page.locator("[data-all] li")).toHaveText([/Fern · \$900\.00/, /Moss · \$400\.00/]);
    await checkPage(page);
    await press(page, "Start payday");
    await expect(card(page)).toContainText("Pay $1,300.00 to 2 people?");
    await checkCard(page);
    await asks(page);
    await expect(payday).toHaveAttribute("data-payday", "asked");

    await open(sam.page, "/staff/money/payday");
    await saysYes(sam.page, "Noor asks: pay $1,300.00 to 2 people?", "Yes, pay everyone");
    await expect(sam.page.locator('[data-payday="approved"]')).toContainText("Sam said yes");
    expect(await db.payRun.findMany({ select: { state: true } })).toEqual([{ state: "approved" }]);

    // It takes one person to stop it, who has to say why.
    await open(page, "/staff/money/payday");
    await press(page, "Stop this payday");
    await checkCard(page);
    await press(card(page), "Stop payday");
    await expect(card(page).getByRole("alert")).toBeVisible();
    await card(page).getByRole("textbox", { name: "Say why" }).fill(why);
    await press(card(page), "Stop payday");
    await expect(card(page)).toHaveCount(0);
    await expect(payday).toHaveAttribute("data-payday", "stopped");
    await expect(payday).toContainText(`Stopped by Noor: "${why}"`);
    await expect(payday).toContainText("Nobody was paid.");
    await expect(page.getByRole("button", { name: "Start it again" })).toBeVisible();
    await checkPage(page);
    await payoutsRun(page);
    expect([await db.payout.count({ where: { state: "left_out" } }), await books.accounts()]).toEqual([2, before]);
    expect((await recordOf(db, "money")).map(([action, who]) => [action, who])).toEqual([
      ["ask.make", "Noor"],
      ["payday.approve", "Sam"],
      ["payday.stop", "Noor"],
    ]);
  });
});

test("staff hold what fake-looking plays brought, and two people send it back to the pool", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const [maker, friend] = await people(db, "Pixel", "Leo"),
      { studio, game, books } = await finalMonth(db, { maker, friend }),
      note = "One account played all night, every night.",
      why = "The account is a bot.";
    await db.makerPage.create({ data: { userId: studio, handle: "pixel-loft", name: "Pixel" } });
    await db.game.update({ where: { id: game }, data: { name: "Kite Run" } });
    await open(page, "/staff/money-held", "empty");
    await page.getByRole("link", { name: "Pick a studio, a month and a game" }).click();
    await page.getByRole("textbox", { name: "Studio" }).fill("pixel-loft");
    await press(page, "Search");
    await expect(page).toHaveURL(/at=pixel-loft/);
    await page.getByRole("link", { name: /^Kite Run/ }).click();
    await expect(room(page)).toContainText("Plays behind Kite Run's share");
    const [biggest] = await page.locator("[data-account]").all(),
      hold = page.getByRole("button", { name: "Hold $6.71", exact: true });
    await expect(biggest!).toContainText("Brought $6.71");
    await biggest!.getByRole("button", { name: "Pick", exact: true }).click();
    await expect(room(page)).toContainText("1 account ticked · $6.71");
    await checkPage(page);
    await hold.click();
    await checkCard(page);
    await press(card(page), "Hold it");
    await expect(card(page).getByRole("alert")).toHaveText("Pick what they read, and write your note first.");
    await card(page).getByRole("radio", { name: "We're checking this month's plays." }).click();
    await card(page).getByRole("textbox", { name: "Your note, for staff only" }).fill(note);
    await press(card(page), "Hold it");
    await expect(card(page)).toHaveCount(0);
    await expect(toast(page)).toContainText("Held $6.71 for Pixel.");
    await expect(page.locator("[data-account]").first()).toContainText("Held already");

    await open(page, "/staff/money-held");
    const held = page.locator("[data-held]");
    await expect(held).toContainText("Kite Run · Pixel · $6.71");
    await expect(held).toContainText(`Our note: "${note}"`);
    await checkPage(page);
    await press(held, "It was fake");
    await checkCard(page);
    await card(page).getByRole("textbox", { name: "Say why" }).fill(why);
    await asks(page);
    await expect(toast(page)).toContainText("Asked for a second yes to send it back to the pool.");
    const state = async () => await db.moneyHold.findMany({ select: { cents: true, state: true } });
    // What is owed is below nothing in the books, so the pool grows downwards.
    const pool = async () =>
        Object.entries(await books.accounts()).reduce(
          (sum, [account, cents]) => (account.startsWith("pool:premium:") ? sum - cents : sum),
          0,
        ),
      before = await pool();
    expect(await state()).toEqual([{ cents: 671, state: "held" }]);

    await open(sam.page, "/staff/money-held");
    await saysYes(sam.page, "Noor asks: send Kite Run's held $6.71 back to the makers' pool?", "Yes, it was fake play");
    await waitForState(room(sam.page), "empty");
    expect(await state()).toEqual([{ cents: 671, state: "fake" }]);
    expect((await pool()) - before).toBe(671);
    expect(await recordOf(db, "money_held")).toEqual([
      ["hold.make", "Noor", note, false],
      ["ask.make", "Noor", why, false],
      ["hold.fake", "Sam", null, false],
    ]);
  });
});

test("held money is let go only when a second person says yes", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const [maker, friend] = await people(db, "Pixel", "Leo"),
      final = await finalMonth(db, { maker, friend }),
      { id } = await heldOf(db, final, {}, idOf("Sam")),
      before = await final.books.accounts();
    const held = page.locator(`[data-held="${id}"]`),
      state = async () => (await db.moneyHold.findUniqueOrThrow({ where: { id } })).state;
    const asksToPay = async (why: string) => {
      await press(held, "Pay it");
      await checkCard(page);
      await card(page).getByRole("textbox", { name: "Say why" }).fill(why);
      await asks(page);
      await expect(toast(page)).toContainText("Asked for a second yes to pay it.");
    };
    await open(page, "/staff/money-held");
    await expect(held).toContainText("Pixel · $11.75");
    await asksToPay("We looked, and the plays are real.");
    // A no keeps it, and says why.
    await open(sam.page, "/staff/money-held");
    await press(sam.page.locator("[data-ask]"), "No, keep holding");
    await card(sam.page).getByRole("textbox", { name: "Say why" }).fill("Look at the second account too.");
    await press(card(sam.page), "No, keep holding");
    await expect(card(sam.page)).toHaveCount(0);
    await expect(toast(sam.page)).toContainText("You said no. Nothing changed.");
    expect([await state(), await final.books.accounts()]).toEqual(["held", before]);

    // Nobody's numbers count twice, and the next ones are up to 30 seconds away, so the books forget which ones Noor used.
    await db.staffCodeApp.updateMany({ data: { lastStep: null } });
    await open(page, "/staff/money-held");
    await asksToPay("Both accounts are fine.");
    await open(sam.page, "/staff/money-held");
    await saysYes(sam.page, "Noor asks: pay Pixel's held $11.75?", "Yes, pay it");
    await waitForState(room(sam.page), "empty");
    await expect(toast(sam.page)).toContainText("They're owed it again.");
    expect(await state()).toBe("paid");
    const after = await final.books.accounts(),
      owed = (books: Record<string, number>) => [maker, friend].map(one => 0 - (books[`maker:${one}:payable`] ?? 0));
    expect([owed(before), owed(after)]).toEqual([
      [0, 0],
      [705, 470],
    ]);
  });
});

test("staff ask someone to confirm a new wallet, who isn't paid until they do", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db }) => {
    const [fern, moss] = await people(db, "Fern", "Moss"),
      who = page.locator("[data-who]"),
      row = page.locator(`[data-person="${fern}"]`);
    await owing(db, [fern!, 90_000], [moss!, 40_000]);
    const way = await walletOf(db, fern!);
    await open(page, "/staff/money/people");
    await expect(who).toContainText("Everyone can be paid");
    await who.getByRole("radio", { name: /^Ready · 2/ }).click();
    await expect(row).toContainText("Ready · owed $900.00");
    await checkPage(page);
    await press(row, "Ask them to confirm");
    await expect(toast(page)).toContainText(
      "We asked Fern to confirm their new wallet. They aren't paid until they do.",
    );
    await expect(who.getByRole("radio", { name: /^Ready · 1/ })).toBeVisible();
    await who.getByRole("radio", { name: /^Can't be paid yet · 1/ }).click();
    await expect(row).toContainText("New wallet not confirmed · owed $900.00");
    // They are asked once.
    await expect(row.getByRole("button")).toHaveCount(0);
    await checkPage(page);
    expect((await db.payoutWay.findUniqueOrThrow({ where: { id: way } })).confirmAskedAt).not.toBeNull();
    expect(await recordOf(db, "money")).toEqual([["money.confirm", "Noor", null, false]]);
    // Payday leaves them out.
    await open(page, "/staff/money/payday");
    await press(page, "Start payday");
    await expect(card(page)).toContainText("Pay $400.00 to 1 person?");
  });
});

test("two people cash out Ruken's share, and the hourly job sends it", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, sam }) => {
    const [fern] = await people(db, "Fern"),
      room = page.locator("[data-cash-out]"),
      amount = page.getByRole("textbox", { name: "How much?" });
    const books = await ownMoney(db, 50_000, [fern!, 30_000]);
    await open(page, "/staff/money/cash-out");
    await expect(room.locator('[data-sum="ready"]')).toContainText("$500.00");
    await expect(room).toContainText("The $300.00 owed to makers is set aside and can't be cashed out.");
    await amount.fill("600");
    await press(page, "Ask for a second yes");
    await expect(room.getByRole("alert")).toHaveText("Only $500.00 is ready.");
    await amount.fill("200");
    await pageHasSettled(page);
    await checkPage(page);
    await press(page, "Ask for a second yes");
    await expect(card(page)).toContainText("Cash out $200.00 for Ruken?");
    await checkCard(page);
    await asks(page);
    await expect(toast(page)).toContainText("You asked for $200.00. Nothing moves until a second person says yes.");
    // The job sends nothing that waits for a yes.
    await payoutsRun(page);
    expect(await db.payout.count({ where: { state: { not: "ready" } } })).toBe(0);

    await open(sam.page, "/staff/money/cash-out");
    await saysYes(sam.page, "Noor asks: cash out $200.00 for Ruken?", "Yes, send it");
    await expect(toast(sam.page)).toContainText("Yes. $200.00 goes out next.");
    await expect(sam.page.locator('[data-was="next"]')).toContainText("Noor started · Sam said yes");
    await payoutsRun(page);
    await open(page, "/staff/money/cash-out");
    await expect(page.locator('[data-was="gone"]')).toContainText("$200.00 · Cash");
    await expect(room).toContainText("$200.00 is on its way.");
    await checkPage(page);
    // What the maker is owed didn't move.
    expect((await books.accounts())[`maker:${fern}:payable`]).toBe(-30_000);
    expect(await recordOf(db, "money")).toEqual([
      ["ask.make", "Noor", "Ruken's own share.", false],
      ["cash_out.approve", "Sam", null, false],
    ]);
  });
});

test("payouts turned off send nothing until a second person turns them on again", async ({ page }, info) => {
  await withOwnBooks(page, info, async ({ db, noor, sam }) => {
    const [fern] = await people(db, "Fern"),
      row = sam.page.locator('[data-switch="payouts"]'),
      why = "Coinflow answers again.";
    // Set up is for a Lead, and a Money person whom the owner gave it.
    await db.staffTick.create({ data: { userId: noor.id, room: "set_up", givenById: sam.id, givenAt: new Date() } });
    await ownMoney(db, 50_000, [fern!, 30_000]);
    const askId = await cashAgreed(db, noor.id, sam.id, 20_000);

    await open(sam.page, "/staff/set-up");
    await waitForState(row, "on");
    await row.getByRole("switch").click();
    await card(sam.page).getByRole("radio", { name: "Something is broken" }).click();
    await checkCard(sam.page);
    await press(card(sam.page), "Turn it off");
    await waitForState(row, "off");
    await expect(toast(sam.page)).toContainText("Off: Payouts.");
    await open(page, "/staff/money/cash-out");
    await expect(page.locator("[data-off]")).toHaveText(
      "Payouts are turned off in Set up, so nothing goes out until they're on again.",
    );
    await payoutsRun(page);
    const sent = async () => (await db.payout.findFirstOrThrow({ where: { run: { askId } } })).state;
    expect(await sent()).toBe("ready");

    // Off is one person's press, and on again takes two.
    await row.getByRole("switch").click();
    await card(sam.page).getByRole("textbox", { name: "Why" }).fill(why);
    await checkCard(sam.page);
    await press(card(sam.page), "Ask to turn it back on");
    await waitForState(row, "on-asked");
    await payoutsRun(page);
    expect(await sent()).toBe("ready");

    await open(page, "/staff/set-up");
    await expect(page.locator('[data-switch="payouts"]')).toHaveAttribute("data-state", "on-asked");
    await saysYes(page, "Sam asks: turn payouts back on?", "Yes, turn it on", false);
    await waitForState(page.locator('[data-switch="payouts"]'), "on");
    await payoutsRun(page);
    expect(await sent()).toBe("sent");
    expect(await recordOf(db, "set_up")).toEqual([
      ["switch.off", "Sam", "Something is broken", false],
      ["ask.make", "Sam", why, false],
      ["switch.on", "Noor", null, false],
    ]);
  });
});
