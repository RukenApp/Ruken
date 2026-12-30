import { describe, expect, it } from "bun:test";
import { gapIn, percentOf, tenths, together } from "../../../src/lib/words/together.ts";

describe("lines one after the other", () => {
  it("have a space between them, and leave out what isn't there", () => {
    expect(together("Sent.", false, "We look.", "", undefined, null)).toBe("Sent. We look.");
    expect(together("보냈어요.", "살펴볼게요.")).toBe("보냈어요. 살펴볼게요.");
    expect(together()).toBe("");
  });
  it("have none in Chinese and Japanese, but keep the spaces they came with", () => {
    expect(together("送信しました。", "確認します。")).toBe("送信しました。確認します。");
    expect(together("山田 太郎", "がチームに参加しました")).toBe("山田 太郎がチームに参加しました");
    expect(together("Leo", "加入了团队")).toBe("Leo加入了团队");
    expect([gapIn("ja"), gapIn("zh-Hans"), gapIn("ko"), gapIn("en-US")]).toEqual(["", "", " ", " "]);
  });
  it("keep it in English and Spanish around somebody's name in their letters", () => {
    expect(together("田中", "joined the team")).toBe("田中 joined the team");
    expect(together("el cambio de 田中", "en la descripción")).toBe("el cambio de 田中 en la descripción");
    expect(together("Name.", "田中")).toBe("Name. 田中");
  });
});

it("a number with one decimal is written the language's way", () => {
  expect([tenths(4.5, "en"), tenths(4, "en"), tenths(4.5, "pt-BR"), tenths(4.5, "ja")]).toEqual([
    "4.5",
    "4.0",
    "4,5",
    "4.5",
  ]);
});

it("a percent too", () => {
  expect([
    percentOf(12.5, "en"),
    percentOf(3, "en"),
    percentOf(12.5, "pt-BR"),
    percentOf(3, "fr").replace(/\s/, " "),
  ]).toEqual(["12.5%", "3%", "12,5%", "3 %"]);
});
