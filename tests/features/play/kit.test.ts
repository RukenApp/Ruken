// static/kit.js in a fake window: what it sends, what it tells the game, and that it is safe to leave out.
import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { previewFile, sampleRepo } from "../../../src/features/gamefiles/fake-github.ts";
import { scanFiles } from "../../../src/features/gamefiles/scan.ts";
import { gameBridge } from "../../../src/features/play/play.browser.ts";

const code = readFileSync("static/kit.js", "utf8");
const LINE = '<script src="https://ruken.io/kit.js"></script>';

interface Kit {
  earn(code: string): void;
  stat(code: string, value: number): void;
  event(code: string): void;
  buy(code: string): void;
  owns(code: string): boolean;
  onowned(call: (codes: string[]) => void): void;
  onbuycard(call: (open: boolean) => void): void;
  onpause(call: (paused: boolean) => void): void;
  onmute(call: (muted: boolean) => void): void;
  onrestart(call: () => void): void;
}

function open({
  inRuken = true,
  readyState = "loading",
  hostname = "games.test",
  ...document
}: { inRuken?: boolean; readyState?: string; hostname?: string; exitPointerLock?: () => void } = {}) {
  const posted: unknown[] = [];
  const told: string[] = [];
  const listeners: Record<string, (event?: unknown) => void> = {};
  const post = (data: unknown, target: string) => {
    expect(target).toBe("*");
    posted.push(data);
  };
  const window: Record<string, unknown> = {
    postMessage: post,
    addEventListener: (type: string, call: (event?: unknown) => void) => {
      listeners[type] = call;
    },
  };
  const ruken = { postMessage: post };
  window.parent = inRuken ? ruken : window;
  const console = { info: (line: string) => told.push(line), warn: (line: string) => told.push(`! ${line}`) };
  new Function("window", "document", "location", "console", code)(
    window,
    { readyState, ...document },
    { hostname },
    console,
  );
  return {
    told,
    kit: window.ruken as Kit,
    posted,
    listeners,
    load: () => listeners.DOMContentLoaded?.(),
    tell: (data: object, source: unknown = ruken) => listeners.message?.({ source, data: { ruken: 1, ...data } }),
  };
}

/** What is wrong with the file: too big, a word it may not hold, or something the file check finds. */
const faults = (code: string) => [
  ...(gzipSync(code).length > 2048 ? ["too big"] : []),
  ...(code.match(/https?:|\/\/\w+\.|cookie|storage|indexedDB|fetch|XMLHttp|sendBeacon|WebSocket|import|<\/script/gi) ??
    []),
  ...scanFiles([{ path: "kit.js", bytes: new TextEncoder().encode(code) }], { playsOffline: true, connectHosts: [] })
    .flags,
];

it("is small, reaches nothing by itself and raises nothing in the file check", () => {
  expect(faults(code)).toEqual([]);
  expect(faults(code + "\nvar quiet = 1;")).toEqual([]);
  // Numbers that don't repeat, so they can't be packed small.
  const long = "//" + Array.from({ length: 600 }, (_, i) => ((i * 2654435761) >>> 0).toString(36)).join();
  for (const [line, fault] of [
    [long, "too big"],
    ['var at = "https://example.test/x.js";', "unlisted_host"],
    ['var at = "//example.test/x.js";', "//example."],
    ["document.cookie;", "cookie"],
    ["localStorage.length;", "Storage"],
    ['indexedDB.open("x");', "indexedDB"],
    ['fetch("/api/me");', "fetch"],
    ["new XMLHttpRequest();", "XMLHttp"],
    ['navigator.sendBeacon("/x");', "sendBeacon"],
    ['new WebSocket("/x");', "WebSocket"],
    ['import("./x.js");', "import"],
    ['navigator.serviceWorker.register("x.js");', "service_worker"],
  ] as const)
    expect(faults(code + "\n" + line), line).toContain(fault);
});

it("says it is ready once the page is read, and says it takes sound only when it does", () => {
  const silent = open();
  silent.kit.onpause(() => {});
  expect(silent.posted).toEqual([]);
  silent.load();
  expect(silent.posted).toEqual([{ ruken: 1, type: "ruken:ready", sound: false }]);
  silent.kit.onmute(() => {});
  silent.kit.onmute(() => {});
  expect(silent.posted.slice(1)).toEqual([{ ruken: 1, type: "ruken:ready", sound: true }]);

  const loud = open();
  loud.kit.onmute(() => {});
  loud.load();
  expect(loud.posted).toEqual([{ ruken: 1, type: "ruken:ready", sound: true }]);
  expect(open({ readyState: "complete" }).posted).toEqual([{ ruken: 1, type: "ruken:ready", sound: false }]);
});

