// The staff room Reports and a reported page, where the catalogue test cannot see: what has the focus stays in sight and
// goes somewhere sensible, and a press that fails loses nothing. The addresses are answered here, as the catalogue has no server.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PAD, plugInPad, pressPad } from "../support/pad.ts";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";

const entries = Object.values(
  (
    JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
      entries: Record<string, StoryEntry>;
    }
  ).entries,
);
const PHONE = { width: 360, height: 640 },
  SIDEWAYS = [
    { width: 844, height: 320 },
    { width: 667, height: 330 },
    { width: 844, height: 390 },
  ];

async function open(page: Page, name: string, size: { width: number; height: number } = PHONE): Promise<void> {
  const story = entries.find(entry => entry.type === "story" && entry.title === "Staff" && entry.name === name);
  if (story === undefined) throw new Error(`No story named "${name}"`);
  await page.setViewportSize(size);
  await page.goto(storyPath(story.id));
  await storyHasSettled(page);
}
for (const size of [PHONE, { width: 844, height: 390 }, { width: 820, height: 1180 }, { width: 1440, height: 900 }]) {
  test(`#report1.fclip stays blurred and silent until opened at ${size.width}x${size.height}`, async ({ page }) => {
    const story = entries.find(
      entry => entry.type === "story" && entry.title === "Staff/Creator reports" && entry.name === "Reported fan clip",
    );
    if (!story) throw new Error("Missing fan clip case");
    await page.setViewportSize(size);
    await plugInPad(page);
    await page.goto(storyPath(story.id));
    await storyHasSettled(page);
    const media = page.locator('[data-state="blurred"]');
    await expect(media).toBeVisible();
    await expect(media.locator("img")).not.toHaveCSS("filter", "none");
    await expect(page.locator("video")).toHaveCount(0);
    await expect(page.getByText("9 of them come from one internet address.", { exact: false })).toBeVisible();
    const show = page.getByRole("button", { name: "Show the clip", exact: true });
    await show.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator('[data-state="playing"] video').first()).toBeVisible();
    await page.getByRole("button", { name: "Hide it", exact: true }).focus();
    await pressPad(page, PAD.a);
    await expect(media).toBeVisible();
    await expect(page.locator("video")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Leave it up" })).toBeVisible();
    await expect(page.getByRole("button", { name: "This could harm a child" })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width);
  });
}

const row = (page: Page, key: string) => page.locator(`[data-report-row="${key}"]`);
const button = (where: Page | Locator, name: string) => where.getByRole("button", { name, exact: true });
const pick = (page: Page, key: string) => button(row(page, key), "Pick");
const PAGE = "page/fastfrog",
  REVIEW = "review/a",
  ANSWER = "maker/c";

/** Holds each press until it is given its answer, and keeps what was sent. */
async function holdPresses(page: Page) {
  const waiting: { path: string; body: Record<string, unknown>; answer: (status: number) => void }[] = [];
  await page.route("**/api/staff/**", async route => {
    const status = await new Promise<number>(answer =>
      waiting.push({ path: new URL(route.request().url()).pathname, body: route.request().postDataJSON(), answer }),
    );
    await route.fulfill({ status });
  });
  return {
    waiting,
    async answer(...statuses: number[]) {
      await expect.poll(() => waiting.length).toBe(statuses.length);
      const sent = waiting.splice(0);
      sent.forEach(({ answer }, i) => answer(statuses[i]!));
      return sent;
    },
  };
}

