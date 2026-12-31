import { PREFIX } from "./prefix.js";

export const playtest = {
  usage: `${PREFIX} playtesters [on|off|invite|yes|no|remove] <game> [handle] [--new]`,
  /** @param {boolean} on */
  asking: on => `Ask to playtest: ${on ? "on" : "off"}`,
  tryUsage: `${PREFIX} try <game>`,
  /** @param {string} until */
  until: until => `It works until ${new Date(until).toLocaleDateString("en-US", { dateStyle: "long" })}.`,
  waiting: "Asking",
  playing: "Playing",
  more: "There are more than this list can show.",
};
