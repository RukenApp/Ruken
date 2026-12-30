import { expect, it } from "bun:test";
import { gameBridge, type GameCommand } from "../../../src/features/play/play.browser.ts";

const origin = "https://games.test";
function open() {
  const sent: unknown[] = [];
  const frame = { postMessage: (...args: unknown[]) => sent.push(args) } as unknown as Window;
  const bridge = gameBridge(origin + "/g-aaaaaaaaaa/pass/", frame);
  const event = { source: frame, origin, timeStamp: 0, data: { ruken: 1, type: "ruken:ready" } as unknown };
  return {
    bridge,
    event,
    sent,
    read: (data: object, timeStamp = 0) => bridge.read({ ...event, timeStamp, data: { ruken: 1, ...data } }),
  };
}

it("reads only the game's own window and origin, and targets commands there", () => {
  const { bridge, event, sent } = open();
  expect(bridge.read(event)).toEqual({ type: "ruken:ready" });
  expect(bridge.read({ ...event, source: {} as Window })).toBeNull();
  expect(bridge.read({ ...event, source: null })).toBeNull();
  expect(bridge.read({ ...event, origin: origin + ".other" })).toBeNull();
  const commands: GameCommand[] = [
    { type: "ruken:pause" },
    { type: "ruken:resume" },
    { type: "ruken:mute", muted: true },
    { type: "ruken:restart" },
    { type: "ruken:owned", codes: ["frog-island"] },
    { type: "ruken:buy-card", open: true },
  ];
  for (const command of commands) bridge.send(command);
  expect(sent).toEqual(commands.map(command => [{ ...command, ruken: 1 }, origin]));
});

it("reads each thing a game may say, and leaves out whatever else came with it", () => {
  const { read } = open();
  const said = [
    { type: "ruken:ready", sound: true },
    { type: "ruken:ready", sound: false },
    { type: "ruken:ready" },
    { type: "ruken:achievement", code: "coin-keeper" },
    { type: "ruken:event", code: "level-3-done" },
    { type: "ruken:buy", code: "a".repeat(40) },
    { type: "ruken:stat", code: "best-time", value: 4213 },
    { type: "ruken:stat", code: "low", value: -1_000_000_000 },
  ];
  for (const message of said) expect(read({ ...message, user: "someone", price: 0 })).toEqual(message as never);
});

it("drops an unknown type, a bad code, a bad number and a bad shape", () => {
  const { bridge, event, read } = open();
  for (const data of [null, "ruken:ready", 1, [], {}, { type: "ruken:ready" }, { ruken: "1", type: "ruken:ready" }])
    expect(bridge.read({ ...event, data })).toBeNull();
  for (const type of ["ruken:open-buy", "ruken:owned", "ruken:pause", "earn", "", undefined, null])
    expect(read({ type, code: "coin-keeper", value: 1 })).toBeNull();
  for (const sound of ["yes", 1, null]) expect(read({ type: "ruken:ready", sound })).toBeNull();
  for (const code of [
    undefined,
    null,
    7,
    ["a"],
    "",
    "Coin",
    "coin_keeper",
    "coin keeper",
    "-coin",
    "coin-",
    "a--b",
    "a\n",
    "é",
    "a".repeat(41),
  ])
    for (const type of ["ruken:achievement", "ruken:event", "ruken:buy", "ruken:stat"])
      expect(read({ type, code, value: 1 })).toBeNull();
  for (const value of [undefined, null, "4", 1.5, NaN, Infinity, 1_000_000_001, -1_000_000_001])
    expect(read({ type: "ruken:stat", code: "best-time", value })).toBeNull();
});

it("drops anything past 20 messages in one second, and counts nothing that isn't the kit's", () => {
  const { read } = open();
  const earn = { type: "ruken:achievement", code: "coin-keeper" };
  for (let i = 0; i < 100; i++) read({ type: "my-own-message" }, 0);
  for (let i = 0; i < 20; i++) expect(read(earn, i * 10)).not.toBeNull();
  expect(read(earn, 200)).toBeNull();
  expect(read(earn, 999)).toBeNull();
  expect(read(earn, 1000)).not.toBeNull();
  expect(read(earn, 1001)).toBeNull();
  expect(read(earn, 1010)).not.toBeNull();
});

it("counts stats apart, so a stat on every frame holds nothing else back, and 40 is the most in all", () => {
  const { read } = open();
  const stat = { type: "ruken:stat", code: "best-time", value: 1 };
  const rest = [
    { type: "ruken:ready", sound: true },
    { type: "ruken:achievement", code: "coin-keeper" },
    { type: "ruken:event", code: "level-3-done" },
    { type: "ruken:buy", code: "frog-island" },
  ];
  const through = (messages: object[]) => messages.filter(message => read(message, 500)).length;
  expect(through(Array.from({ length: 60 }, () => stat))).toBe(20);
  expect(through(Array.from({ length: 60 }, (_, i) => rest[i % 4]!))).toBe(20);
  expect(through([stat, ...rest])).toBe(0);
});
