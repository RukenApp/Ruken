import { PREFIX } from "./prefix.js";

export const kit = {
  usage:
    `${PREFIX} kit <game> | kit add <game> stat "<name>" [--better lower|higher] [--code <code>] | ` +
    `kit add <game> event "<name>" [--code <code>] | kit stop <game> stat|event <code>`,
  summary: "List, add or stop the stats and events your game reports for Numbers.",
  empty: "No stats or events yet.",
  /** @param {string} code */
  sure: code =>
    `Nothing more is kept for it. Its numbers stay in Numbers, and you can add its code again to start it again. Type its code (${code}) to go on:`,
  missing: "Your game has no stat or event of that kind with that code, so nothing was changed.",
  kept: "That wasn't its code, so nothing was changed.",
  /** @param {{ kind: string, code: string, name: string, lowerIsBetter: boolean, stopped: boolean }} signal */
  row: ({ kind, code, name, lowerIsBetter, stopped }) =>
    [
      code,
      name,
      ...(kind === "stat"
        ? ["A best score or time", lowerIsBetter ? "Lower is better" : "Higher is better"]
        : ["Something that happens"]),
      ...(stopped ? ["Stopped"] : []),
    ].join(" · "),
};
