export const minimumSeconds = 900;

export function postText(value: unknown, max: number) {
  if (typeof value !== "string" || value.includes("\0") || !value.isWellFormed()) return null;
  const text = value.trim();
  return text && [...text].length <= max ? text : null;
}

export function readReview(fields: Record<string, unknown>) {
  if (Object.keys(fields).some(key => !["stars", "words", "tellAFriend", "showsPlayed"].includes(key))) return null;
  const { stars, tellAFriend = null, showsPlayed = true } = fields;
  if (
    typeof stars !== "number" ||
    !Number.isInteger(stars) ||
    stars < 1 ||
    stars > 5 ||
    (tellAFriend !== null && typeof tellAFriend !== "boolean") ||
    typeof showsPlayed !== "boolean"
  )
    return null;
  const words = postText(fields.words, 500);
  if (fields.words != null && !words) return null;
  return { stars, tellAFriend, words, showsPlayed };
}

export function readPage(params: URLSearchParams) {
  const sort = params.get("sort") ?? "helpful",
    cursor = params.get("cursor");
  if (sort !== "helpful" && sort !== "newest" && sort !== "lowest" && sort !== "playtest") return null;
  if (cursor !== null && !/^[a-z][a-z0-9]{23}$/.test(cursor)) return null;
  return { sort, cursor } as const;
}
