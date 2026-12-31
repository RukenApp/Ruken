import { expect, it } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  copied,
  fonts,
  insideOf,
  licenseFile,
  lockLine,
  madeIn,
  packageOf,
  phoneLine,
} from "../../scripts/licenses.ts";

const computer = readFileSync("static/licenses-computer.txt", "utf8"),
  phone = readFileSync("static/licenses-phone.txt", "utf8");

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

it("lists what is in the Android app as it is built now", () => {
  // Out of date? Run `pnpm install --ignore-workspace` in apps/phone, then `node scripts/licenses.ts phone`, and commit the file.
  expect(phone).toContain(phoneLine());
  const words = phone.split("=".repeat(80)).slice(1).join("\n");
  for (const name of ["@capacitor/android", "androidx.appcompat:appcompat", "org.jetbrains.kotlin:kotlin-stdlib"]) {
    expect(phone).toMatch(new RegExp(`^${name} \\d`, "m"));
    expect(words).toContain(name);
  }
  // Every library the app asks for by name is there, at the version it asks for.
  const versions = readFileSync("apps/phone/android/variables.gradle", "utf8");
  const asked = [
    ...readFileSync("apps/phone/android/app/build.gradle", "utf8").matchAll(
      /^ {4}implementation "(\S+):(\S+):\$(\S+)"$/gm,
    ),
  ];
  expect(asked.length).toBeGreaterThan(3);
  for (const [, group, name, version] of asked) {
    const is = new RegExp(`${version!.split(".").at(-1)} = '(.+)'`).exec(versions)![1];
    expect(phone).toContain(`${group}:${name} ${is}\n`);
  }
});

it("lists the fonts in both apps, which carry the website's own", () => {
  for (const { name, texts } of fonts())
    for (const file of [computer, phone]) {
      expect(file).toContain(`${name}\n`);
      expect(file).toContain(texts[0]!);
    }
});

const modules = process.cwd() + "/node_modules";
it("names what a package already had built in", () => {
  const names = insideOf(`${modules}/posthog-js/dist/module.mjs`).map(({ name, version }) => `${name} ${version}`);
  expect(names.toSorted()).toEqual([
    expect.stringMatching(/^dompurify \d+\.\d+\.\d+$/),
    expect.stringMatching(/^fflate \d+\.\d+\.\d+$/),
  ]);
  for (const { license, texts } of insideOf(`${modules}/posthog-js/dist/module.mjs`)) {
    expect(license).not.toBe("");
    expect(texts[0]!.length).toBeGreaterThan(200);
  }
});

it("stops the build at a package inside another whose license is nowhere here", () => {
  const folder = mkdtempSync(join(tmpdir(), "licenses-")),
    one = join(folder, "node_modules/outer");
  mkdirSync(one, { recursive: true });
  writeFileSync(join(one, "index.js"), "");
  writeFileSync(
    join(one, "index.js.map"),
    JSON.stringify({ sources: ["../node_modules/nobody-knows/index.js", null] }),
  );
  expect(() => insideOf(join(one, "index.js"))).toThrow("nobody-knows is inside outer");
  rmSync(folder, { recursive: true });
});

it("names Vite for the lines it adds, and nobody for ours", () => {
  const [vite] = madeIn("\0vite/preload-helper.js");
  expect([vite!.name, vite!.license]).toEqual(["vite", "MIT"]);
  expect(vite!.texts[0]).not.toContain("Bundled dependencies");
  expect(madeIn(process.cwd() + "/src/lib/send.ts")).toEqual([]);
});
