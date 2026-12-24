import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { paidFrom, payWays } from "../../../src/features/money/ways.ts";

const who = { userId: "maker", sessionId: "session" }, address = "0x8b41D2c7aE90F35b6C1d7E24a9B05f6Ce1d83fA9";

it("uses a way saved before midnight on the 10th in Chicago for this payday, and one saved after it for the next", () => {
  // Midnight there is 06:00 in UTC in December and 05:00 in June.
  for (const [saved, day] of [
    ["2026-12-01T06:00:00Z", "2026-12-15"], ["2026-12-10T05:59:59.999Z", "2026-12-15"], ["2026-12-10T06:00:00Z", "2027-01-15"], ["2026-12-31T12:00:00Z", "2027-01-15"],
    ["2027-06-10T04:59:59.999Z", "2027-06-15"], ["2027-06-10T05:00:00Z", "2027-07-15"],
    // The last hours of a month in Chicago are already the next one in UTC.
    ["2027-01-01T05:59:59Z", "2027-01-15"],
    // The 15th of May 2027 is a Saturday.
    ["2027-05-02T12:00:00Z", "2027-05-17"],
  ] as const) expect(paidFrom(new Date(saved)), saved).toBe(day);
});

it("names the payday to come for a way that was saved long ago", () => {
  const saved = new Date("2026-09-01T12:00:00Z");
  for (const [now, day] of [["2026-12-12T12:00:00Z", "2026-12-15"], ["2026-12-15T23:00:00Z", "2026-12-15"], ["2026-12-16T12:00:00Z", "2027-01-15"], ["2027-05-16T12:00:00Z", "2027-05-17"]] as const)
    expect(paidFrom(saved, new Date(now)), now).toBe(day);
  // One that came too late for the payday three days on.
  expect(paidFrom(new Date("2026-12-11T12:00:00Z"), new Date("2026-12-12T12:00:00Z"))).toBe("2027-01-15");
});

it("refuses everything in production, with no query, no text and no word to a provider", async () => {
  // Outside a request any query throws, and this root has nothing to send a text with.
  const ways = payWays({ auth: { production: true, secret: "synthetic", baseURL: "https://example.test" } } as unknown as App.Locals["root"]);
  const answers = await Promise.all([
    ways.sure(who, "192.0.2.1", { password: "eight123" }), ways.sure(who, "192.0.2.1", { text: true }), ways.sure(who, "192.0.2.1", { code: "123456" }),
    ways.saveWallet(who, { address, proof: "" }), ways.saveWallet(who, { address: "no", proof: "" }), ways.openBank(who, { back: "/studio/money", proof: "" }), ways.finishBank(who, { proof: "" }),
    ways.useAgain(who, { way: "way", proof: "" }), ways.confirm(who, { way: "way", proof: "" }), ways.openTax(who, "us", "/studio/money"), ways.look(who),
    ways.fillTestForm(who, { check: "passed", tax: "done" }),
  ]);
  expect(answers).toEqual(answers.map(() => ({ outcome: "off" })));
});

it("changes how someone is paid only through the file that asks for a proof first", () => {
  const writes = /\b(?:addWallet|addBank|confirmWay|keepTestForm)\b/;
  const users = [...new Bun.Glob("src/**/*.{ts,svelte}").scanSync()].map(path => path.replaceAll("\\", "/"))
    .filter(path => writes.test(readFileSync(path, "utf8"))).sort();
  expect(users).toEqual(["src/features/money/store/ways.ts", "src/features/money/ways.ts"]);
});
