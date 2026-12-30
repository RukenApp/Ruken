import { expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { paidFrom, payWays } from "../../../src/features/money/ways.ts";
import { files, imports, target } from "../../support/source.ts";

const who = { userId: "maker", sessionId: "session" },
  address = "0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed";

it("uses a way saved before midnight on the 10th in Chicago for this payday, and one saved after it for the next", () => {
  // Midnight there is 06:00 in UTC in December and 05:00 in June.
  for (const [saved, day] of [
    ["2026-12-01T06:00:00Z", "2026-12-15"],
    ["2026-12-10T05:59:59.999Z", "2026-12-15"],
    ["2026-12-10T06:00:00Z", "2027-01-15"],
    ["2026-12-31T12:00:00Z", "2027-01-15"],
    ["2027-06-10T04:59:59.999Z", "2027-06-15"],
    ["2027-06-10T05:00:00Z", "2027-07-15"],
    // The last hours of a month in Chicago are already the next one in UTC.
    ["2027-01-01T05:59:59Z", "2027-01-15"],
    // The 15th of May 2027 is a Saturday.
    ["2027-05-02T12:00:00Z", "2027-05-17"],
  ] as const)
    expect(paidFrom(new Date(saved)), saved).toBe(day);
});

it("names the payday to come for a way that was saved long ago", () => {
  const saved = new Date("2026-09-01T12:00:00Z");
  for (const [now, day] of [
    ["2026-12-12T12:00:00Z", "2026-12-15"],
    ["2026-12-15T23:00:00Z", "2026-12-15"],
    ["2026-12-16T12:00:00Z", "2027-01-15"],
    ["2027-05-16T12:00:00Z", "2027-05-17"],
  ] as const)
    expect(paidFrom(saved, new Date(now)), now).toBe(day);
  // One that came too late for the payday three days on.
  expect(paidFrom(new Date("2026-12-11T12:00:00Z"), new Date("2026-12-12T12:00:00Z"))).toBe("2027-01-15");
});

it("refuses everything in production, with no query, no text and no word to a provider", async () => {
  // Outside a request any query throws, and this root has nothing to send a text with.
  const ways = payWays({
    auth: { production: true, secret: "synthetic", baseURL: "https://example.test" },
  } as unknown as App.Locals["root"]);
  const answers = await Promise.all([
    ways.sure(who, "192.0.2.1", { password: "eight123" }),
    ways.sure(who, "192.0.2.1", { text: true }),
    ways.sure(who, "192.0.2.1", { code: "123456" }),
    ways.saveWallet(who, { address, proof: "" }),
    ways.saveWallet(who, { address: "no", proof: "" }),
    ways.openBank(who, { back: "/studio/money", proof: "" }),
    ways.finishBank(who, { proof: "" }),
    ways.useAgain(who, { way: "way", proof: "" }),
    ways.confirm(who, { way: "way", proof: "" }),
    ways.openTax(who, { where: "us", back: "/studio/money", proof: "" }),
    ways.look(who),
    ways.fillTestForm(who, { check: "passed", tax: "done" }),
  ]);
  expect<unknown>(answers).toEqual(answers.map(() => ({ outcome: "off" })));
});

it("changes how someone is paid only through the file that asks for a proof first", async () => {
  const store = "src/features/money/store/ways.ts",
    safe = ["checksOf", "isYoung", "markWay", "notSaved", "walletOf", "waysOf", "KeptWay", "Payer", "ShownWay"];
  /** What else a file takes from the store. Anything but a list of names could take all of it. */
  function strays(path: string, source = readFileSync(path, "utf8")): string[] {
    const loads = imports(path, source).filter(from => target(path, from) === store).length;
    if (!loads || path === "src/features/money/ways.ts") return [];
    const lists = [
      ...source.matchAll(/\b(?:import|export)\s+(?:type\s+)?\{([^}]*)\}\s*from\s*["']([^"']+)["']/g),
    ].filter(([, , from]) => target(path, from!) === store);
    const names = lists.flatMap(([, list]) =>
      list!
        .split(",")
        .map(
          name =>
            name
              .trim()
              .replace(/^type\s+/, "")
              .split(/\s+as\s+/)[0]!,
        )
        .filter(Boolean),
    );
    return [...(lists.length < loads ? ["all of it"] : []), ...names.filter(name => !safe.includes(name))].map(
      name => `${path} takes ${name}`,
    );
  }
  expect(files("src").flatMap(path => strays(path))).toEqual([]);
  // That file has them all and money.ts passes on all of it, so it may export nothing else, under any name. H1's `askAgain` keeps only
  // what the provider and the tax company answer, and it can't change where money goes. I6's `rukenPlace`
  // reads where Ruken's own money could go, and saves nothing.
  const may = ["WALLET_NETWORK", "askAgain", "paidFrom", "payWays", "rukenPlace"];
  expect(Object.keys(await import("../../../src/features/money/ways.ts")).filter(name => !may.includes(name))).toEqual(
    [],
  );
  const barrel = "src/features/money/money.ts",
    route = "src/routes/api/money/pay/bank/+server.ts",
    from = `from "../../../../../features/money/store/ways.ts";`;
  for (const source of [
    `export * from "./store/ways.ts";`,
    `export { waysOf, useAgain } from "./store/ways.ts";`,
    `export { addBank as waysOf } from "./store/ways.ts";`,
    `const ways = await import("./store/ways.ts");`,
  ])
    expect(strays(barrel, source), source).not.toEqual([]);
  for (const source of [`import { useAgain } ${from}`, `import * as ways ${from}`])
    expect(strays(route, source), source).not.toEqual([]);
  expect(strays(route, `import { waysOf, type ShownWay } ${from}`)).toEqual([]);
});
