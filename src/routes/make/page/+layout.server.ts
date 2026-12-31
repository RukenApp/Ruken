import { pageLook, type EditorPage } from "../../../features/profiles/profiles.ts";
import { pickProfileWords } from "../../../lib/words/profiles/index.ts";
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
    look: pageLook(themeId),
    listed,
    takenDown,
    hid,
    links: links.map(({ id, title, url, kind, hidden, check }) => ({ id, title, url, kind, hidden, check })),
  };
  const as = event.locals.studio?.id ?? "me";
  // Read again when they come here for another studio.
  void event.url.searchParams.get("as");
  const { languages } = await event.parent();
  const { title, studio } = pickProfileWords(languages).pageEditor,
    tabName = profile.studio ? studio.title : title;
  return { profile, tabName, menu: false, topRow: true, as, keep: keepAs(event) };
};
