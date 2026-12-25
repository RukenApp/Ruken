/** What the id of a post looks like. Nothing else that `from` can say is passed on, or reaches the database. */
export const POST_ID = /^[a-z][a-z0-9]{23}$/;

/**
 * The address that opens a game to play, with the post somebody came from, and `checked` where an age check comes back to. It is always made
 * anew from these and never from the address they are at, as an age checker adds its session and its answer to that.
 */
export function playAddress(slug: string, { from, checked = false }: { from?: string | null; checked?: boolean } = {}): string {
  const says = [...from && POST_ID.test(from) ? ["from=" + from] : [], ...checked ? ["checked=1"] : []];
  return "/play/" + slug + (says.length ? "?" + says.join("&") : "");
}
