import { expect, test, type Locator } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { openApp, pageRoot, tabKey } from "../../support/phone.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question, seen } from "./help.ts";

test("a maker adds a season pass and sends it for a check", async ({ page }, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["907"]);
  const button = (name: string) => page.getByRole("button", { name, exact: true }),
    room = page.locator("[data-store-room]"),
    one = page.locator("[data-extra-screen]");
  const next = async (step: string) => {
    await button("Next").click();
    await expect(page.locator(`[data-extra-question="${step}"]`)).toBeVisible();
    await waitForState(pageRoot(page), "ready");
    await checkPage(page);
  };
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    await openApp(page, "/make/" + slug);
    await page.getByRole("link", { name: /0 in the store/ }).click();
    await waitForState(room, "empty");
    await checkPage(page);
    await button("Add an extra").click();
    await waitForState(page.locator('[data-extra-question="kind"]'), "blank");
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("radio", { name: /A season pass/ }).click();
    const day = page.locator("[data-days] .rk-chip").first(),
      until = await day.innerText();
    await day.click();
    await expect(page.locator("[data-days]")).toContainText(`Everything you add until ${until} is in the pass.`);
    await checkPage(page);
    await next("name");
    await page.getByRole("textbox").fill("Moon Season");
    await next("says");
    await page.getByRole("textbox").fill("Every level added this season.");
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 640;
      canvas.getContext("2d")!.fillRect(0, 0, 640, 640);
      return canvas.toDataURL().split(",")[1]!;
    });
    await page
      .locator("input[type=file]")
      .setInputFiles({ name: "moon.png", mimeType: "image/png", buffer: Buffer.from(png, "base64") });
    await expect(page.locator("[data-picture=added]")).toBeVisible();
    await expect(page.getByRole("textbox")).toHaveValue("Every level added this season.");
    await next("price");
    await page.getByRole("button", { name: /^\$4\.99/ }).click();
    // What they said is kept, and the room says where to go on.
    await button("Finish later").click();
    await waitForState(room, "ready");
    await waitForState(pageRoot(page), "ready");
    await expect(room.locator("[data-listing=draft]")).toContainText("go on from question 5");
    await room.getByRole("link", { name: /Moon Season/ }).click();
    await waitForState(one, "ready");
    await expect(one.getByRole("heading", { name: "Check it, then send" })).toBeVisible();
    for (const said of ["moon-season", until, "Every level added this season.", "$4.99 · You get about $3.18"])
      await expect(one).toContainText(said);
    await checkPage(page);
    await button("Send for a check").click();
    await expect(one.getByRole("heading", { name: "Moon Season is waiting for a check" })).toBeVisible();
    await checkPage(page);
    expect(await db.extraDraft.findFirstOrThrow({ where: { gameId } })).toMatchObject({
      state: "waiting",
      version: 1,
      code: "moon-season",
      kind: "pass",
      priceCents: 499,
    });
    await button("Back to Store").click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "waiting");
  } finally {
    await db.extraDraft.deleteMany({ where: { gameId } });
    await finish();
  }
});

