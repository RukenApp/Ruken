import { askOrTell } from "../lib/ask.js";
import { answers } from "../lib/flags.js";
import { Told } from "../lib/told.js";
import { making } from "../words/making.js";
import { picks as words } from "../words/picks.js";
import { isHere, zip } from "./games.js";
import { segment } from "./media.js";
import { plain } from "./social.js";

/** @type {Record<string, (value: string) => object>} */
const said = { "--name": name => ({ name }), "--says": says => ({ says }) };
/** @type {Record<string, (value: string) => object>} */
const added = {
  "--says": says => ({ says }),
  "--grown-ups": who => ({ grownUps: who === "yes" ? true : who === "no" ? false : who }),
};
/** @type {Record<string, (value: string) => object>} */
const from = { "--branch": branch => ({ branch }), "--folder": folder => ({ folder }) };
/** @type {Record<string, (value: string) => object>} */
const noted = { "--note": note => ({ note }) };

/** @param {string} text */
function contentOf(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Told(words.badContent);
  }
}

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action = "", name, target, ...rest] = args,
    { usage } = words;
  const game = segment(args.length === 1 ? action : name, usage),
    path = `/api/v1/games/${game}/picks`;
  if (args.length === 1) {
    const { picks } = await askOrTell(ctx, "GET", path);
    if (!picks.length) ctx.out(words.empty);
    for (const pick of picks) ctx.out(plain(words.row(pick)));
    return;
  }
  if (!target?.trim()) throw new Told(usage);
  const one = path + "/" + segment(target, usage),
    [what, ...flags] = rest;
  let pick;
  if (action === "add")
    pick = await askOrTell(ctx, "POST", path, { json: { ...answers(rest, added, usage), name: target } });
  else if (action === "change" && rest.length)
    pick = await askOrTell(ctx, "PATCH", one, { json: answers(rest, said, usage) });
  else if (action === "content" && what)
    pick = await askOrTell(ctx, "PATCH", one, { json: { content: contentOf(what), ...answers(flags, noted, usage) } });
  else if (action === "files" && what) {
    // A project on GitHub may have a name that ends in .zip too.
    const isZip = /\.zip$/i.test(what) && (!/^[\w.-]+\/[\w.-]+$/.test(what) || (await isHere(ctx, what)));
    if (isZip && flags.length) throw new Told(usage);
    pick = isZip
      ? await zip(ctx, game, what, target)
      : await askOrTell(ctx, "PATCH", one, { json: { files: { repo: what, ...answers(flags, from, usage) } } });
  } else if (action === "send" && !rest.length) pick = await askOrTell(ctx, "POST", one + "/send");
  else if (action === "throw-away" && !rest.length) {
    if ((await ctx.prompt(words.sure(target))).trim() !== target) throw new Told(words.kept);
    await askOrTell(ctx, "DELETE", one);
    ctx.out(words.removed);
    return;
  } else throw new Told(usage);
  ctx.out(plain(words.row(pick)));
  if (action === "send") ctx.out(making.asked);
}

export const picks = [{ name: "picks", usage: words.usage, summary: words.summary, common: false, run }];
