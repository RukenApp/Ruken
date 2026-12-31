import { PREFIX } from "./prefix.js";

// Asked once for each game, before it is first sent.
export const whose = {
  /** @param {string} question */
  typeYes: question => `${question} Type yes, or anything else to stop:`,
  /** @param {string} command */
  notMine: command => `Nothing was sent. Only you can say yes, in a terminal: ${PREFIX} ${command}`,
};
