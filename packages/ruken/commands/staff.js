import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { staff as w } from "../words/staff.js";
import { segment } from "./media.js";
import { oneLine as line, optional, quoted } from "./social.js";

// What somebody who works at Ruken does from a terminal. Each command goes with six numbers from their staff app, which work once. Every
// decision carries the mark of the case as it was read, so nobody decides on something they haven't seen.

/** @typedef {import("../lib/types.js").Ctx} Ctx */
const base = "/api/v1/staff";

/** Takes `--code` out of what was typed, or asks for the code. @param {string[]} args @param {Ctx} ctx */
async function codeFrom(args, ctx) {
  // Never taken for something to tell someone.
  if (args.some(arg => arg.startsWith("--code="))) throw new Told(w.usage);
  const at = args.lastIndexOf("--code"),
    typed = at < 0 ? undefined : args.splice(at, 2)[1];
  return async () => {
    const code = (typed ?? (await ctx.prompt(w.code))).replace(/\s/g, "");
    if (!/^\d{6}$/.test(code)) throw new Told(w.noCode);
    return code;
  };
}
/** @typedef {() => Promise<string>} Code */
/** @param {Ctx} ctx @param {Code} code @param {string} path */
const read = async (ctx, code, path) => askOrTell(ctx, "GET", base + path, { code: await code() });
/** @param {Ctx} ctx @param {Code} code @param {string} path @param {object} json */
async function decide(ctx, code, path, json) {
  const { says } = await askOrTell(ctx, "POST", base + path, {
    json,
    code: await code(),
    idempotencyKey: crypto.randomUUID(),
  });
  ctx.out(line(says));
}
/** What waits since when, as a day. @param {string | null} at */
const since = at => at && `${w.since} ${at.slice(0, 10)}`;
/** @param {(string | null | false | undefined)[]} parts */
const row = parts => line("  " + parts.filter(Boolean).join(" · "));
/** The lines that decide it, ready to copy. @param {Ctx} ctx @param {string[]} lines */
function ways(ctx, lines) {
  ctx.out(w.decide);
  for (const one of lines) ctx.out(line("  " + w.line(one)));
}

/** @param {Ctx} ctx @param {Code} code */
async function list(ctx, code) {
  const { games, listings, reports, clips, chats } = await read(ctx, code, "");
  if (!games?.length && !listings && !reports?.length && !clips && !chats?.length) return ctx.out(w.none);
  if (games?.length) ctx.out(w.games);
  for (const one of games ?? [])
    ctx.out(
      row([
        one.game,
        one.name,
        w.by(one.maker),
        w.kinds[/** @type {keyof typeof w.kinds} */ (one.kind)],
        since(one.since),
      ]),
    );
  if (listings) ctx.out(w.listings(listings));
  if (reports?.length) ctx.out(w.reports);
  for (const one of reports ?? []) {
    ctx.out(row([`${one.kind} ${one.id}`, one.about, w.count(one.count), since(one.since), one.own]));
    if (one.title) ctx.out(line("    " + one.title));
  }
  if (clips) ctx.out(w.clips(clips));
  if (chats?.length) ctx.out(w.chats);
  for (const one of chats ?? []) {
    ctx.out(row([one.id, one.name, one.why, since(one.since)]));
    ctx.out(line("    " + one.says));
  }
}

/** @param {Ctx} ctx @param {string} title @param {string[]} rows */
function told(ctx, title, rows) {
  if (!rows.length) return;
  ctx.out(title);
  for (const one of rows) ctx.out(quoted(one));
}

/** @param {string[]} args @param {Ctx} ctx @param {Code} code */
async function game([slug, action, mark, ...more], ctx, code) {
  const path = "/games/" + segment(slug, w.usage);
  if (action === "let-in" && mark && !more.length) return decide(ctx, code, path, { do: "accept", seen: mark });
  if (action === "send-back" && mark && more.length) {
    const parts = more.map(typed => {
      const [, part, reason, note] = /^([a-z_]+):([a-z_]+)(?::([^]+))?$/.exec(typed) ?? [];
      if (!part) throw new Told(w.usage);
      return { part, reason, ...(note !== undefined && { note }) };
    });
    return decide(ctx, code, path, { do: "send-back", seen: mark, parts });
  }
  if (action) throw new Told(w.usage);
  const view = await read(ctx, code, path);
  ctx.out(line(`${view.name} · ${w.by(view.maker)}`));
  for (const { title, value, before } of view.answers) {
    ctx.out(line(title));
    ctx.out(quoted(value));
    if (before) told(ctx, w.before, [before]);
  }
  told(
    ctx,
    w.updates,
    view.updates.map((/** @type {{title:string,body:string}} */ one) => `${one.title}\n${one.body}`),
  );
  told(ctx, w.changes, view.changes);
  told(ctx, w.findings, view.findings);
  told(ctx, w.sites, view.sites ? [view.sites] : []);
  told(ctx, w.outside, view.outside.length ? [view.outside.join(", ")] : []);
  told(ctx, w.files, view.size ? [view.size] : []);
  told(ctx, w.asked, view.asked ? [view.asked] : []);
  told(ctx, w.ai, view.ai ? [view.ai] : []);
  if (view.clips || view.pictures) ctx.out(line(w.look(view.at)));
  ctx.out(line(w.harm(view.at)));
  if (view.why) return ctx.out(line(view.why));
  ctx.out(line(w.play(view.at)));
  ctx.out(w.reasons);
  for (const { part, title, reasons } of view.parts) {
    ctx.out(line("  " + title));
    for (const { code: reason, says, asks } of reasons) ctx.out(row([`  ${part}:${reason}`, says, asks && w.asks]));
  }
  ways(ctx, [`game ${view.game} let-in ${view.seen}`, `game ${view.game} send-back ${view.seen} ${w.part}`]);
}

