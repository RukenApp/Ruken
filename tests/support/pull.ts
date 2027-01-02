import type { Page } from "@playwright/test";

/** A finger comes down on the first clip and moves down by `far`. */
export const pull = (page: Page, far: number) =>
  page.locator("[data-moving]").evaluate(async (pager, far) => {
    // One touch that moves along, as Safari does it.
    const touch = { clientX: 100, clientY: 0 };
    const at = (type: string, y: number) => {
      touch.clientY = y;
      pager.dispatchEvent(
        Object.assign(new Event(type, { bubbles: true }), {
          touches: type === "touchend" ? [] : [touch],
          changedTouches: [touch],
        }),
      );
    };
    at("touchstart", 200);
    // What answers the pull comes with the first touch.
    const until = performance.now() + 5000;
    while (!pager.querySelector("[data-pull]") && performance.now() < until) {
      await new Promise(requestAnimationFrame);
      at("touchmove", 200 + far);
    }
    at("touchend", 200 + far);
  }, far);
