import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { PAD, plugInPad, pressPad } from "../../support/pad.ts";
import { openApp, tabKey } from "../../support/phone.ts";
import { settingsFixture } from "../../support/settings.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

// A line is never deleted, and every journey writes to the same record, so each test finds its own lines by the name of
// a game only it has.
async function fixture(page: Page, info: TestInfo, area: string) {
  const account = await settingsFixture(page, info, area),
    { db, id, sessionId } = account;
  await db.user.update({ where: { id }, data: { name: "Theo" } });
  const letters = Array.from(
    crypto.getRandomValues(new Uint8Array(10)),
    n => "abcdefghijklmnopqrstuvwxyz234567"[n % 32],
  ).join("");
  const slug = "record-" + letters,
    name = "Tide " + letters,
    at = new Date();
  const game = await db.game.create({
    data: {
      publicId: letters,
      slug,
      name,
      makerUserId: "seed-maker-pixel",
      oneLine: "Catch the wave.",
      ageRating: "age_7",
      repoFullName: "example/waves",
      playsOn: "computer_only",
      state: "waiting",
      pendingSince: at,
    },
  });
  await db.gamePull.create({
    data: {
      id: slug,
      gameId: game.id,
      pulledAt: at,
      commitSha: "a".repeat(40),
      fileCount: 1,
      totalBytes: 288,
      connectHosts: [],
      files: { create: { path: "index.html", bytes: 288, contentType: "text/html" } },
      scan: { create: { flags: [], outsideHosts: [], saidOffline: true, scannedAt: at } },
    },
  });
  await db.game.update({ where: { id: game.id }, data: { pendingPullId: slug, changedAt: at } });
  const room = page.locator('[data-staff-room="record"]');
  return {
    db,
    id,
    slug,
    name,
    room,
    row: (words: string) => room.getByRole("listitem").filter({ hasText: words }),
    line: (more: object) =>
      db.staffRecord.create({
        data: {
          at: new Date(),
          actor: "person",
          actorId: id,
          job: "checker",
          action: "game.let_in",
          room: "games",
          subjectKind: "game",
          subjectId: game.id,
          ...more,
        },
      }),
    /** Works as a Checker. With the Record's tick they see every line, and no journey beside this one meets a new Lead or Owner. */
    async checks(seesAll: boolean) {
      await passStaffDoor(db, page.context(), id, { id: sessionId }, "checker");
      if (seesAll) await db.staffTick.create({ data: { userId: id, room: "record", givenById: id, givenAt: at } });
    },
    async search(words: string) {
      await room.getByRole("searchbox").fill(words);
      await room.getByRole("searchbox").press("Enter");
    },
    async finish() {
      await db.game.update({
        where: { id: game.id },
        data: { state: "thrown_away", livePullId: null, pendingSince: null, pendingPullId: null },
      });
      await db.staffTick.deleteMany({ where: { userId: id } });
      await takeOffStaff(db, id);
      // A decision on a game is kept, and so is who made it. The account stays, with no session and no number.
      await db.session.deleteMany({ where: { userId: id } });
      await db.user.update({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
      await account.cleanup();
    },
  };
}

test("every press shows in the Record", async ({ page }, info) => {
  const { checks, search, row, room, line, slug, name, finish } = await fixture(page, info, "868");
  try {
    await checks(true);
    await openApp(page, "/staff/games/" + slug);
    await page.getByRole("button", { name: "Send it back" }).click();
    const card = page.getByRole("dialog");
    await card.getByRole("switch", { name: "Name", exact: true }).click();
    await card.getByRole("radio", { name: "It's rude." }).click();
    await card.getByRole("button", { name: "Send it back" }).click();
    await waitForState(page.locator(".staff"), "decided");
    await line({ actor: "ai", actorId: null, job: null, action: "game.look" });
    await line({ action: "sign_in", room: "sign_in", subjectKind: null, subjectId: null });

    await plugInPad(page);
    await openApp(page, "/staff/record");
    await waitForState(room, "ready");
    // Other people's lines can fill the first page, so the game's own are found by its name.
    await search(name);
    await expect(row("")).toHaveCount(2);
    await expect(row(`Theo sent ${name} back`)).toContainText("Reason: It's rude (Name) · Checker · To check");
    await expect(row(`Our AI opened ${name} to play it`)).toHaveCount(1);
    await checkPage(page);
    // The pad picks a filter, and the lines follow it.
    const chip = (label: string) => room.getByRole("radio", { name: label, exact: true });
    for (let i = 0; i < 40 && !(await chip("Everything").evaluate(el => el === document.activeElement)); i++)
      await page.keyboard.press(tabKey(page));
    await expect(chip("Everything")).toBeFocused();
    await pressPad(page, PAD.right);
    await expect(chip("What staff did")).toBeFocused();
    await pressPad(page, PAD.a);
    await expect(chip("What staff did")).toBeChecked();
    await expect(row("")).toHaveCount(1);
    await expect(row(`Theo sent ${name} back`)).toHaveCount(1);
    await chip("Our AI").click();
    await expect(row("Our AI opened")).toHaveCount(1);
    await expect(row("")).toHaveCount(1);
    await room.getByRole("searchbox").fill("");
    await chip("Sign-ins").click();
    await expect(row("Theo signed in").first()).toContainText("Staff sign-in");
    await expect(row(name)).toHaveCount(0);
    await chip("Our AI").click();
    await search("no such thing " + slug);
    await waitForState(room, "empty");
    await expect(
      room.getByRole("status").filter({ hasText: "No lines for that. Type a staff member's name" }),
    ).toBeVisible();
    await checkPage(page);
    // An answer that never comes says so, and Try again asks for the same thing.
    await page.route("**/api/staff/record*", route => route.abort(), { times: 1 });
    await search(name);
    await waitForState(room, "failed");
    await room.getByRole("button", { name: "Try again" }).click();
    await waitForState(room, "ready");
    await expect(row("")).toHaveCount(1);
  } finally {
    await finish();
  }
});

test("a Checker sees only their own lines", async ({ page }, info) => {
  const { checks, search, row, room, line, name, finish } = await fixture(page, info, "869");
  try {
    await checks(false);
    await line({ actorId: "seed-staff-owner", job: "owner", action: "game.take_down" });
    for (let n = 0; n < 51; n++) await line({});
    await openApp(page, "/staff/record");
    await waitForState(room, "ready");
    await expect(room).toContainText("These are your own lines.");
    await expect(room.getByRole("radio")).toHaveCount(0);
    await expect(row("")).toHaveCount(50);
    await room.getByRole("button", { name: "Show older" }).click();
    await expect(row(`Theo let ${name} in`)).toHaveCount(51);
    await expect(row("")).toHaveCount(51);
    await checkPage(page);
    // Neither the search nor the address behind it hands out somebody else's line.
    await search("take down");
    await waitForState(room, "empty");
    const answer = await page.request.get("/api/staff/record?show=presses", {
      headers: { "staff-search": encodeURIComponent(name) },
    });
    expect(await answer.text()).not.toContain("game.take_down");
  } finally {
    await finish();
  }
});

test("the focus stays with the lines when a control goes away", async ({ page }, info) => {
  const { checks, row, room, line, name, finish } = await fixture(page, info, "871");
  try {
    await checks(false);
    // The newest is written last, so line 0 is the first one on the second page.
    for (let n = 0; n < 51; n++) await line({ at: new Date(Date.now() - 60_000 + n * 1000), why: "Number " + n });
    await openApp(page, "/staff/record");
    await waitForState(room, "ready");
    const lose = () => page.route("**/api/staff/record*", route => route.abort(), { times: 1 });
    const again = room.getByRole("button", { name: "Try again" }),
      box = room.getByRole("searchbox");
    await lose();
    await room.getByRole("button", { name: "Show older" }).focus();
    await page.keyboard.press("Enter");
    await waitForState(room, "more-failed");
    await expect(again).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(row("")).toHaveCount(51);
    await expect(row("Number 0 ")).toBeFocused();
    await expect(row("Number 0 ")).toBeInViewport();
    // Clear goes when it is pressed. A search that fails has a Try again, which goes too.
    await box.fill(name);
    await box.press("Enter");
    await waitForState(room, "ready");
    await lose();
    await room.getByRole("button", { name: "Clear" }).focus();
    await page.keyboard.press("Enter");
    await expect(box).toBeFocused();
    await expect(box).toHaveValue("");
    await waitForState(room, "failed");
    await expect(box).toBeFocused();
    await lose();
    await again.focus();
    await page.keyboard.press("Enter");
    await expect(again).toBeFocused();
    await page.keyboard.press("Enter");
    await waitForState(room, "ready");
    await expect(room.getByRole("heading", { level: 2 }).first()).toBeFocused();
    // A search that finds nothing after a failure says so where the focus is.
    await lose();
    await box.fill("no such thing");
    await waitForState(room, "failed");
    await again.focus();
    await page.keyboard.press("Enter");
    await waitForState(room, "empty");
    await expect(room.getByRole("status").filter({ hasText: "You have no lines for that." })).toBeFocused();
  } finally {
    await finish();
  }
});

test("the Record saves as a file", async ({ page }, info) => {
  const { db, id, checks, search, row, room, line, name, finish } = await fixture(page, info, "870");
  try {
    await checks(true);
    await line({ action: "game.take_down", why: '=1+1, "copied"' });
    await line({});
    await openApp(page, "/staff/record");
    await waitForState(room, "ready");
    await search(name);
    await expect(row("")).toHaveCount(2);
    const save = room.getByRole("button", { name: "Save as a file" });
    // A press that never arrives saves nothing and says so.
    await page.route("**/api/staff/record", route => route.abort(), { times: 1 });
    await save.click();
    await waitForState(room, "nogo");
    expect(await db.staffRecord.count({ where: { actorId: id, action: "record.save" } })).toBe(0);
    const download = page.waitForEvent("download");
    await save.click();
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/^record-\d{4}-\d\d-\d\d\.csv$/);
    await expect(room).toContainText(`File saved: ${file.suggestedFilename()}.`);
    const rows = (await readFile(await file.path(), "utf8")).trim().split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain(`"Theo let ${name} in"`);
    expect(rows[2]).toContain(`"'=1+1, ""copied"""`);
    await checkPage(page);
    expect(
      await db.staffRecord.findMany({
        where: { actorId: id, action: "record.save" },
        select: { room: true, detail: true },
      }),
    ).toEqual([{ room: "record", detail: { lines: 2, searched: true } }]);
    await search("save");
    await expect(row("Theo saved the record as a file").first()).toBeVisible();
  } finally {
    await finish();
  }
});
