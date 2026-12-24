import { PREFIX } from "./prefix.js";

export const mcp = {
  usage: `${PREFIX} mcp`,
  summary: "Run the local maker tools over standard input and output.",
  unknown: "Unknown tool.",
  invalid: "Check the tool's arguments.",
  confirm: "Set confirm to the game's address word.",
  confirmCode: "Set confirm to the same code. You can't undo this.",
  /** @param {string} command */
  person: command => `Only you can do this. In a terminal, type ${PREFIX} ${command}.`,
};
