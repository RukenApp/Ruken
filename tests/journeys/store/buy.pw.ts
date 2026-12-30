import { expect, test, type Page } from "@playwright/test";
import { hashPassword } from "better-auth/crypto";
import { checkPage } from "../inbox/check-page.ts";
import { words } from "../../../src/lib/words/en.ts";
import { accountFixture } from "../../support/accounts.ts";
import { PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { player } from "../../support/playing.ts";
import { waitForState } from "../../support/wait.ts";

const store = "/g/test-store-frog/store";
const card = (page: Page) => page.getByRole("dialog");
const button = (page: Page, name: string) => card(page).getByRole("button", { name, exact: true });
const works = (page: Page) => card(page).getByRole("radio", { name: "A card that works" });
const extra = (page: Page, name = "Frog Island") =>
  page.locator('[data-store="page"]').getByRole("article", { name, exact: true });
const drawn = (page: Page, state: string) =>
  expect(card(page).locator(`.body [data-state="${state}"]`).first()).toBeAttached();
const mine = async (who: Awaited<ReturnType<typeof player>>) =>
  (await who.bought()).map(({ extra: { code }, priceCents }) => [code, priceCents]);

test("a member buys an extra once", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store);
    await extra(page).getByRole("button").click();
    await drawn(page, "choosing");
    await expect(page).toHaveURL(store + "?buy=frog-island");
    await expect(card(page)).toContainText("This can't be refunded.");
    await checkPage(page);
    await expect(button(page, "Pay $2.99")).toBeDisabled();
    await button(page, "Add a card").click();
    await works(page).click();
    await button(page, "Pay $2.99").dblclick();
    await drawn(page, "paid");
    await expect(card(page)).toHaveAccessibleName("You got Frog Island");
    await checkPage(page);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
    // A reload shows what is true, and pays nothing.
    await page.reload();
    await drawn(page, "paid");
    await button(page, "Back to the store").click();
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    await expect(page).toHaveURL(store);
    await expect.poll(() => page.evaluate(() => document.activeElement !== document.body)).toBe(true);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a member buys a season pass and has it until its day", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store);
    const pass = page.locator('[data-store="page"]').getByRole("article", { name: "Season 2 pass", exact: true });
    await expect(pass).toContainText("Until December 31, 2099");
    await pass.getByRole("button", { name: "Buy Season 2 pass · $4.99", exact: true }).click();
    await drawn(page, "choosing");
    await checkPage(page);
    await button(page, "Google Pay").click();
    await drawn(page, "paid");
    await expect(card(page)).toHaveAccessibleName("You got Season 2 pass");
    await checkPage(page);
    expect((await mine(who)).map(([, priceCents]) => priceCents)).toEqual([499]);
    await button(page, "Back to the store").click();
    // Bought once, it is theirs, and nothing offers it again.
    await expect(pass).toContainText("You have this");
    await expect(pass).toContainText("Until December 31, 2099");
    await expect(pass.getByRole("button")).toHaveCount(0);
  } finally {
    await who.cleanup();
  }
});

test("a payment whose answer was lost is there after a reload, and is paid once", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store + "?buy=party-hats");
    await page.route(
      "**/api/extras/*/buy",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await button(page, "Apple Pay").click();
    await drawn(page, "unsure");
    await expect(button(page, "Pay $1.99")).toHaveCount(0);
    await page.reload();
    await drawn(page, "paid");
    expect(await mine(who)).toEqual([["party-hats", 199]]);
  } finally {
    await who.cleanup();
  }
});

test("a payment goes on when Back leaves its page, and the extra is there", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, "/g/test-store-frog");
    const all = page.getByRole("button", { name: "All 4 extras", exact: true });
    await all.click();
    await extra(page).getByRole("button").click();
    await expect(page).toHaveURL(store + "?buy=frog-island");
    let answer!: () => void;
    const held = new Promise<void>(resolve => {
      answer = resolve;
    });
    await page.route(
      "**/api/extras/*/buy",
      async route => {
        const response = await route.fetch();
        await held;
        await route.fulfill({ response });
      },
      { times: 1 },
    );
    await button(page, "Apple Pay").click();
    await drawn(page, "paying");
    await page.goBack();
    await expect(page).toHaveURL("/g/test-store-frog");
    await expect(card(page)).toHaveCount(0);
    answer();
    await expect.poll(() => mine(who)).toEqual([["frog-island", 299]]);
    await all.click();
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    await expect(card(page)).toHaveCount(0);
  } finally {
    await who.cleanup();
  }
});

test("a second tab pays while the first one's press is on its way, and it is paid once", async ({ page }) => {
  const who = await player(page),
    other = await page.context().newPage();
  try {
    for (const tab of [page, other]) {
      await openApp(tab, store + "?buy=frog-island");
      await drawn(tab, "choosing");
    }
    let go!: () => void;
    const held = new Promise<void>(resolve => {
      go = resolve;
    });
    await page.route(
      "**/api/extras/*/buy",
      async route => {
        await held;
        await route.continue();
      },
      { times: 1 },
    );
    await button(page, "Apple Pay").click();
    await drawn(page, "paying");
    await button(other, "Add a card").click();
    await works(other).click();
    await button(other, "Pay $2.99").click();
    await drawn(other, "paid");
    go();
    await drawn(page, "paid");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await other.close();
    await who.cleanup();
  }
});

