// How a maker's page is coloured: the book's colours, and which of its combinations make a readable page.
import type { PageLook } from "../../lib/ui/PageColours.svelte";
import { once } from "../../lib/once.ts";
import colours from "../../lib/server/colours.json" with { type: "json" };

/** One of the book's colours: its name, its `#rrggbb`, and the numbers of the combinations it is in. */
export interface WadaColour {
  name: string;
  hex: string;
  combinations: number[];
}

/**
 * All 159 of the book's colours, in the data file's order. Only the three keys a page needs are kept: the
 * file also holds print and screen measurements (cmyk, lab, rgb) that nothing here reads.
 */
export const WADA_COLOURS: readonly WadaColour[] = colours.map(({ name, hex, combinations }) => ({
  name,
  hex,
  combinations,
}));

/** The hex of each colour in a combination, in the data file's order; empty for a number the book lacks. */
export function coloursOf(combination: number): string[] {
  return WADA_COLOURS.filter(colour => colour.combinations.includes(combination)).map(colour => colour.hex);
}

/** The least contrast, as WCAG's ratio, between any text and what it sits on (design 5.3: readable or not offered). */
export const MIN_CONTRAST = 4.5;

/** The four jobs a page gives its colours. */
export interface Arrangement {
  ground: string;
  text: string;
  button: string;
  buttonText: string;
}

/**
 * The best way to give a combination's colours their four jobs, or null when no way is readable.
 *
 * Every way is tried (at most four colours, so at most 256). A way's score is the weaker of its two pairs, the
 * text on the ground and the label on the button, so one good pair cannot hide a bad one. The first way found
 * wins a tie, looking through the colours in their given order for the ground, then the text, then the button,
 * then the label: the same combination always gives the same page.
 */
export function arrange(colours: readonly string[]): Arrangement | null {
  let best: Arrangement | null = null;
  let bestScore = 0;
  for (const ground of colours) {
    for (const text of colours) {
      if (text === ground) continue;
      for (const button of colours) {
        if (button === ground) continue;
        for (const buttonText of colours) {
          if (buttonText === button) continue;
          const score = Math.min(contrast(text, ground), contrast(buttonText, button));
          if (score > bestScore) {
            best = { ground, text, button, buttonText };
            bestScore = score;
          }
        }
      }
    }
  }
  return bestScore >= MIN_CONTRAST ? best : null;
}

/** An arrangement of one of the book's combinations, by its number, with all the combination's colours. */
export interface Theme extends Arrangement {
  id: number;
  colours: string[];
}

/** The book has 348 combinations, numbered from 1. */
const COMBINATION_COUNT = 348;

/** The offered theme with this number, or null for anything else, a made-up number included. */
export function offeredTheme(id: number): Theme | null {
  const combination = coloursOf(id);
  const arranged = arrange(combination);
  return arranged === null ? null : { id, colours: combination, ...arranged };
}

/** Every combination that has a readable arrangement, in number order. */
export const themes = once((): readonly Theme[] =>
  Array.from({ length: COMBINATION_COUNT }, (_, index) => offeredTheme(index + 1)).filter(theme => theme !== null),
);

// Colour arithmetic shared by the app and its tests: how readable one colour is on another.

/** WCAG 2.x relative luminance of a six-digit hex colour. */
function luminance(hex: string): number {
  const channels = [1, 3, 5].map(start => parseInt(hex.slice(start, start + 2), 16) / 255);
  const [red = 0, green = 0, blue = 0] = channels.map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** WCAG contrast ratio between two `#rrggbb` colours, 1 to 21, the same whichever way round they come. */
export function contrast(foreground: string, background: string): number {
  const [lighter = 0, darker = 0] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

export function offeredThemes() {
  return themes().map(theme => ({ id: theme.id, look: lookOf(theme) }));
}

export function pageLook(themeId: number): PageLook | null {
  const theme = offeredTheme(themeId);
  return theme && lookOf(theme);
}

function lookOf({ ground: bg, text, button: main }: Theme): PageLook {
  // Round to the exact sRGB bytes the browser paints before checking contrast.
  const mix = (percent: number) =>
    "#" +
    [1, 3, 5]
      .map(start => {
        const from = parseInt(bg.slice(start, start + 2), 16);
        const to = parseInt(text.slice(start, start + 2), 16);
        return Math.round((from * (100 - percent) + to * percent) / 100)
          .toString(16)
          .padStart(2, "0");
      })
      .join("");
  const card = [8, 6, 4, 2].map(mix).find(colour => contrast(text, colour) >= MIN_CONTRAST) ?? bg;
  const soft =
    [85, 90, 95]
      .map(mix)
      .find(colour => contrast(colour, bg) >= MIN_CONTRAST && contrast(colour, card) >= MIN_CONTRAST) ?? text;
  return { bg, text, main, accent: main, card, soft, font: "var(--font-display)", titleWeight: 400 };
}
