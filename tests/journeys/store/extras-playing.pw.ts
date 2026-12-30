import { expect, test, type Locator, type Page } from "@playwright/test";
import { words } from "../../../src/lib/words/en.ts";
import { checkPage } from "../inbox/check-page.ts";
import { holdPad, PAD, plugInPad, pressPad, walkTo } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { player, playing, screen } from "../../support/playing.ts";
import { stopClock, waitForState } from "../../support/wait.ts";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const card = (page: Page) => page.getByRole("dialog", { name: "Buy Frog Island" });
const extras = (page: Page) => page.locator("[data-extras]"),
  note = (page: Page) => page.locator("[data-play-note]");
const buyFrog = (page: Page) =>
  extras(page).getByRole("article", { name: "Frog Island", exact: true }).getByRole("button");
const STORE = "**/api/games/test-store-frog/extras";
const mine = async (who: Awaited<ReturnType<typeof player>>) =>
  (await who.bought()).map(({ extra: { code }, priceCents }) => [code, priceCents]);

interface Kit {
  buy(code: string): void;
  onowned(call: (codes: string[]) => void): void;
  onbuycard(call: (open: boolean) => void): void;
}

/** Plays the seeded game with a store. Its page then says what it owns, and all it is told besides that and its sound. */
async function play(page: Page) {
  await page.addInitScript(() => {
    // A test that plays twice adds this twice.
    if (parent === window || "heard" in window) return;
    Object.assign(window, { heard: true });
    addEventListener("message", ({ source, data }) => {
      if (source !== parent || data?.ruken !== 1 || ["ruken:mute", "ruken:owned"].includes(data.type)) return;
      const { dataset } = document.body;
      dataset.told = [dataset.told, data.type + (data.type === "ruken:buy-card" ? ":" + data.open : "")]
        .filter(Boolean)
        .join(" ");
    });
  });
  await openApp(page, "/play/test-store-frog");
  const game = (await playing(page)).contentFrame().locator("body");
  await game.evaluate(body =>
    (window as unknown as { ruken: Kit }).ruken.onowned(codes => {
      body.dataset.owned = codes.join(" ");
    }),
  );
  await expect(game).toHaveAttribute("data-owned", "");
  return {
    game,
    ask: (code: string) => game.evaluate((_, code) => (window as unknown as { ruken: Kit }).ruken.buy(code), code),
  };
}
async function openExtras(page: Page) {
  await button(page, words.playCard.menu).click();
  await button(page, "Extras").click();
  await expect(extras(page)).toHaveAttribute("data-extras", "ready");
}

test("an extra bought while playing unlocks in the game", async ({ page }) => {
  const who = await player(page);
  try {
    const { game } = await play(page);
    await openExtras(page);
    await checkPage(page);
    await expect(button(page, "The whole store")).toBeVisible();
    await buyFrog(page).click();
    await checkPage(page);
    await button(page, "Add a card").click();
    await card(page).getByRole("radio", { name: "A card that works" }).click();
    await button(page, "Pay $2.99").click();
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    await expect(note(page)).toContainText("You got Frog Island");
    // It went on where it was, with the keys in its hands, and never heard that someone looked at a card.
    await expect(game).toHaveAttribute("data-told", "ruken:pause ruken:resume");
    await expect(screen(page).locator("iframe")).toBeFocused();
    expect(await mine(who)).toEqual([["frog-island", 299]]);
    await openExtras(page);
    await expect(extras(page).locator('[data-extra="owned"]')).toContainText("Frog Island");
    // The next play is told as it opens.
    await openApp(page, "/play/test-store-frog");
    const next = (await playing(page)).contentFrame().locator("body");
    expect(
      await next.evaluate(() => new Promise(resolve => (window as unknown as { ruken: Kit }).ruken.onowned(resolve))),
    ).toEqual(["frog-island"]);
  } finally {
    await who.cleanup();
  }
});

