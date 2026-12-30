// A stand-in gamepad for the catalogue test and the journeys, ported from V1 (fc1b05c, tests/browser/support/pad.ts): the page's
// `navigator.getGamepads` gives one pad in the standard layout, and a test holds and lets go of its buttons as a person
// would (src/lib/pad/pad-focus.ts reads it on every frame).
import { expect, type Locator, type Page } from "@playwright/test";
import { tabKey } from "./phone.ts";
import { pageHasSettled } from "./wait.ts";

/** The standard layout's buttons (w3c.github.io/gamepad/#remapping) that Ruken reads. */
export const PAD = {
  a: 0,
  b: 1,
  x: 2,
  lb: 4,
  rb: 5,
  lt: 6,
  rt: 7,
  view: 8,
  menu: 9,
  up: 12,
  down: 13,
  left: 14,
  right: 15,
  home: 16,
} as const;

/** Plugs the stand-in pad into every page this page opens from now on. */
export async function plugInPad(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const buttons = Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 }));
    const pad = {
      id: "Stand-in pad (STANDARD GAMEPAD)",
      index: 0,
      connected: true,
      mapping: "standard",
      timestamp: 0,
      axes: [0, 0, 0, 0] as number[],
      buttons,
    };
    const set = (index: number, down: boolean) => {
      const button = buttons[index];
      if (button === undefined) return;
      button.pressed = down;
      button.touched = down;
      button.value = down ? 1 : 0;
      pad.timestamp = performance.now();
    };
    // A quick press is down for exactly one frame of the page's reading, however long a busy machine takes between
    // frames: a press held over two readings 450 ms apart would count as held, and repeat (review 3 of #409). Every
    // reader of the pad in that frame sees it (Ruken's own and the feed top bar's shoulder buttons); release before the next reading.
    let tapping: number | null = null;
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        if (tapping !== null) {
          const index = tapping;
          tapping = null;
          requestAnimationFrame(() => set(index, false));
        }
        return [pad, null, null, null];
      },
      configurable: true,
    });
    Object.assign(window, {
      standInPad: {
        stick: (y: number) => {
          pad.axes[3] = y;
          pad.timestamp = performance.now();
        },
        set,
        tap(index: number) {
          set(index, true);
          tapping = index;
        },
        up: (index: number) => !(buttons[index]?.pressed ?? false),
        frames: (count: number) =>
          new Promise<void>(done => {
            const step = (left: number) => {
              if (left === 0) done();
              else
                requestAnimationFrame(() => {
                  step(left - 1);
                });
            };
            step(count);
          }),
      },
    });
  });
}

interface StandIn {
  set(index: number, down: boolean): void;
  tap(index: number): void;
  up(index: number): boolean;
  frames(count: number): Promise<void>;
}

/** Press for one reading, then let the page see the release. Held presses use the unit test's simulated frames. */
export async function pressPad(page: Page, button: number, from?: string): Promise<void> {
  await page
    .evaluate(
      async ({ button, from }) => {
        // Start the walk's move in the same browser task as focus. Between separate calls the
        // previous feed slide can settle and move focus back to Play before the pad is read.
        if (from !== undefined) {
          const one = document.querySelector<HTMLElement & { scrollIntoViewIfNeeded(): void }>(
            `[data-tab-stop="${from}"]`,
          );
          one?.focus();
          // WebKit scrolls to a focused control a moment later. On a busy machine the pad is read first, finds the
          // control off screen and starts over from the screen's main one, so the scroll is made here.
          one?.scrollIntoViewIfNeeded();
        }
        const pad = (window as unknown as { standInPad: StandIn }).standInPad;
        pad.tap(button);
        while (!pad.up(button)) await pad.frames(1);
        await pad.frames(2);
      },
      { button, from },
    )
    .catch((error: unknown) => {
      // A press that opens another page takes this one away before its release can be seen.
      if (!String(error).includes("Execution context was destroyed")) throw error;
    });
}

