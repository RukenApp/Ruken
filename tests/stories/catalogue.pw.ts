// The catalogue test (spec 2026-12-12, criteria 3 to 5): every story of the built catalogue, at the four layouts plus
// the smallest phone, waits on its `data-state`, then checks that nothing spills past the screen and no two controls
// overlap (measured from boxes), that Tab reaches a control with the ring showing, and that the gamepad reaches every
// control Tab reaches.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";
import { padReachesEverything, plugInPad } from "../support/pad.ts";
import { contrast } from "../../src/features/profiles/themes.ts";
import wada from "../../src/stories/wada-2.json" with { type: "json" };
import { CONTROLS, layoutProblems as problems } from "../support/layout.ts";
import { rowProblems } from "../support/rows.ts";

const LAYOUTS = [
  { name: "small phone", width: 360, height: 640 },
  { name: "tablet upright", width: 820, height: 1180 },
  { name: "phone sideways", width: 844, height: 390 },
  { name: "computer", width: 1440, height: 900 },
] as const;

const index = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const inOrder = Object.values(index.entries).filter(entry => entry.type === "story");
// CI cuts this list into pieces of neighbours, one machine each, and the stories of one screen cost alike: in WebKit the
// feed's walks take 50 to 100 seconds, so the piece that held them all took twice as long as the lightest. Steps of the
// golden ratio spread neighbours evenly over the list, however many pieces it is cut into.
const place = (at: number) => (at * 0.618034) % 1;
const stories = inOrder
  .map((story, at) => ({ story, at: place(at) }))
  .sort((a, b) => a.at - b.at)
  .map(({ story }) => story);

function glassElements(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(
    query =>
      [...document.querySelectorAll(query)].flatMap(el => {
        const filter = getComputedStyle(el).backdropFilter;
        if (filter === "none") return [];
        const cls = el.getAttribute("class")?.trim().replace(/\s+/g, ".");
        return [`${el.tagName.toLowerCase()}${cls ? "." + cls : ""}: ${filter}`];
      }),
    selector,
  );
}

/** Presses Tab onto a control. A page that starts on its last control lets the first press out, as a browser does. */
async function firstTab(page: Page) {
  const onLast = await page.evaluate(() => {
    const shown = [...document.querySelectorAll<HTMLElement>("a[href], button, input, textarea, select, [tabindex]")];
    const stops = shown.filter(el => el.tabIndex >= 0 && !el.matches(":disabled") && el.checkVisibility());
    return stops.at(-1) === document.activeElement;
  });
  await page.keyboard.press(tabKey(page));
  if (onLast && (await page.evaluate(() => document.activeElement === document.body)))
    await page.keyboard.press(tabKey(page));
}

