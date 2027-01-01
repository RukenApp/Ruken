import type { RequestEvent } from "@sveltejs/kit";
import { storePaymentsOf } from "../features/store/store.ts";
import { studiosOf } from "../features/studios/studios.ts";
import { home, list, ownedRow } from "../features/you/you.ts";
import { isOff } from "../lib/hidden.ts";
import { fileReader } from "./feed/viewer.server.ts";
import { readScreen } from "./me/private.server.ts";

type Viewer = NonNullable<App.Locals["viewer"]>;

/** The studios they are on the team of, but not one Ruken paused: its page is down, and nobody works there. */
async function ownStudios({ userId, teams }: Viewer) {
  if (!teams?.length) return undefined;
  return (await studiosOf(userId)).flatMap(({ id, name, handle, photo, listed, role, paused }) =>
    id && handle && !paused ? [{ id, name, handle, photo, listed, owner: role === "owner" }] : [],
  );
}

/** What only this person sees: the Library tab. When it can't be read, their page still shows. */
export async function ownHome({ locals: { root } }: Pick<RequestEvent, "locals">, viewer: Viewer) {
  const buying = storePaymentsOf(root).name !== "off";
  const [screen, bought, studios] = await Promise.all([
    readScreen(home(viewer, root.opensAt, !isOff(root, "early"))),
    isOff(root, "store") ? null : readScreen(ownedRow(viewer, buying).then(row => ({ row }))),
    readScreen(ownStudios(viewer)),
  ]);
  // When only the store can't be read, the rest shows. The row has no number then, and while nobody can buy there is none, because
  // this person may own nothing.
  const owned = bought ? bought.row : buying ? { count: null } : null;
  return {
    ...(screen ?? { load: "failed" as const, recent: [], count: 0, maker: false }),
    owned,
    studios,
  };
}

/** How the rooms of your own page are asked for: as the studio in use, or as yourself whichever studio you work in. */
export const keepOwn = ({ person, using }: Pick<App.Locals, "person" | "using">) =>
  using ? "?as=" + using.id : person?.teams?.length ? "?as=me" : "";

/** Everything only this person sees on their page: the Library, Saved and Liked tabs. A studio has no Library: nobody plays as one. */
export async function ownLists(event: Pick<RequestEvent, "locals" | "cookies">, viewer: Viewer) {
  const marked = async (tab: "saved" | "liked") => {
    const games = await readScreen(list(viewer, tab, fileReader(event.locals, event.cookies)));
    return games ? { games } : { games: [], load: "failed" as const };
  };
  const [home, saved, liked] = await Promise.all([
    event.locals.using ? null : ownHome(event, viewer),
    marked("saved"),
    marked("liked"),
  ]);
  return { home, saved, liked };
}
