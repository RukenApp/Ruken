/** The questions about a version players pick. Studio's own list has the same ones. */
export const ids = ["words", "files", "ages"] as const;

export function match(value: string): value is (typeof ids)[number] {
  return ids.some(id => id === value);
}
