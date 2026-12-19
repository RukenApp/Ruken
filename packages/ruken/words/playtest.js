import { PREFIX } from "./prefix.js";

export const playtest = {
  usage: `${PREFIX} playtesters [on|off|invite|yes|no|remove] <game> [handle] [--new]`,
  /** @param {boolean} on */
  asking: on => `Ask to playtest: ${on ? "on" : "off"}`,
  waiting: "Asking", playing: "Playing",
};
