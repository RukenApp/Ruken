import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { talks as words } from "../words/talks.js";
import { segment } from "./media.js";
import { optional, plain, save } from "./social.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action, game, target, ...rest] = args;
  const { usage } = words;
  const path = `/api/v1/games/${segment(args.length === 1 ? action : game, usage)}/talks`;
  if (args.length === 1) {
    const { talks } = await askOrTell(ctx, "GET", path);
    if (!talks.length) ctx.out(words.empty);
    for (const row of talks) ctx.out(plain(`${row.id} · ${row.writer.name} · ${row.title}\n${row.body ?? ""}`));
    return;
  }
  if (action === "start" && target?.trim()) {
    const { id } = await save(ctx, path, { title: target, body: optional(rest, "--body", usage) }, "POST");
    return ctx.out(plain(`${words.started} ${id}`));
  }
  const post = path + "/" + segment(target, usage);
  if (action === "report" && rest[0]) {
    await save(ctx, post + "/report", { reason: rest[0], note: optional(rest.slice(1), "--note", usage) });
    return ctx.out(words.reported);
  }
  if (
    (action !== "pin" && action !== "close") ||
    rest.length > 1 ||
    (rest.length && rest[0] !== "on" && rest[0] !== "off")
  )
    throw new Told(usage);
  const on = rest[0] !== "off";
  const pin = action === "pin";
  await save(ctx, post + (pin ? "/pin" : "/closed"), { on });
  ctx.out(pin ? (on ? words.pinned : words.unpinned) : on ? words.closed : words.reopened);
}

export const talks = [{ name: "talks", usage: words.usage, summary: words.summary, common: false, run }];
