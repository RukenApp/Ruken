// How a line breaks and which letters it is drawn in, by the page's language (src/lib/ui/letters.css; plan, Slice 11.6 D).
import { expect, test, type Page } from "@playwright/test";
import { storyHasSettled, storyPath } from "./support/story.ts";

/** The lines some words take in a box `width` wide, once the page is in `language`. */
const lines = (page: Page, language: string, words: string, width: number) =>
  page.evaluate(
    ({ language, words, width }) => {
      document.documentElement.lang = language;
      const box = document.createElement("p");
      box.style.cssText = `width: ${width}px; font-size: 20px`;
      box.textContent = words;
      document.body.append(box);
      const found: string[] = [],
        range = document.createRange(),
        text = box.firstChild!;
      let top: number | undefined;
      for (let at = 0; at < words.length; at++) {
        range.setStart(text, at);
        range.setEnd(text, at + 1);
        const box = range.getBoundingClientRect();
        if (!box.width) continue;
        if (top === undefined || box.top > top + 5) {
          found.push("");
          top = box.top;
        }
        found.push((found.pop() ?? "") + words[at]);
      }
      box.remove();
      return found.map(line => line.trim());
    },
    { language, words, width },
  );

test.beforeEach(async ({ page }) => {
  await page.goto(storyPath("pages-pages--held-page-closed"));
  await storyHasSettled(page);
});

test("Korean breaks between words, never inside one", async ({ page }) => {
  const words = "친구가 보낸 게임을 여기에서 바로 플레이하세요",
    found = await lines(page, "ko", words, 130);
  expect(found.length).toBeGreaterThan(2);
  expect(found.flatMap(line => line.split(" "))).toEqual(words.split(" "));
});

test("no Japanese or Chinese line starts with what must follow the one before it", async ({ page }) => {
  for (const [language, words] of [
    ["ja", "ゲームをプレイしてみましょう。クリップを保存、共有できます。もっとゲームを見つけよう。"],
    ["zh-Hans", "马上就能玩，不用下载。保存片段，分享给好友，然后继续玩。"],
  ] as const)
    for (let width = 60; width < 260; width += 7) {
      const found = await lines(page, language, words, width);
      expect(found.join("")).toBe(words);
      expect(
        found.filter(line => /^[。、，ょゃゅっー]/.test(line)),
        `${language} at ${width}px`,
      ).toEqual([]);
    }
});

test("a word too long for its box still breaks, so nothing spills", async ({ page }) => {
  const found = await lines(page, "ko", "가".repeat(30), 100);
  expect(found.length).toBeGreaterThan(5);
});

test("the letters our fonts don't hold are the language's own, and English keeps its fonts", async ({ page }) => {
  const fonts = (language: string) =>
    page.evaluate(language => {
      document.documentElement.lang = language;
      const look = getComputedStyle(document.documentElement);
      return [look.getPropertyValue("--font-text"), look.getPropertyValue("--font-display")];
    }, language);
  const english = await fonts("en");
  // Russian's titles are all in one font: beside Georgia, Young Serif's Latin letters look much heavier.
  const [text] = english;
  expect(await fonts("ru")).toEqual([text, '"Ruken Digits", Georgia, "Noto Serif", serif']);
  for (const [language, font] of [
    ["ja", "Hiragino Sans"],
    ["ko", "Apple SD Gothic Neo"],
    ["zh-Hans", "PingFang SC"],
  ] as const)
    for (const [i, stack] of (await fonts(language)).entries()) {
      expect(stack).toContain(font);
      expect(stack.startsWith(english[i]!.split(",")[0]!)).toBe(true);
    }
});
