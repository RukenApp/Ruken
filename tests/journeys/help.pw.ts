import { expect, test, type Page } from "@playwright/test";
import { byTopic, featured, topics } from "../../src/features/pages/help/articles.ts";
import { guides } from "../../src/lib/guides.ts";
import { words as w } from "../../src/lib/words/help/en.ts";
import { words } from "../../src/lib/words/en.ts";
import { layoutProblems } from "../support/layout.ts";
import { openApp, pageRoot, presetConsent } from "../support/phone.ts";
import { waitForState } from "../support/wait.ts";

const link = (page: Page, name: string) => page.getByRole("link", { name, exact: true });
const heading = (page: Page, name: string) => page.getByRole("heading", { level: 1, name, exact: true });
const search = (page: Page) => page.getByRole("searchbox", { name: w.search });
const field = (page: Page) => page.locator(".help > div[data-state]");
const guide = "get-your-game-on-ruken";

test("Help lists its topics and a typed word narrows the answers", async ({ page }) => {
  await openApp(page, "/help");
  await waitForState(field(page), "idle");
  for (const id of topics) await expect(link(page, w.topics[id])).toHaveAttribute("href", "/help/topic/" + id);
  expect(await layoutProblems(page)).toEqual([]);
  const requests: string[] = [];
  page.on("request", request => requests.push(request.url()));
  await search(page).fill("wi-fi");
  await waitForState(field(page), "some");
  // Under what it found is the way to ask Ruken.
  const found = page.locator('.help a:not([href="/inbox/ruken"])');
  await expect(found).toHaveText([w.answers.astart.title + " " + w.answers.astart.lines[0]]);
  expect(requests).toEqual([]);
  await found.click();
  await expect(heading(page, w.answers.astart.title)).toBeVisible();
});

test("a word with no answer says so and leads back to the topics", async ({ page }) => {
  await openApp(page, "/help");
  await search(page).fill("frog hat colour");
  await waitForState(field(page), "none");
  await expect(page.getByText(w.none)).toBeVisible();
  await page.getByRole("button", { name: w.reset }).click();
  await waitForState(field(page), "idle");
  await expect(search(page)).toHaveValue("");
  await expect(link(page, w.topics.playing)).toBeVisible();
});

test("every answer people ask for most is listed on the help page and opens", async ({ page }) => {
  for (const id of featured) {
    await openApp(page, "/help");
    await link(page, w.answers[id].title).click();
    await expect(page).toHaveURL("/help/" + id);
    await expect(heading(page, w.answers[id].title)).toBeVisible();
    expect(await layoutProblems(page)).toEqual([]);
  }
});

test("the guide needs no account, and its how-tos come back to it", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await openApp(page, "/help/" + guide);
  for (const part of w.guide) await expect(page.getByRole("heading", { name: part.title })).toBeVisible();
  await page.getByText(w.read, { exact: true }).click();
  await expect(page.locator("details p")).toHaveText(w.prompt);
  const copy = page.getByRole("button", { name: w.copy });
  await copy.press("Enter");
  await waitForState(page.locator("button.copy"), "copied");
  await expect(page.locator("body")).toHaveAttribute("data-copied", w.prompt);
  for (const id of ["github", "record-screen"] as const) {
    await link(page, w.answers[id].title).first().click();
    await expect(page).toHaveURL("/help/" + id + "?from=/help/" + guide);
    await expect(heading(page, w.answers[id].title)).toBeVisible();
    await page.locator(".help > a").first().click();
    await expect(page).toHaveURL("/help/" + guide);
    await expect(heading(page, w.answers[guide].title)).toBeVisible();
  }
});

test("the guide for each game engine says how to export, and leads back to the guide", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (text: string) => {
          document.body.dataset.copied = text;
        },
      },
    });
  });
  await openApp(page, "/help/" + guide);
  for (const id of Object.values(guides)) {
    await link(page, w.answers[id].title).click();
    await expect(page).toHaveURL("/help/" + id + "?from=/help/" + guide);
    await expect(heading(page, w.answers[id].title)).toBeVisible();
    for (const line of w.answers[id].lines) await expect(page.getByText(line, { exact: true })).toBeVisible();
    await expect(page.getByRole("heading", { name: w.engines.then })).toBeVisible();
    // GitHub takes no file as big as Unreal's engine.
    await expect(page.getByText(w.engines[id === "unreal" ? "zip" : "ship"][0], { exact: true })).toBeVisible();
    if (id === "bevy") {
      await page.locator("button.copy").press("Enter");
      await expect(page.locator("body")).toHaveAttribute("data-copied", w.engines.command);
    }
    expect(await layoutProblems(page)).toEqual([]);
    await page.locator(".help > a").first().click();
    await expect(heading(page, w.answers[guide].title)).toBeVisible();
  }
});

test("How the feed works opens at its old address and says what Ruken never does", async ({ page }) => {
  await openApp(page, "/help/how-the-feed-works");
  await expect(heading(page, w.answers["how-the-feed-works"].title)).toBeVisible();
  for (const line of w.feed[1].lines) await expect(page.getByText(line)).toBeVisible();
  await link(page, w.topics.playing).click();
  await expect(heading(page, w.topics.playing)).toBeVisible();
  await link(page, w.home).click();
  await expect(heading(page, w.title)).toBeVisible();
});

test("an answer that does not exist shows the way back to Help", async ({ page }) => {
  await presetConsent(page);
  for (const path of ["/help/acancel", "/help/topic/missing"]) {
    expect((await page.goto(path))?.status()).toBe(404);
    await waitForState(pageRoot(page), "ready");
    await expect(heading(page, w.missing)).toBeVisible();
    await expect(page.locator("main > [data-public-frame]")).toHaveCount(1);
    await expect(page.getByRole("button", { name: w.home })).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: w.home }).click();
    await expect(heading(page, w.title)).toBeVisible();
  }
});

test("every link on Help goes somewhere", async ({ page }) => {
  await openApp(page, "/help");
  for (const topic of topics) {
    await link(page, w.topics[topic]).click();
    await expect(heading(page, w.topics[topic])).toBeVisible();
    for (const id of byTopic[topic]) {
      await link(page, w.answers[id].title).click();
      await expect(heading(page, w.answers[id].title)).toBeVisible();
      await link(page, w.topics[topic]).click();
      await expect(heading(page, w.topics[topic])).toBeVisible();
    }
    if (topic === "making") await expect(link(page, w.pay)).toHaveAttribute("href", "/how-makers-are-paid");
    await openApp(page, "/help");
  }
  // The foot's own link to Help leads to the page this is on, and its links to other sites leave Ruken.
  for (const href of await page
    .locator('footer a[href^="/"]:not([href="/help"]), .help .rows a')
    .evaluateAll(links => links.map(a => a.getAttribute("href")))) {
    await page.locator(`:is(footer, .help) a[href="${href}"]`).first().click();
    await expect(page).not.toHaveURL("/help");
    await waitForState(pageRoot(page), "ready");
    await expect(heading(page, words.notFound.title)).toHaveCount(0);
    await openApp(page, "/help");
  }
});
