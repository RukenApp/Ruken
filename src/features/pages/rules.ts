import type { RulesWords } from "../../lib/words/rules/shape.ts";
import type { ContactWordsShape } from "../../lib/words/contact/shape.ts";
import type { Part } from "./long-read.ts";

/** The day the house rules last changed. Midday UTC, so the date is the same in every time zone. */
export const RULES_CHANGED = new Date("2026-12-31T12:00:00Z");

/** The house rules: each rule, then what happens after breaking one. The chips jump to the first rule and what comes after them. */
export function rulesParts({ parts, how }: RulesWords, { title, kinds }: ContactWordsShape): Part[] {
  const links: Partial<Record<string, Part["links"]>> = {
    secret: [{ href: "/contact/private-picture", label: kinds["private-picture"].title }],
    yours: [{ href: "/contact/copying", label: kinds.copying.title }],
    seen: [
      { href: "/help/report-something", label: how },
      { href: "/contact", label: title },
    ],
  };
  const after = ["after", "again", "seen"] as const;
  const rules = ["kind", "kids", "sexual", "secret", "yours", "real", "scams", "fair", "honest"] as const;
  return [...rules, ...after].map(id => ({
    id,
    ...parts[id],
    inContents: id === "kind" || after.some(each => each === id),
    ...(links[id] && { links: links[id] }),
  }));
}
