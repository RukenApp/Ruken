import { expect, test } from "@playwright/test";
import { player } from "../../support/feed-actions.ts";
import { layoutProblems } from "../../support/layout.ts";
import { openApp } from "../../support/phone.ts";
import { passStaffDoor, takeOffStaff } from "../../support/staff.ts";
import { waitForState } from "../../support/wait.ts";
import { actor, gameId, member } from "./member.ts";

test("a reporter hears what was decided", async ({ page, browser, baseURL }, info) => {
  const { db, userId, posted, screen, finish } = await member(page, info, "845");
  const moderator = await browser.newPage({ baseURL });
  const staff = await player(moderator, info, "846");
  const talk = await db.talk.create({
    data: { gameId, userId: actor, title: "Secret jump", ...posted },
    include: { user: true, game: true },
  });
  const headers = () => ({ origin: baseURL!, "Idempotency-Key": crypto.randomUUID() });
  try {
    const sent = await page.request.put("/api/talks/" + talk.id + "/report", {
      headers: headers(),
      data: { reason: "hateful", note: null },
    });
    expect(sent.status()).toBe(200);
    expect(await sent.text()).not.toContain(userId);
    await db.staffAssignment.create({ data: { userId: staff.id, role: "moderator" } });
    await passStaffDoor(db, moderator.context(), staff.id, { id: staff.sessionId });
    const decided = await moderator.request.post("/api/staff/posts/talk/" + talk.id, {
      headers: headers(),
      data: { action: "take-down", reason: "hateful", version: talk.changedAt.toISOString() },
    });
    expect(decided.status()).toBe(200);
    expect(await decided.text()).not.toContain(userId);
    await openApp(page, "/me");
    const bell = page.getByRole("button", { name: "Inbox, 1 new", exact: true });
    await expect(bell.locator("[data-state=inbox]")).toBeVisible();
    const seen = page.waitForResponse("**/api/inbox/seen");
    await bell.click();
    await expect(page).toHaveURL("/inbox");
    await waitForState(screen, "ready");
    expect((await seen).status()).toBe(204);
    const row = screen.getByRole("listitem").filter({ hasText: "We looked at your report" });
    await expect(row).toContainText("The talk you reported was taken down. Thank you.");
    for (const value of [talk.title, talk.game.name, talk.user.name]) await expect(row).not.toContainText(value);
    expect(await row.evaluate(el => el.tabIndex)).toBe(-1);
    await expect(row.locator('a,button,[role=link],[role=button],[tabindex]:not([tabindex="-1"])')).toHaveCount(0);
    expect(await layoutProblems(page)).toEqual([]);
    if (process.env.AXE_PATH) {
      await page.addScriptTag({ path: process.env.AXE_PATH });
      const violations = await page.evaluate(async () => {
        const { axe } = window as unknown as {
          axe: { run(options: { runOnly: string[] }): Promise<{ violations: unknown[] }> };
        };
        return (await axe.run({ runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] })).violations;
      });
      expect(violations).toEqual([]);
    }
  } finally {
    await db.talk.delete({ where: { id: talk.id } });
    await takeOffStaff(db, staff.id);
    await db.reportOutcome.deleteMany({ where: { userId } });
    await staff.finish();
    await moderator.close();
    await finish();
  }
});
