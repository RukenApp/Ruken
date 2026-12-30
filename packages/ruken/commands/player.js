import { askOrTell } from "../lib/ask.js";
import { answers } from "../lib/flags.js";
import { Told } from "../lib/told.js";
import { player as words } from "../words/player.js";
import { segment } from "./media.js";
import { optional, oneLine as line, quoted, save } from "./social.js";

// What someone does on ruken.io as a player: find games, read about them, and join in. Their own rooms are in me.js.

/** @typedef {import("../lib/types.js").Ctx} Ctx */
const base = "/api/v1/player/";

/** @param {string | undefined} value @param {string} usage */
export function onOff(value, usage) {
  if (value !== undefined && value !== "on" && value !== "off") throw new Told(usage);
  return value !== "off";
}
/** Whether they typed a person, as `@leo`. @param {string | undefined} value */
const isPerson = value => !!value?.startsWith("@");
/** @param {string | undefined} value @param {string} usage */
const person = (value, usage) => segment(value?.replace(/^@/, ""), usage);

/** @param {string[]} args @param {Ctx} ctx */
async function search(args, ctx) {
  const { usage, none, games: gamesTitle, makers: makersTitle, people: peopleTitle, by } = words.search,
    wanted = args.join(" ").trim();
  if (!wanted) throw new Told(usage);
  const { games, makers, people } = await askOrTell(ctx, "GET", base + "search?q=" + encodeURIComponent(wanted));
  if (!games.length && !makers.length && !people.length) return ctx.out(none);
  if (games.length) ctx.out(gamesTitle);
  for (const { slug, name, maker, oneLine } of games) {
    ctx.out(line(`  ${slug} · ${name}${maker ? " " + by(maker) : ""}`));
    if (oneLine) ctx.out(line("    " + oneLine));
  }
  for (const [title, rows] of [
    [makersTitle, makers],
    [peopleTitle, people],
  ]) {
    if (rows.length) ctx.out(title);
    for (const { handle, name } of rows) ctx.out(line(`  @${handle} · ${name}`));
  }
}

/** @param {string[]} args @param {Ctx} ctx */
async function see(args, ctx) {
  const [thing, part, ...more] = args,
    w = words.see;
  if (more.length || (part && (isPerson(thing) || (part !== "reviews" && part !== "talks")))) throw new Told(w.usage);
  if (isPerson(thing)) {
    const page = await askOrTell(ctx, "GET", base + "makers/" + person(thing, w.usage));
    ctx.out(line(`${page.name} · @${page.handle}`));
    if (page.oneLine) ctx.out(line(page.oneLine));
    ctx.out(w.counts(page.counts));
    const says = { friend: w.friend, blocked: w.blocked, muted: w.muted }[/** @type {string} */ (page.relation)];
    if (says) ctx.out(says);
    if (page.restricted) ctx.out(w.restricted);
    if (page.games.length) ctx.out(w.made);
    for (const { slug, name } of page.games) ctx.out(line(`  ${slug} · ${name}`));
    return;
  }
  const path = base + "games/" + segment(thing, w.usage);
  if (part === "reviews") return reviews(ctx, await askOrTell(ctx, "GET", path + "/reviews"));
  if (part === "talks") {
    const { talks, next } = await askOrTell(ctx, "GET", path + "/talks");
    if (!talks.length) ctx.out(words.nothing);
    for (const row of talks)
      ctx.out(
        line(
          [
            row.id,
            row.title ?? w.hidden,
            row.writer.name,
            w.answers(row.replyCount),
            row.pinnedAt && w.pinned,
            row.closedAt && w.closed,
          ]
            .filter(Boolean)
            .join(" · "),
        ),
      );
    if (next) ctx.out(words.more);
    return;
  }
  const game = await askOrTell(ctx, "GET", path);
  ctx.out(line(`${game.name} · ${words.search.by(game.maker)}${game.handle ? ` (@${game.handle})` : ""}`));
  if (game.line) ctx.out(line(game.line));
  if (game.about) ctx.out(quoted(game.about));
  if (game.needsCheck) ctx.out(w.check);
  if (game.reviews?.count) ctx.out(w.score(game.reviews.count, game.reviews.mean));
  /** @type {[string, string[]][]} */
  const facts = [
    [w.kind, game.tags],
    [w.plays, game.controls],
    [w.players, game.players],
    [w.languages, game.languages],
    [w.age, [game.age.replace("age_", "") + "+"]],
    [w.marks, game.marks.filter((/** @type {string} */ mark) => mark !== "none")],
    [w.versions, game.versions],
  ];
  for (const [title, list] of facts)
    if (list.length) ctx.out(line(`${title}: ${list.join(", ").replaceAll("_", " ")}`));
  if (game.achievements.length) ctx.out(w.earn);
  for (const { title, description, earned } of game.achievements)
    ctx.out(line(`  ${earned ? "✓" : "·"} ${title ?? w.secret}${description ? " · " + description : ""}`));
  if (game.updates.length) ctx.out(w.news);
  for (const { title, date } of game.updates) ctx.out(line(`  ${String(date).slice(0, 10)} · ${title}`));
  if (game.more.length) ctx.out(w.more);
  for (const { slug, name } of game.more) ctx.out(line(`  ${slug} · ${name}`));
  const { mine } = game,
    yours = mine
      ? /** @type {const} */ (["own", "wishlisted", "followsGame", "followsMaker", "reposted"])
          .filter(key => mine[key])
          .map(key => w[key])
      : [];
  if (yours.length) ctx.out(`${w.yours}: ${yours.join(", ")}`);
}

