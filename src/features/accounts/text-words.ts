import { speak, spoken } from "../../lib/words/every.ts";
import { pickMessageWords } from "../../lib/words/messages/index.ts";

/**
 * What Ruken texts and emails, in the language of whoever gets it: the one they picked, else the one of the page that asked for it.
 * A request has read only its own language, so this reads theirs.
 */
export async function messagesIn(picked: string | null | undefined, otherwise = "en") {
  const language = [picked, otherwise].find(one => one && spoken.includes(one)) ?? "en";
  await speak(language);
  return pickMessageWords(language);
}

// GSM-7's basic set takes one place each, and these take two (the escape place and the character).
const GSM_SINGLE = new Set(
  "@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !\"#¤%&'()*+,-./0123456789:;<=>?¡ABCDEFGHIJKLMNOPQRSTUVWXYZÄÖÑܧ¿abcdefghijklmnopqrstuvwxyzäöñüà",
);
const GSM_DOUBLE = new Set("€[]{}|^~\\");

/** How many places a text takes in the GSM-7 encoding, or null when anything in it is outside GSM-7. */
function gsmPlaces(text: string): number | null {
  let places = 0;
  for (const character of text) {
    if (GSM_SINGLE.has(character)) places += 1;
    else if (GSM_DOUBLE.has(character)) places += 2;
    else return null;
  }
  return places;
}

/**
 * One text is 160 GSM-7 places, or 70 characters when anything in it is outside GSM-7, which sends the whole text in
 * a wider encoding. A longer text is sent as two or three paid parts, so this is the limit that matters, not a count
 * of letters. Words that need the wider encoding themselves, as in Russian or Japanese, get two parts of 67.
 */
export function fitsText(text: string, wide = false): boolean {
  const places = gsmPlaces(text);
  return places === null ? text.length <= (wide ? 134 : 70) : places <= 160;
}

/**
 * Builds a text that holds a name someone typed (a game, an extra). When the whole does not fit, the name is cut and ends in "...";
 * the rest of `say`, with its link, is never cut. `own` is the text with no names in it at all: whether Ruken's own words need the
 * wider encoding. A name that does gives a text no second part.
 */
export function fitText(say: (name: string) => string, name: string, own = say("")): string {
  const wide = gsmPlaces(own) === null,
    whole = say(name);
  if (fitsText(whole, wide)) return whole;
  // Cut by whole characters (an emoji is one), one at a time, because cutting can also remove the character that
  // forced the wider encoding, which raises the limit.
  const characters = Array.from(name);
  for (let kept = characters.length - 1; kept >= 0; kept -= 1) {
    const candidate = say(`${characters.slice(0, kept).join("")}...`);
    if (fitsText(candidate, wide)) return candidate;
  }
  return say("...");
}