for (const size of [PHONE, { width: 360, height: 800 }, ...SIDEWAYS])
  test(`no control of a row that takes the focus is behind the row of buttons at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await open(page, "ReportsList picked", size);
    for (const key of [tabKey(page), tabKey(page).replace("Tab", "Shift+Tab")]) {
      const seen: number[] = [];
      for (let i = 0; i < 20; i++) {
        await page.keyboard.press(key);
        const under = await page.evaluate(() => {
          const at = document.activeElement!;
          if (!at.closest("[data-report-row]")) return null;
          const box = at.getBoundingClientRect(),
            bar = document.querySelector(".bar")!.getBoundingClientRect();
          return Math.max(
            0,
            Math.round(box.bottom - bar.top),
            Math.round(document.querySelector("header")!.getBoundingClientRect().bottom - box.top),
          );
        });
        if (under !== null) seen.push(under);
      }
      expect(seen.length).toBeGreaterThan(5);
      expect(seen.filter(Boolean), key).toEqual([]);
    }
  });

test("a pick box says what it picks, and a thing of your own has none", async ({ page }) => {
  await open(page, "ReportsList ready");
  await expect(pick(page, PAGE)).toHaveAccessibleDescription(/^Fast Frog.*@fastfrog.*6 reports/);
  await expect(button(row(page, "talk/b"), "Pick")).toHaveCount(0);
  await expect(row(page, "talk/b")).toContainText("Someone else decides");
});

test("closing the question goes back to the button that asked it", async ({ page }) => {
  await open(page, "ReportsList picked");
  for (const name of ["Leave them all up", "Take them all down"]) {
    await button(page, name).click();
    await button(page.getByRole("dialog"), "Close").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(button(page, name)).toBeFocused();
  }
  await button(page, "Clear").click();
  await expect(page.locator(".bar")).toHaveCount(0);
  // Back to the last one picked, near where the person was.
  await expect(pick(page, ANSWER)).toBeFocused();
});

for (const size of [PHONE, ...SIDEWAYS]) {
  test(`what failed waits at the foot until something is picked at ${size.width}x${size.height}`, async ({ page }) => {
    await open(page, "ReportsList some failed", size);
    await expect(page.locator(".bar")).toContainText("4 didn't go through.");
    await expect(button(page, "Try again")).toBeInViewport({ ratio: 1 });
    if (size === PHONE)
      expect((await button(page, "Try again").boundingBox())!.width).toBe(
        (await page.locator(".bar").boundingBox())!.width,
      );
    await pick(page, ANSWER).click();
    await expect(button(page, "Try again")).toHaveCount(0);
    await expect(page.locator("[data-report-row] [role=alert]")).toHaveCount(4);
    // A tap where Clear is clears, and nothing that sends comes up under it.
    const { x, y, width, height } = (await button(page, "Clear").boundingBox())!;
    await page.mouse.click(x + width / 2, y + height / 2);
    await expect(page.locator(".bar")).toHaveCount(0);
  });

  test(`the pad finds Try again, and no control of a row behind it, at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await plugInPad(page);
    await open(page, "ReportsList some failed", size);
    await page.locator("[data-report-row] button").first().focus();
    for (const way of [PAD.down, PAD.up])
      for (let i = 0; i < 8; i++) {
        const under = await page.evaluate(() => {
          const at = document.activeElement!,
            box = at.getBoundingClientRect(),
            message = document.querySelector(".bar")!.getBoundingClientRect();
          return at.closest("[data-report-row]") ? Math.max(0, Math.round(box.bottom - message.top)) : 0;
        });
        expect(under).toBe(0);
        await pressPad(page, way);
      }
  });
}

test("one that fails loses no other's answer, and only it is sent again", async ({ page }) => {
  const { answer } = await holdPresses(page);
  await open(page, "ReportsList picked");
  await button(page, "Leave them all up").click();
  await button(page.getByRole("dialog"), "Leave them all up").click();
  await expect(page.locator(".bar button", { hasText: "Saving…" })).toHaveCount(1);
  const sent = await answer(200, 500, 409);
  expect(sent.map(({ path }) => path)).toEqual([
    "/api/staff/reports/page/fastfrog",
    "/api/staff/posts/review/a",
    "/api/staff/help/c",
  ]);
  await expect(row(page, PAGE)).toHaveCount(0);
  await expect(row(page, REVIEW).getByRole("alert")).toBeVisible();
  await expect(row(page, ANSWER)).toContainText("This one changed. Open it to see what's new.");
  await expect(page.locator("[data-report-row] button").first()).toBeFocused();
  await button(page, "Try again").click();
  expect((await answer(200)).map(({ path }) => path)).toEqual(["/api/staff/posts/review/a"]);
  await expect(row(page, REVIEW)).toHaveCount(0);
  await expect(row(page, ANSWER)).toHaveCount(1);
});