for (const story of stories) {
  async function settled(page: Page) {
    // Lazy cards can arrive after the screen behind them has already drawn a state.
    if (
      story.name.startsWith("FeedScreen TasteCard") ||
      story.name.startsWith("GamePageScreen report") ||
      story.name.startsWith("TryCard") ||
      story.name === "Sent back ask to look again"
    )
      await expect(page.getByRole("dialog")).toBeVisible();
    if (story.name.startsWith("LookAgain, ")) {
      await expect(page.locator("[data-look-again]")).toBeVisible();
      if (/too many|asked before|too long/.test(story.name)) await expect(page.getByRole("dialog")).toBeVisible();
    }
    if (story.title === "Profiles/MakerPage") {
      const states = new Map([
        ["pmenu open", "rest"],
        ["person member menu", "rest"],
        ["person block", "asking"],
        ["person maker block", "asking"],
        ["person block long", "asking"],
        ["person saving", "saving"],
        ["person failed", "failed"],
      ]);
      const state = states.get(story.name);
      if (state) await expect(page.locator("#pmenu")).toHaveAttribute("data-state", state);
      if (story.name === "person muted" || story.name === "person blocked")
        await expect(page.locator("[data-maker-page]")).toHaveAttribute("data-relation", story.name.split(" ")[1]!);
    }
    if (story.title === "People/PeopleList") {
      const panel = page.locator("#speople");
      await expect(panel).toHaveAttribute("data-state", story.name === "busy" ? "ready" : story.name.split(" ")[0]!);
      if (story.name === "busy") {
        await expect(panel.locator(".entry button[aria-busy=true]")).toHaveAttribute("data-state", "busy");
        expect(await panel.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      }
      if (story.name.startsWith("ready")) {
        expect(
          await panel.evaluate(
            node => node.querySelector(".rk-tabs")!.clientWidth === node.querySelector(".rows")!.clientWidth,
          ),
        ).toBe(true);
        await expect(panel.getByRole("tab", { selected: true })).toHaveText(story.name.split(" ")[1]!, {
          ignoreCase: true,
        });
        await expect(panel.locator("img")).toHaveCount(0);
        await expect(panel.locator(".initial").first()).toHaveText(story.name === "ready muted" ? "N" : "D");
        expect(
          await panel.locator(".words > *").evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth)),
        ).toBe(true);
      }
    }
    if (story.title === "Accounts/Settings" && story.name === "settings") {
      await expect(page.getByRole("button", { name: /People/ })).toContainText("4 people");
      await expect(page.getByRole("button", { name: "What friends see" })).toHaveCount(1);
    }
    if (story.id === "accounts-settings--sfriends-failed") {
      const alert = page.locator('[role="alert"][data-state="wrong"]');
      await expect(alert).toHaveCSS("color", "rgb(255, 170, 155)");
      await expect(alert).toHaveCSS("font-weight", "600");
    }
    if (story.name.startsWith("sfriends ")) {
      await expect(page.locator("[data-friends-see]")).toHaveAttribute("data-state", story.name.split(" ")[1]!);
      await expect(page.getByRole("switch")).toHaveCount(3);
    }
    if (story.name.startsWith("snote ")) {
      await expect(page.locator("[data-texts]")).toHaveAttribute("data-state", story.name.split(/[ ,]+/)[1]!);
      await expect(page.getByRole("switch")).toHaveCount(4);
      await expect(page.getByText("You texted STOP, so these are off")).toHaveCount(
        story.name.endsWith("stopped") ? 1 : 0,
      );
      await expect(page.getByText("we also can't text you about your account")).toHaveCount(
        story.name.endsWith("account stopped") ? 1 : 0,
      );
    }
    if (story.name.startsWith("smail ")) {
      await expect(page.locator("[data-player-emails]")).toHaveAttribute("data-state", story.name.split(" ")[1]!);
      await expect(page.getByRole("switch")).toHaveCount(3);
    }
    if (story.name === "player friend" || story.name === "player friend long")
      await expect(page.getByRole("region", { name: "What friends see" }).getByRole("link")).toHaveCount(3);
    await storyHasSettled(page);
    if (story.id.startsWith("feed-searchpage--members-")) {
      const state = story.id.slice("feed-searchpage--members-".length);
      const group = page.locator("[data-members]");
      await expect(group).toHaveAttribute("data-members", state);
      await expect(group.locator("[data-following]")).toHaveCount(state === "ready" ? 2 : 0);
      if (state === "ready") {
        await expect(group.getByText("M", { exact: true })).toBeVisible();
        await expect(group.locator("img")).toHaveCount(1);
      }
      if (state === "signed-out") await expect(group).toContainText("Sign in to find people.");
    }
  }
  test.describe(`${story.title} / ${story.name}`, () => {
    test("fits every layout, with nothing spilling or overlapping", async ({ page }) => {
      const modal =
        /Staff|GamePageScreen report|Studio|ThemeEditor|GamePageScreen custom|PlayScreen|Membership\/Join|Cards\/Card|Accounts\/Settings|GettingInSheets|CookiesNotice|ConsentDialog|ParentAnswerPage|PickerList|PageEditor|PlaytestersRoom (invitepl|stopq)|PlaytestNotes (withdraw|leave card)|MakerPage.*(report|pmenu)/.test(
          story.title + story.name,
        );
      const contained = story.name.startsWith("ClipPlayer,") && story.name.includes("contained");
      const feedBadge = story.title === "Clips/Feed" && story.name === "ClipInfo";
      const gameNotes = /^GamePageScreen (out soon can-ask|asked|picked)$/.test(story.name);
      const feed = story.title === "Clips/Feed" && /^(FeedScreen|TopRow with feed Tabs)/.test(story.name);
      const feedStory = story.title === "Clips/Feed" || /^(Tabs,|ActionRail,)/.test(story.name);
      const sizes =
        feedStory ||
        modal ||
        contained ||
        gameNotes ||
        story.title === "Playtests" ||
        ["Profiles/MakerPage", "Cards/Shared cards"].includes(story.title)
          ? [
              ...LAYOUTS,
              { name: "short upright", width: 360, height: 540 },
              { name: "short sideways", width: 844, height: 320 },
            ]
          : LAYOUTS;
      const tablets =
        story.name === "FeedScreen Your turn"
          ? [
              { name: "1024x520", width: 1024, height: 520 },
              { name: "1024x640", width: 1024, height: 640 },
              { name: "1080x660", width: 1080, height: 660 },
              { name: "1133x590", width: 1133, height: 590 },
            ]
          : [];
      for (const layout of [...sizes, ...tablets]) {
        await page.setViewportSize(layout);
        await page.goto(storyPath(story.id));
        await settled(page);
        if (story.id === "accounts-gettinginsheets--parent-blank")
          await expect(page.locator(".fields p").first()).toHaveCSS("font-size", "15.68px");
        if (story.id === "cards-shared-cards--share-card-nobody-picked" && layout.name.includes("sideways"))
          await expect(page.locator(".share p").first()).toHaveCSS("font-size", "15.68px");
        if (story.id === "feed-searchpage--members-ready" || story.name.startsWith("PersonRow,")) {
          const labels = page.locator(".person .words > *");
          await expect(labels).toHaveCount(story.id === "feed-searchpage--members-ready" ? 6 : 2);
          const clipped = await labels.evaluateAll(nodes =>
            nodes
              .filter(node => node.scrollWidth > node.clientWidth || node.scrollHeight > node.clientHeight)
              .map(node => node.textContent),
          );
          expect(clipped, layout.name).toEqual([]);
          if (story.id === "feed-searchpage--members-ready") {
            const stacked = await page
              .locator(".person")
              .evaluateAll(rows =>
                rows.map(
                  row =>
                    row.querySelector(".follow")!.getBoundingClientRect().top >=
                    row.querySelector(".who")!.getBoundingClientRect().bottom,
                ),
              );
            expect(stacked, layout.name).toEqual([false, false, false]);
          }
        }
        if (story.name === "HelpCard failed") await checkRetryAlert(page);
        if (story.name === "GamePageScreen get help") {
          const help = (await page.getByRole("button", { name: "Get help from Pixel Fern" }).boundingBox())!;
          const report = (await page.getByRole("button", { name: "Report this game" }).boundingBox())!;
          expect(help.width).toBeCloseTo(report.width, 0);
          if (layout.width === 360) expect(help.x).toBe(report.x);
          else expect(help.y).toBe(report.y);
        }
        if (story.name === "InboxScreen loading" || story.name === "Skeleton, rows") {
          const rows = await page.locator(".skeleton > .row").evaluateAll(nodes =>
            nodes.map(row => {
              const { top, bottom, left, right } = row.getBoundingClientRect();
              const bars = [...row.querySelectorAll(".lines span")].map(bar => bar.getBoundingClientRect().width);
              return { top, bottom, left, right, bars };
            }),
          );
          expect(rows.length).toBeGreaterThan(1);
          for (const [i, row] of rows.entries()) {
            if (i) expect(row.top).toBeGreaterThanOrEqual(rows[i - 1]!.bottom);
            expect(row.left).toBeGreaterThanOrEqual(0);
            expect(row.right).toBeLessThanOrEqual(layout.width);
            expect(row.bars).toHaveLength(2);
            expect(Math.min(...row.bars)).toBeGreaterThan(0);
          }
        }
        if (feed) {
          const widths = await page
            .locator(".rk-tab")
            .evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().width));
          expect(widths).toHaveLength(3);
          const clipped = await page
            .locator(".rk-tab span")
            .evaluateAll(labels =>
              labels.filter(label => label.scrollWidth > label.clientWidth).map(label => label.textContent),
            );
          expect(clipped, layout.name).toEqual([]);
          expect(Math.max(...widths) - Math.min(...widths), layout.name).toBeLessThan(1);
        }
        if (story.name === "FeedScreen Your turn" && layout.width > layout.height) {
          await expect(page.locator(".rail button:visible")).toHaveCount(7);
          const rail = (await page.locator(".rail").boundingBox())!;
          const top = (await page.locator("header.top").boundingBox())!;
          expect(rail.y, layout.name).toBeGreaterThanOrEqual(top.y + top.height);
        }
        if (story.name === "FeedScreen Your turn Remove failed" || story.name === "FeedScreen Your turn removed") {
          const faces = page.locator("[data-senders]");
          await expect(faces).toHaveAccessibleName("Sent by Rosa and Kai");
          const toast = (await page.locator(".toast").boundingBox())!;
          for (const part of await faces.locator(":scope > *").all()) {
            const box = (await part.boundingBox())!;
            expect(box.y >= toast.y + toast.height || box.x + box.width <= toast.x, layout.name).toBe(true);
          }
        }
        if (story.name === "FeedScreen rail on" || story.name === "ActionRail, some on") {
          await expect(page.locator('[data-action="like"][aria-pressed="true"] .count')).toHaveCSS(
            "color",
            "rgb(255, 255, 255)",
          );
        }
        expect(await problems(page), layout.name).toEqual([]);
        expect(await rowProblems(page), "a row someone presses is a solid button").toEqual([]);
        if (story.name.startsWith("GamePageScreen custom")) {
          const screen = page.locator('[data-themed="true"]');
          await expect(screen).toBeVisible();
          const leaks = await screen.locator("*:visible").evaluateAll(elements => {
            const probe = document.body.appendChild(document.createElement("span"));
            const defaults = ["--felt", "--felt-raised", "--pay"].map(token => {
              probe.style.backgroundColor = "var(" + token + ")";
              return getComputedStyle(probe).backgroundColor;
            });
            probe.remove();
            return elements
              .filter(
                el =>
                  el.isConnected &&
                  !el.closest("[data-theme-editor]") &&
                  defaults.includes(getComputedStyle(el).backgroundColor),
              )
              .map(el => el.outerHTML.slice(0, 160));
          });
          expect(leaks, layout.name).toEqual([]);
        }
        if (story.name.startsWith("ThemeEditor")) {
          const preview = page.locator("[data-theme-editor] .heading");
          await expect(preview).toHaveCount(1);
          await expect(preview.locator(".follow, [aria-label='Get updates about Orbit Hop']")).toHaveCount(0);
          const panel = page.locator("[data-theme-editor] aside");
          await expect(panel).toHaveCSS("background-color", "rgb(17, 47, 44)");
          const targets = await panel.locator("button:visible").evaluateAll(buttons =>
            buttons.map(button => {
              const { width, height } = button.getBoundingClientRect();
              return Math.min(width, height);
            }),
          );
          expect(Math.min(...targets), layout.name).toBeGreaterThanOrEqual(48);
          if (story.name.endsWith("leave"))
            await expect(page.getByRole("dialog")).toHaveAccessibleName("Leave without saving?");
        }
        if (story.title === "Staff" || (story.name.includes("GamePageScreen") && story.name.includes("report"))) {
          const scope = story.title === "Staff" ? ".staff" : "[data-game-report]";
          await expect(page.locator(story.title === "Staff" ? scope : scope + " dialog")).toBeVisible();
          expect(await glassElements(page, scope + " *"), layout.name).toEqual([]);
          const small = await page.locator(`${scope} :is(${CONTROLS}):visible`).evaluateAll(nodes =>
            nodes
              .filter(node => {
                if (!node.isConnected) return false;
                const { width, height } = node.getBoundingClientRect();
                return Math.min(width, height) < 48;
              })
              .map(node => node.outerHTML.slice(0, 100)),
          );
          expect(small).toEqual([]);
          if (story.name === "GamePageScreen custom report") {
            const pairs = await page
              .locator("dialog[open] :is(button, textarea, h2, p, b, .label, .count):visible")
              .evaluateAll(nodes => {
                const hex = (rgb: string) =>
                  "#" +
                  rgb
                    .match(/\d+/g)!
                    .slice(0, 3)
                    .map(n => Number(n).toString(16).padStart(2, "0"))
                    .join("");
                return nodes.map(node => {
                  let bg = node;
                  while (getComputedStyle(bg).backgroundColor === "rgba(0, 0, 0, 0)" && bg.parentElement)
                    bg = bg.parentElement;
                  return { text: hex(getComputedStyle(node).color), bg: hex(getComputedStyle(bg).backgroundColor) };
                });
              });
            expect(pairs.length).toBeGreaterThan(9);
            for (const pair of pairs) expect(contrast(pair.text, pair.bg)).toBeGreaterThanOrEqual(4.5);
          }
        }
        if (story.title.startsWith("Studio/")) {
          if (story.name === "clips") {
            await expect(page.locator('[data-slot="wide"]')).toContainText("0:22");
            await expect(page.locator('[data-slot="pictures"]')).not.toContainText(/\d+:\d{2}/);
          }
          if (["takeoffp", "throwq"].includes(story.name)) {
            const dialog = page.getByRole("dialog");
            await expect(dialog).toBeVisible();
            await expect(dialog).toHaveAccessibleName(
              story.name === "takeoffp" ? "Take Moss Runner off Ruken?" : "Throw Moss Runner away?",
            );
          }
          const studio = page.locator(".studio");
          await expect(studio).toHaveClass(/rk-solid/);
          await expect(studio).toHaveCSS("background-color", "rgb(17, 47, 44)");
          expect(await glassElements(page, ".studio, .studio *, dialog[open], dialog[open] *"), layout.name).toEqual(
            [],
          );
          const small = await page
            .locator(`:is(.studio, dialog[open]) :is(${CONTROLS}):visible`)
            .evaluateAll(controls =>
              controls
                .filter(el => {
                  if (!el.isConnected) return false;
                  const box = el.getBoundingClientRect();
                  return box.width < 48 || box.height < 48;
                })
                .map(el => el.getAttribute("aria-label") ?? el.textContent),
            );
          expect(small, layout.name).toEqual([]);
          if (
            [
              "check",
              "autocheck",
              "sentback",
              "golive",
              "live",
              "r-page",
              "r-post",
              "r-post telling followers",
              "clips",
              "r-numbers",
              "r-numbers deeper",
              "r-numbers with what the game reported",
              "takeoffp",
              "throwq",
            ].includes(story.name)
          ) {
            const colours = await page.locator(":is(.studio, dialog[open]) *:visible").evaluateAll(elements => {
              const hex = (rgb: string) =>
                "#" +
                rgb
                  .match(/\d+/g)!
                  .slice(0, 3)
                  .map(n => Number(n).toString(16).padStart(2, "0"))
                  .join("");
              return elements.flatMap(el => {
                if (!el.isConnected) return [];
                if (![...el.childNodes].some(n => n.nodeType === Node.TEXT_NODE && n.textContent?.trim())) return [];
                for (let box: Element | null = el; box; box = box.parentElement) {
                  const bg = getComputedStyle(box).backgroundColor;
                  if (bg.startsWith("rgb("))
                    return [{ label: el.textContent, ink: hex(getComputedStyle(el).color), bg: hex(bg) }];
                }
                return [];
              });
            });
            expect(
              colours.filter(({ ink, bg }) => contrast(ink, bg) < 4.5),
              layout.name,
            ).toEqual([]);
          }
        }
        if (contained) {
          await expect(page.locator("video")).toHaveCSS("object-fit", "contain");
          await expect(page.locator(".clip img")).toHaveCSS("filter", /blur/);
          expect(await page.locator(".clip img").getAttribute("src")).toBe(
            await page.locator("video").getAttribute("poster"),
          );
        }
        if (feedBadge || gameNotes) {
          const badge = page.getByRole("img", { name: "Playtest", exact: true });
          if (story.name.endsWith("picked")) await expect(badge).toHaveCount(0);
          else {
            const size = feedBadge ? 30 : 28;
            await expect(badge.locator("svg")).toHaveCSS("width", size + "px");
            await expect(badge.locator("svg")).toHaveCSS("height", size + "px");
            await expect(badge).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
          }
          if (feedBadge || !story.name.endsWith("picked")) {
            const control = feedBadge
              ? page.getByRole("link", { name: /Orbit/ })
              : page.locator("[data-playtest] button");
            expect(await control.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(
              story.name.endsWith("can-ask") ? 56 : 48,
            );
          }
        }
        if (story.title === "Profiles/MakerPage") {
          await checkMakerPage(page, story.name, layout);
          const dialog = page.getByRole("dialog");
          if (story.name === "person failed") await expect(dialog.getByRole("alert")).toBeInViewport({ ratio: 1 });
          if (story.name === "person block long")
            expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth), layout.name).toBe(0);
          if (story.name === "person saving") {
            await expect(dialog.getByRole("button", { name: "Close" })).toBeDisabled();
            await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
            await page.keyboard.press("Escape");
            await page.mouse.click(1, 1);
            await expect(dialog).toBeVisible();
          }
          if (story.name === "person toast") await expect(page.locator(".toast")).toBeInViewport({ ratio: 1 });
        }
        if (story.title === "Profiles/MakerPage" && modal) {
          const dialog = page.getByRole("dialog");
          await expect(dialog).toHaveClass(/rk-solid/);
          await expect(dialog).toHaveCSS("background-color", "rgb(17, 47, 44)");
          if (story.name === "pmenu open") {
            await expect(dialog).toHaveAccessibleName("Pixel Fern");
            await expect(dialog.getByRole("button", { name: "Report this page" })).toHaveClass(/plain/);
            await expect(dialog.locator(".main")).toHaveCount(0);
          } else {
            await expect(dialog.locator(".main")).toHaveCSS("background-color", "rgb(0, 110, 184)");
          }
          expect(
            await dialog.evaluate(el => [el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight]),
            layout.name,
          ).toEqual([0, 0]);
        }
        if (story.title === "Play/PlayScreen" && story.name.startsWith("open")) {
          const card = page.locator("[data-play-card]");
          await expect(card).toHaveCSS("background-color", "rgb(17, 47, 44)");
          if (layout.width === 820) expect(await card.evaluate(el => el.clientWidth)).toBe(560);
          await expect(card).not.toHaveCSS("box-shadow", "none");
          await expect(card.locator("h2")).toHaveCSS("text-shadow", "none");
          await expect(card.locator(".maker")).toHaveCSS("font-size", "20px");
          await expect(card.locator("svg").first()).toHaveCSS("filter", "none");
        }
        if (
          story.title === "Play/PlayScreen" &&
          [360, 844].includes(layout.width) &&
          ["problem", "problem.unsafe"].includes(story.name)
        ) {
          const card = page.locator("[data-play-card]");
          const body = card.locator(".body");
          for (const box of [card, body]) {
            expect(await box.evaluate(el => el.scrollHeight - el.clientHeight), layout.name).toBeLessThanOrEqual(0);
          }
          const reasons = body.getByRole("button");
          await expect(reasons).toHaveCount(story.name === "problem" ? 4 : 5);
          if (story.name === "problem") await expect(reasons.last()).toHaveText("Something not OK is in it");
          for (const control of [...(await card.getByRole("button").all()), body.getByRole("textbox")]) {
            await expect(control, layout.name).toBeInViewport({ ratio: 1 });
            expect(await control.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(48);
          }
        }
        if (
          story.title === "Play/PlayScreen" &&
          /^(restart|problemsent)/.test(story.name) &&
          layout.height > layout.width
        ) {
          const box = await page.locator("[data-play-card]").boundingBox();
          expect(box?.width).toBe(layout.width === 820 ? 600 : layout.width);
          if (layout.width === 360) expect(box!.y + box!.height).toBe(layout.height);
        }
        if (story.title === "Membership/Join") {
          if (["join", "join signed-out", "join joining", "join failed", "join offline"].includes(story.name)) {
            await expect(page.getByRole("main")).not.toContainText(/How you pay|\bcard\b/i);
          }
          if (story.name === "join failed" || story.name === "join offline") await checkRetryAlert(page);
          if (story.name === "join joining") {
            await expect(page.getByRole("button", { name: /Joining/ })).toHaveAttribute("aria-busy", "true");
            await expect(page.getByRole("button", { name: "Not now" })).toBeDisabled();
          }
          if (story.name === "join" || story.name === "join signed-out") {
            const privacy = page.getByRole("link", { name: "Privacy", exact: true });
            expect(await privacy.evaluate(el => el.getBoundingClientRect().height), layout.name).toBeGreaterThanOrEqual(
              48,
            );
          }
          if (story.name === "pay failed" || story.name === "pay offbuy") {
            const another = page.getByRole("button", { name: "Use another card" });
            await expect(another, layout.name).toHaveCSS("background-color", "rgb(17, 47, 44)");
            await expect(page.locator(".tile").filter({ has: another }), layout.name).toHaveCSS(
              "background-color",
              "rgb(0, 79, 70)",
            );
          }
        }
        if (modal) await checkCardLayout(page, story, layout.name);
        if (story.title.endsWith("GettingInSheets")) await checkSheet(page, story.name, layout.height);
        if (/PickerList| (ccpick|yrpick|pickc?)$/.test(story.name)) {
          const choices = page.locator(".picker:visible .choice");
          await choices.nth(-2).press("ArrowDown");
          await expect(choices.last()).toBeFocused();
          await checkRing(page, ".picker:visible .list");
        }
        if (story.name === "CookiesNotice, what always stays") {
          await page.locator(".notice .main").press(tabKey(page));
          await expect(page.locator(".notice .link")).toBeFocused();
          await checkRing(page, ".notice");
        }
      }
    });

    // A story tagged "display" shows something with nothing to press (a pill, a spinner); the test holds it to that.
    if (story.tags?.includes("display")) {
      test("has nothing to press, as its tag says", async ({ page }) => {
        await page.goto(storyPath(story.id));
        await settled(page);
        // A line the page moves the focus to is not a control, and nor is a button in a card that is closed: neither Tab
        // nor the gamepad stops there.
        await expect(
          page
            .locator(`#storybook-root :is(${CONTROLS})`)
            .and(page.locator(`:not(p[tabindex="-1"])`))
            .filter({ visible: true }),
        ).toHaveCount(0);
      });
      return;
    }

    // A story tagged "pad-only" shows a control that exists only while a gamepad is in use (GamepadHelpButton): a key
    // press hides it, as it should, so pad.pw.ts drives it with the stand-in pad alone.
    if (story.tags?.includes("pad-only")) return;

    // One pixel to the point: a walk asks only where the focus goes, and at Safari's double density WebKit on CI spends most
    // of it drawing. The layout test above keeps the double density, where a fraction of a point can show.
    test.describe(() => {
      test.use({ deviceScaleFactor: 1 });
      test("keys and the gamepad reach every control, with the ring showing", async ({ page }) => {
        await plugInPad(page);
        await page.setViewportSize(LAYOUTS[3]);
        await page.goto(storyPath(story.id));
        await settled(page);
        await firstTab(page);
        const ring = await page.evaluate(() => {
          const focused = document.activeElement;
          if (!(focused instanceof HTMLElement) || focused === document.body) return null;
          // A field draws its ring on the box around it (`.box:has(input:focus-visible)`), so the ring may sit on the
          // control or on one of the two boxes that hold it.
          const holders = [focused, focused.parentElement, focused.parentElement?.parentElement];
          const drawn = holders.find(el => el instanceof HTMLElement && getComputedStyle(el).outlineStyle !== "none");
          return { visible: focused.matches(":focus-visible"), outline: drawn ? "drawn" : "none" };
        });
        expect(ring, "Tab reached nothing").not.toBeNull();
        expect(ring?.visible).toBe(true);
        expect(ring?.outline, "the ring is drawn").not.toBe("none");
        if (story.title === "Play/PlayScreen" && (await page.locator("[data-play-card]").count())) {
          const controls = page.locator("[data-play-card] :is(button, textarea):enabled");
          await controls.last().press(tabKey(page));
          await expect(controls.first()).toBeFocused();
          await checkRing(page, "[data-play-card]");
          await page.keyboard.press("Shift+" + tabKey(page));
          await expect(controls.last()).toBeFocused();
        }
        await padReachesEverything(page);
      });
    });

    test("Enter and Space press the control Tab reaches", async ({ page }) => {
      await page.setViewportSize(LAYOUTS[3]);
      for (const key of ["Enter", " "]) {
        await page.goto(storyPath(story.id));
        await settled(page);
        await firstTab(page);
        // Tabs choose as the focus moves (the arrows, as a tab list works), so Enter and Space have nothing left to
        // do there: an arrow must choose the next tab instead.
        const onTab = await page.evaluate(() => document.activeElement?.getAttribute("role") === "tab");
        // A field takes typing, not presses: there a letter must land in it.
        if (await page.evaluate(typed => document.activeElement?.matches(typed) ?? false, TYPED)) {
          const numeric = await page.evaluate(() =>
            /numeric|tel|decimal/.test(document.activeElement?.getAttribute("inputmode") ?? ""),
          );
          // A full field takes no more, as it should: one letter comes out first, so typing has room to land.
          const full = await page.evaluate(() => {
            const field = document.activeElement as HTMLInputElement;
            return field.maxLength > 0 && field.value.length >= field.maxLength;
          });
          if (full) {
            // WebKit puts the caret at the start of a tabbed-to box, where Backspace takes nothing out: start from the end.
            await page.evaluate(() => {
              const field = document.activeElement as HTMLInputElement;
              // Some input types (email, number) have no caret to place; they start at the end anyway.
              if (/^(text|search|tel|url|password)$|^$/.test(field.type) || field.tagName === "TEXTAREA")
                field.setSelectionRange(field.value.length, field.value.length);
            });
            await page.keyboard.press("Backspace");
          }
          const before = await page.evaluate(() => (document.activeElement as HTMLInputElement).value);
          await page.keyboard.type(numeric ? "1" : "a");
          expect(
            await page.evaluate(() => (document.activeElement as HTMLInputElement).value),
            "typing put nothing in the field",
          ).not.toBe(before);
          return;
        }
        // Native links activate on Enter. Space must leave the link alone so the page can scroll.
        const link = await page.evaluate(() => document.activeElement instanceof HTMLAnchorElement);
        await stepOffChosen(page);
        await countPresses(page);
        await page.keyboard.press(onTab ? "ArrowRight" : key === " " ? "Space" : key);
        // FeedScreen tabs use manual activation. Arrows move focus, then Enter or Space chooses.
        if (onTab && story.name.startsWith("FeedScreen")) await page.keyboard.press(key === " " ? "Space" : key);
        if (link && key === " ") expect(await presses(page), "Space activated a link").toBe(0);
        else expect(await presses(page), `${key === " " ? "Space" : key} pressed nothing`).toBeGreaterThan(0);
      }
    });

    test("a click shows no ring", async ({ page }) => {
      await page.setViewportSize(LAYOUTS[3]);
      await page.goto(storyPath(story.id));
      await settled(page);
      test.skip((await firstControl(page).count()) === 0, "nothing here takes a press: it is busy");
      await firstControl(page).click();
      expect(await ringShows(page)).toBe(false);
    });

    test("a tap on a phone presses it, with no ring", async ({ browser }) => {
      const phone = await browser.newContext({ hasTouch: true, viewport: LAYOUTS[0] });
      const page = await phone.newPage();
      await page.goto(storyPath(story.id));
      await settled(page);
      const control = firstControl(page);
      if ((await control.count()) === 0) {
        await phone.close();
        test.skip(true, "nothing here takes a press: it is busy");
      }
      await control.evaluate(el => {
        (window as unknown as { pressed: number }).pressed = 0;
        el.addEventListener("click", () => (window as unknown as { pressed: number }).pressed++);
      });
      await control.tap();
      expect(await presses(page), "the tap pressed nothing").toBeGreaterThan(0);
      expect(await ringShows(page)).toBe(false);
      await phone.close();
    });
  });
}

