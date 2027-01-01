import type { Hidden } from "../../lib/hidden.ts";

export const standing = ["links", "activity", "reposts", "reviews", "games"] as const;
export type Section = (typeof standing)[number];

export function validSections(value: unknown): value is Section[] {
  return (
    Array.isArray(value) &&
    value.length <= standing.length &&
    new Set(value).size === value.length &&
    value.every(item => standing.includes(item))
  );
}

type Off = { has(what: Hidden): boolean };
const PART_OF = { activity: "friends", reposts: "reposts", reviews: "reviews" } as const;
/** The sections that a page can have while some features are off. */
export const sectionsHere = (sections: readonly Section[], hides: Off) =>
  sections.filter(section => !(section in PART_OF && hides.has(PART_OF[section as keyof typeof PART_OF])));

export function sectionOrder(saved: Section[] | null, maker: boolean, hides: Off = new Set()) {
  return sectionsHere(saved ?? standing, hides).filter(section => maker || section !== "games");
}
