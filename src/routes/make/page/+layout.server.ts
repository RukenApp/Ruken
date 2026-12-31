import type { EditorPage } from "../../../features/profiles/profiles.ts";
import { keepAs, owner } from "./editor.server.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { own, maker, makes, sections, handle, name, oneLine, views, themeId, listed, takenDown, hid, links } =
    await owner(event).edit.read();
  const profile: EditorPage = {
    ...own,
    maker,
    makes,
    studio: !!event.locals.studio,
    sections,
    handle,
    name,
    oneLine,
    views,
    themeId,
    listed,
    takenDown,
    hid,
    links: links.map(({ id, title, url, kind, hidden, check }) => ({ id, title, url, kind, hidden, check })),
  };
  const as = event.locals.studio?.id ?? "me";
  // Read again when they come here for another studio.
  void event.url.searchParams.get("as");
  return { profile, menu: false, topRow: true, as, keep: keepAs(event) };
};