/** @param {Ctx} ctx @param {{score:{count:number,mean:number|null},reviews:any[],cursor:string|null}} page */
function reviews(ctx, page) {
  const w = words.see;
  if (!page.score.count) return ctx.out(words.nothing);
  ctx.out(w.score(page.score.count, page.score.mean));
  for (const row of page.reviews) {
    ctx.out(line([row.id, row.name, w.stars(row.stars), row.mine && w.mine].filter(Boolean).join(" · ")));
    if (row.words) ctx.out(line("  " + row.words));
    if (row.answer?.words) ctx.out(line(`  ${row.answer.name}: ${row.answer.words}`));
  }
  if (page.cursor) ctx.out(words.more);
}

/** @param {"like" | "save" | "repost" | "wishlist"} name @returns {import("../lib/types.js").Command} */
function mark(name) {
  const { [name]: says, usage: typed } = words.marks,
    usage = typed(name);
  return {
    name,
    usage,
    summary: says.summary,
    common: false,
    async run([game, value, ...more], ctx) {
      const on = onOff(value, usage);
      if (more.length) throw new Told(usage);
      await save(ctx, base + "games/" + segment(game, usage) + (name === "wishlist" ? "/wishlist" : "/marks/" + name), {
        on,
      });
      ctx.out(on ? says.on : says.off);
    },
  };
}

/** @param {string[]} args @param {Ctx} ctx */
async function follow([thing, value, ...more], ctx) {
  const w = words.follow,
    on = onOff(value, w.usage),
    one = isPerson(thing);
  if (more.length) throw new Told(w.usage);
  await save(ctx, base + (one ? "makers/" + person(thing, w.usage) : "games/" + segment(thing, w.usage)) + "/follow", {
    on,
  });
  ctx.out(one ? (on ? w.on : w.off) : on ? w.gameOn : w.gameOff);
}

/** @param {string[]} args @param {Ctx} ctx */
async function taste(args, ctx) {
  const w = words.taste,
    [thing, direction, kind = "game", ...more] = args;
  if (!thing) {
    const { chips } = await askOrTell(ctx, "GET", base + "taste");
    if (!chips.length) ctx.out(w.none);
    for (const chip of chips) ctx.out(line(`${chip.id} · ${chip.direction === "more" ? w.more : w.less} ${chip.name}`));
  } else if (thing === "fresh" && args.length === 1) {
    await save(ctx, base + "taste/fresh", {}, "POST");
    ctx.out(w.fresh);
  } else if (thing === "forget" && args.length === 2) {
    await save(ctx, base + "taste/" + segment(direction, w.usage), {}, "DELETE");
    ctx.out(w.forgotten);
  } else {
    if (more.length || !/^(more|less|none)$/.test(direction ?? "") || !/^(game|maker|genre|mood)$/.test(kind))
      throw new Told(w.usage);
    await save(ctx, base + "taste", { game: thing, kind, direction });
    ctx.out(w.saved);
  }
}

