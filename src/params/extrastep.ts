/** The questions about an extra that have a screen each. Studio's own list has the same ones. */
export const ids = ["kind", "name", "says", "price"] as const;

export function match(value: string): value is (typeof ids)[number] {
  return ids.some(id => id === value);
}