for (const size of [PHONE, ...SIDEWAYS])
  for (const from of ["top", "foot"])
    test(`after a good retry, the button with the focus is wholly in view at ${size.width}x${size.height} from the ${from}`, async ({
      page,
    }) => {
      const { answer } = await holdPresses(page);
      // How much of the button is out of sight, or behind the top row, the row of buttons or the message.
      const hidden = () =>
        page.evaluate(() => {
          const at = document.activeElement!,
            box = at.getBoundingClientRect();
          if (!at.closest("[data-report-row]")) return "not on a row";
          const top = Math.max(0, document.querySelector("header")!.getBoundingClientRect().bottom);
          const foot = Math.min(
            innerHeight,
            ...[...document.querySelectorAll(".bar, .toast")].map(over => over.getBoundingClientRect().top),
          );
          return Math.max(0, Math.round(top - box.top), Math.round(box.bottom - foot));
        });
      await open(page, "ReportsList picked", size);
      await button(page, "Leave them all up").click();
      await button(page.getByRole("dialog"), "Leave them all up").click();
      await answer(200, 200, 500);
      await expect(page.locator(".bar")).toContainText("2 left up. We couldn't confirm 1.");
      await expect(page.locator(".bar p")).not.toContainText("Try again");
      await expect.poll(hidden).toBe(0);
      // The button stays at the foot of the screen, so a person can press it with that row scrolled away.
      await page.evaluate(to => scrollTo(0, to === "top" ? 0 : document.documentElement.scrollHeight), from);
      await button(page, "Try again").click();
      await answer(200);
      await expect(row(page, ANSWER)).toHaveCount(0);
      await expect(page.locator(".toast")).toBeVisible();
      await expect.poll(hidden).toBe(0);
    });

test("the list is nowhere to stay, and a control a person moved to is", async ({ page }) => {
  const { answer } = await holdPresses(page);
  await open(page, "ReportsList ready");
  for (const [key, moved] of [
    [REVIEW, false],
    [ANSWER, true],
  ] as const) {
    await pick(page, key).click();
    await button(page, "Leave it up").click();
    await button(page.getByRole("dialog"), "Leave it up").click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    // WebKit gives a clicked button no focus: it goes to the list the button is in.
    const to = moved ? row(page, PAGE).locator("button").last() : page.locator('.list[tabindex="-1"]');
    await to.focus();
    await answer(200);
    await expect(row(page, key)).toHaveCount(0);
    if (moved) await expect(to).toBeFocused();
    else await expect(page.locator("[data-report-row] :focus")).toHaveCount(1);
  }
});

