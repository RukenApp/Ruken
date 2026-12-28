import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { languages as words } from "../words/languages.js";
import { making } from "../words/making.js";
import { segment } from "./media.js";
import { plain } from "./social.js";

/** @typedef {import("../words/languages.js").Language} Language */

/** @param {string[]} args @param {import("../lib/types.js").Ctx} ctx */
async function run(args, ctx) {
  const [action = "", game, code = "", ...rest] = args, { usage } = words;
  const path = `/api/v1/games/${segment(args.length === 1 ? action : game, usage)}/languages`;
  const all = async () => /** @type {{ ai: boolean, languages: Language[] }} */ (await askOrTell(ctx, "GET", path));
  if (args.length === 1) {
    const { languages } = await all();
    if (!languages.length) ctx.out(words.empty);
    for (const one of languages) ctx.out(plain(words.row(one)));
    return;
  }
  /** The one that is named, as it is now. */
  const found = async () => {
    const language = (await all()).languages.find(each => each.code === code);
    if (!language) throw new Told(words.missing);
    return language;
  };
  /** Its state, and then each line beside its English. @param {Language} language */
  const read = language => {
    told(language);
    language.lines.forEach((each, at) => ctx.out(plain(words.line(at + 1, each))));
  };
  const one = path + "/" + segment(code.trim(), usage);
  /** A line by the number it has in `languages show`, which is how the English it stands for is found. @param {string} number */
  const line = async number => {
    const at = /^[1-9]\d{0,3}$/.test(number) && (await found()).lines[Number(number) - 1];
    if (!at) throw new Told(words.noLine);
    return at.from;
  };
  /** @param {Language} saved */
  const told = saved => ctx.out(plain(words.row(saved)));

  if (action === "show" && !rest.length) read(await found());
  else if (action === "add" && !rest.length) told(await askOrTell(ctx, "POST", path, { json: { language: code } }));
  else if (action === "say" && rest.length === 2) {
    const [number = "", to = ""] = rest, from = await line(number);
    const saved = await askOrTell(ctx, "PATCH", one, { json: { from, to } });
    ctx.out(plain(words.said(from, to)));
    told(saved);
  } else if (action === "looks-right" && rest.length) {
    /** @type {Language | undefined} */
    let saved;
    for (const number of rest) saved = await askOrTell(ctx, "PATCH", one, { json: { from: await line(number) } });
    if (saved) told(saved);
  } else if (action === "send" && !rest.length) {
    // In a studio someone else may have written it, so what goes is what is shown here, and nothing that came after it.
    const language = await found();
    read(language);
    const saved = await askOrTell(ctx, "POST", one + "/send", { json: { seen: language.seen ?? undefined } });
    ctx.out(words.now(saved));
    ctx.out(saved.state === "waiting" ? making.asked : words.asked);
  } else if (["translate", "take-off"].includes(action) && !rest.length) told(await askOrTell(ctx, "POST", one + "/" + action));
  else if (action === "remove" && !rest.length) {
    await askOrTell(ctx, "DELETE", one);
    ctx.out(words.removed);
  } else throw new Told(usage);
}

export const languages = [{ name: "languages", usage: words.usage, summary: words.summary, common: false, run }];
