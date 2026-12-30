import { making } from "./making.js";
import { PREFIX } from "./prefix.js";

export const picks = {
  usage:
    `${PREFIX} picks <game> | picks add <game> "<name>" --says "<what's different>" --grown-ups yes|no | picks change <game> <version> [--name "<name>"] [--says "<what's different>"] | ` +
    "picks files <game> <version> <owner/repo or game.zip> [--branch <branch>] [--folder <folder>] | " +
    `picks content <game> <version> '{"fighting":"none","language":"mild"}' [--note "<text>"] | picks send|throw-away <game> <version>`,
  summary: "List, add, change or send for a check the versions of a game that players pick from.",
  empty: "Everyone plays the same version. Add another with: " + PREFIX + " picks add",
  badContent: "The answers must be a JSON object. Use the same answers as: " + PREFIX + " help set",
  removed: "Thrown away. Nobody can play it any more.",
  /** @param {string} code */
  sure: code =>
    `Its files are deleted, and nobody can play it any more. You can't undo this. Type its code (${code}) to go on:`,
  kept: "That wasn't its code, so nothing was changed.",
  /** @param {{ version: string, name: string, says: string, grownUps: boolean, words: string, age: string | null, files: string | null, needs: string[], why: string | null }} pick */
  row: pick =>
    `${pick.version} · ${[pick.name, pick.grownUps ? "Grown-ups only" : "For everyone", pick.words].join(" · ")}\n  ${pick.says}` +
    `\n  ${pick.files ?? "No files yet"} · ${pick.age ?? "Doesn't say what's in it yet"}` +
    pick.needs.map(need => `\n  ${need}`).join("") +
    making.why(pick.why),
};
