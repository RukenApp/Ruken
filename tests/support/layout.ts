// Measuring a screen from its boxes, as a person would see it (REVIEW.md: measure, do not eyeball): nothing spills past
// the screen edge and no two controls overlap. The catalogue test and the journeys both use it.
import type { Page } from "@playwright/test";
import { movesHaveEnded } from "./wait.ts";

/** What a person can press, shown on screen. */
export const CONTROLS = "button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [role=switch]:not([disabled]), [role=tab]:not([disabled]), [role=radio]:not([disabled]), [tabindex='0']";

/** Nothing spilling and no two controls overlapping on the screen once it is at rest; each problem in words. */
export async function layoutProblems(page: Page): Promise<string[]> {
  return measureControls(page, false);
}

/** Fixed screens must keep every control inside the viewport, even before clipping. */
export async function viewportProblems(page: Page): Promise<string[]> {
  return measureControls(page, true);
}

async function measureControls(page: Page, viewport: boolean): Promise<string[]> {
  await movesHaveEnded(page);
  return page.evaluate(({ selector, viewport }) => {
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
    // Nothing behind an open card takes a press: the browser itself shuts off all that is outside the top modal dialog,
    // another card under it too. The top one is the last, as in src/lib/pad/pad-focus.ts.
    const card = [...document.querySelectorAll("dialog:modal")].at(-1);
    const shown = [...document.querySelectorAll(selector)].filter(
      (el) => (el as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && el.closest("[inert]") === null
        && (!card || card.contains(el)),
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
      if (bar === null || bar.contains(under)) return false;
      // A bar sticks inside the box it is in, and a parent with `display: contents` has no box.
      let holder = bar.parentElement;
      while (holder && getComputedStyle(holder).display === "contents") holder = holder.parentElement;
      return holder !== null && holder.contains(under);
    };
    // The solid menu floats over the page, which scrolls under it. Scrolled to its end, the page must bring the control clear of the menu.
    const coveredByMenu = (under: Element, over: Element) => {
      const menu = over.closest("[data-pad-menubar]");
      if (menu === null || menu.contains(under)) return false;
      const look = getComputedStyle(menu);
      if (look.position !== "fixed" || look.backgroundColor === "rgba(0, 0, 0, 0)") return false;
      for (let at: Element | null = under; at; at = at.parentElement) if (/fixed|sticky/.test(getComputedStyle(at).position)) return false;
      const left = root.scrollHeight - innerHeight - scrollY;
      return under.getBoundingClientRect().bottom - left <= menu.getBoundingClientRect().top;
    };
    for (const { el, box } of boxes) {
      const { left, right, top, bottom } = box.whole;
      if ((viewport || !scrollsAcross(el)) && (left < -1 || right > innerWidth + 1))
        found.push(`"${name(el)}" spills past the screen edge`);
      if (viewport && (top < -1 || bottom > innerHeight + 1))
        found.push(`"${name(el)}" runs from ${top} to ${bottom} on a screen of height ${innerHeight}`);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const b = boxes[j]!;
        if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
        if (coveredByBar(a.el, b.el) || coveredByBar(b.el, a.el)) continue;
        if (coveredByMenu(a.el, b.el) || coveredByMenu(b.el, a.el)) continue;
        const across = Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left);
        const down = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
        if (across > 1 && down > 1) found.push(`"${name(a.el)}" and "${name(b.el)}" overlap`);
      }
    return found;
  }, { selector: CONTROLS, viewport });
}

/** How far in from what its tile holds each tile's title starts, in pixels. 0 is lined up. */
export async function tileTitleOffsets(page: Page): Promise<number[]> {
  return page.locator(".tile").evaluateAll((all) => all.map((tile) =>
    Math.round(tile.querySelector("h2")!.getBoundingClientRect().left - tile.querySelector(".body")!.getBoundingClientRect().left)));
}

/** Nothing running past the bottom of the screen: the page does not scroll down, and no `selector` box ends below it. */
export async function heightProblems(page: Page, selector: string): Promise<string[]> {
  return page.evaluate((selector) => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollHeight > innerHeight + 1) found.push(`the page is ${root.scrollHeight}px tall on a ${innerHeight}px screen`);
    for (const el of document.querySelectorAll(selector)) {
      const { top, bottom } = el.getBoundingClientRect();
      if (top < -1 || bottom > innerHeight + 1) found.push(`"${selector}" runs from ${Math.round(top)}px to ${Math.round(bottom)}px on a ${innerHeight}px screen`);
    }
    return found;
  }, selector);
}

/** On a public page: what has the focus, whether it is in the page itself, and whether the top row or the screen's edge hides any of it. */
export const focused = (page: Page) => page.evaluate(() => {
  const at = document.activeElement!, box = at.getBoundingClientRect(), row = document.querySelector("header.top")!;
  const top = row.contains(at) || at.matches(".skip") ? 0 : row.getBoundingClientRect().bottom;
  return {
    name: at.textContent!.trim(), inPage: at.closest("#the-page") !== null,
    hidden: at !== document.body && (top - box.top > 1 || box.bottom - innerHeight > 1),
  };
});
