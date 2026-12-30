import { expect, test } from "@playwright/test";
import { openApp } from "../../support/phone.ts";
import { waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";
import { question } from "./help.ts";

test("a playtest stops while its game is off Ruken, and goes on when the game is back", async ({
  page,
  browser,
}, info) => {
  const friend = await browser.newPage({ ...info.project.use });
  const {
    db,
    base: { gameId, userId },
    finish,
  } = await question(page, info, friend, ["766", "767"]);
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString("base64url"),
    at = new Date();
  try {
    const { slug } = await db.game.findUniqueOrThrow({ where: { id: gameId } }),
      room = page.locator("[data-playtesters]"),
      notes = friend.locator("[data-playtest]");
    const press = async (what: string, yes: string) => {
      await page.getByRole("button", { name: what, exact: true }).click();
      await page.getByRole("dialog").getByRole("button", { name: yes, exact: true }).click();
    };
    // A playtest lasts until its game comes out, and this one has no day yet.
    await db.game.update({ where: { id: gameId }, data: { releasedAt: null } });
    await db.playtestLink.create({ data: { gameId, token, madeAt: at } });
    // The invite makes them a playtester.
    await openApp(friend, "/p/" + token);
    await expect(friend).toHaveURL("/g/" + slug);
    await waitForState(notes, "picked");
    await checkPage(friend);
    await openApp(page, `/make/${slug}/playtesters`);
    await expect(room.getByText("Playing", { exact: true })).toBeVisible();

    await openApp(page, "/make/" + slug);
    await press("Take Moon Jump off Ruken", "Take it off");
    await waitForState(page.locator("#live"), "off");
    // Its room is shut, and so is the way in for whoever has the link.
    await expect(page.getByRole("link", { name: /^Playtesters/ })).toHaveCount(0);
    expect((await page.request.get(`/make/${slug}/playtesters`)).status()).toBe(404);
    await openApp(friend, "/p/" + token);
    await expect(friend.getByText(/isn't on Ruken right now/)).toBeVisible();
    await expect(notes).toHaveCount(0);
    await checkPage(friend);

    await openApp(page, "/make/" + slug);
    await press("Put it back on Ruken", "Put it back on Ruken");
    await waitForState(page.locator("#live"), "live");
    // Nobody has to be picked again.
    await openApp(friend, "/g/" + slug);
    await waitForState(notes, "picked");
    expect(await db.playtester.findMany({ where: { gameId } })).toMatchObject([{ userId, state: "in" }]);
  } finally {
    await db.playtester.deleteMany({ where: { gameId } });
    await db.playtestLink.deleteMany({ where: { gameId } });
    await finish();
    await friend.close();
  }
});
