/** What the id of a post looks like. Nothing else that `from` can say is passed on, or reaches the database. */
export const POST_ID = /^[a-z][a-z0-9]{23}$/;
/** What the address of a version looks like, for the same reason. */
const VERSION = /^(?=.{1,40}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The version of a game that an address names, or null for the one for everyone. */
export const versionIn = (query: URLSearchParams) => {
  const code = query.get("version");
  return code && VERSION.test(code) ? code : null;
};

/** What `by` can say of where somebody was before they pressed Play. The page they come from says it unless something stood in between. */
const BY = /^(?:feed|feed_page|maker_page|friend|search)$/;

/**
 * The address that opens a game to play, with the version they picked, the post they came from, `by` for where they were when sign-in or an age check stood in
 * between, and `checked` where an age check comes back to. It is always made anew from these and never from the address they are at, as an
 * age checker adds its session and its answer to that.
 */
export function playAddress(
  slug: string,
  {
    from,
    by,
    version,
    checked = false,
  }: { from?: string | null; by?: string | null; version?: string | null; checked?: boolean } = {},
): string {
  const says = [
    ...(version && VERSION.test(version) ? ["version=" + version] : []),
    ...(from && POST_ID.test(from) ? ["from=" + from] : []),
    ...(by && BY.test(by) ? ["by=" + by] : []),
    ...(checked ? ["checked=1"] : []),
  ];
  return "/play/" + slug + (says.length ? "?" + says.join("&") : "");
}
