// Every shared machine against its drawing (spec criterion 7; docs/superpowers/map/components.md section 9 and the
// Card rules in section 3): every arrow listed here is allowed, and nothing else is. The lists are written from the
// map, not read from the code, so a machine that grows or loses an arrow fails here until the map says so.
import { describe, expect, it } from "bun:test";
import { createMachine, type Table } from "../../../src/lib/machines/machine.ts";
import { loader } from "../../../src/lib/machines/loader.ts";
import { command } from "../../../src/lib/machines/command.ts";
import { card } from "../../../src/lib/machines/card.ts";
import { form } from "../../../src/lib/machines/form.ts";
import { code } from "../../../src/lib/machines/code.ts";
import { upload } from "../../../src/lib/machines/upload.ts";
import { check } from "../../../src/lib/machines/check.ts";
import { payment } from "../../../src/lib/machines/payment.ts";
import { secondYes } from "../../../src/lib/machines/second-yes.ts";
import { player } from "../../../src/lib/machines/player.ts";

type Arrow = readonly [from: string, event: string, to: string];

const drawn: Record<string, { table: Table<string, string>; start: string; arrows: readonly Arrow[] }> = {
  Loader: {
    table: loader.table,
    start: "loading",
    arrows: [
      ["loading", "loaded", "ready"],
      ["loading", "nothing", "empty"],
      ["loading", "failed", "failed"],
      ["failed", "retry", "loading"],
      ["ready", "more", "loadingMore"],
      ["loadingMore", "loaded", "ready"],
      ["loadingMore", "failed", "moreFailed"],
      ["moreFailed", "retry", "loadingMore"],
      ["ready", "end", "end"],
    ],
  },
  Command: {
    table: command.table,
    start: "idle",
    arrows: [
      ["idle", "signedOut", "askSignIn"],
      ["askSignIn", "close", "idle"],
      ["idle", "tap", "sending"],
      ["idle", "queue", "queued"],
      ["failed", "queue", "queued"],
      ["queued", "dispatch", "sending"],
      ["sending", "yes", "done"],
      ["sending", "no", "failed"],
      ["failed", "retry", "sending"],
      ["done", "settle", "idle"],
      ["done", "undo", "undoing"],
      ["undoing", "yes", "idle"],
      ["undoing", "no", "undoFailed"],
      ["undoFailed", "retry", "undoing"],
      ["undoFailed", "settle", "done"],
    ],
  },
  Card: {
    table: card.table,
    start: "closed",
    arrows: [
      ["closed", "open", "open"],
      ["open", "step", "stacked"],
      ["stacked", "back", "open"],
      ["open", "close", "closing"],
      ["stacked", "close", "closing"],
      ["open", "closeWithWords", "asking"],
      ["stacked", "closeWithWords", "asking"],
      ["asking", "leave", "closing"],
      ["asking", "stay", "open"],
      ["closing", "gone", "closed"],
    ],
  },
  Form: {
    table: form.table,
    start: "blank",
    arrows: [
      ["blank", "type", "typing"],
      ["typing", "clear", "blank"],
      ["typing", "complete", "ready"],
      ["ready", "incomplete", "typing"],
      ["ready", "send", "sending"],
      ["sending", "yes", "saved"],
      ["sending", "wrong", "ready"],
      ["sending", "offline", "noConnection"],
      ["sending", "locked", "locked"],
      ["noConnection", "retry", "sending"],
    ],
  },
  Code: {
    table: code.table,
    start: "waiting",
    arrows: [
      ["waiting", "check", "checking"],
      ["checking", "right", "right"],
      ["checking", "wrong", "wrong"],
      ["checking", "tooOld", "tooOld"],
      ["checking", "tooMany", "tooMany"],
      ["wrong", "check", "checking"],
      ["waiting", "resend", "resent"],
      ["wrong", "resend", "resent"],
      ["tooOld", "resend", "resent"],
      ["resent", "check", "checking"],
    ],
  },
  Upload: {
    table: upload.table,
    start: "none",
    arrows: [
      ["none", "pick", "picking"],
      ["picking", "cancel", "none"],
      ["picking", "picked", "going"],
      ["picking", "refuse", "refused"],
      ["refused", "pick", "picking"],
      ["going", "stop", "none"],
      ["going", "up", "up"],
      ["going", "failed", "failed"],
      ["failed", "retry", "going"],
    ],
  },
  Check: {
    table: check.table,
    start: "draft",
    arrows: [
      ["draft", "send", "waiting"],
      ["waiting", "pass", "live"],
      ["waiting", "fixes", "sentBack"],
      ["waiting", "refuse", "refused"],
      ["sentBack", "send", "waiting"],
      ["sentBack", "appeal", "appealAsked"],
      ["refused", "appeal", "appealAsked"],
      ["appealAsked", "pass", "live"],
      ["appealAsked", "refuse", "refused"],
      ["live", "hold", "held"],
      ["held", "putBack", "live"],
      ["live", "takeOff", "off"],
    ],
  },
  Payment: {
    table: payment.table,
    start: "choosing",
    arrows: [
      ["choosing", "card", "formLoading"],
      ["formLoading", "failed", "formFailed"],
      ["formFailed", "retry", "formLoading"],
      ["formLoading", "loaded", "filling"],
      ["filling", "complete", "ready"],
      ["ready", "pay", "paying"],
      ["filling", "back", "choosing"],
      ["ready", "back", "choosing"],
      ["choosing", "payNow", "paying"],
      ["choosing", "crypto", "walletPick"],
      ["walletPick", "thisDevice", "walletWaiting"],
      ["walletPick", "otherPhone", "walletScan"],
      ["walletPick", "back", "choosing"],
      ["walletWaiting", "back", "choosing"],
      ["walletScan", "back", "choosing"],
      ["walletWaiting", "paid", "paid"],
      ["walletWaiting", "no", "walletNo"],
      ["walletWaiting", "offline", "offline"],
      ["walletWaiting", "unsure", "unsure"],
      ["walletWaiting", "askHelp", "askHelp"],
      ["walletScan", "paid", "paid"],
      ["walletScan", "no", "walletNo"],
      ["walletScan", "offline", "offline"],
      ["walletScan", "unsure", "unsure"],
      ["walletScan", "askHelp", "askHelp"],
      ["walletNo", "retry", "walletPick"],
      ["walletNo", "otherCard", "formLoading"],
      ["paying", "paid", "paid"],
      ["paying", "declined", "declined"],
      ["paying", "no", "walletNo"],
      ["paying", "offline", "offline"],
      ["paying", "unsure", "unsure"],
      ["paying", "askHelp", "askHelp"],
      ["offline", "retry", "paying"],
      ["offline", "otherCard", "filling"],
      ["unsure", "retry", "paying"],
      ["declined", "retry", "paying"],
      ["declined", "otherCard", "filling"],
      ["choosing", "store", "storeSheet"],
      ["storeSheet", "confirm", "storeWaiting"],
      ["storeWaiting", "paid", "paid"],
      ["storeSheet", "cancel", "storeCancelled"],
      ["storeWaiting", "failed", "storeFailed"],
    ],
  },
  "Second yes": {
    table: secondYes.table,
    start: "drafted",
    arrows: [
      ["drafted", "ask", "asked"],
      ["drafted", "alone", "done"],
      ["asked", "remind", "asked"],
      ["asked", "takeBack", "drafted"],
      ["asked", "yes", "yes"],
      ["asked", "no", "no"],
      ["yes", "finish", "done"],
    ],
  },
  Player: {
    table: player.table,
    start: "loading",
    arrows: [
      ["loading", "canplay", "ready"],
      ["loading", "fail", "failed"],
      ["ready", "play", "playing"],
      ["ready", "stall", "stalled"],
      ["ready", "fail", "failed"],
      ["playing", "reset", "ready"],
      ["paused", "reset", "ready"],
      ["paused", "stall", "stalled"],
      ["ended", "reset", "ready"],
      ["stalled", "reset", "ready"],
      ["loading", "play", "playing"],
      ["playing", "pause", "paused"],
      ["paused", "play", "playing"],
      ["playing", "end", "ended"],
      ["ended", "again", "playing"],
      ["loading", "stall", "stalled"],
      ["playing", "stall", "stalled"],
      ["stalled", "play", "playing"],
      ["stalled", "pause", "paused"],
      ["stalled", "fail", "failed"],
      ["failed", "retry", "loading"],
    ],
  },
};

describe.each(Object.entries(drawn))("%s", (_, { table, start, arrows }) => {
  it.each(arrows.map((a) => [...a]))("%s --%s--> %s", (from, event, to) => {
    const one = createMachine(table, from);
    expect(one.send(event)).toBe(to);
    expect(one.state).toBe(to);
  });

  it("has no arrow the drawing lacks", () => {
    const inTable = Object.entries(table).flatMap(([from, out]) =>
      Object.entries(out ?? {}).map(([event, to]) => `${from} ${event} ${String(to)}`),
    );
    expect(inTable.sort()).toEqual(arrows.map((a) => a.join(" ")).sort());
  });

  it("refuses an arrow that is not drawn, and stays where it was", () => {
    const one = createMachine(table, start);
    expect(() => one.send("noSuchMove")).toThrow();
    expect(one.state).toBe(start);
  });
});
