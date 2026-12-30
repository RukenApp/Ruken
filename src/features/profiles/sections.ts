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

export function sectionOrder(saved: Section[] | null, maker: boolean) {
  return (saved ?? standing).filter(section => maker || section !== "games");
}
