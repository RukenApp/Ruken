// Which studio someone uses Ruken as on this phone or computer, and where that counts. A studio is used by its Owners and the people who can
// edit. Its account does there what a person's would: it follows, likes, saves, and has an inbox and a page of its own.
import type { Team, Viewer } from "../accounts/accounts.ts";
import type { Hidden } from "../../lib/hidden.ts";

/** Whether someone with this role may use Ruken as the studio. */
export const mayUse = ({ role }: Pick<Team, "role">) => role !== "numbers";

/** The studio this sign-in uses, if they may still use it. It is asked with every request, so someone let go or made less is themselves at once. */
export const usingOf = ({ teams = [], usingId }: Pick<Viewer, "teams" | "usingId">): Team | null =>
  (usingId && teams.find(team => team.id === usingId && mayUse(team))) || null;

const LOOKS = ["GET", "HEAD"];
/** Every address where someone is the studio they use, and how. At any other they are themselves, and so at a new one until it is named here. */
const USED: Readonly<Record<string, readonly string[]>> = {
  "/feed": LOOKS,
  "/search": LOOKS,
  "/g/[slug]": LOOKS,
  "/[handle=at]": LOOKS,
  "/inbox": LOOKS,
  "/me": LOOKS,
  "/me/[collection]": LOOKS,
  "/api/feed": LOOKS,
  "/api/inbox": LOOKS,
  "/api/inbox/seen": ["POST"],
  "/api/makers/[handle]/follow": ["PUT"],
  "/api/games/[slug]/follow": ["PUT"],
  "/api/games/[slug]/marks/[kind]": ["PUT"],
};
export const actsAsUsed = (route: string | null, method: string) =>
  route !== null && Object.hasOwn(USED, route) && USED[route]!.includes(method);

/** What a page sends with each press, and with a read of an inbox: the id of the studio it was opened as, or `me`. */
export const AS_HEADER = "x-ruken-as";
/**
 * Whether the page that asks shows another account than the one in use. Two tabs can: someone switched in one and pressed in the other. Then
 * nothing is done, so no press ever lands on an account its page didn't show. A page that doesn't say is the person's.
 */
export const wrongAccount = (
  route: string | null,
  method: string,
  said: string | null,
  using: Pick<Team, "id"> | null,
) =>
  actsAsUsed(route, method) &&
  (!LOOKS.includes(method) || route === "/api/inbox") &&
  (said ?? "me") !== (using?.id ?? "me");

/** What a studio doesn't do on Ruken: it writes no reviews, talks or messages, has no friends, and buys and tests nothing. */
export const NOT_AS_STUDIO: readonly Hidden[] = [
  "help",
  "talks",
  "reviews",
  "friends",
  "reposts",
  "taste",
  "early",
  "store",
];

/** The studio in use as a page is told: whose photo and name stand in the menu, and which account its presses are for. */
export interface Using {
  id: string;
  name: string;
  photo: string | null;
}
export const shownAs = (using: Team | null): Using | null =>
  using && { id: using.id, name: using.name, photo: using.photo ?? null };
/**
 * What a page that is about the account in use adds to its data, for its presses and for what it leaves out. The root layout says it too, but
 * isn't read again with every page, and someone can switch in another tab in between.
 */
export const pageAs = ({ using, root }: Pick<App.Locals, "using" | "root">) => ({
  using: shownAs(using),
  hides: [...(root.hides ?? [])],
});
