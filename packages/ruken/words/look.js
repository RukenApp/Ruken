import { PREFIX } from "./prefix.js";

export const look = {
  usage: `${PREFIX} look <game> | look set <game> <set> <young|old|plain|bold> [0,1,2,3] | look banner <game> <file|remove>`,
  saved: "Saved. Players see it now.",
  waits: `Saved. It waits with the other changes to this game. Send them with: ${PREFIX} update <game>. In a studio, an Owner sends them.`,
  held: "Saved. We'll check your new banner before players see it.",
  /** @param {{look:{set:number, order:number[], font:string}, held:boolean, banner:boolean}} page */
  current: ({ look, held, banner }) =>
    `Colours ${look.set} (${look.order.join(", ")}), font ${look.font}. Banner: ${held ? "being checked" : banner ? "added" : "none"}.`,
  sets: "Available colours",
};
