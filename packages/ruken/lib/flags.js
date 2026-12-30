import { Told } from "./told.js";

/**
 * Reads `--flag value` pairs into what is sent. Each flag goes once, and one it doesn't know tells the person how the command is typed.
 * @param {string[]} args @param {Record<string, (value: string) => object>} flags @param {string} usage
 */
export function answers(args, flags, usage) {
  const json = {},
    seen = new Set();
  for (let n = 0; n < args.length; n += 2) {
    const [flag = "", value] = args.slice(n, n + 2);
    const read = Object.hasOwn(flags, flag) && !seen.has(flag) ? flags[flag] : undefined;
    if (!read || value === undefined) throw new Told(usage);
    seen.add(flag);
    Object.assign(json, read(value));
  }
  return json;
}
