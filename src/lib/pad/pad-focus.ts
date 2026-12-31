// The gamepad on every screen (the owner, 2026-11-27: "everything should be fully navigable using a gamepad"). It drives
// the same focus the keyboard does, so every control a key can reach a pad can too, with the same ring:
// - the D-pad or the left stick moves the focus to the nearest control that way (src/lib/pad-moves.ts);
//   inside a menu down the side (`data-pad-column`) up and down go through all of it before they leave it;
// - A presses the focused control; B closes what is open, or goes back;
// - the shoulder buttons pick the tab before or after on a screen's row of tabs (`data-pad-tabs`);
// - the back triggers pick the place before or after on the menu bar (`data-pad-menubar`), and View jumps the ring to
//   the lit place there (owner, 2026-12-06 00:28 and 00:34 UTC);
// - the right stick scrolls the box the ring is in, or the page (14:33 UTC);
// - the middle button asks for the gamepad help card (`PAD_HELP`, 00:28 UTC);
// - A on a box for words brings up the gamepad keyboard (`PAD_TYPE`); X and Menu delete a letter and say Done on it
//   (`PAD_ERASE`, `PAD_DONE`);
// - View held for a second asks for Ruken's menu over a game (the play screen listens for `PAD_MENU`).
// While a pad is in use the page carries `data-pad="on"` on <html>, so the gamepad help button shows only then; a
// touch, a click or a key takes it off.
// A screen's own keys come first: each direction is offered to the screen as its arrow key, and moves the focus only
// when nothing took it. So the feed keeps up and down for its clips. While a game's frame has the focus the game reads
// the pad itself, and only the menu press counts here. A frame marked `data-no-pad` holds another company's page, which
// takes no pad: no move goes into it, the page says so beside it, and B brings out someone who got in by touch or a key.

import { pressesAt, type PadMemory, type PadPress, type PadReading } from "./gamepad.ts";
import { inLine, inRow, nextBox, type Box, type Way } from "./pad-moves.ts";
import { isShown } from "../is-shown.ts";

/** Sent on the window when the gamepad asks for Ruken's menu over a game. */
export const PAD_MENU = "rk-pad-menu";

/** Sent on the window when the gamepad asks for its help card. */
export const PAD_HELP = "rk-pad-help";

/** Sent on the window for X and Menu, which only the gamepad keyboard answers: delete a letter, and Done. */
export const PAD_ERASE = "rk-pad-erase";
export const PAD_DONE = "rk-pad-done";

/** Sent on the window when the bottom button presses a box for words: the gamepad keyboard comes up for that field. */
export const PAD_TYPE = "rk-pad-type";

/** Sent on the window by the gamepad keyboard as it comes up and goes away: how tall it is, and the field it types in. */
export const PAD_KEYS = "rk-pad-keys";
export type PadKeys = { height: number; field: HTMLInputElement | HTMLTextAreaElement | null };

/** How far one push of the right stick scrolls, as a share of the box it scrolls. */
const SCROLL_SHARE = 0.4;

export const CONTROLS =
  "a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select:not([disabled]), " +
  "textarea:not([disabled]), summary, iframe[data-pad-first], [tabindex]";

/** A screen's main control, where a first press lands: one marked itself, or the main button inside a marked part. */
const FIRST = "[data-pad-first], [data-pad-first] .button";

/** A frame that no pad can use. */
const NO_PAD = "[data-no-pad]";

const ARROWS: Record<Way, string> = {
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
};

/** How the page goes back when the screen has no Back of its own: only to a page inside Ruken. */
export interface PadOptions {
  canGoBack: () => boolean;
}

/** A control the focus can land on: one Tab reaches, that is drawn, and is not shut away behind a sheet or hidden. */
function isControl(element: HTMLElement): boolean {
  if (element.tabIndex < 0) return false;
  if (element.closest("[inert], [aria-hidden='true']") !== null) return false;
  // A summary is only a control when it is its details' own first summary.
  if (element.tagName === "SUMMARY" && element.parentElement?.tagName !== "DETAILS") return false;
  return isShown(element, { visibility: true });
}