/** @param {string[]} args @param {Ctx} ctx */
async function review([game, stars, ...rest], ctx) {
  const w = words.review,
    { usage } = w;
  if (game === "delete" && !rest.length) {
    await save(ctx, base + "games/" + segment(stars, usage) + "/review", {}, "DELETE");
    return ctx.out(w.deleted);
  }
  if (game === "useful" && rest.length === 1 && /^(yes|no|none)$/.test(rest[0] ?? "")) {
    await save(ctx, base + "reviews/" + segment(stars, usage) + "/helpful", {
      vote: rest[0] === "none" ? null : rest[0],
    });
    return ctx.out(w.voted);
  }
  if (!/^[1-5]$/.test(stars ?? "")) throw new Told(usage);
  const said = rest[0] !== undefined && !rest[0].startsWith("--") ? rest.shift() : undefined;
  /** @param {string} key */
  const yes = key => (/** @type {string} */ value) => {
    if (value !== "yes" && value !== "no") throw new Told(usage);
    return { [key]: value === "yes" };
  };
  const more = answers(rest, { "--tell-a-friend": yes("tellAFriend"), "--show-played": yes("showsPlayed") }, usage);
  await save(ctx, base + "games/" + segment(game, usage) + "/review", {
    stars: Number(stars),
    ...(said && { words: said }),
    ...more,
  });
  ctx.out(w.saved);
}

/** @param {string[]} args @param {Ctx} ctx */
async function talk([action, ...args], ctx) {
  const w = words.talk,
    { usage } = w;
  if (action === "start") {
    const [game, title, ...rest] = args;
    if (!title?.trim()) throw new Told(usage);
    const { id } = await save(
      ctx,
      base + "games/" + segment(game, usage) + "/talks",
      { title, body: optional(rest, "--body", usage) ?? null },
      "POST",
    );
    return ctx.out(line(`${w.started} ${id}`));
  }
  const under = args[0] === "--answer";
  if (under) args.shift();
  const [id, ...rest] = args,
    path = base + (under ? "replies/" : "talks/") + segment(id, usage);
  if (action === "read" && !under && !rest.length) return read(ctx, path);
  if (action === "answer" && !under && rest[0]?.trim()) {
    await save(
      ctx,
      path + "/replies",
      { words: rest[0], under: optional(rest.slice(1), "--under", usage) ?? null },
      "POST",
    );
    ctx.out(w.answered);
  } else if (action === "change" && rest[0]?.trim() && (!under || rest.length === 1)) {
    await save(
      ctx,
      path,
      under ? { words: rest[0] } : { title: rest[0], body: optional(rest.slice(1), "--body", usage) ?? null },
    );
    ctx.out(w.changed);
  } else if (action === "like" && rest.length < 2) {
    const on = onOff(rest[0], usage);
    await save(ctx, path + "/like", { on });
    ctx.out(on ? w.liked : w.unliked);
  } else if (action === "delete" && !rest.length) {
    await save(ctx, path, {}, "DELETE");
    ctx.out(w.deleted);
  } else throw new Told(usage);
}

/** @param {Ctx} ctx @param {string} path */
async function read(ctx, path) {
  const { hidden } = words.see;
  const [row, { replies, next }] = await Promise.all([
    askOrTell(ctx, "GET", path),
    askOrTell(ctx, "GET", path + "/replies"),
  ]);
  ctx.out(line(`${row.title ?? hidden} · ${row.writer.name} · ${row.game.name}`));
  if (row.body) ctx.out(quoted(row.body));
  /** @param {any} reply @param {string} space */
  const show = (reply, space) => ctx.out(line(`${space}${reply.id} · ${reply.writer.name} · ${reply.words ?? hidden}`));
  for (const reply of replies) {
    show(reply, "  ");
    for (const child of reply.children) show(child, "    ");
  }
  if (next || replies.some((/** @type {{next:string|null}} */ reply) => reply.next)) ctx.out(words.more);
}

