/** What the id of a post looks like. Nothing else that `from` can say is passed on, or reaches the database. */
export const POST_ID = /^[a-z][a-z0-9]{23}$/;

/** What `by` can say of where somebody was before they pressed Play. The page they come from says it unless something stood in between. */
const BY = /^(?:feed|feed_page|maker_page|friend|search)$/;

/**
 * The address that opens a game to play, with the post somebody came from, `by` for where they were when sign-in or an age check stood in
 * between, and `checked` where an age check comes back to. It is always made anew from these and never from the address they are at, as an
 * age checker adds its session and its answer to that.
 */
export function playAddress(slug: string, { from, by, checked = false }: { from?: string | null; by?: string | null; checked?: boolean } = {}): string {
  const says = [...from && POST_ID.test(from) ? ["from=" + from] : [], ...by && BY.test(by) ? ["by=" + by] : [], ...checked ? ["checked=1"] : []];
  return "/play/" + slug + (says.length ? "?" + says.join("&") : "");
}