/**
 * What the element is fixed to the window with, when it stays put while the screen scrolls under it (the bar of places,
 * a step's Back and Save, the search box over its list): the fixed part, with no box that scrolls between it and the
 * element. The results inside a screen that is itself fixed to the window still scroll, so they are not pinned.
 */
function pinnedIn(element: Element): Element | null {
  for (let at: Element | null = element; at !== null; at = at.parentElement) {
    const look = getComputedStyle(at);
    // A part stuck to the foot of the box it scrolls in (a card's button row) is pinned there, as a bar is to the window.
    if (look.position === "sticky") return at;
    // What scrolls inside a box is not pinned, even when the box itself is: an open card taller than the screen
    // scrolls its own content, under its button row.
    const scrolls =
      (/auto|scroll/.test(look.overflowY) && at.scrollHeight > at.clientHeight + 1) ||
      (/auto|scroll/.test(look.overflowX) && at.scrollWidth > at.clientWidth + 1);
    if (at !== element && look.position === "fixed" && scrolls) return null;
    if (look.position === "fixed") return at;
    if (at !== element && (/auto|scroll/.test(look.overflowY) || /auto|scroll/.test(look.overflowX))) return null;
  }
  return null;
}

function pinned(element: Element): boolean {
  return pinnedIn(element) !== null;
}

/** Whether the element is out of the window in a column that is pinned only once the page has scrolled, so a scroll shows it. */
function waitsBelow(element: Element): boolean {
  const part = pinnedIn(element);
  return (
    part !== null && getComputedStyle(part).position === "sticky" && element.getBoundingClientRect().top >= innerHeight
  );
}

/** The box the element scrolls in (a list of results, a long page), or null when nothing round it scrolls. */
function scrollerOf(element: Element, verticalOnly = false): Element | null {
  for (let at = element.parentElement; at !== null && at !== document.documentElement; at = at.parentElement) {
    const look = getComputedStyle(at);
    const down = /auto|scroll/.test(look.overflowY) && at.scrollHeight > at.clientHeight + 1;
    const across = /auto|scroll/.test(look.overflowX) && at.scrollWidth > at.clientWidth + 1;
    if (down || (!verticalOnly && across)) return at;
    // A fixed part that does not scroll itself (a bar, a pinned row) has nothing scrolling between it and the window;
    // one that scrolls (an open card taller than the screen) is checked above and is its own content's scroller.
    if (look.position === "fixed") return null;
  }
  return null;
}

/**
 * Whether a move from `from` to `to` leaves the part of the screen it is in: onto another pinned part (the bar, a foot), out of the
 * box it scrolls in (from a result to the search box above the list), or, going along a pinned row (a step's Back and
 * Save), off it into the screen behind.
 */
function leaves(from: Element, to: Element, way: Way): boolean {
  const layer = pinnedIn(to);
  if (layer !== null && layer !== pinnedIn(from)) return true;
  if (pinned(from) && !pinned(to) && (way === "left" || way === "right")) return true;
  const box = scrollerOf(from);
  return box !== null && !box.contains(to);
}

/**
 * Whether a person can see the element: in the window, and inside the part of each scrolled box that shows. A control
 * scrolled under a step's pinned Back and Save is in the window but hidden at the foot of its view, so it is not.
 */
export function onScreen(element: Element): boolean {
  const box = element.getBoundingClientRect();
  let [top, right, bottom, left] = [0, innerWidth, innerHeight, 0];
  for (let at = element.parentElement; at !== null && at !== document.documentElement; at = at.parentElement) {
    const look = getComputedStyle(at);
    if (look.position === "fixed") break;
    if (look.overflowX === "visible" && look.overflowY === "visible") continue;
    const view = at.getBoundingClientRect();
    [top, right, bottom, left] = [
      Math.max(top, view.top),
      Math.min(right, view.right),
      Math.min(bottom, view.top + at.clientHeight),
      Math.max(left, view.left),
    ];
  }
  if (pinned(element)) return box.bottom > 0 && box.right > 0 && box.top < innerHeight && box.left < innerWidth;
  if (!(box.bottom > top && box.right > left && box.top < bottom && box.left < right)) return false;
  // Nor is one whose middle lies under the bar or a pinned foot: the person sees the bar there.
  const x = (Math.max(box.left, left) + Math.min(box.right, right)) / 2;
  const y = (Math.max(box.top, top) + Math.min(box.bottom, bottom)) / 2;
  const hit = document.elementFromPoint(x, y);
  const over = hit === null ? null : pinnedIn(hit);
  return hit === null || element.contains(hit) || over === null || over.contains(element);
}

