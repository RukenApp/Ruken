/** What the id of a post looks like. Nothing else that `from` can say is passed on, or reaches the database. */
export const POST_ID = /^[a-z][a-z0-9]{23}$/;
/** What the address of a version looks like, for the same reason. */
const VERSION = /^(?=.{1,40}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** The version of a game that an address names, or null for the one for everyone. */
export const versionIn = (query: URLSearchParams) => {
  const code = query.get("version");
  return code && VERSION.test(code) ? code : null;
};

/**
 * The address that opens a game to play, with the version they picked, the post they came from, and `checked` where an age check comes back to. It is always made
 * anew from these and never from the address they are at, as an age checker adds its session and its answer to that.
 */
export function playAddress(slug: string, { from, version, checked = false }: { from?: string | null; version?: string | null; checked?: boolean } = {}): string {
  const says = [...version && VERSION.test(version) ? ["version=" + version] : [], ...from && POST_ID.test(from) ? ["from=" + from] : [], ...checked ? ["checked=1"] : []];
  return "/play/" + slug + (says.length ? "?" + says.join("&") : "");
}