test("a game opens the buy card and only the person can pay", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { game, ask } = await play(page);
    // Someone is pressing as fast as they can, right where a button that pays comes up.
    await page.evaluate(() => {
      const watch = new MutationObserver(() => {
        const pay = document.querySelector<HTMLElement>("dialog .ways button");
        if (!pay) return;
        watch.disconnect();
        pay.click();
        document.body.dataset.pressed = "yes";
      });
      watch.observe(document.body, { childList: true, subtree: true });
    });
    await ask("frog-island");
    await expect(card(page)).toContainText("Test Frog Hop opened this.");
    await expect(page.locator("body")).toHaveAttribute("data-pressed", "yes");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await expect(card(page).locator('.body [data-state="choosing"]')).toBeAttached();
    await expect(card(page).locator(".total")).toHaveText("Total$2.99");
    await expect(game).toHaveAttribute("data-told", "ruken:pause ruken:buy-card:true");
    await checkPage(page);

    // Asking again changes nothing, and closing goes straight back to the game.
    await ask("party-hats");
    const read = page.waitForResponse(STORE);
    await button(page, "Close").click();
    await waitForState(screen(page), "playing");
    await expect(game).toHaveAttribute(
      "data-told",
      "ruken:pause ruken:buy-card:true ruken:buy-card:false ruken:resume",
    );
    expect(await mine(who)).toEqual([]);

    // For ten seconds after that a game may ask as often as it likes.
    await read;
    let looked = 0;
    await page.route(STORE, route => {
      looked++;
      return route.continue();
    });
    for (let i = 0; i < 5; i++) await ask("frog-island");
    await button(page, words.playCard.menu).click();
    await waitForState(page.locator("[data-play-card]"), "open");
    expect(looked).toBe(0);
    await button(page, "Keep playing").click();
    await page.clock.fastForward(10_000);
    await ask("frog-island");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await button(page, "Add a card").click();
    await card(page).getByRole("radio", { name: "A card that works" }).click();
    await button(page, "Pay $2.99").click();
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a game whose cards were closed twice opens no more, and Extras still sells", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { game, ask } = await play(page);
    const hats = page.getByRole("dialog", { name: "Buy Party hats" });
    const close = async () => {
      await expect(screen(page)).toHaveAttribute("data-buying", "open");
      const read = page.waitForResponse(STORE);
      await button(page, "Close").click();
      await waitForState(screen(page), "playing");
      await (await read).finished();
      await page.clock.fastForward(10_000);
    };
    await ask("party-hats");
    await expect(hats).toBeVisible();
    await close();
    // One that was bought isn't a no.
    await ask("frog-island");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await button(page, "Apple Pay").click();
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    await page.clock.fastForward(10_000);
    await ask("party-hats");
    await expect(hats).toBeVisible();
    await close();

    let looked = 0;
    await page.route(STORE, route => {
      looked++;
      return route.continue();
    });
    for (let i = 0; i < 3; i++) {
      await ask("party-hats");
      await page.clock.fastForward(60_000);
    }
    await button(page, words.playCard.menu).click();
    await waitForState(page.locator("[data-play-card]"), "open");
    await expect(page.getByRole("dialog")).toHaveCount(1);
    expect(looked).toBe(0);
    await button(page, "Extras").click();
    await extras(page).getByRole("article", { name: "Party hats", exact: true }).getByRole("button").click();
    await expect(hats).toBeVisible();
    await expect(hats).not.toContainText("opened this.");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a paused game that fills the screen is taken out of it, and a press on the card starts nothing", async ({
  page,
  browserName,
}) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { game, ask } = await play(page);
    // As in Safari on an iPhone, no page can take the whole screen in a WebKit that stands in for a phone.
    test.skip(
      browserName === "webkit" && !(await game.evaluate(body => "requestFullscreen" in body)),
      "This WebKit has no full screen",
    );
    const fill = () =>
      game.evaluate(body => {
        void body.requestFullscreen().catch((error: unknown) => {
          body.dataset.refused = String(error);
        });
      });
    await page.evaluate(() =>
      document.addEventListener("fullscreenchange", () => {
        const { dataset } = document.body;
        dataset.screens = [dataset.screens, document.fullscreenElement?.localName ?? "none"].filter(Boolean).join(" ");
      }),
    );
    // While it is played, the whole screen is its own to take.
    await fill();
    await expect(page.locator("body")).toHaveAttribute("data-screens", "iframe");
    await page.evaluate(() => document.exitFullscreen());
    await expect(page.locator("body")).toHaveAttribute("data-screens", "iframe none");

    await ask("frog-island");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    // The second in which a press does nothing lasts until this test lets it pass.
    await stopClock(page);
    await fill();
    await expect(page.locator("body")).toHaveAttribute("data-screens", "iframe none iframe none");
    await expect(screen(page)).toHaveAttribute("data-buying", "resting");
    await button(page, "Apple Pay").click();
    await expect(card(page).locator('.body [data-state="choosing"]')).toBeAttached();
    await page.clock.runFor(1000);
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await expect(game).not.toHaveAttribute("data-refused");
    expect(await mine(who)).toEqual([]);
  } finally {
    await who.cleanup();
  }
});