for (const size of [PHONE, ...SIDEWAYS, { width: 1440, height: 900 }])
  test(`how many are picked, Clear and taking them stand on one line at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await open(page, "ReportsList picked", size);
    const parts = [page.locator(".bar [role=status]"), button(page, "Clear"), button(page, "I'll look at these")];
    const boxes = await Promise.all(parts.map(async one => (await one.boundingBox())!)),
      middle = boxes.map(({ y, height }) => y + height / 2);
    for (const at of middle) expect(Math.abs(at - middle[0]!)).toBeLessThan(4);
    for (const [i, box] of boxes.entries())
      if (i) expect(box.x).toBeGreaterThanOrEqual(boxes[i - 1]!.x + boxes[i - 1]!.width);
    await expect(parts[0]!).toHaveText("3 picked");
  });

test("the games whose store is off are over the list, also when nothing is reported, and none is there otherwise", async ({
  page,
}) => {
  for (const name of ["ReportsList stores off", "ReportsList stores off, no reports"]) {
    await open(page, name);
    const stores = page.locator("[data-stores-off]").getByRole("link");
    await expect(stores).toHaveCount(2);
    await expect(stores.first()).toHaveAttribute("href", "/staff/reports/bog-bash");
    await expect(stores.first()).toContainText("Store off · by Theo · December 17, 2026");
    await expect(stores.last()).toContainText("by Someone who left");
  }
  await expect(page.getByText("No reports to check.")).toBeVisible();
  await open(page, "ReportsList ready");
  await expect(page.locator("[data-stores-off]")).toHaveCount(0);
});

test("what is taken is under Yours", async ({ page }) => {
  const { answer } = await holdPresses(page);
  await open(page, "ReportsList ready");
  await pick(page, REVIEW).click();
  await button(page, "I'll look at this").click();
  expect(await answer(200)).toMatchObject([{ path: "/api/staff/reports", body: { kind: "review", id: "a" } }]);
  await expect(page.getByText("It's yours.", { exact: true })).toBeVisible();
  await page.getByRole("radio", { name: "Yours" }).or(button(page, "Yours")).first().click();
  await expect(page.locator("[data-report-row]")).toHaveCount(2);
  await expect(row(page, REVIEW)).toBeVisible();
});

for (const size of [PHONE, ...SIDEWAYS])
  for (const name of ["ReportsList take all down", "PageCase take down", "PageCase failed"])
    for (const pad of [false, true])
      test(`${name} opens with a whole reason and the button in view at ${size.width}x${size.height}${pad ? " with a gamepad" : ""}`, async ({
        page,
      }) => {
        await open(page, name, size);
        const card = page.getByRole("dialog");
        if (pad) {
          await page.evaluate(() => document.documentElement.setAttribute("data-pad", "on"));
          await expect(card.locator(".hints")).toBeInViewport({ ratio: 1 });
        }
        await expect(card.getByRole("radio").first()).toBeInViewport({ ratio: 1 });
        await expect(card.locator(".actions button").first()).toBeInViewport({ ratio: 1 });
        const [box, actions, close] = [
          await card.boundingBox(),
          await card.locator(".actions").boundingBox(),
          await button(card, "Close").boundingBox(),
        ];
        expect(actions!.y, "clear of Close").toBeGreaterThanOrEqual(close!.y + close!.height);
        expect(actions!.y + actions!.height, "inside the card").toBeLessThanOrEqual(box!.y + box!.height + 1);
      });

for (const size of [PHONE, SIDEWAYS[0]!, SIDEWAYS[1]!])
  test(`the pad picks a reason for a page and takes it down at ${size.width}x${size.height}`, async ({ page }) => {
    const { answer } = await holdPresses(page);
    await plugInPad(page);
    await open(page, "PageCase ready", size);
    const card = page.getByRole("dialog"),
      reasons = card.getByRole("radio"),
      go = button(card, "Take it down");
    await button(page, "Take it down").focus();
    await pressPad(page, PAD.a);
    await expect(card).toBeVisible();
    await expect(go).toBeDisabled();
    await pressPad(page, PAD.b);
    await expect(card).toHaveCount(0);
    await expect(button(page, "Take it down")).toBeFocused();
    await pressPad(page, PAD.a);
    // The card takes the focus as it opens.
    await expect(card).toBeFocused();
    await reasons.nth(2).focus();
    await pressPad(page, PAD.a);
    await expect(reasons.nth(2)).toBeChecked();
    const focused = () => go.evaluate(el => el === document.activeElement);
    for (let i = 0; i < 8 && !(await focused()); i++)
      await pressPad(page, size === PHONE ? PAD.down : i ? PAD.down : PAD.right);
    await expect(go).toBeFocused();
    await pressPad(page, PAD.a);
    expect(await answer(500)).toMatchObject([
      { path: "/api/staff/reports/page/fastfrog", body: { do: "take-down", reason: "copied", version: "sample" } },
    ]);
    // It stays open with what was picked, and says it didn't go through.
    await expect(card.getByRole("alert")).toBeVisible();
    await expect(reasons.nth(2)).toBeChecked();
    await go.click();
    await answer(200);
    await expect(card).toHaveCount(0);
    await expect(page.locator(".staff [role=status]")).toBeFocused();
    await expect(page.locator(".staff [role=status]")).toHaveText(
      "Taken down. We told its owner and the people who reported it.",
    );
  });

for (const size of [
  { width: 1440, height: 900 },
  { width: 820, height: 1180 },
  { width: 844, height: 390 },
])
  test(`the last button of a case shows while there is still case to read at ${size.width}x${size.height}`, async ({
    page,
  }) => {
    await open(page, "CaseScreen AI sure", size);
    const last = page.locator("aside").getByRole("button").last(),
      bottom = async () => (await last.boundingBox())!;
    const first = await bottom();
    // Scrolled only as far as the buttons themselves need, they are all there.
    await page.evaluate(y => scrollTo(0, y), Math.max(0, first.y + first.height + 40 - size.height));
    await expect
      .poll(async () => {
        const { y, height } = await bottom();
        return y + height <= size.height;
      })
      .toBe(true);
    // And they stay, to the end of a longer case.
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await expect(last).toBeInViewport({ ratio: 1 });
  });
