import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { endOwner, passAsOwner, passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

type Job = Parameters<typeof passStaffDoor>[4];
const rooms = (page: Page) => page.getByRole("navigation", { name: "Rooms" });
const button = (page: Page) => page.getByRole("button", { name: "Rooms", exact: true });
/** The list always shows from 1000 px. */
const wide = (page: Page) => page.viewportSize()!.width >= 1000;

async function person(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area),
    { db, id } = account;
  const { id: sessionId } = await db.session.findFirstOrThrow({ where: { userId: id } });
  const context = page.context(),
    mine = await context.cookies(),
    ownerSession = crypto.randomUUID();
  return {
    ...account,
    async as(job: Job, role: "curator" | "support" | "finance" | "head_curator" | "owner") {
      if (job === "owner") return passAsOwner(db, context, ownerSession);
      // WebKit keeps an httpOnly cookie when one that is not comes after it, so the Owner's goes first.
      await context.clearCookies({ name: "rk_session" });
      await context.addCookies(mine);
      await takeOffStaff(db, id);
      await db.staffAssignment.create({ data: { userId: id, role } });
      await passStaffDoor(db, context, id, { id: sessionId }, job);
    },
    async finish() {
      await endOwner(db, ownerSession);
      await takeOffStaff(db, id);
      await account.finish();
    },
  };
}

test("each job sees only its rooms", async ({ page }, info) => {
  const { as, finish } = await person(page, info, "859");
  const cases = [
      "Look up",
      "To check",
      "Held payouts",
      "Reports",
      "Held",
      "Safety",
      "Our AI",
      "How we do it",
      "Record",
    ],
    leads = [
      "Look up",
      "To check",
      "Letters",
      "Help",
      "Money",
      "Held payouts",
      "Reports",
      "Held",
      "Safety",
      "Set up",
      "Our AI",
      "Staff",
      "How we do it",
      "Record",
    ],
    look = ["Look up", "Help", "How we do it", "Record"],
    own = ["How we do it", "Record"];
  const paths = {
    "Look up": "/staff/find",
    Owner: "/staff/owner",
    Numbers: "/staff/numbers",
    "To check": "/staff/games",
    Letters: "/staff/letters",
    Help: "/staff/help",
    Money: "/staff/money",
    "Held payouts": "/staff/money-held",
    Reports: "/staff/reports",
    Held: "/staff/held",
    Safety: "/staff/safety",
    "Set up": "/staff/set-up",
    "Our AI": "/staff/ai",
    Staff: "/staff/people",
    "How we do it": "/staff/how",
    Record: "/staff/record",
    "Child safety": "/staff/child-safety",
  };
  // Child safety is the Owner's alone. Other journeys lock things meanwhile, and one with no report yet moves the room to the
  // top and says so under its name, so only its place is left out here.
  const named = async (links: Locator) => (await links.allInnerTexts()).map(text => text.split("\n")[0]!);
  const others = (names: string[]) => names.filter(name => name !== "Child safety");
  try {
    for (const [job, role, said, open] of [
      ["owner", "owner", "Owner", ["Look up", "Owner", "Numbers", ...leads.slice(1), "Child safety"]],
      ["lead", "head_curator", "Lead", leads],
      ["checker", "curator", "Checker", cases],
      ["help", "support", "Help", look],
      ["money", "finance", "Money", ["Look up", "Help", "Money", "Held payouts", ...own]],
      ["read_only", "support", "Read only", ["Money", ...own]],
    ] as const) {
      await as(job, role);
      await openApp(page, "/staff");
      await expect(page).toHaveURL("/staff/desk");
      const desk = page.locator('[data-staff-room="desk"]');
      await waitForState(desk, "ready");
      await expect(desk).toContainText(said + " · ");
      await expect(desk.getByRole("heading", { level: 1 })).toHaveText(/^Good (morning|afternoon|evening), /);
      // What waits and the refunds that wait for a yes are beside the rooms, each with its own link. A wide window has the rooms on the left alone.
      const tiles = await named(desk.locator(".tile", { hasText: "Rooms" }).first().getByRole("link"));
      expect([others(tiles), tiles.includes("Child safety")]).toEqual(
        wide(page) ? [[], false] : [others([...open]), job === "owner"],
      );
      if (!wide(page)) await button(page).click();
      const listed = await named(rooms(page).getByRole("link"));
      expect([others(listed), listed.length]).toEqual([["Desk", ...others([...open])], open.length + 1]);
      await expect(rooms(page).getByRole("link", { name: "Desk" })).toHaveAttribute("aria-current", "page");
      // What the list leaves out is shut as well.
      for (const [room, path] of Object.entries(paths))
        expect((await page.request.get(path)).status(), job + " " + path).toBe(
          (open as readonly string[]).includes(room) ? 200 : 404,
        );
      await checkPage(page);
    }
  } finally {
    await finish();
  }
});

