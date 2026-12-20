import { articles } from "./articles.ts";
import type { HelpWordsShape } from "../../../lib/words/help/shape.ts";

export function search(query: string, words: HelpWordsShape) {
  const clean = (text: string) => text.trim().toLocaleLowerCase(words.locale).replaceAll("’", "'");
  const term = clean(query);
  return term ? articles.filter(id => {
    const { title, lines } = words.answers[id];
    return clean(title).includes(term) || clean(lines[0]).includes(term);
  }) : [];
}
