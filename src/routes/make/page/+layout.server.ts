import { isPhotoKey, type EditorPage } from "../../../features/profiles/profiles.ts";
import { owner } from "./editor.server.ts";
import type { LayoutServerLoad } from "./$types";

export const load: LayoutServerLoad = async event => {
  event.setHeaders({ "cache-control": "no-store" });
  const { banner, maker, sections, handle, name, oneLine, photoKey, views, themeId, listed, links } = await owner(event).edit.read();
  const profile: EditorPage = {
    banner, maker, sections, handle, name, oneLine, views, themeId, listed,
    photo: photoKey && isPhotoKey(photoKey) ? "/media/" + photoKey : null,
    links: links.map(({ id, title, url, kind, hidden }) => ({ id, title, url, kind, hidden })),
  };
  return { profile, menu: false };
};
