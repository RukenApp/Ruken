import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { numbers as words } from "../words/numbers.js";
import { segment } from "./media.js";

/** @typedef {{ key: string, share: number | string }[]} Groups */
/**
 * What brought players and how each clip did, where Ruken counts it.
 * @param {{ since: string | null, feed: Record<string, number | string | null>, clips: { shape: "upright" | "wide", n: number, shown: number | string, tapped: number | null, best: boolean }[],
 *   sources: Groups, devices: Groups, places: Groups }} all @param {import("../lib/types.js").Ctx} ctx
 */
function deeper({ since, feed, clips, ...groups }, ctx) {
  const w = words.deeper;
  if (since) ctx.out(w.since(since));
  for (const key of /** @type {const} */ (["shown", "watched", "played", "stayed"]))
    ctx.out(`${w.feed[key]}: ${feed[key]}`);
  for (const { shape, n, shown, tapped, best } of clips) ctx.out(w.clip(shape, n, shown, tapped, best));
  for (const what of /** @type {const} */ (["sources", "devices", "places"])) {
    /** @type {Record<string,string>} */
    const names = w[what].names;
    for (const { key, share } of groups[what])
      ctx.out(`${w[what].title}: ${names[key] ?? key} ${share}${typeof share === "number" ? "%" : ""}`);
  }
}

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run([game, days = "7"], ctx) {
  if (!["7", "28", "365", "all"].includes(days)) throw new Told(words.usage);
  const row = await askOrTell(ctx, "GET", `/api/v1/games/${segment(game, words.usage)}/numbers?days=${days}`);
  if (row.state === "empty") return ctx.out(row.message);
  /** @type {Record<string,any>} */
  const labels = words;
  for (const [key, delta] of Object.entries(row.change)) {
    const change =
      delta === null ? "" : ` (${Number(delta) > 0 ? "+" : ""}${delta}${key === "timePerPlayerMs" ? " ms" : "%"})`;
    ctx.out(`${labels[key]}: ${row[key]}${change}`);
  }
  for (const [key, value] of Object.entries(row.retention))
    ctx.out(`${labels[key]}: ${value}${typeof value === "number" ? "%" : ""}`);
  if (row.alike) ctx.out(words.alike(row.alike));
  if (row.deeper) deeper(row.deeper, ctx);
  if (row.reviews) ctx.out(row.reviews === "failed" ? words.reviewsFailed : words.reviews(row.reviews));
  for (const { day, people } of row.daily) ctx.out(`${day} · ${people}`);
}

export const numbers = [
  { name: "numbers", usage: words.usage, common: false, summary: "See how many people played and came back.", run },
];
