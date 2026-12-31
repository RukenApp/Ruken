import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { player as words } from "../words/player.js";
import { segment } from "./media.js";
import { onOff } from "./player.js";
import { oneLine, save } from "./social.js";

// Someone's own rooms on ruken.io: their games, inbox, friends and settings.

/** @typedef {import("../lib/types.js").Ctx} Ctx */
const base = "/api/v1/player/";

/** @param {string[]} args @param {Ctx} ctx */
async function library([tab, ...more], ctx) {
  const w = words.library;
  if (more.length || (tab && !/^(saved|liked|reposts|sent|bought)$/.test(tab))) throw new Told(w.usage);
  /** @param {{slug:string|null,name:string}} game @param {string} [end] */
  const line = (game, end) => ctx.out(oneLine([game.slug ?? w.gone, game.name, end].filter(Boolean).join(" · ")));
  if (tab) {
    const { games, older } = await askOrTell(ctx, "GET", base + "library/" + tab);
    if (older) ctx.out(w.older);
    else if (!games.length) ctx.out(words.nothing);
    for (const game of games) line(game, game.extra);
    return;
  }
  const { played, wishlist, playtests } = await askOrTell(ctx, "GET", base + "library");
  if (!played.length && !wishlist.length && !playtests.length) return ctx.out(words.nothing);
  if (played.length) ctx.out(w.played);
  for (const game of played) line(game, w.minutes(game.seconds));
  if (wishlist.length) ctx.out(w.wishlist);
  for (const game of wishlist) line(game, game.release ? `${w.out} ${String(game.release).slice(0, 10)}` : undefined);
  if (playtests.length) ctx.out(w.playtests);
  for (const game of playtests) line(game);
}

/** Their own inbox, which reading it marks as read, as on the site. @param {Ctx} ctx */
export async function ownInbox(ctx) {
  const w = words.inbox,
    { rows, next, asOf } = await askOrTell(ctx, "GET", base + "inbox");
  if (!rows.length) return ctx.out(w.none);
  for (const row of rows) {
    ctx.out(oneLine([row.isNew && w.fresh, row.title, row.time].filter(Boolean).join(" · ")));
    for (const line of [row.line, row.quote, ...row.care]) if (line) ctx.out(oneLine("  " + line));
    const [, kind, id] = /^\/(?:inbox\/(help)|g\/[^/]+\/(?:talks))\/([a-z0-9-]+)$/.exec(row.href ?? "") ?? [];
    if (id) ctx.out("  " + (kind ? w.answer(id) : w.talk(id)));
    // A page of someone is named in the line above already. Anything else goes on in the inbox on the site.
    else if (!row.href?.startsWith("/@"))
      ctx.out("  " + w.open(/^\/[\w/@.?=&-]+$/.test(row.href ?? "") ? row.href : "/inbox"));
  }
  if (next) ctx.out(words.more);
  await askOrTell(ctx, "POST", base + "inbox/seen", { json: { asOf } });
}

/** @param {string[]} args @param {Ctx} ctx */
async function friends(args, ctx) {
  if (args.length) throw new Told(words.friends.usage);
  const { friends: rows } = await askOrTell(ctx, "GET", base + "friends");
  if (!rows.length) ctx.out(words.friends.none);
  for (const { handle, name } of rows) ctx.out(oneLine(`@${handle} · ${name}`));
}

const limits = /** @type {const} */ (["block", "mute", "restrict"]);
/** @param {string[]} args @param {Ctx} ctx */
async function people([action, name, value, ...more], ctx) {
  const w = words.people;
  if (!action) {
    for (const kind of limits) {
      const { people: rows, next } = await askOrTell(ctx, "GET", base + "people?kind=" + kind);
      // Nobody can be restricted any more. Whoever still is shows here.
      if (kind === "restrict" && !rows.length) continue;
      ctx.out(w[kind]);
      if (!rows.length) ctx.out("  " + words.nothing);
      for (const row of rows) ctx.out(oneLine(`  @${row.handle} · ${row.name}`));
      if (next) ctx.out("  " + words.more);
    }
    return;
  }
  const kind = limits.find(limit => limit === action),
    on = onOff(value, w.usage);
  if (!kind || more.length || (kind === "restrict" && on)) throw new Told(w.usage);
  await save(ctx, base + "people/" + segment(name?.replace(/^@/, ""), w.usage) + "/" + kind, { on });
  ctx.out(on && kind !== "restrict" ? w.on[kind] : w.off[kind]);
}

