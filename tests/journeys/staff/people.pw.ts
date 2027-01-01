import { expect, test, type Locator, type Page, type TestInfo } from "@playwright/test";
import { makeSignature } from "better-auth/crypto";
import type { StaffJob } from "../../../src/features/staff/jobs.ts";
import { secret } from "../../support/accounts.ts";
import { PAD, padReachesEverything, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { cardGivesFocusBack, typeNumbers, passStaffDoor, putOnStaff, takeOffStaff } from "../../support/staff.ts";
import { pageHasSettled, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

const room = (page: Page) => page.locator('[data-staff-room="people"]');
const press = (page: Page | Locator, name: string) => page.getByRole("button", { name, exact: true });
const card = (page: Page) => page.getByRole("dialog");
const ready = (page: Page) => waitForState(room(page), "ready");

/** Someone who runs the team, and a member with an address for them to add. */
async function team(page: Page, info: TestInfo, area: string, job: "owner" | "lead") {
  const staff = await settingsFixture(page, info, area),
    { db } = staff,
    context = page.context();
  const mark = crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 12)
    .replace(/\d/g, digit => "ghijklmnop"[Number(digit)]!);
  // Real accounts have ids of this shape, and the seeded ones don't.
  const member = "k" + mark.padEnd(23, "0"),
    name = "Kai " + mark,
    handle = "kai" + mark,
    sessionId = crypto.randomUUID();
  await db.user.create({
    data: { id: member, name, email: member + "@test.ruken.invalid", makerPage: { create: { handle, name } } },
  });
  if (job === "lead") await passStaffDoor(db, context, staff.id, { id: staff.sessionId }, job);
  else {
    // There is one Owner at a time, so the journeys share the seeded one, each with a sign-in of its own.
    const userId = "seed-staff-owner",
      token = crypto.randomUUID();
    await db.session.create({ data: { id: sessionId, userId, token, expiresAt: new Date(Date.now() + 3600_000) } });
    await context.clearCookies({ name: "rk_session" });
    await context.addCookies([
      {
        name: "rk_session",
        url: "http://localhost:4173",
        httpOnly: true,
        value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
      },
    ]);
    await passStaffDoor(db, context, userId, { id: sessionId }, job);
  }
  return {
    db,
    member,
    name,
    handle,
    id: job === "lead" ? staff.id : "seed-staff-owner",
    lines: async () =>
      (
        await db.staffRecord.findMany({
          where: { subjectId: member, room: "people" },
          orderBy: [{ at: "asc" }, { id: "asc" }],
        })
      ).map(({ action, why }) => (why ? `${action} ${why}` : action)),
    roles: async () =>
      (await db.staffAssignment.findMany({ where: { userId: member } })).map(({ role }) => role as string).sort(),
    onStaff: (as: StaffJob) => putOnStaff(db, member, as),
    async finish() {
      await db.staffTick.deleteMany({ where: { userId: member } });
      await takeOffStaff(db, member);
      await db.makerPage.deleteMany({ where: { userId: member } });
      await db.user.deleteMany({ where: { id: member } });
      await db.staffSession.deleteMany({ where: { memberSessionId: sessionId } });
      await db.session.deleteMany({ where: { id: sessionId } });
      if (job === "lead") await takeOffStaff(db, staff.id);
      await db.commandReceipt.deleteMany({ where: { userId: staff.id } });
      await staff.finish();
    },
  };
}

test("the owner adds someone to staff and changes what they can do", async ({ page }, info) => {
  const { db, id, member, name, handle, lines, roles, finish } = await team(page, info, "861", "owner");
  try {
    await openApp(page, "/staff/people");
    await ready(page);
    await expect(room(page)).toContainText("(you)");
    await checkPage(page);
    await cardGivesFocusBack(page, "Add someone");
    // Keys alone, from the page to the address.
    await press(page, "Add someone").focus();
    await page.keyboard.press("Enter");
    await pageHasSettled(page, "dialog[open]");
    const box = card(page).getByRole("textbox", { name: "Their ruken.io address" }),
      go = press(card(page), "Add them");
    for (let i = 0; i < 8 && !(await box.evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await page.keyboard.type("nobody-" + handle);
    await waitForState(page.locator("[data-add-person]"), "none");
    await expect(card(page)).toContainText("No one has that address.");
    await checkPage(page);
    await expect(go).toBeDisabled();
    await box.fill("https://ruken.io/@" + handle.toUpperCase());
    await waitForState(page.locator("[data-add-person]"), "found");
    await expect(card(page)).toContainText(name);
    await expect(go).toBeDisabled();
    await card(page).getByRole("radio", { name: /^Help/ }).click();
    await expect(go).toBeDisabled();
    await checkPage(page);
    await typeNumbers(db, page, id);
    // The press arrives and its answer is lost: pressing again adds them once.
    await page.route(
      "**/api/staff/people",
      async route => {
        await route.fetch();
        await route.abort();
      },
      { times: 1 },
    );
    await go.click();
    await expect(card(page).getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
    await go.click();
    await expect(card(page)).toHaveCount(0);
    await expect(page.getByText(name + " is on staff.")).toBeVisible();
    await expect(press(page, "Add someone")).toBeFocused();
    expect([await lines(), await roles()]).toEqual([["staff.add"], ["support"]]);

    // Their row opens their page.
    const row = page.getByRole("link", { name: new RegExp(name) });
    await expect(row).toContainText("Help · first week · Hasn't set up a code app yet");
    await row.click();
    await expect(page).toHaveURL("/staff/people/" + member);
    await ready(page);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    await expect(room(page)).toContainText("Part of the job");
    await checkPage(page);

    // A tick asks first, and stays off until the yes.
    const tick = page.getByRole("switch", { name: /^To check/ });
    await tick.click();
    await waitForState(room(page), "asking");
    await expect(card(page)).toContainText(`Tick "To check" for ${name}?`);
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await page.keyboard.press("Escape");
    await expect(tick).toBeFocused();
    await expect(tick).not.toBeChecked();
    expect(await roles()).toEqual(["support"]);
    await tick.click();
    await typeNumbers(db, page, id);
    await press(card(page), "Yes, tick it").click();
    await expect(tick).toBeChecked();
    await expect(tick).toBeFocused();
    await expect(tick).toContainText("Ticked by");
    expect(await roles()).toEqual(["curator", "support"]);
    // Taking it away is one press.
    await tick.click();
    await expect(tick).not.toBeChecked();
    await expect(tick).toBeFocused();
    expect(await roles()).toEqual(["support"]);

    // A new job takes the place of the old one.
    await cardGivesFocusBack(page, "Change job");
    await press(page, "Change job").click();
    await expect(card(page).getByRole("radio", { name: /^Help/ })).toBeDisabled();
    await card(page)
      .getByRole("radio", { name: /^Checker/ })
      .click();
    await typeNumbers(db, page, id);
    await press(card(page), `Make ${name} Checker`).click();
    await expect(page.getByText(`${name} is Checker now.`)).toBeVisible();
    await expect(press(page, "Change job")).toBeFocused();
    expect([await lines(), await roles()]).toEqual([
      ["staff.add", "staff.tick", "staff.untick", "staff.job"],
      ["curator"],
    ]);
    expect((await db.staffMember.findUniqueOrThrow({ where: { userId: member } })).job).toBe("checker");
    // The Record says which job. Other people's lines can fill the first page, so this person's are found by their address.
    await openApp(page, "/staff/record");
    const record = page.locator('[data-staff-room="record"]');
    await waitForState(record, "ready");
    await record.getByRole("searchbox").fill("@" + handle);
    await expect(record).toContainText(`changed the job of ${name}: Checker`);
  } finally {
    await finish();
  }
});

test("a Lead pauses someone, resets their code app and takes them off, with a gamepad", async ({ page }, info) => {
  const { db, id, member, name, onStaff, lines, roles, finish } = await team(page, info, "862", "lead");
  /** Presses A on a control with the pad's focus on it, scrolled clear as the pad's own moves leave it. */
  const pad = async (control: Locator) => {
    await control.focus();
    await control.evaluate(one => one.scrollIntoView({ block: "nearest" }));
    await pressPad(page, PAD.a);
  };
  try {
    await onStaff("help");
    await plugInPad(page);
    await openApp(page, "/staff/people/" + member);
    await ready(page);
    await pageHasSettled(page);
    await padReachesEverything(page);

    // A why is asked for, and nothing happens without one.
    await pad(press(page, "Pause for now"));
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await padReachesEverything(page);
    await press(card(page), "Pause " + name).click();
    await expect(card(page)).toContainText("Say why first.");
    await card(page).getByRole("textbox").fill("Away until May");
    await press(card(page), "Pause " + name).click();
    await expect(page.getByText(`${name} is paused and can't sign in.`)).toBeVisible();
    // Pause went, so the focus is on what took its place.
    await expect(press(page, "Let them back in")).toBeFocused();
    await expect(room(page)).toContainText("Paused since");
    await page.evaluate(() => scrollTo(0, 0));
    await checkPage(page);
    // One that never arrives says so, and the same button tries again.
    await page.route("**/api/staff/people/*", route => route.abort(), { times: 1 });
    // The gamepad presses only what is on the screen, and the check above left the page at its top.
    await pad(press(page, "Let them back in"));
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await padReachesEverything(page);
    await typeNumbers(db, page, id);
    const back = press(card(page), `Let ${name} back in`);
    await back.click();
    await expect(card(page).getByRole("alert")).toHaveText("We couldn’t confirm your decision. Try again.");
    await back.click();
    await expect(press(page, "Pause for now")).toBeFocused();

    await pad(press(page, "They lost their phone"));
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await typeNumbers(db, page, id);
    await press(card(page), "Reset their code app").click();
    await expect(room(page)).toContainText("Hasn't set up a code app yet");
    await expect(press(page, "They lost their phone")).toHaveCount(0);
    await expect(press(page, "Pause for now")).toBeFocused();

    // Someone else changed them meanwhile, so what is on the screen is old.
    await db.staffMember.update({ where: { userId: member }, data: { job: "money" } });
    await pad(press(page, "Take off staff"));
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await padReachesEverything(page);
    const off = press(card(page), `Take ${name} off`);
    await expect(off).toBeDisabled();
    await card(page).getByRole("radio", { name: "Left" }).click();
    await off.click();
    // The page behind the card is theirs as it is now, so the next press goes through.
    await expect(card(page)).toHaveCount(0);
    await expect(page.getByText("Someone changed this while you had it open.")).toBeVisible();
    await expect(room(page)).toContainText("Money · ");
    await expect(press(page, "Take off staff")).toBeFocused();
    expect(await roles()).toEqual(["support"]);
    await press(page, "Take off staff").click();
    await card(page).getByRole("radio", { name: "Something else" }).click();
    // The box it asks for comes into sight, under a list that can fill the card.
    await expect(card(page).getByRole("textbox")).toBeInViewport({ ratio: 0.9 });
    await card(page).getByRole("textbox").fill("Found a new job");
    await off.click();
    await expect(page.getByText(`${name} is off staff.`)).toBeVisible();
    await expect(press(page, "Put them back")).toBeFocused();
    await expect(room(page)).toContainText('"Found a new job"');
    await expect(page.getByRole("switch")).toHaveCount(0);
    await page.evaluate(() => scrollTo(0, 0));
    await checkPage(page);
    expect(await roles()).toEqual([]);
    await pad(press(page, "Put them back"));
    await pageHasSettled(page, "dialog[open]");
    await checkPage(page);
    await typeNumbers(db, page, id);
    await press(card(page), `Put ${name} back`).click();
    await expect(press(page, "Pause for now")).toBeFocused();
    await expect(press(page, "Pause for now")).toBeInViewport({ ratio: 1 });
    expect(await roles()).toEqual(["finance"]);
    expect(await lines()).toEqual([
      "staff.pause Away until May",
      "staff.let_back",
      "staff.reset",
      "staff.end Found a new job",
      "staff.put_back",
    ]);
  } finally {
    await finish();
  }
});

test("a Lead can't change another Lead, and can't make one", async ({ page }, info) => {
  const { db, member, name, onStaff, finish } = await team(page, info, "863", "lead");
  try {
    await onStaff("lead");
    await openApp(page, "/staff/people/" + member);
    await ready(page);
    await expect(room(page)).toContainText("Only the owner can pause or take off a Lead.");
    await expect(room(page).locator("main").getByRole("button")).toHaveCount(0);
    await expect(page.getByRole("switch")).toHaveCount(0);
    await checkPage(page);
    // The press behind the button that isn't there is refused as well.
    const answer = await page.request.put("/api/staff/people/" + member, {
      data: { do: "reset", version: "any" },
      headers: { origin: "http://localhost:4173", "Idempotency-Key": crypto.randomUUID() },
    });
    expect([answer.status(), await answer.text()]).toEqual([404, ""]);
    expect(await db.staffCodeApp.count({ where: { userId: member } })).toBe(1);
    await openApp(page, "/staff/people");
    await ready(page);
    await expect(page.getByRole("link", { name: new RegExp(name) })).toContainText("Lead");
    await press(page, "Add someone").click();
    const lead = card(page).getByRole("radio", { name: /^Lead/ });
    await expect(lead).toBeDisabled();
    await expect(lead).toContainText("Only the owner can make a Lead");
  } finally {
    await finish();
  }
});
