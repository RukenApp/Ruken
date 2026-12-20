import { stripVTControlCharacters } from "node:util";
import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";

/** @param {string} text */
export function plain(text) {
  return stripVTControlCharacters(text).replace(/rk_[a-z2-7]{52}/g, "[redacted]");
}

/** @param {string[]} args @param {string} flag @param {string} usage */
export function optional(args, flag, usage) {
  if (!args.length) return undefined;
  if (args.length !== 2 || args[0] !== flag || !args[1]?.trim()) throw new Told(usage);
  return args[1];
}

/** @param {import("../lib/types.js").Ctx} ctx @param {string} path @param {object} json @param {string} [method] */
export function save(ctx, path, json, method = "PUT") {
  return askOrTell(ctx, method, path, { json, idempotencyKey: crypto.randomUUID() });
}
