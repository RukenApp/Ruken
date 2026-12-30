// Measuring a screen from its boxes, as a person would see it (REVIEW.md: measure, do not eyeball): nothing spills past
// the screen edge and no two controls overlap. The catalogue test and the journeys both use it.
import type { Page } from "@playwright/test";
import { movesHaveEnded } from "./wait.ts";

/** What a person can press, shown on screen. */
export const CONTROLS =
  "button:not([disabled]), a[href], input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [role=switch]:not([disabled]), [role=tab]:not([disabled]), [role=radio]:not([disabled]), [tabindex='0']";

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
  return page.evaluate(
    ({ selector, viewport }) => {
      const found: string[] = [];
      const root = document.documentElement;
      if (root.scrollWidth > innerWidth + 1)
        found.push(`the page is ${root.scrollWidth}px wide on a ${innerWidth}px screen`);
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
        el =>
          (el as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) &&
          el.closest("[inert]") === null &&
          (!card || card.contains(el)),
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
      const boxes = shown.map(el => ({ el, box: seen(el) }));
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
      // The solid menu floats over the page, which scrolls under it, and so does the cookie card beside a public page. Scrolled to its
      // end, the page must bring the control clear of either.
      const coveredByMenu = (under: Element, over: Element) => {
        const menu = over.closest('[data-pad-menubar], div[role="dialog"]');
        if (menu === null || menu.contains(under)) return false;
        const solid = [menu, ...menu.children].some(
          part => getComputedStyle(part).backgroundColor !== "rgba(0, 0, 0, 0)",
        );
        if (getComputedStyle(menu).position !== "fixed" || !solid) return false;
        for (let at: Element | null = under; at; at = at.parentElement)
          if (/fixed|sticky/.test(getComputedStyle(at).position)) return false;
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
    },
    { selector: CONTROLS, viewport },
  );
}

/** Words that run out of the button or field they are in, past the screen's edge, over other words, or are cut short; each in words. */
export async function wordsThatDontFit(page: Page): Promise<string[]> {
  return page.evaluate(
    controls => {
      const found = new Set<string>(),
        card = [...document.querySelectorAll("dialog:modal")].at(-1);
      const lines: { el: HTMLElement; text: string; boxes: DOMRect[] }[] = [];
      // A field's own words, before anyone types: the browser cuts them and tells nobody.
      const pen = document.createElement("canvas").getContext("2d")!;
      for (const field of (card ?? document).querySelectorAll("input")) {
        if (
          !field.placeholder ||
          field.value ||
          !field.checkVisibility({ visibilityProperty: true, opacityProperty: true })
        )
          continue;
        const look = getComputedStyle(field),
          quiet = getComputedStyle(field, "::placeholder");
        pen.font = `${quiet.fontWeight} ${quiet.fontSize} ${quiet.fontFamily}`;
        if (
          pen.measureText(field.placeholder).width >
          field.clientWidth - parseFloat(look.paddingLeft) - parseFloat(look.paddingRight) + 1
        )
          found.add(`"${field.placeholder.slice(0, 40)}" is cut short`);
      }
      const walk = document.createTreeWalker(card ?? document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const node = walk.currentNode,
          el = node.parentElement!,
          text = node.textContent!.trim();
        if (
          !text ||
          el.closest("script, style, svg, [inert]") ||
          !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
        )
          continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        let boxes = [...range.getClientRects()].filter(({ width, height }) => width > 1 && height > 1);
        if (!boxes.length) continue;
        const said = `"${text.slice(0, 40)}"`,
          own = getComputedStyle(el);
        // Words for a screen reader alone sit in a box of one pixel.
        let hidden = false,
          slides = false,
          cut = false;
        for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
          const look = getComputedStyle(at),
            box = at.getBoundingClientRect();
          if (look.display === "contents") continue;
          if (box.width <= 2 || box.height <= 2) hidden = true;
          // What a list has scrolled away isn't on the screen, nor is the part of a line that its edge cuts off.
          if (/auto|scroll/.test(look.overflowY))
            boxes = boxes
              .filter(({ top, bottom }) => bottom > box.top + 1 && top < box.bottom - 1)
              .map(
                ({ left, width, top, bottom }) =>
                  new DOMRect(
                    left,
                    Math.max(top, box.top),
                    width,
                    Math.min(bottom, box.bottom) - Math.max(top, box.top),
                  ),
              );
          if (/auto|scroll/.test(look.overflowX) && at.scrollWidth > at.clientWidth) slides = true;
          if (
            !slides &&
            /hidden|clip/.test(look.overflowX) &&
            boxes.some(({ left, right }) => left < box.left - 1 || right > box.right + 1)
          )
            cut = true;
          if (
            /hidden|clip/.test(look.overflowY) &&
            !/auto|scroll/.test(look.overflowY) &&
            boxes.some(({ bottom, height }) => bottom > box.bottom + height * 0.4)
          )
            cut = true;
          // A picture button's word stands under it, with no edge of its own to run over.
          const drawn =
            look.backgroundImage !== "none" ||
            look.backgroundColor !== "rgba(0, 0, 0, 0)" ||
            look.boxShadow !== "none" ||
            look.borderTopWidth !== "0px";
          if (
            at.matches(controls) &&
            drawn &&
            !cut &&
            boxes.some(
              one =>
                one.left < box.left - 1 ||
                one.right > box.right + 1 ||
                one.top < box.top - 3 ||
                one.bottom > box.bottom + 3,
            )
          )
            found.add(`${said} runs out of its button`);
        }
        if (hidden || !boxes.length) continue;
        if (cut) found.add(`${said} is cut short`);
        else if (!slides && boxes.some(({ left, right }) => left < -1 || right > innerWidth + 1))
          found.add(`${said} runs past the screen's edge`);
        if (!cut && !slides && own.position !== "absolute") lines.push({ el, text: said, boxes });
      }
      for (let i = 0; i < lines.length; i++)
        for (let j = i + 1; j < lines.length; j++) {
          const a = lines[i]!,
            b = lines[j]!;
          // Only words laid out side by side in one place: a bar over a page is meant to be over it.
          if (a.el.offsetParent !== b.el.offsetParent) continue;
          if (
            a.boxes.some(one =>
              b.boxes.some(
                two =>
                  Math.min(one.right, two.right) - Math.max(one.left, two.left) > 2 &&
                  // A line's box is taller than its letters, so tight lines share some of it.
                  Math.min(one.bottom, two.bottom) - Math.max(one.top, two.top) >
                    Math.min(one.height, two.height) * 0.4,
              ),
            )
          )
            found.add(`${a.text} and ${b.text} are over each other`);
        }
      return [...found];
    },
    CONTROLS.replaceAll(":not([disabled])", ""),
  );
}

