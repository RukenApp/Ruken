import { afterEach, beforeEach, expect, it, mock } from "bun:test";

// Kit waits for what the listener gives back, then draws the page it was asked for, also one that a later press has overtaken.
// So whatever comes between, the later page must be drawn last.
type Navigation = Record<string, unknown>;
let listen: (navigation: Navigation) => Promise<void> | undefined;
await mock.module("$app/navigation", () => ({ onNavigate: (given: typeof listen) => (listen = given) }));
const { movePages } = await import("../../../src/features/shell/page-moves.ts");
const { takeFrame } = await import("../../../src/lib/ui/held-clips.ts");

const names = ["document", "getComputedStyle", "requestAnimationFrame", "innerHeight", "HTMLMediaElement"] as const;
const real = names.map(name => Object.getOwnPropertyDescriptor(globalThis, name));
let animated: boolean;
beforeEach(() => {
  const clip = {
    readyState: 4,
    videoWidth: 9,
    videoHeight: 16,
    after() {},
    currentTime: 3,
    closest: (what: string) => (what === "[data-current=true]" ? {} : null),
    getAttribute: () => null,
    getBoundingClientRect: () => ({ top: 0, bottom: 9, width: 9 }),
  };
  const page = {
    querySelectorAll: () => [clip],
    createElement: () => ({ remove() {}, getContext: () => ({ drawImage() {} }) }),
    documentElement: { dataset: {}, toggleAttribute() {} },
    startViewTransition(change: () => unknown) {
      setTimeout(change, 5);
      return { ready: Promise.resolve(), updateCallbackDone: Promise.resolve(), finished: Promise.resolve() };
    },
  };
  const stand = {
    document: page,
    getComputedStyle: () => ({ getPropertyValue: () => (animated ? "1" : "0") }),
    requestAnimationFrame: (run: () => void) => setTimeout(run, 16),
    innerHeight: 9,
    HTMLMediaElement: { HAVE_CURRENT_DATA: 2 },
  };
  for (const name of names) Object.defineProperty(globalThis, name, { value: stand[name], configurable: true });
  movePages();
});
afterEach(() => {
  names.forEach((name, i) => {
    if (real[i]) Object.defineProperty(globalThis, name, real[i]);
    else Reflect.deleteProperty(globalThis, name);
  });
});

const url = (path: string) => ({ url: new URL("https://ruken.io" + path) });
const go = (path: string, more: Navigation = {}): Navigation => ({
  from: url("/feed"),
  to: url(path),
  type: "goto",
  complete: new Promise(() => {}),
  ...more,
});

for (const moves of [true, false])
  for (const [first, then, more] of [
    ["/play/moss-runner", "/feed/followed", {}],
    ["/play/moss-runner", "/sign-in", { shallow: true }],
    ["/search", "/feed/followed", {}],
    ["/search", "/g/moss-runner", {}],
    ["/search", "/inbox", { type: "popstate", delta: -1, event: { hasUAVisualTransition: true } }],
  ] as const)
    it(`${then} is drawn after ${first}, which it overtook, with animations ${moves ? "on" : "off"}`, async () => {
      animated = moves;
      const drawn: string[] = [];
      const press = async (path: string, given: Navigation = {}) => {
        await listen(go(path, given));
        drawn.push(path);
      };
      const early = press(first);
      await Bun.sleep(3);
      await Promise.all([early, press(then, more)]);
      expect(drawn).toEqual([first, then]);
    });

it("a move that the browser refuses doesn't stop its page, or the one after it", async () => {
  animated = true;
  const page = document as unknown as { startViewTransition: unknown };
  const move = page.startViewTransition;
  page.startViewTransition = () => {
    throw new Error("refused");
  };
  await listen(go("/search"));
  page.startViewTransition = move;
  await listen(go("/inbox"));
});

it("the frame the feed was left on is forgotten when a swipe leaves it later", async () => {
  animated = false;
  await listen(go("/search", { complete: Promise.resolve() }));
  const swipe = { type: "popstate", delta: -1, event: { hasUAVisualTransition: true }, complete: Promise.resolve() };
  await listen(go("/search", swipe));
  expect(takeFrame()).toBeUndefined();
  await listen(go("/search"));
  expect(takeFrame()?.at).toBe(3);
});

it("Back moves the page back while the next page still comes in, when Kit says it leaves the one it goes to", async () => {
  animated = true;
  await listen(go("/search"));
  await listen(go("/feed", { type: "popstate", delta: -1, event: {} }));
  expect(document.documentElement.dataset.going).toBe("back");
});

it("a page asked for twice still moves in, and Back out of Settings on its way in still counts as Settings", async () => {
  animated = true;
  const page = document as unknown as { startViewTransition: (change: () => unknown) => unknown };
  const start = page.startViewTransition,
    cards: unknown[] = [];
  let started = 0;
  page.startViewTransition = change => (started++, start(change));
  document.documentElement.toggleAttribute = (name, on) => name === "data-cards" && !!cards.push(on);
  await listen(go("/settings"));
  await listen(go("/settings"));
  await listen(go("/feed", { type: "popstate", delta: -1, event: {} }));
  expect(started).toBe(3);
  expect(cards).toEqual([true, true, true]);
});
