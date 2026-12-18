import { expect, it } from "bun:test";
import { gameBridge } from "../../../src/features/play/play.browser.ts";

it("trusts ready only from the game's own window and origin, and targets commands there", () => {
  const sent: unknown[] = [];
  const frame = { postMessage: (...args: unknown[]) => sent.push(args) } as unknown as Window;
  const origin = "https://games.test";
  const bridge = gameBridge(origin + "/g-aaaaaaaaaa/pass/", frame);
  const event = { source: frame, origin, data: { ruken: 1, type: "ruken:ready" } };
  expect(bridge.ready(event)).toBe(true);
  expect(bridge.ready({ ...event, source: {} as Window })).toBe(false);
  expect(bridge.ready({ ...event, source: null })).toBe(false);
  expect(bridge.ready({ ...event, origin: origin + ".other" })).toBe(false);
  for (const data of [null, "ready", { ...event.data, ruken: "1" }, { ruken: 1, type: "ruken:achievement" },
    { ruken: 1, type: "ruken:open-buy" }]) expect(bridge.ready({ ...event, data })).toBe(false);
  const commands = [{ type: "ruken:pause" }, { type: "ruken:resume" }, { type: "ruken:mute", muted: true },
    { type: "ruken:restart" }] as const;
  for (const command of commands) bridge.send(command);
  expect(sent).toEqual(commands.map(command => [{ ...command, ruken: 1 }, origin]));
});
