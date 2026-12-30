import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { notices as words } from "../words/notices.js";

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run([action, kind, on, ...more], ctx) {
  if (action !== undefined && (action !== "set" || !kind || !["on", "off"].includes(on ?? "") || more.length))
    throw new Told(words.usage);
  const path = "/api/v1/notices";
  const { email, notices: rows } = action
    ? await askOrTell(ctx, "PUT", path, { json: { kind, on: on === "on" } })
    : await askOrTell(ctx, "GET", path);
  ctx.out(words.to(email));
  for (const row of rows) ctx.out(words.notice(row));
}

export const notices = [{ name: "notices", usage: words.usage, common: false, summary: words.summary, run }];