test("the room list opens on a phone", async ({ page }, info) => {
  const { as, finish } = await person(page, info, "857");
  try {
    await as("checker", "curator");
    await plugInPad(page);
    await openApp(page, "/staff/desk");
    // What other journeys left waiting is said after a room's name.
    const link = (name: string) => rooms(page).getByRole("link", { name: new RegExp(`^${name}(, \\d+ waiting)?$`) });
    const back = page.getByRole("button", { name: "Back", exact: true });
    if (wide(page)) {
      // It is there already, with no button to open it.
      await expect(button(page)).toHaveCount(0);
      await link("Reports").click();
      await expect(page).toHaveURL("/staff/reports");
      await expect(link("Reports")).toHaveAttribute("aria-current", "page");
      // The list says where they are and is the way back, so the row over the room says neither.
      await expect(page.getByRole("heading", { name: "Reports", level: 1 })).toHaveCount(1);
      await expect(page.locator("header.top .title")).toBeHidden();
      await expect(back).toHaveCount(0);
      await openApp(page, "/staff/games/test-waiting");
      await expect(page.locator("header.top .title")).toBeVisible();
      await back.click();
      await expect(page).toHaveURL("/staff/reports");
      return;
    }
    await expect(rooms(page)).toHaveCount(0);
    // Keys alone.
    for (let i = 0; i < 8 && !(await button(page).evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await page.keyboard.press("Enter");
    await waitForState(rooms(page), "open");
    await expect(link("Desk")).toBeFocused();
    await checkPage(page);
    await page.keyboard.press("Escape");
    await expect(rooms(page)).toHaveCount(0);
    await expect(button(page)).toBeFocused();
    // The pad opens it, goes down it and through, and its Back closes it.
    await pressPad(page, PAD.a);
    await waitForState(rooms(page), "open");
    await pressPad(page, PAD.b);
    await expect(button(page)).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(link("Desk")).toBeFocused();
    await pressPad(page, PAD.rt);
    await expect(link("Look up")).toBeFocused();
    await pressPad(page, PAD.rt);
    await expect(link("To check")).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(page).toHaveURL("/staff/games");
    await waitForState(page.locator('[data-staff-room="games"]'), "ready");
    await expect(rooms(page)).toHaveCount(0);
    // A press beside the list closes it, and so does its own button.
    const { width, height } = page.viewportSize()!;
    await button(page).click();
    await waitForState(rooms(page), "open");
    await page.mouse.click(width - 4, height / 2);
    await expect(rooms(page)).toHaveCount(0);
    await button(page).click();
    await rooms(page).getByRole("button", { name: "Close" }).click();
    await expect(rooms(page)).toHaveCount(0);
    // Turned wide while open, the list stays and the page behind it is free again. Back goes, as the list does its work.
    await expect(back).toBeVisible();
    await button(page).click();
    await waitForState(rooms(page), "open");
    await page.setViewportSize({ width: 1180, height: 820 });
    await waitForState(rooms(page), "closed");
    await expect(back).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Language" })).toBeVisible();
  } finally {
    await finish();
  }
});

test("Back goes to the page you came from, and each room names its tab", async ({ page }, info) => {
  const { as, finish } = await person(page, info, "856");
  const back = (on: Page) => on.getByRole("button", { name: "Back", exact: true }),
    asks = "/staff/reports/look-again";
  try {
    await as("lead", "head_curator");
    for (const [path, title] of [
      ["/staff/desk", "Desk"],
      ["/staff/set-up", "Set up"],
      ["/staff/safety", "Safety"],
      [asks, "Reports"],
    ] as const) {
      await openApp(page, path);
      await expect(page).toHaveTitle(title + " - Ruken staff");
    }
    // Look again is under Reports, and was opened from Safety.
    await back(page).click();
    await expect(page).toHaveURL("/staff/safety");
    await expect(page).toHaveTitle("Safety - Ruken staff");
    // In a new tab nothing came before it, and a page for members is not staff's to go back to.
    const tab = await page.context().newPage();
    for (const first of [[], ["/privacy"]]) {
      for (const path of [...first, asks]) await openApp(tab, path);
      await back(tab).click();
      await expect(tab).toHaveURL("/staff/reports");
    }
    await tab.close();
  } finally {
    await finish();
  }
});

test("signing out from the room list shuts the staff door", async ({ page }, info) => {
  const { db, id, as, finish } = await person(page, info, "858");
  try {
    await as("lead", "head_curator");
    await openApp(page, "/staff/desk");
    const me = async () => {
      if (!wide(page)) await button(page).click();
      await rooms(page).getByRole("button", { name: /Lead/ }).click();
      await pageHasSettled(page, "dialog[open]");
    };
    await me();
    const card = page.getByRole("dialog", { name: "You" });
    await expect(card).toContainText("Lead · signed in with your code app");
    await checkPage(page);
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    await expect(wide(page) ? rooms(page).getByRole("button", { name: /Lead/ }) : button(page)).toBeFocused();
    await me();
    // A press that never arrives says so, and signs nobody out.
    await page.route("**/staff/sign-in?/sign-out", route => route.abort(), { times: 1 });
    await card.getByRole("button", { name: "Sign out" }).click();
    await waitForState(page.locator("[data-staff-me]"), "failed");
    expect((await page.request.get("/staff/desk")).status()).toBe(200);
    await card.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL("/staff/sign-in");
    await expect(page.locator("[data-staff-shell]")).toHaveCount(0);
    expect(await db.staffSession.count({ where: { userId: id, endedAt: null } })).toBe(0);
    expect((await page.request.get("/staff/desk", { maxRedirects: 0 })).status()).toBe(303);
  } finally {
    await finish();
  }
});