/** @param {string[]} args @param {Ctx} ctx */
async function ask([first, second, ...rest], ctx) {
  const w = words.ask,
    { usage } = w,
    said = rest.join(" ").trim(),
    path = base + "help/" + (second ? segment(second, usage) : "");
  if (first === "read" && second && !said) {
    const thread = await askOrTell(ctx, "GET", path);
    ctx.out(line(`${thread.game.name} · ${thread.maker} · ${thread.state}`));
    for (const message of thread.messages)
      ctx.out(line(`${message.fromMaker ? thread.maker : w.you} · ${message.words ?? w.hidden}`));
  } else if ((first === "fixed" || first === "open") && second && !said) {
    await save(ctx, path + "/state", { state: first });
    ctx.out(w[first]);
  } else if (first === "again" && second && said) {
    await save(ctx, path + "/messages", { words: said }, "POST");
    ctx.out(w.sent);
  } else {
    if (!said || !/^(wont_start|save|other)$/.test(second ?? "")) throw new Told(usage);
    await save(ctx, base + "games/" + segment(first, usage) + "/help", { topic: second, words: said }, "POST");
    ctx.out(w.sent);
  }
}

/** @param {string[]} args @param {Ctx} ctx */
async function share(args, ctx) {
  const { usage, sent } = words.share,
    talked = args[0] === "--talk",
    [thing, ...to] = talked ? args.slice(1) : args;
  if (!thing || !to.length) throw new Told(usage);
  const handles = to.map(name => name.replace(/^@/, ""));
  await (talked
    ? save(ctx, base + "talks/" + segment(thing, usage) + "/sends", { to: handles }, "POST")
    : save(ctx, base + "sends", { game: thing, to: handles }, "POST"));
  ctx.out(sent);
}

/** @param {string[]} args @param {Ctx} ctx */
async function report(args, ctx) {
  const { usage, sent, back } = words.report,
    undo = args[0] === "take-back",
    [kind, thing, reason, ...rest] = undo ? args.slice(1) : args;
  /** @type {Record<string, string>} */
  const folders = { game: "games/", person: "makers/", talk: "talks/", answer: "replies/", review: "reviews/" };
  const folder = Object.hasOwn(folders, kind ?? "") ? folders[kind ?? ""] : undefined;
  if (!folder || (undo ? reason : !reason)) throw new Told(usage);
  const path = base + folder + person(thing, usage) + "/report";
  if (undo) await save(ctx, path, {}, "DELETE");
  else
    await save(
      ctx,
      path,
      { reason, note: optional(rest, "--note", usage) ?? null },
      kind === "game" || kind === "person" ? "POST" : "PUT",
    );
  ctx.out(undo ? back : sent);
}

/** @param {string[]} args @param {Ctx} ctx */
async function playtest([game, action, ...more], ctx) {
  const w = words.playtest;
  if (more.length || (action && action !== "leave" && action !== "take-back")) throw new Told(w.usage);
  const path = base + "games/" + segment(game, w.usage) + "/playtest";
  await askOrTell(ctx, action ? "DELETE" : "POST", path + (action === "leave" ? "?leave" : ""));
  ctx.out(!action ? w.asked : action === "leave" ? w.left : w.back);
}

/** @param {"search" | "see" | "follow" | "taste" | "review" | "talk" | "ask" | "share" | "report" | "playtest"} name @param {import("../lib/types.js").Command["run"]} run @param {boolean} [common] */
const one = (name, run, common = false) => ({
  name,
  usage: words[name].usage,
  summary: words[name].summary,
  common,
  run,
});

export const player = [
  one("search", search, true),
  one("see", see, true),
  mark("like"),
  mark("save"),
  mark("repost"),
  mark("wishlist"),
  one("follow", follow),
  one("taste", taste),
  one("review", review),
  one("talk", talk),
  one("ask", ask),
  one("share", share),
  one("playtest", playtest),
  one("report", report),
];
