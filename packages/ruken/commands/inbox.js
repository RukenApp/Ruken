import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { inbox as words } from "../words/inbox.js";
import { ownInbox } from "./me.js";
import { segment } from "./media.js";
import { optional, plain, save } from "./social.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action, game, thread, ...rest] = args;
  const { usage } = words;
  if (!args.length) return ownInbox(ctx);
  const base = "/api/v1/games/" + segment(args.length === 1 ? action : game, usage) + "/help";
  if (args.length === 1) {
    const { threads } = await askOrTell(ctx, "GET", base);
    if (!threads.length) ctx.out(words.empty);
    for (const row of threads)
      ctx.out(plain(`${row.id} · ${row.player} · ${row.needsAnswer ? words.needs : row.state} · ${row.quote ?? ""}`));
    return;
  }
  const path = base + "/" + segment(thread, usage);
  if (action === "read" && !rest.length) {
    const row = await askOrTell(ctx, "GET", path);
    ctx.out(plain(`${row.player} · ${row.topic} · ${row.state}`));
    for (const message of row.messages)
      ctx.out(
        plain(`${message.id} · ${message.fromMaker ? row.studio : row.player} · ${message.words ?? words.hidden}`),
      );
  } else if (action === "answer" && rest.length) {
    await save(ctx, path + "/messages", { words: optional(rest, "--words", usage) }, "POST");
    ctx.out(words.sent);
  } else if (action === "report" && rest.length > 2) {
    const [message, ...flags] = rest;
    await save(
      ctx,
      path + "/messages/" + segment(message, usage) + "/report",
      { reason: optional(flags.slice(0, 2), "--reason", usage), note: optional(flags.slice(2), "--note", usage) },
      "POST",
    );
    ctx.out(words.reported);
  } else throw new Told(usage);
}

export const inbox = [{ name: "inbox", usage: words.usage, summary: words.summary, common: false, run }];