/** A control that takes typing: a text box of any kind, or several lines. */
const TYPED =
  "textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file]):not([type=range])";

/** The first control a person sees in the story that takes a press now: not busy, not behind an open card. */
function firstControl(page: Page) {
  return page
    .locator(
      `#storybook-root :is(${CONTROLS}):not([aria-disabled='true']):not([inert], [inert] *):not(html:has(dialog:modal) :not(dialog:modal *))`,
    )
    .filter({ visible: true })
    .first();
}

/**
 * Tab lands on the chosen choice of a group, where Enter and Space rightly change nothing; so the focus moves
 * to the next one not chosen, and the keys must choose it.
 */
async function stepOffChosen(page: Page): Promise<void> {
  await page.evaluate(() => {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement)) return;
    const role = focused.getAttribute("role");
    if (role !== "radio") return;
    if (focused.getAttribute("aria-selected") !== "true" && focused.getAttribute("aria-checked") !== "true") return;
    const group = focused.closest("[role=tablist], [role=radiogroup]") ?? focused.parentElement;
    const other = [...(group?.querySelectorAll<HTMLElement>(`[role=${role}]`) ?? [])].find(
      el => el !== focused && el.getAttribute("aria-selected") !== "true" && el.getAttribute("aria-checked") !== "true",
    );
    other?.focus();
  });
}

