export const ids = ["signing-in", "playing", "safety", "buying", "making"] as const;

export function match(value: string): value is (typeof ids)[number] {
  return ids.some(id => id === value);
}