test("an extra is made and sent with keys alone", async ({ page }, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["919"]);
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  /** Tab to it, as somebody without a pointer does, then the key. */
  const press = async (to: Locator, key = "Enter") => {
    for (let i = 0; i < 40 && !(await to.evaluate(one => one === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(to).toBeFocused();
    if (key) await page.keyboard.press(key);
  };
  const answer = async (step: string, work: () => Promise<void>) => {
    await expect(page.locator(`[data-extra-question="${step}"]`)).toBeVisible();
    await waitForState(pageRoot(page), "ready");
    await work();
    await press(button("Next"));
  };
  const type = async (words: string) => {
    await press(page.getByRole("textbox"), "");
    await page.keyboard.type(words);
  };
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    await openApp(page, `/make/${slug}/store`);
    await waitForState(page.locator("[data-store-room]"), "empty");
    await press(button("Add an extra"));
    await answer("kind", () => press(page.getByRole("radio", { name: /Something to keep/ }), "Space"));
    await answer("name", () => type("Frog Island"));
    await answer("says", () => type("Twelve new levels."));
    await answer("price", () => press(page.getByRole("button", { name: /^\$2\.99/ })));
    const one = page.locator("[data-extra-screen]");
    await waitForState(one, "ready");
    await waitForState(pageRoot(page), "ready");
    await press(button("Send for a check"));
    await expect(one.getByRole("heading", { name: "Frog Island is waiting for a check" })).toBeFocused();
    expect(await db.extraDraft.findFirstOrThrow({ where: { gameId } })).toMatchObject({
      state: "waiting",
      version: 1,
      code: "frog-island",
      kind: "keep",
      says: "Twelve new levels.",
      priceCents: 299,
    });
  } finally {
    await db.extraDraft.deleteMany({ where: { gameId } });
    await finish();
  }
});

test("a sent-back extra tells its maker why", async ({ page, browser }, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["916"]);
  const desk = await browser.newPage({ baseURL: info.project.use.baseURL! }),
    checker = await player(desk, info, "917");
  const button = (name: string) => page.getByRole("button", { name, exact: true }),
    room = page.locator("[data-store-room]"),
    one = page.locator("[data-extra-screen]");
  const why = "What players get isn't what you wrote. Change the words or your game. I counted eight levels.";
  try {
    await passStaffDoor(db, desk.context(), checker.id, { id: checker.sessionId });
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    const { id } = await db.extraDraft.create({
      data: {
        gameId,
        code: "moon-island",
        kind: "keep",
        name: "Moon Island",
        says: "Ten levels on the far side.",
        priceCents: 299,
        state: "waiting",
        version: 1,
        sentAt: new Date(Date.now() - 60_000),
      },
    });

    // A checker sends it back.
    await openApp(desk, "/staff/store/" + id);
    const staff = desk.locator(".staff"),
      card = desk.getByRole("dialog");
    await waitForState(staff, "ready");
    await desk.getByRole("button", { name: "Send it back", exact: true }).click();
    await card.getByRole("switch", { name: "It isn't what the words say." }).click();
    await card.getByRole("textbox", { name: "Tell the maker more" }).fill("I counted eight levels.");
    await card.getByRole("button", { name: "Send it back", exact: true }).click();
    await waitForState(staff, "decided");
    await expect(staff.getByRole("status")).toHaveText("Sent back. We told the maker.");

    // Its maker hears why in the Studio inbox, beside the question a player asked, and the row opens the extra.
    await openApp(page, "/studio");
    await seen(page, () => page.getByRole("link", { name: "2 new in your Studio inbox" }).click());
    const news = page.locator("[data-news]").getByRole("link", { name: /We sent Moon Island back/ });
    await expect(news).toContainText(why);
    await checkPage(page);
    await news.click();
    await expect(page).toHaveURL(`/make/${slug}/store/${id}?inbox`);
    await waitForState(one, "ready");
    await expect(one).toHaveAttribute("data-listing", "sent-back");
    await expect(one.getByRole("heading", { name: "Why we sent it back" })).toBeVisible();
    await expect(one.locator("[data-why]")).toContainText(why);
    await checkPage(page);

    // The reason stands while they change it, and goes once they send it again.
    await one.getByRole("link", { name: "Change What players get" }).click();
    await waitForState(page.locator('[data-extra-question="says"]'), "ready");
    await waitForState(pageRoot(page), "ready");
    await page.getByRole("textbox").fill("Eight levels on the far side.");
    await button("Save").click();
    await expect(one.locator("[data-part=says]")).toContainText("Eight levels on the far side.");
    await waitForState(pageRoot(page), "ready");
    await expect(one.locator("[data-why]")).toContainText(why);
    await button("Send for a check").click();
    await expect(one.getByRole("heading", { name: "Moon Island is waiting for a check" })).toBeVisible();
    await expect(one.locator("[data-why]")).toHaveCount(0);
    expect(await db.extraDraft.findUniqueOrThrow({ where: { id } })).toMatchObject({
      state: "waiting",
      version: 2,
      says: "Eight levels on the far side.",
    });
    await button("Back to Store").click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "waiting");
    await expect(room.locator("[data-why]")).toHaveCount(0);
  } finally {
    await db.extraDraft.deleteMany({ where: { gameId } });
    await takeOffStaff(db, checker.id);
    await desk.close();
    await checker.finish();
    await finish();
  }
});

