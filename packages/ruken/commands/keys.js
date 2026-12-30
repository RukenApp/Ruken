import { askOrTell } from "../lib/ask.js";
import { answers } from "../lib/flags.js";
import { Told } from "../lib/told.js";
import { keys as words } from "../words/keys.js";

/** @typedef {import("../lib/types.js").Ctx} Ctx */
const path = "/api/v1/keys",
  past = "/api/v1/history";

/** @param {string[]} args @param {Ctx} ctx */
async function list([action, name, ...more], ctx) {
  if (action === undefined) {
    const { keys, none } = await askOrTell(ctx, "GET", path);
    for (const one of keys) ctx.out(words.key(one));
    if (!keys.length) ctx.out(none);
    return;
  }
  if (!["make", "remove"].includes(action) || !name || (action === "remove" && more.length))
    throw new Told(words.usage);
  const { key, said } = await askOrTell(ctx, "POST", path, {
    json: { do: action, name, ...answers(more, { "--role": role => ({ role }) }, words.usage) },
  });
  if (key) ctx.out(key);
  ctx.out(said);
}

/** @param {string[]} args @param {Ctx} ctx */
async function history(args, ctx) {
  const [first, second, ...more] = args;
  if (first === "undo") {
    const undo = Number((second ?? "").replace(/^#/, ""));
    if (!Number.isInteger(undo) || undo < 1 || more.length) throw new Told(words.historyUsage);
    return ctx.out((await askOrTell(ctx, "POST", past, { json: { undo } })).said);
  }
  const game = first === undefined || first.startsWith("--") ? "" : first;
  const { before = "" } = /** @type {{ before?: string }} */ (
    answers(
      game ? args.slice(1) : args,
      { "--before": before => ({ before: before.replace(/^#/, "") }) },
      words.historyUsage,
    )
  );
  const query = new URLSearchParams({ ...(game ? { game } : {}), ...(before ? { before } : {}) }).toString();
  const { changes, none, more: last } = await askOrTell(ctx, "GET", past + (query && "?" + query));
  for (const one of changes) ctx.out(words.change(one));
  if (!changes.length) ctx.out(none);
  if (changes.some((/** @type {{ undo: boolean }} */ { undo }) => undo)) ctx.out(words.undo);
  if (last) ctx.out(words.more(game, last));
}

export const keys = [
  {
    name: "keys",
    usage: words.usage,
    common: false,
    summary: "See the keys that let an AI helper or a script act for you, make one with a role, or remove one.",
    run: list,
  },
  {
    name: "history",
    usage: words.historyUsage,
    common: false,
    summary: "See what changed in your games and who did it, and undo a change.",
    run: history,
  },
];
