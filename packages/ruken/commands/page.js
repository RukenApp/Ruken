import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { page as words } from "../words/page.js";
import { segment, upload } from "./media.js";

const path = "/api/v1/page";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function profile([action, ...args], ctx) {
  let page;
  if (!action) page = await askOrTell(ctx, "GET", path);
  else if (action === "banner" && args.length === 1) {
    page =
      args[0] === "off"
        ? await askOrTell(ctx, "DELETE", path + "/banner")
        : await upload(ctx, "PUT", path + "/banner", args[0]);
  } else if (action === "set" && args[0] === "--sections" && args.length >= 2) {
    const value = args.slice(1).join(",");
    const sections = !value || value === "none" ? [] : value.split(",").map(name => name.trim());
    page = await askOrTell(ctx, "PATCH", path, { json: { sections } });
  } else if (action === "set" && args.length >= 2) {
    const field = args.shift() ?? "";
    /** @type {Record<string, string>} */
    const names = { address: "handle", name: "name", about: "oneLine", colours: "themeId" };
    if (!Object.hasOwn(names, field)) throw new Told(words.usage);
    const value = args.join(" ");
    page = await askOrTell(ctx, "PATCH", path, {
      json: { [names[field] ?? ""]: field === "colours" ? Number(value) : value },
    });
  } else if (action === "colours") {
    const { colours } = await askOrTell(ctx, "GET", path + "/colours");
    for (const { id, look } of colours) ctx.out(id + " · " + Object.values(look ?? {}).join(" "));
    return;
  } else if (action === "photo" && args.length === 1) {
    page =
      args[0] === "remove"
        ? await askOrTell(ctx, "DELETE", path + "/photo")
        : await upload(ctx, "PUT", path + "/photo", args[0]);
  } else if (action === "take-down") {
    const confirm = (await ctx.prompt(words.confirm)).trim();
    if (!confirm) throw new Told(words.cancelled);
    page = await askOrTell(ctx, "DELETE", path, { json: { confirm } });
  } else if (action === "put-back") page = await askOrTell(ctx, "PUT", path);
  else throw new Told(words.usage);
  ctx.out(words.view(page));
  // What else the change did, in Ruken's own words.
  if (page.note) ctx.out(page.note);
}

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function links([action, ...args], ctx) {
  const list = path + "/links";
  const url = !action || action === "add" ? list : list + "/" + segment(args.shift(), words.links);
  let result;
  if (!action) result = await askOrTell(ctx, "GET", list);
  else if (["add", "set"].includes(action) && [2, 3].includes(args.length)) {
    const [title, destination, kind] = args;
    result = await askOrTell(ctx, action === "add" ? "POST" : "PATCH", url, {
      json: { title, url: destination, kind },
    });
  } else if (action === "remove" && !args.length) result = await askOrTell(ctx, "DELETE", url);
  else if (["hide", "show", "up", "down"].includes(action) && !args.length) {
    const json = ["up", "down"].includes(action) ? { move: action } : { hidden: action === "hide" };
    result = await askOrTell(ctx, "PATCH", url, { json });
  } else throw new Told(words.links);
  if (!result.links.length) ctx.out(words.empty);
  for (const link of result.links) ctx.out(words.link(link));
}

export const page = [
  { name: "page", usage: words.usage, common: true, summary: "See or edit your maker page.", run: profile },
  { name: "links", usage: words.links, common: true, summary: "See or edit the links on your page.", run: links },
];
