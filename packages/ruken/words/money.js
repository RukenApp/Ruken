import { PREFIX } from "./prefix.js";

export const money = {
  usage: `${PREFIX} money | money statement <statement> | money shares | money ask <statement> <line number> <question>`,
  summary: "See what you earned, a month's statement, and who shares your money. Ask about a line.",
  statements: "Statements",
  none: "No statements yet",
  read: `To read one, type ${PREFIX} money statement and the code at the end of its line.`,
  /** @param {string} statement */
  ask: statement => `To ask about a line, type ${PREFIX} money ask ${statement}, the line's number and your question.`,
  /** @param {string} address */
  change: address => `To change something, go to ${address}/studio/money.`,
};
