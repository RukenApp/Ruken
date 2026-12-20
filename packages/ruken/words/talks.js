import { PREFIX } from "./prefix.js";

export const talks = {
  usage: `${PREFIX} talks <game> | talks start <game> <title> [--body <body>] | talks pin|close <game> <talk> [on|off] | talks report <game> <talk> <reason> [--note <note>]`,
  summary: "Read, start, pin, close or report talks.",
  empty: "No talks yet.",
  started: "Talk started.",
  pinned: "Pinned.",
  unpinned: "Unpinned.",
  closed: "Closed.",
  reopened: "Reopened.",
  reported: "Talk reported.",
};
