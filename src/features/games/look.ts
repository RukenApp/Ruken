import colours from "../../lib/server/colours.json" with { type: "json" };
import { once } from "../../lib/once.ts";
import { asked } from "../../lib/words/asked.ts";
import { pickMakerWords } from "../../lib/words/maker/index.ts";
import { GameError } from "./fields.ts";
import { fonts, original, preview, readable, type Look, type Palette } from "./game-theme.ts";

// Keep the book's ordering where possible. Short sets reuse a colour for two jobs.
function arrange(set: number, swatches: string[]): Palette | undefined {
  let best: Palette | undefined,
    count = 0;
  for (const bg of swatches)
    for (const card of swatches)
      for (const text of swatches) {
        if (!readable(text, bg, card)) continue;
        const accent = swatches.find(c => c !== bg && c !== card && c !== text) ?? text;
        const colours = [bg, card, text, accent];
        const score = new Set(colours).size * 2 + Number(bg !== card);
        if (score > count) {
          best = { set, colours };
          count = score;
        }
      }
  return best;
}

/** The book's sets that make a readable page, those with the most colours first. */
export const offeredSets = once((): Palette[] =>
  Array.from(new Set(colours.flatMap(c => c.combinations)))
    .sort((a, b) => a - b)
    .map(set =>
      arrange(
        set,
        colours.filter(c => c.combinations.includes(set)).map(c => c.hex),
      ),
    )
    .filter((item): item is Palette => !!item)
    .sort((a, b) => new Set(b.colours).size - new Set(a.colours).size),
);

export function readLook(input: unknown): Look {
  const w = pickMakerWords(asked()).look;
  const { set, order, font } = (input ?? {}) as Partial<Look>;
  if (
    typeof set !== "number" ||
    (set !== 0 && !offeredSets().some(item => item.set === set)) ||
    typeof font !== "string" ||
    !Object.hasOwn(fonts, font) ||
    !Array.isArray(order) ||
    order.length !== 4 ||
    new Set(order).size !== 4 ||
    !order.every((i, job) => original.order.includes(i) && (set || i === job))
  )
    throw new GameError(w.invalid);
  const look = { set, order, font };
  if (!preview(look, offeredSets())) throw new GameError(w.contrast);
  return look;
}

export function gameLook(input: unknown) {
  if (input == null) return null;
  try {
    return preview(readLook(input), offeredSets());
  } catch (error) {
    if (error instanceof GameError) return null;
    throw error;
  }
}

/** The colours and the letters of a look, for someone who compares two. One that can't be read any more is Ruken's own. */
export function lookIn(input: unknown) {
  const look = gameLook(input) ? readLook(input) : original,
    { bg, card, text, accent } = preview(look, offeredSets())!;
  return { colours: [bg, card, text, accent], font: look.font };
}
