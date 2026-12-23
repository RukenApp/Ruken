// Held: what a check stopped, decided by a person (staff spec, sections 5 and 7.8). The preview's checker holds the seeded
// pictures of tests/support/pictures by their exact bytes, so owners send them as they are.
import { readFileSync } from "node:fs";
import { expect, type Browser, type Locator, type Page, type TestInfo } from "@playwright/test";
import { test } from "../people/member-test.ts";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkAxe, checkPage } from "../inbox/check-page.ts";

/** At the top of the page, where the row of buttons isn't over what has scrolled under it. */
async function check(page: Page) {
  await page.evaluate(() => scrollTo(0, 0));
  // A card that is still coming in is half see-through.
  await pageHasSettled(page);
  await checkPage(page);
}
/** What to do about a picture that shows a child being harmed is in view wherever the reasons are scrolled to. */
async function seesStop(why: Locator) {
  const stop = why.getByText("If it shows a child being harmed, stop. Don't press anything. Tell the owner now.", { exact: true });
  for (const reason of [why.getByRole("radio").last(), why.getByRole("radio").first()]) {
    await reason.scrollIntoViewIfNeeded();
    await expect(stop).toBeInViewport({ ratio: 1 });
  }
}
const isFocused = (target: Locator) => target.evaluate(el => el === document.activeElement);

/** Someone with a page, in a browser of their own, and what they sent. */
async function maker(browser: Browser, info: TestInfo, area: string) {
  const context = await browser.newContext({ ...info.project.use, extraHTTPHeaders: { "cf-connecting-ip": "198.51.100." + area.slice(1) } });
  const page = await context.newPage(), account = await settingsFixture(page, info, area), { db, id } = account;
  const name = "Fern " + id.slice(0, 8), handle = "fern-" + id.slice(0, 8), origin = info.project.use.baseURL!;
  await db.user.update({ where: { id }, data: { name } });
  const { id: pageId } = await db.makerPage.create({ data: { userId: id, name: "Fern", handle, listed: true } });
  /** The room lists the longest wait first, and other journeys share it. */
  const waitLong = () => db.mediaCheck.updateMany({ where: { ownerId: id, state: "held" }, data: { at: new Date("2001-02-03T04:05:06Z") } });
  return { ...account, name, page, path: "/@" + handle,
    async photo(picture: "refused" | "unsure") {
      const sent = await page.request.post("/make/page/photo", { headers: { origin, accept: "application/json", "x-sveltekit-action": "true" },
        multipart: { photo: { name: "photo.png", mimeType: "image/png", buffer: readFileSync(`tests/support/pictures/${picture}.png`) } } });
      expect(await sent.json()).toMatchObject({ type: "redirect" });
      await waitLong();
      return db.mediaCheck.findFirstOrThrow({ where: { ownerId: id, kind: "photo", state: "held" } });
    },
    async link(title: string, position = 0) {
      const { id: key } = await db.pageLink.create({ data: { pageId, kind: "link", title, url: "https://bit.ly/fern" + position, position } });
      const row = await db.mediaCheck.create({ data: { ownerId: id, kind: "link", key, state: "held", why: "short_link", at: new Date() } });
      await waitLong();
      return row;
    },
    notices: () => db.moderationNotice.findMany({ where: { userId: id }, select: { kind: true, reason: true } }),
    async finish() {
      await db.moderationNotice.deleteMany({ where: { userId: id } });
      await account.finish();
      await context.close();
    },
  };
}

async function staff(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area), { db, id, sessionId } = account;
  const room = page.locator('[data-staff-room="held"]');
  async function as(job: "checker" | "help", role: "curator" | "support") {
    await takeOffStaff(db, id);
    await db.staffAssignment.create({ data: { userId: id, role } });
    await passStaffDoor(db, page.context(), id, { id: sessionId }, job);
  }
  await as("checker", "curator");
  return { ...account, as, room,
    card: ({ id: held }: { id: string }) => room.locator(`[data-held="${held}"]`),
    said: (text: string) => expect(page.getByText(text, { exact: true })).toBeVisible(),
    line: ({ id: subjectId }: { id: string }) => db.staffRecord.findMany({ where: { subjectId }, select: { action: true, actorId: true } }),
    async open() {
      await openApp(page, "/staff/held");
      await waitForState(room, "ready");
    },
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}

