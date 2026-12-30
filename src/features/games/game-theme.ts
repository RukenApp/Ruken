import type { PageLook } from "../../lib/ui/PageColours.svelte";

export const fonts = {
  young: "var(--font-display)",
  old: "ui-serif, Georgia, serif",
  plain: "var(--font-text)",
  bold: "var(--font-text)",
};
export type Look = { set: number; order: number[]; font: keyof typeof fonts };
export type Palette = { set: number; colours: string[] };
export type Editor = {
  sets: Palette[];
  look: Look;
  held: boolean;
  rejected: boolean;
  /** They can edit, so what they save waits for an Owner. */ edits?: true;
};
export const original: Look = { set: 0, order: [0, 1, 2, 3], font: "young" };

function channels(hex: string) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex).map(byte => {
    const c = byte / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function readable(text: string, bg: string, card: string) {
  const ink = luminance(text) + 0.05;
  return [bg, card].every(colour => {
    const ground = luminance(colour) + 0.05;
    return Math.max(ink, ground) / Math.min(ink, ground) >= 4.5;
  });
}

export function preview(look: Look, sets: Palette[]): PageLook | null {
  const font = fonts[look.font],
    titleWeight = look.font === "bold" ? 800 : 400;
  if (!look.set)
    return {
      bg: "var(--felt)",
      card: "var(--felt-raised)",
      text: "var(--chalk)",
      main: "var(--pay)",
      accent: "var(--pay-light)",
      soft: "var(--sage)",
      font,
      titleWeight,
    };
  const set = sets.find(item => item.set === look.set);
  if (!set) return null;
  const [bg, card, text, accent] = look.order.map(i => set.colours[i]);
  if (!bg || !card || !text || !accent || !readable(text, bg, card)) return null;
  const tiles = channels(card);
  const soft =
    [0.8, 0.9, 0.95]
      .map(
        weight =>
          "#" +
          channels(text)
            .map((byte, i) =>
              Math.round(byte * weight + tiles[i]! * (1 - weight))
                .toString(16)
                .padStart(2, "0"),
            )
            .join(""),
      )
      .find(colour => readable(colour, bg, card)) ?? text;
  return { bg, card, text, main: text, accent: readable(accent, bg, card) ? accent : text, soft, font, titleWeight };
}