/**
 * How far the box the element scrolls in must scroll to bring it out from under the pinned part drawn over it (a step's
 * Back and Save, the cookie card): down is more than 0, up less, and 0 when nothing pinned is over it.
 */
export function clearing(element: Element): number {
  if (pinned(element) || onScreen(element)) return 0;
  const box = element.getBoundingClientRect();
  const container = scrollerOf(element, true);
  if (container) {
    const top = container.getBoundingClientRect().top;
    if (box.top < top || box.bottom > top + container.clientHeight) return 0;
  }
  const hit = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2);
  const over = hit === null ? null : pinnedIn(hit);
  if (over === null || over.contains(element)) return 0;
  const part = over.getBoundingClientRect();
  return part.top > innerHeight / 2 ? box.bottom - part.top + CLEAR : box.top - part.bottom - CLEAR;
}
/** The room left between a control scrolled clear and the pinned part it was under. */
const CLEAR = 8;

/** The box that scrolls the element: its own scrolled box, else the page. */
function scrollsItself(element: Element): boolean {
  const look = getComputedStyle(element);
  return /auto|scroll/.test(look.overflowY) && element.scrollHeight > element.clientHeight + 1;
}

const page = (): Element => document.scrollingElement ?? document.documentElement;

function scrolling(element: Element): Element {
  // A horizontal strip cannot move a tile out from under the pinned header.
  return scrollerOf(element, true) ?? page();
}

/** Whether the box has anything left to show that way. */
function canScroll(box: Element, by: -1 | 1): boolean {
  return by < 0 ? box.scrollTop > 0 : box.scrollTop + box.clientHeight < box.scrollHeight - 1;
}

/**
 * Whether the element is inside the window, yet a pinned part is drawn over it and no scroll would bring it out (the
 * cookie card over the foot of a page that ends there). One a scroll can bring out (Throw this game away under a step's
 * Back and Save, the page not scrolled to its end) is not: the move scrolls it out (`focusOn`).
 */
export function covered(element: Element): boolean {
  const box = element.getBoundingClientRect();
  if (box.top < 0 || box.bottom > innerHeight) return false;
  const container = scrollerOf(element, true);
  if (container) {
    const top = container.getBoundingClientRect().top;
    if (box.top < top || box.bottom > top + container.clientHeight) return false;
  }
  const by = clearing(element);
  if (by === 0) return !onScreen(element);
  const scroller = container ?? page();
  const room = by > 0 ? scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop : scroller.scrollTop;
  // Covered only when even the control's own box cannot come out from under it: the extra room is a nicety.
  return room + 1 < Math.abs(by) - CLEAR;
}

/** Whether the element is in the window under a pinned part that a scroll brings it out from. */
function clearable(element: Element): boolean {
  const { top, right, bottom, left } = element.getBoundingClientRect();
  // Most of a long page is outside the window, and asking what is drawn over a control is slow.
  if (bottom <= 0 || top >= innerHeight || right <= 0 || left >= innerWidth) return false;
  return clearing(element) !== 0 && !covered(element);
}

/**
 * Where the focus may go: inside a menu that holds the focus (`data-pad-scope`: an open list, the gamepad keyboard),
 * inside an open sheet, or anywhere on the screen. A menu counts inside the top sheet too, when it is part of that sheet.
 */
function scope(): Element | Document {
  const sheets = [...document.querySelectorAll<HTMLDialogElement>("dialog[open]")].filter(sheet =>
    sheet.matches(":modal"),
  );
  const sheet = sheets.at(-1);
  const held = [...document.querySelectorAll("[data-pad-scope]")].filter(
    menu => isShown(menu) && (sheet === undefined || sheet.contains(menu)),
  );
  return held.at(-1) ?? sheet ?? document;
}