test("a new picture is checked before anyone else sees it", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "868"), { id, room, open, card, said, line, finish } = await staff(page, info, "869");
  const visitor = await browser.newContext({ ...info.project.use, extraHTTPHeaders: { "cf-connecting-ip": "192.0.2.61" } });
  try {
    const held = await fern.photo("unsure"), picture = "/media/" + held.key, theirs = await visitor.newPage();
    const hidden = await theirs.request.get(picture);
    expect([hidden.status(), hidden.headers()["cache-control"]]).toEqual([404, "no-store"]);
    await open();
    await expect(card(held)).toContainText(fern.name + "'s picture");
    await check(page);
    await card(held).getByRole("button", { name: "Let it show" }).click();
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
  const fern = await maker(browser, info, "870"), { as, open, card, finish } = await staff(page, info, "871");
  try {
    const held = await fern.photo("unsure"), picture = "/media/" + held.key;
    await open();
    const image = card(held).locator("img"), look = card(held).locator("[data-blur]");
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
    const again = card(held).getByRole("button", { name: "Try again" });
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
  const fern = await maker(browser, info, "872"), { id, open, card, said, line, finish } = await staff(page, info, "875");
  try {
    const held = await fern.photo("refused");
    await open();
    await card(held).getByRole("button", { name: "Keep it out" }).click();
    const why = page.getByRole("dialog", { name: "Keep it out?" }), go = why.getByRole("button", { name: "Keep it out", exact: true });
    await expect(why).toContainText("We tell them why.");
    await expect(why).not.toContainText("look again");
    await seesStop(why);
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
  const fern = await maker(browser, info, "876"), { id, room, open, card, said, line, finish } = await staff(page, info, "877");
  try {
    const picture = await fern.photo("unsure"), held = await fern.link("My shop");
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

test("many held things are decided at once, with keys and a gamepad", async ({ page, browser }, info) => {
  const fern = await maker(browser, info, "878"), { open, card, room, said, line, finish } = await staff(page, info, "879");
  try {
    const held = [await fern.link("One", 0), await fern.link("Two", 1), await fern.link("Three", 2)];
    // By their ids, as the room lists the ones that share a moment.
    held.sort((a, b) => a.id < b.id ? -1 : 1);
    await plugInPad(page);
    await open();
    const pick = (i: number) => card(held[i]!).getByRole("button", { name: "Pick" });
    const keys = async (target: Locator) => {
      for (let i = 0; i < 160 && !await isFocused(target); i++) await page.keyboard.press(tabKey(page));
      await expect(target).toBeFocused();
    };
    /** Up, down and across, whichever way the control is from here. */
    const pad = async (target: Locator) => {
      for (let i = 0; i < 40 && !await isFocused(target); i++) await pressPad(page, await target.evaluate((el, way) => {
        const to = el.getBoundingClientRect(), from = document.activeElement!.getBoundingClientRect();
        if (to.top < from.bottom && to.bottom > from.top) return to.left < from.left ? way.left : way.right;
        return to.top < from.top ? way.up : way.down;
      }, PAD));
      await expect(target).toBeFocused();
    };
    await keys(pick(0));
    await page.keyboard.press("Space");
    await expect(pick(0)).toHaveAttribute("aria-pressed", "true");
    for (const i of [1, 2]) {
      await pad(pick(i));
      await pressPad(page, PAD.a);
      await expect(pick(i)).toHaveAttribute("aria-pressed", "true");
    }
    await check(page);
    const all = room.getByRole("button", { name: "Keep them all out" }), why = page.getByRole("dialog", { name: "Keep it out?" });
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
    await seesStop(why);
    // The reasons are one stop: the pad reaches the first, and goes down them.
    await pad(why.getByRole("radio").first());
    await pressPad(page, PAD.down);
    await pressPad(page, PAD.a);
    await expect(why.getByRole("radio").nth(1)).toBeChecked();
    await pad(why.getByRole("button", { name: "Keep them all out" }));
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
  const fern = await maker(browser, info, "880"), { open, card, said, line, finish } = await staff(page, info, "881");
  try {
    const first = await fern.link("One", 0), second = await fern.link("Two", 1);
    await open();
    const elsewhere = await page.request.post("/api/staff/held/" + first.id, { headers: { origin: info.project.use.baseURL! }, data: { do: "show" } });
    expect(elsewhere.status()).toBe(204);
    await card(first).getByRole("button", { name: "Let it show" }).click();
    await waitForState(card(first), "gone");
    await expect(card(first)).toContainText("This one isn't waiting any more. Someone decided it, or its owner changed it.");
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
  const fern = await maker(browser, info, "882"), { room, open, card, said, line, finish } = await staff(page, info, "883");
  try {
    const lost = await fern.link("One", 0), refused = await fern.link("Two", 1), fine = await fern.link("Three", 2);
    const sent: string[] = [];
    page.on("request", request => { if (request.method() === "POST") sent.push(request.url().split("/").at(-1)!); });
    // The decision is made, and its answer never comes back.
    await page.route("**/api/staff/held/" + lost.id, async route => { await route.fetch(); await route.abort(); }, { times: 1 });
    await page.route("**/api/staff/held/" + refused.id, route => route.fulfill({ status: 422 }));
    await open();
    for (const row of [lost, refused, fine]) await card(row).getByRole("button", { name: "Pick" }).click();
    await room.getByRole("button", { name: "Let them all show" }).click();
    await page.getByRole("dialog", { name: "Sure?" }).getByRole("button", { name: "Let them all show" }).click();
    await said("1 is showing. We told its owner. We couldn't confirm 1. Try again. 1 didn't go through. It's still in the list.");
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
  const fern = await maker(browser, info, "884"), { room, open, card, said, finish } = await staff(page, info, "885");
  const gate = () => { let open = () => {}; const opened = new Promise<void>(done => { open = done; }); return { open, opened }; };
  try {
    const first = await fern.link("One", 0), second = await fern.link("Two", 1), picked = await fern.link("Three", 2);
    const hold = async (row: { id: string }) => {
      const held = gate();
      await page.route("**/api/staff/held/" + row.id, async route => { await held.opened; await route.continue(); });
      return held;
    };
    await open();
    await card(picked).getByRole("button", { name: "Pick" }).click();
    const one = await hold(first), bar = ["Clear", "Let them all show", "Keep them all out"].map(name => room.getByRole("button", { name, exact: true }));
    await card(first).getByRole("button", { name: "Let it show" }).click();
    await waitForState(card(first), "busy");
    for (const button of bar) await expect(button).toBeDisabled();
    one.open();
    await said("It's showing. We told them.");
    await expect(card(first)).toHaveCount(0);
    for (const button of bar) await expect(button).toBeEnabled();
    await expect(card(picked).getByRole("button", { name: "Pick" })).toHaveAttribute("aria-pressed", "true");

    // The next list is read before the decision lands, and arrives after it.
    const two = await hold(second), list = gate(), read = gate();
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
