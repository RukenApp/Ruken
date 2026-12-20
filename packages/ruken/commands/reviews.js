import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { reviews as words } from "../words/reviews.js";
import { segment } from "./media.js";
import { optional, plain, save } from "./social.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action, game, review, ...rest] = args;
  const { usage } = words;
  const path = `/api/v1/games/${segment(args.length === 1 ? action : game, usage)}/reviews`;
  if (args.length === 1) {
    const { reviews } = await askOrTell(ctx, "GET", path);
    if (!reviews.length) ctx.out(words.empty);
    for (const row of reviews) {
      ctx.out(plain(`${row.id} · ${row.name} · ${row.stars}/5 · ${row.words ?? ""}`));
      if (row.answer) ctx.out(plain(`  ${row.answer.name} · ${row.answer.words}`));
    }
    return;
  }
  const post = path + "/" + segment(review, usage);
  if (action === "answer" && rest.join(" ").trim()) {
    await save(ctx, post + "/answer", { words: rest.join(" ") });
    ctx.out(words.answered);
  } else if (action === "report" && rest[0]) {
    await save(ctx, post + "/report", { reason: rest[0], note: optional(rest.slice(1), "--note", usage) });
    ctx.out(words.reported);
  } else throw new Told(usage);
}

export const reviews = [{ name: "reviews", usage: words.usage, summary: words.summary, common: false, run }];
