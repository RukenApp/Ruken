// What a maker's Numbers say beyond who played: a clip watched and played from is counted, and its maker reads it back in the cards and
// in a spreadsheet.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { selectClip } from "../../support/feed-actions.ts";
import { openApp } from "../../support/phone.ts";
import { player, playing } from "../../support/playing.ts";
import { completeGame, studio } from "../../support/studio.ts";
import { WAIT_BUDGET_MS, waitForState } from "../../support/wait.ts";
import { checkPage } from "../inbox/check-page.ts";

test("a clip that is watched and played from is counted, and what brought the play is kept", async ({ page }) => {
  const member = await player(page);
  try {
    await openApp(page, "/feed");
    const current = page.locator("[data-current=true]");
    await waitForState(current.locator(".clip"), "playing");
    const slug = "test-orbit-hop";
    await selectClip(page, slug);
    const poster = await current.locator("video").getAttribute("poster");
    // Three seconds of the clip really play before Play is pressed. This one is that long, so it starts over. One that stops says how
    // it stood, before the browser goes and takes that with it.
    expect(await current.locator("video").evaluate((video: HTMLVideoElement, most) => new Promise<string>(done => {
      const from = performance.now();
      video.addEventListener("timeupdate", () => { if (performance.now() - from > 3500) done("played"); });
      setTimeout(() => done(JSON.stringify({ clip: video.closest<HTMLElement>(".clip")?.dataset.state, onPage: video.isConnected, at: video.currentTime,
        long: video.duration, paused: video.paused, seeking: video.seeking, ready: video.readyState, network: video.networkState, error: video.error?.message })), most);
    }), WAIT_BUDGET_MS * 3)).toBe("played");
    const told = page.waitForRequest(request => new URL(request.url()).pathname === "/api/feed/clips" && request.postData()!.includes('"played":true'));
    await page.locator(".info .play").click();
    const { clips } = (await told).postDataJSON() as { clips: { clip: string }[] };
    expect(clips.at(-1)).toEqual({ clip: poster!.match(/clips\/(\w+)\/mp4/)![1] + "/" + poster!.match(/mp4\/([\w-]+)\//)![1], shown: true, watched: true, played: true });
    await expect(page).toHaveURL("/play/" + slug);
    await playing(page);
    await expect.poll(() => member.brought()).toEqual(["feed"]);
    const day = await member.clipDay(clips.at(-1)!.clip.split("/")[1]!);
    expect(Math.min(day.shown, day.watched, day.played)).toBeGreaterThan(0);
  } finally { await member.cleanup(); }
});

test("a maker reads where players came from, and saves the same numbers as a spreadsheet", async ({ page }, info) => {
  const fixture = await studio(page, info, "747"), { db, slug, button } = fixture;
  try {
    const { base, pull } = await completeGame(page, fixture), { gameId } = pull, now = new Date();
    const clip = await db.gameClip.findFirstOrThrow({ where: { gameId } });
    await db.clipDay.create({ data: { gameId, clip: /\/([^/]+)\.\w+$/.exec(clip.key)![1]!, day: new Date(now.toISOString().slice(0, 10)), shown: 1200, watched: 600, played: 90 } });
    for (let i = 0; i < 12; i++) {
      const userId = crypto.randomUUID(), id = crypto.randomUUID().replaceAll("-", "").slice(0, 22);
      await db.user.create({ data: { id: userId, name: "Player", email: userId + "@test.ruken.invalid", countryCode: "MX" } });
      await db.playPass.create({ data: { id, userId, gameId, pullId: pull.id, madeAt: now, expiresAt: new Date(+now + 60_000) } });
      await db.playSession.create({ data: { id, userId, gameId, pullId: pull.id, startedAt: now, basis: "member", passId: id, tokenHash: "a".repeat(64),
        came: { create: { source: i < 11 ? "feed" : "search", device: "phone" } } } });
    }
    await openApp(page, base + "/numbers");
    await waitForState(page.locator("#r-numbers"), "ready");
    const card = (name: string) => page.locator(`[data-deeper="${name}"]`);
    await expect(card("feed").getByRole("listitem")).toHaveText([/^Saw a clip\s*1,200\s*$/, /^Watched 3 seconds\s*600\s*$/, /^Tapped Play\s*90\s*15% of watchers\s*$/, /^Played 5 minutes\s*Fewer than 10\s*$/]);
    await expect(card("clips")).toContainText("Shown 1,200 times · 8% tapped Play");
    await expect(card("sources").getByRole("listitem")).toHaveText([/^The feed\s*100%\s*$/, /^Search\s*Fewer than 10\s*$/]);
    await expect(card("devices").getByRole("listitem")).toHaveText([/^Phone\s*100%\s*$/]);
    await expect(card("places").getByRole("listitem")).toHaveText([/^Mexico\s*100%\s*$/]);
    await page.getByText("See every day").click();
    await expect(page.locator("[data-daily] li")).toContainText("10 people");
    await checkPage(page);

    await page.route("**/numbers/file?*", route => route.abort("internetdisconnected"), { times: 1 });
    await button("Get a spreadsheet").click();
    await expect(page.getByText("The spreadsheet didn't work.")).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), button("Try again").click()]);
    expect(download.suggestedFilename()).toBe(`ruken-${slug}-numbers-7d.csv`);
    await expect(page.getByText("Your spreadsheet is ready.")).toBeVisible();
    const file = readFileSync(await download.path(), "utf8");
    for (const line of ['"All of it","People played",10,"people"', '"From the feed to playing","Saw a clip",1200,"times"', '"Where they came from","The feed",100,"percent"', '"Where they came from","Search","Fewer than 10","percent"'])
      expect(file).toContain(line);
    // Nobody else gets it.
    await page.context().clearCookies({ name: "rk_session" });
    expect((await page.request.get(base + "/numbers/file")).status()).toBe(401);
  } finally { await fixture.finish(); }
});

test("a clip under a shared game page counts as the feed", async ({ page }) => {
  const member = await player(page), slug = "test-orbit-hop";
  try {
    await openApp(page, "/g/" + slug);
    await page.getByRole("button", { name: "Back", exact: true }).first().click();
    const current = page.locator("[data-current=true]");
    await waitForState(current.locator(".clip"), "playing");
    const told = page.waitForRequest(request => new URL(request.url()).pathname === "/api/feed/clips" && request.postData()!.includes('"played":true'));
    await page.locator(".info .play").click();
    await told;
    await playing(page);
    await expect.poll(() => member.brought()).toEqual(["feed"]);
  } finally { await member.cleanup(); }
});

test("a maker whose game nobody played yet shares it from Numbers", async ({ page }, info) => {
  const fixture = await studio(page, info, "748"), { slug } = fixture;
  try {
    const { base } = await completeGame(page, fixture);
    await openApp(page, base + "/numbers");
    await waitForState(page.locator("#r-numbers"), "empty");
    const share = page.getByRole("button", { name: /^Share / });
    await share.press("Enter");
    const card = page.getByRole("dialog");
    await expect(card).toBeVisible();
    await expect(card.getByRole("button", { name: /Copy/ })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(card).toHaveCount(0);
    await expect(share).toBeFocused();
    await expect(page).toHaveURL(new RegExp(slug + "/numbers$"));
  } finally { await fixture.finish(); }
});
