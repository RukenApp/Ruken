import { PREFIX } from "./prefix.js";

export const page = {
  usage: `${PREFIX} page [set <address|name|about|colours> <value> | set --sections <links,activity,reposts,reviews,games|none> | banner <file|off> | colours | photo <file|remove> | take-down | put-back]`,
  links: `${PREFIX} links [add|set|hide|show|up|down|remove] [id] ["title" <url> [link|social|game_elsewhere]]`,
  confirm: "Type your page address to take it down:",
  cancelled: "Your page is still up.",
  /** @param {{name:string, handle:string, listed:boolean, oneLine:string, themeId:number, banner:string|null, sections:string[], photo:string|null, views:number, photoCheck?:string, bannerCheck?:string}} page */
  view: page =>
    `${page.name} (@${page.handle}) · ${page.listed ? "listed" : "off Ruken"}\n${page.oneLine}\nColours: ${page.themeId} · Photo: ${page.photoCheck === "held" ? "being checked" : page.photo ? "added" : "none"} · Views: ${page.views}\nBanner: ${page.bannerCheck === "held" ? "being checked" : page.banner ? "added" : "none"} · Sections: ${page.sections.join(", ") || "none"}`,
  /** @param {{id:string, title:string, url:string, kind:string, hidden:boolean, check?:string}} link */
  link: link =>
    `${link.id} · ${link.title} · ${link.url} · ${link.kind}${link.hidden ? " · hidden" : ""}${link.check === "held" ? " · being checked" : ""}`,
  empty: "No links yet.",
};