function controlsIn(where: Element | Document): HTMLElement[] {
  return [...where.querySelectorAll<HTMLElement>(CONTROLS)].filter(isControl);
}

/** The focused control, when it is one in reach and on screen; a focus left on a clip that has slid away does not count. */
function focusedControl(where: Element | Document): HTMLElement | null {
  const focused = document.activeElement;
  if (!(focused instanceof HTMLElement) || focused === document.body) return null;
  if (where !== document && !where.contains(focused)) return null;
  // A roving group (radios, tabs, a listbox) gives its other items tabindex -1; the one holding the focus still counts.
  const roving =
    focused.matches("[role=radio], [role=tab], [role=option]") &&
    (focused.getAttribute("tabindex") === "0" || focused.getAttribute("tabindex") === "-1") &&
    focused.closest("[inert], [aria-hidden='true']") === null &&
    isShown(focused, { visibility: true });
  return (isControl(focused) || roving) && onScreen(focused) ? focused : null;
}

function focusOn(element: HTMLElement, scroll = true): void {
  element.focus({ preventScroll: !scroll, focusVisible: true });
  if (!scroll) return;
  element.scrollIntoView({ block: "nearest", inline: "nearest" });
  // In the window but under a pinned part, nearest moves nothing: scroll on until the person sees it.
  const by = clearing(element);
  if (by !== 0) scrolling(element).scrollBy({ top: by, behavior: "instant" });
}

/**
 * The control a first press lands on: the screen's main one (`data-pad-first`), else the first in its main part. A long
 * card scrolled to where none shows gives its first, so the pad always finds a way in.
 */
function startingControl(where: Element | Document): HTMLElement | null {
  const all = controlsIn(where),
    shown = all.filter(onScreen);
  // A main control wholly in the window first: on the feed the clip on screen, not the edge of the one sliding away.
  const whole = (control: HTMLElement) => {
    const box = control.getBoundingClientRect();
    return box.top >= 0 && box.bottom <= innerHeight;
  };
  return (
    shown.find(control => control.matches(FIRST) && whole(control)) ??
    shown.find(control => control.matches(FIRST)) ??
    shown.find(control => control.closest("main") !== null) ??
    shown.find(control => control.hasAttribute("aria-current")) ??
    shown[0] ??
    (where === document ? undefined : all[0]) ??
    null
  );
}

/**
 * On a short screen a card's list can show the top of its first item and none of its buttons, so nothing in it counts as on
 * screen. The one nearest to what the list shows, of a list that lies between two controls of the same card, or null.
 */
function hiddenBetween(from: Element, to: Element, card: Element, controls: HTMLElement[]): HTMLElement | null {
  const middle = (element: Element) => {
    const { top, bottom } = element.getBoundingClientRect();
    return (top + bottom) / 2;
  };
  const [above, below] = [middle(from), middle(to)].sort((a, b) => a - b) as [number, number];
  let best: HTMLElement | null = null;
  let least = Infinity;
  for (const control of controls) {
    const list = scrollerOf(control);
    if (list === null || !card.contains(list) || list.contains(from) || list.contains(to)) continue;
    const at = middle(list);
    if (at <= above || at >= below) continue;
    const off = Math.abs(middle(control) - at);
    if (off < least) [best, least] = [control, off];
  }
  return best;
}

const upOrDown = (way: Way) => way === "up" || way === "down";

/** A screen that is one row of things (the feed) goes left and right along it: its own controls first, then the rest. */
function nextAlong(line: Element, from: HTMLElement, controls: HTMLElement[], way: Way): HTMLElement | undefined {
  // A control pinned over the line stays put when it slides, so it is one of the rest.
  const own = (control: Element) => line.contains(control) && !line.contains(pinnedIn(control));
  const row = controls.filter(onScreen).sort((a, b) => Number(own(b)) - Number(own(a)));
  return row[row.indexOf(from) + (way === "right" ? 1 : -1)];
}