it("lets go of the mouse each time Ruken pauses the game, and only then", () => {
  let freed = 0;
  const { load, tell } = open({
    exitPointerLock: () => {
      freed++;
    },
  });
  load();
  for (const type of ["ruken:owned", "ruken:mute", "ruken:resume", "ruken:restart"])
    tell({ type, codes: [], muted: false });
  expect(freed).toBe(0);
  // A game can take the mouse again behind the card, so a second pause frees it again.
  for (let i = 1; i <= 2; i++) {
    tell({ type: "ruken:pause" });
    expect(freed).toBe(i);
  }
});

it("keeps what the game says until Ruken answers, then sends it in order", () => {
  const { kit, posted, load, tell } = open();
  kit.earn("coin-keeper");
  load();
  kit.stat("best-time", 4213);
  expect(posted).toHaveLength(1);
  tell({ type: "ruken:mute", muted: false }, {});
  tell({ ruken: 2, type: "ruken:mute", muted: false });
  expect(posted).toHaveLength(1);
  tell({ type: "ruken:mute", muted: false });
  kit.event("level-3-done");
  kit.buy("frog-island");
  expect(posted.slice(1)).toEqual([
    { ruken: 1, type: "ruken:achievement", code: "coin-keeper" },
    { ruken: 1, type: "ruken:stat", code: "best-time", value: 4213 },
    { ruken: 1, type: "ruken:event", code: "level-3-done" },
    { ruken: 1, type: "ruken:buy", code: "frog-island" },
  ]);
});

it("never sends more at the start than Ruken takes in a second, and Ruken reads all of it", () => {
  const { kit, posted, load, tell } = open();
  for (let i = 0; i < 100; i++) {
    kit.stat("stat-" + i, i);
    kit.earn("award-" + i);
  }
  load();
  kit.onmute(() => {});
  tell({ type: "ruken:mute", muted: false });
  expect(posted).toHaveLength(40);
  const frame = {} as Window,
    origin = "https://games.test";
  const bridge = gameBridge(origin, frame);
  for (const data of posted) expect(bridge.read({ source: frame, origin, timeStamp: 0, data })).not.toBeNull();
});

it("keeps one of each stat, the latest, so a stat on every frame leaves room for the rest", () => {
  const { kit, posted, load, tell } = open();
  load();
  for (let i = 0; i < 100; i++) kit.stat("score", i);
  kit.stat("best-time", 4213);
  kit.earn("score");
  tell({ type: "ruken:mute", muted: false });
  expect(posted.slice(1)).toEqual([
    { ruken: 1, type: "ruken:stat", code: "score", value: 99 },
    { ruken: 1, type: "ruken:stat", code: "best-time", value: 4213 },
    { ruken: 1, type: "ruken:achievement", code: "score" },
  ]);
  kit.stat("score", 100);
  kit.stat("score", 101);
  expect(posted).toHaveLength(6);
});

it("leaves out a call that names no code or gives no number, and loses nothing else", () => {
  const { kit, posted, load, tell } = open();
  const heard: boolean[] = [];
  kit.onmute(muted => heard.push(muted));
  load();
  const wrong = () => {
    kit.stat("best-time", performance.now as never);
    kit.stat("best-time", "4213" as never);
    kit.stat("best-time", undefined as never);
    for (const call of [kit.earn, kit.event, kit.buy, kit.stat])
      for (const code of [() => {}, undefined, 7, {}]) call(code as never, 1);
  };
  wrong();
  kit.earn("coin-keeper");
  tell({ type: "ruken:mute", muted: true });
  wrong();
  expect(posted.slice(1)).toEqual([{ ruken: 1, type: "ruken:achievement", code: "coin-keeper" }]);
  expect(heard).toEqual([true]);
});

it("tells the game what changed, once, and tells a late listener what it missed", () => {
  const { kit, load, tell } = open();
  const heard: unknown[] = [];
  kit.onpause(paused => heard.push(["pause", paused]));
  kit.onmute(muted => heard.push(["mute", muted]));
  kit.onbuycard(shown => heard.push(["card", shown]));
  kit.onrestart(() => heard.push("restart"));
  load();
  const said = [
    { type: "ruken:mute", muted: false },
    { type: "ruken:resume" },
    { type: "ruken:pause" },
    { type: "ruken:pause" },
    { type: "ruken:mute", muted: true },
    { type: "ruken:resume" },
    { type: "ruken:restart" },
    { type: "ruken:restart" },
    { type: "ruken:buy-card", open: true },
    { type: "ruken:buy-card", open: false },
    { type: "ruken:unknown" },
  ];
  for (const message of said) tell(message);
  tell({ type: "ruken:pause" }, {});
  expect(heard).toEqual([
    ["pause", true],
    ["mute", true],
    ["pause", false],
    "restart",
    "restart",
    ["card", true],
    ["card", false],
  ]);
  kit.onmute(muted => heard.push(["late", muted]));
  expect(heard.at(-1)).toEqual(["late", true]);
});

