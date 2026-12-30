import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { look as words } from "../words/look.js";
import { segment, upload } from "./media.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const action = args.length === 1 ? "show" : (args.shift() ?? "");
  const path = "/api/v1/games/" + segment(args.shift(), words.usage) + "/look";
  if (action === "show") {
    const result = await askOrTell(ctx, "GET", path);
    ctx.out(words.current(result));
    ctx.out(words.sets);
    for (const { set, colours } of result.sets) ctx.out(set + " · " + colours.join(" "));
  } else if (action === "set" && [2, 3].includes(args.length)) {
    const [set, font, order = "0,1,2,3"] = args;
    await askOrTell(ctx, "PATCH", path, { json: { set: Number(set), font, order: order.split(",").map(Number) } });
    ctx.out(words.saved);
  } else if (action === "banner" && args.length === 1) {
    if (args[0] === "remove") {
      await askOrTell(ctx, "DELETE", path + "/banner");
      ctx.out(words.saved);
    } else {
      const answer = await upload(ctx, "PUT", path + "/banner", args[0]);
      ctx.out(answer?.waitsForReview === false ? words.waits : words.held);
    }
  } else throw new Told(words.usage);
}

export const look = [
  {
    name: "look",
    usage: words.usage,
    summary: "Choose the colours, font and banner for a live game.",
    common: false,
    run,
  },
];