/**
 * Counts presses on the focused control from now on: a click, as a key or a tap makes one, or a change to what it
 * shows (pressed, checked, chosen or its state), for the controls that answer a key without a click.
 */
async function countPresses(page: Page): Promise<void> {
  await page.evaluate(() => {
    const where = window as unknown as { pressed: number };
    where.pressed = 0;
    const focused = document.activeElement;
    focused?.addEventListener("click", () => where.pressed++);
    const watched = focused?.getAttribute("role") === "tab" ? focused.closest("[role=tablist]") : focused;
    if (watched)
      new MutationObserver(() => where.pressed++).observe(watched, {
        attributes: true,
        subtree: true,
        attributeFilter: ["aria-pressed", "aria-checked", "aria-selected", "aria-expanded", "data-state"],
      });
  });
}

const presses = (page: Page) => page.evaluate(() => (window as unknown as { pressed: number }).pressed);

/**
 * Whether a ring is drawn on what holds the focus. Safari leaves the focus where it was on a click (a card keeps it,
 * and a card never draws a ring on itself), so the test asks what a person sees: a focus-visible element with its
 * ring line drawn. A field draws its ring on the box around it, so the two boxes that hold it count too.
 */
const ringShows = (page: Page) =>
  page.evaluate(() => {
    const focused = document.activeElement;
    if (!(focused instanceof HTMLElement) || focused === document.body || !focused.matches(":focus-visible"))
      return false;
    const holders = [focused, focused.parentElement, focused.parentElement?.parentElement];
    return holders.some(el => el instanceof HTMLElement && getComputedStyle(el).outlineStyle !== "none");
  });