/** Follows the menu or thumbnail strip to its end before leaving for a nearby control. */
function nextInGroup(from: HTMLElement, others: HTMLElement[], way: Way): HTMLElement | undefined {
  const vertical = upOrDown(way);
  const group = from.closest(vertical ? "[data-pad-column]" : "[data-pad-row]");
  if (group === null) return undefined;
  // Tiles in one row can have different heights. Up and down should leave that row.
  const row = vertical ? from.closest("[data-pad-row]") : null;
  const lines = others.filter(control => group.contains(control) && !row?.contains(control));
  return lines[
    nextBox(
      from.getBoundingClientRect(),
      lines.map(control => control.getBoundingClientRect()),
      way,
    )
  ];
}

/** Where a move goes from a control: in its group first, then into what it holds, then on screen, then in its own box out of sight. */
function nextFrom(from: HTMLElement, controls: HTMLElement[], way: Way): HTMLElement | undefined {
  const others = controls.filter(control => control !== from);
  const grouped = nextInGroup(from, others, way);
  if (grouped !== undefined) return grouped;
  // A card's long text takes the focus itself and holds the box to type in. Down goes from the text into that box, and
  // up or down to the text goes to its top edge: its whole box lies over the box in it and would be nearer every time.
  const inside = way === "down" ? others.find(control => from.contains(control)) : undefined;
  if (inside !== undefined) return inside;
  const place = (control: HTMLElement): Box => {
    const { left, top, right, bottom } = control.getBoundingClientRect();
    const holds = upOrDown(way) && controls.some(one => one !== control && control.contains(one));
    return { left, top, right, bottom: holds ? top : bottom };
  };
  const view: View = { from, others, way, place, layer: pinnedIn(from), box: from.getBoundingClientRect() };
  const shown = others.filter(control => isNext(control, view));
  const target = shown[nextBox(view.box, shown.map(place), way)];
  return target !== undefined ? fromShown(target, view) : (hiddenInBox(view) ?? acrossMenu(shown, view));
}

/** One move: from which control and which way, the other controls, and where each counts as being. */
interface View {
  from: HTMLElement;
  others: HTMLElement[];
  way: Way;
  place: (control: HTMLElement) => Box;
  /** The pinned part the control is in, or null. */
  layer: Element | null;
  box: DOMRect;
}

/** Whether a move can go to a control that is on screen, or that a scroll brings out from under a pinned part. */
function isNext(control: HTMLElement, { way, place, layer, box }: View): boolean {
  // One under a message at the foot is next too when scrolling brings it out, so the move doesn't skip it.
  if (!onScreen(control) && (layer !== null || !clearable(control))) return false;
  if (layer === null || upOrDown(way)) return true;
  const other = pinnedIn(control);
  // From one pinned part, only to another that stands in the same row: the menu, and a long page's list beside it.
  return other === null || other === layer || inRow(box, place(control));
}

/** The nearest control on screen, or a better one that isn't: straight on below the fold, or further in the same part. */
function fromShown(target: HTMLElement, view: View): HTMLElement {
  const { from, others, way, place, layer, box } = view;
  const nearer = straightOn(target, view);
  if (nearer !== target) return nearer;
  // A move stays in its part of the screen while that part has more that way, even scrolled out of sight: down goes
  // on through a long page before it drops to the pinned bar, and up through a list of results before the search box.
  // From one pinned part to the next one that way (the bar up to the cookie card just above it), the move goes there:
  // the screen behind both is not between them. A list in an open card is, between its title row and its buttons.
  if (layer !== null && pinned(target)) {
    const listed = pinnedIn(target) === layer && upOrDown(way) ? hiddenBetween(from, target, layer, others) : null;
    return listed ?? target;
  }
  if (!leaves(from, target, way)) return target;
  // Not one that is in the window but under a pinned part (the cookie card over the foot of a page): the person
  // cannot see it, and the next press would start over from the top.
  const rest = others.filter(control => !leaves(from, control, way) && !covered(control));
  const further = rest[nextBox(box, rest.map(place), way)];
  // Left and right don't go aslant past a pinned part in this row: from a long page's text, left goes to the list
  // of its parts beside it, not down to the foot of the page.
  const past = !upOrDown(way) && further !== undefined && !inRow(box, place(further)) && inRow(box, place(target));
  return past ? target : (further ?? target);
}

