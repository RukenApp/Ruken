import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import { codeAt, fromBase32 } from "../../../src/features/staff/totp.ts";
import { secret as authSecret } from "../../support/accounts.ts";
import { openApp, pageRoot, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { codeAppSecret, putOnStaff, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const door = "/staff/sign-in";

async function person(page: Page, info: TestInfo, area: string) {
  // Sign-ins are counted by address, so each test and layout signs in from its own.
  const at =
    (Number(area) - 851) * info.config.projects.length +
    info.config.projects.findIndex(({ name }) => name === info.project.name);
  await page.context().setExtraHTTPHeaders({ "cf-connecting-ip": "198.51.100." + (at + 1) });
  const account = await settingsFixture(page, info, area);
  const { db, id } = account;
  return {
    ...account,
    at: (state: string) => waitForState(page.locator("[data-staff-sign-in]"), state),
    press: (name: string) => page.getByRole("button", { name, exact: true }).click(),
    numbers: page.getByRole("textbox", { name: "The 6 numbers" }),
    lines: async () =>
      (await db.staffRecord.findMany({ where: { actorId: id }, select: { action: true } }))
        .map(({ action }) => action)
        .sort(),
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}
const shown = (secret = codeAppSecret) => codeAt(secret, Date.now());
const typedKey = async (page: Page) => fromBase32((await page.locator("code").innerText()).replace(/\s/g, ""))!;
const wrong = async () => String((Number(await shown()) + 1) % 1_000_000).padStart(6, "0");

test("staff addresses answer 404 without a staff session", async ({ page }, info) => {
  const { db, id, phone, password, finish } = await person(page, info, "851");
  const pages = ["/staff", "/staff/desk", "/staff/games", "/staff/reports", "/staff/games/test-waiting"],
    api = "/api/staff/games/test-waiting";
  const get = (path: string) => page.request.get(path, { maxRedirects: 0 });
  const origin = info.project.use.baseURL!;
  /** A press on the door's own form, as the page sends it, with everything the answer says. */
  const signIn = async (typed: string) => {
    const answer = await page.request.post(door + "?/sign-in", {
      maxRedirects: 0,
      form: { country: "US", phone: phone.slice(2), password: typed },
      headers: { origin, accept: "application/json", "x-sveltekit-action": "true" },
    });
    const headers = answer.headers();
    delete headers.date;
    return { status: answer.status(), headers, body: await answer.text() };
  };
  try {
    for (const path of [...pages, api]) expect((await get(path)).status(), path).toBe(404);
    // A member who types their own right password hears what a wrong one hears.
    const answers = [await signIn("not the password"), await signIn(password)];
    expect(answers[1]).toEqual(answers[0]);
    expect(answers[0]!.body).toContain("wrongpw");
    expect(answers[0]!.headers).not.toHaveProperty("set-cookie");
    await page.context().clearCookies();
    for (const path of [...pages, api]) expect((await get(path)).status(), path).toBe(404);
    await openApp(page, "/staff/games/test-waiting", "saved").catch(() => undefined);
    await expect(page.locator(".staff")).toHaveCount(0);

    // Someone on staff is sent to the door. Their role alone opens nothing.
    await db.staffAssignment.create({ data: { userId: id, role: "curator" } });
    expect(await signIn(password)).toMatchObject({ body: expect.stringContaining('"redirect"') });
    for (const path of pages) {
      const answer = await get(path);
      expect([answer.status(), answer.headers().location], path).toEqual([303, door]);
      expect(answer.headers()["cache-control"]).toBe("private, no-store");
      expect(answer.headers()["x-robots-tag"]).toBe("noindex");
    }
    expect((await get(api)).status()).toBe(401);
  } finally {
    await finish();
  }
});

test("a new staff member sets up a code app", async ({ page }, info) => {
  const { db, id, phone, password, at, press, numbers, lines, finish } = await person(page, info, "852");
  try {
    await db.staffAssignment.create({ data: { userId: id, role: "curator" } });
    await page.context().clearCookies();
    await openApp(page, door);
    await at("password");
    await expect(page).toHaveTitle("Staff sign-in");
    await checkPage(page);
    const number = page.getByRole("textbox", { name: "Your phone number" }),
      typed = page.getByRole("textbox", { name: "Your password" });
    // Choosing a country hands the focus back to the button that opened the list.
    const country = page.getByRole("button", { name: "Country code +1" });
    await country.press("Enter");
    await page.getByRole("dialog").getByRole("button", { name: "United States" }).press("Enter");
    await expect(country).toBeFocused();
    await number.fill("312");
    await press("Sign in");
    await expect(page.getByRole("alert")).toContainText("looks too short");
    await expect(number).toBeFocused();
    await number.fill(phone.slice(2));
    await typed.fill("not the password");
    await press("Sign in");
    await expect(page.getByRole("alert")).toContainText("That phone number and password don't open staff sign-in");
    await expect(typed).toBeFocused();
    await typed.fill(password);
    await press("Sign in");
    await at("set-up");
    await expect(page.getByText("Welcome to Ruken staff, Dana")).toBeVisible();
    await expect(page.getByRole("img", { name: "A picture to scan with your code app" })).toHaveAttribute(
      "data-state",
      "ready",
    );
    await checkPage(page);
    await press("Type a code instead");
    await checkPage(page);
    const secret = await typedKey(page);
    await numbers.fill(String((Number(await shown(secret)) + 1) % 1_000_000).padStart(6, "0"));
    await press("Done");
    await expect(page.getByRole("alert")).toHaveText(
      "Those numbers didn't work. Check you put in this key, then type the newest 6 numbers.",
    );
    await expect(numbers).toBeFocused();
    await numbers.fill(await shown(secret));
    await press("Done");
    await expect(page).toHaveURL("/staff/desk");
    await waitForState(page.locator(".staff"), "ready");
    expect(await db.staffMember.findUnique({ where: { userId: id }, select: { job: true, endedAt: true } })).toEqual({
      job: "checker",
      endedAt: null,
    });
    expect(await lines()).toEqual(["sign_in.set_up"]);
    const [cookie] = (await page.context().cookies()).filter(({ name }) => name === "rk_staff");
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict", path: "/" });
  } finally {
    await finish();
  }
});

test("set-up opened somewhere else shows a new picture and says so", async ({ page }, info) => {
  const { db, id, password, at, press, numbers, lines, finish } = await person(page, info, "856");
  const other = await page.context().browser()!.newContext({ baseURL: info.project.use.baseURL });
  try {
    await db.staffAssignment.create({ data: { userId: id, role: "curator" } });
    await openApp(page, door);
    await at("set-up");
    await press("Type a code instead");
    const old = await typedKey(page);

    // Someone else with the password opens set-up before the first person has finished.
    const token = crypto.randomUUID();
    await db.session.create({ data: { userId: id, token, expiresAt: new Date(Date.now() + 3600_000) } });
    await other.addCookies([
      {
        name: "rk_session",
        value: encodeURIComponent(token + "." + (await makeSignature(token, authSecret))),
        url: info.project.use.baseURL!,
        httpOnly: true,
      },
    ]);
    expect(await (await other.request.get(door)).text()).toContain("Set up your code app");

    await numbers.fill(await shown(old));
    await press("Done");
    await expect(page.getByRole("alert")).toHaveText(
      "Set-up was opened somewhere else. Scan this new picture. Wasn't you? Change your password.",
    );
    await expect(numbers).toBeFocused();
    await expect(page.getByRole("img", { name: "A picture to scan with your code app" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Change your password" })).toBeVisible();
    await checkPage(page);
    await press("Type a code instead");
    await expect(page.getByRole("alert")).toHaveText(
      "Set-up was opened somewhere else. Put in this new key. Wasn't you? Change your password.",
    );
    const next = await typedKey(page);
    expect(next).not.toEqual(old);

    // Too slow: the page asks for the password again, and says there will be a new picture.
    await db.session.updateMany({ where: { userId: id }, data: { createdAt: new Date(Date.now() - 11 * 60_000) } });
    await numbers.fill(await shown(next));
    await press("Done");
    await at("password");
    await expect(
      page.getByText("Type your password again to set up your code app. You'll get a new picture to scan."),
    ).toBeVisible();
    await page.getByRole("textbox", { name: "Your password" }).fill(password);
    await press("Sign in");
    await at("set-up");
    await press("Type a code instead");
    await numbers.fill(await shown(await typedKey(page)));
    await press("Done");
    await expect(page).toHaveURL("/staff/desk");
    expect(await lines()).toEqual(["sign_in.set_up"]);
  } finally {
    await other.close();
    await finish();
  }
});

test("six numbers open the Desk", async ({ page }, info) => {
  const { db, id, at, numbers, lines, finish } = await person(page, info, "853");
  try {
    await db.staffAssignment.create({ data: { userId: id, role: "curator" } });
    await putOnStaff(db, id, "checker");
    await openApp(page, "/staff");
    await expect(page).toHaveURL(door);
    await at("code");
    await expect(page.getByText("Dana · signed in with your phone and password")).toBeVisible();
    await expect(page.getByText("New phone or computer?")).toHaveCount(0);
    await checkPage(page);
    // Keys alone: Tab reaches the boxes, and Enter signs in.
    for (let i = 0; i < 8 && !(await numbers.evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await page.keyboard.type(await shown());
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/staff/desk");
    await waitForState(page.locator(".staff"), "ready");
    expect(await lines()).toEqual(["sign_in"]);
    // Once in, the door leads on. Signing out of Ruken shuts it at once.
    await openApp(page, door);
    await expect(page).toHaveURL("/staff/desk");
    await page.request.post("/sign-out", { headers: { origin: info.project.use.baseURL! } });
    expect((await page.request.get("/staff/games", { maxRedirects: 0 })).status()).toBe(404);
  } finally {
    await finish();
  }
});

test("wrong numbers say so and too many lock", async ({ page }, info) => {
  const { db, id, at, press, numbers, lines, finish } = await person(page, info, "854");
  // The button names a Lead while anyone is one, and another journey may have a Lead on staff at the same time.
  const lead = await db.user.create({ data: { name: "Lead", email: id + "-lead@test.ruken.invalid" } });
  try {
    await putOnStaff(db, id, "checker");
    await putOnStaff(db, lead.id, "lead", false);
    await openApp(page, door);
    for (let i = 0; i < 4; i++) {
      await numbers.fill(await wrong());
      await press("Sign in");
      await at("wrong");
      await expect(page.getByRole("alert")).toHaveText(
        "Those numbers didn't work. They change every 30 seconds, so type the new ones.",
      );
      await expect(numbers).toHaveValue("");
    }
    await checkPage(page);
    // With no connection the numbers stay, ready to send again.
    const last = await wrong();
    await numbers.fill(last);
    await page.context().setOffline(true);
    await press("Sign in");
    await expect(page.getByRole("alert")).toHaveText("Check your Wi-Fi or data, then try again.");
    await expect(numbers).toHaveValue(last);
    await page.context().setOffline(false);
    await press("Sign in");
    await at("locked");
    await expect(page.getByRole("heading", { name: "Too many tries" })).toBeFocused();
    await checkPage(page);
    // Opening and closing the card does not bring the six boxes back.
    await press("Ask a Lead");
    await at("lost");
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
    await at("locked");
    await expect(numbers).toHaveCount(0);
    await press("Try again");
    await waitForState(pageRoot(page), "ready");
    await at("locked");
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    await at("locked");
    expect(await lines()).toEqual(["sign_in.locked", ...Array(4).fill("sign_in.wrong_code")]);
    expect(await db.staffSession.count({ where: { userId: id } })).toBe(0);
  } finally {
    await takeOffStaff(db, lead.id);
    await db.user.delete({ where: { id: lead.id } });
    await finish();
  }
});

test("a lost phone asks a Lead", async ({ page }, info) => {
  const { db, id, at, lines, finish } = await person(page, info, "855");
  const lead = await db.user.create({ data: { name: "Lead", email: id + "-lead@test.ruken.invalid" } });
  try {
    await putOnStaff(db, id, "checker");
    await putOnStaff(db, lead.id, "lead", false);
    await openApp(page, door);
    await at("code");
    const card = page.getByRole("dialog", { name: "Lost your phone?" }),
      link = page.getByRole("button", { name: "Lost your phone?" });
    // By keys, so the focus has somewhere to go back to: closing the card puts it on the link again.
    for (const close of [
      () => page.keyboard.press("Escape"),
      () => card.getByRole("button", { name: "Close" }).press("Enter"),
    ]) {
      await link.press("Enter");
      await at("lost");
      await close();
      await at("code");
      await expect(link).toBeFocused();
    }
    await link.press("Enter");
    await at("lost");
    await expect(card).toContainText("A Lead resets your code app.");
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await card.getByRole("button", { name: "Ask a Lead" }).click();
    await at("lost-sent");
    await expect(page.getByText("We asked a Lead.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Lost your phone?" })).toHaveCount(0);
    await checkPage(page);
    expect(await lines()).toEqual(["sign_in.lost_phone"]);
    expect((await db.staffCodeApp.findUniqueOrThrow({ where: { userId: id } })).lostAskedAt).not.toBeNull();
  } finally {
    await takeOffStaff(db, lead.id);
    await db.user.delete({ where: { id: lead.id } });
    await finish();
  }
});
