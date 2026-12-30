// The buy card (spec slice 9, section 3.2): every state at the four layouts, and what one press, a lost answer and a wallet do.
// Ruken's own address is stood in for here. What the server does with a press is in tests/features/store/buying.pg.ts.
import { expect, test, type Page, type Route } from "@playwright/test";
import { readFileSync } from "node:fs";
import { checkAxe } from "../journeys/inbox/check-page.ts";
import { LAYOUTS } from "../support/phone.ts";
import { storyHasSettled, storyPath, type StoryEntry } from "./support/story.ts";

const { entries } = JSON.parse(readFileSync("storybook-static/index.json", "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(entries).filter(entry => entry.title === "Games/Buy");
const card = (page: Page) => page.getByRole("dialog");
const button = (page: Page, name: string) => card(page).getByRole("button", { name, exact: true });
const state = (page: Page, name: string) =>
  expect(card(page).locator(`.body [data-state="${name}"]`).first()).toBeAttached();
const unsure = { state: "unsure", version: 1, priceCents: 299 },
  yours = { state: "yours" };

async function open(page: Page, name: string) {
  await page.goto(storyPath(stories.find(story => story.name === name)!.id));
  await expect(card(page)).toBeVisible();
  await storyHasSettled(page);
}
/** Answers each press with the next of these, and keeps what was sent. */
async function answers(page: Page, ...list: (object | number | "lost")[]) {
  const sent: unknown[] = [];
  await page.route("**/api/extras/*/buy", (route: Route) => {
    sent.push(route.request().postDataJSON());
    const answer = list.shift();
    if (answer === undefined || answer === "lost") return route.abort();
    return typeof answer === "number"
      ? route.fulfill({ status: answer, headers: { "retry-after": "9" } })
      : route.fulfill({ json: answer });
  });
  return sent;
}
async function fill(page: Page, which = "A card that works") {
  await button(page, "Add a card").click();
  await card(page).getByRole("radio", { name: which }).click();
}
const ways = ["Apple Pay", "Google Pay", "Add a card", "Pay with crypto", "Pay $2.99", "Pay $3.99"];
const noWayToPay = async (page: Page) => {
  for (const way of ways) await expect(button(page, way)).toHaveCount(0);
};
/** The extra after its maker changed it, as the store reads it again. */
const newer = { version: 2, priceCents: 399, name: "Frog Island", says: "Fifteen new levels on an island." };
const REREAD = "**/stories/extra";
const online = (page: Page, value: boolean) =>
  page.evaluate(on => Object.defineProperty(navigator, "onLine", { value: on, configurable: true }), value);
const saysNothingTaken = /nothing was taken/i;

for (const story of stories)
  test(`Buy / ${story.name}`, async ({ page }) => {
    await open(page, story.name);
    const drawn = story.name.split(" ")[0]!;
    if (!["ask", "start", "waiting"].includes(drawn)) await state(page, drawn);
    // No card details are asked for, by Ruken or by a browser that would fill them in.
    await expect(card(page).locator("input:not([type=radio])")).toHaveCount(0);
    for (const [name, { viewport }] of Object.entries(LAYOUTS)) {
      await page.setViewportSize(viewport);
      for (const pay of await card(page).locator(".actions button").all())
        await expect(pay, name).toBeInViewport({ ratio: 1 });
      if (
        [
          "choosing",
          "filling",
          "paying",
          "declined",
          "offline",
          "unsure",
          "walletPick",
          "walletWaiting",
          "walletScan",
          "walletNo",
        ].includes(drawn)
      )
        // Nobody pays in a maker's test, so there it says neither this nor who keeps the card safe.
        await (story.name.endsWith("in a test")
          ? expect(card(page), name).not.toContainText(/refunded|Coinflow/)
          : expect(card(page).locator(".actions").getByText("This can't be refunded."), name).toBeInViewport({
              ratio: 1,
            }));
      await checkAxe(page);
    }
  });

test("on a phone every way to pay up to crypto shows without scrolling, also on a card a game opened", async ({
  page,
}) => {
  await page.setViewportSize(LAYOUTS.phone.viewport);
  for (const name of ["choosing", "choosing opened by the game"]) {
    await open(page, name);
    const { y: foot } = (await card(page).locator(".actions").boundingBox())!;
    for (const way of ["Apple Pay", "Google Pay", "Pay with crypto"]) {
      await expect(button(page, way), way).toBeInViewport({ ratio: 1 });
      const { y, height } = (await button(page, way).boundingBox())!;
      expect(y + height, `${way} on ${name}`).toBeLessThanOrEqual(foot);
    }
  }
});

test("a payment nobody has an answer to shows the price it was started for, and no way to pay again", async ({
  page,
}) => {
  await open(page, "unsure");
  await expect(card(page).locator(".total")).toHaveText("Total$2.99");
  await expect(card(page)).not.toContainText(saysNothingTaken);
  await expect(card(page).locator(".actions button")).toHaveText(["Check again", "Close"]);
  // The extra says something else today, and that isn't what this payment was started for.
  await expect(card(page)).toContainText("This extra changed after you started to pay. You pay the price from then.");
  await expect(card(page)).not.toContainText("Twelve new levels");
  const sent = await answers(page, yours);
  await button(page, "Check again").click();
  await state(page, "paid");
  await expect(card(page)).toContainText("Twelve new levels");
  expect(sent).toEqual([{ method: "card", token: "fake-card", version: 1 }]);
});

test("a double press pays once, and the card stays until the answer is in", async ({ page }) => {
  await open(page, "choosing");
  let answer!: () => void,
    asked = 0;
  await page.route("**/api/extras/*/buy", async route => {
    asked++;
    expect(route.request().postDataJSON()).toEqual({ method: "card", token: "fake-card", version: 1 });
    await new Promise<void>(resolve => {
      answer = resolve;
    });
    await route.fulfill({ json: yours });
  });
  await fill(page);
  await button(page, "Pay $2.99").evaluate((pay: HTMLButtonElement) => {
    pay.click();
    pay.click();
  });
  await state(page, "paying");
  await expect(button(page, "Close")).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await state(page, "paying");
  await expect.poll(() => asked).toBe(1);
  answer();
  await state(page, "paid");
  await expect(card(page)).toHaveAccessibleName("You got Frog Island");
  await expect(card(page).locator(".actions button")).toHaveText(["Play it now", "Back to the store"]);
  expect(asked).toBe(1);
});

for (const answer of ["lost", 500, 429] as const)
  test(`an answer that is ${answer} is never told as money not taken`, async ({ page }) => {
    const sent = await answers(page, answer, answer, 404, yours);
    await open(page, "choosing");
    await fill(page);
    await button(page, "Pay $2.99").click();
    // The second time, and when buying looks shut, nothing is known of the first press either.
    for (let i = 1; i <= 3; i++) {
      await expect.poll(() => sent.length).toBe(i);
      await state(page, "unsure");
      await expect(card(page)).toContainText("Twelve new levels");
      await expect(card(page).getByRole("alert")).toHaveText(
        "We couldn't tell if that went through. Check again to finish it: you won't pay twice.",
      );
      await expect(card(page)).not.toContainText(saysNothingTaken);
      if (i === 1) {
        await online(page, false);
        await button(page, "Check again").click();
        await state(page, "unsure");
        expect(sent).toHaveLength(1);
        await online(page, true);
      }
      await button(page, "Check again").click();
    }
    await state(page, "paid");
    expect(new Set(sent.map(one => JSON.stringify(one))).size).toBe(1);
  });

test("only a payment that never left says nothing was taken, and it can be tried again", async ({ page }) => {
  const sent = await answers(page, yours);
  await open(page, "choosing");
  await fill(page);
  await online(page, false);
  await button(page, "Pay $2.99").click();
  await state(page, "offline");
  await expect(card(page).getByRole("alert")).toContainText(saysNothingTaken);
  expect(sent).toEqual([]);
  await online(page, true);
  await button(page, "Try again").click();
  await state(page, "paid");
  expect(sent).toHaveLength(1);
});

test("a declined card takes another, and a new price is shown before anything is paid", async ({ page }) => {
  const sent = await answers(page, { state: "declined" }, { state: "changed", version: 2, priceCents: 399 }, yours);
  await page.route(REREAD, route => route.fulfill({ json: newer }));
  await open(page, "choosing in a store that changes");
  await fill(page, "A card that's turned down");
  await button(page, "Pay $2.99").click();
  await state(page, "declined");
  await button(page, "Use another card").click();
  await card(page).getByRole("radio", { name: "A card that works" }).click();
  await button(page, "Pay $2.99").click();
  await state(page, "choosing");
  await expect(card(page).locator(".total")).toHaveText("Total$3.99");
  await expect(card(page)).toContainText("This extra changed since you opened it. Check it before you pay.");
  // Nothing that pays is under the next press.
  await expect(card(page)).toBeFocused();
  expect(sent).toHaveLength(2);
  await button(page, "Apple Pay").click();
  await state(page, "paid");
  expect(sent[2]).toEqual({ method: "apple_pay", version: 2 });
});

test("nothing can be paid for while the changed extra is being read", async ({ page }) => {
  const sent = await answers(page, { state: "changed", version: 2, priceCents: 399 }, yours);
  let answer!: () => void,
    asked = 0;
  const held = new Promise<void>(resolve => {
    answer = resolve;
  });
  await page.route(REREAD, async route => {
    asked++;
    await held;
    await route.fulfill({ json: newer });
  });
  await open(page, "choosing in a store that changes");
  await button(page, "Apple Pay").click();
  await expect.poll(() => asked).toBe(1);
  // The old words stay with the old price.
  await expect(card(page)).toContainText("Twelve new levels");
  await expect(card(page).locator(".total")).toHaveText("Total$2.99");
  await expect(card(page).locator(".actions button")).toHaveText(["Checking"]);
  await noWayToPay(page);
  await page.keyboard.press("Enter");
  answer();
  await state(page, "choosing");
  await expect(card(page)).toContainText("Fifteen new levels on an island.");
  await expect(card(page).locator(".total")).toHaveText("Total$3.99");
  await button(page, "Apple Pay").click();
  await state(page, "paid");
  expect(sent).toEqual([
    { method: "apple_pay", version: 1 },
    { method: "apple_pay", version: 2 },
  ]);
});

test("a changed extra that can't be read again can't be paid for", async ({ page }) => {
  const sent = await answers(page, { state: "changed", version: 2, priceCents: 399 }, yours);
  // No answer, then a store that didn't load, then an answer as old as the card, then the new one.
  const reads = [null, { failed: true }, { version: 1 }, newer];
  await page.route(REREAD, route => {
    const read = reads.shift();
    return read ? route.fulfill({ json: read }) : route.fulfill({ status: 500 });
  });
  await open(page, "choosing in a store that changes");
  await button(page, "Google Pay").click();
  for (const left of [3, 2, 1]) {
    await expect.poll(() => reads.length).toBe(left);
    await expect(card(page).getByRole("alert")).toHaveText(
      "The store didn't load. Check your Wi-Fi or data, then try again.",
    );
    await expect(card(page).locator(".actions button")).toHaveText(["Try again"]);
    await noWayToPay(page);
    await checkAxe(page);
    await button(page, "Try again").click();
  }
  await state(page, "choosing");
  await expect(card(page).locator(".total")).toHaveText("Total$3.99");
  await expect(card(page)).toContainText("This extra changed since you opened it. Check it before you pay.");
  expect(sent).toHaveLength(1);
});

for (const from of ["filling", "ready", "walletPick", "walletWaiting", "walletScan"])
  test(`Back from ${from} goes to the ways to pay, with nothing sent`, async ({ page }) => {
    const sent = await answers(page);
    await open(page, from === "ready" ? "filling" : from);
    if (from === "ready") await card(page).getByRole("radio", { name: "A card that works" }).click();
    await state(page, from);
    await button(page, "Back").click();
    await state(page, "choosing");
    await expect(button(page, "Back")).toHaveCount(0);
    await expect(card(page)).toBeFocused();
    expect(sent).toEqual([]);
  });

test("a payment that was sent, a wallet's too, has no Back until it is answered", async ({ page }) => {
  for (const name of ["paying", "unsure", "walletNo", "declined"]) {
    await open(page, name);
    await expect(button(page, "Back"), name).toHaveCount(0);
  }
  let lose!: () => void;
  const sent: unknown[] = [],
    held = new Promise<void>(resolve => {
      lose = resolve;
    });
  await page.route("**/api/extras/*/buy", async route => {
    sent.push(route.request().postDataJSON());
    if (sent.length > 1) return route.fulfill({ json: yours });
    await held;
    return route.abort();
  });
  await open(page, "walletWaiting");
  await expect(button(page, "Back")).toBeVisible();
  await button(page, "Say yes").click();
  await expect(button(page, "Back")).toHaveCount(0);
  await expect(button(page, "Close")).toBeDisabled();
  lose();
  await state(page, "unsure");
  await expect(button(page, "Back")).toHaveCount(0);
  await expect(card(page)).not.toContainText(saysNothingTaken);
  await button(page, "Check again").click();
  await state(page, "paid");
  expect(sent[1]).toEqual(sent[0]);
});

test("someone who pressed before a reload is never told that nothing was taken", async ({ page }) => {
  const sent = await answers(page, yours);
  await open(page, "choosing after a press");
  await online(page, false);
  await button(page, "Apple Pay").click();
  await state(page, "unsure");
  await expect(card(page)).not.toContainText(saysNothingTaken);
  expect(sent).toEqual([]);
  await online(page, true);
  await button(page, "Check again").click();
  await state(page, "paid");
  expect(sent).toHaveLength(1);
});

test("buying that is turned off after a lost answer leaves the card unsure", async ({ page }) => {
  const sent = await answers(page, "lost", { state: "paused" }, yours);
  await open(page, "choosing");
  await button(page, "Apple Pay").click();
  await state(page, "unsure");
  await button(page, "Check again").click();
  await expect.poll(() => sent.length).toBe(2);
  await state(page, "unsure");
  await expect(card(page)).not.toContainText("Buying is off for a bit.");
  await button(page, "Check again").click();
  await state(page, "paid");
});

for (const [way, place, waits] of [
  ["this device", /^A wallet on this/, "walletWaiting"],
  ["a scan", /^A wallet on (?:my|another) phone$/, "walletScan"],
] as const) {
  const pick = async (page: Page) => {
    await card(page).getByRole("button", { name: place }).click();
    await state(page, waits);
  };
  test(`crypto by ${way} can be refused, lost and tried again`, async ({ page }) => {
    const sent = await answers(page, { state: "wallet-no" }, "lost", unsure, yours);
    await open(page, "walletPick");
    await pick(page);
    await button(page, "Say no").click();
    await state(page, "walletNo");
    await button(page, "Try again").click();
    await pick(page);
    await button(page, "Say yes").click();
    await state(page, "unsure");
    await expect(card(page)).not.toContainText(saysNothingTaken);
    await button(page, "Check again").click();
    await expect.poll(() => sent.length).toBe(3);
    await state(page, "unsure");
    await button(page, "Check again").click();
    await state(page, "paid");
    const no = { method: "crypto", token: "cancelled", version: 1 },
      yes = { ...no, token: "approved" };
    expect(sent).toEqual([no, yes, yes, yes]);
  });
  test(`crypto by ${way} says when a payment went wrong, and leaves nothing to press but Close`, async ({ page }) => {
    await answers(page, { state: "ask-help" });
    await open(page, "walletPick");
    await pick(page);
    await button(page, "Say yes").click();
    await state(page, "askHelp");
    await expect(card(page).locator(".actions button")).toHaveText(["Close"]);
  });
}

test("each answer that takes no payment opens what has to happen first", async ({ page }) => {
  for (const [answer, says] of [
    [{ state: "gone" }, "This isn't in the store any more."],
    [404, "This isn't in the store any more."],
    [{ state: "paused" }, "Buying is off for a bit."],
    [{ state: "store-off" }, "Buying is off for a bit."],
    [401, "Then Frog Island stays with your account. After you sign in, you go straight back to buying it."],
    [{ state: "age-check" }, "Didit checks you're 18 or over."],
  ] as const) {
    await page.unrouteAll();
    await answers(page, answer);
    await open(page, "choosing");
    await button(page, "Google Pay").click();
    await expect(card(page)).toContainText(says);
  }
});

test("a maker's test sends nothing", async ({ page }) => {
  const sent = await answers(page, 500);
  await open(page, "choosing in a test");
  await expect(card(page)).toContainText("This is a test. Nobody pays.");
  await fill(page);
  await button(page, "Pay $2.99").click();
  await state(page, "paid");
  expect(sent).toEqual([]);
});

test("over a game, joining is asked first, with a way to stay", async ({ page }) => {
  await open(page, "ask to join over a game");
  await expect(card(page)).toContainText("You have to join Ruken to buy this. Joining closes Moss Runner.");
  await expect(card(page).locator(".actions button")).toHaveText(["Join Ruken", "Stay in the game"]);
});

test("the button that only closes the card says where that leads", async ({ page }) => {
  for (const [story, buttons] of [
    ["choosing", ["Pay $2.99"]],
    ["choosing opened by the game", ["Pay $2.99", "Keep playing"]],
    ["gone", ["Back to the store"]],
    ["gone over a game", ["Back to Extras"]],
    ["gone after the game opened it", ["Keep playing"]],
    ["paused after the game opened it", ["Keep playing"]],
    ["unsure while buying is off", ["Check again", "Close"]],
    ["paid over a game", ["Play it now", "Back to Extras"]],
  ] as const) {
    await open(page, story);
    await expect(card(page).locator(".actions button")).toHaveText([...buttons]);
  }
});

test("someone who passed the age check in another tab gets the ways to pay back", async ({ page }) => {
  const sent = await answers(page, { state: "age-check" }, yours);
  await page.route("**/api/accounts/age-check/start", route => route.fulfill({ json: { passed: true } }));
  await open(page, "choosing");
  await button(page, "Google Pay").click();
  await button(page, "Start with Didit").click();
  await button(page, "Buy Frog Island").click();
  await state(page, "choosing");
  await button(page, "Google Pay").click();
  await state(page, "paid");
  expect(sent).toHaveLength(2);
});

test("the age check comes back to the same extra", async ({ page }) => {
  await open(page, "start the age check");
  const asked = page.waitForRequest("**/api/accounts/age-check/start");
  await page.route("**/api/accounts/age-check/start", route => route.fulfill({ json: { passed: true } }));
  await button(page, "Start with Didit").click();
  expect((await asked).postDataJSON()).toEqual({ next: "/g/moss-runner/store?buy=frog-island&checked=1" });
  await expect(button(page, "Buy Frog Island")).toBeVisible();
});