/**
 * One on screen can stand off to the side, while the next one straight on is below the fold and nearer. The page then scrolls to
 * that one, or the focus would go to and fro between two columns and never reach the foot of its own.
 */
function straightOn(target: HTMLElement, { from, others, way, place, layer, box }: View): HTMLElement {
  if (!upOrDown(way) || inLine(box, place(target)) || leaves(from, target, way)) return target;
  const next = others.filter(
    control =>
      pinnedIn(control) === layer &&
      scrollerOf(control) === scrollerOf(from) &&
      inLine(box, place(control)) &&
      !onScreen(control) &&
      !covered(control),
  );
  return [target, ...next][nextBox(box, [target, ...next].map(place), way)]!;
}

/**
 * Nothing that way on screen: the box the focus scrolls in may hold more below or above. Only that box: a result
 * scrolled up out of its list is not above the search page's Back, which scrolls in no box of its own.
 */
function hiddenInBox({ from, others, way, place, layer, box }: View): HTMLElement | undefined {
  const sameBox = scrollerOf(from);
  // A pinned column taller than the window (a staff page's side) holds more of its own below, which a scroll shows. The page
  // beside it goes on there too: with every button of that column below the fold, nothing else would lead to them.
  const inBox = others.filter(
    control =>
      scrollerOf(control) === sameBox && (!pinned(control) || pinnedIn(control) === layer || waitsBelow(control)),
  );
  return inBox[nextBox(box, inBox.map(place), way)];
}

/**
 * On a sideways phone the menu and header share a row. Keeps their normal Up/Down connection when there is no vertical gap for
 * nextBox to find.
 */
function acrossMenu(shown: HTMLElement[], { way, layer }: View): HTMLElement | undefined {
  if (way === "up" && layer?.matches("[data-pad-menubar]")) return shown.find(control => control.closest("header"));
  if (way !== "down" || !layer?.matches("header")) return undefined;
  const menu = shown.filter(control => control.closest("[data-pad-menubar]"));
  return menu.find(control => control.hasAttribute("aria-current")) ?? menu[0];
}

/** Offers a key to the screen, as if it were pressed on the focused control. True when the screen took it. */
function offerKey(key: string): boolean {
  const target = document.activeElement ?? document.body;
  const down = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
  target.dispatchEvent(down);
  target.dispatchEvent(new KeyboardEvent("keyup", { key, bubbles: true }));
  return down.defaultPrevented;
}

/** Whether a gamepad is plugged in and has been seen by this page. */
export function padConnected(): boolean {
  return [...(navigator.getGamepads?.() ?? [])].some(pad => pad?.connected === true);
}

