import { askOrTell } from "../lib/ask.js";
import { answers } from "../lib/flags.js";
import { Told } from "../lib/told.js";
import { kit as words } from "../words/kit.js";
import { segment } from "./media.js";
import { plain } from "./social.js";

/** @type {Record<string, (value: string) => object>} */
const code = { "--code": code => ({ code }) };
/** Only a stat has a better way. Anything but `lower` and `higher` goes as it is, and Ruken refuses it. */
const flags = {
  event: code,
  stat: {
    ...code,
    "--better": (/** @type {string} */ way) => ({
      lowerIsBetter: way === "lower" ? true : way === "higher" ? false : way,
    }),
  },
};

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action = "", game, kind, target = "", ...rest] = args,
    { usage } = words;
  const path = `/api/v1/games/${segment(args.length === 1 ? action : game, usage)}/signals`;
  if (args.length === 1) {
    const { signals } = await askOrTell(ctx, "GET", path);
    if (!signals.length) ctx.out(words.empty);
    for (const signal of signals) ctx.out(plain(words.row(signal)));
    return;
  }
  if ((kind !== "stat" && kind !== "event") || !target.trim()) throw new Told(usage);
  let saved;
  if (action === "add")
    saved = await askOrTell(ctx, "POST", path, { json: { ...answers(rest, flags[kind], usage), kind, name: target } });
  else if (action === "stop" && !rest.length) {
    // One that is stopped already stays as it is, so nothing is asked about it.
    const { signals } = await askOrTell(ctx, "GET", path);
    saved = signals.find(
      (/** @type {{ kind: string, code: string }} */ one) => one.kind === kind && one.code === target,
    );
    if (!saved) throw new Told(words.missing);
    if (!saved.stopped) {
      if ((await ctx.prompt(words.sure(target))).trim() !== target) throw new Told(words.kept);
      saved = await askOrTell(ctx, "DELETE", `${path}/${kind}/${segment(target, usage)}`);
    }
  } else throw new Told(usage);
  ctx.out(plain(words.row(saved)));
}

export const kit = [{ name: "kit", usage: words.usage, summary: words.summary, common: false, run }];