async function checkMakerPage(page: Page, name: string, layout: { name: string; height: number }) {
  if (name === "PageColours Wada") {
    // Search is in the rail on a computer.
    const buttons = page.locator("header button.round:visible"),
      count = layout.name === "computer" ? 3 : 4;
    await expect(buttons).toHaveCount(count);
    const colours = await buttons.evaluateAll(nodes =>
      nodes.map(button => {
        const hex = (rgb: string) =>
          "#" +
          rgb
            .match(/\d+/g)!
            .map(n => Number(n).toString(16).padStart(2, "0"))
            .join("");
        return {
          ink: hex(getComputedStyle(button.querySelector("svg")!).color),
          card: hex(getComputedStyle(button).backgroundColor),
        };
      }),
    );
    for (const { ink, card } of colours) {
      expect([ink, card], layout.name).toEqual([wada.text, wada.card]);
      expect(contrast(ink, card), layout.name).toBeGreaterThanOrEqual(4.5);
    }
    await page.keyboard.press(tabKey(page));
    await expect(buttons.first()).toBeFocused();
    await expect(buttons.first()).toHaveCSS(
      "outline-color",
      await buttons.first().evaluate(el => getComputedStyle(el).color),
    );
    for (let i = 1; i < count; i++) {
      await page.keyboard.press(tabKey(page));
      await expect(buttons.nth(i)).toBeFocused();
    }
    await page.keyboard.press("Enter");
    await expect(page.locator("#pmenu")).toHaveAttribute("data-state", "rest");
    await page.keyboard.press(tabKey(page));
    const focused = page.locator("dialog :focus");
    await expect(focused).toHaveCSS("outline-width", "3px");
    await expect(focused).toHaveCSS("outline-style", "solid");
    await expect(focused).toHaveCSS("outline-color", "rgb(255, 255, 255)");
  }
  if (name === "under 18" || name === "games top" || name === "one game") {
    const games = page.locator(".games a.game");
    await expect(games).toHaveCount(name === "one game" ? 1 : 2);
    const content = (await page.locator(".games").boundingBox())!;
    const first = (await games.first().boundingBox())!;
    const last = (await games.last().boundingBox())!;
    expect(first.y, layout.name).toBe(last.y);
    expect(first.width, layout.name).toBeLessThanOrEqual(224);
    expect(first.width, layout.name).toBeCloseTo(last.width, 1);
    expect(Math.abs(first.x - content.x), layout.name).toBeLessThan(1);
  }
  if (name === "report rest" && layout.height === 640) {
    await expect(page.locator(".report .what")).toBeInViewport({ ratio: 1 });
    await expect(page.locator(".report .question")).toBeInViewport({ ratio: 1 });
  }
  if (name === "report filled") {
    await expect(page.getByRole("radio", { checked: true })).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("textbox")).toBeInViewport({ ratio: 1 });
  }
  if (name === "report saved") await expect(page.locator("dialog .done .icon.big")).toBeVisible();
}