/** @param {string[]} args @param {Ctx} ctx */
async function settings([name, value, ...more], ctx) {
  const w = words.settings;
  if (!name) {
    const now = await askOrTell(ctx, "GET", base + "settings"),
      say = (/** @type {boolean} */ on) => (on ? w.on : w.off);
    ctx.out(oneLine(`${now.name}${now.handle ? ` · @${now.handle}` : ""}`));
    ctx.out(oneLine(`language · ${w.language} · ${now.language ?? "en"}`));
    ctx.out(`learning · ${w.learning} · ${now.learning === "locked" ? w.locked : now.learning}`);
    for (const [key, title] of Object.entries(w.alerts)) ctx.out(`${key} · ${title} · ${say(now.alerts[key])}`);
    for (const [key, title] of Object.entries(w.friends)) ctx.out(`${key} · ${title} · ${say(now.friendsSee[key])}`);
    return ctx.out(w.rest);
  }
  if (!value || more.length) throw new Told(w.usage);
  if (name === "language") await save(ctx, base + "settings/language", { language: value });
  else {
    const on = onOff(value, w.usage);
    if (name === "learning") await save(ctx, base + "settings/learning", { on });
    else if (Object.hasOwn(w.alerts, name)) await save(ctx, base + "settings/alerts", { kind: name, on });
    else if (Object.hasOwn(w.friends, name)) await save(ctx, base + "settings/friends-see", { [name]: on });
    else throw new Told(w.usage);
  }
  ctx.out(w.saved);
}

/** @param {string[]} args @param {Ctx} ctx */
async function membership([action, ...more], ctx) {
  const w = words.membership;
  if (more.length || (action && action !== "cancel")) throw new Told(w.usage);
  ctx.out(
    w.says(
      action
        ? await save(ctx, base + "membership/" + action, {}, "POST")
        : await askOrTell(ctx, "GET", base + "membership"),
    ),
  );
}

/** @param {string[]} args @param {Ctx} ctx */
async function computers([action, number, name, ...more], ctx) {
  const w = words.computers,
    path = base + "computers";
  if (
    more.length ||
    (action && !(action === "rename" ? number && name?.trim() : action === "remove" && number && !name))
  )
    throw new Told(w.usage);
  const { computers: rows } = await askOrTell(ctx, "GET", path);
  if (!action) {
    rows.forEach((/** @type {{name:string,here:boolean,lastUsedAt:string}} */ row, /** @type {number} */ n) =>
      ctx.out(
        oneLine(
          [n + 1, row.name, `${w.used} ${row.lastUsedAt.slice(0, 10)}`, row.here && w.here].filter(Boolean).join(" · "),
        ),
      ),
    );
    return;
  }
  const row = /^[1-9]\d*$/.test(number ?? "") ? rows[Number(number) - 1] : undefined;
  if (!row) throw new Told(w.usage);
  await askOrTell(ctx, action === "rename" ? "PUT" : "DELETE", path, {
    json: { id: row.id, ...(action === "rename" && { name }) },
  });
  ctx.out(action === "rename" ? w.renamed : w.removed);
}

/** @param {"library" | "friends" | "people" | "settings" | "membership" | "computers"} name @param {import("../lib/types.js").Command["run"]} run @param {boolean} [common] */
const one = (name, run, common = false) => ({
  name,
  usage: words[name].usage,
  summary: words[name].summary,
  common,
  run,
});
export const me = [
  one("library", library, true),
  one("friends", friends),
  one("people", people),
  one("settings", settings),
  one("membership", membership),
  one("computers", computers),
];
