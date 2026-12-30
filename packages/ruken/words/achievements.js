import { making } from "./making.js";
import { PREFIX } from "./prefix.js";

/** @typedef {{ name: string, how: string | null, secret: boolean, words: string }} Said */

/** @param {Said} award */
const said = award =>
  [award.name, award.secret ? "Secret" : "Not a secret", award.words].join(" · ") +
  `\n  ${award.how ?? "Doesn't say how to earn it yet"}`;

export const achievements = {
  usage:
    `${PREFIX} achievements <game> | achievements add <game> "<name>" [--code <code>] [--how "<how to earn it>"] [--secret yes|no] | ` +
    `achievements change <game> <code> [--name "<name>"] [--code <new code>] [--how "<how to earn it>"] [--secret yes|no] | ` +
    "achievements send|retire|remove <game> <code>",
  summary: "List, add, change or send for a check what players can earn in your game.",
  empty: "No achievements yet.",
  removed: "Deleted. What players can earn stays.",
  /** @param {string} code @param {boolean} change Whether a change waits beside it. */
  sure: (code, change) =>
    `Players who have it keep it. Nobody new can earn it, and you can't bring it back.${change ? " Your change to it is deleted too." : ""} Type its code (${code}) to go on:`,
  missing: "Your game has no achievement with that code, so nothing was changed.",
  notOut: "Nobody can earn this one yet, so nothing was changed. Use remove to delete it.",
  kept: "That wasn't its code, so nothing was changed.",
  /** @param {{ words: string, change: Said | null }} award */
  now: award => `Now: ${(award.change ?? award).words}`,
  /** @param {Said & { code: string, state: string, percent: number | "few" | null, change: Said | null, why?: string | null }} award */
  row: award =>
    `${award.code} · ${said(award)}` +
    (award.state !== "live" && award.state !== "retired"
      ? ""
      : `\n  ${award.percent === null ? "New, so no number yet" : award.percent === "few" ? "Fewer than 10 players have it" : `${award.percent}% of players have it`}`) +
    (award.change ? `\n  Your change: ${said(award.change)}` : "") +
    making.why(award.why),
};