async function checkCardLayout(page: Page, story: StoryEntry, layout: string) {
  const headers = page.locator("dialog[open] .top:visible:has(+ .body)");
  if (story.title === "Accounts/Settings") await expect(headers).toHaveCount(1);
  const overlaps = await headers.evaluateAll(tops =>
    tops.map(top => {
      // A shrinking flex item can leave its title outside its own box.
      const bottom = Math.max(
        top.getBoundingClientRect().bottom,
        ...Array.from(top.children, child => child.getBoundingClientRect().bottom),
      );
      return bottom - top.nextElementSibling!.getBoundingClientRect().top;
    }),
  );
  for (const overlap of overlaps) expect(overlap, layout).toBeLessThanOrEqual(0);

  if (story.name.startsWith("LinkComputerPage") || story.title === "Playtests") {
    const dialog = page.getByRole("dialog");
    expect(await dialog.evaluate(el => el.scrollWidth - el.clientWidth), layout).toBe(0);
    const targets = await dialog.locator(`:is(${CONTROLS}):visible`).evaluateAll(controls =>
      controls.map(control => {
        const { width, height } = control.getBoundingClientRect();
        return Math.min(width, height);
      }),
    );
    expect(Math.min(...targets), layout).toBeGreaterThanOrEqual(48);
  }
}

