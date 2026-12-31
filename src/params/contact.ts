/** What someone writes to Ruken about. src/features/letters/kinds.ts has the same ones. */
export const ids = [
  "private-picture",
  "copying",
  "put-back",
  "privacy",
  "police",
  "access",
  "security",
  "other",
] as const;

export function match(value: string): value is (typeof ids)[number] {
  return ids.some(id => id === value);
}
