// Held: what a check stopped, decided by a person (staff spec, sections 5 and 7.8). The preview's checker holds the seeded
// pictures of tests/support/pictures by their exact bytes, so owners send them as they are.
import { expect, type Locator, type Page } from "@playwright/test";
import { test } from "../people/member-test.ts";
import { PAD, padTo, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkAxe, checkPage } from "../inbox/check-page.ts";
import { maker, staff } from "./held-people.ts";

/** At the top of the page, where the row of buttons isn't over what has scrolled under it. */
async function check(page: Page) {
  await page.evaluate(() => scrollTo(0, 0));
  // A card that is still coming in is half see-through.
  await pageHasSettled(page);
  await checkPage(page);
}
/** What to do about something that could harm a child is in view wherever the reasons are scrolled to. */
async function seesStop(why: Locator, says: string) {
  const stop = why.getByText(says, { exact: true });
  for (const reason of [why.getByRole("radio").last(), why.getByRole("radio").first()]) {
    await reason.scrollIntoViewIfNeeded();
    await expect(stop).toBeInViewport({ ratio: 1 });
  }
}
const isFocused = (target: Locator) => target.evaluate(el => el === document.activeElement);

test("a new picture is checked before anyone else sees it", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "868"),
    { id, room, open, card, said, line, finish } = await staff(page, info, "869");
  const visitor = await browser.newContext({
    ...info.project.use,
    extraHTTPHeaders: { "cf-connecting-ip": "192.0.2.61" },
  });
  try {
    const held = await fern.photo("unsure"),
      picture = "/media/" + held.key,
      theirs = await visitor.newPage();
    const hidden = await theirs.request.get(picture);
    expect([hidden.status(), hidden.headers()["cache-control"]]).toEqual([404, "no-store"]);
    await open();
    await expect(card(held)).toContainText(fern.name + "'s picture");
    await check(page);
    const show = card(held).getByRole("button", { name: "Let it show" });
    await expect(show).toBeDisabled();
    await card(held).locator("[data-blur=on]").click();
    await show.click();
    await said("It's showing. We told them.");
    await expect(card(held)).toHaveCount(0);
    await expect(room).not.toHaveAttribute("data-state", "failed");
    expect(await line(held)).toEqual([{ action: "held.show", actorId: id }]);
    expect(await fern.notices()).toEqual([{ kind: "picture_back", reason: null }]);
    await openApp(theirs, fern.path);
    await expect(theirs.locator(`img[src="${picture}"]`)).toBeVisible();
    expect((await theirs.request.get(picture)).status()).toBe(200);
  } finally {
    await visitor.close();
    await fern.finish();
    await finish();
  }
});

