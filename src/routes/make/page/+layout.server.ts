import type { EditorPage } from "../../../features/profiles/profiles.ts";
import { owner } from "./editor.server.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { own, maker, sections, handle, name, oneLine, views, themeId, listed, takenDown, hid, links } = await owner(event).edit.read();
  const profile: EditorPage = {
    ...own, maker, sections, handle, name, oneLine, views, themeId, listed, takenDown, hid,
    links: links.map(({ id, title, url, kind, hidden, check }) => ({ id, title, url, kind, hidden, check })),
  };
  return { profile, menu: false, as: event.locals.studio?.id ?? "me" };
};