it("knows which extras are owned, from the first list on", () => {
  const { kit, load, tell } = open();
  const lists: string[][] = [];
  kit.onowned(codes => lists.push(codes));
  load();
  expect(kit.owns("frog-island")).toBe(false);
  for (const codes of [[], [], ["frog-island"], ["frog-island"]]) tell({ type: "ruken:owned", codes });
  expect(lists).toEqual([[], ["frog-island"]]);
  expect(kit.owns("frog-island")).toBe(true);
  expect(kit.owns("frog")).toBe(false);
  // Whatever a game does with its list, now or later, it still owns what it owns.
  lists.at(-1)!.length = 0;
  expect(kit.owns("frog-island")).toBe(true);
  kit.onowned(codes => {
    codes.length = 0;
  });
  expect(kit.owns("frog-island")).toBe(true);
});

it("does nothing outside Ruken", () => {
  const { kit, posted, listeners, load } = open({ inRuken: false });
  const fail = () => {
    throw new Error("called outside Ruken");
  };
  for (const on of [kit.onowned, kit.onbuycard, kit.onpause, kit.onmute, kit.onrestart]) on(fail);
  load();
  kit.earn("coin-keeper");
  kit.stat("best-time", 1);
  kit.event("level-3-done");
  kit.buy("frog-island");
  expect(kit.owns("frog-island")).toBe(false);
  expect(posted).toEqual([]);
  expect(listeners).toEqual({});
});

it("tells a maker what a call would have said on their own computer, once for each, and nobody else", () => {
  for (const hostname of ["localhost", "127.0.0.1", "moon.localhost", ""]) {
    const { kit, posted, told } = open({ inRuken: false, hostname });
    kit.earn("coin-keeper");
    for (let i = 0; i < 100; i++) kit.stat("best-time", i);
    expect(told, hostname).toEqual([
      'Ruken kit: achievement "coin-keeper" works. It counts once your game is on Ruken.',
      'Ruken kit: stat "best-time" works. It counts once your game is on Ruken.',
    ]);
    expect(posted).toEqual([]);
  }
  const elsewhere = open({ inRuken: false, hostname: "moon.example" });
  elsewhere.kit.earn("coin-keeper");
  const inside = open();
  inside.kit.earn("coin-keeper");
  expect([...elsewhere.told, ...inside.told]).toEqual([]);
});

it("says why Ruken would drop a call, once for each, on their computer and in Ruken", () => {
  const code = "A code is lowercase letters, numbers and single dashes, up to 40.";
  const value = "A stat is a whole number, up to 1,000,000,000 either way.";
  for (const page of [open(), open({ inRuken: false, hostname: "localhost" })]) {
    page.kit.earn("Coin Keeper");
    page.kit.earn("Coin Keeper");
    page.kit.event("a".repeat(41));
    page.kit.buy(undefined as never);
    page.kit.stat("best-time", 4.5);
    page.kit.stat("best-time", "4213" as never);
    page.kit.stat("best-time", 1_000_000_001);
    expect(page.told).toEqual([
      `! Ruken kit: achievement "Coin Keeper" was left out. ${code}`,
      `! Ruken kit: event "${"a".repeat(41)}" was left out. ${code}`,
      `! Ruken kit: buy "undefined" was left out. ${code}`,
      `! Ruken kit: stat "best-time" was left out. ${value}`,
    ]);
  }
});

it("the sample game has a maker's script line and runs without it, and previews play this branch's kit", () => {
  const sample = readFileSync("tests/support/sample-game/index.html", "utf8");
  expect(sample.split(LINE)).toHaveLength(2);
  expect(sample.indexOf(LINE)).toBeLessThan(sample.indexOf("<script>"));
  expect(sample.replace(LINE, "").match(/\bruken\b(?!\?\.)/g)).toBeNull();
  expect(new TextDecoder().decode(previewFile(sampleRepo).bytes)).toBe(
    sample.split(LINE).join(`<script>${code}</script>`),
  );
});
