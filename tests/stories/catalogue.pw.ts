// The catalogue test (spec 2026-12-12, criteria 3 to 5): every story of the built catalogue, at the four layouts plus
// the smallest phone, waits on its `data-state`, then checks that nothing spills past the screen and no two controls
// overlap (measured from boxes), that Tab reaches a control with the ring showing, and that the gamepad reaches every
// control Tab reaches.
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { storyHasSettled, storyPath, tabKey, type StoryEntry } from "./support/story.ts";
import { padReachesEverything, plugInPad } from "./support/pad.ts";

const LAYOUTS = [
  { name: "small phone", width: 360, height: 640 },
  { name: "tablet upright", width: 820, height: 1180 },
  { name: "phone sideways", width: 844, height: 390 },
  { name: "computer", width: 1440, height: 900 },
] as const;

const index = JSON.parse(readFileSync(join(process.cwd(), "storybook-static/index.json"), "utf8")) as {
  entries: Record<string, StoryEntry>;
};
const stories = Object.values(index.entries).filter((entry) => entry.type === "story");

/** What a person can press, shown on screen. */
const CONTROLS = "button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [role=switch]:not([disabled]), [role=tab]:not([disabled]), [role=radio]:not([disabled]), [tabindex='0']";

async function problems(page: Page): Promise<string[]> {
  return page.evaluate((selector) => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > innerWidth + 1) found.push(`the page is ${root.scrollWidth}px wide on a ${innerWidth}px screen`);
    const name = (el: Element) => (el.getAttribute("aria-label") ?? el.textContent ?? el.tagName).trim().slice(0, 40);
    const scrollsAcross = (el: Element) => {
      for (let at = el.parentElement; at; at = at.parentElement) {
        const look = getComputedStyle(at);
        if (/auto|scroll/.test(look.overflowX) && at.scrollWidth > at.clientWidth) return true;
      }
      return false;
    };
    const shown = [...document.querySelectorAll(selector)].filter(
      (el) => (el as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.closest("[inert]") === null,
    );
    // A box counts only for the part a scrolling or clipping parent lets show: a field scrolled under a card's footer
    // is hidden by the card body, not overlapping the footer's button.
    const seen = (el: Element) => {
      const r = el.getBoundingClientRect();
      let { left, right, top, bottom } = r;
      for (let at = el.parentElement; at; at = at.parentElement) {
        const look = getComputedStyle(at);
        if (look.overflowX === "visible" && look.overflowY === "visible") continue;
        const clip = at.getBoundingClientRect();
        if (look.overflowX !== "visible") {
          left = Math.max(left, clip.left);
          right = Math.min(right, clip.right);
        }
        if (look.overflowY !== "visible") {
          top = Math.max(top, clip.top);
          bottom = Math.min(bottom, clip.bottom);
        }
      }
      return { left, right: Math.max(left, right), top, bottom: Math.max(top, bottom), whole: r };
    };
    const boxes = shown.map((el) => ({ el, box: seen(el) }));
    // A solid sticky bar (a card's button row) is drawn over the content scrolling under it, on purpose.
    const solidBar = (el: Element) => {
      for (let at: Element | null = el; at; at = at.parentElement) {
        const look = getComputedStyle(at);
        if (look.position === "sticky") return look.backgroundColor !== "rgba(0, 0, 0, 0)" ? at : null;
      }
      return null;
    };
    const coveredByBar = (under: Element, over: Element) => {
      const bar = solidBar(over);
      return bar !== null && !bar.contains(under) && bar.parentElement !== null && bar.parentElement.contains(under);
    };
    for (const { el, box } of boxes)
      if (!scrollsAcross(el) && (box.whole.left < -1 || box.whole.right > innerWidth + 1)) found.push(`"${name(el)}" spills past the screen edge`);
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (coveredByBar(a.el, b.el) || coveredByBar(b.el, a.el)) continue;
        const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (across > 1 && down > 1) found.push(`"${name(a.el)}" and "${name(b.el)}" overlap`);
      }
    return found;
  }, CONTROLS);
}

