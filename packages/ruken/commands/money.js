import { askOrTell } from "../lib/ask.js";
import { rukenAddress } from "../lib/settings.js";
import { Told } from "../lib/told.js";
import { money as words } from "../words/money.js";
import { segment } from "./media.js";
import { plain } from "./social.js";

const path = "/api/v1/money";

/**
 * Ruken writes every amount, day and name, and this only puts them under each other. No request here changes anything.
 * @param {string[]} args @param {import("../lib/types.js").Ctx} ctx
 */
async function run([what, id, ...rest], ctx) {
  /** @param {string[]} lines */
  const say = (lines, before = "") => { for (const line of lines) ctx.out(before + plain(line)); };
  if (what === undefined) {
    const { says, yours, studios } = await askOrTell(ctx, "GET", path);
    say(says);
    if (yours) say([yours]);
    for (const { name, made, statements } of studios) {
      say(["", name]);
      say(made, "  ");
      say(["  " + (statements.length ? words.statements : words.none)]);
      for (const statement of statements) say([`${statement.says} · ${statement.id}`], "    ");
    }
    say(["", ...studios.some((/** @type {{ statements: object[] }} */ { statements }) => statements.length) ? [words.read] : [], words.change(rukenAddress(ctx.env))]);
  } else if (what === "shares" && id === undefined) {
    const { asks, studios } = await askOrTell(ctx, "GET", path + "/shares");
    say(asks);
    for (const { name, people, says } of studios) {
      say([name]);
      say([...people, ...says], "  ");
    }
    say(["", words.change(rukenAddress(ctx.env))]);
  } else if (what === "statement" && !rest.length) {
    const { title, says, made, lines, total, shared, below, people, fake } = await askOrTell(ctx, "GET", path + "/statements/" + segment(id, words.usage));
    say([title, says, "", made].filter((line, at) => line || at === 2));
    for (const { says: line, why } of lines) say([line, ...why ? ["  " + why] : []], "  ");
    say(["  " + total, "", shared, ...below ? [below] : []]);
    say(people, "  ");
    if (fake) say([fake]);
  } else throw new Told(words.usage);
}

export const money = [{ name: "money", usage: words.usage, summary: words.summary, common: false, run }];