async function checkSheet(page: Page, name: string, height: number) {
  const card = page.getByRole("dialog");
  const look = await card.evaluate(el => {
    const style = getComputedStyle(el);
    const main = el.querySelector(".main");
    const grid = el.querySelector("form");
    const title = el.querySelector("h2")!;
    return {
      solid: el.classList.contains("rk-solid"),
      felt: style.backgroundColor,
      filter: style.backdropFilter,
      sage: style.getPropertyValue("--sage").trim(),
      glassButton: !!el.querySelector(".rk-glass-pay"),
      button: main && getComputedStyle(main).backgroundColor,
      overflow: el.scrollHeight - el.clientHeight,
      oneLine: title.getBoundingClientRect().height <= Math.ceil(parseFloat(getComputedStyle(title).lineHeight)),
      alignment: grid && getComputedStyle(grid).alignItems,
      fieldHeights: [...el.querySelectorAll("form > .field > .rk-field")].map(
        field => field.getBoundingClientRect().height,
      ),
    };
  });
  // Sage on opaque felt has 8.49:1 contrast, independent of the clip behind the dialog.
  expect(look).toMatchObject({
    solid: true,
    felt: "rgb(17, 47, 44)",
    sage: "#b4cdc2",
    filter: "none",
    glassButton: false,
  });
  if (look.button) expect(look.button).toBe("rgb(0, 110, 184)");
  if (height <= 390 && look.alignment) {
    expect(look.alignment).toBe("start");
    for (const h of look.fieldHeights) expect(h).toBeLessThanOrEqual(48);
  }
  if (["signin locked", "parent blank", "code waiting", "signup blank"].includes(name)) expect(look.overflow).toBe(0);
  if (name === "signup blank") expect(look.oneLine).toBe(true);
  // Only Canada asks for the province before the text, and only Quebec says 14.
  const age = card.getByText(/You need to be \d+ or older\./);
  if (name === "signup blank" || name === "young too-young") await expect(age).toContainText("13 or older");
  if (["signup quebec", "young quebec", "about too-young"].includes(name))
    await expect(age).toContainText("14 or older");
  if (name === "signup blank") await expect(card.getByRole("button", { name: /^(State|Province)/ })).toHaveCount(0);
  if (["signup canada", "signup noprovince", "signup quebec"].includes(name)) {
    const picked = name === "signup quebec",
      asked = name === "signup noprovince";
    await expect(
      card.getByRole("button", { name: picked ? "Province, Quebec" : "Province", exact: true }),
    ).toBeVisible();
    // The press says what is missing, so the button is never grey for it.
    await expect(card.locator(".main")).toBeEnabled();
    await expect(card.getByRole("alert")).toHaveText(asked ? ["Pick your province first."] : []);
    if (asked)
      await expect(card.getByRole("button", { name: "Province", exact: true })).toHaveAccessibleDescription(
        "Pick your province first.",
      );
  }
  if (name === "signin locked") {
    await expect(card.getByRole("alert")).toHaveCount(1);
    await expect(card.getByRole("alert")).toContainText("we'll text you a code");
    await expect(card.getByRole("button", { name: "Forgot your password?" })).toHaveCount(0);
  }
}

async function checkRing(page: Page, container: string) {
  const clearance = await page.locator(container).evaluate(box => {
    const focused = document.activeElement!;
    const style = getComputedStyle(focused);
    const ring = parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const outer = box.getBoundingClientRect();
    const inner = focused.getBoundingClientRect();
    return {
      ring,
      space: Math.min(
        inner.left - outer.left,
        outer.right - inner.right,
        inner.top - outer.top,
        outer.bottom - inner.bottom,
      ),
    };
  });
  expect(clearance.ring).toBeGreaterThan(0);
  expect(clearance.space).toBeGreaterThanOrEqual(clearance.ring);
}

async function checkRetryAlert(page: Page) {
  const alert = page.getByRole("alert");
  await expect(alert).toBeInViewport({ ratio: 1 });
  const line = (await alert.boundingBox())!;
  const retry = (await page.getByRole("button", { name: "Try again" }).boundingBox())!;
  expect(line.y + line.height).toBeLessThanOrEqual(retry.y);
  expect(
    await alert.evaluate(el => {
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return [left + 1, right - 1].every(x =>
        [top + 1, bottom - 1].every(y => el.contains(document.elementFromPoint(x, y))),
      );
    }),
  ).toBe(true);
}
