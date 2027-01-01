// From a clip's own Play to the game, for somebody who can't play yet: which clip brought them is still known once they do.
import { expect, test, type Page, type TestInfo } from "@playwright/test";
import { hashPassword, makeSignature } from "better-auth/crypto";
import { words } from "../../../src/lib/words/en.ts";
import { words as joining } from "../../../src/lib/words/joining/en.ts";
import { accountFixture, secret } from "../../support/accounts.ts";
import { openApp } from "../../support/phone.ts";
import { playing } from "../../support/playing.ts";
import { grownUp, earlierClip } from "../../support/posts.ts";
import { waitForState } from "../../support/wait.ts";

const password = "eight123";

/** Somebody with an account and no membership, and the address that Play on a clip of this game opens. */
async function cameFrom(page: Page, info: TestInfo, area: string, slug: string) {
  const fixture = accountFixture(page, info, area),
    { db, phone } = fixture,
    id = crypto.randomUUID();
  await db.user.create({
    data: {
      id,
      name: "Dana",
      email: id + "@test.ruken.invalid",
      phoneNumber: phone,
      phoneNumberVerified: true,
      adultOn: new Date("2000-01-01"),
      accounts: { create: { providerId: "credential", accountId: id, password: await hashPassword(password) } },
    },
  });
  const game = await db.game.findUniqueOrThrow({ where: { slug }, select: { id: true, name: true } });
  const clip = await earlierClip(db, await grownUp(db), game.id),
    play = `/play/${slug}?from=${clip}`;
  const screen = page.locator("[data-join]");
  return {
    ...fixture,
    id,
    play,
    /** Joins for $0 from here, and opens the game with the Play that stands there then. */
    async joinsAndPlays(address = play) {
      const query = "?next=" + encodeURIComponent(address);
      await waitForState(screen, "pick");
      await expect(page).toHaveURL("/join" + query);
      await screen.getByRole("button", { name: joining.free, exact: true }).click();
      await waitForState(screen, "done");
      await expect(page).toHaveURL("/join/done" + query);
      const go = screen.getByRole("link", { name: joining.play(game.name) });
      await expect(go).toHaveAttribute("href", address);
      // It is kept once the game opens, and not before.
      expect(await db.playerBrought.count({ where: { playerUserId: id } })).toBe(0);
      await go.click();
      await expect(page).toHaveURL(address);
      await playing(page);
      await expect
        .poll(() => db.playerBrought.findMany({ where: { playerUserId: id }, select: { gameId: true, postId: true } }))
        .toEqual([{ gameId: game.id, postId: clip }]);
    },
    // What says who came, played and posted is kept for good, so their accounts stay, without the number and signed out.
    async cleanup() {
      await db.creatorPost.updateMany({ where: { id: clip }, data: { state: "deleted" } });
      await db.session.deleteMany({ where: { userId: id } });
      await db.user.updateMany({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
      await fixture.cleanup();
    },
  };
}

test("someone signed out opens a game from a clip, signs in, joins and plays, and the clip counts", async ({
  page,
}, info) => {
  const { play, button, state, phone, joinsAndPlays, cleanup } = await cameFrom(page, info, "605", "test-orbit-hop");
  try {
    await openApp(page, play);
    await expect(page).toHaveURL("/sign-in?next=" + encodeURIComponent(play));
    await state("signin", "blank");
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await joinsAndPlays();
  } finally {
    await cleanup();
  }
});

test("Play in the feed, signed out, keeps the clip through sign-in", async ({ page }, info) => {
  const { db, play, button, state, phone, joinsAndPlays, cleanup } = await cameFrom(
    page,
    info,
    "607",
    "test-orbit-hop",
  );
  const post = play.split("?from=")[1]!,
    fromFeed = play + "&by=feed";
  try {
    await page.route("**/media/fan/**/*.mp4*", route =>
      route.fulfill({ path: "tests/support/maker-clip.mp4", contentType: "video/mp4" }),
    );
    await openApp(page, "/c/" + post);
    await expect(page.locator(".info")).toHaveAttribute("data-post", post);
    await page.keyboard.press("Enter");
    await button(words.common.signIn).click();
    await state("signin", "blank");
    await expect(page).toHaveURL("/sign-in?next=" + encodeURIComponent(fromFeed));
    await page.getByLabel(words.field.phone, { exact: true }).fill(phone);
    await page.getByLabel(words.gettingIn.password).and(page.locator("input")).fill(password);
    await button(words.gettingIn.signIn).click();
    await joinsAndPlays(fromFeed);
    expect((await db.postDay.aggregate({ where: { postId: post }, _sum: { played: true } }))._sum.played).toBe(1);
  } finally {
    await cleanup();
  }
});

test("an adult opens an 18+ game from a clip, passes the age check, joins and plays, and the clip counts", async ({
  page,
}, info) => {
  const { db, id, play, joinsAndPlays, cleanup } = await cameFrom(page, info, "606", "test-night");
  const gate = page.locator("[data-age-check]"),
    checked = play + "&checked=1";
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  try {
    const token = crypto.randomUUID().replaceAll("-", "");
    await db.session.create({ data: { token, userId: id, expiresAt: new Date("2099-01-01") } });
    await page.context().addCookies([
      {
        name: "rk_session",
        value: encodeURIComponent(token + "." + (await makeSignature(token, secret))),
        url: "http://localhost:4173",
        httpOnly: true,
      },
    ]);
    await openApp(page, play);
    await waitForState(gate, "start");
    const check = async (start: string, result: string) => {
      await press(start);
      await expect(page).toHaveURL(/\/api\/accounts\/age-check\/fake\?/);
      await press(result);
    };
    await check(words.ageCheck.start, "failed");
    await waitForState(gate, "failed");
    await expect(page).toHaveURL(checked);
    // The second try comes back to that same address, and from there on to join, with the clip alone.
    await check(words.common.tryAgain, "passed");
    await joinsAndPlays();
  } finally {
    await cleanup();
  }
});