/** Holds a button down, or lets it go. */
export const holdPad = (page: Page, button: number, down: boolean) =>
  page.evaluate(
    ({ button, down }) => {
      (window as unknown as { standInPad: StandIn }).standInPad.set(button, down);
    },
    { button, down },
  );

/** Walks the pad's focus to a control the way a person would, towards where it is on the screen. */
export async function walkTo(page: Page, control: Locator) {
  for (let step = 0; step < 60; step++) {
    const ways = await control.evaluate((to: HTMLElement) => {
      const at = document.activeElement;
      if (at === to) return null;
      if (!at || at === document.body || at.matches("dialog")) return ["down" as const];
      const here = at.getBoundingClientRect();
      let { top, right, bottom, left } = to.getBoundingClientRect();
      // From outside the list it scrolls in, the way to one that is scrolled out of sight is into that list: from the
      // buttons under a list, up, though the control itself lies further down.
      for (let list = to.parentElement; list && !list.contains(at); list = list.parentElement) {
        const { overflowX, overflowY } = getComputedStyle(list);
        if (overflowX === "visible" && overflowY === "visible") continue;
        const seen = list.getBoundingClientRect();
        [top, bottom] = [top, bottom].map(y => Math.min(Math.max(y, seen.top), seen.bottom)) as [number, number];
        [left, right] = [left, right].map(x => Math.min(Math.max(x, seen.left), seen.right)) as [number, number];
      }
      const along = top >= here.bottom ? ["down" as const] : bottom <= here.top ? ["up" as const] : [];
      const across = left >= here.right ? ["right" as const] : right <= here.left ? ["left" as const] : [];
      return [...along, ...across];
    });
    if (!ways) return;
    await pressPad(page, PAD[ways[step % ways.length] ?? "down"]);
  }
  await expect(control).toBeFocused();
}

/** Moves the focus to a control with the pad: up or down until it is level, then across. */
export async function padTo(page: Page, target: Locator): Promise<void> {
  let last: number | undefined;
  for (let i = 0; i < 40; i++) {
    const at = await target.evaluate(el => {
      const to = el.getBoundingClientRect(),
        from = document.activeElement!.getBoundingClientRect();
      return {
        there: el === document.activeElement,
        level: to.top < from.bottom && to.bottom > from.top,
        up: to.top < from.top,
        left: to.left < from.left,
      };
    });
    if (at.there) break;
    const [on, back] = at.up ? [PAD.up, PAD.down] : [PAD.down, PAD.up];
    // Past it and back again: it lies between two controls of the column beside it, so the way is across.
    last = at.level || last === back ? (at.left ? PAD.left : PAD.right) : on;
    await pressPad(page, last);
  }
  await expect(target).toBeFocused();
}

/**
 * Checks the pad reaches every control the Tab key reaches on this screen: it walks Tab once round to list them, then
 * from the first press moves the pad's focus every way from every control it has reached, and fails naming any that
 * no move ever landed on. A frame marked `data-no-pad` is left out: it holds a page that takes no gamepad.
 */
