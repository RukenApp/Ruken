/** The questions about an achievement. Studio's own list has the same ones. */
export const ids = ["name", "how", "secret"] as const;

export function match(value: string): value is (typeof ids)[number] {
  return ids.some(id => id === value);
}
