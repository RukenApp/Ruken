// A row someone presses is a solid button (tokens.css, .rk-row): its colour is not the one it lies on, nothing draws a
// line or glass on it, and the next one stands apart from it. A row that only tells has a straight line, never a curved one.
import type { Page } from "@playwright/test";

export const rowProblems = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const CLEAR = "rgba(0, 0, 0, 0)";
    const colour = (from: Element | null) => {
      for (let el = from; el; el = el.parentElement) {
        const { backgroundColor, backgroundImage } = getComputedStyle(el);
        if (backgroundImage !== "none") return "a picture";
        if (backgroundColor !== CLEAR) return backgroundColor;
      }
      return CLEAR;
    };
    const name = (el: Element) => (el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 40);
    const shown = (el: Element) => el.checkVisibility() && el.getBoundingClientRect().height > 0;
    const problems: string[] = [];
    const buttons = [...document.querySelectorAll(".rk-row")].filter(shown);
    buttons.forEach((el, i) => {
      const style = getComputedStyle(el);
      const line = parseFloat(style.borderTopWidth) + parseFloat(style.borderBottomWidth);
      if (line || style.backdropFilter !== "none") problems.push(`"${name(el)}" has a line or glass`);
      // Clear where the card round it is the button, with a picture or a box to tick beside the words.
      if (style.backgroundColor !== CLEAR && style.backgroundColor === colour(el.parentElement))
        problems.push(`"${name(el)}" has the colour it lies on`);
      const next = buttons[i + 1];
      if (!next) return;
      const a = el.getBoundingClientRect(),
        b = next.getBoundingClientRect();
      const under = b.left < a.right && b.right > a.left && b.top >= a.top;
      if (under && b.top - a.bottom < 4) problems.push(`"${name(el)}" touches "${name(next)}"`);
    });
    for (const el of [...document.querySelectorAll("div.row")].filter(shown)) {
      const style = getComputedStyle(el);
      if (parseFloat(style.borderTopWidth) && parseFloat(style.borderTopLeftRadius))
        problems.push(`"${name(el)}" has a curved line`);
    }
    return problems;
  });
