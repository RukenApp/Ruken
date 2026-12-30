import { making } from "./making.js";
import { PREFIX } from "./prefix.js";

/** @param {number} cents */
const money = cents => `$${(cents / 100).toFixed(2)}`;

/** @typedef {{ name: string | null, kind: "keep" | "pass", says: string | null, priceCents: number | null, youGetCents: number | null, picture: string | null, lastDay: string | null, words: string }} Said */

/** @param {Said} extra */
const said = extra =>
  [
    extra.name ?? "No name yet",
    extra.kind === "pass"
      ? `Season pass${extra.lastDay ? " until " + extra.lastDay : ", no last day yet"}`
      : "Something to keep",
    extra.priceCents === null || extra.youGetCents === null
      ? "No price yet"
      : `${money(extra.priceCents)} · You get about ${money(extra.youGetCents)}`,
    extra.picture ? "Has a picture" : "No picture",
    extra.words,
  ].join(" · ") + `\n  ${extra.says ?? "Doesn't say what players get yet"}`;

export const extras = {
  usage:
    `${PREFIX} extras <game> | extras add <game> "<name>" [--code <code>] [--says "<text>"] [--price <dollars>] [--until <YYYY-MM-DD>] | ` +
    `extras change <game> <code> [--name "<name>"] [--code <new code>] [--says "<text>"] [--price <dollars>] [--until <YYYY-MM-DD|none>] | ` +
    "extras picture <game> <code> <file|remove> | extras send|take-off|put-back|remove <game> <code>",
  summary: "List, add, change or send for a check what players can buy in your game.",
  empty: "Nothing in the store yet.",
  removed: "Deleted. What's in the store stays.",
  /** @param {Said & { code: string | null, sold: number, change: Said | null, why?: string | null }} extra */
  row: extra =>
    `${extra.code ?? "No code yet"} · ${said(extra)}` +
    (extra.sold ? `\n  ${extra.sold} sold` : "") +
    (extra.change ? `\n  Your change: ${said(extra.change)}` : "") +
    making.why(extra.why),
};
