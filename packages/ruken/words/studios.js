import { PREFIX } from "./prefix.js";

/** @type {Record<string, string>} */
const roles = { owner: "Owner", edit: "Can edit", numbers: "Can see numbers" };

export const studios = {
  usage: `${PREFIX} studios [use <studio|me>]`,
  teamUsage: `${PREFIX} team [invite|take-back|remove <handle>] [edit]`,
  changesUsage: `${PREFIX} changes [<game> | ok <game> | send-back <game> "what to change" [--achievement <code> | --language <code>]]`,
  /** @param {{ title: string, game: string, achievement: string | null, language?: string | null, back: string | null }} change */
  change: ({ title, game, achievement, language, back }) =>
    `${title} · ${back ?? (language ? `read it with ${PREFIX} languages show ${game} ${language}, then send it with ${PREFIX} languages send ${game} ${language}` : achievement ? `see it with ${PREFIX} achievements ${game}, then send it with ${PREFIX} achievements send ${game} ${achievement}` : `see it with ${PREFIX} changes ${game}`)}`,
  /** @param {{ label: string, before: string | null, after: string }} line */
  line: ({ label, before, after }) => {
    /** @param {string} said */
    const under = said => said.replaceAll("\n", "\n            ");
    return before === null
      ? `  ${label}: ${under(after)}`
      : `  ${label}\n    before: ${under(before)}\n    now:    ${under(after)}`;
  },
  /** @param {string} game */
  answerWith: game =>
    `Say yes with ${PREFIX} changes ok ${game}, or ${PREFIX} changes send-back ${game} "what to change".`,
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