/** @param {string[]} args @param {Ctx} ctx @param {Code} code */
async function report([kind, id, action, mark, ...more], ctx, code) {
  if (!/^(game|page|review|answer|talk|reply|message)$/.test(kind ?? "")) throw new Told(w.usage);
  const path = `/reports/${kind}/` + segment(id?.replace(/^@/, ""), w.usage);
  if (action) {
    if (!mark || (action !== "leave-up" && action !== "take-down")) throw new Told(w.usage);
    // A game's maker reads what staff write, so it goes with words and no reason from a list.
    const reason = action === "take-down" && kind !== "game" ? more.shift() : undefined,
      why = optional(more, "--why", w.usage);
    if (action === "take-down" ? (kind === "game" ? !why : !reason || (why && kind !== "page")) : why)
      throw new Told(w.usage);
    return decide(ctx, code, path, { do: action, seen: mark, reason, why });
  }
  const view = await read(ctx, code, path);
  ctx.out(line([view.title, view.by && w.by(view.by)].filter(Boolean).join(" · ")));
  told(ctx, w.earlier, view.before ?? []);
  if (view.before?.length) ctx.out("");
  for (const one of view.words) ctx.out(quoted(one));
  told(
    ctx,
    w.reports,
    view.reports.map((/** @type {{says:string,note:string|null}} */ one) =>
      one.note ? `${one.says}: ${one.note}` : one.says,
    ),
  );
  told(ctx, w.ai, view.ai ? [view.ai] : []);
  if (view.pictures) ctx.out(line(w.look(view.at)));
  ctx.out(line(w.harm(view.at)));
  if (view.own) return ctx.out(line(view.own));
  if (view.down) ctx.out(w.isDown);
  if (!view.reports.length) return;
  const typed = `report ${view.kind} ${view.id}`,
    takes = !view.rest && !view.down;
  if (view.rest) ctx.out(line(view.rest));
  if (takes && view.reasons.length) {
    ctx.out(w.reasons);
    for (const { code: reason, says } of view.reasons) ctx.out(row([reason, says]));
  }
  ways(ctx, [
    `${typed} leave-up ${view.seen}`,
    ...(takes ? [`${typed} take-down ${view.seen} ${view.reasons.length ? w.reason : `--why "${w.words}"`}`] : []),
  ]);
}

/** @param {string[]} args @param {Ctx} ctx @param {Code} code */
async function chat([id, action, mark, said, ...more], ctx, code) {
  const path = "/chats/" + segment(id, w.usage);
  if (action === "answer" && mark && said?.trim() && !more.length)
    return decide(ctx, code, path, { do: "answer", seen: mark, words: said });
  if (action === "close" && mark && said === undefined) return decide(ctx, code, path, { do: "close", seen: mark });
  if (action) throw new Told(w.usage);
  const view = await read(ctx, code, path);
  ctx.out(line([view.name, view.why, view.over].filter(Boolean).join(" · ")));
  for (const { from, words, reported } of view.messages) {
    ctx.out(line(from));
    ctx.out(quoted(words));
    if (reported) ctx.out(line("  " + reported));
  }
  told(ctx, w.gist, view.gist ? [view.gist] : []);
  told(ctx, w.draft, view.draft ? [view.draft] : []);
  ctx.out(line(w.open(view.at)));
  if (view.taker) ctx.out(line(view.taker));
  if (view.own) return ctx.out(line(view.own));
  // One that is over is opened again on its page.
  if (!view.over) ways(ctx, [`chat ${view.id} answer ${view.seen} "${w.words}"`, `chat ${view.id} close ${view.seen}`]);
}

/** @param {string[]} typed @param {Ctx} ctx */
async function run(typed, ctx) {
  const args = [...typed],
    code = await codeFrom(args, ctx),
    [what, ...rest] = args;
  if (what === undefined) return list(ctx, code);
  if (what === "game") return game(rest, ctx, code);
  if (what === "report") return report(rest, ctx, code);
  if (what === "chat") return chat(rest, ctx, code);
  throw new Told(w.usage);
}

export const staff = [{ name: "staff", usage: w.usage, summary: w.summary, common: false, run }];
