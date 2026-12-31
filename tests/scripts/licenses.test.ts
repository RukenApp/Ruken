import { expect, it } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { copied, licenseFile, lockLine, packageOf } from "../../scripts/licenses.ts";

const computer = readFileSync("static/licenses-computer.txt", "utf8");

it("lists what is in the computer app as it is built now", () => {
  // Out of date? With Rust installed, run `node scripts/licenses.ts` and commit the file.
  expect(computer).toContain(lockLine());
  const locked = new Set(
    [...readFileSync("apps/desktop/src-tauri/Cargo.lock", "utf8").matchAll(/^name = "(.+)"\nversion = "(.+)"/gm)].map(
      ([, name, version]) => `${name} ${version}`,
    ),
  );
  const [list = "", ...texts] = computer.split("=".repeat(80));
  const named = [...list.matchAll(/^(\S+ \d\S*)\n {2}(\S.*)\n {2}(https:\S+)$/gm)];
  expect(named.length).toBeGreaterThan(200);
  expect(named.filter(([, one]) => !locked.has(one!)).map(([, one]) => one)).toEqual([]);
  // Each has its license's words, and the ones whose license asks for it say where their source is.
  const words = texts.join("\n");
  expect(named.filter(([, one]) => !words.includes(one!)).map(([, one]) => one)).toEqual([]);
  expect(
    named
      .filter(([, , license]) => license!.includes("MPL"))
      .every(([, , , from]) => from!.startsWith("https://crates.io/crates/")),
  ).toBe(true);
  expect(words).not.toContain("<year>");
});

it("holds no license that would ask Ruken to give its own code away", () => {
  const licenses = [...computer.matchAll(/^ {2}((?:\S+ )*\S+)\n {2}https:/gm)].map(([, license]) => license!);
  // A choice of licenses is fine as long as one of them is.
  const bound = licenses.filter(license => license.split(/ OR |\//).every(one => /GPL/.test(one)));
  expect(bound).toEqual([]);
});

it("finds a built file's package and its license's words, and nothing for our own", () => {
  expect(packageOf(process.cwd() + "/src/lib/send.ts")).toBeNull();
  const folder = process.cwd() + "/node_modules/svelte";
  const svelte = packageOf(folder + "/src/index-client.js")!;
  expect([svelte.name, svelte.license]).toEqual(["svelte", "MIT"]);
  expect(svelte.texts[0]).toContain("Permission is hereby granted");
  expect(existsSync(folder)).toBe(true);
});

it("names everything in order and writes each license once", () => {
  const one = { version: "1.0.0", license: "MIT", from: "https://a.test", texts: ["Same words."] };
  const file = licenseFile("Here.", [
    { ...one, name: "b" },
    { ...one, name: "a" },
  ]);
  expect(file.split("Same words.")).toHaveLength(2);
  expect(file).toContain("a 1.0.0, b 1.0.0");
  expect(file.indexOf("a 1.0.0")).toBeLessThan(file.indexOf("b 1.0.0"));
  for (const { texts } of copied()) expect(texts[0]!.length).toBeGreaterThan(200);
});
