import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { numbers as words } from "../words/numbers.js";
import { segment } from "./media.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run([game, days = "7"], ctx) {
  if (!["7", "28", "365", "all"].includes(days)) throw new Told(words.usage);
  const row = await askOrTell(ctx, "GET", `/api/v1/games/${segment(game, words.usage)}/numbers?days=${days}`);
  if (row.state === "empty") return ctx.out(row.message);
  /** @type {Record<string,string>} */
  const labels = words;
  for (const [key, delta] of Object.entries(row.change)) {
    const change = delta === null ? "" : ` (${Number(delta) > 0 ? "+" : ""}${delta}${key === "timePerPlayerMs" ? " ms" : "%"})`;
    ctx.out(`${labels[key]}: ${row[key]}${change}`);
  }
  for (const [key, value] of Object.entries(row.retention))
    ctx.out(`${labels[key]}: ${value}${typeof value === "number" ? "%" : ""}`);
  for (const { day, people } of row.daily) ctx.out(`${day} · ${people}`);
}

export const numbers = [{ name: "numbers", usage: words.usage, common: false, summary: "See how many people played and came back.", run }];
