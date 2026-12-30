import { stripVTControlCharacters } from "node:util";
import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";

/**
 * Words someone else may have written, as safe to print: nothing in them moves the cursor, talks to the terminal or turns the reading
 * order round. Lines and tabs stay.
 * @param {string} text
 */
export function plain(text) {
  return stripVTControlCharacters(text)
    .replace(/(?![\n\t])\p{Cc}|[\u202a-\u202e\u2066-\u2069]/gu, "")
    .replace(/rk_[a-z2-7]{52}/g, "[redacted]");
}
/** The same on one line, so what someone wrote can't pass for a row of its own. @param {string} text */
export const oneLine = text => plain(text).replace(/\s*[\n\u2028\u2029]\s*/g, " ");
/** Longer words, each line marked as theirs. @param {string} text */
export const quoted = text =>
  plain(text)
    .split(/[\n\u2028\u2029]/)
    .map(line => ("| " + line).trimEnd())
    .join("\n");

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
