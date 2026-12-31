// The lines the kit page gives to copy: safe with no kit loaded, heard with it, and with codes the server takes.
import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { isCode } from "../../../src/features/games/games.ts";
import { gameBridge } from "../../../src/features/play/play.browser.ts";
import {
  examplesIn,
  guideLines,
  KIT_LINE,
  kitSetUp,
  type KitSetUp,
  type MySignal,
} from "../../../src/features/studio/kit-lines.ts";
import { words as w } from "../../../src/lib/words/selling/en.ts";

const code = readFileSync("static/kit.js", "utf8"),
  mine = { earn: "moon-jump", buy: "moss-pass", event: "boss-beaten", stat: "most-coins" };
const linesOf = (codes: KitSetUp["codes"]) => Object.values(guideLines(codes)).flat();
const run = (line: string, window: object): unknown => new Function("window", "return " + line)(window);

it("runs every line with no kit loaded, and says what each is for", () => {
  for (const [call, line] of [...linesOf({}), ...linesOf(mine)]) {
    expect(run(line, {}), line).toBeUndefined();
    expect(w.kit.lines[call].length, call).toBeGreaterThan(0);
  }
});

it("says to Ruken what the page says it does, with a code the server takes", () => {
  for (const codes of [{}, mine]) {
    const posted: object[] = [],
      heard: Record<string, (event: unknown) => void> = {};
    const frame = { postMessage() {} } as unknown as Window,
      parent = {
        postMessage: (data: object) => {
          posted.push(data);
        },
      };
    const window: Record<string, unknown> = {
      parent,
      postMessage() {},
      addEventListener: (type: string, call: (event: unknown) => void) => {
        heard[type] = call;
      },
    };
    new Function("window", "document", "location", code)(
      window,
      { readyState: "complete" },
      { hostname: "moss.play.test" },
    );
    const answers = linesOf(codes).map(([call, line]) => [call, run(line, window)]);
    expect(answers.filter(([, answer]) => answer !== undefined)).toEqual([["owns", false]]);
    // What a game says before Ruken first answers is sent then.
    heard.message!({ source: parent, data: { ruken: 1, type: "ruken:mute", muted: false } });
    const bridge = gameBridge("https://moss.play.test/", frame);
    const read = posted.map(data =>
      bridge.read({ origin: "https://moss.play.test", source: frame, data, timeStamp: 0 }),
    );
    const { earn, buy, event, stat } = {
      earn: "coin-keeper",
      buy: "frog-island",
      event: "level-3-done",
      stat: "best-time",
      ...codes,
    };
    expect([earn, buy, event, stat].every(isCode)).toBe(true);
    expect(read.filter(message => message?.type !== "ruken:ready")).toEqual([
      { type: "ruken:achievement", code: earn },
      { type: "ruken:buy", code: buy },
      { type: "ruken:event", code: event },
      { type: "ruken:stat", code: stat, value: 4213 },
    ]);
    // With the line for sound, the game takes it.
    expect(read.some(message => message?.type === "ruken:ready" && message.sound)).toBe(true);
  }
});

it("gives the script line that Ruken's own sample game has", () => {
  expect(readFileSync("tests/support/sample-game/index.html", "utf8")).toContain(KIT_LINE);
});

it("counts what players can use now, and takes a code of theirs before anything unfinished", () => {
  const awards = [
    { state: "retired", code: "old-bridge", codeFixed: true },
    { state: "waiting", code: "dry-feet", codeFixed: true },
    { state: "live", code: "moon-jump", codeFixed: true },
  ] as const;
  const extras = [
    { state: "draft", code: "cave-levels", codeFixed: false },
    { state: "waiting", code: "hat-pack", codeFixed: true },
  ] as const;
  const one = { id: "one", name: "Boss beaten", lowerIsBetter: false },
    signals: MySignal[] = [
      { ...one, kind: "event", code: "level-1-done", stopped: true },
      { ...one, kind: "event", code: "boss-beaten", stopped: false },
    ];
  expect(kitSetUp({ awards: [...awards], extras: [...extras], signals, closed: "notOpen" })).toEqual({
    achievements: 1,
    signals,
    extras: 0,
    closed: "notOpen",
    codes: { earn: "moon-jump", buy: "hat-pack", event: "boss-beaten", stat: undefined },
  });
  // Nobody new can earn a retired one, so its code is no example. Where no game may have any, none is counted.
  expect(kitSetUp({ awards: [awards[0]], extras: [], signals: [], closed: null }).codes.earn).toBeUndefined();
  expect(kitSetUp({ awards: null, extras: [], signals: null, closed: null })).toMatchObject({
    achievements: null,
    signals: null,
  });
});

it("shows no code that can still change, and says which codes are examples", () => {
  const draft = { state: "draft", code: "cave-levels", codeFixed: false } as const;
  const { codes } = kitSetUp({
    awards: [draft],
    extras: [draft],
    signals: [
      { id: "one", kind: "stat", code: "most-coins", name: "Most coins", lowerIsBetter: false, stopped: false },
    ],
    closed: null,
  });
  expect(codes).toEqual({ earn: undefined, buy: undefined, event: undefined, stat: "most-coins" });
  expect(
    linesOf(codes)
      .map(([, line]) => line)
      .join(),
  ).not.toContain("cave-levels");
  expect((["achievements", "card", "events", "pause"] as const).map(guide => examplesIn(guide, codes))).toEqual([
    ["coin-keeper"],
    ["frog-island"],
    ["level-3-done"],
    [],
  ]);
  expect((["achievements", "card", "events"] as const).flatMap(guide => examplesIn(guide, mine))).toEqual([]);
});
