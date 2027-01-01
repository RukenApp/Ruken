import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { playtest as words } from "../words/playtest.js";
import { segment } from "./media.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const action = args.length === 1 ? "list" : (args.shift() ?? "");
  const path = "/api/v1/games/" + segment(args.shift(), words.usage) + "/playtesters";
  let room;
  if (action === "list") room = await askOrTell(ctx, "GET", path);
  else if (["on", "off"].includes(action) && !args.length)
    room = await askOrTell(ctx, "PATCH", path, { json: { asking: action === "on" } });
  else if (action === "invite" && (!args.length || (args.length === 1 && args[0] === "--new"))) {
    const { link } = await askOrTell(ctx, "POST", path + "/link", { json: { new: args.length === 1 } });
    return ctx.out(link);
  } else if (["yes", "no", "remove"].includes(action) && args.length === 1) {
    const player = path + "/" + segment((args[0] ?? "").replace(/^@/, ""), words.usage);
    room =
      action === "remove"
        ? await askOrTell(ctx, "DELETE", player)
        : await askOrTell(ctx, "POST", player, { json: { action } });
  } else throw new Told(words.usage);
  ctx.out(words.asking(room.asking));
  for (const group of /** @type {const} */ (["waiting", "playing"])) {
    ctx.out(words[group]);
    for (const person of room[group]) ctx.out(`@${person.handle} · ${person.name ?? ""}`);
    if (room.more?.[group]) ctx.out(words.more);
  }
}

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function tryIt(args, ctx) {
  if (args.length !== 1) throw new Told(words.tryUsage);
  const { link, until } = await askOrTell(ctx, "POST", "/api/v1/games/" + segment(args[0], words.tryUsage) + "/try");
  ctx.out(link);
  ctx.out(words.until(until));
}

export const playtest = [
  { name: "try", usage: words.tryUsage, common: false, summary: "Get a link to try your game on a phone.", run: tryIt },
  { name: "playtesters", usage: words.usage, common: false, summary: "Invite people or answer requests to play.", run },
];
