import { describe, expect, it } from "bun:test";
import {
  downloadNamed,
  downloads,
  isSystem,
  keyOf,
  megabytes,
  systemOf,
  SYSTEMS,
} from "../../../src/features/pages/apps/downloads.ts";
import { words as w } from "../../../src/lib/words/apps/en.ts";

describe("the files Ruken gives out", () => {
  const given = Object.entries(downloads);
  it.each(given)("%s's file is said in full, so what people get can be checked against what was tried", (_, one) => {
    expect(one.file).toMatch(/^Ruken-[a-z]+\.(?:dmg|exe|deb|apk)$/);
    expect(one.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(one.sha256).toMatch(/^[0-9a-f]{64}$/);
    expect(one.bytes).toBeGreaterThan(100_000);
  });

  it("each have a name of their own, and nothing else has an address", () => {
    expect(new Set(given.map(([, one]) => one.file)).size).toBe(given.length);
    const one = { file: "Ruken-mac.dmg", version: "1.2.3", bytes: 9, sha256: "" };
    expect(downloadNamed("Ruken-mac.dmg", { mac: one })).toBe(one);
    expect(keyOf(one)).toBe("apps/1.2.3/Ruken-mac.dmg");
    for (const name of ["", "Ruken-windows.exe", "../Ruken-mac.dmg", "constructor"])
      expect(downloadNamed(name, { mac: one })).toBeUndefined();
  });
});

describe("the reader's device", () => {
  it.each([
    [
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15",
      "mac",
    ],
    [
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36",
      "windows",
    ],
    ["Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36", "linux"],
    [
      "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Mobile Safari/537.36",
      "android",
    ],
    [
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Mobile/15E148 Safari/604.1",
      "iphone",
    ],
    [
      "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36",
      null,
    ],
    ["", null],
  ] as const)("%s", (agent, system) => expect(systemOf(agent)).toBe(system));

  it("may be picked by its name in the address, and by nothing else", () => {
    for (const system of SYSTEMS) expect(isSystem(system)).toBe(true);
    for (const word of [null, "", "MAC", "toString"]) expect(isSystem(word)).toBe(false);
  });
});

it("says a size a person can read", () => expect([1, 1_049_000, 9_400_000].map(megabytes)).toEqual([1, 1, 9]));

it("says what each device will ask, and tells nobody to turn their protection off", () => {
  expect(Object.keys(w.systems)).toEqual([...SYSTEMS]);
  expect(w.systems.mac.steps[2].detail).toContain("Open Anyway");
  expect(w.systems.windows.steps[2].detail).toContain("Leave it on");
});
