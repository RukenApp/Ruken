import { askOrTell } from "../lib/ask.js";
import { answers } from "../lib/flags.js";
import { Told } from "../lib/told.js";
import { achievements as words } from "../words/achievements.js";
import { making } from "../words/making.js";
import { segment } from "./media.js";
import { plain } from "./social.js";

/**
 * What each flag says about an achievement. Ruken checks every answer, so an old version of this never refuses a new one.
 * @type {Record<string, (value: string) => object>}
 */
const flags = {
  "--name": name => ({ name }),
  "--code": code => ({ code }),
  "--how": how => ({ how }),
  "--secret": secret => ({ secret: secret === "yes" ? true : secret === "no" ? false : secret }),
};

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action = "", game, target, ...rest] = args,
    { usage } = words;
  const path = `/api/v1/games/${segment(args.length === 1 ? action : game, usage)}/achievements`;
  if (args.length === 1) {
    const { achievements } = await askOrTell(ctx, "GET", path);
    if (!achievements.length) ctx.out(words.empty);
    for (const award of achievements) ctx.out(plain(words.row(award)));
    return;
  }
  if (!target?.trim()) throw new Told(usage);
  const one = path + "/" + segment(target, usage);
  let saved;
  if (action === "add")
    saved = await askOrTell(ctx, "POST", path, { json: { ...answers(rest, flags, usage), name: target } });
  else if (action === "change" && rest.length)
    saved = await askOrTell(ctx, "PATCH", one, { json: answers(rest, flags, usage) });
  else if (action === "send" && !rest.length) {
    // In a studio someone else may have written it, so what goes is what is shown here, and nothing that came after it.
    const { achievements } = await askOrTell(ctx, "GET", path),
      award = achievements.find((/** @type {{ code: string }} */ { code }) => code === target);
    if (!award) throw new Told(words.missing);
    const { name, how, secret } = award.change ?? award;
    ctx.out(plain(words.row(award)));
    const sent = await askOrTell(ctx, "POST", one + "/state", {
      json: { action, shown: { code: target, name, how, secret } },
    });
    ctx.out(plain(words.now(sent)));
    ctx.out(making.asked);
    return;
  } else if (action === "retire" && !rest.length) {
    // Only one that is live is worth asking about. One that is retired already stays as it is.
    const { achievements } = await askOrTell(ctx, "GET", path);
    saved = achievements.find((/** @type {{ code: string }} */ { code }) => code === target);
    if (!saved) throw new Told(words.missing);
    if (saved.state !== "retired") {
      if (saved.state !== "live") throw new Told(words.notOut);
      if ((await ctx.prompt(words.sure(target, !!saved.change))).trim() !== target) throw new Told(words.kept);
      saved = await askOrTell(ctx, "POST", one + "/state", { json: { action } });
    }
  } else if (action === "remove" && !rest.length) {
    await askOrTell(ctx, "DELETE", one);
    ctx.out(words.removed);
    return;
  } else throw new Told(usage);
  ctx.out(plain(words.row(saved)));
  if (action === "change" && saved.code !== target) ctx.out(plain(making.newCode(target, saved.code)));
}

export const achievements = [{ name: "achievements", usage: words.usage, summary: words.summary, common: false, run }];
