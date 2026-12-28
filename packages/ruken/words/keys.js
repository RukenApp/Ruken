import { PREFIX } from "./prefix.js";

export const keys = {
  usage: `${PREFIX} keys [make "<name>" --role <edit|numbers> | remove "<name>"]`,
  historyUsage: `${PREFIX} history [<game>] [--before <number>] | ${PREFIX} history undo <number>`,
  /** @param {{ name: string, role: string, used: string }} key */
  key: ({ name, role, used }) => `${name} · ${role} · ${used}`,
  /** @param {{ id: number | null, title: string, line: string, undo: boolean }} change */
  change: ({ id, title, line, undo }) => `${undo ? `#${String(id)} ` : ""}${title}\n    ${line}`,
  undo: `Undo one with ${PREFIX} history undo and its number.`,
  /** @param {string} game @param {number} last */
  more: (game, last) => `See older ones with ${PREFIX} history ${game ? game + " " : ""}--before ${String(last)}`,
};
