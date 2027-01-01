import { expect, type Page, type TestInfo } from "@playwright/test";
import { readFileSync } from "node:fs";
import { Prisma } from "./generated/prisma/client.ts";
import { settingsFixture } from "./settings.ts";
import { openApp, pageRoot } from "./phone.ts";
import { waitForState } from "./wait.ts";
import { MAKER_AGREEMENT_VERSION } from "../../src/features/games/agreement.ts";

export async function studio(page: Page, info: TestInfo, area: string) {
  const fixture = await settingsFixture(page, info, area);
  const { db, id } = fixture;
  const slug = "moss-" + id.slice(0, 8);
  const handle = "fern-" + id.slice(0, 8);
  await db.makerPage.create({ data: { userId: id, name: "Dana", handle } });
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const next = async (question: string) => {
    await button("Next").click();
    await expect(page.locator("#q-" + question)).toBeVisible();
    await waitForState(pageRoot(page), "ready");
  };
  const start = async () => {
    await openApp(page, "/make/new");
    await page.getByRole("textbox").first().fill(slug);
    await waitForState(page.locator("#q-name"), "free");
    await next("line");
  };
  const pick = async (project: string) => {
    await page.getByRole("radio", { name: "preview-maker/" + project }).click();
    await expect(page.getByRole("button", { name: /Which branch.*main/ })).toBeVisible();
  };
  const connect = async () => {
    await page.getByRole("link", { name: "Connect GitHub" }).click();
    await waitForState(page.locator("[data-files]"), "pick-project");
    await waitForState(pageRoot(page), "ready");
  };
  const slot = (shape: string) => page.locator('[data-slot="' + shape + '"]');
  const video = async (shape: string, ms: number) => {
    // The clip really runs 16 seconds; only its header says `ms`. Linux WebKit skips a track under a fifth of the
    // header's length and then plays nothing, and a clip added here can reach the feed the other journeys share.
    const buffer = readFileSync("tests/support/maker-clip.mp4");
    buffer.writeUInt32BE(ms, buffer.indexOf("mvhd") + 20);
    await slot(shape).locator("input").setInputFiles({ name: "fern.mp4", mimeType: "video/mp4", buffer });
  };
  const picture = async () => {
    const png = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 640;
      canvas.getContext("2d")!.fillRect(0, 0, 640, 640);
      return canvas.toDataURL().split(",")[1]!;
    });
    const buffer = Buffer.from(png, "base64");
    await slot("pictures").locator("input").setInputFiles({ name: "fern.png", mimeType: "image/png", buffer });
  };
  const pictures = async () => {
    for (let i = 1; i <= 3; i++) {
      await picture();
      await expect(slot("pictures").locator('[data-state="added"]')).toHaveCount(i);
    }
  };
  async function finish() {
    // Pulls are append-only. Revoke the synthetic session and release its phone for the next run.
    try {
      // Future releases are visible in Fresh too. Retire this maker's live fixtures between layouts.
      // Only a live one may have changes that wait, so a test that stopped half way leaves none either.
      await db.game.updateMany({
        where: { makerUserId: id, state: "live" },
        data: { state: "taken_down", heldAnswers: Prisma.DbNull, heldBannerKey: null },
      });
      await db.session.deleteMany({ where: { userId: id } });
      await db.user.update({ where: { id }, data: { phoneNumber: null, phoneNumberVerified: false } });
    } finally {
      await db.$disconnect();
    }
  }
  return {
    db,
    id,
    sessionId: fixture.sessionId,
    slug,
    handle,
    button,
    next,
    start,
    connect,
    pick,
    slot,
    video,
    picture,
    pictures,
    finish,
  };
}

// Start with a real copied pull, an encoded clip and three uploaded pictures. Only the text answers are prefilled.
export async function completeGame(page: Page, fixture: Awaited<ReturnType<typeof studio>>, live = true) {
  const { slug, db, id, start, connect, pick, button, video, pictures, slot } = fixture;
  await start();
  const base = "/make/" + slug;
  await openApp(page, base + "/files");
  await connect();
  await pick("sample-game");
  await page.getByRole("radio", { name: "Custom web", exact: true }).click();
  await button("Copy my game").click();
  await waitForState(page.locator("[data-files]"), "copied");
  await fixture.next("clips");
  await video("wide", 16000);
  await expect(slot("wide").locator('[data-state="added"]')).toHaveCount(1);
  await pictures();
  const pull = await db.gamePull.findFirstOrThrow({ where: { game: { slug } } });
  const now = new Date();
  if (live) {
    await db.makerAgreement.create({ data: { userId: id, version: MAKER_AGREEMENT_VERSION, acceptedAt: now } });
    await db.gameVersion.create({ data: { pullId: pull.id, gameId: pull.gameId, number: 0, sentAt: now } });
    await db.gameVersionLive.create({ data: { pullId: pull.id, gameId: pull.gameId, at: now, ageRating: "age_3" } });
  }
  await db.game.update({
    where: { slug },
    data: {
      oneLine: "Collect every coin.",
      about: "Jump over the pond.",
      genres: ["jumping"],
      languages: ["en"],
      playsOn: "computer_only",
      playerModes: ["alone"],
      controls: ["gamepad"],
      playsOffline: true,
      contentAnswers: {
        fighting: "none",
        scary: "none",
        language: "none",
        drugs: "none",
        nudity: "none",
        gambling: "none",
        jokes: "none",
        lootBoxes: "none",
        ...(!live && { rightAway: true }),
      },
      ageRating: "age_3",
      showsPlayerCount: false,
      ...(live && { state: "live", livePullId: pull.id, releasedAt: new Date("2099-01-01"), changedAt: null }),
    },
  });
  return { base, pull, link: (name: string) => page.getByRole("link", { name, exact: true }) };
}
