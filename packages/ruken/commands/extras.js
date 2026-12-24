import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { extras as words } from "../words/extras.js";
import { making } from "../words/making.js";
import { segment, upload } from "./media.js";
import { plain } from "./social.js";

/**
 * What each flag says about an extra. A last day makes it a season pass, and `none` makes it something to keep.
 * @type {Record<string, (value: string) => object>}
 */
const flags = {
  "--name": name => ({ name }),
  "--code": code => ({ code }),
  "--says": says => ({ says }),
  // Ruken knows the prices and answers with them, so an old version of this never refuses a new one.
  "--price": price => ({ priceCents: /^\$?\d+\.\d\d$/.test(price) ? Number(price.replace(/[$.]/g, "")) : null }),
  "--until": day => day === "none" ? { kind: "keep" } : { kind: "pass", lastDay: day },
};

/** @param {string[]} args */
function answers(args) {
  const json = {}, seen = new Set();
  for (let n = 0; n < args.length; n += 2) {
    const [flag = "", value] = args.slice(n, n + 2);
    const read = Object.hasOwn(flags, flag) && !seen.has(flag) ? flags[flag] : undefined;
    if (!read || value === undefined) throw new Told(words.usage);
    seen.add(flag);
    Object.assign(json, read(value));
  }
  return json;
}

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action = "", game, target, ...rest] = args, { usage } = words;
  const path = `/api/v1/games/${segment(args.length === 1 ? action : game, usage)}/extras`;
  if (args.length === 1) {
    const { closed, extras } = await askOrTell(ctx, "GET", path);
    if (closed) ctx.out(plain(closed));
    if (!extras.length) ctx.out(words.empty);
    for (const extra of extras) ctx.out(plain(words.row(extra)));
    return;
  }
  if (!target?.trim()) throw new Told(usage);
  const one = path + "/" + segment(target, usage), [first = ""] = rest;
  let saved;
  if (action === "add") saved = await askOrTell(ctx, "POST", path, { json: { ...answers(rest), name: target } });
  else if (action === "change" && rest.length) saved = await askOrTell(ctx, "PATCH", one, { json: answers(rest) });
  else if (action === "picture" && rest.length === 1) saved = first === "remove"
    ? await askOrTell(ctx, "PATCH", one, { json: { picture: null } }) : await upload(ctx, "PUT", one + "/picture", first);
  else if (["send", "take-off", "put-back"].includes(action) && !rest.length)
    saved = await askOrTell(ctx, "POST", one + "/state", { json: { action } });
  else if (action === "remove" && !rest.length) {
    await askOrTell(ctx, "DELETE", one);
    ctx.out(words.removed);
    return;
  } else throw new Told(usage);
  ctx.out(plain(words.row(saved)));
  if (action === "send") ctx.out(making.asked);
  if (action === "change" && saved.code !== target) ctx.out(plain(making.newCode(target, saved.code)));
}

export const extras = [{ name: "extras", usage: words.usage, summary: words.summary, common: false, run }];
