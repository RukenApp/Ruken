import { describe, expect, test } from "bun:test";
import { keyOf, leavesTab, MARKS, pressOf, type KeyAt } from "../../../src/features/feed/presses.ts";

const item = {},
  soon = { soon: true as const };

describe("a button of the feed", () => {
  const out = { signedIn: false, item, turn: false },
    member = { signedIn: true, item, turn: false };

  test("asks someone signed out to sign in for what needs an account", () => {
    for (const kind of [...MARKS, "send", "more", "remove", "inbox", "you"]) expect(pressOf(kind, out)).toBe("ask");
  });
  test("opens the Studio, a game's page, its maker's page, sharing, where to watch and the game for anyone", () => {
    expect(pressOf("studio", out)).toEqual({ go: "/studio" });
    for (const kind of ["game", "maker", "watch", "share", "play"] as const) {
      expect(pressOf(kind, out)).toBe(kind);
      expect(pressOf(kind, member)).toBe(kind);
    }
  });
  test("does what it says for someone signed in", () => {
    expect(pressOf("inbox", member)).toEqual({ go: "/inbox" });
    expect(pressOf("you", member)).toEqual({ go: "/me" });
    expect(pressOf("send", member)).toBe("share");
    expect(pressOf("more", member)).toBe("more");
    for (const mark of MARKS) expect(pressOf(mark, member)).toEqual({ mark });
  });
  test("takes a game away only when it was sent to them", () => {
    expect(pressOf("remove", { ...member, turn: true })).toBe("remove");
    expect(pressOf("remove", member)).toBe("ask");
    expect(pressOf("remove", { ...out, turn: true })).toBe("ask");
  });
  test("opens a game that isn't out only for someone who may play it early", () => {
    expect(pressOf("play", { ...member, item: soon })).toBe("ask");
    expect(pressOf("play", { ...member, item: { ...soon, earlyPlay: "play" } })).toBe("play");
  });
  test("has nothing to play or mark with no clip on screen", () => {
    for (const kind of ["play", "more", ...MARKS])
      expect(pressOf(kind, { signedIn: true, item: undefined, turn: false })).toBe("ask");
  });
  test("leaves a tab that is on its way only for a mark on the clip", () => {
    for (const kind of [...MARKS, "remove"]) {
      expect(leavesTab(kind, true)).toBe(true);
      expect(leavesTab(kind, false)).toBe(false);
    }
    for (const kind of ["play", "game", "more", "send", "studio"]) expect(leavesTab(kind, true)).toBe(false);
  });
});

describe("a key on the feed", () => {
  const at: KeyAt = {
    key: "",
    isTrusted: true,
    pages: true,
    hasItem: true,
    inTabs: false,
    onButton: false,
    onLink: false,
  };
  const does = (key: string, change: Partial<KeyAt> = {}) => keyOf({ ...at, ...change, key });

  test("goes through the clips", () => {
    for (const key of ["arrowdown", "pagedown", " "]) expect(does(key)).toBe("next");
    for (const key of ["arrowup", "pageup"]) expect(does(key)).toBe("back");
  });
  test("moves the focus sideways, but not for a gamepad, which moves it itself", () => {
    expect(does("arrowright")).toBe("focusNext");
    expect(does("arrowleft")).toBe("focusBack");
    expect(does("arrowright", { isTrusted: false })).toBeNull();
  });
  test("leaves the tabs their arrows", () => {
    for (const key of ["arrowdown", "arrowup", "arrowleft", "arrowright"])
      expect(does(key, { inTabs: true })).toBeNull();
    expect(does("arrowdown", { inTabs: true, isTrusted: false })).toBe("next");
  });
  test("leaves Space and Enter to what has the focus", () => {
    expect(does(" ", { onButton: true })).toBeNull();
    expect(does("enter", { onButton: true })).toBeNull();
    expect(does("enter", { onLink: true })).toBeNull();
    expect(does("enter")).toBe("play");
  });
  test("has its letters for the clip on screen", () => {
    expect(does("r")).toBe("repost");
    expect(does("i")).toBe("game");
    expect(does("m")).toBe("sound");
    for (const key of ["r", "i", "enter"]) expect(does(key, { hasItem: false })).toBeNull();
    expect(does("m", { hasItem: false })).toBe("sound");
  });
  test("does nothing where there are no clips to go through, or for any other key", () => {
    for (const key of ["arrowdown", "arrowup", "m", "r", "enter"]) expect(does(key, { pages: false })).toBeNull();
    for (const key of ["a", "tab", "escape"]) expect(does(key)).toBeNull();
  });
});