test("a card that a game opened can't be pressed while someone still steers", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    await plugInPad(page);
    const { ask } = await play(page);
    const apple = button(page, "Apple Pay");
    const nothingStarted = async (buying: "resting" | "open") => {
      await expect(screen(page)).toHaveAttribute("data-buying", buying);
      await expect(card(page).locator('.body [data-state="choosing"]')).toBeAttached();
    };
    // A direction that was held before the card came up, for longer than a second, and then A.
    await holdPad(page, PAD.down, true);
    // Time stands still but for what this test lets pass. A slow computer would else leave a quiet second before a press.
    await stopClock(page);
    await ask("frog-island");
    await expect(card(page)).toBeVisible();
    await page.clock.runFor(2000);
    await nothingStarted("resting");
    for (const down of [true, false]) {
      await holdPad(page, PAD.a, down);
      await page.clock.runFor(100);
    }
    await nothingStarted("resting");

    // The same with a key, and Enter.
    await page.keyboard.down("ArrowDown");
    await holdPad(page, PAD.down, false);
    for (let i = 0; i < 5; i++) {
      await page.clock.runFor(400);
      await page.keyboard.down("ArrowDown");
    }
    await nothingStarted("resting");
    await apple.focus();
    await page.keyboard.press("Enter");
    await page.keyboard.up("ArrowDown");
    await nothingStarted("resting");

    // The same with a swipe, and a tap.
    const box = (await card(page).boundingBox())!,
      x = box.x + box.width / 2,
      y = box.y + 30;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (let i = 1; i <= 5; i++) {
      await page.clock.runFor(400);
      await page.mouse.move(x, y + i * 4);
    }
    await page.mouse.up();
    await apple.click();
    await nothingStarted("resting");

    // A finger that went down too early and stays there presses nothing when it is lifted.
    const at = (await apple.boundingBox())!;
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.clock.runFor(1500);
    await nothingStarted("open");
    await page.mouse.up();
    await nothingStarted("open");
    expect(await mine(who)).toEqual([]);

    await page.clock.resume();
    await apple.click();
    await playing(page);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a paused game that takes the focus gives it back to the card on top", async ({ page }) => {
  const who = await player(page);
  try {
    const { game, ask } = await play(page);
    const take = async () => {
      await game.evaluate(body => {
        const box = document.createElement("input");
        body.append(box);
        window.focus();
        box.focus();
      });
      // The page hears of it a moment later, in a frame of another address, and takes it back.
      await expect.poll(() => game.evaluate(() => document.hasFocus())).toBe(false);
    };
    await button(page, words.playCard.menu).click();
    await waitForState(page.locator("[data-play-card]"), "open");
    await take();
    await page.keyboard.press("Escape");
    await waitForState(screen(page), "playing");
    await ask("frog-island");
    await expect(card(page)).toBeVisible();
    await take();
    expect(await card(page).evaluate(one => one.contains(document.activeElement))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(card(page)).toHaveCount(0);
    await waitForState(screen(page), "playing");
  } finally {
    await who.cleanup();
  }
});

test("someone can tab to Close while a paused game keeps taking the focus", async ({ page }) => {
  const who = await player(page);
  try {
    const { game, ask } = await play(page);
    await ask("frog-island");
    await expect(card(page)).toBeVisible();
    await game.evaluate(body => {
      const box = document.createElement("input");
      body.append(box);
      body.dataset.taken = "0";
      addEventListener("focus", () => {
        body.dataset.taken = String(Number(body.dataset.taken) + 1);
      });
      setInterval(() => {
        box.blur();
        window.focus();
        box.focus();
      }, 100);
    });
    const close = button(page, "Close"),
      taken = () => game.evaluate(body => Number(body.dataset.taken));
    /** Whether Close has the focus, once the game has taken it since and the card has it back. */
    const onClose = async () => {
      const before = await taken();
      await expect.poll(taken).toBeGreaterThan(before + 1);
      let has: boolean | null = null;
      await expect
        .poll(
          async () =>
            (has = await close.evaluate(one =>
              document.activeElement?.matches("iframe") ? null : one === document.activeElement,
            )),
        )
        .not.toBeNull();
      return has;
    };
    let there = await onClose();
    for (let i = 0; i < 20 && !there; i++) {
      await page.keyboard.press(tabKey(page));
      there = await onClose();
    }
    expect(there).toBe(true);
    // The keys were steering. After a second without any, Enter presses, unless the game had the focus just then.
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await expect
      .poll(async () => {
        await page.keyboard.press("Enter");
        return await card(page).count();
      })
      .toBe(0);
    await waitForState(screen(page), "playing");
    expect(await mine(who)).toEqual([]);
  } finally {
    await who.cleanup();
  }
});

