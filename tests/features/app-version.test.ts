import { describe, expect, it } from "bun:test";
import { behind, OLDEST, showsOn } from "../../src/features/app-version/version.ts";
import { downloads } from "../../src/features/pages/apps/downloads.ts";
import type { RukenApp } from "../../src/lib/in-app.ts";

const file = (version: string) => ({ file: "Ruken-mac.dmg", version, bytes: 9, sha256: "" });
const app = (version: string, system: RukenApp["system"] = "mac", kind: RukenApp["kind"] = "computer"): RukenApp => ({
  kind,
  system,
  version,
});

describe("a computer app behind the file Ruken gives out", () => {
  it.each([
    ["0.1.0", "0.1.0", undefined],
    ["0.1.0", "0.1.1", "newer"],
    ["0.9.0", "0.10.0", "newer"],
    ["1.0.0", "0.9.9", undefined],
    ["0.10.0", "0.9.9", undefined],
    ["0.0.9", "0.2.0", "too old"],
  ] as const)("%s with %s out is %s", (has, out, is) => expect(behind(app(has), { mac: file(out) }, "0.1.0")).toBe(is));

  it("isn't stopped when there is nothing newer for it to get", () => {
    expect(behind(app("0.0.9", "windows"), { mac: file("0.2.0") }, "0.1.0")).toBeUndefined();
    expect(behind(app("0.0.9"), { mac: file("0.0.9") }, "0.1.0")).toBeUndefined();
  });

  it("is only ever a computer app", () => {
    expect(behind(undefined, { mac: file("9.0.0") })).toBeUndefined();
    expect(behind(app("0.0.1", "android", "phone"), { android: file("9.0.0") })).toBeUndefined();
  });

  it("never finds the files given out today too old", () => {
    for (const system of ["mac", "windows", "linux"] as const)
      expect(Bun.semver.order(downloads[system]!.version, OLDEST)).toBeGreaterThanOrEqual(0);
  });
});

describe("where it says so", () => {
  it.each([
    ["/feed", true, true],
    ["/feed/followed", true, true],
    ["/feedback", false, true],
    ["/g/moss", false, true],
    ["/", false, true],
    ["/play/moss", false, false],
    ["/try/abc", false, false],
    ["/make/moss/play", false, false],
    ["/make/moss", false, true],
  ] as const)("%s", (path, newer, tooOld) => {
    expect(showsOn(path, "newer")).toBe(newer);
    expect(showsOn(path, "too old")).toBe(tooOld);
    expect(showsOn(path, undefined)).toBe(false);
  });

  it("waits while a card with its own address stands over a game", () => {
    expect(showsOn("/sign-in", "too old", "/play/moss")).toBe(false);
    expect(showsOn("/sign-in", "too old", "/g/moss")).toBe(true);
  });
});