test("a maker takes an extra out and puts it back", async ({ page }, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["904"]);
  const button = (name: string) => page.getByRole("button", { name, exact: true }),
    one = page.locator("[data-extra-screen]"),
    at = new Date(Date.now() - 60_000);
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } });
    await db.gameExtra.create({
      data: {
        gameId,
        code: "moon-island",
        kind: "keep",
        name: "Moon Island",
        says: "Ten levels on the far side.",
        priceCents: 299,
        version: 1,
        position: 0,
        acceptedAt: at,
      },
    });
    await openApp(page, `/make/${slug}/store`);
    const room = page.locator("[data-store-room]");
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "live");
    await checkPage(page);
    await room.getByRole("link", { name: /Moon Island/ }).click();
    await waitForState(one, "ready");
    await expect(one).toContainText("$2.99 · You get about $1.82");
    await checkPage(page);

    const takeOut = async () => {
      await button("Take it out of the store").click();
      await expect(page.getByRole("dialog")).toContainText("Nobody new can buy it. You can put it back any time.");
      await button("Take it out").click();
      await expect(one).toHaveAttribute("data-listing", "out");
      expect((await db.gameExtra.findFirstOrThrow({ where: { gameId } })).offAt).not.toBeNull();
    };
    await takeOut();
    await expect(page.getByRole("status").filter({ hasText: "Moon Island is out of the store." })).toBeVisible();
    await button("Undo").click();
    await expect(one).toHaveAttribute("data-listing", "live");
    await takeOut();
    await button("Put it back in the store").click();
    await expect(one).toHaveAttribute("data-listing", "live");
    // Back goes to the room, which says the same.
    await page.locator("[data-room-top]").getByRole("link", { name: "Store", exact: true }).click();
    await waitForState(room, "ready");
    await expect(room.locator("[data-listing]")).toHaveAttribute("data-listing", "live");
    expect((await db.gameExtra.findFirstOrThrow({ where: { gameId } })).offAt).toBeNull();
  } finally {
    await db.extraDraft.deleteMany({ where: { gameId } });
    await db.gameExtra.deleteMany({ where: { gameId } });
    await finish();
  }
});

test("a maker reads why no player sees their store, and only reads it while their game is off Ruken", async ({
  page,
}, info) => {
  const {
    db,
    base: { gameId },
    finish,
  } = await question(page, info, undefined, ["908"]);
  const room = page.locator("[data-store-room]"),
    one = page.locator("[data-extra-screen]"),
    at = new Date(Date.now() - 60_000),
    where = { id: gameId };
  const row = {
    gameId,
    kind: "keep" as const,
    name: "Moon Island",
    says: "Ten levels on the far side.",
    priceCents: 299,
  };
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where });
    const { id } = await db.gameExtra.create({
      data: { ...row, code: "moon-island", version: 1, position: 0, acceptedAt: at },
    });
    const draft = await db.extraDraft.create({ data: { ...row, name: "Moon Hats", code: "moon-hats" } });
    /** From the game's home to the room and one extra, each with the same line. */
    const reads = async (line: string) => {
      await openApp(page, "/make/" + slug);
      await waitForState(pageRoot(page), "ready");
      const tile = page.getByRole("link", { name: /^Store/ });
      await expect(tile).toContainText(line);
      await checkPage(page);
      await tile.click();
      await waitForState(room, "ready");
      await expect(room.locator("[data-closed]")).toHaveText(line);
      await room.getByRole("link", { name: /Moon Island/ }).click();
      await waitForState(one, "ready");
      await expect(one.locator("[data-closed]")).toHaveText(line);
      await checkPage(page);
    };
    await db.gameStoreOff.create({ data: { gameId, why: "test", byId: "seed-staff-lead", at } });
    await reads("Your store is off while we look at reports.");
    await expect(one.getByRole("button", { name: "Take it out of the store" })).toBeVisible();

    await db.game.update({ where, data: { state: "taken_off" } });
    await reads("Your game is off Ruken, so its store is too. Put the game back first.");
    await expect(one.locator(".button")).toHaveCount(0);
    // An address someone kept leads back to what can be read, and one that isn't finished opens to be read, too.
    for (const [path, screen] of [
      ["new", room],
      [id + "/price", one],
      [draft.id, one],
    ] as const) {
      await openApp(page, `/make/${slug}/store/${path}`);
      await waitForState(screen, "ready");
      await expect(screen.locator("[data-closed]")).toBeVisible();
      await expect(screen.locator(".button")).toHaveCount(0);
    }
    const answer = await page.evaluate(async path => {
      const reply = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: "send",
          shown: {
            code: "moon-hats",
            kind: "keep",
            name: "Moon Hats",
            says: "Ten levels on the far side.",
            priceCents: 299,
            youGetCents: 182,
            picture: null,
            lastDay: null,
          },
        }),
      });
      return { status: reply.status, ...(await reply.json()) };
    }, `/api/make/${slug}/extras/${draft.id}/state`);
    expect(answer).toMatchObject({
      status: 409,
      problem: "Your game is off Ruken, so its store is too. Put the game back first.",
    });
  } finally {
    await db.gameStoreOff.deleteMany({ where: { gameId } });
    await db.extraDraft.deleteMany({ where: { gameId } });
    await db.gameExtra.deleteMany({ where: { gameId } });
    await finish();
  }
});
