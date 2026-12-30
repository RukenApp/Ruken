import { askOrTell } from "../lib/ask.js";
import { rukenAddress } from "../lib/settings.js";
import { Told } from "../lib/told.js";
import { money as words } from "../words/money.js";
import { segment } from "./media.js";
import { plain } from "./social.js";

const path = "/api/v1/money";

/**
 * Ruken writes every amount, day and name, and this only puts them under each other. The one thing it sends is a question.
 * @param {string[]} args @param {import("../lib/types.js").Ctx} ctx
 */
async function run([what, id, ...rest], ctx) {
  /** @param {string[]} lines */
  const say = (lines, before = "") => {
    for (const line of lines) ctx.out(before + plain(line));
  };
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
    say([
      "",
      ...(studios.some((/** @type {{ statements: object[] }} */ { statements }) => statements.length)
        ? [words.read]
        : []),
      words.change(rukenAddress(ctx.env)),
    ]);
  } else if (what === "shares" && id === undefined) {
    const { asks, studios } = await askOrTell(ctx, "GET", path + "/shares");
    say(asks);
    for (const { name, people, says } of studios) {
      say([name]);
      say([...people, ...says], "  ");
    }
    say(["", words.change(rukenAddress(ctx.env))]);
  } else if (what === "statement" && !rest.length) {
    const { title, says, made, lines, total, shared, below, people, fake, held, mayAsk } = await askOrTell(
      ctx,
      "GET",
      path + "/statements/" + segment(id, words.usage),
    );
    say([title, says, "", made].filter((line, at) => line || at === 2));
    // Its number is how someone asks about it: the lines first, then who shares it.
    let number = 0;
    /** @param {{ says: string, why?: string | null, asked: string[] }} one */
    const row = ({ says: line, why, asked }) =>
      say(
        [(mayAsk ? `${++number}. ` : "") + line, ...[...(why ? [why] : []), ...asked].map(more => "  " + more)],
        "  ",
      );
    lines.forEach(row);
    say(["  " + total, "", shared, ...(below ? [below] : [])]);
    people.forEach(row);
    if (fake) say([fake]);
    if (held) say(["", held.title, ...held.asked.map((/** @type {string} */ more) => "  " + more)]);
    if (mayAsk && id) say(["", words.ask(id)]);
  } else if (what === "ask" && /^[1-9]\d{0,5}$/.test(rest[0] ?? "") && rest.slice(1).join(" ").trim()) {
    const { says } = await askOrTell(ctx, "POST", path + "/questions", {
      json: { statement: segment(id, words.usage), line: Number(rest[0]), says: rest.slice(1).join(" ") },
    });
    say([says]);
  } else throw new Told(words.usage);
}

export const money = [{ name: "money", usage: words.usage, summary: words.summary, common: false, run }];
