import { expect, it } from "bun:test";
import { readFileSync, readdirSync } from "node:fs";
import { contrast, THEMES } from "../../../src/features/profiles/themes.ts";
import { gameLook, offeredSets, readLook, pictureInfo } from "../../../src/features/games/games.ts";
import { slashed } from "../../../scripts/paths.ts";

const look = { set: 253, order: [0, 1, 2, 3], font: "plain" };

function permutations(indices: number[]): number[][] {
  if (!indices.length) return [[]];
  return indices.flatMap(i => permutations(indices.filter(j => j !== i)).map(rest => [i, ...rest]));
}

it("keeps text and accents legible on both surfaces for every offered set and swap", () => {
  expect(offeredSets).toHaveLength(135);
  expect(new Set(offeredSets.map(p => p.set))).toEqual(new Set(THEMES.map(t => t.id)));
  const orders = permutations(look.order);
  for (const { set, colours } of offeredSets) {
    expect(gameLook({ ...look, set })).not.toBeNull();
    for (const order of orders) {
      const [bg, card, text, accent] = order.map(i => colours[i]!);
      const page = gameLook({ ...look, set, order });
      const readable = (ink: string) => contrast(ink, bg!) >= 4.5 && contrast(ink, card!) >= 4.5;
      if (!readable(text!)) {
        expect(page).toBeNull();
        continue;
      }
      expect(page).toMatchObject({ bg, card, text, main: text, accent: readable(accent!) ? accent : text });
      for (const ink of [page!.text, page!.soft, page!.accent]) for (const surface of [page!.bg, page!.card])
        expect(contrast(ink, surface)).toBeGreaterThanOrEqual(4.5);
    }
  }
});

it("keeps the original page untouched, refuses bad swaps and ignores untrusted CSS", () => {
  expect(gameLook(null)).toBeNull();
  expect(gameLook({ ...look, order: [1, 0, 2, 3] })).toMatchObject({ bg: "#f68c50", card: "#f8ed43" });
  for (const order of [[2, 1, 0, 3], [0, 2, 1, 3]]) {
    expect(() => readLook({ ...look, order })).toThrow("hard to read");
    expect(gameLook({ ...look, order })).toBeNull();
  }
  for (const change of [{ order: [1, 1, 2, 3] }, { set: 349 }, { font: "constructor" }, { font: "url(bad)" }])
    expect(() => readLook({ ...look, ...change })).toThrow();
});

it("uses only the system serif stack and the two existing families", () => {
  for (const [font, family] of Object.entries({
    young: "var(--font-display)", old: "ui-serif, Georgia, serif", plain: "var(--font-text)", bold: "var(--font-text)",
  })) expect(gameLook({ ...look, font })).toMatchObject({ font: family, titleWeight: font === "bold" ? 800 : 400 });
});

it("recognizes banner formats by bytes and enforces both dimensions and the byte cap", () => {
  for (const hex of [
    "89504e470d0a1a0a0000000d49484452000004b000000190",
    "ffd8ffe000041111ffc2000b08019004b001011100",
    "524946461600000057454250565038580a00000000000000af04008f0100",
  ]) expect(pictureInfo(Buffer.from(hex, "hex"), true)).toMatchObject({ width: 1200, height: 400 });
  for (const dims of ["000004af00000190", "000004b00000018f"])
    expect(() => pictureInfo(Buffer.from("89504e470d0a1a0a0000000d49484452" + dims, "hex"), true)).toThrow("1200");
  expect(() => pictureInfo(new Uint8Array(24), true)).toThrow();
  expect(() => pictureInfo(new Uint8Array(5_000_001), true)).toThrow("5 MB");
});

it("only the two server palette modules import the colour book", () => {
  const readers = readdirSync("src", { recursive: true, encoding: "utf8" })
    .map(path => slashed(path))
    .filter(path => !path.includes("generated/") && /\.(svelte|ts)$/.test(path))
    .filter(path => readFileSync("src/" + path, "utf8").includes("colours.json"));
  expect(readers.sort()).toEqual(["features/games/look.ts", "features/profiles/themes.ts"]);
});