test("a mouse that only moves keeps a card that a game opened from being pressed for three seconds at most", async ({
  page,
}) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { ask } = await play(page);
    // Time stands still but for what this test lets pass.
    await stopClock(page);
    await ask("frog-island");
    await expect(card(page)).toBeVisible();
    let x = 20;
    const move = async () => {
      await page.clock.runFor(400);
      await page.mouse.move((x += 5), 20);
    };
    // After 2.8 seconds, and 0.8 after the last move that counts.
    for (let i = 0; i < 9; i++) {
      await move();
      await expect(screen(page)).toHaveAttribute("data-buying", "resting");
    }
    for (let i = 0; i < 2; i++) await move();
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    expect(await mine(who)).toEqual([]);
  } finally {
    await who.cleanup();
  }
});

/** A screen reader's press. It comes with no finger before it, and can look like a finger's. */
const say = (to: Locator) =>
  to.evaluate(one => one.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1 })));
/** The game opens the card, and a finger comes down on `to` in the second in which a press does nothing. It is still down after it. */
async function tooEarly(page: Page, ask: (code: string) => Promise<void>, to: Locator) {
  // That second lasts until the test lets it pass.
  await stopClock(page);
  await ask("frog-island");
  await expect(screen(page)).toHaveAttribute("data-buying", "resting");
  // Hovering waits until the card has risen. A finger that comes down where the button was a moment ago lands on another.
  await to.hover();
  await page.mouse.down();
  await page.clock.runFor(1500);
  await expect(screen(page)).toHaveAttribute("data-buying", "open");
}

