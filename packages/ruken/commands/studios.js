import { askOrTell } from "../lib/ask.js";
import { Told } from "../lib/told.js";
import { studios as words } from "../words/studios.js";

/** @typedef {import("../lib/types.js").Ctx} Ctx */
const path = "/api/v1/studios";

/** @param {string[]} args @param {Ctx} ctx */
async function list([action, studio, ...more], ctx) {
  if (action !== undefined && (action !== "use" || !studio || more.length)) throw new Told(words.usage);
  const { studios } = action ? await askOrTell(ctx, "PUT", path, { json: { studio } }) : await askOrTell(ctx, "GET", path);
  for (const one of studios) ctx.out(words.studio(one));
  ctx.out(words.here);
}

/** @param {string[]} args @param {Ctx} ctx */
async function team([action, who, ...more], ctx) {
  if (action !== undefined && (!["invite", "take-back", "remove"].includes(action) || !who || more.length)) throw new Told(words.teamUsage);
  const { studio, people, asked } = action ? await askOrTell(ctx, "POST", path + "/team", { json: { do: action, who } }) : await askOrTell(ctx, "GET", path + "/team");
  ctx.out(words.team(studio));
  for (const person of people) ctx.out(words.person(person));
  if (asked.length) ctx.out(words.waiting);
  for (const person of asked) ctx.out(words.person(person));
}

/** @param {string[]} args @param {Ctx} ctx */
async function invites([answer, studio, ...more], ctx) {
  if (answer !== undefined && (!["yes", "no"].includes(answer) || !studio || more.length)) throw new Told(words.invitesUsage);
  const { invites: rows } = answer ? await askOrTell(ctx, "POST", path + "/invites", { json: { studio, yes: answer === "yes" } }) : await askOrTell(ctx, "GET", path + "/invites");
  for (const one of rows) ctx.out(words.invite(one));
  if (!rows.length) ctx.out(words.none);
}

export const studios = [
  { name: "studios", usage: words.usage, common: false, summary: "See your studios, and pick the one you work in.", run: list },
  { name: "team", usage: words.teamUsage, common: false, summary: "See who is on the studio's team. Ask someone to see its numbers.", run: team },
  { name: "invites", usage: words.invitesUsage, common: false, summary: "See which studios asked you onto their team, and answer.", run: invites },
];