test("a declined card takes nothing and can be tried again", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store + "?buy=frog-island");
    await button(page, "Add a card").click();
    await card(page).getByRole("radio", { name: "A card that's turned down" }).click();
    await button(page, "Pay $2.99").click();
    await drawn(page, "declined");
    expect(await mine(who)).toEqual([]);
    await button(page, "Use another card").click();
    await works(page).click();
    await button(page, "Pay $2.99").click();
    await drawn(page, "paid");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a card stays when the store behind it doesn't load, and pays once it does", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, store);
    await extra(page).getByRole("button").click();
    await drawn(page, "choosing");
    // Ruken says that the extra changed, so the card reads the store again. That read comes back as a store that didn't load.
    await page.route(
      "**/api/extras/*/buy",
      route => route.fulfill({ json: { state: "changed", version: 1, priceCents: 299 } }),
      { times: 1 },
    );
    await page.route(
      "**/g/test-store-frog/store/__data.json*",
      async route => {
        const [first, ...rest] = (await (await route.fetch()).text()).split("\n"),
          answer = JSON.parse(first!);
        for (const node of answer.nodes) {
          const values = node?.data,
            shown = values?.[values[0]?.store];
          if (!shown) continue;
          const put = (value: unknown) => values.push(value) - 1;
          Object.assign(shown, {
            state: put("failed"),
            step: put("none"),
            heading: put("The store didn't load"),
            line: put("Check your Wi-Fi or data, then try again."),
            extras: put([]),
          });
          delete shown.pass;
        }
        await route.fulfill({ contentType: "application/json", body: [JSON.stringify(answer), ...rest].join("\n") });
      },
      { times: 1 },
    );
    await button(page, "Apple Pay").click();
    await drawn(page, "unread");
    await expect(page.locator('[data-store="page"]')).toHaveAttribute("data-state", "failed");
    await expect(button(page, "Apple Pay")).toHaveCount(0);
    await checkPage(page);
    await button(page, "Try again").click();
    await drawn(page, "choosing");
    await button(page, "Apple Pay").click();
    await drawn(page, "paid");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a signed-out person signs in and comes back to the store", async ({ page }, info) => {
  const { db, phone, state, cleanup } = accountFixture(page, info, "704");
  const id = crypto.randomUUID(),
    password = "eight123";
  try {
    await db.user.create({
      data: {
        id,
        name: "Dana",
        email: id + "@test.ruken.invalid",
        phoneNumber: phone,
        phoneNumberVerified: true,
        adultOn: new Date("2000-01-01"),
        accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(password) } },
      },
    });
    await openApp(page, store);
    await extra(page).getByRole("button").click();
    await expect(card(page)).toContainText("Then Frog Island stays with your account.");
    await button(page, "Sign in").click();
    await state("signin", "blank");
    await page.getByLabel("Phone number", { exact: true }).fill(phone);
    await page.getByLabel("Password").and(page.locator("input")).fill(password);
    await button(page, words.gettingIn.signIn).click();
    // They aren't a member yet, so joining comes first. Then the same extra is open again, with nothing started.
    const join = page.locator("[data-join]");
    await waitForState(join, "pick");
    await join.getByRole("button", { name: "Join free", exact: true }).click();
    await expect(page).toHaveURL(store + "?buy=frog-island");
    await drawn(page, "choosing");
    expect(await db.extraCheckout.count({ where: { userId: id } })).toBe(0);
    await button(page, "Close").click();
    await expect(page).toHaveURL(store);
  } finally {
    // The database keeps for good that somebody joined, so they stay and only give the number back.
    await db.user.updateMany({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    await cleanup();
  }
});

test("an extra is bought with keys alone", async ({ page }) => {
  const who = await player(page);
  const press = async (to: ReturnType<typeof button>, key = "Enter") => {
    for (let i = 0; i < 30 && !(await to.evaluate(one => one === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(to).toBeFocused();
    await page.keyboard.press(key);
  };
  try {
    await openApp(page, store);
    await press(extra(page).getByRole("button"));
    await press(button(page, "Add a card"));
    await press(works(page), "Space");
    await press(button(page, "Pay $2.99"));
    await drawn(page, "paid");
    await press(button(page, "Back to the store"));
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("an extra is bought with a gamepad", async ({ page }) => {
  const who = await player(page);
  const press = async (to: ReturnType<typeof button>) => {
    await expect(to).toBeVisible();
    await walkTo(page, to);
    await pressPad(page, PAD.a);
  };
  try {
    await plugInPad(page);
    await openApp(page, store);
    await press(extra(page).getByRole("button"));
    await press(button(page, "Add a card"));
    await press(works(page));
    await press(button(page, "Pay $2.99"));
    await drawn(page, "paid");
    // B closes the card, and the store is there with the extra in it.
    await pressPad(page, PAD.b);
    await expect(extra(page)).toHaveAttribute("data-extra", "owned");
    await expect(page).toHaveURL(store);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});