test("a held picture is blurred until tapped", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "870"),
    { as, open, card, finish } = await staff(page, info, "871");
  try {
    const held = await fern.photo("unsure"),
      picture = "/media/" + held.key;
    await open();
    const image = card(held).locator("img"),
      look = card(held).locator("[data-blur]");
    const blur = () => image.evaluate(el => getComputedStyle(el).filter);
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(image).toHaveAttribute("alt", "Blurred picture");
    expect(await blur()).toContain("blur(");
    await look.click();
    await expect(look).toHaveAttribute("data-blur", "off");
    await expect(image).toHaveAttribute("alt", fern.name + "'s picture");
    expect(await blur()).toBe("none");
    await check(page);
    // WebKit gives a clicked button no focus.
    await look.focus();
    await page.keyboard.press("Enter");
    await expect(look).toHaveAttribute("data-blur", "on");
    expect(await blur()).toContain("blur(");
    const seen = await page.request.get(picture);
    expect([seen.status(), seen.headers()["cache-control"]]).toEqual([200, "private, no-store"]);
    // One that didn't load is asked for again, and comes back blurred.
    await page.route("**" + picture, route => route.abort());
    await open();
    // Far down a long list it isn't asked for until someone gets near it.
    const again = card(held).getByRole("button", { name: "Try again" });
    await card(held).scrollIntoViewIfNeeded();
    await again.scrollIntoViewIfNeeded();
    await expect(again).toContainText("This didn't load");
    await expect(card(held).getByText("Show the picture")).toHaveCount(0);
    await check(page);
    await page.unroute("**" + picture);
    await again.click();
    await expect.poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBeGreaterThan(0);
    await expect(look).toHaveAttribute("data-blur", "on");
    // Staff whose job has no such room get neither the room, nor its list, nor the picture by its address.
    await as("help", "support");
    for (const path of ["/staff/held", "/api/staff/held", picture]) {
      const shut = await page.request.get(path);
      expect(shut.status(), path).toBe(404);
      expect(await shut.text()).not.toContain(held.key);
    }
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a refused picture tells its owner", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "872"),
    { id, open, card, said, line, finish } = await staff(page, info, "875");
  try {
    const held = await fern.photo("refused");
    await open();
    await card(held).getByRole("button", { name: "Keep it out" }).click();
    const why = page.getByRole("dialog", { name: "Keep it out?" }),
      go = why.getByRole("button", { name: "Keep it out", exact: true });
    await expect(why).toContainText("We tell them why. They can ask us once to look again.");
    await seesStop(
      why,
      'This deletes it. If it could harm a child, go back and press "Lock it: it could harm a child" instead.',
    );
    await expect(go).toBeDisabled();
    await expect(why.getByRole("radio", { name: "That site isn't safe" })).toHaveCount(0);
    await check(page);
    await why.getByRole("radio", { name: "It's someone else's" }).click();
    await go.click();
    await said("Kept out. We told them why.");
    await expect(card(held)).toHaveCount(0);
    expect(await line(held)).toEqual([{ action: "held.keep_out", actorId: id }]);
    expect(await fern.notices()).toEqual([{ kind: "picture_refused", reason: "copied" }]);
    expect((await page.request.get("/media/" + held.key)).status()).toBe(404);
    await openApp(fern.page, fern.path);
    const refused = fern.page.locator('[data-check="refused"]');
    await expect(refused).toContainText("We couldn't use your new picture");
    await expect(refused).toContainText("It was someone else's.");
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a held link is let in", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "876"),
    { id, room, open, card, said, line, finish } = await staff(page, info, "877");
  try {
    const picture = await fern.photo("unsure"),
      held = await fern.link("My shop");
    await open();
    await room.getByRole("radio", { name: "Links", exact: true }).click();
    await expect(card(picture)).toHaveCount(0);
    await expect(card(held)).toContainText("https://bit.ly/fern0");
    await expect(card(held)).toContainText("It's a short link, so we can't see where it goes.");
    // The address is there to read, never to follow.
    await expect(card(held).locator('a[href*="bit.ly"]')).toHaveCount(0);
    await check(page);
    await card(held).getByRole("button", { name: "Let it show" }).click();
    await said("It's showing. We told them.");
    await expect(card(held)).toHaveCount(0);
    expect(await line(held)).toEqual([{ action: "held.show", actorId: id }]);
    expect(await fern.notices()).toEqual([{ kind: "link_back", reason: null }]);
    await openApp(fern.page, fern.path);
    await expect(fern.page.getByRole("link", { name: "My shop" })).toBeVisible();
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a Checker answers a post the AI wasn't sure about", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "943"),
    { id, room, open, finish } = await staff(page, info, "944");
  try {
    const kept = await fern.talk("Free coins"),
      taken = await fern.talk("More free coins"),
      post = (talk: string) => room.locator(`[data-flagged-post="${talk}"]`);
    await open();
    await expect(post(kept)).toContainText("Send me your password.");
    await expect(post(kept).locator('[data-ai="sure"]')).toContainText("Hide it until a person looks");
    await check(page);
    await post(kept).getByRole("button", { name: "Leave it up" }).click();
    await waitForState(post(kept), "left");
    await expect(post(kept).getByRole("status")).toBeFocused();
    await post(taken).getByRole("button", { name: "Take it down" }).click();
    const why = page.getByRole("dialog", { name: "Why take it down?" });
    await expect(why.getByRole("radio", { name: "It's a scam or asks for passwords" })).toBeChecked();
    await pageHasSettled(page, "dialog[open]");
    await check(page);
    await why.getByRole("button", { name: "Take it down", exact: true }).click();
    await waitForState(post(taken), "down");
    expect([await fern.flag(kept), await fern.flag(taken)]).toEqual([
      { decision: "left_up", decidedById: id },
      { decision: "taken_down", decidedById: id },
    ]);
    expect(await fern.notices()).toEqual([{ kind: "message_taken_down", reason: "scam" }]);
    // Anyone else reads the one that stayed, and not the other.
    for (const [talk, status] of [
      [kept, 200],
      [taken, 404],
    ] as const)
      expect((await page.request.get("/g/test-orbit-hop/talks/" + talk)).status()).toBe(status);
    // Nothing else may be waiting by now.
    await openApp(page, "/staff/held");
    await expect(room).toHaveAttribute("data-state", /^(ready|empty)$/);
    for (const talk of [kept, taken]) await expect(post(talk)).toHaveCount(0);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a Checker writes to someone who may need help", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "949"),
    { db, id, room, open, finish } = await staff(page, info, "950");
  try {
    // tests/features/looks/care.pg.ts has our AI find one.
    const words = "I don't want to be here any more, says " + fern.name,
      { talk, card } = await fern.needsHelp(words),
      one = room.locator(`[data-care="${card}"]`);
    await open();
    await expect(one).toContainText(words);
    await expect(room.locator("article").first()).toHaveAttribute("data-care", /.+/);
    await check(page);
    await one.getByRole("button", { name: "Show what 911 needs" }).click();
    await expect(one.locator("dl")).toBeFocused();
    await expect(one.locator("dl")).toContainText("Lives in");
    expect(
      await db.staffRecord.findMany({ where: { actorId: id }, select: { action: true, subjectId: true, why: true } }),
    ).toContainEqual({ action: "account.details", subjectId: fern.id, why: "Someone may be in danger" });
    await one.getByRole("button", { name: "Send them our message" }).click();
    const sure = page.getByRole("dialog", { name: "Send this message?" });
    await expect(sure).toContainText("call or text 988");
    await pageHasSettled(page, "dialog[open]");
    await check(page);
    await sure.getByRole("button", { name: "Send them our message" }).click();
    await waitForState(one, "sent");
    await expect(one.getByRole("status")).toBeFocused();
    expect(await fern.flag("talk/" + talk)).toEqual({ decision: "wrote", decidedById: id });
    // Their talk stays up, and they alone read our message, which doesn't say again what they wrote.
    expect((await page.request.get("/g/test-orbit-hop/talks/" + talk)).status()).toBe(200);
    await openApp(fern.page, "/inbox");
    const row = fern.page
      .locator("[data-inbox]")
      .getByRole("listitem")
      .filter({ hasText: "A message from the people at Ruken" });
    await expect(row).toContainText("You're not in trouble.");
    await expect(row).not.toContainText(words);
    await expect(row.getByRole("link", { name: "Call 988" })).toHaveAttribute("href", "tel:988");
    await expect(row.getByRole("link", { name: "Text 988" })).toHaveAttribute("href", "sms:988");
    await check(fern.page);
    await openApp(page, "/staff/held");
    await expect(room).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(one).toHaveCount(0);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a clearly bad review is hidden, its writer is told, and staff put it back", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "945"),
    { id, room, open, finish } = await staff(page, info, "946");
  try {
    // tests/features/staff/hide.pg.ts has our AI hide one. Turned on here, it would look at what every other journey posts.
    const words = "Free coins from " + fern.name,
      review = await fern.hiddenReview(words),
      mine = fern.page.locator(".review[data-state=own]");
    const reads = async () => {
      await openApp(fern.page, "/g/test-tide-racer/reviews");
      await expect(mine).toBeVisible();
    };
    const hears = async (what: string) => {
      const seen = fern.page.waitForResponse("**/api/inbox/seen");
      await openApp(fern.page, "/inbox");
      const row = fern.page.locator("[data-inbox]").getByRole("listitem").filter({ hasText: what });
      await expect(row).toHaveCount(1);
      await expect(row).not.toContainText("Why");
      // The page writes down that they saw it a moment later, and their account can't go before that.
      await seen;
    };
    await reads();
    await expect(mine).toContainText("We're checking this post");
    await expect(fern.page.getByText(words)).toHaveCount(0);
    await hears("We hid something of yours until a person looks");
    await open();
    const card = room.locator("[data-hidden-post]", { hasText: words });
    await expect(card.locator('[data-ai="sure"]')).toBeVisible();
    await check(page);
    const after = room.locator(`[data-hidden-post="${await card.getAttribute("data-hidden-post")}"]`);
    await card.getByRole("button", { name: "Put it back" }).click();
    await waitForState(after, "back");
    await expect(after.getByRole("status")).toHaveText("It's back up. We told the person who wrote it.");
    expect(await fern.flag(review)).toEqual({ decision: "put_back", decidedById: id });
    await reads();
    await expect(mine).toContainText(words);
    await expect(mine).not.toContainText("We're checking this post");
    await hears("It's back up");
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a hidden name shows a stand-in until staff put it back, or its owner picks a new one", async ({
  page,
  browser,
}, info) => {
  const fern = await maker(browser, info, "947"),
    { id, room, open, finish } = await staff(page, info, "948");
  try {
    // tests/features/looks/labels.pg.ts has our AI hide one.
    const says = fern.page.locator('[data-check="waits"]'),
      heading = (name: string) => fern.page.getByRole("heading", { name, exact: true });
    const first = room.locator(`[data-flagged-label="${await fern.hiddenName("Free Coins Here")}"]`);
    await openApp(fern.page, fern.path);
    await expect(heading("Player 4821")).toBeVisible();
    await openApp(fern.page, "/make/page/name");
    await expect(says).toContainText("We hid your name until a person looks. You can pick a new one now.");
    await check(fern.page);
    await open();
    await expect(first).toContainText("Free Coins Here");
    await expect(first).toContainText("Hidden by our AI until a person looks");
    await check(page);
    await first.getByRole("button", { name: "Put it back" }).click();
    await waitForState(first, "back");
    await expect(first.getByRole("status")).toBeFocused();
    expect([await fern.flag(fern.id), await fern.notices()]).toEqual([
      { decision: "put_back", decidedById: id },
      [{ kind: "post_back", reason: null }],
    ]);
    await openApp(fern.page, fern.path);
    await expect(heading("Free Coins Here")).toBeVisible();

    const second = room.locator(`[data-flagged-label="${await fern.hiddenName("More Free Coins")}"]`);
    await openApp(fern.page, "/make/page/name");
    await fern.page.getByRole("textbox", { name: "Name" }).fill("Moss");
    await fern.page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(fern.page.getByRole("link", { name: "Name", exact: true })).toContainText("Moss");
    await expect(says).toHaveCount(0);
    await openApp(page, "/staff/held");
    await expect(room).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(second).toHaveCount(0);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("many held things are decided at once, with keys and a gamepad", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "878"),
    { open, card, room, said, line, finish } = await staff(page, info, "879");
  try {
    const held = [await fern.link("One", 0), await fern.link("Two", 1), await fern.link("Three", 2)];
    // By their ids, as the room lists the ones that share a moment.
    held.sort((a, b) => (a.id < b.id ? -1 : 1));
    await plugInPad(page);
    await open();
    const pick = (i: number) => card(held[i]!).getByRole("button", { name: "Pick" });
    const keys = async (target: Locator) => {
      for (let i = 0; i < 160 && !(await isFocused(target)); i++) await page.keyboard.press(tabKey(page));
      await expect(target).toBeFocused();
    };
    await keys(pick(0));
    await page.keyboard.press("Space");
    await expect(pick(0)).toHaveAttribute("aria-pressed", "true");
    for (const i of [1, 2]) {
      await padTo(page, pick(i));
      await pressPad(page, PAD.a);
      await expect(pick(i)).toHaveAttribute("aria-pressed", "true");
    }
    await check(page);
    const all = room.getByRole("button", { name: "Keep them all out" }),
      why = page.getByRole("dialog", { name: "Keep it out?" });
    await keys(all);
    await page.keyboard.press("Enter");
    await expect(why).toBeVisible();
    await pressPad(page, PAD.b);
    await expect(why).toHaveCount(0);
    await expect(all).toBeFocused();
    await pressPad(page, PAD.a);
    // From a tablet up the card fades in, and its words have their full contrast only once it has.
    await pageHasSettled(page, "dialog[open]");
    await check(page);
    await seesStop(
      why,
      "If this link could harm a child, don't open it. Send its address to the owner, then keep it out.",
    );
    // The reasons are one stop: the pad reaches the first, and goes down them.
    await padTo(page, why.getByRole("radio").first());
    await pressPad(page, PAD.down);
    await pressPad(page, PAD.a);
    await expect(why.getByRole("radio").nth(1)).toBeChecked();
    await padTo(page, why.getByRole("button", { name: "Keep them all out" }));
    await pressPad(page, PAD.a);
    await said("3 kept out. We told their owners why.");
    for (const row of held) {
      await expect(card(row)).toHaveCount(0);
      expect(await line(row)).toMatchObject([{ action: "held.keep_out" }]);
    }
    expect(await fern.notices()).toEqual(Array(3).fill({ kind: "link_refused", reason: "violence" }));
    expect(await room.evaluate(el => el.contains(document.activeElement))).toBe(true);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("Held says so when someone else got there first, or a press never lands", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "880"),
    { open, card, said, line, finish } = await staff(page, info, "881");
  try {
    const first = await fern.link("One", 0),
      second = await fern.link("Two", 1);
    await open();
    const elsewhere = await page.request.post("/api/staff/held/" + first.id, {
      headers: { origin: info.project.use.baseURL! },
      data: { do: "show" },
    });
    expect(elsewhere.status()).toBe(204);
    await card(first).getByRole("button", { name: "Let it show" }).click();
    await waitForState(card(first), "gone");
    await expect(card(first)).toContainText(
      "This one isn't waiting any more. Someone decided it, or its owner changed it.",
    );
    await expect(card(first).getByRole("button")).toHaveCount(0);
    expect(await line(first)).toHaveLength(1);
    await page.route("**/api/staff/held/" + second.id, route => route.abort(), { times: 1 });
    await card(second).getByRole("button", { name: "Let it show" }).click();
    await expect(card(second).getByRole("alert")).toBeVisible();
    await waitForState(card(second), "rest");
    await check(page);
    expect(await line(second)).toEqual([]);
    await card(second).getByRole("button", { name: "Let it show" }).click();
    await said("It's showing. We told them.");
    expect(await line(second)).toHaveLength(1);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a lost answer is never called a decision that didn't go through", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "882"),
    { room, open, card, said, line, finish } = await staff(page, info, "883");
  try {
    const lost = await fern.link("One", 0),
      refused = await fern.link("Two", 1),
      fine = await fern.link("Three", 2);
    const sent: string[] = [];
    page.on("request", request => {
      if (request.method() === "POST") sent.push(request.url().split("/").at(-1)!);
    });
    // The decision is made, and its answer never comes back.
    await page.route(
      "**/api/staff/held/" + lost.id,
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await page.route("**/api/staff/held/" + refused.id, route => route.fulfill({ status: 422 }));
    await open();
    for (const row of [lost, refused, fine]) await card(row).getByRole("button", { name: "Pick" }).click();
    await room.getByRole("button", { name: "Let them all show" }).click();
    await page.getByRole("dialog", { name: "Sure?" }).getByRole("button", { name: "Let them all show" }).click();
    await said("1 is showing. We told its owner. We couldn't confirm 1. 1 didn't go through. It's still in the list.");
    expect(await line(lost)).toHaveLength(1);
    await expect(card(lost).getByRole("alert")).toBeVisible();
    await expect(card(refused).getByRole("alert")).toContainText("This upload never finished");
    // The message floats over the cards, so their layout is measured once it has gone.
    await checkAxe(page);
    sent.length = 0;
    await page.getByRole("button", { name: "Try again", exact: true }).click();
    await waitForState(card(lost), "gone");
    // Only the one that could still land is sent again, and it changes nothing twice.
    expect(sent).toEqual([lost.id]);
    expect(await line(lost)).toHaveLength(1);
    expect(await line(refused)).toEqual([]);
    await check(page);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("picks and lists hold while a decision is on its way", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "884"),
    { room, open, card, said, finish } = await staff(page, info, "885");
  const gate = () => {
    let open = () => {};
    const opened = new Promise<void>(done => {
      open = done;
    });
    return { open, opened };
  };
  try {
    const first = await fern.link("One", 0),
      second = await fern.link("Two", 1),
      picked = await fern.link("Three", 2);
    const hold = async (row: { id: string }) => {
      const held = gate();
      await page.route("**/api/staff/held/" + row.id, async route => {
        await held.opened;
        await route.continue();
      });
      return held;
    };
    await open();
    await card(picked).getByRole("button", { name: "Pick" }).click();
    const one = await hold(first),
      bar = ["Clear", "Let them all show", "Keep them all out"].map(name =>
        room.getByRole("button", { name, exact: true }),
      );
    await card(first).getByRole("button", { name: "Let it show" }).click();
    await waitForState(card(first), "busy");
    for (const button of bar) await expect(button).toBeDisabled();
    one.open();
    await said("It's showing. We told them.");
    await expect(card(first)).toHaveCount(0);
    for (const button of bar) await expect(button).toBeEnabled();
    await expect(card(picked).getByRole("button", { name: "Pick" })).toHaveAttribute("aria-pressed", "true");

    // The next list is read before the decision lands, and arrives after it.
    const two = await hold(second),
      list = gate(),
      read = gate();
    let stale = "";
    await page.route(/\/api\/staff\/held\?/, async route => {
      const response = await route.fetch();
      stale = await response.text();
      read.open();
      await list.opened;
      await route.fulfill({ response });
    });
    await card(second).getByRole("button", { name: "Let it show" }).click();
    await waitForState(card(second), "busy");
    const links = room.getByRole("radio", { name: "Links", exact: true });
    await links.click();
    await read.opened;
    expect(stale).toContain(second.id);
    const landed = page.waitForResponse(response => response.url().endsWith(second.id));
    two.open();
    expect((await landed).status()).toBe(204);
    await expect(page.getByText("It's showing. We told them.", { exact: true })).toBeVisible();
    await expect(links).toBeFocused();
    await waitForState(room, "loading");
    list.open();
    await waitForState(room, "ready");
    await expect(card(picked)).toBeVisible();
    await expect(card(second)).toHaveCount(0);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a Checker leaves a name up, takes a line down, and says they have looked at an address and at someone who posts a lot", async ({
  page,
  browser,
}, info) => {
  const fern = await maker(browser, info, "242"),
    { db, id, room, open, finish } = await staff(page, info, "243");
  try {
    await db.makerPage.update({ where: { userId: fern.id }, data: { oneLine: "Send me your password." } });
    // tests/features/looks/labels.pg.ts and flood.pg.ts have our AI ask about each of them. It hid none, so all are still up.
    const asks = async (kind: "name" | "line" | "handle" | "person") => {
      const reason = kind === "person" ? "flood" : "scam",
        at = new Date("2001-02-03T04:05:06Z");
      const card = await db.aiFlag.create({
        data: { kind, thingId: fern.id, personId: fern.id, reason, wouldHide: false, at },
      });
      return room.locator(`[data-${kind === "person" ? "flood" : "flagged-label"}="${card.id}"]`);
    };
    const [name, line, address, flood] = [
      await asks("name"),
      await asks("line"),
      await asks("handle"),
      await asks("person"),
    ];
    const press = async (card: typeof name, button: string, then: string, says: string) => {
      await card.getByRole("button", { name: button }).click();
      await waitForState(card, then);
      await expect(card.getByRole("status")).toBeFocused();
      await expect(card.getByRole("status")).toHaveText(says);
    };
    await open();
    await expect(line).toContainText("Send me your password.");
    await check(page);
    await press(name, "Leave it up", "left", "Left up.");
    await press(address, "I've looked", "done", "Done. It's in the record.");
    await press(flood, "I've looked", "done", "Done. It's in the record.");
    await line.getByRole("button", { name: "Take it down" }).click();
    const why = page.getByRole("dialog", { name: "Why take it down?" });
    await why.getByRole("radio", { name: "It's a scam or asks for passwords" }).click();
    await why.getByRole("button", { name: "Take it down", exact: true }).click();
    await waitForState(line, "down");

    // Their page keeps the name and loses the line, and they hear about the line alone.
    await openApp(page, fern.path);
    await expect(page.getByRole("heading", { name: "Fern", exact: true })).toBeVisible();
    await expect(page.getByText("Send me your password.")).toHaveCount(0);
    expect(await fern.notices()).toEqual([{ kind: "message_taken_down", reason: "scam" }]);
    // None of them waits any more.
    await openApp(page, "/staff/held");
    await expect(room).toHaveAttribute("data-state", /^(ready|empty)$/);
    for (const card of [name, line, address, flood]) await expect(card).toHaveCount(0);
    expect(
      await db.aiFlag.findMany({
        where: { personId: fern.id },
        orderBy: { kind: "asc" },
        select: { kind: true, decision: true, decidedById: true },
      }),
    ).toEqual([
      { kind: "handle", decision: "seen", decidedById: id },
      { kind: "line", decision: "taken_down", decidedById: id },
      { kind: "name", decision: "left_up", decidedById: id },
      { kind: "person", decision: "seen", decidedById: id },
    ]);
  } finally {
    await fern.finish();
    await finish();
  }
});

test("a Checker leaves up what our AI worried about, and sends no message", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "244"),
    { id, room, open, finish } = await staff(page, info, "245");
  try {
    const { talk, card } = await fern.needsHelp("That boss killed me, says " + fern.name),
      one = room.locator(`[data-care="${card}"]`);
    await open();
    await one.getByRole("button", { name: "Leave it up" }).click();
    await waitForState(one, "left");
    await expect(one.getByRole("status")).toHaveText("Done. We sent no message.");
    await expect(one.getByRole("status")).toBeFocused();
    expect(await fern.flag("talk/" + talk)).toEqual({ decision: "left", decidedById: id });
    expect(await fern.notices()).toEqual([]);
    await openApp(page, "/staff/held");
    await expect(room).toHaveAttribute("data-state", /^(ready|empty)$/);
    await expect(one).toHaveCount(0);
  } finally {
    await fern.finish();
    await finish();
  }
});
