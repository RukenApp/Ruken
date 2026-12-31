import { byTopic, isOpen, type Article } from "./articles.ts";
import type { HelpWordsShape } from "../../../lib/words/help/shape.ts";

const all = [...new Set<Article>(Object.values(byTopic).flat())];

export function search(query: string, words: HelpWordsShape, pays = false, off?: Parameters<typeof isOpen>[2]) {
  const clean = (text: string) => text.trim().toLocaleLowerCase(words.locale).replaceAll("’", "'");
  const term = clean(query);
  return term
    ? all.filter(id => {
        if (!isOpen(id, pays, off)) return false;
        const { title, lines } = words.answers[id];
        return clean(title).includes(term) || clean(lines[0]).includes(term);
      })
    : [];
}
