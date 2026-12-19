import { PREFIX } from "./prefix.js";

export const page = {
  usage: `${PREFIX} page [set <address|name|about|colours> <value> | colours | photo <file|remove> | take-down | put-back]`,
  links: `${PREFIX} links [add|set|hide|show|up|down|remove] [id] ["title" <url> [link|social|game_elsewhere]]`,
  confirm: "Type your page address to take it down:",
  cancelled: "Your page is still up.",
  /** @param {{name:string, handle:string, listed:boolean, oneLine:string, themeId:number, photo:string|null, views:number}} page */
  view: page => `${page.name} (@${page.handle}) · ${page.listed ? "listed" : "off Ruken"}\n${page.oneLine}\nColours: ${page.themeId} · Photo: ${page.photo ? "added" : "none"} · Views: ${page.views}`,
  /** @param {{id:string, title:string, url:string, kind:string, hidden:boolean}} link */
  link: link => `${link.id} · ${link.title} · ${link.url} · ${link.kind}${link.hidden ? " · hidden" : ""}`,
  empty: "No links yet.",
};
