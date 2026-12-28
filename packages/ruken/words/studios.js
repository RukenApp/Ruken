import { PREFIX } from "./prefix.js";

/** @type {Record<string, string>} */
const roles = { owner: "Owner", numbers: "Can see numbers" };

export const studios = {
  usage: `${PREFIX} studios [use <studio|me>]`,
  teamUsage: `${PREFIX} team [invite|take-back|remove <handle>]`,
  invitesUsage: `${PREFIX} invites [yes|no <studio>]`,
  /** @param {{ handle: string | null, name: string, role: string | null, games: number, now: boolean, paused: boolean }} studio */
  studio: ({ handle, name, role, games, now, paused }) =>
    `${now ? "*" : " "} ${role ? "@" + (handle ?? "") : "me"} · ${name} · ${role ? roles[role] : "Just you"} · ${paused ? "paused by Ruken" : games === 1 ? "1 game" : `${String(games)} games`}`,
  here: "* is where you work now. Your games and page commands are about that studio.",
  /** @param {string} name */
  team: name => `The team of ${name}`,
  /** @param {{ handle: string, name: string, role: string }} person */
  person: ({ handle, name, role }) => `@${handle} · ${name} · ${roles[role] ?? ""}`,
  waiting: "Waiting for a yes",
  /** @param {{ handle: string, studio: string, by: string, role: string }} invite */
  invite: ({ handle, studio, by, role }) => `@${handle} · ${by} asked you to join ${studio} · ${roles[role] ?? ""}`,
  none: "No invites.",
};
