/** The notices a person can ask to be texted, in the order Settings lists them. */
export const TEXT_KINDS = ["playtest", "answer", "extra", "wishlist"] as const;
export type TextKind = typeof TEXT_KINDS[number];

/** `stopped`: they said STOP to one of our numbers, which lets nothing through until they text START. */
export interface TextChoices { on: Record<TextKind, boolean>; stopped: boolean }
