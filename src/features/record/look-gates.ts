import type { Looker } from "../../lib/server/looker.ts";

// What each of the three switches for new posts waits for that only a change to Ruken ends (AI moderation spec, section 11). A unit
// takes its own word away when it is done.

/** The switches, in the order Set up shows them. The other two do nothing without the first. */
export const LOOK_SWITCHES = ["ai_looks", "ai_look_messages", "ai_look_hide"] as const;
export type LookSwitch = (typeof LOOK_SWITCHES)[number];
/** `built`: what it needs isn't built. `privacy`: the Privacy page doesn't say it yet. */
export type LookGate = "built" | "privacy";
const LOOK_GATES: Readonly<Record<LookSwitch, readonly LookGate[]>> = {
  // Unit H, so the owner can undo a wrong call about harm to a child, and the lines of Unit L.
  ai_looks: ["built", "privacy"],
  // Unit I, and a line of its own.
  ai_look_messages: ["built", "privacy"],
  // Unit E.
  ai_look_hide: ["built"],
};
/**
 * What a switch still waits for, with this checker. While that is anything it counts as off, whatever its row says. The preview's
 * made-up checker sends nothing to anyone, so there the switches can be tried.
 */
export const gatesOf = (name: LookSwitch, checker: Looker["name"]): readonly LookGate[] => checker === "fake" ? [] : LOOK_GATES[name];