for (const story of stories) {
  test.describe(`${story.title} / ${story.name}`, () => {
    test("fits every layout, with nothing spilling or overlapping", async ({ page }) => {
      for (const layout of LAYOUTS) {
        await page.setViewportSize(layout);
        await page.goto(storyPath(story.id));
        await storyHasSettled(page);
        expect(await problems(page), layout.name).toEqual([]);
      }
    });

    // A story tagged "display" shows something with nothing to press (a pill, a spinner); the test holds it to that.
    if (story.tags?.includes("display")) {
      test("has nothing to press, as its tag says", async ({ page }) => {
        await page.goto(storyPath(story.id));
        await storyHasSettled(page);
        await expect(page.locator(`#storybook-root :is(${CONTROLS})`)).toHaveCount(0);
      });
      return;
    }

    // A story tagged "pad-only" shows a control that exists only while a gamepad is in use (GamepadHelpButton): a key
    // press hides it, as it should, so pad.pw.ts drives it with the stand-in pad alone.
    if (story.tags?.includes("pad-only")) return;

    test("keys and the gamepad reach every control, with the ring showing", async ({ page }) => {
      await plugInPad(page);
      await page.setViewportSize(LAYOUTS[3]);
      await page.goto(storyPath(story.id));
      await storyHasSettled(page);
      await page.keyboard.press(tabKey(page));
      const ring = await page.evaluate(() => {
        const focused = document.activeElement;
        if (!(focused instanceof HTMLElement) || focused === document.body) return null;
        // A field draws its ring on the box around it (`.box:has(input:focus-visible)`), so the ring may sit on the
        // control or on one of the two boxes that hold it.
        const holders = [focused, focused.parentElement, focused.parentElement?.parentElement];
        const drawn = holders.find((el) => el instanceof HTMLElement && getComputedStyle(el).outlineStyle !== "none");
        return { visible: focused.matches(":focus-visible"), outline: drawn ? "drawn" : "none" };
      });
      expect(ring, "Tab reached nothing").not.toBeNull();
      expect(ring?.visible).toBe(true);
      expect(ring?.outline, "the ring is drawn").not.toBe("none");
      await padReachesEverything(page);
    });

    test("Enter and Space press the control Tab reaches", async ({ page }) => {
      await page.setViewportSize(LAYOUTS[3]);
      for (const key of ["Enter", " "]) {
        await page.goto(storyPath(story.id));
        await storyHasSettled(page);
        await page.keyboard.press(tabKey(page));
        // Tabs choose as the focus moves (the arrows, as a tab list works), so Enter and Space have nothing left to
        // do there: an arrow must choose the next tab instead.
        const onTab = await page.evaluate(() => document.activeElement?.getAttribute("role") === "tab");
        // A field takes typing, not presses: there a letter must land in it.
        if (await page.evaluate((typed) => document.activeElement?.matches(typed) ?? false, TYPED)) {
          const numeric = await page.evaluate(() => /numeric|tel|decimal/.test(document.activeElement?.getAttribute("inputmode") ?? ""));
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
          expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).value), "typing put nothing in the field").not.toBe(before);
          return;
        }
        await stepOffChosen(page);
        await countPresses(page);
        await page.keyboard.press(onTab ? "ArrowRight" : key === " " ? "Space" : key);
        expect(await presses(page), `${key === " " ? "Space" : key} pressed nothing`).toBeGreaterThan(0);
      }
    });

    test("a click shows no ring", async ({ page }) => {
      await page.setViewportSize(LAYOUTS[3]);
      await page.goto(storyPath(story.id));
      await storyHasSettled(page);
      test.skip((await firstControl(page).count()) === 0, "nothing here takes a press: it is busy");
      await firstControl(page).click();
      expect(await ringShows(page)).toBe(false);
    });

    test("a tap on a phone presses it, with no ring", async ({ browser }) => {
      const phone = await browser.newContext({ hasTouch: true, viewport: LAYOUTS[0] });
      const page = await phone.newPage();
      await page.goto(storyPath(story.id));
      await storyHasSettled(page);
      const control = firstControl(page);
      if ((await control.count()) === 0) {
        await phone.close();
        test.skip(true, "nothing here takes a press: it is busy");
      }
      await control.evaluate((el) => {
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
const TYPED = "textarea, input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=file]):not([type=range])";

/** The first control a person sees in the story that takes a press now: not busy, not behind an open card. */
function firstControl(page: Page) {
  return page
    .locator(`#storybook-root :is(${CONTROLS}):not([aria-disabled='true']):not([inert], [inert] *)`)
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
      (el) => el !== focused && el.getAttribute("aria-selected") !== "true" && el.getAttribute("aria-checked") !== "true",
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
    if (!(focused instanceof HTMLElement) || focused === document.body || !focused.matches(":focus-visible")) return false;
    const holders = [focused, focused.parentElement, focused.parentElement?.parentElement];
    return holders.some((el) => el instanceof HTMLElement && getComputedStyle(el).outlineStyle !== "none");
  });
