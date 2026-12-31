import { askOrTell, askWhose } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { general } from "../words/general.js";
import { studios as words } from "../words/studios.js";

/** @typedef {import("../lib/types.js").Ctx} Ctx */
const path = "/api/v1/studios";

/** @param {string[]} args @param {Ctx} ctx */
async function list([action, studio, ...more], ctx) {
  if (action !== undefined && (action !== "use" || !studio || more.length)) throw new Told(words.usage);
  const { studios } = action
    ? await askOrTell(ctx, "PUT", path, { json: { studio } })
    : await askOrTell(ctx, "GET", path);
  for (const one of studios) ctx.out(words.studio(one));
  ctx.out(words.here);
}

/** @param {string[]} args @param {Ctx} ctx */
async function team([action, who, ...more], ctx) {
  if (
    action !== undefined &&
    (!["invite", "take-back", "remove"].includes(action) ||
      !who ||
      more.length > 1 ||
      (more.length === 1 && (action !== "invite" || !["numbers", "edit"].includes(more[0] ?? ""))))
  )
    throw new Told(words.teamUsage);
  const { studio, people, asked } = action
    ? await askOrTell(ctx, "POST", path + "/team", {
        json: { do: action, who, ...(more.length ? { role: more[0] } : {}) },
      })
    : await askOrTell(ctx, "GET", path + "/team");
  ctx.out(words.team(studio));
  for (const person of people) ctx.out(words.person(person));
  if (asked.length) ctx.out(words.waiting);
  for (const person of asked) ctx.out(words.person(person));
}

/** @param {string[]} args @param {Ctx} ctx */
async function invites([answer, studio, ...more], ctx) {
  if (answer !== undefined && (!["yes", "no"].includes(answer) || !studio || more.length))
    throw new Told(words.invitesUsage);
  const { invites: rows } = answer
    ? await askOrTell(ctx, "POST", path + "/invites", { json: { studio, yes: answer === "yes" } })
    : await askOrTell(ctx, "GET", path + "/invites");
  for (const one of rows) ctx.out(words.invite(one));
  if (!rows.length) ctx.out(words.none);
}

/** @param {string[]} args @param {Ctx} ctx */
async function changes(args, ctx) {
  // What it is about when it isn't the game itself.
  const at = args.findIndex(arg => arg === "--achievement" || arg === "--language"),
    about = at < 0 ? undefined : args[at + 1];
  const [first, second, third, ...more] = at < 0 ? args : args.filter((_, i) => i !== at && i !== at + 1);
  const says = first === "ok" || first === "send-back",
    game = says ? second : first;
  const right = !says
    ? second === undefined && at < 0
    : first === "ok"
      ? !!game && third === undefined && at < 0
      : !!game && !!third && (at < 0 || !!about);
  if (!right || more.length) throw new Told(words.changesUsage);
  if (first === "send-back") {
    const { said } = await askOrTell(ctx, "POST", path + "/changes", {
      json: {
        do: "send-back",
        game,
        words: third,
        ...(about ? { [args[at] === "--language" ? "language" : "achievement"]: about } : {}),
      },
    });
    return ctx.out(said);
  }
  const answer = await askOrTell(ctx, "GET", path + "/changes" + (game ? "?game=" + encodeURIComponent(game) : ""));
  if (!game) {
    for (const one of answer.changes) ctx.out(words.change(one));
    if (!answer.changes.length) ctx.out(answer.none);
    return;
  }
  // What an Owner says yes to is what is shown here, and nothing that came after it.
  ctx.out(answer.title);
  for (const line of answer.lines) ctx.out(words.line(line));
  if (first !== "ok") return ctx.out(words.answerWith(game));
  const json = { do: "ok", game, seen: answer.seen };
  const { status, body } = await askWhose(ctx, path + "/changes", json, "changes ok " + game);
  if (status < 200 || status >= 300)
    throw new Told(typeof body?.problem === "string" ? body.problem : general.strangeAnswer);
  ctx.out(body.said);
}

export const studios = [
  {
    name: "studios",
    usage: words.usage,
    common: false,
    summary: "See your studios, and pick the one you work in.",
    run: list,
  },
  {
    name: "team",
    usage: words.teamUsage,
    common: false,
    summary: "See who is on the studio's team. Ask someone to see its numbers, or to edit.",
    run: team,
  },
  {
    name: "invites",
    usage: words.invitesUsage,
    common: false,
    summary: "See which studios asked you onto their team, and answer.",
    run: invites,
  },
  {
    name: "changes",
    usage: words.changesUsage,
    common: false,
    summary: "See what someone changed that needs an Owner's OK, say yes, or send it back.",
    run: changes,
  },
];