/** Words broken in half at a line's end, which a language with long words shows first. Japanese and Chinese break anywhere. */
export async function wordsBroken(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const found = new Set<string>(),
      walk = document.createTreeWalker(
        [...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body,
        NodeFilter.SHOW_TEXT,
      );
    while (walk.nextNode()) {
      const node = walk.currentNode,
        el = node.parentElement!;
      if (
        el.closest("script, style, svg, code, [inert]") ||
        !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      )
        continue;
      // Words for a screen reader alone sit in a box of one pixel.
      let hidden = false;
      for (let at: Element | null = el; at && at !== document.body; at = at.parentElement) {
        const { width, height } = at.getBoundingClientRect();
        if (getComputedStyle(at).display !== "contents" && (width <= 2 || height <= 2)) hidden = true;
      }
      if (hidden) continue;
      // A name longer than any line has to break somewhere.
      for (const { 0: word, index } of node.textContent!.matchAll(
        /(?<![\p{L}\p{M}])[\p{Script=Latin}\p{Script=Cyrillic}\p{Script=Hangul}\p{M}]{2,20}(?![\p{L}\p{M}])/gu,
      )) {
        const range = document.createRange();
        range.setStart(node, index);
        range.setEnd(node, index + word.length);
        const boxes = [...range.getClientRects()].filter(({ width }) => width > 1);
        if (boxes.length > 1 && Math.abs(boxes[0]!.top - boxes.at(-1)!.top) > 4)
          found.add(`"${word}" is broken in half`);
      }
    }
    return [...found];
  });
}

/** How far in from what its tile holds each tile's title starts, in pixels. 0 is lined up. */
export async function tileTitleOffsets(page: Page): Promise<number[]> {
  return page
    .locator(".tile")
    .evaluateAll(all =>
      all.map(tile =>
        Math.round(
          tile.querySelector("h2")!.getBoundingClientRect().left -
            tile.querySelector(".body")!.getBoundingClientRect().left,
        ),
      ),
    );
}

/** Nothing running past the bottom of the screen: the page does not scroll down, and no `selector` box ends below it. */
export async function heightProblems(page: Page, selector: string): Promise<string[]> {
  return page.evaluate(selector => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollHeight > innerHeight + 1)
      found.push(`the page is ${root.scrollHeight}px tall on a ${innerHeight}px screen`);
    for (const el of document.querySelectorAll(selector)) {
      const { top, bottom } = el.getBoundingClientRect();
      if (top < -1 || bottom > innerHeight + 1)
        found.push(
          `"${selector}" runs from ${Math.round(top)}px to ${Math.round(bottom)}px on a ${innerHeight}px screen`,
        );
    }
    return found;
  }, selector);
}

/** On a public page: what has the focus, whether it is in the page itself, and whether the top row or the screen's edge hides any of it. */
export const focused = (page: Page) =>
  page.evaluate(() => {
    const at = document.activeElement!,
      box = at.getBoundingClientRect(),
      row = document.querySelector("header.top")!;
    const top = row.contains(at) || at.matches(".skip") ? 0 : row.getBoundingClientRect().bottom;
    return {
      name: at.textContent!.trim(),
      inPage: at.closest("#the-page") !== null,
      hidden: at !== document.body && (top - box.top > 1 || box.bottom - innerHeight > 1),
    };
  });