export function startPad(options: PadOptions): () => void {
  let memory: PadMemory = {};
  let viewSince: number | null = null;
  let frame = 0;
  // After the feed has slid to another clip, the focus goes to that clip's main control once the slide has settled.
  // A slide can start a few frames after the key (a busy machine), so stillness only counts once it has moved, or once
  // it has had time to start and did not (the last clip, or a slide that could not move).
  let settle: {
    scroller: Element;
    top: number;
    moved: boolean;
    still: number;
    startBy: number;
    until: number;
  } | null = null;

  function pads(): PadReading[] {
    return [...(navigator.getGamepads?.() ?? [])].filter((pad): pad is Gamepad => pad !== null && pad.connected);
  }

  function move(way: Way): void {
    const where = scope();
    const line = where === document ? document.querySelector("[data-pad='line']") : null;
    // The active tab is one stop in a feed line. Shoulders change tabs, sideways moves leave the group.
    const along = line !== null && !upOrDown(way);
    if (!(along && document.activeElement?.closest("[role=tablist]")) && offerKey(ARROWS[way])) {
      if (line !== null && upOrDown(way))
        settle = {
          scroller: line,
          top: line.scrollTop,
          moved: false,
          still: 0,
          startBy: performance.now() + 600,
          until: performance.now() + 3000,
        };
      return;
    }
    // Native focus scrolling can leave a tile under the pinned header. Keep moving from it
    // when a scroll can reveal it, instead of jumping back to the first visible control.
    const active = document.activeElement;
    if (active instanceof HTMLElement && where.contains(active) && isControl(active) && clearable(active))
      focusOn(active);
    const from = focusedControl(where);
    const next =
      from === null
        ? startingControl(where)
        : along
          ? nextAlong(line, from, controlsIn(where), way)
          : nextFrom(from, controlsIn(where), way);
    if (next) focusOn(next);
  }

  function press(): void {
    const where = scope();
    const focused = focusedControl(where);
    if (focused === null) {
      const start = startingControl(where);
      if (start !== null) {
        focusOn(start);
        if (where === document && start.hasAttribute("data-pad-activate")) start.click();
      }
      return;
    }
    if (focused instanceof HTMLSelectElement) {
      try {
        focused.showPicker();
      } catch {
        // A browser that will not open the list leaves it focused; the arrow keys of a keyboard still change it.
      }
      return;
    }
    // A box for words: our own gamepad keyboard comes up for it (components.md section 8), never the system's.
    if (
      focused instanceof HTMLTextAreaElement ||
      (focused instanceof HTMLInputElement &&
        !["checkbox", "radio", "submit", "button", "file", "reset"].includes(focused.type))
    ) {
      dispatchEvent(new CustomEvent(PAD_TYPE, { detail: focused }));
      return;
    }
    focused.click();
  }

  function back(): void {
    const where = scope(),
      focused = document.activeElement;
    if (where instanceof HTMLDialogElement) {
      // As Escape does: the sheet hears it is asked to close, and may slide away first.
      const ask = new Event("cancel", { cancelable: true });
      if (where.dispatchEvent(ask)) where.close();
      return;
    }
    // A menu that holds the focus may name its own way out (`data-pad-back`: over a game, back into the game).
    if (where !== document) {
      const out = where.querySelector<HTMLElement>("[data-pad-back]");
      if (out !== null) out.click();
      else offerKey("Escape");
      return;
    }
    const ways = controlsIn(document).filter(control => control.hasAttribute("data-pad-back")),
      own = ways.find(onScreen);
    // The first B only leaves the frame, so nobody loses what they typed there by one press.
    if (focused?.matches(NO_PAD) && ways[0] !== undefined) focusOn(ways[0]);
    else if (own !== undefined) own.click();
    else if (options.canGoBack()) history.back();
  }

  function tab(by: -1 | 1): void {
    const row = [...scope().querySelectorAll<HTMLElement>("[data-pad-tabs]")].find(onScreen);
    if (row === undefined) return;
    // A row of tabs keeps only its picked tab in Tab's round (roving tabindex), so every tab on screen counts here.
    const tabs = [...row.querySelectorAll<HTMLElement>("[role=tab], button")].filter(
      one => one.closest("[inert], [aria-hidden='true']") === null && isShown(one, { visibility: true }),
    );
    const here = tabs.findIndex(
      one => one.getAttribute("aria-selected") === "true" || one.hasAttribute("aria-current"),
    );
    const next = tabs[here + by];
    if (here === -1 || next === undefined) return;
    focusOn(next);
    next.click();
  }

  function menuBar(): HTMLElement[] {
    const bar = [...document.querySelectorAll<HTMLElement>("[data-pad-menubar]")].find(onScreen);
    return bar === undefined ? [] : controlsIn(bar);
  }

  function litPlace(places: HTMLElement[]): number {
    return places.findIndex(one => one.hasAttribute("aria-current"));
  }

  function stepMenu(by: -1 | 1): void {
    const places = menuBar();
    const focused = document.activeElement;
    const from = places.findIndex(one => one === focused);
    const next = places[(from === -1 ? litPlace(places) : from) + by];
    if (next !== undefined) focusOn(next, false);
  }

  function toMenuBar(): void {
    const places = menuBar();
    const lit = places[litPlace(places)] ?? places[0];
    if (lit !== undefined) focusOn(lit, false);
  }

  function scroll(by: -1 | 1): void {
    const where = scope();
    const focused = focusedControl(where);
    const near = focused && scrollerOf(focused);
    let box =
      near ??
      (where instanceof Element && scrollsItself(where)
        ? where
        : where instanceof Element && focused === null
          ? scrolling(where)
          : page());
    // An open card holds the focus itself until a move rings a control in it, and its buttons stand outside the part that
    // scrolls. The stick still scrolls the card, its content before the whole of it, and never the page behind.
    if (where instanceof HTMLDialogElement) {
      const parts = [near === where ? null : near, where.querySelector("[data-card-body]"), where].filter(
        part => part !== null,
      );
      box = parts.find(part => scrollsItself(part) && canScroll(part, by)) ?? where;
    }
    box.scrollBy({ top: by * box.clientHeight * SCROLL_SHARE, behavior: "instant" });
  }

  function act(what: PadPress, inGame: boolean): void {
    // Menu means Done while typing. Over a game it must also work when the frame has focus.
    if (
      what === "menu" ||
      (what === "done" && !document.documentElement.dataset.padKeys && document.querySelector("[data-pad-menu]"))
    ) {
      document.documentElement.dataset.pad = "on";
      dispatchEvent(new CustomEvent(PAD_MENU));
      return;
    }
    if (inGame) return;
    settle = null;
    document.documentElement.dataset.pad = "on";
    if (what === "press") press();
    else if (what === "back") back();
    else if (what === "tabBack") tab(-1);
    else if (what === "tabNext") tab(1);
    else if (what === "menuBack") stepMenu(-1);
    else if (what === "menuNext") stepMenu(1);
    else if (what === "menuBar") toMenuBar();
    else if (what === "scrollUp") scroll(-1);
    else if (what === "scrollDown") scroll(1);
    else if (what === "help") dispatchEvent(new CustomEvent(PAD_HELP));
    else if (what === "info") offerKey("i");
    else if (what === "erase") dispatchEvent(new CustomEvent(PAD_ERASE));
    else if (what === "done") dispatchEvent(new CustomEvent(PAD_DONE));
    else move(what);
  }

  function settleFocus(now: number): void {
    if (settle === null) return;
    if (now > settle.until) {
      settle = null;
      return;
    }
    const top = settle.scroller.scrollTop;
    if (top !== settle.top) settle.moved = true;
    settle.still = top === settle.top ? settle.still + 1 : 0;
    settle.top = top;
    if (!settle.moved && now < settle.startBy) return;
    if (settle.still < 3) return;
    settle = null;
    const main = [...document.querySelectorAll<HTMLElement>(FIRST)].find(control => {
      const box = control.getBoundingClientRect();
      return isControl(control) && box.top >= 0 && box.bottom <= innerHeight;
    });
    if (main !== undefined) focusOn(main, false);
  }

  function look(now: number): void {
    const connected = pads();
    if (connected.length === 0) {
      frame = 0;
      memory = {};
      viewSince = null;
      return;
    }
    const read = pressesAt(connected, memory, viewSince, now);
    memory = read.memory;
    viewSince = read.viewSince;
    const inGame = document.activeElement?.matches(`iframe:not(${NO_PAD})`) ?? false;
    for (const what of read.presses) act(what, inGame);
    settleFocus(now);
    frame = requestAnimationFrame(look);
  }

  function wake(): void {
    if (frame === 0) frame = requestAnimationFrame(look);
  }

  // The arrow keys the pad offers the screen are made here (untrusted); only a real key means the pad was put down.
  function putDownOnKey(event: KeyboardEvent): void {
    if (event.isTrusted) putDown();
  }

  function putDown(event?: MouseEvent): void {
    if (event && !event.isTrusted) return;
    settle = null;
    delete document.documentElement.dataset.pad;
  }

  addEventListener("gamepadconnected", wake);
  addEventListener("click", putDown, true);
  addEventListener("keydown", putDownOnKey, true);
  // A pad already connected before this page opened shows up at once in some browsers, with no event.
  if (pads().length > 0) wake();
  return () => {
    cancelAnimationFrame(frame);
    frame = 0;
    removeEventListener("gamepadconnected", wake);
    removeEventListener("click", putDown, true);
    removeEventListener("keydown", putDownOnKey, true);
    putDown();
  };
}