export async function padReachesEverything(page: Page): Promise<void> {
  // The pad is read by the page's script, so a press before it has started is not seen.
  await pageHasSettled(page);
  await page.evaluate(() => {
    document.querySelectorAll("[data-tab-stop]").forEach(one => {
      one.removeAttribute("data-tab-stop");
    });
  });
  // Tab's own round: from the page itself, until it comes back to the first or leaves the page.
  // Blurring leaves the browser's Tab starting point on the old control, so a lone control would be passed over: a
  // brief focusable marker at the top of the page moves the starting point there, then goes. An open card shuts the page away, so there
  // it goes at the card's own top.
  await page.evaluate(() => {
    const marker = document.createElement("span");
    marker.tabIndex = -1;
    ([...document.querySelectorAll("dialog:modal")].at(-1) ?? document.body).prepend(marker);
    marker.focus();
    marker.remove();
  });
  const tabbed: string[] = [];
  for (let step = 0; step < 80; step += 1) {
    await page.keyboard.press(tabKey(page));
    // The first key puts a card's gamepad hints away, which can make room for its text, and the text then lets go of the
    // focus. A Tab that lands on it before that would end the round early, with the controls after it never listed.
    if (step === 0) await pageHasSettled(page);
    const id = await page.evaluate(n => {
      const focused = document.activeElement;
      if (!(focused instanceof HTMLElement) || focused === document.body) return null;
      if (focused.hasAttribute("data-tab-stop")) return focused.getAttribute("data-tab-stop");
      focused.setAttribute("data-tab-stop", String(n));
      return String(n);
    }, step);
    if (id === null || tabbed.includes(id)) break;
    tabbed.push(id);
  }
  expect(tabbed.length, "Tab reached nothing on this screen").toBeGreaterThan(0);

  // Where the pad's focus is: a control Tab reached, or one only the pad reaches (the other buttons of a radio group,
  // which Tab passes over as one stop), marked so the walk goes on from it too.
  // A clip change remounts its controls. Reuse their stops so the walk can finish.
  const padStops = new Map<string, string>();
  const stopHere = async () => {
    const stop = await page.evaluate(
      entries => {
        const focused = document.activeElement;
        if (!(focused instanceof HTMLElement) || focused === document.body) return null;
        const existing = focused.getAttribute("data-tab-stop");
        if (existing !== null) return { id: existing, key: null };

        const label = (el: HTMLElement) => (el.getAttribute("aria-label") ?? el.innerText).trim();
        const name = label(focused);
        const peers = Array.from(document.getElementsByTagName(focused.tagName)).filter(
          el => el instanceof HTMLElement && label(el) === name,
        );
        const key = JSON.stringify([focused.tagName, name, peers.indexOf(focused)]);
        const id = new Map(entries).get(key) ?? `pad-${entries.length}`;
        focused.setAttribute("data-tab-stop", id);
        return { id, key };
      },
      [...padStops],
    );
    if (stop?.key) padStops.set(stop.key, stop.id);
    return stop?.id ?? null;
  };
  // Blurring leaves the browser's Tab starting point on the old control, so a lone control would be passed over: a
  // brief focusable marker at the top of the page moves the starting point there, then goes.
  await page.evaluate(() => {
    const marker = document.createElement("span");
    marker.tabIndex = -1;
    document.body.prepend(marker);
    marker.focus();
    marker.remove();
  });
  await page.mouse.move(0, 0);
  await pressPad(page, PAD.right);
  const first = await stopHere();
  expect(first, "the pad's first press focused nothing Tab reaches").not.toBeNull();
  const reached = new Set<string>([first ?? ""]);
  const waiting = [first ?? ""];
  const url = page.url();
  while (waiting.length > 0) {
    const from = waiting.shift() ?? "";
    for (const way of [PAD.up, PAD.down, PAD.left, PAD.right]) {
      await pressPad(page, way, from);
      expect(page.url(), "a move of the pad changed the page").toBe(url);
      const landed = await stopHere();
      if (landed !== null && !reached.has(landed)) {
        reached.add(landed);
        waiting.push(landed);
      }
    }
  }
  const missed = await page.evaluate(
    ids =>
      ids.flatMap(id => {
        const one = document.querySelector<HTMLElement>(`[data-tab-stop="${id}"]`);
        if (one?.matches("iframe[data-no-pad]")) return [];
        return one === null
          ? id
          : (one.getAttribute("aria-label") ?? one.innerText).trim() || one.outerHTML.slice(0, 400);
      }),
    tabbed.filter(id => !reached.has(id)),
  );
  expect(missed, `the pad cannot reach these on ${url}`).toEqual([]);
}