test("a screen reader's press is heard after a finger that went down too early", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { ask } = await play(page);
    const apple = button(page, "Apple Pay");
    // The card goes while the finger is still down.
    await tooEarly(page, ask, apple);
    await page.clock.resume();
    const read = page.waitForResponse(STORE);
    await page.keyboard.press("Escape");
    await waitForState(screen(page), "playing");
    await (await read).finished();
    await page.mouse.up();
    await say(button(page, words.playCard.menu));
    await waitForState(page.locator("[data-play-card]"), "open");
    await button(page, "Keep playing").click();
    await waitForState(screen(page), "playing");
    await page.clock.fastForward(10_000);

    // The finger is lifted, and presses nothing.
    await tooEarly(page, ask, apple);
    await page.clock.resume();
    await page.mouse.up();
    await expect(card(page).locator('.body [data-state="choosing"]')).toBeAttached();
    expect(await mine(who)).toEqual([]);
    await say(apple);
    await playing(page);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a finger that went down too early presses nothing, though a second one came and went", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { ask } = await play(page);
    const apple = button(page, "Apple Pay");
    await tooEarly(page, ask, apple);
    await page.evaluate(() => {
      for (const type of ["pointerdown", "pointerup"])
        window.dispatchEvent(new PointerEvent(type, { pointerId: 99, pointerType: "touch" }));
    });
    await page.clock.runFor(600);
    await page.mouse.up();
    await page.clock.resume();
    await expect(card(page).locator('.body [data-state="choosing"]')).toBeAttached();
    expect(await mine(who)).toEqual([]);
    await say(apple);
    await playing(page);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a screen reader's press is heard after a finger on a button that is switched off", async ({ page }) => {
  const who = await player(page);
  try {
    await page.clock.install();
    const { ask } = await play(page);
    // Nobody picked how to pay yet, so this button makes no click when the finger is lifted.
    const pay = button(page, "Pay $2.99");
    await tooEarly(page, ask, pay);
    await expect(pay).toBeDisabled();
    await page.mouse.up();
    await page.clock.runFor(600);
    await page.clock.resume();
    expect(await mine(who)).toEqual([]);
    await say(button(page, "Apple Pay"));
    await playing(page);
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("a game isn't told that someone owns nothing when nobody could read it", async ({ page }) => {
  const who = await player(page);
  try {
    await openApp(page, "/g/test-store-frog");
    const { extras: sold } = await (await page.request.get("/api/games/test-store-frog/extras")).json();
    const { id } = sold.find(({ code }: { code: string }) => code === "frog-island");
    const bought = await page.request.post(`/api/extras/${id}/buy`, {
      headers: { origin: new URL(page.url()).origin },
      data: { method: "card", token: "fake-card", version: 1 },
    });
    expect(await bought.json()).toEqual({ state: "yours" });
    // The page as it comes when neither reading ended in time (-1 is Kit's undefined).
    await page.route("**/play/test-store-frog/__data.json*", async route => {
      const answer = await (await route.fetch()).json();
      for (const node of answer.nodes) {
        if (!node?.data?.[0] || !("owned" in node.data[0])) continue;
        node.data[0].owned = -1;
        node.data[node.data[0].extras].unread = node.data.push(true) - 1;
      }
      await route.fulfill({ json: answer });
    });
    let looked = 0;
    await page.route(STORE, route => (++looked === 1 ? route.fulfill({ status: 500 }) : route.continue()));
    await page.locator(".actions .play").click();
    const game = (await playing(page)).contentFrame().locator("body");
    await game.evaluate(body =>
      (window as unknown as { ruken: Kit }).ruken.onowned(codes => {
        body.dataset.owned = codes.join(" ");
      }),
    );
    // It is read again at once. That fails too, so the game still knows nothing.
    await expect.poll(() => looked).toBe(1);
    await button(page, words.playCard.menu).click();
    await waitForState(page.locator("[data-play-card]"), "open");
    await expect(button(page, "Extras")).toHaveCount(0);
    await expect(game).not.toHaveAttribute("data-owned");
    await page.evaluate(() => dispatchEvent(new Event("online")));
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    await expect(button(page, "Extras")).toBeVisible();
    // It was theirs before, so nothing says that it is new.
    await button(page, "Keep playing").click();
    await waitForState(screen(page), "playing");
    await expect(page.getByText("You got Frog Island")).toHaveCount(0);
  } finally {
    await who.cleanup();
  }
});

test("someone who has to join first is told that the game closes, and can stay", async ({ page }) => {
  const who = await player(page);
  try {
    await page.route(STORE, async route =>
      route.fulfill({ json: { ...(await (await route.fetch()).json()), step: "join" } }),
    );
    await play(page);
    await openExtras(page);
    const first = page.getByRole("dialog", { name: "Frog Island", exact: true });
    await buyFrog(page).click();
    await expect(first).toContainText("Joining closes Test Frog Hop.");
    await checkPage(page);
    await button(page, "Stay in the game").click();
    await expect(first).toHaveCount(0);
    await expect(extras(page)).toHaveAttribute("data-extras", "ready");
    await expect(page).toHaveURL("/play/test-store-frog");
    // This person is a member, so joining sends them straight on to the extra.
    await buyFrog(page).click();
    await button(page, "Join Ruken").click();
    await expect(page).toHaveURL("/g/test-store-frog/store?buy=frog-island");
    expect(await mine(who)).toEqual([]);
  } finally {
    await who.cleanup();
  }
});

test("a game that asks for what this person can't buy opens nothing and hears nothing", async ({ page }) => {
  const who = await player(page);
  try {
    type Change = (store: { step: string }) => object | null;
    const as: Change = store => store;
    let change = as;
    await page.route(STORE, async route => {
      const store = change(await (await route.fetch()).json());
      return store ? route.fulfill({ json: store }) : route.fulfill({ status: 404 });
    });
    for (const [code, answer] of [
      // Out of the store, over, or never in it.
      ["rain-levels", as],
      ["season-1-pass", as],
      ["never-made", as],
      // Buying is off for a bit, their own game, a playtester who isn't a member, and buying that isn't open.
      ...["none", "join", "sign-in"].map((step): [string, Change] => ["frog-island", store => ({ ...store, step })]),
      ["frog-island", () => null],
    ] as [string, Change][]) {
      change = answer;
      const { game, ask } = await play(page);
      const read = page.waitForResponse(STORE);
      await ask(code);
      await (await read).finished();
      // The menu opens as ever, so no card stood in its way.
      await button(page, words.playCard.menu).click();
      await waitForState(page.locator("[data-play-card]"), "open");
      await expect(page.getByRole("dialog"), code).toHaveCount(1);
      await expect(game, code).toHaveAttribute("data-told", "ruken:pause");
    }
  } finally {
    await who.cleanup();
  }
});

test("buying turned off under an open card says so, and the card still closes", async ({ page }) => {
  const who = await player(page),
    said = "Buying is off for a bit.";
  try {
    let off = false;
    await page.route(STORE, async route => {
      const store = await (await route.fetch()).json();
      return route.fulfill({ json: off ? { ...store, state: "paused", step: "none", heading: said } : store });
    });
    const { ask } = await play(page);
    // The page reads the store again when the connection is back.
    const turnOff = async () => {
      off = true;
      const read = page.waitForResponse(STORE);
      await page.evaluate(() => dispatchEvent(new Event("online")));
      await (await read).finished();
    };
    await ask("frog-island");
    await expect(screen(page)).toHaveAttribute("data-buying", "open");
    await turnOff();
    const told = page.getByRole("dialog", { name: "Frog Island", exact: true });
    await expect(told.getByRole("alert")).toHaveText(said);
    await checkPage(page);
    await button(page, "Keep playing").click();
    await waitForState(screen(page), "playing");
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // Nobody knows about this payment, so its card stays and says so.
    off = false;
    await openExtras(page);
    await page.route("**/api/extras/*/buy", route => route.abort(), { times: 1 });
    await buyFrog(page).click();
    await button(page, "Apple Pay").click();
    const unsure = card(page).locator('.body [data-state="unsure"]');
    await expect(unsure).toBeAttached();
    await turnOff();
    await expect(extras(page)).toContainText(said);
    await expect(unsure).toBeAttached();
    await card(page).locator(".actions").getByRole("button", { name: "Close", exact: true }).click();
    await expect(card(page)).toHaveCount(0);
    await button(page, "Keep playing").click();
    await waitForState(screen(page), "playing");
    expect(await mine(who)).toEqual([]);
  } finally {
    // The page reads the store once more by itself, and that answer must not come after the test's end.
    await page.unrouteAll({ behavior: "wait" });
    await who.cleanup();
  }
});

test("a payment whose answer was lost while playing is told in the game", async ({ page }) => {
  const who = await player(page);
  try {
    const { game } = await play(page);
    await openExtras(page);
    await page.route(
      "**/api/extras/*/buy",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await buyFrog(page).click();
    await button(page, "Apple Pay").click();
    await expect(card(page).locator('.body [data-state="unsure"]')).toBeAttached();
    await card(page).locator(".actions").getByRole("button", { name: "Close", exact: true }).click();
    await expect(extras(page).locator('[data-extra="owned"]')).toContainText("Frog Island");
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    await button(page, "Keep playing").click();
    await expect(note(page)).toContainText("You got Frog Island");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});

test("an extra is bought while playing with keys alone, and Extras rests with no connection", async ({
  page,
  context,
}) => {
  const who = await player(page);
  const press = async (name: string, role: "button" | "radio" = "button", key = "Enter") => {
    const to = page.getByRole("dialog").last().getByRole(role, { name, exact: true });
    await expect(to).toBeVisible();
    for (let i = 0; i < 30 && !(await to.evaluate(one => one === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(to).toBeFocused();
    await page.keyboard.press(key);
  };
  try {
    const { game } = await play(page);
    await context.setOffline(true);
    await button(page, words.playCard.menu).focus();
    await page.keyboard.press("Enter");
    await expect(button(page, "Extras")).toBeDisabled();
    await context.setOffline(false);
    await expect(button(page, "Extras")).toBeEnabled();
    await press("Extras");
    await press("Buy · $2.99");
    await press("Add a card");
    await press("A card that works", "radio", "Space");
    await press("Pay $2.99");
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
  } finally {
    await context.setOffline(false);
    await who.cleanup();
  }
});

test("an extra is bought while playing with a gamepad", async ({ page }) => {
  const who = await player(page);
  const press = async (to: ReturnType<typeof button>) => {
    await expect(to).toBeVisible();
    await walkTo(page, to);
    await pressPad(page, PAD.a);
  };
  try {
    await plugInPad(page);
    const { game } = await play(page);
    await pressPad(page, PAD.menu);
    await press(button(page, "Extras"));
    await press(buyFrog(page));
    // B leaves the card for Extras, and Menu does nothing under it.
    await expect(card(page)).toBeVisible();
    await pressPad(page, PAD.menu);
    await expect(card(page)).toBeVisible();
    await pressPad(page, PAD.b);
    await expect(card(page)).toHaveCount(0);
    await press(buyFrog(page));
    await press(button(page, "Add a card"));
    await press(card(page).getByRole("radio", { name: "A card that works" }));
    await press(button(page, "Pay $2.99"));
    await playing(page);
    await expect(game).toHaveAttribute("data-owned", "frog-island");
    expect(await mine(who)).toEqual([["frog-island", 299]]);
  } finally {
    await who.cleanup();
  }
});
