import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { codeAt, fromBase32 } from "../../../src/features/staff/totp.ts";
import { openApp, pageRoot, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { codeAppSecret, putOnStaff, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const door = "/staff/sign-in";

async function person(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area);
  const { db, id } = account;
  return { ...account,
    at: (state: string) => waitForState(page.locator("[data-staff-sign-in]"), state),
    press: (name: string) => page.getByRole("button", { name, exact: true }).click(),
    numbers: page.getByRole("textbox", { name: "The 6 numbers" }),
    lines: async () => (await db.staffRecord.findMany({ where: { actorId: id }, select: { action: true } })).map(({ action }) => action).sort(),
    async finish() {
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}
const shown = (secret = codeAppSecret) => codeAt(secret, Date.now());
const wrong = async () => String((Number(await shown()) + 1) % 1_000_000).padStart(6, "0");

test("staff addresses answer 404 without a staff session", async ({ page }, info) => {
  const { db, id, phone, password, finish } = await person(page, info, "851");
  const pages = ["/staff", "/staff/desk", "/staff/games", "/staff/reports", "/staff/games/test-waiting"], api = "/api/staff/games/test-waiting";
  const get = (path: string) => page.request.get(path, { maxRedirects: 0 });
  const origin = info.project.use.baseURL!;
  /** A press on the door's own form, as the page sends it, with everything the answer says. */
  const signIn = async (typed: string) => {
    const answer = await page.request.post(door + "?/sign-in", { maxRedirects: 0, form: { country: "US", phone: phone.slice(2), password: typed },
      headers: { origin, accept: "application/json", "x-sveltekit-action": "true" } });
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
  } finally { await finish(); }
});

test("a new staff member sets up a code app", async ({ page }, info) => {
  const { db, id, phone, password, at, press, numbers, lines, finish } = await person(page, info, "852");
  try {
    await db.staffAssignment.create({ data: { userId: id, role: "curator" } });
    await page.context().clearCookies();
    await openApp(page, door);
    await at("password");
    await checkPage(page);
    await page.getByRole("textbox", { name: "Your phone number" }).fill(phone.slice(2));
    await page.getByRole("textbox", { name: "Your password" }).fill("not the password");
    await press("Sign in");
    await expect(page.getByRole("alert")).toContainText("don't open staff sign-in");
    await page.getByRole("textbox", { name: "Your password" }).fill(password);
    await press("Sign in");
    await at("set-up");
    await expect(page.getByText("Welcome to Ruken staff, Dana")).toBeVisible();
    await expect(page.getByRole("img", { name: "A picture to scan with your code app" })).toHaveAttribute("data-state", "ready");
    await checkPage(page);
    await press("Type a code instead");
    const secret = fromBase32((await page.locator("code").innerText()).replace(/\s/g, ""))!;
    await numbers.fill(String((Number(await shown(secret)) + 1) % 1_000_000).padStart(6, "0"));
    await press("Done");
    await expect(page.getByRole("alert")).toContainText("Those numbers didn't work.");
    await expect(numbers).toBeFocused();
    await numbers.fill(await shown(secret));
    await press("Done");
    await expect(page).toHaveURL("/staff/desk");
    await waitForState(page.locator(".staff"), "ready");
    expect(await db.staffMember.findUnique({ where: { userId: id }, select: { job: true, endedAt: true } })).toEqual({ job: "checker", endedAt: null });
    expect(await lines()).toEqual(["sign_in.set_up"]);
    const [cookie] = (await page.context().cookies()).filter(({ name }) => name === "rk_staff");
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: "Strict", path: "/" });
  } finally { await finish(); }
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
    for (let i = 0; i < 8 && !await numbers.evaluate(el => el === document.activeElement); i++) await page.keyboard.press(tabKey(page));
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
  } finally { await finish(); }
});

test("wrong numbers say so and too many lock", async ({ page }, info) => {
  const { db, id, at, press, numbers, lines, finish } = await person(page, info, "854");
  try {
    await putOnStaff(db, id, "checker");
    await openApp(page, door);
    for (let i = 0; i < 4; i++) {
      await numbers.fill(await wrong());
      await press("Sign in");
      await at("wrong");
      await expect(page.getByRole("alert")).toHaveText("Those numbers didn't work. They change every 30 seconds, so type the new ones.");
      await expect(numbers).toHaveValue("");
    }
    await checkPage(page);
    await numbers.fill(await wrong());
    await press("Sign in");
    await at("locked");
    await expect(page.getByRole("heading", { name: "Too many tries" })).toBeVisible();
    await checkPage(page);
    await page.reload();
    await waitForState(pageRoot(page), "ready");
    await at("locked");
    expect(await lines()).toEqual(["sign_in.locked", ...Array(4).fill("sign_in.wrong_code")]);
    expect(await db.staffSession.count({ where: { userId: id } })).toBe(0);
  } finally { await finish(); }
});

test("a lost phone asks a Lead", async ({ page }, info) => {
  const { db, id, at, press, lines, finish } = await person(page, info, "855");
  const lead = await db.user.create({ data: { name: "Lead", email: id + "-lead@test.ruken.invalid" } });
  try {
    await putOnStaff(db, id, "checker");
    await putOnStaff(db, lead.id, "lead", false);
    await openApp(page, door);
    await at("code");
    await press("Lost your phone?");
    await at("lost");
    const card = page.getByRole("dialog", { name: "Lost your phone?" });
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
