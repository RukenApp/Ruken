import type { Looker } from "../../lib/server/looker.ts";

// What each of the switches for new posts waits for that only a change to Ruken ends (AI moderation spec, section 11). A unit
// takes its own word away when it is done.

/** The switches, in the order Set up shows them. The others do nothing without the first. */
export const LOOK_SWITCHES = ["ai_looks", "ai_look_messages", "ai_look_hide", "ai_look_care"] as const;
export type LookSwitch = (typeof LOOK_SWITCHES)[number];
/** `built`: what it needs isn't built. `privacy`: the Privacy page doesn't say it yet. `guide`: the Owner hasn't said yes to what staff do then. */
export type LookGate = "built" | "privacy" | "guide";
const LOOK_GATES: Readonly<Record<LookSwitch, readonly LookGate[]>> = {
  // The lines of Unit L.
  ai_looks: ["privacy"],
  // Unit I, and a line of its own.
  ai_look_messages: ["built", "privacy"],
  ai_look_hide: [],
  // The staff guide in section 20 of the spec, which the Owner reads first, and a line of its own.
  ai_look_care: ["guide", "privacy"],
};
/**
 * What a switch still waits for, with this checker. While that is anything it counts as off, whatever its row says. The preview's
 * made-up checker sends nothing to anyone, so there the switches can be tried.
 */
export const gatesOf = (name: LookSwitch, checker: Looker["name"]): readonly LookGate[] => checker === "fake" ? [] : LOOK_GATES[name];
