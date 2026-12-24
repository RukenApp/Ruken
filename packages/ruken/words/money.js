import { PREFIX } from "./prefix.js";

export const money = {
  usage: `${PREFIX} money | money statement <statement> | money shares`,
  summary: "See what you earned, a month's statement, and who shares your money. It changes nothing.",
  statements: "Statements", none: "No statements yet",
  read: `To read one, type ${PREFIX} money statement and the letters at the end of its line.`,
  /** @param {string} address */
  change: address => `You can only read here. To change something, go to ${address}/studio/money.`,
};
